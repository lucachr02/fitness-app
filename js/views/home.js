// Startseite: heute, diese Woche, zuletzt
import { D, activitiesOn, recentActivities, workoutDuration, fmtDist } from '../store.js';
import { activeBanner } from './gym.js';
import { activityItem, plannedItem, openPlanned, plannedOn, bindStartPlan } from './calendar.js';
import { startWorkout } from './workout.js';
import { goalsCard, bindGoals } from './stats.js';
import { weekBuckets } from '../stats.js';
import { dayKey, addDays, weekStart, WD_SHORT, fmtDateLong, fmtDurShort } from '../util.js';

export function homeView(root) {
  const now = new Date();
  const todayKey = dayKey(now);
  const ws = weekStart(now);
  const days = Array.from({ length: 7 }, (_, i) => dayKey(addDays(ws, i)));

  let gymCount = 0;
  let km = 0;
  let secs = 0;
  const strip = days.map((k, i) => {
    const acts = activitiesOn(k);
    const gym = acts.filter((a) => a.kind === 'gym');
    const run = acts.filter((a) => a.kind === 'run');
    gymCount += gym.length;
    for (const a of gym) secs += workoutDuration(a.item) || 0;
    for (const a of run) { km += a.item.distance || 0; secs += a.item.duration || 0; }
    const plan = plannedOn(k);
    const pGym = !gym.length && plan.some((p) => p.kind === 'gym');
    const pRun = !run.length && plan.some((p) => p.kind === 'run');
    return `<a class="wk-day ${k === todayKey ? 'today' : ''} ${k < todayKey ? 'past' : ''}" href="#/calendar">
      <span>${WD_SHORT[i]}</span>
      <span class="dots">${gym.length ? '<i class="dot gym"></i>' : pGym ? '<i class="dot gym plan"></i>' : ''}${run.length ? '<i class="dot run"></i>' : pRun ? '<i class="dot run plan"></i>' : ''}${!gym.length && !run.length && !pGym && !pRun ? '<i class="dot none"></i>' : ''}</span>
    </a>`;
  }).join('');

  const todayActs = activitiesOn(todayKey);
  const open = openPlanned(todayKey);
  const recent = recentActivities(5).filter((a) => !todayActs.some((t) => t.item === a.item));

  root.innerHTML = `
    <p class="muted kicker">${fmtDateLong(now)}</p>
    <h1 class="title">Hallo! 👋</h1>
    ${activeBanner()}
    <h3 class="group">Heute</h3>
    ${todayActs.map(activityItem).join('')}
    ${open.map((it) => plannedItem(it, todayKey)).join('')}
    ${!todayActs.length && !open.length ? `<div class="card empty-state"><p>${D.settings.schedule.some((d) => d.length) ? 'Heute ist Ruhetag. 😌' : 'Für heute ist nichts geplant.'}</p></div>` : ''}
    <div class="row gap">
      <button class="btn secondary grow" data-act="free">🏋️ Workout</button>
      <a class="btn secondary grow" href="#/run/new">🏃 Lauf</a>
    </div>

    <h3 class="group">Diese Woche</h3>
    <section class="card">
      <div class="wk-strip">${strip}</div>
      <div class="stats3 flat">
        <div><b>${gymCount}</b><span>Gym-Einheiten</span></div>
        <div><b>${fmtDist(km)}</b><span>gelaufen</span></div>
        <div><b>${secs ? fmtDurShort(secs) : '0 min'}</b><span>Training</span></div>
      </div>
    </section>

    ${goalsCard(weekBuckets())}
    <a class="btn secondary block" href="#/stats">📊 Statistik & Rekorde</a>

    ${recent.length ? `<h3 class="group">Zuletzt</h3>${recent.map(activityItem).join('')}` : ''}
    ${!D.plans.length && !D.workouts.length && !D.runs.length ? `
      <section class="card onboarding">
        <h3>So legst du los</h3>
        <ol>
          <li>Unter <a href="#/gym">Gym</a> einen Trainingsplan anlegen</li>
          <li>Im <a href="#/schedule">Wochenplan</a> Gym- und Lauftage verteilen</li>
          <li>Training starten oder Lauf eintragen – fertig!</li>
        </ol>
      </section>` : ''}`;

  bindStartPlan(root);
  bindGoals(root);
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-act=free]')) startWorkout();
  });
}
