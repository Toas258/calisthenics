// Sonnenaufgang und -untergang, offline berechnet (Sonnenstand-Gleichung nach NOAA/Meeus, ±2 min).
const RAD = Math.PI / 180;
const toJulian = (ms) => ms / 86_400_000 + 2440587.5;
const fromJulian = (j) => new Date(Math.round((j - 2440587.5) * 86_400_000));

/** Liefert {sunrise, sunset} als Date für den Tag von `date`, oder null bei Polartag/-nacht. */
export function sunTimes(date, lat, lon) {
  const noon = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  // Mittag UTC liegt genau auf einem ganzen Julianischen Tag; runden, nicht aufrunden (sonst Folgetag).
  const n = Math.round(toJulian(noon) - 2451545.0 + 0.0008);
  const jStar = n - lon / 360;
  const M = (357.5291 + 0.98560028 * jStar) % 360;
  const C = 1.9148 * Math.sin(M * RAD) + 0.02 * Math.sin(2 * M * RAD) + 0.0003 * Math.sin(3 * M * RAD);
  const lambda = (M + C + 180 + 102.9372) % 360;
  const jTransit = 2451545.0 + jStar + 0.0053 * Math.sin(M * RAD) - 0.0069 * Math.sin(2 * lambda * RAD);
  const sinDec = Math.sin(lambda * RAD) * Math.sin(23.4397 * RAD);
  const cosDec = Math.cos(Math.asin(sinDec));
  const cosW = (Math.sin(-0.833 * RAD) - Math.sin(lat * RAD) * sinDec) / (Math.cos(lat * RAD) * cosDec);
  if (!(Math.abs(cosW) <= 1)) return { sunrise: null, sunset: null };
  const w = Math.acos(cosW) / RAD;
  return { sunrise: fromJulian(jTransit - w / 360), sunset: fromJulian(jTransit + w / 360) };
}
