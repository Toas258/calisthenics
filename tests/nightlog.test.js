import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectEvents, minuteLevels, smartWakeDue } from '../src/nightlog.js';

const T0 = Date.UTC(2026, 10, 28, 23, 0);
const series = (dbs) => dbs.map((db, i) => ({ t: T0 + i * 1000, db }));
const flat = (n, db) => Array(n).fill(db);

test('silence gives no events', () => {
  assert.deepEqual(detectEvents(series(flat(600, 30))), []);
});

test('constant fan noise gives no events', () => {
  const dbs = flat(600, 55).map((v, i) => v + (i % 3) - 1); // leichtes Schwanken
  assert.deepEqual(detectEvents(series(dbs)), []);
});

test('regular snoring is one snore event', () => {
  const dbs = flat(300, 30);
  for (let k = 0; k < 10; k++) { dbs[50 + k * 4] = 50; dbs[51 + k * 4] = 50; }
  const ev = detectEvents(series(dbs));
  assert.equal(ev.length, 1);
  assert.equal(ev[0].type, 'schnarchen');
  assert.equal(ev[0].t, T0 + 50_000);
});

test('long loud burst and single short burst', () => {
  const dbs = flat(300, 30);
  for (let i = 100; i < 110; i++) dbs[i] = 60;
  dbs[200] = 50;
  const ev = detectEvents(series(dbs));
  assert.deepEqual(ev.map((e) => e.type), ['laut', 'unruhe']);
  assert.equal(ev[0].durS, 10);
});

test('minuteLevels averages per minute', () => {
  const m = minuteLevels(series([...flat(60, 30), ...flat(60, 40), 50]));
  assert.deepEqual(m.map((x) => x.db), [30, 40, 50]);
  assert.equal(m[1].t, T0 + 60_000);
});

test('smartWakeDue', () => {
  const wake = new Date(T0 + 3600_000);
  const at = (min) => new Date(wake.getTime() - min * 60_000);
  assert.equal(smartWakeDue({ events: [], wake, windowMin: 20, now: at(10) }), false);
  assert.equal(smartWakeDue({ events: [], wake, windowMin: 20, now: at(0) }), true);
  const ev = (min, type = 'unruhe') => ({ t: at(min).getTime(), type, durS: 1 });
  assert.equal(smartWakeDue({ events: [ev(11)], wake, windowMin: 20, now: at(10) }), true);
  assert.equal(smartWakeDue({ events: [ev(25)], wake, windowMin: 20, now: at(10) }), false); // vor dem Fenster
  assert.equal(smartWakeDue({ events: [ev(15)], wake, windowMin: 20, now: at(10) }), false); // zu lange her
  assert.equal(smartWakeDue({ events: [ev(11, 'schnarchen')], wake, windowMin: 20, now: at(10) }), false);
  assert.equal(smartWakeDue({ events: [ev(21)], wake, windowMin: 20, now: at(21) }), false); // vor Fensterbeginn
});

test('noise hovering at the threshold does not flood events', () => {
  // 8 h: jede 3. Sekunde knapp über der Schwelle (z. B. Regen draußen)
  const dbs = Array.from({ length: 8 * 3600 }, (_, i) => (i % 3 === 0 ? 41 : 30));
  const ev = detectEvents(series(dbs));
  assert.ok(ev.length <= 300, `${ev.length} events`);
});

test('restlessness bursts close together merge into one event', () => {
  const dbs = flat(300, 30);
  dbs[100] = 50; dbs[110] = 50; dbs[125] = 50; // innerhalb von 60 s, unregelmäßig
  const ev = detectEvents(series(dbs));
  assert.equal(ev.length, 1);
  assert.equal(ev[0].type, 'unruhe');
});
