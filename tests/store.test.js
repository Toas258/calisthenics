import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, defaultState, addPlan, addNight, pendingCheckin, recordCheckin, DEFAULT_SETTINGS, shouldJumpToCheckin } from '../src/store.js';

const fakeStorage = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m };
};
const d = (day, h, m) => new Date(2026, 10, day, h, m);

test('defaults', () => {
  assert.deepEqual(DEFAULT_SETTINGS, {
    goalMin: 480, windowMin: 20, snoozeMin: 9, maxSnooze: 2, shortcutName: 'Wecker stellen', latencyMin: 15, cycleMin: 90,
    useShortcut: false, wakeSound: 'schale', recordNight: false, saveClips: false,
  });
});

test('load returns defaults on empty storage', () => {
  assert.deepEqual(createStore(fakeStorage()).load(), defaultState());
});

test('load fills missing settings', () => {
  const s = fakeStorage();
  s.setItem('wecker.v1', JSON.stringify({ version: 1, settings: { goalMin: 420 } }));
  const st = createStore(s).load();
  assert.equal(st.settings.goalMin, 420);
  assert.equal(st.settings.cycleMin, 90);
  assert.deepEqual(st.plans, []);
});

test('load survives corrupt storage', () => {
  const s = fakeStorage();
  s.setItem('wecker.v1', '{kaputt');
  assert.deepEqual(createStore(s).load(), defaultState());
});

test('save/load roundtrip', () => {
  const store = createStore(fakeStorage());
  const st = addPlan(defaultState(), { bedtime: d(28, 23, 0), onset: d(28, 23, 15), wake: d(29, 6, 45), latest: d(29, 7, 0) }, d(28, 23, 0));
  store.save(st);
  assert.deepEqual(store.load(), st);
});

test('import rejects garbage', () => {
  const store = createStore(fakeStorage());
  const before = { ...defaultState(), lastTipDate: '2026-11-01' };
  store.save(before);
  for (const bad of ['{kaputt', '{"version":2}', '{"version":1,"settings":{}}', 'null']) {
    assert.throws(() => store.importJson(bad), { message: 'Datei ist keine gültige Wecker-Sicherung' });
  }
  assert.deepEqual(store.load(), before);
});

test('export/import roundtrip', () => {
  const a = createStore(fakeStorage());
  const st = addPlan(defaultState(), { bedtime: d(28, 23, 0), onset: d(28, 23, 15), wake: d(29, 6, 45), latest: d(29, 7, 0) }, d(28, 23, 0));
  const b = createStore(fakeStorage());
  assert.deepEqual(b.importJson(a.exportJson(st)), st);
  assert.deepEqual(b.load(), st);
});

test('addPlan remembers weekday and does not mutate', () => {
  const s0 = defaultState();
  const s1 = addPlan(s0, { bedtime: d(28, 23, 0), onset: d(28, 23, 15), wake: d(29, 6, 45), latest: d(29, 7, 0) }, d(28, 23, 0));
  assert.equal(s1.lastWakeByWeekday[0], '07:00'); // 29.11.2026 ist Sonntag
  assert.equal(s1.plans.length, 1);
  assert.equal(s0.plans.length, 0);
  assert.equal(s1.plans[0].rated, false);
  assert.equal(s1.plans[0].wake, d(29, 6, 45).toISOString());
});

test('pendingCheckin window', () => {
  let st = addPlan(defaultState(), { bedtime: d(28, 23, 0), onset: d(28, 23, 15), wake: d(29, 6, 0), latest: d(29, 6, 0) }, d(28, 23, 0));
  assert.equal(pendingCheckin(st, d(29, 5, 59)), null);
  assert.equal(pendingCheckin(st, d(29, 6, 0)).id, st.plans[0].id);
  assert.equal(pendingCheckin(st, d(29, 23, 59)).id, st.plans[0].id);
  assert.equal(pendingCheckin(st, d(30, 0, 1)), null);
  st = recordCheckin(st, st.plans[0].id, { rating: 4, latencyMin: 15 }, d(29, 7, 0));
  assert.equal(pendingCheckin(st, d(29, 7, 1)), null);
});

test('pendingCheckin picks newest unrated', () => {
  let st = addPlan(defaultState(), { bedtime: d(28, 22, 0), onset: d(28, 22, 15), wake: d(29, 5, 0), latest: d(29, 5, 0) }, d(28, 22, 0));
  st = addPlan(st, { bedtime: d(29, 5, 10), onset: d(29, 5, 25), wake: d(29, 6, 0), latest: d(29, 6, 0) }, d(29, 5, 10));
  assert.equal(pendingCheckin(st, d(29, 7, 0)).id, st.plans[1].id);
});

test('recordCheckin learns latency and stores entry', () => {
  let st = addPlan(defaultState(), { bedtime: d(28, 23, 0), onset: d(28, 23, 15), wake: d(29, 6, 0), latest: d(29, 6, 0) }, d(28, 23, 0));
  const id = st.plans[0].id;
  st = recordCheckin(st, id, { rating: 4, latencyMin: 35 }, d(29, 7, 0));
  assert.equal(st.settings.latencyMin, 21);
  assert.equal(st.plans[0].rated, true);
  assert.deepEqual(st.entries, [{ planId: id, onset: d(28, 23, 35).toISOString(), wake: d(29, 6, 0).toISOString(), rating: 4, latencyMin: 35, tags: [],
    inBed: d(28, 23, 0).toISOString(), outOfBed: d(29, 6, 0).toISOString(), wakeCount: 0, wakeMin: 0 }]);
});

