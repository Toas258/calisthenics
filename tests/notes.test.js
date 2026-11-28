import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TAGS, tagImpact } from '../src/notes.js';

const e = (rating, tags) => ({ onset: '2026-11-01T22:00:00Z', wake: '2026-11-02T06:00:00Z', rating, tags });

test('tags list', () => {
  assert.deepEqual(TAGS.map((t) => t.id), ['kaffee', 'alkohol', 'sport', 'stress', 'bildschirm', 'essen', 'nickerchen', 'ort', 'krank']);
  assert.ok(TAGS.every((t) => t.label && t.hint));
});

test('tagImpact needs 3 nights and a comparison', () => {
  assert.deepEqual(tagImpact([e(2, ['kaffee']), e(2, ['kaffee']), e(4, [])]), []);
  assert.deepEqual(tagImpact([e(2, ['kaffee']), e(2, ['kaffee']), e(2, ['kaffee'])]), []);
  assert.deepEqual(tagImpact([]), []);
});

test('tagImpact deltas sorted by magnitude', () => {
  const es = [e(2, ['kaffee']), e(2, ['kaffee']), e(3, ['kaffee', 'sport']), e(5, ['sport']), e(4, ['sport']), e(4, []), e(4, [])];
  const r = tagImpact(es);
  assert.deepEqual(r.map((x) => x.id), ['kaffee', 'sport']);
  assert.equal(r[0].n, 3);
  assert.equal(r[0].delta, -1.9); // 2.33 vs 4.25
  assert.equal(r[0].label, 'Kaffee nach 14 Uhr');
  assert.equal(r[1].delta, 1); // 4 vs 3
});

test('tagImpact ignores old entries without tag field', () => {
  const es = [e(2, ['kaffee']), e(2, ['kaffee']), e(2, ['kaffee']), e(5), e(5), e(4, [])];
  assert.equal(tagImpact(es)[0].delta, 2 - 4);
});

test('tagImpact reports efficiency delta when available', () => {
  const x = (rating, tags, eff) => ({ ...e(rating, tags), inBed: '2026-11-01T22:00:00Z', outOfBed: eff === 100 ? '2026-11-02T06:00:00Z' : '2026-11-02T07:20:00Z' });
  const r = tagImpact([x(2, ['kaffee'], 90), x(2, ['kaffee'], 90), x(2, ['kaffee'], 90), x(4, [], 100)]);
  assert.equal(r[0].deltaEff, 86 - 100);
  assert.equal(tagImpact([e(2, ['kaffee']), e(2, ['kaffee']), e(2, ['kaffee']), e(4, [])])[0].deltaEff, null);
});
