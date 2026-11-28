// Trainingspläne: mehrwöchige Programme mit festen Trainingstagen. Kein DOM.
// Jeder Tag legt Übungen, Dauer und Art fest ('sets' = Satz für Satz, 'circuit' = Runden im Zirkel).
import { dayKey } from './progress.js';

export const PROGRAMS = [
  {
    id: 'start4', icon: '🌱', name: 'Einsteiger', weeks: 4, perWeek: 3,
    text: 'Sanfter Start: Ganzkörper, 3× pro Woche. Ideal, um eine Routine aufzubauen.',
    days: [
      { name: 'Ganzkörper A', minutes: 10, focus: 'ganz', only: ['push', 'legs', 'core'] },
      { name: 'Ganzkörper B', minutes: 10, focus: 'ganz', only: ['row', 'pull', 'hinge', 'side'] },
      { name: 'Ganzkörper C', minutes: 10, focus: 'ganz', only: ['push', 'legs', 'hand', 'core'] },
    ],
  },
  {
    id: 'ppl', icon: '🏋️', name: 'Push / Pull / Beine', weeks: 6, perWeek: 3,
    text: 'Der Klassiker: Drücken, Ziehen und Beine an getrennten Tagen. Mehr Sätze, mehr Fortschritt.',
    days: [
      { name: 'Push', minutes: 20, focus: 'oben', only: ['push', 'dips', 'hand', 'core'] },
      { name: 'Pull', minutes: 20, focus: 'oben', only: ['pull', 'row', 'side', 'core'] },
      { name: 'Beine', minutes: 20, focus: 'unten', only: ['legs', 'hinge', 'core', 'side'] },
    ],
  },
  {
    id: 'upper', icon: '⚖️', name: 'Oben / Unten', weeks: 6, perWeek: 4,
    text: 'Vier Tage pro Woche, abwechselnd Ober- und Unterkörper. Für alle, die mehr wollen.',
    days: [
      { name: 'Oberkörper', minutes: 20, focus: 'oben', only: ['push', 'pull', 'row', 'dips', 'hand'] },
      { name: 'Unterkörper & Rumpf', minutes: 20, focus: 'unten', only: ['legs', 'hinge', 'core', 'side'] },
    ],
  },
  {
    id: 'pullup', icon: '🧗', name: 'Erster Klimmzug', weeks: 6, perWeek: 3, needs: 'bar',
    text: 'Gezielt zum ersten sauberen Klimmzug: Hängen, Ziehen, Rumpf.',
    days: [
      { name: 'Ziehen schwer', minutes: 20, focus: 'oben', only: ['pull', 'core', 'side'] },
      { name: 'Ziehen & Drücken', minutes: 20, focus: 'oben', only: ['pull', 'push', 'core'] },
      { name: 'Ziehen & Beine', minutes: 20, focus: 'ganz', only: ['pull', 'legs', 'hinge'] },
    ],
  },
  {
    id: 'core', icon: '🧱', name: 'Starker Rumpf', weeks: 4, perWeek: 3,
    text: 'Bauch, Seite und Rücken im Zirkel. Kurz, aber knackig.',
    days: [
      { name: 'Rumpf-Zirkel', minutes: 10, focus: 'unten', only: ['core', 'side', 'hinge'], style: 'circuit' },
      { name: 'Rumpf & Beine', minutes: 10, focus: 'unten', only: ['core', 'legs', 'side'], style: 'circuit' },
    ],
  },
  {
    id: 'quick', icon: '⚡', name: 'Jeden Tag 5 Minuten', weeks: 3, perWeek: 6,
    text: 'Kein Zeitproblem mehr: 5 Minuten an 6 Tagen pro Woche. Gewohnheit schlägt Motivation.',
    days: [
      { name: 'Drücken & Beine', minutes: 5, focus: 'ganz', only: ['push', 'legs'] },
      { name: 'Ziehen & Rumpf', minutes: 5, focus: 'ganz', only: ['row', 'pull', 'core'] },
      { name: 'Hüfte & Seite', minutes: 5, focus: 'unten', only: ['hinge', 'side'] },
    ],
  },
  {
    id: 'hiit', icon: '🔥', name: 'Zirkel-Fit', weeks: 4, perWeek: 3,
    text: 'Ganzkörper-Zirkel mit kurzen Pausen – bringt den Puls hoch.',
    days: [
      { name: 'Zirkel A', minutes: 20, focus: 'ganz', only: ['push', 'legs', 'row', 'pull', 'core'], style: 'circuit' },
      { name: 'Zirkel B', minutes: 20, focus: 'ganz', only: ['hinge', 'push', 'side', 'legs', 'hand'], style: 'circuit' },
    ],
  },
];

export const getProgram = (id) => PROGRAMS.find((p) => p.id === id);

export function availablePrograms(settings = {}) {
  return PROGRAMS.filter((p) => !p.needs || settings[p.needs]);
}

/** Wo stehe ich im Plan? */
export function programStatus(program, now) {
  const p = program && getProgram(program.id);
  if (!p) return null;
  const done = program.done.length;
  const total = p.weeks * p.perWeek;
  const week = Math.min(p.weeks, Math.floor(done / p.perWeek) + 1);
  const dayIdx = done % p.days.length;
  return {
    program: p, done, total, week, dayIdx, day: p.days[dayIdx],
    inWeek: done % p.perWeek, pct: Math.min(1, done / total),
    doneToday: program.done.includes(dayKey(now)),
  };
}

/** Einstellungen fürs heutige Plan-Training. Letzte Woche: leichter (Entlastung), Mitte: ein Satz mehr. */
export function programWorkout(p, { week, dayIdx }) {
  const d = p.days[dayIdx % p.days.length];
  const deload = week === p.weeks && p.weeks >= 4;
  const harder = !deload && week > Math.ceil(p.weeks / 2);
  const adjust = deload ? { setDelta: -1, restDelta: 0 } : harder ? { setDelta: 1, restDelta: -10 } : null;
  return { name: d.name, minutes: d.minutes, focus: d.focus, only: d.only, style: d.style || 'sets', adjust, deload };
}
