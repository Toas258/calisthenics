// Zustand und Speicherung (localStorage). Kein DOM.
import { getPath, clampLevel } from './exercises.js';
import { evaluate } from './progress.js';

const KEY = 'calisthenics.v1';
const IMPORT_ERROR = 'Datei ist keine gültige Calisthenics-Sicherung';
const MAX_SESSIONS = 1000;

export const DEFAULT_SETTINGS = Object.freeze({
  bar: false,
  dips: false,
  weeklyGoal: 3,
  sound: true,
  vibrate: true,
});

export function defaultState() {
  return { version: 1, settings: { ...DEFAULT_SETTINGS }, levels: {}, sessions: [] };
}

const isNum = (x) => typeof x === 'number' && Number.isFinite(x);

function cleanSettings(raw) {
  const out = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return out;
  for (const k of ['bar', 'dips', 'sound', 'vibrate']) if (typeof raw[k] === 'boolean') out[k] = raw[k];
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
  return { id: s.id, date: new Date(s.date).toISOString(), minutes: isNum(s.minutes) ? s.minutes : 0, items };
}

function uniqueIds(sessions) {
  const seen = new Set();
  return sessions.filter((s) => (seen.has(s.id) ? false : seen.add(s.id)));
}

function normalize(raw) {
  return {
    version: 1,
    settings: cleanSettings(raw.settings),
    levels: cleanLevels(raw.levels),
    sessions: Array.isArray(raw.sessions) ? uniqueIds(raw.sessions.map(cleanSession).filter(Boolean)).slice(-MAX_SESSIONS) : [],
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
