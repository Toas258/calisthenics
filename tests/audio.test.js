import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ensureRunning } from '../src/audio.js';

test('ensureRunning resumes suspended and interrupted contexts', () => {
  for (const [state, expected] of [['suspended', 1], ['interrupted', 1], ['running', 0]]) {
    let calls = 0;
    ensureRunning({ state, resume: () => { calls++; return Promise.resolve(); } });
    assert.equal(calls, expected, state);
  }
});

import { createAlarmSound } from '../src/audio.js';

function fakeCtx() {
  const log = [];
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime(v, t) { log.push(['ramp', v, t]); }, cancelScheduledValues() {} });
  const node = (kind) => ({ kind, connect(n) { return n; }, disconnect() {} });
  return {
    log, state: 'running', currentTime: 0, destination: node('dest'),
    resume: () => Promise.resolve(),
    createGain: () => ({ ...node('gain'), gain: param() }),
    createBufferSource: () => { const s = { ...node('src'), buffer: null, loop: false, start() { log.push(['start', s.loop, s.buffer]); }, stop() { log.push(['stop']); } }; return s; },
    createOscillator: () => ({ ...node('osc'), frequency: { value: 0 }, start() { log.push(['osc']); }, stop() {} }),
  };
}

test('createAlarmSound loops a given buffer with a volume ramp', () => {
  const ctx = fakeCtx();
  const buf = { duration: 16 };
  const a = createAlarmSound(ctx, buf);
  a.start(120);
  assert.ok(ctx.log.some(([k, loop, b]) => k === 'start' && loop === true && b === buf));
  assert.ok(ctx.log.some(([k, , t]) => k === 'ramp' && t === 120));
  assert.ok(!ctx.log.some(([k]) => k === 'osc'));
  assert.equal(a.running, true);
  a.stop();
  assert.equal(a.running, false);
  assert.ok(ctx.log.some(([k]) => k === 'stop'));
});
