import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunTimes } from '../src/sun.js';

const near = (d, h, m, tolMin = 4) => {
  const got = d.getUTCHours() * 60 + d.getUTCMinutes();
  assert.ok(Math.abs(got - (h * 60 + m)) <= tolMin, `${d.toISOString()} vs ${h}:${m}`);
};

test('Berlin summer solstice', () => {
  const s = sunTimes(new Date(Date.UTC(2026, 5, 21, 12)), 52.52, 13.405);
  near(s.sunrise, 2, 43);
  near(s.sunset, 19, 33);
});

test('Berlin winter', () => {
  const s = sunTimes(new Date(Date.UTC(2026, 11, 21, 12)), 52.52, 13.405);
  near(s.sunrise, 7, 15);
  near(s.sunset, 14, 54);
});

test('polar day and night give null', () => {
  assert.deepEqual(sunTimes(new Date(Date.UTC(2026, 5, 21, 12)), 78, 15), { sunrise: null, sunset: null });
  assert.deepEqual(sunTimes(new Date(Date.UTC(2026, 11, 21, 12)), 78, 15), { sunrise: null, sunset: null });
});

test('sun times belong to the requested day', () => {
  const s = sunTimes(new Date(Date.UTC(2026, 10, 28, 12)), 52.52, 13.405);
  assert.equal(s.sunrise.getUTCDate(), 28);
  assert.equal(s.sunset.getUTCDate(), 28);
});
