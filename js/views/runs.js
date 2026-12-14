// Laufen: Liste + Lauf eintragen/bearbeiten
import { D, save, sortRuns, RUN_TYPES, fmtDist, fmtPace, dFromDisp, dToDisp, dUnit } from '../store.js';
import { go } from '../router.js';
import { confirmDlg, toast, pageHead, ICON_CHEVRON } from '../ui.js';
import { esc, uid, dayKey, fmtDate, fmtDur, monthKey, fmtMonth, weekStart, fmtNum, pad } from '../util.js';

export function runTypeBadge(type) {
  return `<span class="badge run-${esc(type)}">${esc(RUN_TYPES[type] || 'Lauf')}</span>`;
}

function sumKm(runs) {
  return runs.reduce((s, r) => s + (r.distance || 0), 0);
}

export function runsView(root) {
  const now = new Date();
  const wk = dayKey(weekStart(now));
  const mk = monthKey(now);
  const yk = String(now.getFullYear());
  const list = [...D.runs].reverse();
  const byMonth = new Map();
  for (const r of list) {
    const k = monthKey(r.date);
    if (!byMonth.has(k)) byMonth.set(k, []);
    byMonth.get(k).push(r);
  }
  root.innerHTML = `
    <h1 class="title">Laufen</h1>
    <div class="stats3 card">
      <div><b>${fmtDist(sumKm(D.runs.filter((r) => r.date >= wk)))}</b><span>Diese Woche</span></div>
      <div><b>${fmtDist(sumKm(D.runs.filter((r) => monthKey(r.date) === mk)))}</b><span>Dieser Monat</span></div>
      <div><b>${fmtDist(sumKm(D.runs.filter((r) => r.date.startsWith(yk))))}</b><span>${yk}</span></div>
    </div>
    <a class="btn primary block run-accent" href="#/run/new">+ Lauf eintragen</a>
    ${[...byMonth].map(([k, runs]) => `
      <h3 class="group">${fmtMonth(k)} <span class="muted">· ${fmtDist(sumKm(runs))} · ${runs.length} ${runs.length === 1 ? 'Lauf' : 'Läufe'}</span></h3>
      ${runs.map(runItem).join('')}`).join('') || '<p class="empty">Noch keine Läufe eingetragen.</p>'}`;
}

export function runItem(r) {
  return `<a class="card act-item run" href="#/run/${r.id}">
    <div class="grow">
      <div class="row gap-s"><b>${fmtDist(r.distance)}</b>${runTypeBadge(r.type)}</div>
      <span class="muted small">${fmtDate(r.date)} · ${fmtDur(r.duration)} · ${fmtPace(r.distance, r.duration)}</span>
    </div>${ICON_CHEVRON}</a>`;
}

let draft = null;

