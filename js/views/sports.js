// Andere Aktivitäten: Fußball, Padel, Radfahren … eintragen, ansehen, bearbeiten
import { D, save, sortSports, SPORTS, SPORT_LEVELS, sportIcon, sportName, customSportTypes } from '../store.js';
import { go } from '../router.js';
import { sheet, confirmDlg, toast, pageHead, ICON_CHEVRON } from '../ui.js';
import { esc, uid, dayKey, fmtDate, fmtDurShort, monthKey, fmtMonth, pad } from '../util.js';
import { selectDay } from './calendar.js';

export function sportItem(r, withDate = false) {
  const info = [withDate ? fmtDate(r.date) : '', fmtDurShort(r.duration), SPORT_LEVELS[r.level] || ''].filter(Boolean).join(' · ');
  return `<a class="card act-item sport" href="#/sport/${r.id}">
    <span class="act-icon sport">${sportIcon(r.type)}</span>
    <div class="grow"><b>${esc(sportName(r.type))}</b><span class="muted small">${info}</span></div>${ICON_CHEVRON}</a>`;
}

// Eigene Sportart benennen -> Typ-ID "x:Name"
export function askCustomSport() {
  return new Promise((resolve) => {
    sheet({
      title: 'Eigene Sportart',
      html: `<label class="field"><span>Name</span><input class="input" name="name" maxlength="30" placeholder="z. B. Squash" autocomplete="off"></label>
        <button class="btn primary block sport-accent" data-save>Übernehmen</button>`,
      onClose: (v) => resolve(v ?? null),
      onMount: (body, close) => {
        body.querySelector('[data-save]').addEventListener('click', () => {
          const name = body.querySelector('[name=name]').value.trim();
          if (!name) { toast('Bitte einen Namen eingeben'); return; }
          const same = (n) => n.toLowerCase() === name.toLowerCase();
          const known = Object.keys(SPORTS).find((k) => same(SPORTS[k][1])) || customSportTypes().find((t) => same(sportName(t)));
          close(known || `x:${name}`);
        });
      },
    });
  });
}

export function sportsView(root) {
  const byMonth = new Map();
  for (const r of [...D.sports].reverse()) {
    const k = monthKey(r.date);
    if (!byMonth.has(k)) byMonth.set(k, []);
    byMonth.get(k).push(r);
  }
  root.innerHTML = `
    ${pageHead('Andere Aktivitäten', { backHref: '#/stats' })}
    <a class="btn primary block sport-accent" href="#/sport/new">+ Aktivität eintragen</a>
    ${[...byMonth].map(([k, list]) => `
      <h3 class="group">${fmtMonth(k)} <span class="muted">· ${list.length}× · ${fmtDurShort(list.reduce((a, r) => a + r.duration, 0))}</span></h3>
      ${list.map((r) => sportItem(r, true)).join('')}`).join('') || '<p class="empty">Noch keine Aktivitäten eingetragen.</p>'}`;
}

