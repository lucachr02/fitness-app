// Zentraler App-Zustand + Abfragen
import * as db from './db.js';
import { BUILTIN, BUILTIN_MAP } from './exercises.js';
import { dayKey, fmtNum, parseNum } from './util.js';

export const SCHEMA_VERSION = 1;

export const RUN_TYPES = {
  easy: 'Locker',
  tempo: 'Tempo',
  interval: 'Intervall',
  long: 'Langer Lauf',
  race: 'Wettkampf',
  other: 'Sonstiges',
};

// Andere Sportarten: id -> [Symbol, Name]. Eigene Sportarten haben die id "x:Name".
export const SPORTS = {
  football: ['⚽', 'Fußball'],
  padel: ['🎾', 'Padel'],
  tennis: ['🎾', 'Tennis'],
  basketball: ['🏀', 'Basketball'],
  volleyball: ['🏐', 'Volleyball'],
  badminton: ['🏸', 'Badminton'],
  tabletennis: ['🏓', 'Tischtennis'],
  cycling: ['🚴', 'Radfahren'],
  swimming: ['🏊', 'Schwimmen'],
  hiking: ['🥾', 'Wandern'],
  climbing: ['🧗', 'Klettern'],
  martial: ['🥊', 'Kampfsport'],
  yoga: ['🧘', 'Yoga'],
  ski: ['⛷️', 'Ski'],
};
export const SPORT_LEVELS = { low: 'Locker', mid: 'Mittel', high: 'Hart' };
export const sportIcon = (t) => (SPORTS[t] ? SPORTS[t][0] : '🏅');
export const sportName = (t) => (SPORTS[t] ? SPORTS[t][1] : String(t || '').replace(/^x:/, '') || 'Sport');

export const SET_TYPES = {
  n: 'Normal',
  w: 'Aufwärmen',
  d: 'Dropset',
  f: 'Bis Versagen',
};

export function defaultData() {
  return {
    version: SCHEMA_VERSION,
    settings: {
      weightUnit: 'kg',
      distUnit: 'km',
      theme: 'system',
      restSec: 90,
      // Wochenplan: Index 0=Mo ... 6=So, jeweils Liste von Einträgen
      // { kind: 'gym', planId, dayId } | { kind: 'run', runType } | { kind: 'sport', sport }
      schedule: [[], [], [], [], [], [], []],
      goals: { gym: 0, runs: 0, km: 0, sports: 0, total: 0 },
      weather: { mode: 'off' },
    },
    customExercises: [],
    plans: [],
    workouts: [],
    runs: [],
    sports: [],
    body: [],
    active: null,
  };
}

export let D = null;

// Laufdistanz in der Einheit, in der die Splits eingetragen wurden
export function splitTotal(r) {
  return (r.distance || 0) / ((r.splitUnit || D.settings.distUnit) === 'mi' ? KM_PER_MI : 1);
}

// Splits speichern seit v1.3.1 die Pace statt der Zeit. Bei vollen Kilometern ist
// das dasselbe. Beim angefangenen letzten Kilometer steht in alten Läufen entweder
// schon die Pace oder die echte Zeit: Es gilt, was besser zum übrigen Lauf passt.
function splitsToPace(r) {
  if (!Array.isArray(r.splits) || r.splitPace) return;
  r.splitPace = true;
  const total = (r.distance || 0) / (r.splitUnit === 'mi' ? KM_PER_MI : 1);
  const full = Math.floor(total + 1e-6);
  const rest = total - full;
  const v = r.splits[full];
  if (!v || rest <= 1e-6) return;
  const others = r.splits.slice(0, full).filter(Boolean);
  const ref = others.length ? others.reduce((a, t) => a + t, 0) / others.length : r.duration / total;
  if (Math.abs(Math.log(v / rest / ref)) < Math.abs(Math.log(v / ref))) r.splits[full] = v / rest;
}

