import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOUNDS, generateSound, encodeWav } from '../src/sounds.js';

const maxStepOf = (s) => {
  let m = 0;
  for (let i = 1; i < s.length; i++) m = Math.max(m, Math.abs(s[i] - s[i - 1]));
  return m;
};

test('sound list', () => {
  assert.deepEqual(SOUNDS.map((s) => s.id), ['regen', 'meer', 'rauschen', 'feuer', 'white']);
  assert.ok(SOUNDS.every((s) => s.label));
});

for (const { id } of SOUNDS) {
  test(`${id}: stereo, length, range, seamless loop`, () => {
    const { left, right } = generateSound(id, 4, 8000);
    for (const s of [left, right]) {
      assert.equal(s.length, 32000);
      let max = 0;
      for (const v of s) { assert.ok(Number.isFinite(v)); max = Math.max(max, Math.abs(v)); }
      assert.ok(max <= 0.71 && max > 0.05, `max ${max}`);
      const seam = Math.abs(s[s.length - 1] - s[0]);
      assert.ok(seam <= maxStepOf(s), `seam ${seam}`);
    }
    assert.notDeepEqual(left, right);
  });
}

test('campfire crackles more than brown noise', () => {
  const peaks = (s) => { let n = 0; for (let i = 1; i < s.length; i++) if (Math.abs(s[i] - s[i - 1]) > 0.15) n++; return n; };
  assert.ok(peaks(generateSound('feuer', 4, 8000).left) > 5 * (peaks(generateSound('rauschen', 4, 8000).left) + 1));
});

test('deterministic per seed', () => {
  assert.deepEqual(generateSound('regen', 1, 8000, 7), generateSound('regen', 1, 8000, 7));
});

test('unknown type throws', () => {
  assert.throws(() => generateSound('laerm', 1, 8000));
});

test('encodeWav mono header', () => {
  const w = encodeWav([new Float32Array([0, 1, -1, 0.5])], 8000);
  const txt = (o, n) => String.fromCharCode(...w.slice(o, o + n));
  assert.equal(txt(0, 4), 'RIFF');
  assert.equal(txt(8, 4), 'WAVE');
  const dv = new DataView(w.buffer);
  assert.equal(dv.getUint16(22, true), 1);
  assert.equal(dv.getUint32(24, true), 8000);
  assert.equal(dv.getUint32(40, true), 8);
  assert.equal(dv.getInt16(46, true), 32767);
  assert.equal(dv.getInt16(48, true), -32768);
});

test('encodeWav stereo interleaves', () => {
  const w = encodeWav([new Float32Array([1, 0]), new Float32Array([-1, 0])], 8000);
  const dv = new DataView(w.buffer);
  assert.equal(dv.getUint16(22, true), 2);
  assert.equal(dv.getUint32(28, true), 8000 * 4);
  assert.equal(dv.getUint16(32, true), 4);
  assert.equal(dv.getUint32(40, true), 8);
  assert.equal(dv.getInt16(44, true), 32767);
  assert.equal(dv.getInt16(46, true), -32768);
});
