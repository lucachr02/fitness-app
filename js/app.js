// Einstieg: Daten laden, Routen registrieren, Service Worker
import { load } from './store.js';
import { route, render } from './router.js';
import { applyTheme } from './theme.js';
import { initTimer } from './timer.js';
import { homeView } from './views/home.js';
import { calendarView, scheduleView } from './views/calendar.js';
import { plansView, planEditView, gymHistoryView, exercisesView, exerciseDetailView } from './views/gym.js';
import { activeWorkoutView, workoutDetailView, workoutEditView } from './views/workout.js';
import { runsView, runEditView } from './views/runs.js';
import { settingsView } from './views/settings.js';
import { statsView } from './views/stats.js';

route(/^#?\/?$/, homeView, 'home');
route(/^#\/calendar$/, calendarView, 'calendar');
route(/^#\/schedule$/, scheduleView, 'calendar');
route(/^#\/gym$/, plansView, 'gym');
route(/^#\/gym\/history$/, gymHistoryView, 'gym');
route(/^#\/gym\/exercises$/, exercisesView, 'gym');
route(/^#\/exercise\/([^/]+)$/, exerciseDetailView, 'gym');
route(/^#\/plan\/([^/]+)$/, planEditView, 'gym');
route(/^#\/workout$/, activeWorkoutView, 'gym');
route(/^#\/workout\/([^/]+)\/edit$/, workoutEditView, 'gym');
route(/^#\/workout\/([^/]+)$/, workoutDetailView, 'gym');
route(/^#\/runs$/, runsView, 'runs');
route(/^#\/run\/([^/]+)(?:\/([a-z]+))?$/, runEditView, 'runs');
route(/^#\/more$/, settingsView, 'more');
route(/^#\/stats$/, statsView, 'home');

async function start() {
  await load();
  applyTheme();
  initTimer();
  render();
  document.body.classList.add('ready');
}

start().catch((e) => {
  console.error(e);
  document.getElementById('main').innerHTML = `<p class="empty">Fehler beim Laden: ${String(e.message || e)}</p>`;
});

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('SW', e));
}
