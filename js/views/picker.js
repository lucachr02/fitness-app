// Übungsauswahl (Sheet) + "Eigene Übung anlegen"
import { D, allExercises, save } from '../store.js';
import { MUSCLES, EQUIPMENT } from '../exercises.js';
import { sheet, toast } from '../ui.js';
import { esc, uid } from '../util.js';

export function exerciseListHtml(list) {
  if (!list.length) return '<p class="empty small">Keine Übung gefunden.</p>';
  return list
    .map((e) => `<button class="list-item" data-ex="${esc(e.id)}">
      <span>${esc(e.name)}</span><span class="muted small">${esc(e.muscle)}${e.equipment ? ' · ' + esc(e.equipment) : ''}</span>
    </button>`)
    .join('');
}

export function filterExercises(q, muscle) {
  const s = q.trim().toLowerCase();
  return allExercises()
    .filter((e) => (!muscle || e.muscle === muscle) && (!s || e.name.toLowerCase().includes(s)))
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
}

export function muscleChips(active) {
  return `<div class="chips scroll-x">
    <button class="chip ${!active ? 'on' : ''}" data-muscle="">Alle</button>
    ${MUSCLES.map((m) => `<button class="chip ${active === m ? 'on' : ''}" data-muscle="${esc(m)}">${esc(m)}</button>`).join('')}
  </div>`;
}

export function pickExercise() {
  return new Promise((resolve) => {
    let q = '';
    let muscle = '';
    sheet({
      title: 'Übung hinzufügen',
      className: 'tall',
      html: `
        <input class="input search" type="search" placeholder="Übung suchen…" autocomplete="off">
        <div class="muscles"></div>
        <div class="list ex-list"></div>
        <button class="btn ghost block" data-new>+ Eigene Übung anlegen</button>`,
      onClose: (v) => resolve(v ?? null),
      onMount: (body, close) => {
        const list = body.querySelector('.ex-list');
        const musclesEl = body.querySelector('.muscles');
        const draw = () => {
          musclesEl.innerHTML = muscleChips(muscle);
          list.innerHTML = exerciseListHtml(filterExercises(q, muscle));
        };
        draw();
        body.querySelector('.search').addEventListener('input', (e) => { q = e.target.value; draw(); });
        body.addEventListener('click', async (e) => {
          const m = e.target.closest('[data-muscle]');
          if (m) { muscle = m.dataset.muscle; draw(); return; }
          const ex = e.target.closest('[data-ex]');
          if (ex) { close(ex.dataset.ex); return; }
          if (e.target.closest('[data-new]')) {
            const id = await createExercise(q);
            if (id) close(id);
          }
        });
      },
    });
  });
}

export function createExercise(prefill = '', existing = null) {
  return new Promise((resolve) => {
    const ex = existing || { name: prefill, muscle: 'Brust', equipment: 'Kurzhantel' };
    sheet({
      title: existing ? 'Übung bearbeiten' : 'Eigene Übung',
      html: `
        <label class="field"><span>Name</span><input class="input" name="name" value="${esc(ex.name)}" autocomplete="off"></label>
        <label class="field"><span>Muskelgruppe</span><select class="input" name="muscle">
          ${MUSCLES.map((m) => `<option ${m === ex.muscle ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
        <label class="field"><span>Equipment</span><select class="input" name="equipment">
          ${EQUIPMENT.map((m) => `<option ${m === ex.equipment ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
        <button class="btn primary block" data-save>Speichern</button>`,
      onClose: (v) => resolve(v ?? null),
      onMount: (body, close) => {
        body.querySelector('[data-save]').addEventListener('click', () => {
          const name = body.querySelector('[name=name]').value.trim();
          if (!name) { toast('Bitte einen Namen eingeben'); return; }
          const muscle = body.querySelector('[name=muscle]').value;
          const equipment = body.querySelector('[name=equipment]').value;
          if (existing) {
            Object.assign(existing, { name, muscle, equipment });
            save();
            close(existing.id);
          } else {
            const id = 'c-' + uid();
            D.customExercises.push({ id, name, muscle, equipment, custom: true });
            save();
            close(id);
          }
        });
      },
    });
  });
}
