// Workout loggen (live), ansehen und nachträglich bearbeiten
import {
  D, save, exercise, lastSets, sortWorkouts, workoutVolume, workoutSetCount, workoutDuration,
  fmtW, wFromDisp, wUnit, fmtVolume, SET_TYPES, planDay, targetRepsNum,
} from '../store.js';
import { go } from '../router.js';
import { pickExercise } from './picker.js';
import { startRest, stopRest } from '../timer.js';
import { actionSheet, confirmDlg, toast, pageHead, ICON_CHECK, ICON_DOTS } from '../ui.js';
import { computePRs, checkPR, overloadHint } from '../stats.js';
import { esc, uid, clone, fmtDur, fmtDurShort, fmtDate, fmtTime, dayKey, vibrate } from '../util.js';

const newSet = (type = 'n') => ({ w: null, r: null, type, done: false });

// Aufwärmsätze aus dem Arbeitsgewicht: (leere Stange,) 40 %, 60 %, 80 %
export function warmupSets(workKg, equipment) {
  const LB = 0.45359237;
  const lbs = wUnit() === 'lbs';
  const step = equipment === 'Kurzhantel' ? (lbs ? 5 * LB : 2)
    : equipment === 'Maschine' || equipment === 'Kabelzug' ? (lbs ? 10 * LB : 5)
    : lbs ? 5 * LB : 2.5;
  const round = (v) => Math.max(step, Math.round(v / step) * step);
  const out = [];
  if (equipment === 'Langhantel' || equipment === 'SZ-Stange') {
    const bar = equipment === 'SZ-Stange' ? (lbs ? 25 * LB : 10) : lbs ? 45 * LB : 20;
    if (workKg >= bar * 1.6) out.push({ w: bar, r: 10 });
  }
  for (const [pct, r] of [[0.4, 8], [0.6, 5], [0.8, 3]]) {
    const w = round(workKg * pct);
    if (w < workKg - 1e-6 && (!out.length || w > out[out.length - 1].w + 1e-6)) out.push({ w, r });
  }
  return out;
}

export async function startWorkout(planId = null, dayId = null) {
  if (D.active) {
    const ok = await confirmDlg('Es läuft schon ein Workout. Möchtest du es fortsetzen?', { ok: 'Fortsetzen' });
    if (ok) go('#/workout');
    return;
  }
  const day = planId ? planDay(planId, dayId) : null;
  const w = {
    id: uid(),
    date: new Date().toISOString(),
    end: null,
    planId: day ? planId : null,
    dayId: day ? dayId : null,
    name: day ? day.name : 'Freies Training',
    notes: '',
    exercises: [],
  };
  if (day) {
    for (const pe of day.exercises) {
      const n = Math.min(20, Math.max(1, Number(pe.sets) || 3));
      w.exercises.push({ exerciseId: pe.exerciseId, target: pe.reps || '', sets: Array.from({ length: n }, () => newSet()) });
    }
  }
  D.active = w;
  save();
  go('#/workout');
}

// ---------- Live-Workout ----------
export function activeWorkoutView(root) {
  if (!D.active) {
    root.innerHTML = `${pageHead('Training', { backHref: '#/gym' })}
      <div class="empty-state card">
        <p>Gerade läuft kein Workout.</p>
        <button class="btn primary" data-act="free">Freies Training starten</button>
        <a class="btn ghost" href="#/gym">Zu deinen Plänen</a>
      </div>`;
    root.addEventListener('click', (e) => { if (e.target.closest('[data-act=free]')) startWorkout(); });
    return;
  }
  return editor(root, D.active, true);
}

// ---------- Nachträglich bearbeiten ----------
let editCopy = null;

export function workoutEditView(root, id) {
  if (editCopy && editCopy.id === id) return editor(root, editCopy, false);
  const orig = D.workouts.find((x) => x.id === id);
  if (!orig) { go('#/gym/history', true); return; }
  if (!editCopy || editCopy.id !== id) editCopy = clone(orig);
  return editor(root, editCopy, false);
}

