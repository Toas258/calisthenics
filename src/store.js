// Zustand und Speicherung (localStorage). Kein DOM.
import { getPath, clampLevel } from './exercises.js';
import { evaluate, dayKey } from './progress.js';
import { CHALLENGES, ACHIEVEMENTS, unlockedAchievements } from './motivation.js';
import { validGoal, goalProgress, monthChallenge } from './goals.js';
import { dailyQuests, weeklyQuest, questProgress, questDay, QUEST_IDS } from './quests.js';
import { getProgram } from './programs.js';

const KEY = 'calisthenics.v1';
const IMPORT_ERROR = 'Datei ist keine gültige Calisthenics-Sicherung';
const MAX_SESSIONS = 1000;

export const DEFAULT_SETTINGS = Object.freeze({
  bar: false,
  dips: false,
  weeklyGoal: 3,
  sound: true,
  vibrate: true,
  voice: true,
  cooldown: true,
  counter: 'kamera', // 'kamera' | 'nase' | 'aus'
});

export function defaultState() {
  return { version: 1, settings: { ...DEFAULT_SETTINGS }, levels: {}, sessions: [], maxTests: [], challenge: { active: null, completed: [] }, achievements: {}, goals: [], months: {}, quests: {}, program: null, programsDone: [] };
}

const isNum = (x) => typeof x === 'number' && Number.isFinite(x);

function cleanSettings(raw) {
  const out = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return out;
  for (const k of ['bar', 'dips', 'sound', 'vibrate', 'voice', 'cooldown']) if (typeof raw[k] === 'boolean') out[k] = raw[k];
  if (['kamera', 'nase', 'aus'].includes(raw.counter)) out.counter = raw.counter;
  if (Number.isInteger(raw.weeklyGoal) && raw.weeklyGoal >= 1 && raw.weeklyGoal <= 7) out.weeklyGoal = raw.weeklyGoal;
  return out;
}

function cleanLevels(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) {
    const p = getPath(k);
    if (p && Number.isInteger(v) && v >= 0 && v < p.levels.length) out[k] = v;
  }
  return out;
}

function cleanSession(s) {
  if (!s || typeof s !== 'object' || typeof s.id !== 'string' || Number.isNaN(Date.parse(s.date)) || !Array.isArray(s.items)) return null;
  const items = s.items
    .filter((it) => it && getPath(it.pathId) && Number.isInteger(it.levelIdx) && Array.isArray(it.sets))
    .map((it) => {
      const p = getPath(it.pathId);
      const levelIdx = clampLevel(p, it.levelIdx);
      return { pathId: it.pathId, levelIdx, sets: it.sets.filter((x) => isNum(x) && x >= 0), hold: p.levels[levelIdx].type === 'hold' };
    })
    .filter((it) => it.sets.length);
  if (!items.length) return null;
  const out = { id: s.id, date: new Date(s.date).toISOString(), minutes: isNum(s.minutes) ? s.minutes : 0, items };
  if ([-1, 0, 1].includes(s.rating)) out.rating = s.rating;
  return out;
}

function uniqueIds(sessions) {
  const seen = new Set();
  return sessions.filter((s) => (seen.has(s.id) ? false : seen.add(s.id)));
}

const validDate = (x) => typeof x === 'string' && !Number.isNaN(Date.parse(x));
const dayStr = (x) => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x);

function cleanMaxTests(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((m) => m && getPath(m.pathId) && Number.isInteger(m.levelIdx) && isNum(m.value) && m.value > 0 && validDate(m.date))
    .map((m) => ({ pathId: m.pathId, levelIdx: clampLevel(getPath(m.pathId), m.levelIdx), value: m.value, date: new Date(m.date).toISOString() }))
    .slice(-500);
}

