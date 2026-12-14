// Intervall-Trainer mit Countdown, Tönen und Sprachansagen
import { go } from '../router.js';
import { pageHead, confirmDlg, toast } from '../ui.js';
import { beep } from '../timer.js';
import { esc, fmtDur, vibrate } from '../util.js';
import { parseClock } from './runs.js';

const PRESETS = [
  { name: '8 × 1 min', reps: 8, work: 60, rest: 60 },
  { name: '6 × 2 min', reps: 6, work: 120, rest: 90 },
  { name: '5 × 3 min', reps: 5, work: 180, rest: 120 },
  { name: '4 × 4 min', reps: 4, work: 240, rest: 180 },
  { name: '10 × 30 s', reps: 10, work: 30, rest: 30 },
];

const cfg = JSON.parse(localStorage.getItem('fa:interval') || 'null') || { warm: 10, reps: 6, work: 120, rest: 90, cool: 5, voice: true };
let session = null;
let ticker = null;
let mountedRoot = null;
let wakeLock = null;

const PHASE_NAMES = { warm: 'Aufwärmen', work: 'Schnell', rest: 'Pause', cool: 'Auslaufen' };

function buildPhases(c) {
  const ph = [];
  if (c.warm > 0) ph.push({ kind: 'warm', sec: c.warm * 60 });
  for (let i = 1; i <= c.reps; i++) {
    ph.push({ kind: 'work', sec: c.work, n: i });
    if (i < c.reps && c.rest > 0) ph.push({ kind: 'rest', sec: c.rest, n: i });
  }
  if (c.cool > 0) ph.push({ kind: 'cool', sec: c.cool * 60 });
  return ph;
}
const totalSec = (ph) => ph.reduce((a, p) => a + p.sec, 0);

function say(text) {
  if (!cfg.voice || !('speechSynthesis' in window)) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'de-DE';
    u.rate = 1.05;
    speechSynthesis.speak(u);
  } catch { /* egal */ }
}

function announce(p) {
  if (p.kind === 'work') say(`Intervall ${p.n} von ${cfg.reps}. Schnell!`);
  else if (p.kind === 'rest') say(`Pause. ${fmtSpoken(p.sec)}`);
  else if (p.kind === 'cool') say('Geschafft! Jetzt locker auslaufen.');
  else say(`Aufwärmen. ${fmtSpoken(p.sec)}`);
}
function fmtSpoken(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return [m ? `${m} ${m === 1 ? 'Minute' : 'Minuten'}` : '', s ? `${s} Sekunden` : ''].filter(Boolean).join(' ');
}

async function lockScreen() {
  try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { wakeLock = null; }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && session && !session.done && !session.pausedAt) lockScreen();
});

function elapsed() {
  const now = session.pausedAt || Date.now();
  return (now - session.startedAt - session.pausedTotal) / 1000;
}

function locate(t) {
  let acc = 0;
  for (let i = 0; i < session.phases.length; i++) {
    const p = session.phases[i];
    if (t < acc + p.sec) return { idx: i, left: acc + p.sec - t, start: acc };
    acc += p.sec;
  }
  return { idx: session.phases.length, left: 0, start: acc };
}

function tick() {
  if (!session || session.done) return;
  const t = elapsed();
  const loc = locate(t);
  if (loc.idx >= session.phases.length) {
    session.done = true;
    session.endedAt = Date.now();
    beep(3);
    vibrate([300, 100, 300]);
    say('Training beendet. Super gemacht!');
    try { wakeLock?.release(); } catch { /* egal */ }
    stopTicker();
  } else if (loc.idx !== session.idx) {
    session.idx = loc.idx;
    session.lastBeep = null;
    beep(session.phases[loc.idx].kind === 'work' ? 2 : 1, session.phases[loc.idx].kind === 'work' ? 1175 : 660);
    vibrate(200);
    announce(session.phases[loc.idx]);
  } else {
    const s = Math.ceil(loc.left);
    if (s <= 3 && s >= 1 && session.lastBeep !== s && !session.pausedAt) {
      session.lastBeep = s;
      beep(1, 520);
    }
  }
  if (mountedRoot?.isConnected) drawRunning(mountedRoot);
}
function startTicker() { if (!ticker) ticker = setInterval(tick, 200); }
function stopTicker() { clearInterval(ticker); ticker = null; }

