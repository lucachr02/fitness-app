// Gym-Tab: Pläne, Verlauf, Übungen
import { D, save, plan, exercise, exerciseHistory, workoutVolume, workoutDuration, fmtW, fmtVolume } from '../store.js';
import { go, rerender } from '../router.js';
import { startWorkout, newPastWorkout } from './workout.js';
import { pickExercise, createExercise, exerciseListHtml, filterExercises, muscleChips } from './picker.js';
import { actionSheet, confirmDlg, pageHead, ICON_DOTS, ICON_CHEVRON } from '../ui.js';
import { esc, uid, fmtDate, fmtDurShort, monthKey, fmtMonth } from '../util.js';

function gymTabs(active) {
  const tabs = [['#/gym', 'Pläne'], ['#/gym/history', 'Verlauf'], ['#/gym/exercises', 'Übungen']];
  return `<nav class="seg">${tabs.map(([h, l]) => `<a class="${h === active ? 'on' : ''}" href="${h}">${l}</a>`).join('')}</nav>`;
}

export function activeBanner() {
  if (!D.active) return '';
  return `<a class="banner" href="#/workout"><span>🏋️ <b>${esc(D.active.name)}</b> läuft</span><span>Fortsetzen ${ICON_CHEVRON}</span></a>`;
}

// ---------- Pläne ----------
export function plansView(root) {
  root.innerHTML = `
    <h1 class="title">Gym</h1>
    ${gymTabs('#/gym')}
    ${activeBanner()}
    <button class="btn primary block" data-act="free">Freies Training starten</button>
    ${D.plans.length ? '' : `<div class="empty-state card"><p><b>Noch kein Trainingsplan.</b></p><p class="muted">Leg einen Plan mit Trainingstagen an (z.&nbsp;B. Push / Pull / Beine) – dann kannst du jeden Tag mit einem Tipp starten.</p></div>`}
    ${D.plans.map((p) => `
      <section class="card">
        <div class="card-head">
          <h2>${esc(p.name)}</h2>
          <a class="btn link" href="#/plan/${p.id}">Bearbeiten</a>
        </div>
        ${p.days.map((d) => `
          <div class="plan-day">
            <div class="grow">
              <b>${esc(d.name)}</b>
              <span class="muted small">${d.exercises.length ? d.exercises.map((x) => esc(exercise(x.exerciseId).name)).join(', ') : 'Noch keine Übungen'}</span>
            </div>
            <button class="btn primary sm" data-act="start" data-plan="${p.id}" data-day="${d.id}" ${d.exercises.length ? '' : 'disabled'}>Start</button>
          </div>`).join('')}
      </section>`).join('')}
    <button class="btn secondary block" data-act="new-plan">+ Neuer Plan</button>`;

  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    if (t.dataset.act === 'free') startWorkout();
    else if (t.dataset.act === 'start') startWorkout(t.dataset.plan, t.dataset.day);
    else if (t.dataset.act === 'new-plan') {
      const p = { id: uid(), name: 'Mein Plan', days: [{ id: uid(), name: 'Tag A', exercises: [] }] };
      D.plans.push(p);
      save();
      go(`#/plan/${p.id}`);
    }
  });
}