// Neues Workout nachtragen (z. B. vergessen zu loggen)
export function newPastWorkout() {
  const now = new Date();
  now.setHours(18, 0, 0, 0);
  const w = { id: uid(), date: now.toISOString(), end: new Date(now.getTime() + 3600e3).toISOString(), planId: null, dayId: null, name: 'Training', notes: '', exercises: [], isNew: true };
  editCopy = w;
  go(`#/workout/${w.id}/edit`);
}

function editor(root, w, live) {
  let prBests = null;
  const draw = () => {
    root.innerHTML = `
      ${pageHead(live ? 'Training' : w.isNew ? 'Nachtragen' : 'Bearbeiten', {
        backHref: live ? '#/' : w.isNew ? '#/gym/history' : `#/workout/${w.id}`,
        right: `<button class="btn primary sm" data-act="finish">${live ? 'Beenden' : 'Speichern'}</button>`,
      })}
      <div class="card wk-top">
        <input class="input title-input" data-f="name" value="${esc(w.name)}" aria-label="Name des Workouts">
        ${live
          ? `<div class="muted small"><span class="elapsed">${fmtDur((Date.now() - new Date(w.date)) / 1000)}</span> · seit ${fmtTime(w.date)} Uhr</div>`
          : `<div class="row gap">
              <label class="field grow"><span>Datum</span><input type="date" class="input" data-f="date" value="${dayKey(w.date)}"></label>
              <label class="field"><span>Dauer (min)</span><input class="input num" inputmode="numeric" data-f="dur" value="${Math.round((workoutDuration(w) || 0) / 60)}"></label>
            </div>`}
      </div>
      ${w.exercises.map((e, ei) => exerciseCard(w, e, ei, live)).join('')}
      ${!w.exercises.length ? '<p class="empty">Noch keine Übungen – füge unten eine hinzu.</p>' : ''}
      <button class="btn secondary block" data-act="add-ex">+ Übung hinzufügen</button>
      <textarea class="input notes" data-f="notes" placeholder="Notizen zum Training…" rows="2">${esc(w.notes || '')}</textarea>
      ${live
        ? '<button class="btn ghost danger-text block" data-act="discard">Workout verwerfen</button>'
        : '<button class="btn ghost block" data-act="cancel">Abbrechen</button>'}`;
  };
  draw();

  const persist = () => { if (live) save(); };

  root.addEventListener('input', (e) => {
    const f = e.target.dataset.f;
    if (!f) return;
    const v = e.target.value;
    if (f === 'name') w.name = v;
    else if (f === 'notes') w.notes = v;
    else if (f === 'date') {
      if (!v) return;
      const dur = (workoutDuration(w) || 3600) * 1000;
      const start = new Date(`${v}T${fmtTime(w.date)}`);
      w.date = start.toISOString();
      w.end = new Date(start.getTime() + dur).toISOString();
    } else if (f === 'dur') {
      const m = parseInt(v, 10);
      if (m > 0) w.end = new Date(new Date(w.date).getTime() + m * 60e3).toISOString();
    } else if (f === 'w' || f === 'r') {
      const row = e.target.closest('.set-row');
      const s = w.exercises[row.dataset.ei].sets[row.dataset.si];
      if (f === 'w') s.w = wFromDisp(v);
      else { const n = parseInt(v, 10); s.r = Number.isNaN(n) ? null : n; }
    }
    persist();
  });

  root.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    const row = t.closest('.set-row');
    const card = t.closest('[data-card]');
    const ei = row ? Number(row.dataset.ei) : card ? Number(card.dataset.card) : null;
    const si = row ? Number(row.dataset.si) : null;

    if (act === 'toggle-done') {
      const s = w.exercises[ei].sets[si];
      if (!s.done) {
        const inW = row.querySelector('[data-f=w]');
        const inR = row.querySelector('[data-f=r]');
        if (s.w == null && inW.placeholder) s.w = wFromDisp(inW.placeholder);
        if (s.r == null && inR.placeholder) s.r = parseInt(inR.placeholder, 10) || null;
        if (!s.r) { toast('Bitte Wiederholungen eintragen'); inR.focus(); return; }
        s.done = true;
        vibrate(20);
        if (live) {
          startRest(D.settings.restSec);
          const ex = w.exercises[ei];
          if (!prBests) prBests = computePRs().bests;
          const best = { ...(prBests.get(ex.exerciseId) || { w: 0, e1: 0, vol: 0 }) };
          ex.sets.forEach((x, i) => { if (i < si && x.done) checkPR(x, best); });
          const types = checkPR(s, best);
          if (types.length) {
            s.pr = true;
            setTimeout(() => toast(`🏆 Neuer Rekord: ${exercise(ex.exerciseId).name} (${types.join(', ')})`, 3200), 50);
          }
        }
      } else {
        s.done = false;
        delete s.pr;
      }
      persist();
      draw();
    } else if (act === 'set-menu') {
      const s = w.exercises[ei].sets[si];
      const opts = Object.entries(SET_TYPES).map(([k, label]) => ({ label: (k === s.type ? '✓ ' : '') + label, value: k }));
      opts.push({ label: 'Satz löschen', value: 'del', danger: true });
      const v = await actionSheet('Satz', opts);
      if (!v) return;
      if (v === 'del') w.exercises[ei].sets.splice(si, 1);
      else s.type = v;
      persist();
      draw();
    } else if (act === 'add-set') {
      w.exercises[ei].sets.push(newSet());
      persist();
      draw();
    } else if (act === 'ex-menu') {
      const exs = w.exercises;
      const v = await actionSheet(exercise(exs[ei].exerciseId).name, [
        { label: 'Aufwärmsätze berechnen', sub: 'aus dem Gewicht des ersten Arbeitssatzes', value: 'calc-warm' },
        { label: 'Aufwärmsatz hinzufügen', value: 'warm' },
        ...(ei > 0 ? [{ label: 'Nach oben', value: 'up' }] : []),
        ...(ei < exs.length - 1 ? [{ label: 'Nach unten', value: 'down' }] : []),
        { label: 'Übung austauschen', value: 'swap' },
        { label: 'Übung entfernen', value: 'del', danger: true },
      ]);
      if (!v) return;
      if (v === 'calc-warm') {
        const sets = exs[ei].sets;
        const wi = sets.findIndex((s) => s.type !== 'w');
        let workKg = wi >= 0 ? sets[wi].w : null;
        if (workKg == null && wi >= 0) {
          const ph = root.querySelector(`.set-row[data-ei="${ei}"][data-si="${wi}"] [data-f=w]`)?.placeholder;
          workKg = ph ? wFromDisp(ph) : null;
        }
        if (!workKg) { toast('Trag zuerst das Gewicht für den ersten Arbeitssatz ein'); return; }
        const ws = warmupSets(workKg, exercise(exs[ei].exerciseId).equipment);
        if (!ws.length) { toast('Bei diesem Gewicht sind keine Aufwärmsätze nötig'); return; }
        exs[ei].sets = [...ws.map((x) => ({ ...newSet('w'), w: x.w, r: x.r })), ...sets.filter((s) => s.type !== 'w' || s.done)];
      } else if (v === 'warm') {
        const sets = exs[ei].sets;
        const idx = sets.findIndex((s) => s.type !== 'w');
        sets.splice(idx === -1 ? sets.length : idx, 0, newSet('w'));
      } else if (v === 'up') [exs[ei - 1], exs[ei]] = [exs[ei], exs[ei - 1]];
      else if (v === 'down') [exs[ei + 1], exs[ei]] = [exs[ei], exs[ei + 1]];
      else if (v === 'swap') {
        const id = await pickExercise();
        if (!id) return;
        exs[ei].exerciseId = id;
      } else if (v === 'del') {
        const hasDone = exs[ei].sets.some((s) => s.done);
        if (hasDone && !(await confirmDlg('Übung mit allen Sätzen entfernen?', { ok: 'Entfernen', danger: true }))) return;
        exs.splice(ei, 1);
      }
      persist();
      draw();
    } else if (act === 'add-ex') {
      const id = await pickExercise();
      if (!id) return;
      const prev = lastSets(id, w.id);
      const n = prev ? Math.max(1, prev.filter((s) => s.type !== 'w').length) : 3;
      w.exercises.push({ exerciseId: id, target: '', sets: Array.from({ length: n }, () => newSet()) });
      persist();
      draw();
      requestAnimationFrame(() => root.querySelector(`[data-card="${w.exercises.length - 1}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    } else if (act === 'finish') {
      finish(w, live);
    } else if (act === 'discard') {
      if (!(await confirmDlg('Workout wirklich verwerfen? Alle Einträge gehen verloren.', { ok: 'Verwerfen', danger: true }))) return;
      D.active = null;
      stopRest();
      save();
      go('#/gym', true);
    } else if (act === 'cancel') {
      editCopy = null;
      go(w.isNew ? '#/gym/history' : `#/workout/${w.id}`, true);
    }
  });

  if (live) {
    const iv = setInterval(() => {
      const el = root.querySelector('.elapsed');
      if (el) el.textContent = fmtDur((Date.now() - new Date(w.date)) / 1000);
    }, 1000);
    return () => clearInterval(iv);
  }
}

