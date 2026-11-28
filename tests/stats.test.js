import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summary } from '../src/stats.js';

// now = Samstag 28.11.2026 12:00
const NOW = new Date(2026, 10, 28, 12, 0);
const entry = (day, wh, wm, durMin, rating = 4) => {
  const wake = new Date(2026, 10, day, wh, wm);
  return { onset: new Date(wake.getTime() - durMin * 60000).toISOString(), wake: wake.toISOString(), rating };
};

test('empty entries', () => {
  assert.deepEqual(summary([], NOW), {
    avg7Min: null, avg30Min: null, debt7Min: 0, wakeSdMin: null, socialJetlagMin: null, series: [],
  });
});

test('averages and debt', () => {
  const s = summary([entry(25, 7, 0, 420), entry(26, 7, 0, 480), entry(27, 7, 0, 540)], NOW);
  assert.equal(s.avg7Min, 480);
  assert.equal(s.debt7Min, 0);
  const s2 = summary([entry(25, 7, 0, 420), entry(26, 7, 0, 420), entry(27, 7, 0, 420)], NOW);
  assert.equal(s2.debt7Min, 180);
});

test('old entries excluded', () => {
  const s = summary([entry(18, 7, 0, 300), entry(27, 7, 0, 480)], NOW);
  assert.equal(s.avg7Min, 480);
  assert.equal(s.avg30Min, 390);
});

test('wakeSd', () => {
  const s = summary([entry(25, 6, 0, 480), entry(26, 6, 0, 480), entry(27, 7, 0, 480)], NOW);
  assert.ok(Math.abs(s.wakeSdMin - 28.28) < 0.1, `got ${s.wakeSdMin}`);
});

test('socialJetlag', () => {
  // 16.-20.11. Mo-Fr, 21./22.11. Sa/So
  const es = [16, 17, 18, 19, 20].map((d) => entry(d, 6, 30, 450)).concat([entry(21, 9, 0, 480), entry(22, 9, 0, 480)]);
  assert.equal(summary(es, NOW).socialJetlagMin, 150);
});

test('series sorted with local dates', () => {
  const s = summary([entry(27, 7, 0, 480, 5), entry(25, 6, 0, 420, 2)], NOW);
  assert.deepEqual(s.series, [
    { date: '2026-11-25', sleepMin: 420, rating: 2 },
    { date: '2026-11-27', sleepMin: 480, rating: 5 },
  ]);
});

test('debt counts only after reset', () => {
  const es = [entry(25, 7, 0, 420), entry(26, 7, 0, 420), entry(27, 7, 0, 420)];
  assert.equal(summary(es, NOW, 480, new Date(2026, 10, 26, 12).toISOString()).debt7Min, 60);
});
