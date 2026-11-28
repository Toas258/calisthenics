import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TAGS, tagImpact } from '../src/notes.js';

const e = (rating, tags) => ({ onset: '2026-11-01T22:00:00Z', wake: '2026-11-02T06:00:00Z', rating, tags });

test('tags list', () => {
  assert.deepEqual(TAGS.map((t) => t.id), ['kaffee', 'alkohol', 'sport', 'stress', 'bildschirm', 'essen', 'nickerchen']);
});

test('tagImpact needs 3 nights and a comparison', () => {
  assert.deepEqual(tagImpact([e(2, ['kaffee']), e(2, ['kaffee']), e(4, [])]), []);
  assert.deepEqual(tagImpact([e(2, ['kaffee']), e(2, ['kaffee']), e(2, ['kaffee'])]), []);
  assert.deepEqual(tagImpact([]), []);
});

test('tagImpact deltas sorted by magnitude', () => {
  const es = [e(2, ['kaffee']), e(2, ['kaffee']), e(3, ['kaffee', 'sport']), e(5, ['sport']), e(4, ['sport']), e(4, []), e(4)];
  const r = tagImpact(es);
  assert.deepEqual(r.map((x) => x.id), ['kaffee', 'sport']);
  assert.equal(r[0].n, 3);
  assert.equal(r[0].delta, -1.9); // 2.33 vs 4.25
  assert.equal(r[0].label, 'Kaffee spät');
  assert.equal(r[1].delta, 1); // 4 vs 3
});
