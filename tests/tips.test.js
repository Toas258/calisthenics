import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TIPS, tipForToday } from '../src/tips.js';

test('tips have text and source', () => {
  assert.ok(TIPS.length >= 6);
  for (const t of TIPS) assert.ok(t.text && t.source);
});

test('tipForToday once per day, deterministic', () => {
  assert.equal(tipForToday('2026-11-28', '2026-11-28'), null);
  const a = tipForToday('2026-11-28', null);
  const b = tipForToday('2026-11-28', '2026-11-27');
  assert.equal(a.index, b.index);
  assert.equal(a.tip, TIPS[a.index]);
  assert.notEqual(tipForToday('2026-11-29', null).index, a.index);
});
