// Auswertungen: Rekorde, Steigerung, Bestzeiten, Wochenwerte, Streaks, Ziele
import { D, exercise, lastSets, wUnit, workoutDuration } from './store.js';
import { dayKey, fromKey, weekStart, addDays } from './util.js';

const isWork = (s) => s.type !== 'w';
const valid = (s) => isWork(s) && s.w > 0 && s.r > 0;

// Geschätztes 1RM (Epley)
export const e1rm = (w, r) => (!w || !r ? 0 : r === 1 ? w : w * (1 + r / 30));

const emptyBest = () => ({ w: 0, e1: 0, vol: 0 });

// Prüft einen Satz gegen die bisherigen Bestwerte und aktualisiert sie.
// Liefert die gebrochenen Rekorde (nur wenn es schon Vorwerte gab).
export function checkPR(s, best) {
  if (!valid(s)) return [];
  const had = best.w > 0;
  const e = e1rm(s.w, s.r);
  const v = s.w * s.r;
  const out = [];
  if (s.w > best.w + 1e-9) { if (had) out.push('Gewicht'); best.w = s.w; }
  if (e > best.e1 + 0.05) { if (had) out.push('1RM'); best.e1 = e; }
  if (v > best.vol + 1e-9) { if (had) out.push('Volumen'); best.vol = v; }
  return out;
}

// Ein Durchlauf durch alle Workouts: Rekorde pro Satz + Bestwerte pro Übung
export function computePRs() {
  const bests = new Map();
  const byWorkout = new Map(); // workoutId -> Map("ei:si" -> types)
  const list = [];
  for (const w of D.workouts) {
    const marks = new Map();
    w.exercises.forEach((e, ei) => {
      if (!bests.has(e.exerciseId)) bests.set(e.exerciseId, emptyBest());
      const best = bests.get(e.exerciseId);
      e.sets.forEach((s, si) => {
        const types = checkPR(s, best);
        if (types.length) {
          marks.set(`${ei}:${si}`, types);
          list.push({ workout: w, exerciseId: e.exerciseId, set: s, types });
        }
      });
    });
    byWorkout.set(w.id, marks);
  }
  return { bests, byWorkout, list };
}

export function bestsFor(exId) {
  const b = emptyBest();
  let wSet = null;
  let e1Set = null;
  let date = null;
  let e1Date = null;
  for (const w of D.workouts) for (const e of w.exercises) {
    if (e.exerciseId !== exId) continue;
    for (const s of e.sets) {
      if (!valid(s)) continue;
      if (s.w > b.w) { b.w = s.w; wSet = s; date = w.date; }
      const est = e1rm(s.w, s.r);
      if (est > b.e1) { b.e1 = est; e1Set = s; e1Date = w.date; }
      if (s.w * s.r > b.vol) b.vol = s.w * s.r;
    }
  }
  return { ...b, wSet, e1Set, date, e1Date };
}

// Verlauf pro Einheit für Diagramme
export function exerciseSeries(exId) {
  const out = [];
  for (const w of D.workouts) {
    const e = w.exercises.find((x) => x.exerciseId === exId);
    if (!e) continue;
    const sets = e.sets.filter(valid);
    if (!sets.length) continue;
    out.push({
      date: w.date,
      e1: Math.max(...sets.map((s) => e1rm(s.w, s.r))),
      w: Math.max(...sets.map((s) => s.w)),
      vol: sets.reduce((a, s) => a + s.w * s.r, 0),
    });
  }
  return out;
}

// ---------- Progressive Overload ----------
// Ziel "8-12": Wenn letztes Mal alle Sätze mit dem Top-Gewicht >= 12 Wdh. hatten -> Gewicht erhöhen
export function overloadHint(exId, target, excludeId) {
  const nums = String(target || '').match(/\d+/g)?.map(Number);
  if (!nums || !nums.length) return null;
  const lo = nums[0];
  const hi = nums[nums.length - 1];
  const last = (lastSets(exId, excludeId) || []).filter((s) => isWork(s) && s.r > 0);
  if (!last.length) return null;
  const maxW = Math.max(...last.map((s) => s.w || 0));
  const top = last.filter((s) => (s.w || 0) === maxW);
  if (!top.every((s) => s.r >= hi)) return null;
  if (!maxW) return { kind: 'reps', text: `Letztes Mal alle Sätze ≥ ${hi} Wdh. – heute mehr Wiederholungen oder Zusatzgewicht versuchen.` };
  const ex = exercise(exId);
  const incKg = wUnit() === 'lbs' ? 5 * 0.45359237 : ex.equipment === 'Kurzhantel' ? 2 : 2.5;
  return { kind: 'weight', w: maxW + incKg, from: maxW, r: lo };
}

