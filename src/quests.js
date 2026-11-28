// Tagesaufgaben und Wochenaufgabe: kleine, wechselnde Ziele für jeden Tag. Kein DOM.
import { dayKey, startOfWeek } from './progress.js';

/** Pool der Tagesaufgaben. Jeden Tag werden 3 davon gezogen (immer die gleichen für diesen Tag). */
export const QUESTS = [
  { id: 'train', icon: '✅', kind: 'train', target: 1, text: 'Heute ein Training machen' },
  { id: 'min15', icon: '⏱️', kind: 'minutes', target: 15, text: '15 Minuten trainieren' },
  { id: 'min20', icon: '⏱️', kind: 'minutes', target: 20, text: '20 Minuten trainieren' },
  { id: 'sets6', icon: '🔁', kind: 'sets', target: 6, text: '6 Sätze schaffen' },
  { id: 'paths3', icon: '🎯', kind: 'paths', target: 3, text: '3 verschiedene Übungen machen' },
  { id: 'paths4', icon: '🎯', kind: 'paths', target: 4, text: '4 verschiedene Übungen machen' },
  { id: 'push30', icon: '🙌', kind: 'reps', pathId: 'push', target: 30, text: '30 Liegestütze (jede Stufe zählt)' },
  { id: 'push50', icon: '🔥', kind: 'reps', pathId: 'push', target: 50, text: '50 Liegestütze (jede Stufe zählt)' },
  { id: 'legs40', icon: '🦵', kind: 'reps', pathId: 'legs', target: 40, text: '40 Kniebeugen (jede Stufe zählt)' },
  { id: 'hinge30', icon: '🍑', kind: 'reps', pathId: 'hinge', target: 30, text: '30 × Hüfte heben' },
  { id: 'row25', icon: '🚣', kind: 'reps', pathId: 'row', target: 25, text: '25 × Rudern', hideWith: 'bar' },
  { id: 'pull15', icon: '🧗', kind: 'reps', pathId: 'pull', target: 15, text: '15 × Ziehen an der Stange', needs: 'bar' },
  { id: 'dips20', icon: '🪑', kind: 'reps', pathId: 'dips', target: 20, text: '20 Dips', needs: 'dips' },
  { id: 'hold60', icon: '🧱', kind: 'hold', target: 60, text: '60 Sekunden halten (zusammen)' },
  { id: 'hold120', icon: '🧘', kind: 'hold', target: 120, text: '2 Minuten halten (zusammen)' },
  { id: 'rate', icon: '💬', kind: 'rate', target: 1, text: 'Ein Training bewerten („Wie war’s?“)' },
  { id: 'maxtest', icon: '📏', kind: 'maxtest', target: 1, text: 'Einen Max-Test machen' },
];

/** Wochenaufgaben: jede Woche eine, wechselt reihum. */
export const WEEKLY = [
  { id: 'w-sess3', icon: '📅', kind: 'sessions', target: 3, text: '3 Trainings diese Woche' },
  { id: 'w-min60', icon: '⏳', kind: 'minutes', target: 60, text: '60 Minuten diese Woche' },
  { id: 'w-push150', icon: '💪', kind: 'reps', pathId: 'push', target: 150, text: '150 Liegestütze diese Woche' },
  { id: 'w-sess4', icon: '📅', kind: 'sessions', target: 4, text: '4 Trainings diese Woche' },
  { id: 'w-legs150', icon: '🏔️', kind: 'reps', pathId: 'legs', target: 150, text: '150 Kniebeugen diese Woche' },
  { id: 'w-hold300', icon: '🧱', kind: 'hold', target: 300, text: '5 Minuten halten diese Woche' },
].map((q) => ({ ...q, weekly: true }));

export const QUEST_XP = { daily: 30, all: 50, weekly: 100 };

const fits = (q, settings = {}) => (!q.needs || settings[q.needs]) && (!q.hideWith || !settings[q.hideWith]);

// Kleiner, fester Zufall aus dem Datum: gleicher Tag → gleiche Aufgaben.
function seeded(str) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

/** Die 3 Tagesaufgaben für diesen Tag (verschiedene Arten, passend zur Ausrüstung). */
export function dailyQuests(now, settings = {}) {
  const rnd = seeded(dayKey(now));
  // Erst alles mischen, dann filtern: So ändert andere Ausrüstung möglichst wenig an der Auswahl.
  const pool = [...QUESTS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const out = [], kinds = new Set();
  for (const q of pool) {
    if (out.length === 3) break;
    if (!fits(q, settings)) continue;
    if (kinds.has(q.kind)) continue;
    kinds.add(q.kind);
    out.push(q);
  }
  return out;
}

const weekNo = (now) => Math.floor(startOfWeek(now).getTime() / (7 * 86_400_000) + 0.5);

export function weeklyQuest(now, settings = {}) {
  const pool = WEEKLY.filter((q) => fits(q, settings));
  return pool[((weekNo(now) % pool.length) + pool.length) % pool.length];
}

/** Unter welchem Tag eine Aufgabe gemerkt wird (Wochenaufgabe: Montag der Woche). */
export const questDay = (q, now) => dayKey(q.weekly ? startOfWeek(now) : now);

export function questProgress(state, q, now) {
  const from = q.weekly ? startOfWeek(now) : new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const to = new Date(from);
  to.setDate(to.getDate() + (q.weekly ? 7 : 1));
  const inRange = (d) => { const t = Date.parse(d); return t >= from.getTime() && t < to.getTime(); };
  const sessions = state.sessions.filter((s) => inRange(s.date));
  const items = sessions.flatMap((s) => s.items);
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  let value = 0;
  switch (q.kind) {
    case 'train': case 'sessions': value = sessions.length; break;
    case 'minutes': value = Math.round(sum(sessions.map((s) => s.minutes || 0))); break;
    case 'sets': value = sum(items.map((it) => it.sets.length)); break;
    case 'paths': value = new Set(items.map((it) => it.pathId)).size; break;
    case 'reps': value = sum(items.filter((it) => it.pathId === q.pathId && !it.hold).map((it) => sum(it.sets))); break;
    case 'hold': value = sum(items.filter((it) => it.hold).map((it) => sum(it.sets))); break;
    case 'rate': value = sessions.filter((s) => s.rating !== undefined).length; break;
    case 'maxtest': value = (state.maxTests || []).filter((m) => inRange(m.date)).length; break;
    default: value = 0;
  }
  return { value, target: q.target, done: value >= q.target };
}

export const QUEST_IDS = new Set([...QUESTS, ...WEEKLY].map((q) => q.id).concat('all'));
