// Körpergewicht
import { D, save, fmtW, wFromDisp, wUnit } from '../store.js';
import { rerender } from '../router.js';
import { confirmDlg, toast, pageHead } from '../ui.js';
import { lineChart } from '../chart.js';
import { esc, dayKey, fromKey, fmtDate, addDays } from '../util.js';

export function latestBody() {
  return D.body.length ? D.body[D.body.length - 1] : null;
}

export function bodyView(root) {
  const list = D.body;
  const last = latestBody();
  const ago = (days) => {
    const k = dayKey(addDays(new Date(), -days));
    const older = list.filter((b) => b.date <= k);
    return older.length ? older[older.length - 1] : null;
  };
  const diff = (b) => {
    if (!last || !b || b === last) return '–';
    const d = last.w - b.w;
    return `${d > 0 ? '+' : d < 0 ? '−' : '±'}${fmtW(Math.abs(d), true)}`;
  };
  root.innerHTML = `
    ${pageHead('Körpergewicht', { backHref: '#/stats' })}
    <section class="card form">
      <div class="row gap">
        <label class="field grow"><span>Gewicht (${wUnit()})</span><input class="input big" inputmode="decimal" data-f="w" placeholder="${last ? esc(fmtW(last.w)) : '75,0'}"></label>
        <label class="field"><span>Datum</span><input class="input" type="date" data-f="date" value="${dayKey()}"></label>
      </div>
      <button class="btn primary block" data-act="add">Eintragen</button>
    </section>
    ${last ? `
      <div class="stats3 card">
        <div><b>${fmtW(last.w, true)}</b><span>Aktuell</span></div>
        <div><b>${diff(ago(7))}</b><span>vs. vor 7 Tagen</span></div>
        <div><b>${diff(ago(30))}</b><span>vs. vor 30 Tagen</span></div>
      </div>` : '<p class="empty">Noch keine Einträge. Am besten morgens nüchtern wiegen, dann sind die Werte vergleichbar.</p>'}
    ${list.length > 1 ? '<section class="card"><div class="chart-host"></div></section>' : ''}
    ${list.length ? `<h3 class="group">Einträge</h3>
      <section class="card list">${[...list].reverse().slice(0, 60).map((b) => `
        <button class="list-item row-item" data-del="${b.date}">
          <span class="grow">${fmtDate(b.date)}</span><b>${fmtW(b.w, true)}</b></button>`).join('')}</section>
      <p class="muted small center">Eintrag antippen zum Löschen</p>` : ''}`;

  const host = root.querySelector('.chart-host');
  if (host) {
    lineChart(host, list.map((b) => ({ x: fromKey(b.date), y: b.w, label: fmtDate(b.date) })), {
      fmt: (v, axis) => (axis ? fmtW(v) : fmtW(v, true)),
      fmtX: (d) => fmtDate(dayKey(d)).split(', ')[1],
    });
  }

  root.addEventListener('click', async (e) => {
    if (e.target.closest('[data-act=add]')) {
      const w = wFromDisp(root.querySelector('[data-f=w]').value);
      const date = root.querySelector('[data-f=date]').value;
      if (!w || w < 20 || w > 400) { toast('Bitte ein gültiges Gewicht eingeben'); return; }
      if (!date) { toast('Bitte ein Datum wählen'); return; }
      const i = D.body.findIndex((b) => b.date === date);
      if (i >= 0) D.body[i].w = w;
      else D.body.push({ date, w });
      D.body.sort((a, b) => a.date.localeCompare(b.date));
      save();
      toast('Gewicht gespeichert');
      rerender();
      return;
    }
    const del = e.target.closest('[data-del]');
    if (del) {
      if (!(await confirmDlg(`Eintrag vom ${fmtDate(del.dataset.del)} löschen?`, { ok: 'Löschen', danger: true }))) return;
      D.body = D.body.filter((b) => b.date !== del.dataset.del);
      save();
      rerender();
    }
  });
}
