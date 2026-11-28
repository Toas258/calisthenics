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
