import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, defaultState, addSession, setLevel, deleteSession } from '../src/store.js';
import { getPath } from '../src/exercises.js';

const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
const now = new Date(2026, 10, 28, 18);

test('load gives defaults and survives broken data', () => {
  const s = mem();
  assert.deepEqual(createStore(s).load(), defaultState());
  s.setItem('calisthenics.v1', '{kaputt');
  assert.deepEqual(createStore(s).load(), defaultState());
});

test('save and load round trip, import validates', () => {
  const store = createStore(mem());
  const st = { ...defaultState(), levels: { push: 2 } };
  store.save(st);
  assert.deepEqual(store.load().levels, { push: 2 });
  assert.throws(() => store.importJson('nope'), /Sicherung/);
  assert.throws(() => store.importJson('{"version":1}'), /Sicherung/);
  const back = store.importJson(store.exportJson(st));
  assert.deepEqual(back.levels, { push: 2 });
});

test('import drops broken sessions and bad levels', () => {
  const store = createStore(mem());
  const raw = { version: 1, settings: { bar: 'ja' }, levels: { push: 2, legs: -1, x: 'a' }, sessions: [null, { date: 'x' }, { id: 'a', date: now.toISOString(), minutes: 5, items: [{ pathId: 'push', levelIdx: 1, sets: [5, 'x'] }] }] };
  const st = store.importJson(JSON.stringify(raw));
  assert.deepEqual(st.levels, { push: 2 });
  assert.equal(st.sessions.length, 1);
  assert.deepEqual(st.sessions[0].items[0].sets, [5]);
  assert.equal(st.settings.bar, false);
});

test('addSession levels up when goals are hit and reports it', () => {
  const lvl = getPath('push').levels[0];
  const sets = Array(lvl.sets).fill(lvl.goal);
  const { state, changes } = addSession(defaultState(), { minutes: 10, items: [{ pathId: 'push', levelIdx: 0, sets }] }, now);
  assert.equal(state.levels.push, 1);
  assert.deepEqual(changes, [{ pathId: 'push', from: 0, to: 1, dir: 'up' }]);
  assert.equal(state.sessions.length, 1);
  assert.ok(state.sessions[0].id && state.sessions[0].date);
});

test('addSession does not go past the last level and only hints going down', () => {
  const last = getPath('push').levels.length - 1;
  const lvl = getPath('push').levels[last];
  const st = { ...defaultState(), levels: { push: last, legs: 2 } };
  const { state, changes } = addSession(st, { minutes: 10, items: [
    { pathId: 'push', levelIdx: last, sets: Array(lvl.sets).fill(lvl.goal) },
    { pathId: 'legs', levelIdx: 2, sets: [1, 1, 1] },
  ] }, now);
  assert.equal(state.levels.push, last);
  assert.equal(state.levels.legs, 2);
  assert.deepEqual(changes, [{ pathId: 'legs', from: 2, to: 1, dir: 'down' }]);
});

test('empty items are not stored', () => {
  const { state } = addSession(defaultState(), { minutes: 3, items: [{ pathId: 'push', levelIdx: 0, sets: [] }] }, now);
  assert.equal(state.sessions.length, 0);
});

test('setLevel clamps, deleteSession removes', () => {
  let st = setLevel(defaultState(), 'push', 99);
  assert.equal(st.levels.push, getPath('push').levels.length - 1);
  st = setLevel(st, 'push', -3);
  assert.equal(st.levels.push, 0);
  st = addSession(st, { minutes: 5, items: [{ pathId: 'push', levelIdx: 0, sets: [3] }] }, now).state;
  st = deleteSession(st, st.sessions[0].id);
  assert.equal(st.sessions.length, 0);
});

test('training an easier level never lowers the saved level', () => {
  const lvl = getPath('push').levels[3];
  const st = { ...defaultState(), levels: { push: 5 } };
  const { state, changes } = addSession(st, { minutes: 10, items: [{ pathId: 'push', levelIdx: 3, sets: [lvl.goal, lvl.goal] }] }, now);
  assert.equal(state.levels.push, 5);
  assert.deepEqual(changes, []);
});

