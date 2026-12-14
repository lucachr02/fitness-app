// Laufen: Liste + Lauf eintragen/bearbeiten
import { D, save, sortRuns, RUN_TYPES, fmtDist, fmtPace, dFromDisp, dToDisp, dUnit } from '../store.js';
import { go, rerender } from '../router.js';
import { confirmDlg, toast, pageHead, ICON_CHEVRON } from '../ui.js';
import { esc, uid, dayKey, fmtDate, fmtDur, monthKey, fmtMonth, weekStart, fmtNum, pad } from '../util.js';
import { bestTimes, RACE_DISTS, lastWeeks } from '../stats.js';
import { barChart } from '../chart.js';
import { fetchWeather, weatherOn, weatherShort, weatherLong } from '../weather.js';

// "5:10", "510" oder "5" -> Sekunden
export function parseClock(v) {
  const t = String(v || '').trim();
  if (!t) return null;
  if (t.includes(':')) {
    const parts = t.split(':').map((x) => parseInt(x, 10) || 0);
    return parts.reduce((a, x) => a * 60 + x, 0) || null;
  }
  const n = parseInt(t.replace(/\D/g, ''), 10);
  if (!n) return null;
  if (t.replace(/\D/g, '').length <= 2) return n * 60;
  return Math.floor(n / 100) * 60 + (n % 100);
}

export function weeklyKmChart(el, weeks = 12) {
  const data = lastWeeks(weeks);
  barChart(el, data.map((w, i) => ({
    label: `${w.start.getDate()}.${w.start.getMonth() + 1}.`,
    tip: `Woche ab ${fmtDate(dayKey(w.start))}`,
    value: dToDisp(w.km),
    hl: i === data.length - 1,
  })), { color: 'var(--run)', fmt: (v, axis) => (axis ? fmtNum(v, 0) : `${fmtNum(v, 1)} ${dUnit()}`), labelEvery: 3 });
}