export function intervalView(root) {
  mountedRoot = root;
  if (session) drawRunning(root, true);
  else drawSetup(root);

  root.addEventListener('click', async (e) => {
    const pr = e.target.closest('[data-preset]');
    if (pr) {
      Object.assign(cfg, PRESETS[Number(pr.dataset.preset)]);
      delete cfg.name;
      drawSetup(root);
      return;
    }
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    if (act === 'start') {
      readSetup(root);
      localStorage.setItem('fa:interval', JSON.stringify(cfg));
      const phases = buildPhases(cfg);
      if (!phases.length) { toast('Bitte Intervalle einstellen'); return; }
      session = { phases, startedAt: Date.now(), pausedAt: null, pausedTotal: 0, idx: 0, done: false };
      beep(2, 1175);
      announce(phases[0]);
      lockScreen();
      startTicker();
      drawRunning(root, true);
    } else if (act === 'pause') {
      if (session.pausedAt) {
        session.pausedTotal += Date.now() - session.pausedAt;
        session.pausedAt = null;
        say('Weiter');
        lockScreen();
      } else {
        session.pausedAt = Date.now();
        say('Pausiert');
      }
      drawRunning(root, true);
    } else if (act === 'skip') {
      const loc = locate(elapsed());
      session.pausedTotal -= loc.left * 1000;
      tick();
    } else if (act === 'stop') {
      if (!session.done && !(await confirmDlg('Intervall-Training beenden?', { ok: 'Beenden', danger: true }))) return;
      const secs = Math.round(session.done ? totalSec(session.phases) : elapsed());
      session = null;
      stopTicker();
      try { wakeLock?.release(); } catch { /* egal */ }
      if (act === 'stop' && t.dataset.log) {
        sessionStorage.setItem('fa:prefillDur', String(secs));
        go('#/run/new/interval');
      } else drawSetup(root);
    }
  });
  root.addEventListener('input', () => { readSetup(root); updateTotal(root); });
  root.addEventListener('change', (e) => { if (e.target.dataset.f === 'voice') cfg.voice = e.target.checked; });

  return () => { mountedRoot = null; };
}

// "1:30" -> 90 s, "90" -> 90 s, "2" -> 2 min, "130" -> 1:30
function parseIv(v) {
  const t = String(v || '').trim();
  if (t.includes(':')) return parseClock(t);
  const n = parseInt(t, 10);
  if (!n) return null;
  if (n < 10) return n * 60;
  if (n < 100) return n;
  return parseClock(t);
}

function readSetup(root) {
  const v = (f) => root.querySelector(`[data-f=${f}]`);
  if (!v('reps')) return;
  cfg.warm = Math.max(0, parseFloat(v('warm').value.replace(',', '.')) || 0);
  cfg.reps = Math.max(1, Math.min(50, parseInt(v('reps').value, 10) || 1));
  cfg.work = parseIv(v('work').value) || 60;
  cfg.rest = parseIv(v('rest').value) || 0;
  cfg.cool = Math.max(0, parseFloat(v('cool').value.replace(',', '.')) || 0);
  cfg.voice = v('voice').checked;
}
function updateTotal(root) {
  const el = root.querySelector('.iv-total');
  if (el) el.textContent = `Gesamtdauer: ${fmtDur(totalSec(buildPhases(cfg)))}`;
}

