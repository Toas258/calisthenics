// Motivation: Fortschritt zur nächsten Stufe, Rekorde, Erfolge, Wochen-Serie, Challenges, Anpassung. Kein DOM.
import { getPath, clampLevel } from './exercises.js';
import { dayKey, startOfWeek, totals } from './progress.js';

const DAY = 86_400_000;

/** Wie nah ist die nächste Stufe? Maßstab ist der schwächste Satz des letzten Trainings auf dieser Stufe. */
export function levelProgress(state, pathId) {
  const p = getPath(pathId);
  const cur = clampLevel(p, state.levels[pathId]);
  const goal = p.levels[cur].goal;
  let value = 0;
  for (let i = state.sessions.length - 1; i >= 0; i--) {
    const it = state.sessions[i].items.find((x) => x.pathId === pathId && x.levelIdx === cur);
    if (it && it.sets.length) { value = Math.min(...it.sets); break; }
  }
  return { levelIdx: cur, value, goal, missing: Math.max(0, goal - value), pct: Math.min(1, value / goal), last: cur === p.levels.length - 1 };
}

function bestMap(sessions) {
  const m = new Map();
  for (const s of sessions) {
    for (const it of s.items) {
      const k = `${it.pathId}:${it.levelIdx}`;
      const best = Math.max(...it.sets);
      if (!m.has(k) || best > m.get(k)) m.set(k, best);
    }
  }
  return m;
}

/** Neue Bestwerte im Vergleich zu früheren Trainings. Das erste Mal auf einer Stufe zählt nicht als Rekord. */
export function findRecords(before, items) {
  const best = bestMap(before);
  const out = [];
  for (const it of items) {
    if (!it.sets.length) continue;
    const k = `${it.pathId}:${it.levelIdx}`;
    const value = Math.max(...it.sets);
    if (best.has(k) && value > best.get(k)) out.push({ pathId: it.pathId, levelIdx: it.levelIdx, value, prev: best.get(k) });
  }
  return out;
}