function cleanChallenge(raw) {
  const out = { active: null, completed: [] };
  if (!raw || typeof raw !== 'object') return out;
  const a = raw.active;
  if (a && CHALLENGES.some((c) => c.id === a.id) && dayStr(a.start) && Array.isArray(a.done)) {
    out.active = { id: a.id, start: a.start, done: [...new Set(a.done.filter(dayStr))] };
  }
  if (Array.isArray(raw.completed)) {
    out.completed = raw.completed.filter((c) => c && CHALLENGES.some((x) => x.id === c.id) && validDate(c.finishedAt)).map((c) => ({ id: c.id, finishedAt: c.finishedAt }));
  }
  // Alle Tage schon erledigt? Dann ist die Challenge geschafft.
  const c = out.active && CHALLENGES.find((x) => x.id === out.active.id);
  if (c && out.active.done.length >= c.days) {
    const last = [...out.active.done].sort().pop();
    out.completed.push({ id: c.id, finishedAt: new Date(`${last}T12:00`).toISOString() });
    out.active = null;
  }
  return out;
}

function cleanAchievements(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const a of ACHIEVEMENTS) if (validDate(raw[a.id])) out[a.id] = raw[a.id];
  return out;
}

const MAX_GOALS = 12;
function cleanGoals(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  return raw.filter((g) => g && typeof g.id === 'string' && !seen.has(g.id) && seen.add(g.id) && validGoal(g) && validDate(g.createdAt))
    .map((g) => {
      const out = { id: g.id, kind: g.kind, pathId: g.pathId, createdAt: new Date(g.createdAt).toISOString(), deadline: dayStr(g.deadline) ? g.deadline : null, doneAt: validDate(g.doneAt) ? g.doneAt : null };
      if (g.kind !== 'total') out.level = g.level;
      if (g.kind !== 'level') out.target = g.target;
      return out;
    }).slice(-500);
}

function cleanMonths(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) if (/^\d{4}-\d\d$/.test(k) && validDate(v)) out[k] = v;
  return out;
}

function cleanQuests(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  // Nichts abschneiden: Die Punkte werden aus dieser Liste berechnet.
  const keys = Object.keys(raw).filter(dayStr).sort();
  for (const k of keys) {
    if (!Array.isArray(raw[k])) continue;
    const ids = [...new Set(raw[k].filter((id) => typeof id === 'string' && QUEST_IDS.has(id)))];
    if (ids.length) out[k] = ids;
  }
  return out;
}

function cleanProgram(raw) {
  if (!raw || typeof raw !== 'object' || !getProgram(raw.id) || !dayStr(raw.start) || !Array.isArray(raw.done)) return null;
  return { id: raw.id, start: raw.start, done: [...new Set(raw.done.filter(dayStr))].sort() };
}

function cleanProgramsDone(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.filter((p) => p && getProgram(p.id) && validDate(p.finishedAt)).map((p) => ({ id: p.id, finishedAt: p.finishedAt })).slice(-200);
}

function normalize(raw) {
  return {
    version: 1,
    settings: cleanSettings(raw.settings),
    levels: cleanLevels(raw.levels),
    sessions: Array.isArray(raw.sessions) ? uniqueIds(raw.sessions.map(cleanSession).filter(Boolean)).slice(-MAX_SESSIONS) : [],
    maxTests: cleanMaxTests(raw.maxTests),
    challenge: cleanChallenge(raw.challenge),
    achievements: cleanAchievements(raw.achievements),
    goals: cleanGoals(raw.goals),
    months: cleanMonths(raw.months),
    quests: cleanQuests(raw.quests),
    ...finishProgram(cleanProgram(raw.program), cleanProgramsDone(raw.programsDone)),
  };
}

export function createStore(storage) {
  return {
    load() {
      try {
        const raw = JSON.parse(storage.getItem(KEY));
        return raw && raw.version === 1 ? normalize(raw) : defaultState();
      } catch {
        return defaultState();
      }
    },
    save(state) {
      storage.setItem(KEY, JSON.stringify(state));
    },
    exportJson(state) {
      return JSON.stringify(state, null, 2);
    },
    importJson(text) {
      let raw;
      try { raw = JSON.parse(text); } catch { throw new Error(IMPORT_ERROR); }
      if (!raw || raw.version !== 1 || !Array.isArray(raw.sessions) || !raw.levels || typeof raw.levels !== 'object') throw new Error(IMPORT_ERROR);
      const state = normalize(raw);
      this.save(state);
      return state;
    },
  };
}