test('import takes the hold flag from the catalog and drops duplicate ids', () => {
  const store = createStore(mem());
  const d = now.toISOString();
  const raw = { version: 1, settings: {}, levels: {}, sessions: [
    { id: 'a', date: d, minutes: 5, items: [{ pathId: 'push', levelIdx: 0, sets: [10], hold: true }, { pathId: 'core', levelIdx: 0, sets: [30] }] },
    { id: 'a', date: d, minutes: 5, items: [{ pathId: 'push', levelIdx: 0, sets: [5] }] },
  ] };
  const st = store.importJson(JSON.stringify(raw));
  assert.equal(st.sessions.length, 1);
  assert.equal(st.sessions[0].items[0].hold, false);
  assert.equal(st.sessions[0].items[1].hold, true);
});

import { rateSession, addMaxTest, startChallenge, markChallengeDay, syncAchievements } from '../src/store.js';

test('rating, max tests and challenges are stored and survive import', () => {
  let st = addSession(defaultState(), { minutes: 5, items: [{ pathId: 'push', levelIdx: 0, sets: [5, 5] }] }, now).state;
  st = rateSession(st, st.sessions[0].id, -1);
  assert.equal(st.sessions[0].rating, -1);
  st = addMaxTest(st, { pathId: 'push', levelIdx: 2, value: 17 }, now);
  assert.deepEqual(st.maxTests.map((m) => [m.pathId, m.levelIdx, m.value]), [['push', 2, 17]]);
  st = startChallenge(st, 'push30', now);
  st = markChallengeDay(st, now);
  st = markChallengeDay(st, now); // gleicher Tag zählt nur einmal
  assert.deepEqual(st.challenge.active.done, ['2026-11-28']);
  const store = createStore(mem());
  const back = store.importJson(store.exportJson(st));
  assert.equal(back.sessions[0].rating, -1);
  assert.equal(back.maxTests.length, 1);
  assert.deepEqual(back.challenge.active.done, ['2026-11-28']);
});

test('a finished challenge moves to completed', () => {
  let st = startChallenge(defaultState(), 'plank30', now);
  st = { ...st, challenge: { ...st.challenge, active: { ...st.challenge.active, done: Array.from({ length: 29 }, (_, i) => `2026-10-${String(i + 1).padStart(2, '0')}`) } } };
  st = markChallengeDay(st, now);
  assert.equal(st.challenge.active, null);
  assert.deepEqual(st.challenge.completed.map((c) => c.id), ['plank30']);
});

test('syncAchievements returns only fresh ones and remembers them', () => {
  const st0 = addSession(defaultState(), { minutes: 5, items: [{ pathId: 'push', levelIdx: 3, sets: [5] }] }, now).state;
  const r1 = syncAchievements(st0, now);
  assert.ok(r1.fresh.includes('first') && r1.fresh.includes('realpush'));
  assert.ok(r1.state.achievements.first);
  assert.deepEqual(syncAchievements(r1.state, now).fresh, []);
});

test('import drops unknown challenge and bad max tests', () => {
  const store = createStore(mem());
  const raw = { version: 1, settings: {}, levels: {}, sessions: [], maxTests: [{ pathId: 'x', levelIdx: 0, value: 3, date: now.toISOString() }, { pathId: 'push', levelIdx: 0, value: 'a', date: now.toISOString() }], challenge: { active: { id: 'nope', start: 'x', done: [] }, completed: [] }, achievements: { first: 'kaputt', five: now.toISOString() } };
  const st = store.importJson(JSON.stringify(raw));
  assert.deepEqual(st.maxTests, []);
  assert.equal(st.challenge.active, null);
  assert.deepEqual(Object.keys(st.achievements), ['five']);
});

test('import drops zero max tests and finishes over-full challenges', () => {
  const store = createStore(mem());
  const st = store.importJson(JSON.stringify({ version: 1, levels: {}, sessions: [],
    maxTests: [{ pathId: 'push', levelIdx: 0, value: 0, date: '2026-11-01T10:00:00Z' }],
    challenge: { active: { id: 'push30', start: '2026-10-01', done: Array.from({ length: 30 }, (_, i) => `2026-10-${String(i + 1).padStart(2, '0')}`) }, completed: [] } }));
  assert.equal(st.maxTests.length, 0);
  assert.equal(st.challenge.active, null);
  assert.equal(st.challenge.completed.length, 1);
});
