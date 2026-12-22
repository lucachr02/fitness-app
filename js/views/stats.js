// Statistik-Dashboard, Wochenziele, Streak
import { D, save, exercise, fmtW, fmtDist, dToDisp, dUnit, fmtVolume, workoutVolume } from '../store.js';
import { MUSCLES } from '../exercises.js';
import { rerender } from '../router.js';
import { pageHead, sheet, toast } from '../ui.js';
import { barChart } from '../chart.js';
import { goals, hasGoals, weekBuckets, streak, lastWeeks, setsPerMuscle, computePRs, sessions } from '../stats.js';
import { weeklyKmChart } from './runs.js';
import { heatmap } from '../heatmap.js';
import { latestBody } from './body.js';
import { ICON_CHEVRON } from '../ui.js';
import { esc, dayKey, addDays, weekStart, fmtDate, fmtDurShort, fmtNum, parseNum } from '../util.js';

function bar(label, cur, goal, unit, cls) {
  const pct = Math.min(100, (cur / goal) * 100);
  const done = cur + 1e-6 >= goal;
  return `<div class="goal ${done ? 'done' : ''}">
    <div class="goal-top"><span>${label}</span><span><b>${unit === 'dist' ? fmtNum(dToDisp(cur), 1) : cur}</b> / ${unit === 'dist' ? fmtNum(dToDisp(goal), 1) + ' ' + dUnit() : goal}${done ? ' ✓' : ''}</span></div>
    <div class="goal-track"><div class="goal-fill ${cls}" style="width:${pct}%"></div></div>
  </div>`;
}

// Karte mit Wochenzielen + Streak (Startseite und Statistik)
export function goalsCard(buckets = weekBuckets()) {
  const g = goals();
  const wk = buckets.get(dayKey(weekStart(new Date()))) || { gym: 0, runs: 0, sports: 0, km: 0 };
  const st = streak(buckets);
  const streakTxt = st.current
    ? `🔥 <b>${st.current} ${st.current === 1 ? 'Woche' : 'Wochen'}</b> in Folge${hasGoals() ? ' Ziel erreicht' : ' aktiv'}`
    : `🔥 Noch keine Serie – ${hasGoals() ? 'erreiche dein Wochenziel' : 'trainiere diese Woche'}, um eine zu starten`;
  return `<section class="card goals-card">
    <div class="card-head"><h3>Wochenziele</h3><button class="btn link" data-act="edit-goals">${hasGoals() ? 'Ändern' : 'Festlegen'}</button></div>
    ${hasGoals() ? `
      ${g.total ? bar('Einheiten insgesamt', sessions(wk), g.total, 'n', 'gym') : ''}
      ${g.gym ? bar('Gym-Einheiten', wk.gym, g.gym, 'n', 'gym') : ''}
      ${g.runs ? bar('Läufe', wk.runs, g.runs, 'n', 'run') : ''}
      ${g.km ? bar('Kilometer', wk.km, g.km, 'dist', 'run') : ''}
      ${g.sports ? bar('Andere Aktivitäten', wk.sports, g.sports, 'n', 'sport') : ''}`
      : '<p class="muted small">Leg fest, wie oft du pro Woche trainieren und wie weit du laufen willst.</p>'}
    <div class="streak">${streakTxt}${st.best > st.current ? `<span class="muted small"> · Rekord: ${st.best}</span>` : ''}</div>
  </section>`;
}

export function editGoals() {
  const g = goals();
  sheet({
    title: 'Wochenziele',
    html: `
      <label class="field"><span>Einheiten insgesamt (Gym, Laufen und andere Sportarten)</span><input class="input" inputmode="numeric" name="total" value="${g.total || ''}" placeholder="z. B. 5"></label>
      <label class="field"><span>Gym-Einheiten pro Woche</span><input class="input" inputmode="numeric" name="gym" value="${g.gym || ''}" placeholder="z. B. 3"></label>
      <label class="field"><span>Läufe pro Woche</span><input class="input" inputmode="numeric" name="runs" value="${g.runs || ''}" placeholder="z. B. 3"></label>
      <label class="field"><span>Kilometer pro Woche (${dUnit()})</span><input class="input" inputmode="decimal" name="km" value="${g.km ? fmtNum(dToDisp(g.km), 1) : ''}" placeholder="z. B. 25"></label>
      <label class="field"><span>Andere Aktivitäten pro Woche</span><input class="input" inputmode="numeric" name="sports" value="${g.sports || ''}" placeholder="z. B. 1"></label>
      <p class="muted small">Leer lassen = kein Ziel. Die Serie 🔥 zählt die Wochen, in denen du alle Ziele erreichst.</p>
      <button class="btn primary block" data-save>Speichern</button>`,
    onMount: (body, close) => {
      body.querySelector('[data-save]').addEventListener('click', () => {
        const n = (k) => Math.max(0, parseInt(body.querySelector(`[name=${k}]`).value, 10) || 0);
        const kmDisp = parseNum(body.querySelector('[name=km]').value);
        const km = Number.isNaN(kmDisp) ? 0 : dUnit() === 'mi' ? kmDisp * 1.609344 : kmDisp;
        D.settings.goals = { gym: n('gym'), runs: n('runs'), km: Math.max(0, km), sports: n('sports'), total: n('total') };
        save();
        close();
        toast('Ziele gespeichert');
        rerender();
      });
    },
  });
}

export function bindGoals(root) {
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-act=edit-goals]')) editGoals();
  });
}

let muscleRange = 'week';