function migrate(d) {
  const def = defaultData();
  d.settings = { ...def.settings, ...(d.settings || {}) };
  if (!Array.isArray(d.settings.schedule) || d.settings.schedule.length !== 7) d.settings.schedule = def.settings.schedule;
  d.settings.goals = { ...def.settings.goals, ...(d.settings.goals || {}) };
  if (!d.settings.weather) d.settings.weather = { mode: 'off' };
  for (const k of ['customExercises', 'plans', 'workouts', 'runs', 'sports', 'body']) if (!Array.isArray(d[k])) d[k] = [];
  d.runs.forEach(splitsToPace);
  if (d.active === undefined) d.active = null;
  d.version = SCHEMA_VERSION;
  return d;
}

export async function load() {
  const d = await db.get('data');
  D = migrate(d || defaultData());
  // Laufendes Workout wird zusätzlich sofort in localStorage gesichert,
  // falls die App direkt nach einer Eingabe geschlossen wird.
  try {
    const la = JSON.parse(localStorage.getItem('fa:active') || 'null');
    if (la && la.t > (D.savedAt || 0)) D.active = la.a;
  } catch { /* egal */ }
  try { navigator.storage?.persist?.(); } catch { /* egal */ }
}

let saveTimer = null;
export function save() {
  try { localStorage.setItem('fa:active', JSON.stringify({ a: D.active, t: Date.now() })); } catch { /* voll */ }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 200);
}
export function flush() {
  clearTimeout(saveTimer);
  saveTimer = null;
  D.savedAt = Date.now();
  return db.set('data', D);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flush();
});
window.addEventListener('pagehide', flush);

export function replaceData(d) {
  D = migrate(d);
  return flush();
}

export function isValidBackup(d) {
  return d && typeof d === 'object' && Array.isArray(d.workouts) && Array.isArray(d.runs) && d.settings;
}

// ---------- Übungen ----------
export function allExercises() {
  return [...BUILTIN, ...D.customExercises];
}
export function exercise(id) {
  return BUILTIN_MAP.get(id) || D.customExercises.find((e) => e.id === id) || { id, name: 'Unbekannte Übung', muscle: '', equipment: '' };
}

// ---------- Einheiten (intern immer kg und km) ----------
const KG_PER_LB = 0.45359237;
const KM_PER_MI = 1.609344;

export const wUnit = () => D.settings.weightUnit;
export const dUnit = () => D.settings.distUnit;

export function wToDisp(kg) {
  if (kg == null) return null;
  return wUnit() === 'lbs' ? kg / KG_PER_LB : kg;
}
export function wFromDisp(v) {
  const n = parseNum(v);
  if (Number.isNaN(n)) return null;
  return wUnit() === 'lbs' ? n * KG_PER_LB : n;
}
export function fmtW(kg, withUnit = false) {
  if (kg == null) return '';
  const s = fmtNum(wToDisp(kg), wUnit() === 'lbs' ? 1 : 2);
  return withUnit ? `${s} ${wUnit()}` : s;
}
export function fmtVolume(kg) {
  const v = Math.round(wToDisp(kg));
  return `${v.toLocaleString('de-DE')} ${wUnit()}`;
}

export function dToDisp(km) {
  return dUnit() === 'mi' ? km / KM_PER_MI : km;
}
export function dFromDisp(v) {
  const n = parseNum(v);
  if (Number.isNaN(n)) return null;
  return dUnit() === 'mi' ? n * KM_PER_MI : n;
}
export function fmtDist(km, withUnit = true) {
  const s = fmtNum(dToDisp(km), 2);
  return withUnit ? `${s} ${dUnit()}` : s;
}
// Pace in Sekunden pro Anzeige-Einheit
export function paceSec(km, sec) {
  const d = dToDisp(km);
  if (!d || !sec) return null;
  return sec / d;
}
export function fmtPace(km, sec) {
  const p = paceSec(km, sec);
  if (!p || !Number.isFinite(p)) return '–';
  const r = Math.round(p);
  return `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')} /${dUnit()}`;
}

