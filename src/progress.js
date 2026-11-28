// Fortschritt: Serien, Wochen, Summen und die Regel für den Stufenaufstieg. Kein DOM.
const DAY = 86_400_000;

export function dayKey(d) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function startOfWeek(d) {
  const x = startOfDay(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); // Montag
  return x;
}

const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/** Trainingstage am Stück, endend heute oder gestern. */
export function streak(sessions, now) {
  const days = new Set(sessions.map((s) => dayKey(s.date)));
  let d = startOfDay(now);
  if (!days.has(dayKey(d))) d = addDays(d, -1);
  let n = 0;
  while (days.has(dayKey(d))) { n++; d = addDays(d, -1); }
  return n;
}

export function weekCount(sessions, now) {
  const from = startOfWeek(now).getTime();
  return sessions.filter((s) => new Date(s.date).getTime() >= from).length;
}

const sumSets = (it) => it.sets.reduce((a, b) => a + b, 0);

export function totals(sessions) {
  let reps = 0, holdSec = 0, minutes = 0;
  for (const s of sessions) {
    minutes += s.minutes || 0;
    for (const it of s.items) {
      if (it.hold) holdSec += sumSets(it);
      else reps += sumSets(it);
    }
  }
  return { sessions: sessions.length, reps, holdSec, minutes };
}

/** Letzte `weeks` Wochen, älteste zuerst: {start, sessions, reps}. */
export function weeklyVolume(sessions, now, weeks = 8) {
  const first = addDays(startOfWeek(now), -7 * (weeks - 1));
  const out = Array.from({ length: weeks }, (_, i) => ({ start: addDays(first, 7 * i), sessions: 0, reps: 0 }));
  for (const s of sessions) {
    const i = Math.floor((startOfWeek(s.date) - first) / (7 * DAY) + 0.5);
    if (i < 0 || i >= weeks) continue;
    out[i].sessions++;
    for (const it of s.items) if (!it.hold) out[i].reps += sumSets(it);
  }
  return out;
}

export const MIN_SETS_UP = 2;

/** 'up', wenn mindestens 2 Sätze und alle das Ziel schaffen; 'down', wenn der beste Satz unter der Hälfte des Minimums liegt. */
export function evaluate(level, sets) {
  if (!sets.length) return 'stay';
  if (sets.length >= MIN_SETS_UP && sets.every((x) => x >= level.goal)) return 'up';
  if (Math.max(...sets) < level.min / 2) return 'down';
  return 'stay';
}

export function pathHistory(sessions, pathId) {
  const out = [];
  for (const s of sessions) {
    for (const it of s.items) {
      if (it.pathId === pathId && it.sets.length) out.push({ date: s.date, levelIdx: it.levelIdx, best: Math.max(...it.sets) });
    }
  }
  return out.sort((a, b) => new Date(a.date) - new Date(b.date));
}

/** Kalender der letzten `weeks` Wochen bis heute: [{key, count}], ältester Tag zuerst. */
export function heatmap(sessions, now, weeks = 12) {
  const counts = new Map();
  for (const s of sessions) counts.set(dayKey(s.date), (counts.get(dayKey(s.date)) || 0) + 1);
  const n = weeks * 7;
  const today = startOfDay(now);
  return Array.from({ length: n }, (_, i) => {
    const key = dayKey(addDays(today, i - n + 1));
    return { key, count: counts.get(key) || 0 };
  });
}