test('addPlan replaces unrated future plans', () => {
  let st = addPlan(defaultState(), { bedtime: d(28, 22, 0), onset: d(28, 22, 15), wake: d(29, 6, 15), latest: d(29, 7, 0) }, d(28, 22, 0));
  st = addPlan(st, { bedtime: d(28, 23, 0), onset: d(28, 23, 15), wake: d(29, 6, 45), latest: d(29, 7, 0) }, d(28, 23, 0));
  assert.equal(st.plans.length, 1);
  assert.equal(st.plans[0].wake, d(29, 6, 45).toISOString());
});

test('v1 data gets new fields', () => {
  const s = fakeStorage();
  s.setItem('wecker.v1', JSON.stringify({ version: 1, settings: { goalMin: 450 }, plans: [], entries: [{ planId: 'a', onset: 'x', wake: 'y', rating: 3, latencyMin: 15 }] }));
  const st = createStore(s).load();
  assert.deepEqual(st.weekPlan, {});
  assert.equal(st.debtResetAt, null);
  assert.equal(st.entries.length, 1);
});

test('recordCheckin stores tags', () => {
  let st = addPlan(defaultState(), { bedtime: d(28, 23, 0), onset: d(28, 23, 15), wake: d(29, 6, 0), latest: d(29, 6, 0) }, d(28, 23, 0));
  st = recordCheckin(st, st.plans[0].id, { rating: 3, latencyMin: 15, tags: ['sport'] }, d(29, 7, 0));
  assert.deepEqual(st.entries[0].tags, ['sport']);
  st = recordCheckin(addPlan(defaultState(), { bedtime: d(28, 23, 0), onset: d(28, 23, 15), wake: d(29, 6, 0), latest: d(29, 6, 0) }, d(28, 23, 0)), null, { rating: 3, latencyMin: 15 }, d(29, 7, 0));
  assert.equal(st.entries.length, 0);
});

test('import drops malformed weekPlan values and invalid debtResetAt', () => {
  const store = createStore(fakeStorage());
  const bad = { ...defaultState(), weekPlan: { 1: 700, 2: '06:15', 3: 'x' }, debtResetAt: 'kaputt' };
  store.importJson(JSON.stringify(bad));
  const s = store.load();
  assert.deepEqual(s.weekPlan, { 2: '06:15' });
  assert.equal(s.debtResetAt, null);
});

test('shouldJumpToCheckin jumps only once per pending plan', () => {
  const p = { id: 'a' };
  assert.equal(shouldJumpToCheckin(p, null), true);
  assert.equal(shouldJumpToCheckin(p, 'a'), false);
  assert.equal(shouldJumpToCheckin({ id: 'b' }, 'a'), true);
  assert.equal(shouldJumpToCheckin(null, null), false);
});

test('recordCheckin stores diary fields', () => {
  let st = addPlan(defaultState(), { bedtime: d(28, 23, 0), onset: d(28, 23, 15), wake: d(29, 6, 0), latest: d(29, 6, 0) }, d(28, 23, 0));
  st = recordCheckin(st, st.plans[0].id, { rating: 3, latencyMin: 20, inBed: d(28, 23, 30), outOfBed: d(29, 6, 30), wakeCount: 2, wakeMin: 15 }, d(29, 7, 0));
  const e = st.entries[0];
  assert.equal(e.inBed, d(28, 23, 30).toISOString());
  assert.equal(e.onset, d(28, 23, 50).toISOString());
  assert.equal(e.outOfBed, d(29, 6, 30).toISOString());
  assert.equal(e.wakeCount, 2);
  assert.equal(e.wakeMin, 15);
});

test('new state fields default and survive bad imports', () => {
  const st0 = defaultState();
  assert.equal(st0.location, null);
  assert.equal(st0.weather, null);
  assert.deepEqual(st0.nights, []);
  const store = createStore(fakeStorage());
  const bad = { ...defaultState(), location: { lat: 'x', lon: 500 }, nights: 'kaputt', weather: 5 };
  const s = store.importJson(JSON.stringify(bad));
  assert.equal(s.location, null);
  assert.deepEqual(s.nights, []);
  assert.equal(s.weather, null);
  const ok = store.importJson(JSON.stringify({ ...defaultState(), location: { lat: 52.52, lon: 13.4 } }));
  assert.deepEqual(ok.location, { lat: 52.52, lon: 13.4 });
});

test('addNight keeps the last 30', () => {
  let st = defaultState();
  for (let i = 0; i < 35; i++) st = addNight(st, { id: String(i), start: 'a', end: 'b', minutes: [], events: [] });
  assert.equal(st.nights.length, 30);
  assert.equal(st.nights[0].id, '5');
});

test('getting up before the alarm ends the sleep there', () => {
  let st = addPlan(defaultState(), { bedtime: d(28, 23, 0), onset: d(28, 23, 15), wake: d(29, 6, 30), latest: d(29, 6, 30) }, d(28, 23, 0));
  st = recordCheckin(st, st.plans[0].id, { rating: 3, latencyMin: 15, outOfBed: d(29, 5, 30) }, d(29, 7, 0));
  assert.equal(st.entries[0].wake, d(29, 5, 30).toISOString());
});

test('import drops broken items inside nights', () => {
  const store = createStore(fakeStorage());
  const night = { id: 'x', start: 'a', end: 'b', minutes: [null, { t: 1, db: 30 }, { t: 'x', db: 2 }], events: [null, { t: 5, type: 'laut', durS: 3 }, { t: 6 }] };
  const s = store.importJson(JSON.stringify({ ...defaultState(), nights: [night] }));
  assert.deepEqual(s.nights[0].minutes, [{ t: 1, db: 30 }]);
  assert.deepEqual(s.nights[0].events, [{ t: 5, type: 'laut', durS: 3 }]);
});
