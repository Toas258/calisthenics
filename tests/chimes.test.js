import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WAKE_SOUNDS, generateWakeSound } from '../src/chimes.js';

test('wake sound list', () => {
  assert.deepEqual(WAKE_SOUNDS.map((s) => s.id), ['schale', 'glocken', 'voegel', 'harfe', 'wellen']);
  assert.ok(WAKE_SOUNDS.every((s) => s.label));
});

for (const { id } of WAKE_SOUNDS) {
  test(`${id}: about 16 s, in range, audible`, () => {
    const s = generateWakeSound(id, 8000);
    assert.ok(s.length >= 15 * 8000 && s.length <= 17 * 8000, `len ${s.length}`);
    let max = 0;
    for (const v of s) { assert.ok(Number.isFinite(v)); max = Math.max(max, Math.abs(v)); }
    assert.ok(max > 0.3 && max <= 1, `max ${max}`);
  });
}

test('wake sounds differ', () => {
  const sig = WAKE_SOUNDS.map(({ id }) => Array.from(generateWakeSound(id, 8000).slice(8000, 8100)).join());
  assert.equal(new Set(sig).size, WAKE_SOUNDS.length);
});

test('unknown wake sound throws', () => {
  assert.throws(() => generateWakeSound('hupe', 8000));
});
