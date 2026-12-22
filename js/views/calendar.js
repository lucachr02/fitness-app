// Kalender (Monat) + Wochenplan-Editor
import { D, save, activitiesOn, scheduleLabel, RUN_TYPES, exercise, workoutDuration, fmtDist, fmtPace, workoutVolume, fmtVolume, SPORTS, sportIcon, sportName, customSportTypes } from '../store.js';
import { rerender } from '../router.js';
import { actionSheet, pageHead, ICON_CHEVRON, ICON_DUMBBELL, ICON_RUN } from '../ui.js';
import { esc, dayKey, fromKey, addDays, weekStart, weekdayIdx, WD_SHORT, WD_LONG, MONTHS, fmtDate, fmtDurShort, fmtDur } from '../util.js';
import { startWorkout } from './workout.js';
import { runTypeBadge } from './runs.js';
import { sportItem, askCustomSport } from './sports.js';
import { WEEK_TEMPLATES, PROGRAMS, applyWeekTemplate } from '../templates.js';
import { confirmDlg, toast } from '../ui.js';

let monthOffset = 0;
let selected = dayKey();

// Tag im Kalender auswählen (und den passenden Monat zeigen)
export function selectDay(key) {
  const now = new Date();
  const d = fromKey(key);
  selected = key;
  monthOffset = (d.getFullYear() - now.getFullYear()) * 12 + d.getMonth() - now.getMonth();
}

// Punkte eines Tages: erledigt = gefüllt, geplant = Ring
export function dayDots(acts, plan) {
  return ['gym', 'run', 'sport'].map((k) => {
    if (acts.some((a) => a.kind === k)) return `<i class="dot ${k}"></i>`;
    return plan.some((p) => p.kind === k) ? `<i class="dot ${k} plan"></i>` : '';
  }).join('');
}

export function plannedOn(key) {
  return D.settings.schedule[weekdayIdx(fromKey(key))] || [];
}

export function activityItem(a) {
  if (a.kind === 'gym') {
    const w = a.item;
    const dur = workoutDuration(w);
    return `<a class="card act-item gym" href="#/workout/${w.id}">
      <span class="act-icon gym">${ICON_DUMBBELL}</span>
      <div class="grow"><b>${esc(w.name)}</b>
      <span class="muted small">${dur ? fmtDurShort(dur) + ' · ' : ''}${fmtVolume(workoutVolume(w))} · ${w.exercises.length} ${w.exercises.length === 1 ? 'Übung' : 'Übungen'}</span></div>${ICON_CHEVRON}</a>`;
  }
  if (a.kind === 'sport') return sportItem(a.item);
  const r = a.item;
  return `<a class="card act-item run" href="#/run/${r.id}">
    <span class="act-icon run">${ICON_RUN}</span>
    <div class="grow"><div class="row gap-s"><b>${fmtDist(r.distance)}</b>${runTypeBadge(r.type)}</div>
    <span class="muted small">${fmtDur(r.duration)} · ${fmtPace(r.distance, r.duration)}</span></div>${ICON_CHEVRON}</a>`;
}

export function plannedItem(it, key) {
  const isToday = key === dayKey();
  if (it.kind === 'gym') {
    return `<div class="card planned gym"><span class="act-icon gym">${ICON_DUMBBELL}</span>
      <div class="grow"><b>${esc(scheduleLabel(it))}</b><span class="muted small">Geplant</span></div>
      ${isToday ? `<button class="btn primary sm" data-start-plan="${esc(it.planId)}" data-start-day="${esc(it.dayId)}">Start</button>` : ''}</div>`;
  }
  if (it.kind === 'sport') {
    return `<div class="card planned sport"><span class="act-icon sport">${sportIcon(it.sport)}</span>
      <div class="grow"><b>${esc(scheduleLabel(it))}</b><span class="muted small">Geplant</span></div>
      ${isToday ? `<a class="btn primary sm sport-accent" href="#/sport/new/${esc(encodeURIComponent(it.sport))}">Eintragen</a>` : ''}</div>`;
  }
  return `<div class="card planned run"><span class="act-icon run">${ICON_RUN}</span>
    <div class="grow"><b>${esc(scheduleLabel(it))}</b><span class="muted small">Geplant</span></div>
    ${isToday ? `<a class="btn primary sm run-accent" href="#/run/new/${esc(it.runType)}">Eintragen</a>` : ''}</div>`;
}

