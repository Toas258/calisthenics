// Eigene Ziele, Monats-Challenge und Punkte (Level & Rang). Kein DOM.
import { getPath } from './exercises.js';

/** Vorlagen wie in den großen Calisthenics-Apps: Skill freischalten, Zahl am Stück, Menge sammeln. */
export const GOAL_TEMPLATES = [
  { id: 't-push', icon: '🙌', kind: 'level', pathId: 'push', level: 3 },
  { id: 't-push20', icon: '💪', kind: 'set', pathId: 'push', level: 3, target: 20 },
  { id: 't-push50', icon: '🔥', kind: 'set', pathId: 'push', level: 3, target: 50 },
  { id: 't-pull', icon: '🧗', kind: 'level', pathId: 'pull', level: 3, needs: 'bar' },
  { id: 't-pull10', icon: '🦍', kind: 'set', pathId: 'pull', level: 4, target: 10, needs: 'bar' },
  { id: 't-dip', icon: '🪑', kind: 'level', pathId: 'dips', level: 4, needs: 'dips' },
  { id: 't-pistol', icon: '🦵', kind: 'level', pathId: 'legs', level: 6 },
  { id: 't-plank', icon: '🧱', kind: 'set', pathId: 'core', level: 0, target: 120 },
  { id: 't-lsit', icon: '📐', kind: 'set', pathId: 'core', level: 5, target: 15 },
  { id: 't-hand', icon: '🤸', kind: 'set', pathId: 'hand', level: 2, target: 60 },
  { id: 't-squat1000', icon: '🏔️', kind: 'total', pathId: 'legs', target: 1000 },
  { id: 't-push1000', icon: '🚀', kind: 'total', pathId: 'push', target: 1000 },
];

export const GOAL_KINDS = ['level', 'set', 'total'];
const MAX_LEVEL = (pathId) => getPath(pathId).levels.length - 1;

/** Ist das ein gültiges Ziel? (Für Eingaben und Import.) */
export function validGoal(g) {
  if (!g || !GOAL_KINDS.includes(g.kind) || !getPath(g.pathId)) return false;
  if (g.kind !== 'total' && !(Number.isInteger(g.level) && g.level >= 0 && g.level <= MAX_LEVEL(g.pathId))) return false;
  if (g.kind !== 'level' && !(Number.isInteger(g.target) && g.target > 0 && g.target <= 100000)) return false;
  return true;
}

export function goalText(g) {
  const p = getPath(g.pathId);
  if (g.kind === 'level') return `${p.levels[g.level].name} schaffen`;
  if (g.kind === 'set') {
    const l = p.levels[g.level];
    return l.type === 'hold' ? `${l.name}: ${g.target} s halten` : `${g.target} × ${l.name} am Stück`;
  }
  return `${g.target.toLocaleString('de-DE')} × ${p.name} sammeln`;
}

const best = (sets) => (sets.length ? Math.max(...sets) : 0);

export function goalProgress(state, g) {
  let value = 0;
  let target = g.target;
  if (g.kind === 'level') {
    // Nur tatsächlich geschaffte Stufen zählen (mindestens die Mindestzahl in einem Satz), nicht die von Hand gewählten.
    const levels = getPath(g.pathId).levels;
    for (const s of state.sessions) for (const it of s.items) if (it.pathId === g.pathId && levels[it.levelIdx] && best(it.sets) >= levels[it.levelIdx].min) value = Math.max(value, it.levelIdx + 1);
    target = g.level + 1;
  } else if (g.kind === 'set') {
    for (const s of state.sessions) for (const it of s.items) if (it.pathId === g.pathId && it.levelIdx === g.level) value = Math.max(value, best(it.sets));
    for (const m of state.maxTests || []) if (m.pathId === g.pathId && m.levelIdx === g.level) value = Math.max(value, m.value);
  } else {
    const from = Date.parse(g.createdAt) || 0;
    for (const s of state.sessions) {
      if (Date.parse(s.date) < from) continue;
      for (const it of s.items) if (it.pathId === g.pathId) value += it.sets.reduce((a, b) => a + b, 0);
    }
  }
  return { value, target, pct: Math.min(1, target ? value / target : 0), done: value >= target };
}

/** Tage bis zur Frist (heute = 0), null ohne Frist. */
export function daysLeft(g, now) {
  if (!g.deadline) return null;
  const end = new Date(`${g.deadline}T12:00`);
  const today = new Date(now); today.setHours(12, 0, 0, 0);
  return Math.round((end - today) / 86_400_000);
}

const monthKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
export { monthKey };

/** Monats-Challenge wie bei Apple Fitness: etwas mehr Trainings als im letzten Monat. */
export function monthChallenge(sessions, now, weeklyGoal = 3) {
  const key = monthKey(now);
  const p = new Date(now.getFullYear(), now.getMonth() - 1, 15);
  const prevKey = monthKey(p);
  let prev = 0, done = 0;
  for (const s of sessions) {
    const k = monthKey(s.date);
    if (k === prevKey) prev++;
    else if (k === key) done++;
  }
  const target = Math.min(28, prev ? Math.max(4, Math.round(prev * 1.1) + 1) : weeklyGoal * 4);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const daysLeftInMonth = end.getDate() - now.getDate();
  return { key, target, done, pct: Math.min(1, done / target), finished: done >= target, daysLeft: daysLeftInMonth };
}

/** Punkte: jede Wiederholung, jede 2 Sekunden Halten, jedes Training, dazu Boni. */
export function xpTotal(state) {
  let xp = 0;
  for (const s of state.sessions) {
    xp += 20;
    for (const it of s.items) {
      const sum = it.sets.reduce((a, b) => a + b, 0);
      xp += it.hold ? Math.floor(sum / 2) : sum;
    }
  }
  const ch = state.challenge || { active: null, completed: [] };
  xp += 15 * (ch.active?.done?.length || 0) + 300 * (ch.completed?.length || 0);
  xp += 10 * (state.maxTests?.length || 0);
  xp += 50 * Object.keys(state.achievements || {}).length;
  xp += 100 * (state.goals || []).filter((g) => g.doneAt).length;
  xp += 150 * Object.keys(state.months || {}).length;
  // Tagesaufgaben 30, alle drei an einem Tag +50, Wochenaufgabe 100; fertiger Trainingsplan 400.
  for (const ids of Object.values(state.quests || {})) for (const id of ids) xp += id === 'all' ? 50 : id.startsWith('w-') ? 100 : 30;
  xp += 400 * (state.programsDone?.length || 0);
  return xp;
}

export const RANKS = [
  [1, 'Anfänger'], [5, 'Einsteiger'], [10, 'Fortgeschritten'], [15, 'Athlet'], [20, 'Profi'], [30, 'Meister'], [40, 'Legende'],
];

/** Level aus Punkten. Von Level n zu n+1 braucht es 100 + 50·(n−1) Punkte. */
export function levelInfo(xp) {
  let level = 1, left = Math.max(0, xp), need = 100;
  while (left >= need) { left -= need; level++; need = 100 + 50 * (level - 1); }
  const rank = RANKS.filter(([l]) => level >= l).pop()[1];
  return { level, rank, into: left, need, pct: left / need };
}
