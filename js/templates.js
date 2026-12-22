// Programmvorlagen (Gym) und Hybrid-Wochenvorlagen (Gym + Laufen)
import { D, save } from './store.js';
import { uid } from './util.js';

// [Übungs-ID, Sätze, Wiederholungen]
export const PROGRAMS = [
  {
    id: 'fb',
    name: 'Ganzkörper A/B',
    desc: '2–3× pro Woche, ideal zum Kombinieren mit Laufen',
    days: [
      ['Ganzkörper A', [['squat', 3, '6-8'], ['bench', 3, '6-8'], ['cable-row', 3, '8-12'], ['lateral-raise', 3, '12-15'], ['pushdown', 2, '10-15'], ['hanging-leg', 3, '10-15']]],
      ['Ganzkörper B', [['rdl', 3, '6-8'], ['ohp', 3, '6-8'], ['lat-pulldown', 3, '8-12'], ['db-incline', 3, '8-12'], ['db-curl', 2, '10-15'], ['calf-stand', 3, '10-15']]],
    ],
  },
  {
    id: 'runner',
    name: 'Kraft für Läufer',
    desc: '2× pro Woche: Beine, Hüfte, Rumpf, Waden – weniger Verletzungen, mehr Power',
    days: [
      ['Läufer A', [['squat', 3, '5-8'], ['rdl', 3, '6-8'], ['bss', 3, '8-10'], ['calf-stand', 3, '12-15'], ['ab-wheel', 3, '8-12']]],
      ['Läufer B', [['hip-thrust', 3, '8-12'], ['nordic', 3, '4-8'], ['lunge', 3, '8-10'], ['pullup', 3, '6-10'], ['pushup', 3, '10-20'], ['calf-seated', 3, '12-15']]],
    ],
  },
  {
    id: 'ul',
    name: 'Oberkörper / Unterkörper',
    desc: '4× pro Woche, gut für Muskelaufbau',
    days: [
      ['Oberkörper A', [['bench', 4, '6-8'], ['bb-row', 4, '6-8'], ['db-ohp', 3, '8-12'], ['lat-pulldown', 3, '8-12'], ['db-curl', 3, '10-12'], ['pushdown', 3, '10-12']]],
      ['Unterkörper A', [['squat', 4, '6-8'], ['rdl', 3, '8-10'], ['leg-press', 3, '10-12'], ['lying-curl', 3, '10-12'], ['calf-stand', 4, '10-15'], ['hanging-leg', 3, '10-15']]],
      ['Oberkörper B', [['incline-bench', 4, '6-8'], ['pullup', 4, '6-10'], ['arnold', 3, '8-12'], ['cable-row', 3, '10-12'], ['hammer-curl', 3, '10-12'], ['overhead-ext', 3, '10-12']]],
      ['Unterkörper B', [['deadlift', 3, '4-6'], ['bss', 3, '8-10'], ['leg-ext', 3, '12-15'], ['seated-curl', 3, '10-12'], ['calf-seated', 4, '12-15'], ['cable-crunch', 3, '10-15']]],
    ],
  },
  {
    id: 'ppl',
    name: 'Push / Pull / Beine',
    desc: '3–6× pro Woche, Klassiker für Fortgeschrittene',
    days: [
      ['Push', [['bench', 4, '6-8'], ['db-ohp', 3, '8-10'], ['db-incline', 3, '8-12'], ['lateral-raise', 4, '12-15'], ['pushdown', 3, '10-12'], ['overhead-ext', 2, '10-12']]],
      ['Pull', [['pullup', 4, '6-10'], ['bb-row', 3, '6-8'], ['cable-row', 3, '10-12'], ['face-pull', 3, '12-15'], ['bb-curl', 3, '8-12'], ['hammer-curl', 2, '10-12']]],
      ['Beine', [['squat', 4, '6-8'], ['rdl', 3, '8-10'], ['leg-press', 3, '10-12'], ['lying-curl', 3, '10-12'], ['calf-stand', 4, '10-15'], ['hanging-leg', 3, '10-15']]],
    ],
  },
  {
    id: '5x5',
    name: 'Kraft 5×5',
    desc: '3× pro Woche abwechselnd A/B, Fokus Grundübungen',
    days: [
      ['5×5 A', [['squat', 5, '5'], ['bench', 5, '5'], ['bb-row', 5, '5']]],
      ['5×5 B', [['squat', 5, '5'], ['ohp', 5, '5'], ['deadlift', 1, '5']]],
    ],
  },
];

export function createPlanFromProgram(pid) {
  const pr = PROGRAMS.find((x) => x.id === pid);
  const plan = {
    id: uid(),
    name: pr.name,
    days: pr.days.map(([name, exs]) => ({
      id: uid(),
      name,
      exercises: exs.map(([exerciseId, sets, reps]) => ({ exerciseId, sets: String(sets), reps })),
    })),
  };
  D.plans.push(plan);
  save();
  return plan;
}

// Wochentage 0=Mo..6=So. ['gym', Tag-Index im empfohlenen Programm] oder ['run', Lauftyp]
export const WEEK_TEMPLATES = [
  {
    id: 'balanced',
    name: 'Ausgewogen: 3× Gym + 3× Laufen',
    desc: 'Langer Lauf am Wochenende, Intervalle nicht nach dem Beintraining',
    program: 'fb',
    days: [[['gym', 0]], [['run', 'easy']], [['gym', 1]], [['run', 'interval']], [['gym', 0]], [['run', 'long']], []],
  },
  {
    id: 'run-focus',
    name: 'Lauffokus: 2× Gym + 4× Laufen',
    desc: 'Für ein Laufziel (z. B. Halbmarathon) mit Kraft als Ergänzung',
    program: 'runner',
    days: [[['gym', 0]], [['run', 'interval']], [['run', 'easy']], [['gym', 1]], [], [['run', 'long']], [['run', 'easy']]],
  },
  {
    id: 'strength-focus',
    name: 'Kraftfokus: 4× Gym + 2× Laufen',
    desc: 'Oberkörper/Unterkörper, Läufe locker und lang',
    program: 'ul',
    days: [[['gym', 0]], [['gym', 1]], [['run', 'easy']], [['gym', 2]], [['gym', 3]], [['run', 'long']], []],
  },
  {
    id: 'ppl-hybrid',
    name: 'PPL + 3× Laufen',
    desc: 'Beine früh in der Woche, damit der lange Lauf frisch bleibt',
    program: 'ppl',
    days: [[['gym', 2]], [['run', 'easy']], [['gym', 0]], [['run', 'tempo']], [['gym', 1]], [['run', 'long']], []],
  },
];

// Wochenplan füllen. plan = bestehender Plan (Tage werden der Reihe nach verteilt)
// oder null -> empfohlenes Programm wird angelegt.
export function applyWeekTemplate(tid, planOrNull) {
  const t = WEEK_TEMPLATES.find((x) => x.id === tid);
  const plan = planOrNull || createPlanFromProgram(t.program);
  const own = !!planOrNull;
  let k = 0;
  const old = D.settings.schedule;
  D.settings.schedule = t.days.map((items, i) => [...items.map(([kind, v]) => {
    if (kind === 'run') return { kind: 'run', runType: v };
    const day = own ? plan.days[k++ % plan.days.length] : plan.days[v];
    return { kind: 'gym', planId: plan.id, dayId: day.id };
  }), ...old[i].filter((it) => it.kind === 'sport')]);
  save();
  return plan;
}