// ---------- Plan-Editor ----------
export function planEditView(root, id) {
  const p = plan(id);
  if (!p) { go('#/gym', true); return; }

  const draw = () => {
    root.innerHTML = `
      ${pageHead('Plan bearbeiten', { backHref: '#/gym', right: '<a class="btn primary sm" href="#/gym">Fertig</a>' })}
      <label class="field"><span>Name des Plans</span><input class="input" data-f="plan-name" value="${esc(p.name)}"></label>
      ${p.days.map((d, di) => `
        <section class="card" data-di="${di}">
          <div class="card-head">
            <input class="input title-input" data-f="day-name" value="${esc(d.name)}" aria-label="Name des Trainingstags">
            <button class="icon-btn" data-act="day-menu" aria-label="Optionen">${ICON_DOTS}</button>
          </div>
          ${d.exercises.length ? '<div class="plan-ex head"><span class="grow">Übung</span><span>Sätze</span><span></span><span>Wdh.</span><span></span></div>' : ''}
          ${d.exercises.map((x, xi) => {
            const ex = exercise(x.exerciseId);
            return `<div class="plan-ex" data-xi="${xi}">
              <div class="grow"><b>${esc(ex.name)}</b><span class="muted small">${esc(ex.muscle)}</span></div>
              <input class="input num sm" inputmode="numeric" pattern="[0-9]*" data-f="sets" value="${esc(x.sets)}" aria-label="Sätze">
              <span class="muted">×</span>
              <input class="input num sm" data-f="reps" value="${esc(x.reps)}" placeholder="8-12" aria-label="Wiederholungen">
              <button class="icon-btn" data-act="ex-menu" aria-label="Optionen">${ICON_DOTS}</button>
            </div>`;
          }).join('')}
          <button class="btn link" data-act="add-ex">+ Übung</button>
        </section>`).join('')}
      <button class="btn secondary block" data-act="add-day">+ Trainingstag</button>
      <button class="btn ghost danger-text block" data-act="del-plan">Plan löschen</button>`;
  };
  draw();

  root.addEventListener('input', (e) => {
    const f = e.target.dataset.f;
    if (!f) return;
    const v = e.target.value;
    const di = e.target.closest('[data-di]')?.dataset.di;
    const xi = e.target.closest('[data-xi]')?.dataset.xi;
    if (f === 'plan-name') p.name = v;
    else if (f === 'day-name') p.days[di].name = v;
    else if (f === 'sets') p.days[di].exercises[xi].sets = v.replace(/\D/g, '');
    else if (f === 'reps') p.days[di].exercises[xi].reps = v;
    save();
  });

  root.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    const di = Number(t.closest('[data-di]')?.dataset.di);
    const xi = Number(t.closest('[data-xi]')?.dataset.xi);
    if (act === 'add-ex') {
      const id = await pickExercise();
      if (!id) return;
      p.days[di].exercises.push({ exerciseId: id, sets: '3', reps: '8-12' });
    } else if (act === 'ex-menu') {
      const list = p.days[di].exercises;
      const v = await actionSheet(exercise(list[xi].exerciseId).name, [
        ...(xi > 0 ? [{ label: 'Nach oben', value: 'up' }] : []),
        ...(xi < list.length - 1 ? [{ label: 'Nach unten', value: 'down' }] : []),
        { label: 'Austauschen', value: 'swap' },
        { label: 'Entfernen', value: 'del', danger: true },
      ]);
      if (!v) return;
      if (v === 'up') [list[xi - 1], list[xi]] = [list[xi], list[xi - 1]];
      else if (v === 'down') [list[xi + 1], list[xi]] = [list[xi], list[xi + 1]];
      else if (v === 'swap') { const id = await pickExercise(); if (!id) return; list[xi].exerciseId = id; }
      else if (v === 'del') list.splice(xi, 1);
    } else if (act === 'day-menu') {
      const v = await actionSheet(p.days[di].name, [
        ...(di > 0 ? [{ label: 'Nach oben', value: 'up' }] : []),
        ...(di < p.days.length - 1 ? [{ label: 'Nach unten', value: 'down' }] : []),
        { label: 'Duplizieren', value: 'dup' },
        { label: 'Tag löschen', value: 'del', danger: true },
      ]);
      if (!v) return;
      const days = p.days;
      if (v === 'up') [days[di - 1], days[di]] = [days[di], days[di - 1]];
      else if (v === 'down') [days[di + 1], days[di]] = [days[di], days[di + 1]];
      else if (v === 'dup') days.splice(di + 1, 0, { ...JSON.parse(JSON.stringify(days[di])), id: uid(), name: days[di].name + ' (Kopie)' });
      else if (v === 'del') {
        if (!(await confirmDlg(`„${days[di].name}“ löschen?`, { ok: 'Löschen', danger: true }))) return;
        days.splice(di, 1);
      }
    } else if (act === 'add-day') {
      const letter = String.fromCharCode(65 + (p.days.length % 26));
      p.days.push({ id: uid(), name: `Tag ${letter}`, exercises: [] });
    } else if (act === 'del-plan') {
      if (!(await confirmDlg(`Plan „${p.name}“ löschen? Deine bisherigen Workouts bleiben erhalten.`, { ok: 'Löschen', danger: true }))) return;
      D.plans = D.plans.filter((x) => x.id !== p.id);
      D.settings.schedule = D.settings.schedule.map((day) => day.filter((it) => it.planId !== p.id));
      save();
      go('#/gym', true);
      return;
    } else return;
    save();
    draw();
  });
}