function longestDayStreak(sessions) {
  const days = [...new Set(sessions.map((s) => dayKey(s.date)))].sort();
  let best = 0, run = 0, prev = null;
  for (const k of days) {
    const d = new Date(`${k}T12:00`);
    run = prev && Math.round((d - prev) / DAY) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

const reached = (state, pathId, levelIdx, minValue = 1, holdOnly = false) => state.sessions.some((s) => s.items.some((it) => it.pathId === pathId && it.levelIdx >= levelIdx && (!holdOnly || it.hold) && Math.max(...it.sets) >= minValue));
// Summe der höchsten tatsächlich trainierten Stufe je Übungsreihe (von Hand gewählte Stufen zählen nicht).
const trainedLevels = (state) => {
  const top = {};
  for (const s of state.sessions) for (const it of s.items) top[it.pathId] = Math.max(top[it.pathId] || 0, it.levelIdx);
  return Object.values(top).reduce((a, b) => a + b, 0);
};
const pathReps = (state, pathId) => state.sessions.reduce((a, s) => a + s.items.filter((it) => it.pathId === pathId && !it.hold).reduce((x, it) => x + it.sets.reduce((p, q) => p + q, 0), 0), 0);

export const ACHIEVEMENTS = [
  { id: 'first', icon: '🎉', name: 'Der Anfang', desc: 'Erstes Training gemacht', test: (s) => s.sessions.length >= 1 },
  { id: 'five', icon: '✋', name: 'Dranbleiben', desc: '5 Trainings', test: (s) => s.sessions.length >= 5 },
  { id: 'twentyfive', icon: '💪', name: 'Gewohnheit', desc: '25 Trainings', test: (s) => s.sessions.length >= 25 },
  { id: 'hundred', icon: '🏆', name: 'Hundert', desc: '100 Trainings', test: (s) => s.sessions.length >= 100 },
  { id: 'streak3', icon: '🔥', name: 'Im Fluss', desc: '3 Tage am Stück trainiert', test: (s) => longestDayStreak(s.sessions) >= 3 },
  { id: 'streak7', icon: '⚡', name: 'Eine ganze Woche', desc: '7 Tage am Stück trainiert', test: (s) => longestDayStreak(s.sessions) >= 7 },
  { id: 'weeks4', icon: '📅', name: 'Ein Monat', desc: '4 Wochen in Folge das Wochenziel geschafft', test: (s, now) => weekStreak(s.sessions, s.settings.weeklyGoal, now).best >= 4 },
  { id: 'push100', icon: '💯', name: '100 Liegestütze', desc: 'Insgesamt 100 Liegestütze (alle Stufen)', test: (s) => pathReps(s, 'push') >= 100 },
  { id: 'push1000', icon: '🚀', name: '1.000 Liegestütze', desc: 'Insgesamt 1.000 Liegestütze', test: (s) => pathReps(s, 'push') >= 1000 },
  { id: 'reps5000', icon: '🌋', name: '5.000 Wiederholungen', desc: 'Über alle Übungen', test: (s) => totals(s.sessions).reps >= 5000 },
  { id: 'realpush', icon: '🙌', name: 'Echter Liegestütz', desc: 'Klassischen Liegestütz geschafft', test: (s) => reached(s, 'push', 3) },
  { id: 'pullup', icon: '🧗', name: 'Erster Klimmzug', desc: 'Einen echten Klimmzug geschafft', test: (s) => reached(s, 'pull', 3) },
  { id: 'dip', icon: '🪑', name: 'Echter Dip', desc: 'Dips am Barren oder zwischen Stühlen', test: (s) => reached(s, 'dips', 4) },
  { id: 'pistol', icon: '🦵', name: 'Pistol Squat', desc: 'Einbeinige Kniebeuge ohne Halt', test: (s) => reached(s, 'legs', 6) },
  { id: 'plank60', icon: '🧱', name: 'Eine Minute Stütz', desc: '60 Sekunden Unterarmstütz', test: (s) => reached(s, 'core', 0, 60, true) },
  { id: 'lsit', icon: '📐', name: 'L-Sitz', desc: 'L-Sitz mit gestreckten Beinen gehalten', test: (s) => reached(s, 'core', 5) },
  { id: 'handstand', icon: '🤸', name: 'Kopfüber', desc: '30 Sekunden Handstand an der Wand', test: (s) => reached(s, 'hand', 2, 30, true) },
  { id: 'levels10', icon: '📈', name: 'Aufsteiger', desc: 'Zusammen 10 Stufen aufgestiegen', test: (s) => trainedLevels(s) >= 10 },
  { id: 'allpaths', icon: '🧭', name: 'Allrounder', desc: 'Jede Übungsreihe (ohne Ausstattung) mindestens einmal trainiert', test: (s) => ['push', 'row', 'legs', 'hinge', 'core', 'side', 'hand'].every((id) => s.sessions.some((x) => x.items.some((it) => it.pathId === id))) },
  { id: 'maxtest', icon: '🎯', name: 'Ausgetestet', desc: 'Ersten Max-Test gemacht', test: (s) => (s.maxTests || []).length >= 1 },
  { id: 'challenge', icon: '🏅', name: 'Durchgezogen', desc: 'Eine Challenge komplett abgeschlossen', test: (s) => (s.challenge?.completed || []).length >= 1 },
];

export function unlockedAchievements(state, now = new Date()) {
  return ACHIEVEMENTS.filter((a) => a.test(state, now)).map((a) => a.id);
}

/**
 * Wochen in Folge mit erreichtem Ziel. Alle 4 erfüllten Wochen gibt es einen Schutz (höchstens 2),
 * der eine verpasste Woche überbrückt. Die laufende Woche zählt erst, wenn das Ziel erreicht ist.
 */
export function weekStreak(sessions, goal, now) {
  const counts = new Map();
  for (const s of sessions) {
    const k = startOfWeek(s.date).getTime();
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  const curWeek = startOfWeek(now);
  if (!counts.size) return { weeks: 0, shields: 0, shieldUsed: false, best: 0, thisWeek: 0 };
  let w = new Date(Math.min(...counts.keys()));
  let weeks = 0, shields = 0, shieldUsed = false, best = 0;
  while (w < curWeek) {
    const met = (counts.get(w.getTime()) || 0) >= goal;
    if (met) {
      weeks++;
      if (weeks % 4 === 0) shields = Math.min(2, shields + 1);
    } else if (weeks > 0 && shields > 0) {
      shields--;
      shieldUsed = true;
    } else {
      weeks = 0;
      shieldUsed = false;
    }
    best = Math.max(best, weeks);
    w = new Date(w); w.setDate(w.getDate() + 7);
  }
  const thisWeek = counts.get(curWeek.getTime()) || 0;
  if (thisWeek >= goal) { weeks++; best = Math.max(best, weeks); }
  return { weeks, shields, shieldUsed, best, thisWeek };
}

export const CHALLENGES = [
  { id: 'start7', kind: 'workout', name: '7 Tage Starter', desc: 'Jeden Tag ein Training, egal wie kurz', unit: 'Training', days: 7, base: 1, step: 0 },
  { id: 'push30', pathId: 'push', name: '30 Tage Liegestütz', unit: 'Wiederholungen', days: 30, base: 10, step: 2 },
  { id: 'push100', pathId: 'push', name: '100 Liegestütze', desc: 'In 3 Wochen bis 100 am Tag', unit: 'Wiederholungen', days: 21, base: 40, step: 3 },
  { id: 'squat30', pathId: 'legs', name: '30 Tage Kniebeuge', unit: 'Wiederholungen', days: 30, base: 20, step: 3 },
  { id: 'plank30', pathId: 'core', name: '30 Tage Rumpf', unit: 'Sekunden', days: 30, base: 30, step: 5, level: 0 },
  { id: 'bridge14', pathId: 'hinge', name: '14 Tage Po', unit: 'Wiederholungen', days: 14, base: 20, step: 4, level: 0 },
  { id: 'row30', pathId: 'row', hideWith: 'bar', name: '30 Tage Rudern', desc: 'Guter Rücken ohne Stange', unit: 'Wiederholungen', days: 30, base: 10, step: 2 },
  { id: 'pull30', pathId: 'pull', needs: 'bar', name: '30 Tage Klimmzug', unit: 'Wiederholungen', days: 30, base: 5, step: 1 },
  { id: 'hand21', pathId: 'hand', name: '21 Tage Handstand', desc: 'Handstand an der Wand', unit: 'Sekunden', days: 21, base: 20, step: 3, level: 2 },
];

/** Challenges, die zur Ausstattung passen (Rudern fällt weg, sobald es eine Klimmzugstange gibt – wie bei den Übungen). */
export function availableChallenges(settings = {}) {
  return CHALLENGES.filter((c) => (!c.needs || settings[c.needs]) && !(c.hideWith && settings[c.hideWith]));
}

/**
 * Was heute schon für die Challenge geschafft ist: alle Sätze dieser Übungsreihe von heute,
 * auch aus abgebrochenen Versuchen oder normalen Trainings. Bei Trainings-Challenges: Anzahl Trainings.
 */
export function challengeDoneToday(sessions, c, now) {
  const k = dayKey(now);
  let n = 0;
  for (const s of sessions) {
    if (dayKey(s.date) !== k) continue;
    if (c.kind === 'workout') { n++; continue; }
    for (const it of s.items) if (it.pathId === c.pathId) n += it.sets.reduce((a, b) => a + b, 0);
  }
  return n;
}

/** Tagesziel (Summe über alle Sätze) für Tag 1…n. Bei Trainings-Challenges: 1 Training. */
export function challengeTarget(c, day) {
  if (c.kind === 'workout') return 1;
  return c.base + c.step * (day - 1);
}

/** Verpasste Tage brechen nichts ab: Es geht mit dem nächsten offenen Tag weiter. */
export function challengeStatus(active, now) {
  const c = CHALLENGES.find((x) => x.id === active.id);
  const done = active.done || [];
  const finished = done.length >= c.days;
  const day = Math.min(c.days, done.length + 1);
  return { challenge: c, day, done: done.length, finished, doneToday: done.includes(dayKey(now)), target: challengeTarget(c, day) };
}

/**
 * „Wie war's?“: -1 zu leicht, 0 passt, 1 zu schwer. Wirkt nur auf das nächste Training:
 * Zählt wird die Bewertung des letzten Trainings; ohne Bewertung gilt der normale Plan.
 */
export function planAdjust(sessions) {
  const last = sessions[sessions.length - 1];
  if (!last) return { setDelta: 0, restDelta: 0 };
  if (last.rating === 1) return { setDelta: -1, restDelta: 15 };
  if (last.rating === -1) {
    const prev = sessions[sessions.length - 2];
    return prev && prev.rating === -1 ? { setDelta: 1, restDelta: -15 } : { setDelta: 0, restDelta: -15 };
  }
  return { setDelta: 0, restDelta: 0 };
}
