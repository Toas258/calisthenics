// Zustand, Speicherung (localStorage) und Morgen-Rückmeldung. Kein DOM.
import { formatHHMM, addMinutes } from './sleep.js';
import { updateLatency, estimateCycle } from './learn.js';

const KEY = 'wecker.v1';
const HOUR = 3_600_000;
export const CHECKIN_HOURS = 18;
const IMPORT_ERROR = 'Datei ist keine gültige Wecker-Sicherung';

export const DEFAULT_SETTINGS = Object.freeze({
  goalMin: 480,
  windowMin: 20,
  snoozeMin: 9,
  maxSnooze: 2,
  shortcutName: 'Wecker stellen',
  latencyMin: 15,
  cycleMin: 90,
  useShortcut: false,
  wakeSound: 'schale',
  recordNight: false,
  saveClips: false,
});

export function defaultState() {
  return { version: 1, settings: { ...DEFAULT_SETTINGS }, plans: [], entries: [], lastWakeByWeekday: {}, lastTipDate: null, weekPlan: {}, debtResetAt: null, location: null, weather: null, nights: [] };
}

function cleanWeekPlan(wp) {
  const out = {};
  if (!wp || typeof wp !== 'object') return out;
  for (const [k, v] of Object.entries(wp)) {
    if (/^[0-6]$/.test(k) && typeof v === 'string' && /^\d\d:\d\d$/.test(v)) out[k] = v;
  }
  return out;
}

function cleanLocation(l) {
  if (!l || typeof l !== 'object') return null;
  const { lat, lon } = l;
  const ok = typeof lat === 'number' && typeof lon === 'number' && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  return ok ? { lat, lon } : null;
}

const isNum = (x) => typeof x === 'number' && Number.isFinite(x);
function cleanNight(n) {
  return {
    ...n,
    minutes: n.minutes.filter((m) => m && isNum(m.t) && isNum(m.db)),
    events: n.events.filter((e) => e && isNum(e.t) && typeof e.type === 'string').map((e) => ({ ...e, durS: isNum(e.durS) ? e.durS : 1 })),
  };
}

function normalize(raw) {
  const base = defaultState();
  return {
    version: 1,
    settings: { ...base.settings, ...(raw.settings || {}) },
    plans: Array.isArray(raw.plans) ? raw.plans : [],
    entries: Array.isArray(raw.entries) ? raw.entries : [],
    lastWakeByWeekday: raw.lastWakeByWeekday && typeof raw.lastWakeByWeekday === 'object' ? raw.lastWakeByWeekday : {},
    lastTipDate: typeof raw.lastTipDate === 'string' ? raw.lastTipDate : null,
    weekPlan: cleanWeekPlan(raw.weekPlan),
    location: cleanLocation(raw.location),
    weather: raw.weather && typeof raw.weather === 'object' && typeof raw.weather.tempC === 'number' ? raw.weather : null,
    nights: Array.isArray(raw.nights) ? raw.nights.filter((n) => n && typeof n === 'object' && Array.isArray(n.minutes) && Array.isArray(n.events)).slice(-30).map(cleanNight) : [],
    debtResetAt: typeof raw.debtResetAt === 'string' && !Number.isNaN(Date.parse(raw.debtResetAt)) ? raw.debtResetAt : null,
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
      try {
        raw = JSON.parse(text);
      } catch {
        throw new Error(IMPORT_ERROR);
      }
      const ok = raw && raw.version === 1 && raw.settings && typeof raw.settings === 'object'
        && Array.isArray(raw.plans) && Array.isArray(raw.entries);
      if (!ok) throw new Error(IMPORT_ERROR);
      const state = normalize(raw);
      this.save(state);
      return state;
    },
  };
}

const newId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

export function addPlan(state, { bedtime, onset, wake, latest }, now) {
  const plan = {
    id: newId(),
    bedtime: bedtime.toISOString(),
    onset: onset.toISOString(),
    wake: wake.toISOString(),
    latest: latest.toISOString(),
    createdAt: now.toISOString(),
    rated: false,
  };
  return {
    ...state,
    // Ein neuer Plan ersetzt noch nicht abgelaufene, unbewertete Pläne.
    plans: [...state.plans.filter((p) => p.rated || new Date(p.wake) <= now), plan].slice(-200),
    lastWakeByWeekday: { ...state.lastWakeByWeekday, [latest.getDay()]: formatHHMM(latest) },
  };
}

// Zur Rückmeldung springen nur einmal pro offenem Plan, nicht bei jeder Prüfung.
export function shouldJumpToCheckin(pending, lastJumpedId) {
  return !!pending && pending.id !== lastJumpedId;
}

export function pendingCheckin(state, now) {
  const t = now.getTime();
  const open = state.plans.filter((p) => {
    const w = new Date(p.wake).getTime();
    return !p.rated && w <= t && t < w + CHECKIN_HOURS * HOUR;
  });
  if (!open.length) return null;
  return open.reduce((a, b) => (new Date(b.wake) > new Date(a.wake) ? b : a));
}

export function recordCheckin(state, planId, { rating, latencyMin, tags = [], inBed = null, outOfBed = null, wakeCount = 0, wakeMin = 0 }, now) {
  const plan = state.plans.find((p) => p.id === planId);
  if (!plan) return state;
  const bed = inBed ? new Date(inBed) : new Date(plan.bedtime);
  const up = outOfBed ? new Date(outOfBed) : new Date(plan.wake);
  // Früher aufgestanden als der Wecker: Der Schlaf endet beim Aufstehen.
  const wake = up < new Date(plan.wake) ? up : new Date(plan.wake);
  const entry = {
    planId,
    onset: addMinutes(bed, latencyMin).toISOString(),
    wake: wake.toISOString(),
    rating,
    latencyMin,
    tags: [...tags],
    inBed: bed.toISOString(),
    outOfBed: up.toISOString(),
    wakeCount,
    wakeMin,
  };
  const entries = [...state.entries, entry];
  const settings = {
    ...state.settings,
    latencyMin: updateLatency(state.settings.latencyMin, latencyMin),
    cycleMin: estimateCycle(entries, state.settings.cycleMin),
  };
  return {
    ...state,
    settings,
    entries,
    plans: state.plans.map((p) => (p.id === planId ? { ...p, rated: true, ratedAt: now.toISOString() } : p)),
  };
}

export function addNight(state, night) {
  return { ...state, nights: [...state.nights, night].slice(-30) };
}