export function statsView(root) {
  const buckets = weekBuckets();
  const today = new Date();
  const ws = weekStart(today);
  const from = muscleRange === 'week' ? dayKey(ws) : dayKey(addDays(ws, -21));
  const div = muscleRange === 'week' ? 1 : 4;
  const msets = setsPerMuscle(from, dayKey(today));
  const rows = MUSCLES.map((m) => [m, (msets.get(m) || 0) / div]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const untrained = MUSCLES.filter((m) => !msets.get(m));
  const maxSets = Math.max(20, ...rows.map(([, v]) => v));

  const prs = computePRs().list;
  const since = addDays(today, -30).toISOString();
  const recentPRs = prs.filter((p) => p.workout.date >= since).reverse().slice(0, 10);

  const totalKm = D.runs.reduce((a, r) => a + (r.distance || 0), 0);
  const sportSecs = D.sports.reduce((a, s) => a + s.duration, 0);
  const totalVol = D.workouts.reduce((a, w) => a + workoutVolume(w), 0);

  root.innerHTML = `
    ${pageHead('Statistik', { backHref: '#/' })}
    ${goalsCard(buckets)}

    <h3 class="group">Sätze pro Muskelgruppe</h3>
    <section class="card">
      <div class="seg small full">
        <button class="${muscleRange === 'week' ? 'on' : ''}" data-range="week">Diese Woche</button>
        <button class="${muscleRange === '4w' ? 'on' : ''}" data-range="4w">Ø letzte 4 Wochen</button>
      </div>
      <div class="hm-host"></div>
      ${rows.length ? `<div class="hbars">${rows.map(([m, v]) => `
        <div class="hbar-row"><span class="hbar-label">${esc(m)}</span>
          <div class="hbar-track"><div class="hbar-zone" style="left:${(10 / maxSets) * 100}%;width:${(10 / maxSets) * 100}%"></div><div class="hbar" style="width:${(v / maxSets) * 100}%"></div></div>
          <span class="hbar-val">${fmtNum(v, 1)}</span></div>`).join('')}</div>
        <p class="muted small">Arbeitssätze (ohne Aufwärmen) nach Hauptmuskel. Der helle Bereich markiert 10–20 Sätze pro Woche – ein üblicher Richtwert für Muskelaufbau.</p>`
        : '<p class="empty small">In diesem Zeitraum noch keine Sätze.</p>'}
      ${untrained.length && rows.length ? `<p class="small"><span class="muted">Nicht trainiert:</span> ${untrained.map(esc).join(', ')}</p>` : ''}
    </section>

    <a class="card act-item" href="#/body">
      <span class="act-icon gym">⚖️</span>
      <div class="grow"><b>Körpergewicht</b><span class="muted small">${latestBody() ? `${fmtW(latestBody().w, true)} · ${fmtDate(latestBody().date)}` : 'Noch nicht eingetragen'}</span></div>${ICON_CHEVRON}
    </a>

    <a class="card act-item" href="#/sports">
      <span class="act-icon sport">⚽</span>
      <div class="grow"><b>Andere Aktivitäten</b><span class="muted small">${D.sports.length ? `${D.sports.length}× · ${fmtDurShort(sportSecs)}` : 'Fußball, Padel, Radfahren …'}</span></div>${ICON_CHEVRON}
    </a>

    <h3 class="group">Gym-Einheiten pro Woche</h3>
    <section class="card"><div class="chart-host" data-chart="gym"></div></section>

    <h3 class="group">Kilometer pro Woche</h3>
    <section class="card"><div class="chart-host" data-chart="km"></div></section>

    <h3 class="group">Neue Rekorde (30 Tage)</h3>
    ${recentPRs.length ? `<section class="card list">${recentPRs.map((p) => `
      <a class="list-item" href="#/workout/${p.workout.id}">
        <span><b>${esc(exercise(p.exerciseId).name)}</b> · ${fmtW(p.set.w, true)} × ${p.set.r}</span>
        <span class="muted small">🏆 ${esc(p.types.join(', '))} · ${fmtDate(p.workout.date)}</span>
      </a>`).join('')}</section>` : '<p class="empty small">Noch keine Rekorde in den letzten 30 Tagen. Rekorde zählen ab der zweiten Einheit einer Übung.</p>'}

    <h3 class="group">Insgesamt</h3>
    <section class="card stats-grid">
      <div><b>${D.workouts.length}</b><span>Workouts</span></div>
      <div><b>${fmtVolume(totalVol)}</b><span>bewegt</span></div>
      <div><b>${D.runs.length}</b><span>Läufe</span></div>
      <div><b>${fmtDist(totalKm)}</b><span>gelaufen</span></div>
      <div><b>${D.sports.length}</b><span>Andere Aktivitäten</span></div>
      <div><b>${fmtDurShort(sportSecs)}</b><span>Sportzeit</span></div>
    </section>`;

  heatmap(root.querySelector('.hm-host'), new Map(MUSCLES.map((m) => [m, (msets.get(m) || 0) / div])));
  const weeks = lastWeeks(12, buckets);
  barChart(root.querySelector('[data-chart=gym]'), weeks.map((w, i) => ({
    label: `${w.start.getDate()}.${w.start.getMonth() + 1}.`,
    tip: `Woche ab ${fmtDate(dayKey(w.start))}`,
    value: w.gym,
    hl: i === weeks.length - 1,
  })), { fmt: (v, axis) => (axis ? fmtNum(v, 1) : `${v} ${v === 1 ? 'Einheit' : 'Einheiten'}`), labelEvery: 3, integer: true });
  weeklyKmChart(root.querySelector('[data-chart=km]'));

  bindGoals(root);
  root.addEventListener('click', (e) => {
    const r = e.target.closest('[data-range]');
    if (r) { muscleRange = r.dataset.range; rerender(); }
  });
}