// Geplante Einträge, die noch nicht erledigt sind
export function openPlanned(key) {
  const acts = activitiesOn(key);
  // Andere Sportarten gelten nur als erledigt, wenn genau diese Sportart eingetragen ist
  const left = {};
  for (const a of acts) {
    const k = a.kind === 'sport' ? `sport:${a.item.type}` : a.kind;
    left[k] = (left[k] || 0) + 1;
  }
  return plannedOn(key).filter((it) => {
    const k = it.kind === 'sport' ? `sport:${it.sport}` : it.kind;
    left[k] = (left[k] || 0) - 1;
    return left[k] < 0;
  });
}

export function bindStartPlan(root) {
  root.addEventListener('click', (e) => {
    const b = e.target.closest('[data-start-plan]');
    if (b) startWorkout(b.dataset.startPlan, b.dataset.startDay);
  });
}

export function calendarView(root) {
  const today = new Date();
  const first = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const start = weekStart(first);
  const todayKey = dayKey(today);
  const cells = [];
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    if (i >= 35 && d.getMonth() !== first.getMonth()) break;
    const k = dayKey(d);
    const acts = activitiesOn(k);
    const plan = k >= todayKey ? plannedOn(k) : [];
    cells.push(`<button class="cal-cell ${d.getMonth() !== first.getMonth() ? 'other' : ''} ${k === todayKey ? 'today' : ''} ${k === selected ? 'sel' : ''}" data-day="${k}">
      <span class="num">${d.getDate()}</span>
      <span class="dots">${dayDots(acts, plan)}</span>
    </button>`);
  }
  const acts = activitiesOn(selected);
  const open = selected >= todayKey ? openPlanned(selected) : [];

  root.innerHTML = `
    <h1 class="title">Kalender</h1>
    <section class="card cal">
      <div class="cal-head">
        <button class="icon-btn" data-nav="-1" aria-label="Voriger Monat"><span class="flip">${ICON_CHEVRON}</span></button>
        <h2>${MONTHS[first.getMonth()]} ${first.getFullYear()}</h2>
        <button class="icon-btn" data-nav="1" aria-label="Nächster Monat">${ICON_CHEVRON}</button>
      </div>
      <div class="cal-grid wd">${WD_SHORT.map((w) => `<span>${w}</span>`).join('')}</div>
      <div class="cal-grid">${cells.join('')}</div>
      <div class="legend"><span><i class="dot gym"></i>Gym</span><span><i class="dot run"></i>Lauf</span><span><i class="dot sport"></i>Andere</span><span><i class="dot gym plan"></i>geplant</span></div>
    </section>
    <h3 class="group">${fmtDate(selected)}</h3>
    ${acts.map(activityItem).join('')}
    ${open.map((it) => plannedItem(it, selected)).join('')}
    ${!acts.length && !open.length ? '<p class="empty small">Nichts eingetragen.</p>' : ''}
    ${selected <= todayKey ? `<a class="btn secondary block" href="#/sport/new/-/${selected}">+ Andere Aktivität eintragen</a>` : ''}
    <a class="btn secondary block" href="#/schedule">Wochenplan bearbeiten</a>`;

  root.addEventListener('click', (e) => {
    const nav = e.target.closest('[data-nav]');
    if (nav) { monthOffset += Number(nav.dataset.nav); rerender(); return; }
    const day = e.target.closest('[data-day]');
    if (day) {
      selectDay(day.dataset.day);
      rerender();
    }
  });
  bindStartPlan(root);
}