// ---------- Workouts ----------
export function sortWorkouts() {
  D.workouts.sort((a, b) => a.date.localeCompare(b.date));
}
export function sortRuns() {
  D.runs.sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
}

export function sortSports() {
  D.sports.sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
}
// Eigene Sportarten, die schon irgendwo verwendet werden
export function customSportTypes() {
  const used = [...D.sports.map((s) => s.type), ...D.settings.schedule.flat().filter((i) => i.kind === 'sport').map((i) => i.sport)];
  return [...new Set(used)].filter((t) => String(t).startsWith('x:'));
}

export function workoutVolume(w) {
  let v = 0;
  for (const e of w.exercises) for (const s of e.sets) if (s.type !== 'w') v += (s.w || 0) * (s.r || 0);
  return v;
}
export function workoutSetCount(w) {
  return w.exercises.reduce((n, e) => n + e.sets.filter((s) => s.type !== 'w').length, 0);
}
export function workoutDuration(w) {
  if (!w.end) return null;
  return (new Date(w.end) - new Date(w.date)) / 1000;
}

// Sätze der letzten Einheit mit dieser Übung (vor `beforeIso`, ohne `excludeId`)
export function lastSets(exId, excludeId, beforeIso) {
  for (let i = D.workouts.length - 1; i >= 0; i--) {
    const w = D.workouts[i];
    if (w.id === excludeId) continue;
    if (beforeIso && w.date >= beforeIso) continue;
    const e = w.exercises.find((x) => x.exerciseId === exId);
    if (e && e.sets.length) return e.sets;
  }
  return null;
}

// Alle Einheiten einer Übung (neueste zuerst)
export function exerciseHistory(exId) {
  const out = [];
  for (let i = D.workouts.length - 1; i >= 0; i--) {
    const w = D.workouts[i];
    for (const e of w.exercises) if (e.exerciseId === exId) out.push({ workout: w, sets: e.sets });
  }
  return out;
}

// ---------- Pläne ----------
export function plan(id) {
  return D.plans.find((p) => p.id === id);
}
export function planDay(planId, dayId) {
  const p = plan(planId);
  return p ? p.days.find((d) => d.id === dayId) : null;
}
export function scheduleLabel(item) {
  if (item.kind === 'run') return `Lauf · ${RUN_TYPES[item.runType] || 'Lauf'}`;
  if (item.kind === 'sport') return sportName(item.sport);
  const p = plan(item.planId);
  const d = planDay(item.planId, item.dayId);
  if (!p || !d) return 'Gelöschter Plan';
  return D.plans.length > 1 ? `${d.name} (${p.name})` : d.name;
}

// ---------- Aktivitäten pro Tag ----------
export function activitiesOn(key) {
  const ws = D.workouts.filter((w) => dayKey(w.date) === key).map((w) => ({ kind: 'gym', item: w }));
  const rs = D.runs.filter((r) => r.date === key).map((r) => ({ kind: 'run', item: r }));
  const ss = D.sports.filter((s) => s.date === key).map((s) => ({ kind: 'sport', item: s }));
  return [...ws, ...rs, ...ss];
}

export function recentActivities(n = 5) {
  const all = [
    ...D.workouts.map((w) => ({ kind: 'gym', item: w, sort: w.date })),
    ...D.runs.map((r) => ({ kind: 'run', item: r, sort: r.date + 'T' + (r.time || '12:00') })),
    ...D.sports.map((s) => ({ kind: 'sport', item: s, sort: s.date + 'T' + (s.time || '12:00') })),
  ];
  all.sort((a, b) => b.sort.localeCompare(a.sort));
  return all.slice(0, n);
}

// Zielwiederholungen "8-12" -> 8
export function targetRepsNum(t) {
  const m = String(t ?? '').match(/\d+/);
  return m ? Number(m[0]) : null;
}
