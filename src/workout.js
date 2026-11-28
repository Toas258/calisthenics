// Stellt ein Training passend zur verfügbaren Zeit zusammen.
import { clampLevel } from './exercises.js';

export const FOCUS = [
  { id: 'ganz', name: 'Ganzkörper', areas: ['oben', 'unten', 'rumpf'] },
  { id: 'oben', name: 'Oberkörper', areas: ['oben'] },
  { id: 'unten', name: 'Beine & Rumpf', areas: ['unten', 'rumpf'] },
];

export const DURATIONS = [5, 10, 20, 30];

const PLAN = {
  5: { n: 2, sets: 2, rest: 20 },
  10: { n: 3, sets: 2, rest: 40 },
  20: { n: 5, sets: 3, rest: 60 },
  30: { n: 7, sets: 3, rest: 75 },
};


/** Geschätzte Dauer eines Satzes in Sekunden (Mitte des Zielbereichs). */
export function setSec(level) {
  const mid = Math.round((level.min + level.goal) / 2);
  return level.type === 'hold' ? mid + 10 : mid * 2 + 10;
}

export function estimateSec(workout) {
  let s = workout.warmupSec || 0;
  for (const b of workout.blocks) s += b.sets * (setSec(b.level) + b.rest);
  return s;
}

function rotate(arr, k) {
  if (!arr.length) return arr;
  const r = ((k % arr.length) + arr.length) % arr.length;
  return [...arr.slice(r), ...arr.slice(0, r)];
}

/**
 * @param {{minutes:number, focus:string, paths:object[], levels:Object<string,number>, day:number}} o
 * @returns {{minutes, focus, warmup:boolean, warmupSec:number, blocks:{pathId, levelIdx, level, sets, rest}[]}}
 */
export function buildWorkout({ minutes, focus, paths, levels, day = 0, adjust = null, only = null, style = 'sets' }) {
  const cfg = PLAN[minutes] || PLAN[10];
  const areas = (FOCUS.find((f) => f.id === focus) || FOCUS[0]).areas;
  // Abwechselnd aus jedem Bereich wählen, jeden Tag mit anderen Linien beginnen.
  const groups = rotate(areas, day).map((a, i) => rotate(paths.filter((p) => p.area === a), day + i));
  let order = [];
  while (groups.some((g) => g.length)) for (const g of groups) if (g.length) order.push(g.shift());
  // Trainingsplan: feste Übungen in fester Reihenfolge (nur die, für die es Ausrüstung gibt).
  if (only) {
    const fixed = only.map((id) => paths.find((p) => p.id === id)).filter(Boolean);
    order = fixed.length >= 2 ? fixed : [...fixed, ...order.filter((p) => !fixed.includes(p))];
  }
  const circuit = style === 'circuit';

  const blocks = order.slice(0, cfg.n).map((p) => {
    const levelIdx = clampLevel(p, levels[p.id]);
    const level = p.levels[levelIdx];
    const sets = Math.min(cfg.sets, level.sets);
    // „Wie war's?“ vom letzten Mal: vor dem Zeit-Zuschnitt, damit die Dauer stimmt.
    // Nie unter 2 Sätze, wenn der Plan 2 hat – sonst wäre kein Aufstieg mehr möglich.
    const adjSets = adjust ? Math.max(Math.min(sets, 2), Math.min(4, sets + (adjust.setDelta || 0))) : sets;
    const baseRest = adjust ? Math.max(15, cfg.rest + (adjust.restDelta || 0)) : cfg.rest;
    // Zirkel: kurze Wechselpause zwischen den Übungen, die lange Pause kommt nach jeder Runde.
    const rest = circuit ? Math.max(15, Math.round(baseRest / 3)) : baseRest;
    return { pathId: p.id, levelIdx, level, sets: adjSets, rest };
  });
  // Aufwärmen: bei 10 Minuten 3 Bewegungen (1 min), ab 20 Minuten alle 6 (2 min).
  const warmupSec = minutes >= 20 ? 120 : minutes >= 10 ? 60 : 0;
  const w = { minutes, focus, style: circuit ? 'circuit' : 'sets', roundRest: adjust ? Math.max(15, cfg.rest + (adjust.restDelta || 0)) : cfg.rest, warmup: warmupSec > 0, warmupSec, blocks };
  const budget = minutes * 60 + 30;
  const floor = minutes <= 5 ? 1 : 2;
  // Zu lang? Erst Sätze hinten kürzen, dann Übungen weglassen.
  while (estimateSec(w) > budget && w.blocks.length) {
    const b = [...w.blocks].reverse().find((x) => x.sets > floor);
    if (b) b.sets -= 1;
    else if (w.blocks.length > 1) w.blocks.pop();
    else if (w.blocks[0].sets > 1) w.blocks[0].sets -= 1;
    else break;
  }
  return w;
}
