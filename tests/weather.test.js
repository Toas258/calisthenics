import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weatherUrl, parseWeather, weatherLabel } from '../src/weather.js';

test('weatherUrl rounds coordinates', () => {
  const u = new URL(weatherUrl(52.520008, 13.404954));
  assert.equal(u.origin, 'https://api.open-meteo.com');
  assert.equal(u.searchParams.get('latitude'), '52.52');
  assert.equal(u.searchParams.get('longitude'), '13.4');
  assert.match(u.searchParams.get('current'), /temperature_2m/);
  assert.equal(u.searchParams.get('timezone'), 'auto');
});

test('parseWeather', () => {
  const now = new Date('2026-11-28T10:00:00Z');
  const w = parseWeather({
    current: { temperature_2m: 4.36, weather_code: 61 },
    daily: { temperature_2m_max: [6.1], temperature_2m_min: [1.2], precipitation_probability_max: [80] },
  }, now);
  assert.deepEqual(w, { tempC: 4, code: 61, label: 'Leichter Regen', icon: '🌧️', max: 6, min: 1, rainPct: 80, fetchedAt: now.toISOString() });
});

test('parseWeather tolerates broken answers', () => {
  assert.equal(parseWeather(null, new Date()), null);
  assert.equal(parseWeather({ current: {} }, new Date()), null);
  const w = parseWeather({ current: { temperature_2m: 3, weather_code: 0 } }, new Date());
  assert.equal(w.max, null);
  assert.equal(w.rainPct, null);
});

test('weatherLabel', () => {
  assert.equal(weatherLabel(0).label, 'Klar');
  assert.equal(weatherLabel(95).label, 'Gewitter');
  assert.equal(weatherLabel(1234).label, 'Unbekannt');
});
