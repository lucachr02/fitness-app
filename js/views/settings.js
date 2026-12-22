// "Mehr": Einstellungen, Backup, Export
import { D, save, flush, replaceData, isValidBackup, exercise, defaultData, RUN_TYPES, SET_TYPES, sportName, SPORT_LEVELS } from '../store.js';
import { rerender } from '../router.js';
import { confirmDlg, toast, shareFile, ICON_CHEVRON } from '../ui.js';
import { applyTheme } from '../theme.js';
import { editGoals } from './stats.js';
import { geocode } from '../weather.js';
import { esc, dayKey, fmtTime, fmtNum } from '../util.js';

export const APP_VERSION = '1.3.0';

function seg(name, value, options) {
  return `<div class="seg small">${options.map(([v, l]) => `<button class="${v === value ? 'on' : ''}" data-set="${name}" data-v="${v}">${l}</button>`).join('')}</div>`;
}

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows) => '﻿' + rows.map((r) => r.map(csvCell).join(';')).join('\n');

let cityResults = [];

export function settingsView(root) {
  const s = D.settings;
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  root.innerHTML = `
    <h1 class="title">Mehr</h1>

    ${standalone ? '' : `<section class="card hint">
      <h3>📲 Als App installieren</h3>
      <p>Öffne diese Seite in <b>Safari</b>, tippe unten auf <b>Teilen</b> <span class="share-ico">⬆︎</span> und dann auf <b>„Zum Home-Bildschirm“</b>. Danach startet die App wie eine normale App – auch offline.</p>
    </section>`}

    <h3 class="group">Einheiten</h3>
    <section class="card settings">
      <div class="set-line-row"><span>Gewicht</span>${seg('weightUnit', s.weightUnit, [['kg', 'kg'], ['lbs', 'lbs']])}</div>
      <div class="set-line-row"><span>Distanz</span>${seg('distUnit', s.distUnit, [['km', 'km'], ['mi', 'Meilen']])}</div>
    </section>

    <h3 class="group">Darstellung</h3>
    <section class="card settings">
      <div class="set-line-row"><span>Design</span>${seg('theme', s.theme, [['system', 'Auto'], ['light', 'Hell'], ['dark', 'Dunkel']])}</div>
    </section>

    <h3 class="group">Training</h3>
    <section class="card settings">
      <div class="set-line-row"><span>Pausentimer</span>
        <select class="input sel" data-set-select="restSec">
          ${[30, 45, 60, 75, 90, 120, 150, 180, 240, 300].map((v) => `<option value="${v}" ${v === s.restSec ? 'selected' : ''}>${v < 60 ? v + ' s' : `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')} min`}</option>`).join('')}
        </select></div>
      <a class="set-line-row link" href="#/schedule"><span>Wochenplan</span>${ICON_CHEVRON}</a>
      <button class="set-line-row link" data-act="goals"><span>Wochenziele</span>${ICON_CHEVRON}</button>
      <a class="set-line-row link" href="#/stats"><span>Statistik & Rekorde</span>${ICON_CHEVRON}</a>
    </section>

    <h3 class="group">Wetter beim Lauf</h3>
    <section class="card settings">
      <div class="set-line-row"><span>Ort</span>${seg('wmode', s.weather.mode, [['off', 'Aus'], ['gps', 'Standort'], ['city', 'Stadt']])}</div>
      ${s.weather.mode === 'city' ? `
        <p class="small">${s.weather.name ? `📍 <b>${esc(s.weather.name)}</b>` : '<span class="muted">Noch keine Stadt gewählt</span>'}</p>
        <div class="row gap"><input class="input grow" data-f="city" placeholder="Stadt suchen …" autocomplete="off"><button class="btn secondary sm" data-act="city-search">Suchen</button></div>
        <div class="list city-results"></div>` : ''}
      <p class="muted small">${s.weather.mode === 'gps' ? 'Beim Laden fragt das iPhone nach deinem Standort. ' : ''}Das Wetter kommt vom kostenlosen Dienst Open-Meteo; dafür wird der ungefähre Ort an ihn gesendet.</p>
    </section>

    <h3 class="group">Deine Daten</h3>
    <section class="card settings">
      <p class="muted small">Alle Daten liegen nur auf diesem iPhone. Mach ab und zu ein Backup (z.&nbsp;B. in iCloud Drive über „In Dateien sichern“).</p>
      <p class="small">${D.workouts.length} Workouts · ${D.runs.length} Läufe · ${D.sports.length} andere Aktivitäten · ${D.plans.length} Pläne</p>
      <button class="btn secondary block" data-act="backup">Backup exportieren</button>
      <button class="btn ghost block" data-act="restore">Backup wiederherstellen</button>
      <button class="btn ghost block" data-act="csv-gym">Workouts als CSV (Excel)</button>
      <button class="btn ghost block" data-act="csv-run">Läufe als CSV (Excel)</button>
      <button class="btn ghost block" data-act="csv-sport">Andere Aktivitäten als CSV (Excel)</button>
      <input type="file" accept="application/json,.json" hidden data-file>
    </section>

    <section class="card settings">
      <button class="btn ghost danger-text block" data-act="wipe">Alle Daten löschen</button>
    </section>
    <p class="muted center small">Version ${APP_VERSION}</p>`;

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-set]');
    if (b && b.dataset.set === 'wmode') {
      s.weather = { ...s.weather, mode: b.dataset.v };
      save();
      rerender();
      return;
    }
    const city = e.target.closest('[data-city]');
    if (city) {
      const c = cityResults[Number(city.dataset.city)];
      s.weather = { mode: 'city', name: c.name + (c.region ? `, ${c.region}` : ''), lat: c.lat, lon: c.lon };
      save();
      toast(`Ort: ${c.name}`);
      rerender();
      return;
    }
    if (b) {
      s[b.dataset.set] = b.dataset.v;
      save();
      if (b.dataset.set === 'theme') applyTheme();
      rerender();
      return;
    }
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    const stamp = dayKey();
    if (act === 'city-search') {
      const q = root.querySelector('[data-f=city]').value.trim();
      if (!q) return;
      const box = root.querySelector('.city-results');
      box.innerHTML = '<p class="muted small">Suche …</p>';
      try {
        cityResults = await geocode(q);
        box.innerHTML = cityResults.length
          ? cityResults.map((c, i) => `<button class="list-item" data-city="${i}"><span>${esc(c.name)}</span><span class="muted small">${esc(c.region)}</span></button>`).join('')
          : '<p class="muted small">Nichts gefunden.</p>';
      } catch {
        box.innerHTML = '<p class="muted small">Suche fehlgeschlagen – bist du online?</p>';
      }
    } else if (act === 'goals') {
      editGoals();
    } else if (act === 'backup') {
      await flush();
      await shareFile(`fitness-backup-${stamp}.json`, JSON.stringify(D, null, 1), 'application/json');
    } else if (act === 'restore') {
      root.querySelector('[data-file]').click();
    } else if (act === 'csv-gym') {
      const rows = [['Datum', 'Uhrzeit', 'Workout', 'Übung', 'Muskel', 'Satz', 'Satztyp', 'Gewicht (kg)', 'Wiederholungen']];
      for (const w of D.workouts) for (const e of w.exercises) {
        const ex = exercise(e.exerciseId);
        e.sets.forEach((st, i) => rows.push([dayKey(w.date), fmtTime(w.date), w.name, ex.name, ex.muscle, i + 1, SET_TYPES[st.type], st.w != null ? fmtNum(st.w) : '', st.r]));
      }
      await shareFile(`workouts-${stamp}.csv`, csv(rows), 'text/csv');
    } else if (act === 'csv-run') {
      const rows = [['Datum', 'Uhrzeit', 'Art', 'Distanz (km)', 'Zeit (s)', 'Pace (min/km)', 'Notizen']];
      for (const r of D.runs) {
        const p = r.duration / r.distance;
        rows.push([r.date, r.time || '', RUN_TYPES[r.type], fmtNum(r.distance), r.duration, `${Math.floor(p / 60)}:${String(Math.round(p % 60)).padStart(2, '0')}`, r.notes || '']);
      }
      await shareFile(`laeufe-${stamp}.csv`, csv(rows), 'text/csv');
    } else if (act === 'csv-sport') {
      const rows = [['Datum', 'Uhrzeit', 'Sportart', 'Dauer (min)', 'Intensität', 'Notizen']];
      for (const r of D.sports) rows.push([r.date, r.time || '', sportName(r.type), Math.round(r.duration / 60), SPORT_LEVELS[r.level] || '', r.notes || '']);
      await shareFile(`aktivitaeten-${stamp}.csv`, csv(rows), 'text/csv');
    } else if (act === 'wipe') {
      if (!(await confirmDlg('Wirklich ALLE Daten löschen? Das kann nicht rückgängig gemacht werden.', { ok: 'Alles löschen', danger: true }))) return;
      if (!(await confirmDlg('Letzte Chance: Hast du ein Backup? Wirklich löschen?', { ok: 'Ja, löschen', danger: true }))) return;
      await replaceData(defaultData());
      applyTheme();
      toast('Alle Daten gelöscht');
      rerender();
    }
  });

  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.dataset.f === 'city') root.querySelector('[data-act=city-search]').click();
  });

  root.addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-set-select]');
    if (sel) {
      s[sel.dataset.setSelect] = Number(sel.value);
      save();
      return;
    }
    const f = e.target.closest('[data-file]');
    if (!f || !f.files[0]) return;
    try {
      const data = JSON.parse(await f.files[0].text());
      if (!isValidBackup(data)) throw new Error('invalid');
      const ok = await confirmDlg(`Backup mit ${data.workouts.length} Workouts und ${data.runs.length} Läufen laden? Deine aktuellen Daten werden ersetzt.`, { ok: 'Wiederherstellen', danger: true });
      if (!ok) return;
      await replaceData(data);
      applyTheme();
      toast('Backup wiederhergestellt ✅');
      rerender();
    } catch {
      toast('Diese Datei ist kein gültiges Backup');
    } finally {
      f.value = '';
    }
  });
}