const newId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

/**
 * Speichert ein Training und passt die Stufen an.
 * Aufstieg passiert automatisch; ein Abstieg wird nur als Vorschlag gemeldet.
 * @returns {{state, changes: {pathId, from, to, dir:'up'|'down'}[]}}
 */
export function addSession(state, { minutes, items }, now) {
  const clean = items
    .filter((it) => getPath(it.pathId) && it.sets.length)
    .map((it) => {
      const p = getPath(it.pathId);
      const levelIdx = clampLevel(p, it.levelIdx);
      return { pathId: it.pathId, levelIdx, sets: [...it.sets], hold: p.levels[levelIdx].type === 'hold' };
    });
  if (!clean.length) return { state, changes: [] };
  const levels = { ...state.levels };
  const changes = [];
  for (const it of clean) {
    const p = getPath(it.pathId);
    const verdict = evaluate(p.levels[it.levelIdx], it.sets);
    // Nur die gespeicherte Stufe zählt: Wer leichter trainiert, verliert nichts.
    const cur = clampLevel(p, levels[it.pathId]);
    if (verdict === 'up' && it.levelIdx >= cur && it.levelIdx < p.levels.length - 1) {
      levels[it.pathId] = it.levelIdx + 1;
      changes.push({ pathId: it.pathId, from: it.levelIdx, to: it.levelIdx + 1, dir: 'up' });
    } else if (verdict === 'down' && it.levelIdx === cur && it.levelIdx > 0) {
      changes.push({ pathId: it.pathId, from: it.levelIdx, to: it.levelIdx - 1, dir: 'down' });
    }
  }
  const session = { id: newId(), date: now.toISOString(), minutes, items: clean };
  return { state: { ...state, levels, sessions: [...state.sessions, session].slice(-MAX_SESSIONS) }, changes };
}

export function setLevel(state, pathId, idx) {
  const p = getPath(pathId);
  if (!p) return state;
  return { ...state, levels: { ...state.levels, [pathId]: clampLevel(p, idx) } };
}

export function deleteSession(state, id) {
  return { ...state, sessions: state.sessions.filter((s) => s.id !== id) };
}

export function rateSession(state, id, rating) {
  if (![-1, 0, 1].includes(rating)) return state;
  return { ...state, sessions: state.sessions.map((s) => (s.id === id ? { ...s, rating } : s)) };
}

export function addMaxTest(state, { pathId, levelIdx, value }, now) {
  const p = getPath(pathId);
  if (!p || !isNum(value) || value <= 0) return state;
  const entry = { pathId, levelIdx: clampLevel(p, levelIdx), value, date: now.toISOString() };
  return { ...state, maxTests: [...state.maxTests, entry].slice(-500) };
}

export function startChallenge(state, id, now) {
  if (!CHALLENGES.some((c) => c.id === id)) return state;
  return { ...state, challenge: { ...state.challenge, active: { id, start: dayKey(now), done: [] } } };
}

export function stopChallenge(state) {
  return { ...state, challenge: { ...state.challenge, active: null } };
}

/** Heutigen Challenge-Tag abhaken (einmal pro Tag). Nach dem letzten Tag ist die Challenge geschafft. */
export function markChallengeDay(state, now) {
  const a = state.challenge.active;
  if (!a) return state;
  const k = dayKey(now);
  if (a.done.includes(k)) return state;
  const done = [...a.done, k];
  const c = CHALLENGES.find((x) => x.id === a.id);
  if (done.length >= c.days) {
    return { ...state, challenge: { active: null, completed: [...state.challenge.completed, { id: a.id, finishedAt: now.toISOString() }] } };
  }
  return { ...state, challenge: { ...state.challenge, active: { ...a, done } } };
}

/** Neue Erfolge merken; fresh enthält nur die gerade freigeschalteten. */
export function syncAchievements(state, now) {
  const fresh = unlockedAchievements(state, now).filter((id) => !state.achievements[id]);
  if (!fresh.length) return { state, fresh };
  const achievements = { ...state.achievements };
  for (const id of fresh) achievements[id] = now.toISOString();
  return { state: { ...state, achievements }, fresh };
}