export function runEditView(root, id, presetType) {
  const isNew = id === 'new';
  if (isNew) {
    if (!draft || draft.id !== 'new') {
      const n = new Date();
      draft = { id: 'new', date: dayKey(n), time: `${pad(n.getHours())}:${pad(n.getMinutes())}`, distance: null, duration: null, type: RUN_TYPES[presetType] ? presetType : 'easy', notes: '' };
    }
  } else {
    const r = D.runs.find((x) => x.id === id);
    if (!r) { go('#/runs', true); return; }
    if (!draft || draft.id !== id) draft = { ...r };
  }
  const r = draft;
  const h = r.duration ? Math.floor(r.duration / 3600) : '';
  const m = r.duration ? Math.floor((r.duration % 3600) / 60) : '';
  const s = r.duration ? Math.round(r.duration % 60) : '';

  root.innerHTML = `
    ${pageHead(isNew ? 'Lauf eintragen' : 'Lauf', { backHref: '#/runs', right: '<button class="btn primary sm run-accent" data-act="save">Speichern</button>' })}
    <section class="card form">
      <div class="row gap">
        <label class="field grow"><span>Datum</span><input type="date" class="input" data-f="date" value="${esc(r.date)}"></label>
        <label class="field"><span>Uhrzeit</span><input type="time" class="input" data-f="time" value="${esc(r.time || '')}"></label>
      </div>
      <div class="field"><span>Art des Laufs</span>
        <div class="chips wrap">${Object.entries(RUN_TYPES).map(([k, l]) => `<button class="chip ${r.type === k ? 'on' : ''}" data-type="${k}">${l}</button>`).join('')}</div>
      </div>
      <label class="field"><span>Distanz (${dUnit()})</span>
        <input class="input big" inputmode="decimal" data-f="distance" value="${r.distance ? fmtNum(dToDisp(r.distance), 2) : ''}" placeholder="0,00"></label>
      <div class="field"><span>Zeit</span>
        <div class="dur-inputs">
          <input class="input num" inputmode="numeric" pattern="[0-9]*" data-f="h" value="${h}" placeholder="0"><span>h</span>
          <input class="input num" inputmode="numeric" pattern="[0-9]*" data-f="m" value="${m}" placeholder="00"><span>min</span>
          <input class="input num" inputmode="numeric" pattern="[0-9]*" data-f="s" value="${s}" placeholder="00"><span>s</span>
        </div>
      </div>
      <div class="pace-out">Pace: <b>${fmtPace(r.distance, r.duration)}</b></div>
      <label class="field"><span>Notizen</span><textarea class="input" data-f="notes" rows="3" placeholder="Wie lief’s? Strecke, Gefühl, Wetter…">${esc(r.notes || '')}</textarea></label>
    </section>
    ${isNew ? '' : '<button class="btn ghost danger-text block" data-act="del">Lauf löschen</button>'}`;

  const readDuration = () => {
    const v = (f) => parseInt(root.querySelector(`[data-f=${f}]`).value, 10) || 0;
    const sec = v('h') * 3600 + v('m') * 60 + v('s');
    return sec || null;
  };
  const updatePace = () => {
    root.querySelector('.pace-out b').textContent = fmtPace(r.distance, r.duration);
  };

  root.addEventListener('input', (e) => {
    const f = e.target.dataset.f;
    if (!f) return;
    const v = e.target.value;
    if (f === 'date') r.date = v;
    else if (f === 'time') r.time = v;
    else if (f === 'notes') r.notes = v;
    else if (f === 'distance') r.distance = dFromDisp(v);
    else if (['h', 'm', 's'].includes(f)) r.duration = readDuration();
    updatePace();
  });

  root.addEventListener('click', async (e) => {
    const chip = e.target.closest('[data-type]');
    if (chip) {
      r.type = chip.dataset.type;
      root.querySelectorAll('[data-type]').forEach((c) => c.classList.toggle('on', c === chip));
      return;
    }
    const t = e.target.closest('[data-act]');
    if (!t) return;
    if (t.dataset.act === 'save') {
      if (!r.date) { toast('Bitte ein Datum wählen'); return; }
      if (!r.distance || r.distance <= 0) { toast('Bitte die Distanz eintragen'); return; }
      if (!r.duration) { toast('Bitte die Zeit eintragen'); return; }
      if (isNew) {
        D.runs.push({ ...r, id: uid() });
        toast('Lauf gespeichert 🏃');
      } else {
        const i = D.runs.findIndex((x) => x.id === id);
        D.runs[i] = { ...r };
      }
      draft = null;
      sortRuns();
      save();
      go('#/runs', true);
    } else if (t.dataset.act === 'del') {
      if (!(await confirmDlg('Diesen Lauf löschen?', { ok: 'Löschen', danger: true }))) return;
      D.runs = D.runs.filter((x) => x.id !== id);
      draft = null;
      save();
      go('#/runs', true);
    }
  });

  return () => {
    // Entwurf verwerfen, wenn man die Seite ohne Speichern verlässt
    if (!location.hash.startsWith('#/run/')) draft = null;
  };
}