// ---------- Verlauf ----------
export function gymHistoryView(root) {
  const list = [...D.workouts].reverse();
  let lastMonth = '';
  const items = list.map((w) => {
    const mk = monthKey(w.date);
    const head = mk !== lastMonth ? `<h3 class="group">${fmtMonth(mk)}</h3>` : '';
    lastMonth = mk;
    const dur = workoutDuration(w);
    return `${head}<a class="card act-item gym" href="#/workout/${w.id}">
      <div class="grow"><b>${esc(w.name)}</b>
      <span class="muted small">${fmtDate(w.date)}${dur ? ' · ' + fmtDurShort(dur) : ''} · ${fmtVolume(workoutVolume(w))}</span>
      <span class="muted small">${w.exercises.map((e) => esc(exercise(e.exerciseId).name)).join(', ')}</span></div>
      ${ICON_CHEVRON}</a>`;
  }).join('');
  root.innerHTML = `
    <h1 class="title">Gym</h1>
    ${gymTabs('#/gym/history')}
    ${activeBanner()}
    <button class="btn secondary block" data-act="past">+ Training nachtragen</button>
    ${items || '<p class="empty">Noch keine Workouts. Starte dein erstes unter „Pläne“.</p>'}`;
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-act=past]')) newPastWorkout();
  });
}

// ---------- Übungen ----------
let libQuery = '';
let libMuscle = '';

export function exercisesView(root) {
  root.innerHTML = `
    <h1 class="title">Gym</h1>
    ${gymTabs('#/gym/exercises')}
    <input class="input search" type="search" placeholder="Übung suchen…" value="${esc(libQuery)}" autocomplete="off">
    <div class="muscles"></div>
    <div class="list card ex-list"></div>
    <button class="btn secondary block" data-act="new">+ Eigene Übung</button>`;
  const draw = () => {
    root.querySelector('.muscles').innerHTML = muscleChips(libMuscle);
    root.querySelector('.ex-list').innerHTML = exerciseListHtml(filterExercises(libQuery, libMuscle));
  };
  draw();
  root.querySelector('.search').addEventListener('input', (e) => { libQuery = e.target.value; draw(); });
  root.addEventListener('click', async (e) => {
    const m = e.target.closest('[data-muscle]');
    if (m) { libMuscle = m.dataset.muscle; draw(); return; }
    const ex = e.target.closest('[data-ex]');
    if (ex) { go(`#/exercise/${encodeURIComponent(ex.dataset.ex)}`); return; }
    if (e.target.closest('[data-act=new]')) {
      const id = await createExercise(libQuery);
      if (id) draw();
    }
  });
}

export function exerciseDetailView(root, id) {
  const ex = exercise(id);
  const hist = exerciseHistory(id);
  let best = null;
  for (const h of hist) for (const s of h.sets) if (s.type !== 'w' && s.w != null && (!best || s.w > best.w || (s.w === best.w && s.r > best.r))) best = s;
  root.innerHTML = `
    ${pageHead(ex.name, { backHref: '#/gym/exercises' })}
    <p class="muted center">${esc(ex.muscle)}${ex.equipment ? ' · ' + esc(ex.equipment) : ''}</p>
    <div class="stats3 card">
      <div><b>${hist.length}</b><span>Einheiten</span></div>
      <div><b>${best ? fmtW(best.w, true) : '–'}</b><span>Schwerster Satz</span></div>
      <div><b>${best ? best.r : '–'}</b><span>Wdh. dabei</span></div>
    </div>
    <h3 class="group">Verlauf</h3>
    ${hist.length ? hist.slice(0, 30).map((h) => `
      <a class="card act-item" href="#/workout/${h.workout.id}">
        <div class="grow"><b>${fmtDate(h.workout.date)}</b>
        <span class="muted small">${h.sets.map((s) => `${s.type === 'w' ? 'W ' : ''}${s.w != null ? fmtW(s.w) : 'KG'}×${s.r}`).join(' · ')}</span></div>
        ${ICON_CHEVRON}
      </a>`).join('') : '<p class="empty">Diese Übung hast du noch nicht gemacht.</p>'}
    ${ex.custom ? `<div class="row gap">
      <button class="btn secondary grow" data-act="edit">Bearbeiten</button>
      <button class="btn ghost danger-text grow" data-act="del">Löschen</button></div>` : ''}`;
  root.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    if (t.dataset.act === 'edit') {
      if (await createExercise('', ex)) rerender();
    } else if (t.dataset.act === 'del') {
      const used = hist.length || D.plans.some((p) => p.days.some((d) => d.exercises.some((x) => x.exerciseId === id)));
      if (used) {
        await confirmDlg('Diese Übung wird in Workouts oder Plänen verwendet und kann nicht gelöscht werden.', { ok: 'OK', cancel: 'Schließen' });
        return;
      }
      if (!(await confirmDlg(`„${ex.name}“ löschen?`, { ok: 'Löschen', danger: true }))) return;
      D.customExercises = D.customExercises.filter((x) => x.id !== id);
      save();
      go('#/gym/exercises', true);
    }
  });
}
