// Phasen des Nacht-Modus und Sonnenaufgangs-Farbe. Reine Funktionen.
export function nightPhase(now, wake, windowMin) {
  const t = now.getTime();
  const w = wake.getTime();
  if (t >= w) return { phase: 'alarm', progress: 1 };
  const start = w - windowMin * 60000;
  if (windowMin <= 0 || t < start) return { phase: 'dark', progress: 0 };
  return { phase: 'sunrise', progress: (t - start) / (w - start) };
}

const STOPS = [
  [0, [0, 0, 0]],
  [0.3, [60, 10, 20]],
  [0.6, [200, 80, 30]],
  [1, [255, 220, 170]],
];

export function sunriseColor(progress) {
  const p = Math.min(1, Math.max(0, progress));
  for (let i = 1; i < STOPS.length; i++) {
    const [p1, c1] = STOPS[i];
    if (p <= p1) {
      const [p0, c0] = STOPS[i - 1];
      const f = (p - p0) / (p1 - p0);
      const c = c0.map((v, k) => Math.round(v + (c1[k] - v) * f));
      return `rgb(${c.join(',')})`;
    }
  }
  return `rgb(${STOPS[STOPS.length - 1][1].join(',')})`;
}

/** Nach einem Neuladen: Nacht-Modus fortsetzen anbieten, bis 60 Min nach der Weckzeit. */
export function shouldOfferResume(saved, now) {
  if (!saved || !saved.active) return false;
  const w = new Date(saved.wake).getTime();
  if (!Number.isFinite(w)) return false;
  return now.getTime() <= w + 60 * 60000;
}