function drawSetup(root) {
  root.innerHTML = `
    ${pageHead('Intervall-Trainer', { backHref: '#/runs' })}
    <div class="chips wrap">${PRESETS.map((p, i) => `<button class="chip" data-preset="${i}">${esc(p.name)}</button>`).join('')}</div>
    <section class="card form">
      <div class="row gap">
        <label class="field grow"><span>Intervalle</span><input class="input num" inputmode="numeric" data-f="reps" value="${cfg.reps}"></label>
        <label class="field grow"><span>Schnell (min:s)</span><input class="input num" inputmode="numeric" data-f="work" value="${fmtDur(cfg.work)}"></label>
        <label class="field grow"><span>Pause (min:s)</span><input class="input num" inputmode="numeric" data-f="rest" value="${fmtDur(cfg.rest)}"></label>
      </div>
      <div class="row gap">
        <label class="field grow"><span>Aufwärmen (min)</span><input class="input num" inputmode="decimal" data-f="warm" value="${cfg.warm}"></label>
        <label class="field grow"><span>Auslaufen (min)</span><input class="input num" inputmode="decimal" data-f="cool" value="${cfg.cool}"></label>
      </div>
      <label class="check-row"><input type="checkbox" data-f="voice" ${cfg.voice ? 'checked' : ''}> Sprachansagen</label>
      <p class="iv-total"></p>
    </section>
    <button class="btn primary block run-accent big-btn" data-act="start">▶ Start</button>
    <p class="muted small">Lass die App während des Trainings geöffnet – das Display bleibt an. Bei gesperrtem iPhone kann iOS die Ansagen anhalten. Ton aus? Prüfe den Stummschalter.</p>`;
  updateTotal(root);
}

function drawRunning(root, full = false) {
  if (!session) return;
  const t = elapsed();
  const loc = locate(t);
  const total = totalSec(session.phases);
  if (full || !root.querySelector('.iv-run')) {
    root.innerHTML = `
      ${pageHead('Intervall-Trainer', { backHref: '#/runs' })}
      <section class="iv-run card">
        <div class="iv-phase"></div>
        <div class="iv-time"></div>
        <div class="iv-sub muted"></div>
        <div class="goal-track"><div class="goal-fill run iv-prog"></div></div>
        <div class="iv-meta muted small"></div>
      </section>
      <div class="iv-buttons"></div>`;
  }
  const run = root.querySelector('.iv-run');
  const btns = root.querySelector('.iv-buttons');
  if (session.done) {
    run.className = 'iv-run card done';
    run.querySelector('.iv-phase').textContent = 'Fertig! 🎉';
    run.querySelector('.iv-time').textContent = fmtDur(total);
    run.querySelector('.iv-sub').textContent = `${cfg.reps} Intervalle geschafft`;
    run.querySelector('.iv-prog').style.width = '100%';
    run.querySelector('.iv-meta').textContent = '';
    if (!btns.dataset.state || btns.dataset.state !== 'done') {
      btns.dataset.state = 'done';
      btns.innerHTML = `<button class="btn primary block run-accent" data-act="stop" data-log="1">Als Lauf eintragen</button>
        <button class="btn ghost block" data-act="stop">Schließen</button>`;
    }
    return;
  }
  const p = session.phases[loc.idx];
  run.className = `iv-run card k-${p.kind} ${session.pausedAt ? 'paused' : ''}`;
  run.querySelector('.iv-phase').textContent = session.pausedAt ? 'Pausiert' : PHASE_NAMES[p.kind];
  run.querySelector('.iv-time').textContent = fmtDur(Math.ceil(loc.left));
  const next = session.phases[loc.idx + 1];
  run.querySelector('.iv-sub').textContent = `${p.kind === 'work' || p.kind === 'rest' ? `Intervall ${p.n} von ${cfg.reps} · ` : ''}${next ? `danach: ${PHASE_NAMES[next.kind]} ${fmtDur(next.sec)}` : 'letzter Abschnitt'}`;
  run.querySelector('.iv-prog').style.width = `${Math.min(100, (t / total) * 100)}%`;
  run.querySelector('.iv-meta').textContent = `${fmtDur(t)} von ${fmtDur(total)}`;
  const state = session.pausedAt ? 'paused' : 'running';
  if (btns.dataset.state !== state) {
    btns.dataset.state = state;
    btns.innerHTML = `<div class="row gap">
        <button class="btn secondary grow" data-act="pause">${session.pausedAt ? '▶ Weiter' : '❚❚ Pause'}</button>
        <button class="btn secondary grow" data-act="skip">⏭ Überspringen</button>
      </div>
      <button class="btn ghost danger-text block" data-act="stop">Beenden</button>`;
  }
}