function exerciseCard(w, e, ei, live) {
  const ex = exercise(e.exerciseId);
  const prev = lastSets(e.exerciseId, w.id, live ? null : w.date);
  const hint = live ? overloadHint(e.exerciseId, e.target, w.id) : null;
  const counter = { warm: 0, work: 0 };
  let workN = 0;
  const rows = e.sets.map((s, si) => {
    const warm = s.type === 'w';
    const nth = warm ? counter.warm++ : counter.work++;
    if (!warm) workN++;
    const p = prev ? prev.filter((x) => (x.type === 'w') === warm)[nth] : null;
    const before = si > 0 ? e.sets[si - 1] : null;
    const label = warm ? 'W' : s.type === 'd' ? 'D' : s.type === 'f' ? 'F' : String(workN);
    let phW = '';
    let phR = '';
    if (p) { phW = p.w != null ? fmtW(p.w) : ''; phR = p.r ?? ''; }
    else if (before && !warm && before.type !== 'w') { phW = before.w != null ? fmtW(before.w) : ''; phR = before.r ?? ''; }
    if (phR === '' && !warm) phR = targetRepsNum(e.target) ?? '';
    if (hint && hint.kind === 'weight' && !warm) { phW = fmtW(hint.w); phR = hint.r; }
    const prevTxt = p ? `${p.w != null ? fmtW(p.w) : '0'} × ${p.r}` : e.target && !warm ? `Ziel ${esc(e.target)}` : '–';
    return `<div class="set-row ${s.done ? 'done' : ''}" data-ei="${ei}" data-si="${si}">
      <button class="set-type t-${s.type}" data-act="set-menu" aria-label="Satztyp">${label}</button>
      <span class="prev">${prevTxt}</span>
      <input class="input num" inputmode="decimal" data-f="w" value="${s.w != null ? fmtW(s.w) : ''}" placeholder="${esc(phW)}" aria-label="Gewicht">
      <input class="input num" inputmode="numeric" pattern="[0-9]*" data-f="r" value="${s.r ?? ''}" placeholder="${esc(String(phR))}" aria-label="Wiederholungen">
      <button class="check ${s.done ? 'on' : ''} ${s.pr && s.done ? 'pr' : ''}" data-act="toggle-done" aria-label="Satz erledigt">${s.pr && s.done ? '🏆' : ICON_CHECK}</button>
    </div>`;
  }).join('');
  const hintHtml = !hint ? '' : hint.kind === 'weight'
    ? `<div class="hint-line">📈 <span>Letztes Mal alle Sätze geschafft – heute <b>${fmtW(hint.w, true)}</b> statt ${fmtW(hint.from, true)}</span></div>`
    : `<div class="hint-line">📈 <span>${esc(hint.text)}</span></div>`;
  return `<section class="card ex-card" data-card="${ei}">
    <div class="ex-head">
      <a href="#/exercise/${esc(e.exerciseId)}" class="ex-title"><h3>${esc(ex.name)}</h3><span class="muted small">${esc(ex.muscle)}${e.target ? ' · Ziel ' + esc(e.target) + ' Wdh.' : ''}</span></a>
      <button class="icon-btn" data-act="ex-menu" aria-label="Optionen">${ICON_DOTS}</button>
    </div>
    ${hintHtml}
    <div class="set-row head"><span>Satz</span><span>Vorher</span><span>${wUnit()}</span><span>Wdh.</span><span></span></div>
    ${rows}
    <button class="btn link" data-act="add-set">+ Satz</button>
  </section>`;
}

