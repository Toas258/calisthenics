import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHHMM, formatHHMM, suggestWakeTimes, suggestBedtimes } from '../src/sleep.js';

const d = (day, h, m, month = 10, year = 2026) => new Date(year, month, day, h, m);
const hm = (date) => formatHHMM(date);

test('parseHHMM rolls to next day', () => {
  assert.deepEqual(parseHHMM('06:30', d(28, 23, 30)), d(29, 6, 30));
  assert.deepEqual(parseHHMM('23:45', d(28, 23, 30)), d(28, 23, 45));
});

test('formatHHMM pads', () => {
  assert.equal(formatHHMM(d(28, 6, 5)), '06:05');
});

test('best is latest cycle end not after latest', () => {
  const { best } = suggestWakeTimes({ bedtime: d(28, 23, 30), latest: d(29, 7, 0) });
  assert.deepEqual(best.wake, d(29, 5, 45));
  assert.equal(best.cycles, 4);
  assert.equal(best.sleepMin, 360);
  assert.ok(!best.tooShort);
});

test('crosses midnight', () => {
  const { best, alternatives } = suggestWakeTimes({ bedtime: d(28, 23, 30), latest: d(29, 6, 30) });
  assert.deepEqual(best.wake, d(29, 5, 45));
  assert.deepEqual(alternatives[0].wake, d(29, 4, 15));
  assert.equal(alternatives[0].cycles, 3);
});

test('alternatives are the two next earlier cycle ends', () => {
  const { best, alternatives } = suggestWakeTimes({ bedtime: d(28, 22, 0), latest: d(29, 6, 0) });
  assert.equal(hm(best.wake), '05:45');
  assert.equal(best.cycles, 5);
  assert.deepEqual(alternatives.map((o) => [hm(o.wake), o.cycles]), [['04:15', 4], ['02:45', 3]]);
});

test('tooShort when less than one cycle', () => {
  const { best, alternatives } = suggestWakeTimes({ bedtime: d(29, 5, 0), latest: d(29, 6, 0) });
  assert.deepEqual(best.wake, d(29, 6, 0));
  assert.equal(best.tooShort, true);
  assert.equal(best.cycles, 0.5);
  assert.deepEqual(alternatives, []);
});

test('tooShort when latest before bedtime', () => {
  const { best } = suggestWakeTimes({ bedtime: d(29, 7, 0), latest: d(29, 6, 0) });
  assert.equal(best.tooShort, true);
  assert.equal(best.sleepMin, 0);
  assert.equal(best.cycles, 0);
});

test('custom cycle and latency', () => {
  const { best } = suggestWakeTimes({ bedtime: d(28, 23, 0), latest: d(29, 7, 0), latencyMin: 5, cycleMin: 100 });
  assert.equal(hm(best.wake), '05:45');
  assert.equal(best.cycles, 4);
  assert.equal(best.sleepMin, 400);
});

test('suggestBedtimes', () => {
  const r = suggestBedtimes({ wake: d(29, 6, 30) });
  assert.deepEqual(r.map((o) => [hm(o.bedtime), o.cycles]), [['21:15', 6], ['22:45', 5], ['00:15', 4]]);
  assert.equal(r[0].sleepMin, 540);
});

test('DST safe', () => {
  const { best } = suggestWakeTimes({ bedtime: d(24, 23, 30, 9), latest: d(25, 7, 0, 9) });
  assert.equal(best.sleepMin, best.cycles * 90);
});

test('notBefore drops wake times in the past', () => {
  // Bett 05:00 eingetragen, jetzt ist 06:50, spätestens 08:00 → 06:45 ist vorbei
  const { best, alternatives } = suggestWakeTimes({ bedtime: d(29, 5, 0), latest: d(29, 8, 0), notBefore: d(29, 6, 50) });
  assert.equal(hm(best.wake), '08:00');
  assert.equal(best.tooShort, true);
  assert.deepEqual(alternatives, []);
  const r = suggestWakeTimes({ bedtime: d(28, 22, 0), latest: d(29, 6, 0), notBefore: d(29, 3, 0) });
  assert.equal(hm(r.best.wake), '05:45');
  assert.deepEqual(r.alternatives.map((o) => hm(o.wake)), ['04:15']);
});
