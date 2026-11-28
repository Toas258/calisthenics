import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LATENCY_PRESETS, updateLatency, estimateCycle } from '../src/learn.js';

const night = (i, durMin, rating) => {
  const onset = new Date(2026, 10, 1 + i, 23, 0);
  return { onset: onset.toISOString(), wake: new Date(onset.getTime() + durMin * 60000).toISOString(), rating };
};

test('presets', () => {
  assert.deepEqual(LATENCY_PRESETS, { schnell: 5, normal: 15, lang: 35 });
});

test('updateLatency moves toward observation', () => {
  assert.equal(updateLatency(15, 35), 21);
  assert.equal(updateLatency(15, 200), 38);
  assert.equal(updateLatency(15, -10), 11);
});

test('estimateCycle needs 5 informative entries', () => {
  const four = [night(0, 400, 5), night(1, 450, 1), night(2, 500, 5), night(3, 350, 1)];
  assert.equal(estimateCycle(four, 90), 90);
  const withNeutral = [...four, night(4, 420, 3), night(5, 430, 3)];
  assert.equal(estimateCycle(withNeutral, 90), 90);
});

test('estimateCycle drifts toward true cycle', () => {
  const entries = [];
  for (let i = 0; i < 10; i++) {
    const k = 4 + (i % 2);
    entries.push(i % 2 === 0 ? night(i, k * 100, 5) : night(i, k * 100 + 50, 1));
  }
  const r = estimateCycle(entries, 90);
  assert.ok(r > 92 && r <= 100, `got ${r}`);
});

test('estimateCycle clamps', () => {
  const entries = Array.from({ length: 6 }, (_, i) => night(i, 400 + i * 7, i % 2 ? 1 : 5));
  for (const c of [70, 90, 130]) {
    const r = estimateCycle(entries, c);
    assert.ok(r >= 80 && r <= 110, `got ${r}`);
  }
});
