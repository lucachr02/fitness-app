// Muskel-Heatmap: stilisierte Figur von vorn und hinten, eine Farbe hell -> dunkel
import { esc } from './util.js';

// Stufen nach Arbeitssätzen pro Woche
export const LEVELS = [
  { min: 0, label: '0' },
  { min: 1, label: '1–4' },
  { min: 5, label: '5–9' },
  { min: 10, label: '10–14' },
  { min: 15, label: '15+' },
];
const levelOf = (n) => LEVELS.reduce((l, x, i) => (n >= x.min ? i : l), 0);

const e = (cx, cy, rx, ry, rot = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"${rot ? ` transform="rotate(${rot} ${cx} ${cy})"` : ''}/>`;
const r = (x, y, w, h, rr = 6) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rr}"/>`;

// Muskel -> Formen (Ansicht vorn / hinten)
const FRONT = {
  Schultern: e(33, 56, 11, 9, -20) + e(87, 56, 11, 9, 20),
  Brust: r(40, 52, 19, 24, 8) + r(61, 52, 19, 24, 8),
  Bizeps: e(26, 86, 7, 15, 8) + e(94, 86, 7, 15, -8),
  Unterarme: e(21, 121, 6, 16, 8) + e(99, 121, 6, 16, -8),
  Bauch: r(46, 80, 28, 44, 8),
  Quadrizeps: r(40, 140, 18, 56, 9) + r(62, 140, 18, 56, 9),
};
const BACK = {
  Schultern: e(33, 56, 11, 9, -20) + e(87, 56, 11, 9, 20),
  Rücken: '<path d="M44 48 H76 L82 66 L74 112 H46 L38 66 Z"/>',
  Trizeps: e(26, 86, 7, 15, 8) + e(94, 86, 7, 15, -8),
  Unterarme: e(21, 121, 6, 16, 8) + e(99, 121, 6, 16, -8),
  Gesäß: e(50, 128, 11, 11) + e(70, 128, 11, 11),
  Beinbeuger: r(40, 142, 18, 46, 9) + r(62, 142, 18, 46, 9),
  Waden: e(49, 213, 8, 19) + e(71, 213, 8, 19),
};

// Neutrale Silhouette
const BODY = `
  <circle cx="60" cy="20" r="13"/>
  <rect x="54" y="31" width="12" height="10" rx="3"/>
  <path d="M30 46 Q60 38 90 46 L84 120 Q60 126 36 120 Z"/>
  <rect x="16" y="64" width="18" height="78" rx="9" transform="rotate(8 25 64)"/>
  <rect x="86" y="64" width="18" height="78" rx="9" transform="rotate(-8 95 64)"/>
  <path d="M36 118 H84 L82 236 H64 L60 140 L56 236 H38 Z"/>`;

function figure(parts, counts, title) {
  return `<figure class="hm-fig">
    <svg viewBox="0 0 120 244" role="img" aria-label="${esc(title)}">
      <g class="hm-body">${BODY}</g>
      ${Object.entries(parts).map(([m, shapes]) => `<g class="hm-m lv${levelOf(counts.get(m) || 0)}" data-m="${esc(m)}">${shapes}</g>`).join('')}
    </svg>
    <figcaption>${esc(title)}</figcaption>
  </figure>`;
}

export function heatmap(el, counts) {
  el.innerHTML = `<div class="hm">
      ${figure(FRONT, counts, 'Vorne')}
      ${figure(BACK, counts, 'Hinten')}
    </div>
    <div class="hm-info muted small">Tipp auf einen Muskel</div>
    <div class="hm-legend">${LEVELS.map((l, i) => `<span><i class="hm-sw lv${i}"></i>${l.label}</span>`).join('')}<span class="muted">Sätze</span></div>`;
  const info = el.querySelector('.hm-info');
  el.addEventListener('click', (ev) => {
    const g = ev.target.closest('[data-m]');
    if (!g) return;
    const m = g.dataset.m;
    el.querySelectorAll('.hm-m').forEach((x) => x.classList.toggle('sel', x.dataset.m === m));
    const n = counts.get(m) || 0;
    info.innerHTML = `<b>${esc(m)}</b>: ${Math.round(n * 10) / 10} ${n === 1 ? 'Satz' : 'Sätze'}`;
  });
}
