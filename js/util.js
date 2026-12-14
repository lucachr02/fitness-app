// Kleine Helfer: IDs, Escaping, Zahlen, Datum, Formatierung

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

// Akzeptiert "62,5" und "62.5"
export function parseNum(v) {
  if (v == null) return NaN;
  const s = String(v).trim().replace(',', '.');
  if (s === '') return NaN;
  return Number(s);
}

// Zahl mit deutschem Komma, max. `dec` Nachkommastellen, ohne überflüssige Nullen
export function fmtNum(n, dec = 2) {
  if (n == null || Number.isNaN(n)) return '';
  const f = 10 ** dec;
  const r = Math.round(n * f) / f;
  return String(r).replace('.', ',');
}

export const pad = (n) => String(n).padStart(2, '0');

// Lokales Datum als "YYYY-MM-DD"
export function dayKey(d = new Date()) {
  if (typeof d === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
    d = new Date(d);
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// "YYYY-MM-DD" -> lokales Date (Mitternacht)
export function fromKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

// Montag der Woche
export function weekStart(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const wd = (d.getDay() + 6) % 7; // Mo=0
  return addDays(d, -wd);
}

// Wochentag 0=Mo ... 6=So
export const weekdayIdx = (date) => (date.getDay() + 6) % 7;

export const WD_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
export const WD_LONG = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
export const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
export const MONTHS_SHORT = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];

// "Mo, 14. Dez."
export function fmtDate(keyOrIso) {
  const d = fromKey(dayKey(keyOrIso));
  return `${WD_SHORT[weekdayIdx(d)]}, ${d.getDate()}. ${MONTHS_SHORT[d.getMonth()]}`;
}

export function fmtDateLong(date = new Date()) {
  return `${WD_LONG[weekdayIdx(date)]}, ${date.getDate()}. ${MONTHS[date.getMonth()]}`;
}

export function fmtTime(iso) {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Sekunden -> "1:05:30" bzw. "45:10"
export function fmtDur(sec) {
  if (sec == null || Number.isNaN(sec)) return '–';
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// Sekunden -> "1 h 5 min" bzw. "45 min"
export function fmtDurShort(sec) {
  const m = Math.round(sec / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60} min`;
}

export function monthKey(keyOrIso) {
  return dayKey(keyOrIso).slice(0, 7);
}

export function fmtMonth(mk) {
  const [y, m] = mk.split('-').map(Number);
  return `${MONTHS[m - 1]} ${y}`;
}

export const clone = (o) => JSON.parse(JSON.stringify(o));

export function vibrate(ms = 30) {
  try { navigator.vibrate && navigator.vibrate(ms); } catch { /* iOS: nicht unterstützt */ }
}
