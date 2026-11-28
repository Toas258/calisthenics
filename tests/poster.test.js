import { test } from 'node:test';
import assert from 'node:assert/strict';
import { QUOTES, TIPS, quoteOfDay, posterSvg } from '../src/poster.js';

test('quote of the day is stable per day and varies', () => {
  assert.ok(QUOTES.length >= 30 && TIPS.length >= 12);
  const d = (n) => new Date(2026, 10, n, 9);
  assert.equal(quoteOfDay(d(5)), quoteOfDay(new Date(2026, 10, 5, 22)));
  assert.ok(new Set(Array.from({ length: 10 }, (_, i) => quoteOfDay(d(i + 1)))).size >= 7);
});

test('poster is an svg with the escaped quote and a figure', () => {
  const svg = posterSvg({ seed: 3, quote: 'Mehr <als> "gestern"', pathId: 'push', idx: 3 });
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('&lt;als&gt;'));
  assert.ok(!svg.includes('<als>'));
  assert.ok(svg.includes('class="man"'));
});