function bestTimesCard() {
  const bt = bestTimes();
  if (!bt.size) return '';
  return `<h3 class="group">Bestzeiten</h3>
    <section class="card list best-times">${RACE_DISTS.filter(([d]) => bt.has(d)).map(([d, label]) => {
      const b = bt.get(d);
      return `<a class="list-item row-item" href="#/run/${b.run.id}">
        <span class="grow"><b>${label}</b><span class="muted small">${fmtDate(b.run.date)} · ${fmtPace(d, b.time)}</span></span>
        <b class="time">${b.approx ? '≈ ' : ''}${fmtDur(b.time)}</b></a>`;
    }).join('')}</section>
    <p class="muted small">≈ = aus einem etwas längeren Lauf hochgerechnet. 1 km zählt auch aus km-Splits.</p>`;
}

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
    <div class="row gap">
      <a class="btn primary grow run-accent" href="#/run/new">+ Lauf eintragen</a>
      <a class="btn secondary grow" href="#/interval">⏱ Intervalle</a>
    </div>
    ${D.runs.length ? `<h3 class="group">Kilometer pro Woche</h3><section class="card"><div class="chart-host"></div></section>` : ''}
    ${bestTimesCard()}
    ${[...byMonth].map(([k, runs]) => `
      <h3 class="group">${fmtMonth(k)} <span class="muted">· ${fmtDist(sumKm(runs))} · ${runs.length} ${runs.length === 1 ? 'Lauf' : 'Läufe'}</span></h3>
      ${runs.map(runItem).join('')}`).join('') || '<p class="empty">Noch keine Läufe eingetragen.</p>'}`;
  const host = root.querySelector('.chart-host');
  if (host) weeklyKmChart(host);
}

export function runItem(r) {
  return `<a class="card act-item run" href="#/run/${r.id}">
    <div class="grow">
      <div class="row gap-s"><b>${fmtDist(r.distance)}</b>${runTypeBadge(r.type)}</div>
      <span class="muted small">${fmtDate(r.date)} · ${fmtDur(r.duration)} · ${fmtPace(r.distance, r.duration)}${r.weather ? ' · ' + weatherShort(r.weather) : ''}</span>
    </div>${ICON_CHEVRON}</a>`;
}

let draft = null;

export function runEditView(root, id, presetType) {
  const isNew = id === 'new';
  if (isNew) {
    if (!draft || draft.id !== 'new') {
      const n = new Date();
      const pre = Number(sessionStorage.getItem('fa:prefillDur')) || null;
      sessionStorage.removeItem('fa:prefillDur');
      draft = { id: 'new', date: dayKey(n), time: `${pad(n.getHours())}:${pad(n.getMinutes())}`, distance: null, duration: pre, type: RUN_TYPES[presetType] ? presetType : 'easy', notes: '' };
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
      <div class="field"><span>Splits (optional)</span><div class="splits"></div></div>
      <div class="field"><span>Wetter</span><div class="weather-box"></div></div>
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

  const splitDist = (i) => {
    const total = dToDisp(r.distance || 0);
    const full = Math.floor(total + 1e-6);
    return i < full ? 1 : Math.max(0, total - full);
  };
  const drawSplits = () => {
    const el = root.querySelector('.splits');
    const sp = r.splits || [];
    if (!sp.length) {
      el.innerHTML = '<button class="btn link" data-act="gen-splits">+ Zeiten pro ' + (dUnit() === 'km' ? 'Kilometer' : 'Meile') + ' eintragen</button>';
      return;
    }
    const unit = r.splitUnit || dUnit();
    const vals = sp.map((t, i) => (t && splitDist(i) ? t / splitDist(i) : null));
    const valid = vals.filter(Boolean);
    const fastest = valid.length > 1 ? Math.min(...valid) : null;
    const sum = sp.reduce((a, t) => a + (t || 0), 0);
    el.innerHTML = sp.map((t, i) => {
      const d = splitDist(i);
      const label = d === 1 || !d ? `${unit === 'km' ? 'Km' : 'Meile'} ${i + 1}` : `${unit === 'km' ? 'Km' : 'Meile'} ${i + 1} (${fmtNum(d, 2)})`;
      const pace = vals[i] ? `${Math.floor(Math.round(vals[i]) / 60)}:${pad(Math.round(vals[i]) % 60)} /${unit}` : '';
      return `<div class="split-row ${vals[i] && vals[i] === fastest ? 'fast' : ''}" data-i="${i}">
        <span class="muted">${label}</span>
        <input class="input num" inputmode="numeric" data-f="split" value="${t ? fmtDur(t) : ''}" placeholder="5:00" aria-label="Zeit ${label}">
        <span class="split-pace">${pace}${vals[i] && vals[i] === fastest ? ' ⚡' : ''}</span>
      </div>`;
    }).join('') + `<div class="split-sum muted small">Summe ${fmtDur(sum)}${r.duration ? (Math.abs(sum - r.duration) <= 2 ? ' ✓ passt zur Gesamtzeit' : ` · Gesamtzeit ${fmtDur(r.duration)}`) : ''}</div>
      <div class="row gap"><button class="btn link" data-act="add-split">+ Split</button><button class="btn link danger-text" data-act="clear-splits">Splits entfernen</button></div>`;
  };
  drawSplits();

  const drawWeather = (loading = false) => {
    const el = root.querySelector('.weather-box');
    if (loading) { el.innerHTML = '<span class="muted">Wetter wird geladen …</span>'; return; }
    if (r.weather) {
      el.innerHTML = `<div class="row gap"><span class="grow">${weatherLong(r.weather)}</span><button class="btn link" data-act="weather">↻</button></div>`;
    } else if (weatherOn()) {
      el.innerHTML = `<button class="btn link" data-act="weather">🌤️ Wetter laden</button>${isNew ? '<span class="muted small"> (wird beim Speichern automatisch geladen)</span>' : ''}`;
    } else {
      el.innerHTML = '<span class="muted small">Unter <a href="#/more">Mehr → Wetter</a> einen Ort festlegen, dann wird das Wetter zu jedem Lauf gespeichert.</span>';
    }
  };
  drawWeather();

  root.addEventListener('change', (e) => {
    if (e.target.dataset.f !== 'split') return;
    const i = Number(e.target.closest('[data-i]').dataset.i);
    r.splits[i] = parseClock(e.target.value);
    drawSplits();

  const drawWeather = (loading = false) => {
    const el = root.querySelector('.weather-box');
    if (loading) { el.innerHTML = '<span class="muted">Wetter wird geladen …</span>'; return; }
    if (r.weather) {
      el.innerHTML = `<div class="row gap"><span class="grow">${weatherLong(r.weather)}</span><button class="btn link" data-act="weather">↻</button></div>`;
    } else if (weatherOn()) {
      el.innerHTML = `<button class="btn link" data-act="weather">🌤️ Wetter laden</button>${isNew ? '<span class="muted small"> (wird beim Speichern automatisch geladen)</span>' : ''}`;
    } else {
      el.innerHTML = '<span class="muted small">Unter <a href="#/more">Mehr → Wetter</a> einen Ort festlegen, dann wird das Wetter zu jedem Lauf gespeichert.</span>';
    }
  };
  drawWeather();
  });

  root.addEventListener('input', (e) => {
    const f = e.target.dataset.f;
    if (!f || f === 'split') return;
    const v = e.target.value;
    if (f === 'date') r.date = v;
    else if (f === 'time') r.time = v;
    else if (f === 'notes') r.notes = v;
    else if (f === 'distance') r.distance = dFromDisp(v);
    else if (['h', 'm', 's'].includes(f)) r.duration = readDuration();
    updatePace();
    if (r.splits && f !== 'notes') drawSplits();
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
    if (t.dataset.act === 'weather') {
      drawWeather(true);
      try {
        r.weather = await fetchWeather(r.date, r.time);
      } catch (err) {
        toast(err.message || 'Wetter konnte nicht geladen werden');
      }
      drawWeather();
    } else if (t.dataset.act === 'gen-splits') {
      if (!r.distance) { toast('Bitte zuerst die Distanz eintragen'); return; }
      const n = Math.min(100, Math.ceil(dToDisp(r.distance) - 1e-6));
      r.splits = Array.from({ length: n }, () => null);
      r.splitUnit = dUnit();
      drawSplits();

  const drawWeather = (loading = false) => {
    const el = root.querySelector('.weather-box');
    if (loading) { el.innerHTML = '<span class="muted">Wetter wird geladen …</span>'; return; }
    if (r.weather) {
      el.innerHTML = `<div class="row gap"><span class="grow">${weatherLong(r.weather)}</span><button class="btn link" data-act="weather">↻</button></div>`;
    } else if (weatherOn()) {
      el.innerHTML = `<button class="btn link" data-act="weather">🌤️ Wetter laden</button>${isNew ? '<span class="muted small"> (wird beim Speichern automatisch geladen)</span>' : ''}`;
    } else {
      el.innerHTML = '<span class="muted small">Unter <a href="#/more">Mehr → Wetter</a> einen Ort festlegen, dann wird das Wetter zu jedem Lauf gespeichert.</span>';
    }
  };
  drawWeather();
      root.querySelector('[data-f=split]')?.focus();
    } else if (t.dataset.act === 'add-split') {
      r.splits.push(null);
      drawSplits();

  const drawWeather = (loading = false) => {
    const el = root.querySelector('.weather-box');
    if (loading) { el.innerHTML = '<span class="muted">Wetter wird geladen …</span>'; return; }
    if (r.weather) {
      el.innerHTML = `<div class="row gap"><span class="grow">${weatherLong(r.weather)}</span><button class="btn link" data-act="weather">↻</button></div>`;
    } else if (weatherOn()) {
      el.innerHTML = `<button class="btn link" data-act="weather">🌤️ Wetter laden</button>${isNew ? '<span class="muted small"> (wird beim Speichern automatisch geladen)</span>' : ''}`;
    } else {
      el.innerHTML = '<span class="muted small">Unter <a href="#/more">Mehr → Wetter</a> einen Ort festlegen, dann wird das Wetter zu jedem Lauf gespeichert.</span>';
    }
  };
  drawWeather();
    } else if (t.dataset.act === 'clear-splits') {
      delete r.splits;
      delete r.splitUnit;
      drawSplits();

  const drawWeather = (loading = false) => {
    const el = root.querySelector('.weather-box');
    if (loading) { el.innerHTML = '<span class="muted">Wetter wird geladen …</span>'; return; }
    if (r.weather) {
      el.innerHTML = `<div class="row gap"><span class="grow">${weatherLong(r.weather)}</span><button class="btn link" data-act="weather">↻</button></div>`;
    } else if (weatherOn()) {
      el.innerHTML = `<button class="btn link" data-act="weather">🌤️ Wetter laden</button>${isNew ? '<span class="muted small"> (wird beim Speichern automatisch geladen)</span>' : ''}`;
    } else {
      el.innerHTML = '<span class="muted small">Unter <a href="#/more">Mehr → Wetter</a> einen Ort festlegen, dann wird das Wetter zu jedem Lauf gespeichert.</span>';
    }
  };
  drawWeather();
    } else if (t.dataset.act === 'save') {
      if (!r.date) { toast('Bitte ein Datum wählen'); return; }
      if (!r.distance || r.distance <= 0) { toast('Bitte die Distanz eintragen'); return; }
      if (!r.duration) { toast('Bitte die Zeit eintragen'); return; }
      if (r.splits && !r.splits.some(Boolean)) { delete r.splits; delete r.splitUnit; }
      const others = D.runs.filter((x) => x.id !== id);
      const before = bestTimes(others);
      const saved = { ...r, id: isNew ? uid() : id };
      if (isNew) D.runs.push(saved);
      else D.runs[D.runs.findIndex((x) => x.id === id)] = saved;
      const after = bestTimes(D.runs);
      const newPR = RACE_DISTS.find(([d]) => after.get(d)?.run.id === saved.id && (!before.get(d) || after.get(d).time < before.get(d).time - 0.5) && before.get(d));
      if (!saved.weather && weatherOn()) {
        // im Hintergrund nachladen, Speichern wartet nicht darauf
        fetchWeather(saved.date, saved.time).then((w) => {
          const run = D.runs.find((x) => x.id === saved.id);
          if (run && !run.weather) { run.weather = w; save(); if (location.hash === '#/runs') rerender(); }
        }).catch(() => {});
      }
      if (newPR) toast(`🏆 Neue Bestzeit über ${newPR[1]}!`, 3200);
      else if (isNew) toast('Lauf gespeichert 🏃');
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