// ---------- Laufen: Bestzeiten ----------
export const RACE_DISTS = [
  [1, '1 km'],
  [5, '5 km'],
  [10, '10 km'],
  [21.0975, 'Halbmarathon'],
  [42.195, 'Marathon'],
];

// Bestzeit je Distanz. Läufe zwischen 99 % und 110 % der Distanz zählen,
// die Zeit wird bei längeren Läufen auf die Distanz hochgerechnet (≈).
// 1 km zusätzlich aus km-Splits.
export function bestTimes(runs = D.runs) {
  const res = new Map();
  const consider = (d, time, run, approx) => {
    const cur = res.get(d);
    if (!cur || time < cur.time - 0.5) res.set(d, { time, run, approx });
  };
  for (const r of runs) {
    if (!r.distance || !r.duration) continue;
    for (const [d] of RACE_DISTS) {
      if (r.distance >= d * 0.99 && r.distance <= d * 1.1) {
        consider(d, r.duration * Math.min(1, d / r.distance), r, r.distance > d * 1.01);
      }
    }
    if (r.splits && r.splitUnit === 'km') {
      const full = Math.floor(r.distance + 1e-6);
      r.splits.slice(0, full).forEach((t) => { if (t > 0) consider(1, t, r, false); });
    }
  }
  return res;
}

// ---------- Wochen ----------
export const weekKey = (x) => dayKey(weekStart(fromKey(dayKey(x))));

export function weekBuckets() {
  const m = new Map();
  const get = (k) => {
    if (!m.has(k)) m.set(k, { gym: 0, runs: 0, sports: 0, km: 0, secs: 0, days: new Set() });
    return m.get(k);
  };
  for (const w of D.workouts) {
    const b = get(weekKey(w.date));
    b.gym++;
    b.secs += workoutDuration(w) || 0;
    b.days.add(dayKey(w.date));
  }
  for (const r of D.runs) {
    const b = get(weekKey(r.date));
    b.runs++;
    b.km += r.distance || 0;
    b.secs += r.duration || 0;
    b.days.add(r.date);
  }
  for (const s of D.sports) {
    const b = get(weekKey(s.date));
    b.sports++;
    b.secs += s.duration || 0;
    b.days.add(s.date);
  }
  return m;
}

export function lastWeeks(n, buckets = weekBuckets()) {
  const ws = weekStart(new Date());
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const start = addDays(ws, -7 * i);
    const k = dayKey(start);
    out.push({ key: k, start, ...(buckets.get(k) || { gym: 0, runs: 0, sports: 0, km: 0, secs: 0, days: new Set() }) });
  }
  return out;
}

// ---------- Wochenziele & Streak ----------
export function goals() {
  return D.settings.goals;
}
export const hasGoals = () => { const g = goals(); return g.gym > 0 || g.runs > 0 || g.km > 0 || g.sports > 0 || g.total > 0; };
export const sessions = (b) => b.gym + b.runs + b.sports;

export function weekOk(b) {
  if (!b) return false;
  const g = goals();
  if (!hasGoals()) return sessions(b) > 0;
  return b.gym >= (g.gym || 0) && b.runs >= (g.runs || 0) && b.km + 1e-6 >= (g.km || 0)
    && b.sports >= (g.sports || 0) && sessions(b) >= (g.total || 0);
}

// Aufeinanderfolgende Wochen mit erreichtem Ziel. Die laufende Woche zählt mit,
// sobald sie geschafft ist – sonst bricht die Serie dadurch noch nicht ab.
export function streak(buckets = weekBuckets()) {
  const ws = weekStart(new Date());
  const thisOk = weekOk(buckets.get(dayKey(ws)));
  let n = thisOk ? 1 : 0;
  for (let i = 1; i < 1000; i++) {
    if (weekOk(buckets.get(dayKey(addDays(ws, -7 * i))))) n++;
    else break;
  }
  // Längste Serie
  const keys = [...buckets.keys()].sort();
  let best = 0;
  if (keys.length) {
    let cur = 0;
    let d = fromKey(keys[0]);
    while (d <= ws) {
      if (weekOk(buckets.get(dayKey(d)))) { cur++; best = Math.max(best, cur); } else cur = 0;
      d = addDays(d, 7);
    }
  }
  return { current: n, best: Math.max(best, n), thisWeekDone: thisOk };
}

// ---------- Muskelgruppen ----------
export function setsPerMuscle(fromKey_, toKey_) {
  const m = new Map();
  for (const w of D.workouts) {
    const k = dayKey(w.date);
    if (k < fromKey_ || k > toKey_) continue;
    for (const e of w.exercises) {
      const mu = exercise(e.exerciseId).muscle || 'Sonstige';
      const n = e.sets.filter(isWork).length;
      if (n) m.set(mu, (m.get(mu) || 0) + n);
    }
  }
  return m;
}
