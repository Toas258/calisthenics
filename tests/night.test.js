import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nightPhase, sunriseColor } from '../src/night.js';

const wake = new Date(2026, 10, 29, 6, 30);
const before = (min) => new Date(wake.getTime() - min * 60000);

test('nightPhase boundaries', () => {
  assert.deepEqual(nightPhase(before(21), wake, 20), { phase: 'dark', progress: 0 });
  assert.deepEqual(nightPhase(before(20), wake, 20), { phase: 'sunrise', progress: 0 });
  assert.deepEqual(nightPhase(before(10), wake, 20), { phase: 'sunrise', progress: 0.5 });
  assert.deepEqual(nightPhase(wake, wake, 20), { phase: 'alarm', progress: 1 });
  assert.deepEqual(nightPhase(before(-5), wake, 20), { phase: 'alarm', progress: 1 });
});

test('nightPhase with zero window', () => {
  assert.deepEqual(nightPhase(before(1), wake, 0), { phase: 'dark', progress: 0 });
});

test('sunriseColor stops', () => {
  assert.equal(sunriseColor(0), 'rgb(0,0,0)');
  assert.equal(sunriseColor(1), 'rgb(255,220,170)');
  assert.equal(sunriseColor(0.15), 'rgb(30,5,10)');
  assert.equal(sunriseColor(0.6), 'rgb(200,80,30)');
  assert.equal(sunriseColor(2), 'rgb(255,220,170)');
});

import { shouldOfferResume } from '../src/night.js';

test('shouldOfferResume only for active night up to 60 min after wake', () => {
  const w = wake.toISOString();
  assert.equal(shouldOfferResume(null, before(30)), false);
  assert.equal(shouldOfferResume({ active: false, wake: w }, before(30)), false);
  assert.equal(shouldOfferResume({ active: true, wake: w }, before(30)), true);
  assert.equal(shouldOfferResume({ active: true, wake: w }, before(-59)), true);
  assert.equal(shouldOfferResume({ active: true, wake: w }, before(-61)), false);
  assert.equal(shouldOfferResume({ active: true, wake: 'kaputt' }, before(30)), false);
});
