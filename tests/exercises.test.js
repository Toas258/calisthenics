import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PATHS, WARMUP, availablePaths, getPath, targetText } from '../src/exercises.js';

test('every path has unique ids and sensible levels', () => {
  const ids = new Set();
  for (const p of PATHS) {
    assert.ok(!ids.has(p.id), p.id);
    ids.add(p.id);
    assert.ok(['oben', 'unten', 'rumpf'].includes(p.area), p.id);
    assert.ok(p.levels.length >= 4, p.id);
    for (const l of p.levels) {
      assert.ok(['reps', 'hold'].includes(l.type), l.name);
      assert.ok(l.min > 0 && l.goal > l.min, l.name);
      assert.ok(l.sets >= 2 && l.sets <= 4, l.name);
      assert.ok(l.how && l.cues.length >= 2, l.name);
    }
  }
  assert.ok(WARMUP.length >= 4);
});

test('pull path needs a bar, rows are the alternative', () => {
  const ids = (eq) => availablePaths(eq).map((p) => p.id);
  assert.ok(!ids({ bar: false, dips: false }).includes('pull'));
  assert.ok(ids({ bar: false, dips: false }).includes('row'));
  assert.ok(ids({ bar: true, dips: false }).includes('pull'));
  assert.ok(!ids({ bar: false, dips: false }).includes('dips'));
  assert.ok(ids({ bar: false, dips: true }).includes('dips'));
});

test('getPath and targetText', () => {
  assert.equal(getPath('push').id, 'push');
  assert.equal(getPath('nope'), null);
  assert.equal(targetText({ type: 'reps', sets: 3, min: 6, goal: 12 }), '3 × 6–12');
  assert.equal(targetText({ type: 'hold', sets: 3, min: 15, goal: 30 }), '3 × 15–30 s');
});
