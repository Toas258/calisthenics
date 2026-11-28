import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summary, sleepDurationMin, efficiency, regularity, weeklyReport } from '../src/stats.js';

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

const iso = (day, h, m) => new Date(2026, 10, day, h, m).toISOString();

test('duration subtracts time awake at night', () => {
  assert.equal(sleepDurationMin({ onset: iso(27, 23, 0), wake: iso(28, 7, 0), wakeMin: 30 }), 450);
  assert.equal(sleepDurationMin({ onset: iso(27, 23, 0), wake: iso(28, 7, 0) }), 480);
});

test('efficiency', () => {
  assert.equal(efficiency({ inBed: iso(27, 22, 30), onset: iso(27, 23, 0), wake: iso(28, 6, 30), outOfBed: iso(28, 7, 0), wakeMin: 0 }), 88);
  assert.equal(efficiency({ onset: iso(27, 23, 0), wake: iso(28, 7, 0) }), null);
});

test('regularity', () => {
  const night = (day, bh, wh) => ({ onset: iso(day - 1, bh, 0), wake: iso(day, wh, 0) });
  assert.equal(regularity([night(25, 23, 7), night(26, 23, 7)]), null);
  assert.equal(regularity([night(25, 23, 7), night(26, 23, 7), night(27, 23, 7)]), 100);
  // jede Nacht 60 min verschoben -> 50
  assert.equal(regularity([night(25, 22, 6), night(26, 23, 7), night(27, 22, 6)]), 50);
  // über Mitternacht: 23:30 und 00:30 sind 60 min auseinander, nicht 23 h
  const a = { onset: iso(24, 23, 30), wake: iso(25, 7, 0) };
  const b = { onset: iso(26, 0, 30), wake: iso(26, 8, 0) };
  const c = { onset: iso(26, 23, 30), wake: iso(27, 7, 0) };
  assert.equal(regularity([a, b, c]), 50);
});

test('weeklyReport compares with previous week', () => {
  const e = (day, dur, rating, wakeCount = 0) => ({ ...entry(day, 7, 0, dur, rating), wakeCount });
  const r = weeklyReport([e(26, 480, 4, 1), e(27, 420, 2, 3), e(18, 400, 3)], NOW);
  assert.deepEqual(r.cur, { n: 2, sleepMin: 450, eff: null, rating: 3, wakeCount: 2 });
  assert.equal(r.prev.n, 1);
  assert.equal(weeklyReport([], NOW).cur, null);
});