// ---------- Wochenplan ----------
export function scheduleView(root) {
  const sch = D.settings.schedule;
  const draw = () => {
    root.innerHTML = `
      ${pageHead('Wochenplan', { backHref: '#/calendar' })}
      <p class="muted">Leg fest, was an welchem Wochentag ansteht. Das erscheint dann auf der Startseite und im Kalender.</p>
      <button class="btn secondary block" data-act="week-template">📋 Hybrid-Wochenvorlage anwenden</button>
      ${WD_LONG.map((name, i) => `
        <section class="card sched-day">
          <div class="card-head"><h3>${name}</h3><button class="btn link" data-add="${i}">+ Hinzufügen</button></div>
          <div class="chips wrap">
            ${sch[i].length ? sch[i].map((it, j) => `<button class="chip ${it.kind}" data-rm="${i}:${j}">${esc(scheduleLabel(it))} <span class="x">×</span></button>`).join('') : '<span class="muted small">Ruhetag</span>'}
          </div>
        </section>`).join('')}`;
  };
  draw();
  root.addEventListener('click', async (e) => {
    if (e.target.closest('[data-act=week-template]')) {
      const tid = await actionSheet('Wochenvorlage', WEEK_TEMPLATES.map((t) => ({ label: t.name, sub: t.desc, value: t.id })));
      if (!tid) return;
      const tpl = WEEK_TEMPLATES.find((t) => t.id === tid);
      const rec = PROGRAMS.find((p) => p.id === tpl.program);
      let plan = null;
      if (D.plans.length) {
        const v = await actionSheet('Welcher Trainingsplan?', [
          { label: `Neu: „${rec.name}“ anlegen`, sub: 'Empfohlen für diese Vorlage', value: '__new' },
          ...D.plans.map((p) => ({ label: p.name, sub: `${p.days.length} Trainingstage, werden der Reihe nach verteilt`, value: p.id })),
        ]);
        if (!v) return;
        if (v !== '__new') plan = D.plans.find((p) => p.id === v);
      }
      if (sch.some((d) => d.length) && !(await confirmDlg('Gym- und Lauftage im Wochenplan ersetzen? Andere Sportarten bleiben stehen.', { ok: 'Ersetzen' }))) return;
      const used = applyWeekTemplate(tid, plan);
      toast(plan ? 'Wochenplan angelegt' : `Wochenplan + Plan „${used.name}“ angelegt`);
      rerender();
      return;
    }
    const rm = e.target.closest('[data-rm]');
    if (rm) {
      const [i, j] = rm.dataset.rm.split(':').map(Number);
      sch[i].splice(j, 1);
      save();
      draw();
      return;
    }
    const add = e.target.closest('[data-add]');
    if (!add) return;
    const i = Number(add.dataset.add);
    const opts = [];
    for (const p of D.plans) for (const d of p.days) opts.push({ label: `🏋️ ${d.name}`, sub: p.name, value: { kind: 'gym', planId: p.id, dayId: d.id } });
    for (const [k, l] of Object.entries(RUN_TYPES)) if (k !== 'other') opts.push({ label: `🏃 Lauf · ${l}`, value: { kind: 'run', runType: k } });
    opts.push({ label: '⚽ Andere Sportart …', sub: 'Fußball, Padel, Radfahren …', value: 'sport' });
    let v = await actionSheet(`${WD_LONG[i]}: hinzufügen`, opts);
    if (v === 'sport') {
      let t = await actionSheet('Sportart', [
        ...[...Object.keys(SPORTS), ...customSportTypes()].map((k) => ({ label: `${sportIcon(k)} ${sportName(k)}`, value: k })),
        { label: '+ Eigene Sportart', value: '__new' },
      ]);
      if (t === '__new') t = await askCustomSport();
      v = t ? { kind: 'sport', sport: t } : null;
    }
    if (!v) return;
    sch[i].push(v);
    save();
    draw();
  });
}
