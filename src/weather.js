// Wetter von Open-Meteo (kostenlos, ohne Konto). Hier nur URL und Auswertung, kein fetch.
const CODES = [
  [[0], 'Klar', '☀️'],
  [[1], 'Überwiegend klar', '🌤️'],
  [[2], 'Teilweise bewölkt', '⛅'],
  [[3], 'Bedeckt', '☁️'],
  [[45, 48], 'Nebel', '🌫️'],
  [[51, 53, 55, 56, 57], 'Nieselregen', '🌦️'],
  [[61, 66, 80], 'Leichter Regen', '🌧️'],
  [[63, 65, 67, 81, 82], 'Regen', '🌧️'],
  [[71, 73, 75, 77, 85, 86], 'Schnee', '🌨️'],
  [[95, 96, 99], 'Gewitter', '⛈️'],
];

export function weatherLabel(code) {
  const hit = CODES.find(([cs]) => cs.includes(code));
  return hit ? { label: hit[1], icon: hit[2] } : { label: 'Unbekannt', icon: '🌡️' };
}

const r2 = (x) => Math.round(x * 100) / 100;

export function weatherUrl(lat, lon) {
  const u = new URL('https://api.open-meteo.com/v1/forecast');
  u.searchParams.set('latitude', String(r2(lat)));
  u.searchParams.set('longitude', String(r2(lon)));
  u.searchParams.set('current', 'temperature_2m,weather_code');
  u.searchParams.set('daily', 'temperature_2m_max,temperature_2m_min,precipitation_probability_max');
  u.searchParams.set('timezone', 'auto');
  u.searchParams.set('forecast_days', '1');
  return u.toString();
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);

export function parseWeather(json, now) {
  const cur = json?.current;
  if (typeof cur?.temperature_2m !== 'number' || typeof cur?.weather_code !== 'number') return null;
  const d = json.daily || {};
  return {
    tempC: Math.round(cur.temperature_2m),
    code: cur.weather_code,
    ...weatherLabel(cur.weather_code),
    max: num(d.temperature_2m_max?.[0]),
    min: num(d.temperature_2m_min?.[0]),
    rainPct: num(d.precipitation_probability_max?.[0]),
    fetchedAt: now.toISOString(),
  };
}
