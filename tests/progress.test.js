import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, streak, weekCount, totals, weeklyVolume, evaluate, pathHistory, heatmap } from '../src/progress.js';

const at = (y, m, d, h = 18) => new Date(y, m - 1, d, h);
const sess = (date, items = [{ pathId: 'push', levelIdx: 3, sets: [10, 8] }], minutes = 10) => ({ id: String(+date), date: date.toISOString(), minutes, items });

test('dayKey is local', () => {
  assert.equal(dayKey(at(2026, 11, 3, 0)), '2026-11-03');
});

test('streak counts days in a row ending today or yesterday', () => {
  const now = at(2026, 11, 28, 9);
  assert.equal(streak([], now), 0);
  assert.equal(streak([sess(at(2026, 11, 27)), sess(at(2026, 11, 26)), sess(at(2026, 11, 26, 7))], now), 2);
  assert.equal(streak([sess(at(2026, 11, 28)), sess(at(2026, 11, 27))], now), 2);
  assert.equal(streak([sess(at(2026, 11, 25))], now), 0);
});

test('weekCount counts sessions since Monday', () => {
  const now = at(2026, 11, 28); // Samstag
  const s = [sess(at(2026, 11, 22)), sess(at(2026, 11, 23)), sess(at(2026, 11, 27))];
  assert.equal(weekCount(s, now), 2);
});

test('totals sum reps, hold seconds and minutes', () => {
  const s = [
    sess(at(2026, 11, 1), [{ pathId: 'push', levelIdx: 0, sets: [10, 10] }, { pathId: 'core', levelIdx: 0, sets: [30, 20], hold: true }], 12),
    sess(at(2026, 11, 2), [{ pathId: 'legs', levelIdx: 0, sets: [15] }], 5),
  ];
  assert.deepEqual(totals(s), { sessions: 2, reps: 35, holdSec: 50, minutes: 17 });
});

test('weeklyVolume returns the last weeks oldest first', () => {
  const now = at(2026, 11, 28);
  const v = weeklyVolume([sess(at(2026, 11, 27)), sess(at(2026, 11, 16))], now, 4);
  assert.equal(v.length, 4);
  assert.deepEqual(v.map((w) => w.sessions), [0, 0, 1, 1]);
  assert.equal(v[3].reps, 18);
});

test('evaluate: up when every set hits the goal, down when far below', () => {
  const lvl = { type: 'reps', sets: 3, min: 6, goal: 12 };
  assert.equal(evaluate(lvl, [12, 12, 13]), 'up');
  assert.equal(evaluate(lvl, [12, 12]), 'up'); // 2 Sätze reichen (kurze Trainings)
  assert.equal(evaluate(lvl, [15]), 'stay'); // ein Satz reicht nicht
  assert.equal(evaluate(lvl, [10, 8, 7]), 'stay');
  assert.equal(evaluate(lvl, [2, 2, 1]), 'down');
  assert.equal(evaluate(lvl, []), 'stay');
});

test('pathHistory gives best set per session for one path', () => {
  const s = [sess(at(2026, 11, 1), [{ pathId: 'push', levelIdx: 2, sets: [8, 11, 9] }]), sess(at(2026, 11, 3), [{ pathId: 'legs', levelIdx: 0, sets: [5] }])];
  assert.deepEqual(pathHistory(s, 'push').map((h) => [h.levelIdx, h.best]), [[2, 11]]);
});

test('heatmap has one cell per day with counts', () => {
  const now = at(2026, 11, 28);
  const h = heatmap([sess(at(2026, 11, 28)), sess(at(2026, 11, 28, 8)), sess(at(2026, 11, 20))], now, 2);
  assert.equal(h.length, 14);
  assert.equal(h[h.length - 1].count, 2);
  assert.equal(h.find((c) => c.key === '2026-11-20').count, 1);
});