export function sportEditView(root, id, presetType, presetDate) {
  const isNew = id === 'new';
  let r;
  if (isNew) {
    const n = new Date();
    const known = SPORTS[presetType] || String(presetType || '').startsWith('x:');
    r = {
      date: /^\d{4}-\d{2}-\d{2}$/.test(presetDate || '') ? presetDate : dayKey(n),
      time: `${pad(n.getHours())}:${pad(n.getMinutes())}`,
      // sonst die zuletzt eingetragene Sportart vorschlagen
      type: known ? presetType : D.sports[D.sports.length - 1]?.type || 'football',
      duration: 3600,
      level: '',
      notes: '',
    };
  } else {
    const orig = D.sports.find((x) => x.id === id);
    if (!orig) { go('#/sports', true); return; }
    r = { ...orig };
  }

  const typeChips = () => {
    const types = [...new Set([...Object.keys(SPORTS), ...customSportTypes(), r.type])];
    return types.map((t) => `<button class="chip ${r.type === t ? 'on' : ''}" data-type="${esc(t)}">${sportIcon(t)} ${esc(sportName(t))}</button>`).join('')
      + '<button class="chip" data-act="custom">+ Eigene</button>';
  };
  const drawTypes = () => { root.querySelector('.sport-types').innerHTML = typeChips(); };

  root.innerHTML = `
    ${pageHead(isNew ? 'Aktivität eintragen' : 'Aktivität', { backHref: '#/calendar', right: '<button class="btn primary sm sport-accent" data-act="save">Speichern</button>' })}
    <section class="card form sport-form">
      <div class="field"><span>Sportart</span><div class="chips wrap sport-types">${typeChips()}</div></div>
      <div class="row gap">
        <label class="field grow"><span>Datum</span><input type="date" class="input" data-f="date" max="${dayKey()}" value="${esc(r.date)}"></label>
        <label class="field"><span>Uhrzeit</span><input type="time" class="input" data-f="time" value="${esc(r.time || '')}"></label>
      </div>
      <div class="field"><span>Dauer</span>
        <div class="dur-inputs two">
          <input class="input num" inputmode="numeric" pattern="[0-9]*" data-f="h" value="${Math.floor(r.duration / 3600)}" aria-label="Stunden"><span>h</span>
          <input class="input num" inputmode="numeric" pattern="[0-9]*" data-f="m" value="${Math.round((r.duration % 3600) / 60)}" aria-label="Minuten"><span>min</span>
        </div>
        <div class="chips wrap">${[30, 60, 90, 120].map((m) => `<button class="chip" data-min="${m}">${m} min</button>`).join('')}</div>
      </div>
      <div class="field"><span>Intensität (optional)</span>
        <div class="chips wrap">${Object.entries(SPORT_LEVELS).map(([k, l]) => `<button class="chip ${r.level === k ? 'on' : ''}" data-level="${k}">${l}</button>`).join('')}</div>
      </div>
      <label class="field"><span>Notizen</span><textarea class="input" data-f="notes" rows="3" placeholder="Ergebnis, Mitspieler, Gefühl …">${esc(r.notes || '')}</textarea></label>
    </section>
    ${isNew ? '' : '<button class="btn ghost danger-text block" data-act="del">Aktivität löschen</button>'}`;

  const inH = root.querySelector('[data-f=h]');
  const inM = root.querySelector('[data-f=m]');

  root.addEventListener('input', (e) => {
    const f = e.target.dataset.f;
    if (f === 'h' || f === 'm') r.duration = (parseInt(inH.value, 10) || 0) * 3600 + (parseInt(inM.value, 10) || 0) * 60;
    else if (f) r[f] = e.target.value;
  });

  root.addEventListener('click', async (e) => {
    const c = e.target.closest('.chip');
    if (c?.dataset.type) { r.type = c.dataset.type; drawTypes(); return; }
    if (c?.dataset.min) {
      const m = Number(c.dataset.min);
      r.duration = m * 60;
      inH.value = Math.floor(m / 60);
      inM.value = m % 60;
      return;
    }
    if (c?.dataset.level) {
      r.level = r.level === c.dataset.level ? '' : c.dataset.level;
      root.querySelectorAll('[data-level]').forEach((x) => x.classList.toggle('on', x.dataset.level === r.level));
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'custom') {
      const t = await askCustomSport();
      if (t) { r.type = t; drawTypes(); }
    } else if (act === 'save') {
      if (!r.date) { toast('Bitte ein Datum wählen'); return; }
      if (r.date > dayKey()) { toast('Das Datum liegt in der Zukunft'); return; }
      if (!(r.duration > 0) || r.duration > 24 * 3600) { toast('Bitte eine gültige Dauer eintragen'); return; }
      if (isNew) D.sports.push({ ...r, id: uid() });
      else D.sports[D.sports.findIndex((x) => x.id === id)] = r;
      sortSports();
      save();
      toast(`${sportName(r.type)} gespeichert ${sportIcon(r.type)}`);
      selectDay(r.date);
      go('#/calendar', true);
    } else if (act === 'del') {
      if (!(await confirmDlg('Diese Aktivität löschen?', { ok: 'Löschen', danger: true }))) return;
      D.sports = D.sports.filter((x) => x.id !== id);
      save();
      go('#/calendar', true);
    }
  });
}
