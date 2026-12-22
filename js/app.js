// Einstieg: Daten laden, Routen registrieren, Service Worker
import { load } from './store.js';
import { route, render } from './router.js';
import { applyTheme } from './theme.js';
import { initTimer } from './timer.js';
import './viewport.js';
import { homeView } from './views/home.js';
import { calendarView, scheduleView } from './views/calendar.js';
import { plansView, planEditView, gymHistoryView, exercisesView, exerciseDetailView } from './views/gym.js';
import { activeWorkoutView, workoutDetailView, workoutEditView } from './views/workout.js';
import { runsView, runEditView } from './views/runs.js';
import { settingsView } from './views/settings.js';
import { sportsView, sportEditView } from './views/sports.js';
import { statsView } from './views/stats.js';
import { bodyView } from './views/body.js';
import { intervalView } from './views/interval.js';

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
route(/^#\/sports$/, sportsView, 'home');
route(/^#\/sport\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?$/, sportEditView, 'calendar');
route(/^#\/stats$/, statsView, 'home');
route(/^#\/body$/, bodyView, 'home');
route(/^#\/interval$/, intervalView, 'runs');

async function start() {
  await load();
  applyTheme();
  initTimer();
  render();
  document.body.classList.add('ready');
  if (sessionStorage.getItem('fa:updated')) {
    sessionStorage.removeItem('fa:updated');
    import('./ui.js').then(({ toast }) => toast('App wurde aktualisiert ✨'));
  }
}

start().catch((e) => {
  console.error(e);
  document.getElementById('main').innerHTML = `<p class="empty">Fehler beim Laden: ${String(e.message || e)}</p>`;
});

if ('serviceWorker' in navigator && window.isSecureContext) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  // Neue Version aktiv -> einmal neu laden (Daten bleiben erhalten)
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    reloading = true;
    sessionStorage.setItem('fa:updated', '1');
    location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
    // iOS lädt eine App aus dem Hintergrund nicht neu – beim Zurückkehren nach Updates schauen
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reg.update().catch(() => {});
    });
  }).catch((e) => console.warn('SW', e));
}