async function finish(w, live) {
  const undone = w.exercises.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
  const cleaned = w.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length);
  if (!cleaned.length) {
    if (live) {
      if (await confirmDlg('Du hast noch keinen Satz abgehakt. Workout verwerfen?', { ok: 'Verwerfen', danger: true })) {
        D.active = null;
        stopRest();
        save();
        go('#/gym', true);
      }
    } else {
      toast('Mindestens ein Satz muss abgehakt sein');
    }
    return;
  }
  let msg = live ? 'Workout beenden und speichern?' : 'Änderungen speichern?';
  if (undone) msg += ` ${undone} nicht abgehakte${undone === 1 ? 'r Satz wird' : ' Sätze werden'} nicht gespeichert.`;
  if ((live || undone) && !(await confirmDlg(msg, { ok: live ? 'Beenden' : 'Speichern' }))) return;

  w.exercises = cleaned;
  if (live) {
    w.end = new Date().toISOString();
    D.workouts.push(w);
    D.active = null;
    stopRest();
    toast('Workout gespeichert 💪');
  } else {
    delete w.isNew;
    const i = D.workouts.findIndex((x) => x.id === w.id);
    if (i === -1) D.workouts.push(w);
    else D.workouts[i] = w;
    editCopy = null;
  }
  sortWorkouts();
  save();
  go(`#/workout/${w.id}`, true);
}