/** Neues Ziel anlegen. Höchstens 12 offene Ziele. */
export function addGoal(state, { kind, pathId, level, target, deadline = null }, now) {
  const g = { id: newId(), kind, pathId, createdAt: now.toISOString(), deadline: dayStr(deadline) ? deadline : null, doneAt: null };
  if (kind !== 'total') g.level = level;
  if (kind !== 'level') g.target = target;
  const goals = state.goals || [];
  if (!validGoal(g) || goals.filter((x) => !x.doneAt).length >= MAX_GOALS) return state;
  return { ...state, goals: [...goals, g] };
}

export function removeGoal(state, id) {
  return { ...state, goals: (state.goals || []).filter((g) => g.id !== id) };
}

/** Erreichte Ziele abhaken; fresh enthält nur die gerade geschafften. */
export function syncGoals(state, now) {
  const fresh = [];
  const goals = (state.goals || []).map((g) => {
    if (g.doneAt || !goalProgress(state, g).done) return g;
    const d = { ...g, doneAt: now.toISOString() };
    fresh.push(d);
    return d;
  });
  return fresh.length ? { state: { ...state, goals }, fresh } : { state, fresh };
}

/** Monats-Challenge geschafft? Einmal pro Monat merken. */
export function syncMonth(state, now) {
  const m = monthChallenge(state.sessions, now, state.settings.weeklyGoal);
  const months = state.months || {};
  if (!m.finished || months[m.key]) return { state, fresh: false };
  return { state: { ...state, months: { ...months, [m.key]: now.toISOString() } }, fresh: true };
}

/* ---------- Tagesaufgaben ---------- */

/** Geschaffte Aufgaben einmalig merken (für Punkte). fresh: gerade geschafft, inkl. {id:'all'} als Bonus. */
export function syncQuests(state, now) {
  const quests = { ...(state.quests || {}) };
  const fresh = [];
  const mark = (q) => {
    const k = questDay(q, now);
    const have = quests[k] || [];
    if (have.includes(q.id)) return;
    quests[k] = [...have, q.id];
    fresh.push(q);
  };
  const daily = dailyQuests(now, state.settings);
  const view = { ...state, quests };
  // Höchstens 3 Tagesaufgaben pro Tag – auch wenn sich durch andere Ausrüstung die Auswahl ändert.
  const isDaily = (id) => id !== 'all' && !id.startsWith('w-');
  for (const q of daily) {
    if ((quests[dayKey(now)] || []).filter(isDaily).length >= 3) break;
    if (questProgress(view, q, now).done) mark(q);
  }
  if (daily.every((q) => (quests[questDay(q, now)] || []).includes(q.id))) mark({ id: 'all', text: 'Alle Tagesaufgaben' });
  const w = weeklyQuest(now, state.settings);
  if (w && questProgress(view, w, now).done) mark(w);
  return fresh.length ? { state: { ...state, quests }, fresh } : { state, fresh };
}

/* ---------- Trainingspläne ---------- */

function finishProgram(program, programsDone) {
  const p = program && getProgram(program.id);
  if (p && program.done.length >= p.weeks * p.perWeek) {
    const last = program.done[program.done.length - 1];
    return { program: null, programsDone: [...programsDone, { id: p.id, finishedAt: new Date(`${last}T12:00`).toISOString() }] };
  }
  return { program, programsDone };
}

export function startProgram(state, id, now) {
  if (!getProgram(id)) return state;
  return { ...state, program: { id, start: dayKey(now), done: [] } };
}

export function stopProgram(state) {
  return { ...state, program: null };
}

/** Plan-Training von heute abhaken (einmal pro Tag). Nach dem letzten Tag ist der Plan geschafft. */
export function markProgramDay(state, now) {
  const pr = state.program;
  if (!pr) return state;
  const k = dayKey(now);
  if (pr.done.includes(k)) return state;
  const next = finishProgram({ ...pr, done: [...pr.done, k] }, state.programsDone || []);
  if (!next.program) next.programsDone[next.programsDone.length - 1].finishedAt = now.toISOString();
  return { ...state, ...next };
}
