// Pausentimer: läuft über Zeitstempel, überlebt also App-Wechsel und Neuladen
import { toast } from './ui.js';
import { vibrate } from './util.js';

let endsAt = Number(localStorage.getItem('fa:restEnd')) || 0;
let total = Number(localStorage.getItem('fa:restTotal')) || 0;
let bar = null;
let interval = null;
let audioCtx = null;

// iOS erlaubt Audio erst nach einer Berührung
function unlockAudio() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch { /* kein Audio */ }
}
document.addEventListener('touchend', unlockAudio, { passive: true });
document.addEventListener('click', unlockAudio);

export function beep(count = 3, freq = 880) {
  unlockAudio();
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime;
  [0, 0.25, 0.5].slice(0, count).forEach((dt, i) => {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.frequency.value = count === 3 && i === 2 ? 1175 : freq;
    g.gain.setValueAtTime(0.0001, t0 + dt);
    g.gain.exponentialRampToValueAtTime(0.4, t0 + dt + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.18);
    o.connect(g).connect(audioCtx.destination);
    o.start(t0 + dt);
    o.stop(t0 + dt + 0.2);
  });
}

function persist() {
  localStorage.setItem('fa:restEnd', String(endsAt));
  localStorage.setItem('fa:restTotal', String(total));
}

export function startRest(sec) {
  total = sec;
  endsAt = Date.now() + sec * 1000;
  persist();
  ensureRunning();
}

export function stopRest() {
  endsAt = 0;
  persist();
  update();
}

export function adjustRest(delta) {
  if (!endsAt) return;
  endsAt += delta * 1000;
  total = Math.max(total + delta, 1);
  persist();
  update();
}

function ensureRunning() {
  if (!interval) interval = setInterval(update, 250);
  update();
}

function update() {
  if (!bar) return;
  const left = endsAt ? Math.ceil((endsAt - Date.now()) / 1000) : 0;
  if (!endsAt || left <= 0) {
    if (endsAt && left <= 0) {
      // gerade abgelaufen
      const lateBy = Date.now() - endsAt;
      endsAt = 0;
      persist();
      if (lateBy < 5000) {
        beep();
        vibrate([200, 100, 200]);
        toast('Pause vorbei – weiter geht’s! 💪');
      }
    }
    bar.hidden = true;
    document.body.classList.remove('has-rest');
    clearInterval(interval);
    interval = null;
    return;
  }
  bar.hidden = false;
  document.body.classList.add('has-rest');
  const m = Math.floor(left / 60);
  const s = left % 60;
  bar.querySelector('.rest-time').textContent = `${m}:${String(s).padStart(2, '0')}`;
  const pct = Math.max(0, Math.min(1, left / total));
  bar.querySelector('.rest-progress').style.transform = `scaleX(${pct})`;
}

export function initTimer() {
  bar = document.getElementById('rest-bar');
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('[data-rest]');
    if (!b) return;
    const a = b.dataset.rest;
    if (a === 'skip') stopRest();
    else adjustRest(Number(a));
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') update();
  });
  if (endsAt) ensureRunning();
  else update();
}