// ---------- Detailansicht ----------
export function workoutDetailView(root, id) {
  const w = D.workouts.find((x) => x.id === id);
  if (!w) {
    root.innerHTML = `${pageHead('Workout', { backHref: '#/gym/history' })}<p class="empty">Workout nicht gefunden.</p>`;
    return;
  }
  const dur = workoutDuration(w);
  const prMarks = computePRs().byWorkout.get(w.id) || new Map();
  root.innerHTML = `
    ${pageHead(w.name, { backHref: '#/gym/history' })}
    ${prMarks.size ? `<div class="pr-banner">🏆 ${prMarks.size} ${prMarks.size === 1 ? 'neuer Rekord' : 'neue Rekorde'} in diesem Workout</div>` : ''}
    <p class="muted center">${fmtDate(w.date)} · ${fmtTime(w.date)} Uhr</p>
    <div class="stats3 card">
      <div><b>${dur ? fmtDurShort(dur) : '–'}</b><span>Dauer</span></div>
      <div><b>${fmtVolume(workoutVolume(w))}</b><span>Volumen</span></div>
      <div><b>${workoutSetCount(w)}</b><span>Sätze</span></div>
    </div>
    ${w.exercises.map((e, ei) => {
      const ex = exercise(e.exerciseId);
      let n = 0;
      return `<section class="card">
        <a class="ex-title" href="#/exercise/${esc(e.exerciseId)}"><h3>${esc(ex.name)}</h3><span class="muted small">${esc(ex.muscle)}</span></a>
        <div class="set-list">${e.sets.map((s, si) => {
          if (s.type !== 'w') n++;
          const label = s.type === 'w' ? 'W' : s.type === 'd' ? 'D' : s.type === 'f' ? 'F' : String(n);
          return `<div class="set-line"><span class="set-type t-${s.type} sm">${label}</span><span>${s.w != null ? fmtW(s.w, true) : 'Körpergewicht'} × ${s.r}</span>${prMarks.has(`${ei}:${si}`) ? `<span class="pr-tag">🏆 ${esc(prMarks.get(`${ei}:${si}`).join(' · '))}</span>` : ''}</div>`;
        }).join('')}</div>
      </section>`;
    }).join('')}
    ${w.notes ? `<section class="card"><h3>Notizen</h3><p class="pre">${esc(w.notes)}</p></section>` : ''}
    <div class="row gap">
      <a class="btn secondary grow" href="#/workout/${w.id}/edit">Bearbeiten</a>
      <button class="btn ghost danger-text grow" data-act="del">Löschen</button>
    </div>`;
  root.addEventListener('click', async (e) => {
    if (!e.target.closest('[data-act=del]')) return;
    if (!(await confirmDlg('Dieses Workout löschen?', { ok: 'Löschen', danger: true }))) return;
    D.workouts = D.workouts.filter((x) => x.id !== id);
    save();
    go('#/gym/history', true);
  });
}
