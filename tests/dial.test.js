import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dialSvg } from '../src/dial.js';

const d = (day, h, m = 0) => new Date(2026, 10, day, h, m);
const count = (s, re) => (s.match(re) || []).length;

test('dial has arc, knobs and cycle ticks', () => {
  const s = dialSvg({ bedtime: d(28, 23), wake: d(29, 6, 45), cycles: 5, cycleMin: 90, latencyMin: 15 });
  assert.ok(s.startsWith('<svg'));
  assert.equal(count(s, /class="tick"/g), 4);
  assert.equal(count(s, /class="arc"/g), 1);
  assert.equal(count(s, /class="knob bed"/g), 1);
  assert.equal(count(s, /class="knob wake"/g), 1);
  assert.ok(!s.includes('NaN'));
});

test('dial with fractional cycles has no ticks beyond wake', () => {
  const s = dialSvg({ bedtime: d(29, 5), wake: d(29, 6), cycles: 0.5, cycleMin: 90, latencyMin: 15 });
  assert.equal(count(s, /class="tick"/g), 0);
  assert.ok(!s.includes('NaN'));
});
