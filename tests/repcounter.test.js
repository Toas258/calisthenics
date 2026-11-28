import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRepCounter } from '../src/repcounter.js';

// Gesichtsgröße (Anteil der Bildhöhe) über die Zeit, 15 Bilder pro Sekunde.
function run(sizes, fps = 15) {
  let reps = 0;
  const c = createRepCounter({ onRep: () => { reps++; } });
  sizes.forEach((s, i) => c.update(s, (i * 1000) / fps));
  return { reps, c };
}
function pushups(n, { lo = 0.3, hi = 0.6, sec = 1.6, noise = 0.01, pause = 1.5, drop = false } = {}) {
  const fps = 15;
  const out = Array(Math.round(pause * fps)).fill(lo);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  for (let r = 0; r < n; r++) {
    const frames = Math.round(sec * fps);
    for (let f = 0; f < frames; f++) {
      const ph = (1 - Math.cos((2 * Math.PI * f) / frames)) / 2; // 0 → 1 → 0
      const s = lo + (hi - lo) * ph + noise * rnd();
      out.push(drop && ph > 0.85 ? null : s); // ganz unten zu nah für die Kamera
    }
  }
  return out.concat(Array(Math.round(pause * fps)).fill(lo));
}

test('counts regular push-ups', () => {
  assert.equal(run(pushups(10)).reps, 10);
});

test('counts when the face is lost at the bottom (too close)', () => {
  assert.equal(run(pushups(8, { drop: true })).reps, 8);
});

test('works with a small range and other distances', () => {
  assert.equal(run(pushups(6, { lo: 0.18, hi: 0.3 })).reps, 6);
  assert.equal(run(pushups(6, { lo: 0.45, hi: 0.85, sec: 1.1 })).reps, 6);
});

test('no reps from holding still, jitter or no face at all', () => {
  assert.equal(run(Array(300).fill(0.4)).reps, 0);
  const jitter = Array.from({ length: 300 }, (_, i) => 0.4 + (i % 2 ? 0.03 : -0.03));
  assert.equal(run(jitter).reps, 0);
  assert.equal(run(Array(100).fill(null)).reps, 0);
});

test('a too fast bounce is not two reps', () => {
  const s = pushups(1, { sec: 1.4 });
  // kurzer Wackler direkt nach dem Hochkommen
  const extra = [0.42, 0.5, 0.42, 0.3, 0.3];
  assert.equal(run([...s.slice(0, -10), ...extra, ...s.slice(-10)]).reps, 1);
});

test('reset starts over', () => {
  const { c } = run(pushups(2));
  c.reset();
  assert.equal(c.state().phase, 'wait');
});
