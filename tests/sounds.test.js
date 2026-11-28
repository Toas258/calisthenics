import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateSound, encodeWav } from '../src/sounds.js';

for (const type of ['regen', 'meer', 'rauschen']) {
  test(`${type}: length, range, seamless loop`, () => {
    const s = generateSound(type, 4, 8000);
    assert.equal(s.length, 32000);
    let max = 0;
    for (const v of s) { assert.ok(Number.isFinite(v)); max = Math.max(max, Math.abs(v)); }
    assert.ok(max <= 1 && max > 0.05, `max ${max}`);
    // Naht darf nicht größer springen als der größte Sprung im Signal selbst (kein Knacken).
    let maxStep = 0;
    for (let i = 1; i < s.length; i++) maxStep = Math.max(maxStep, Math.abs(s[i] - s[i - 1]));
    const seam = Math.abs(s[s.length - 1] - s[0]);
    assert.ok(seam <= maxStep, `seam ${seam} > ${maxStep}`);
  });
}

test('deterministic per seed', () => {
  assert.deepEqual(generateSound('regen', 1, 8000, 7), generateSound('regen', 1, 8000, 7));
});

test('unknown type throws', () => {
  assert.throws(() => generateSound('laerm', 1, 8000));
});

test('encodeWav header', () => {
  const w = encodeWav(new Float32Array([0, 1, -1, 0.5]), 8000);
  const txt = (o, n) => String.fromCharCode(...w.slice(o, o + n));
  assert.equal(txt(0, 4), 'RIFF');
  assert.equal(txt(8, 4), 'WAVE');
  const dv = new DataView(w.buffer);
  assert.equal(dv.getUint32(24, true), 8000);
  assert.equal(dv.getUint32(40, true), 8);
  assert.equal(w.length, 44 + 8);
  assert.equal(dv.getInt16(46, true), 32767);
  assert.equal(dv.getInt16(48, true), -32768);
});
