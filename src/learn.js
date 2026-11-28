// Lernt Einschlafdauer und Zykluslänge aus den Morgen-Rückmeldungen. Reine Funktionen.
export const LATENCY_PRESETS = { schnell: 5, normal: 15, lang: 35 };

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
export const CYCLE_MIN = 80;
export const CYCLE_MAX = 110;

/** Gleitender Mittelwert der Einschlafdauer, begrenzt auf 0..90 Minuten. */
export function updateLatency(currentMin, observedMin, alpha = 0.3) {
  const obs = clamp(observedMin, 0, 90);
  return Math.round(clamp(currentMin + alpha * (obs - currentMin), 0, 90));
}

/**
 * Sucht die Zykluslänge (80..110), bei der gut bewertete Morgen nahe an einem
 * Zyklusende liegen und schlecht bewertete weit davon entfernt.
 * Bewegt den aktuellen Wert nur um 30 % in diese Richtung.
 */
export function estimateCycle(entries, currentCycle) {
  const usable = entries.filter((e) => e.rating !== 3);
  if (usable.length < 5) return currentCycle;
  const durations = usable.map((e) => ({
    dur: (new Date(e.wake) - new Date(e.onset)) / 60000,
    w: e.rating - 3,
  }));
  let bestC = null;
  let bestScore = -Infinity;
  for (let c = CYCLE_MIN; c <= CYCLE_MAX; c++) {
    let score = 0;
    for (const { dur, w } of durations) {
      const p = (((dur % c) + c) % c) / c;
      score += w * (0.25 - Math.min(p, 1 - p));
    }
    const better = score > bestScore + 1e-9;
    const tie = Math.abs(score - bestScore) <= 1e-9 && Math.abs(c - currentCycle) < Math.abs(bestC - currentCycle);
    if (better || tie) {
      bestScore = score;
      bestC = c;
    }
  }
  const next = currentCycle + 0.3 * (bestC - currentCycle);
  return Math.round(clamp(next, CYCLE_MIN, CYCLE_MAX) * 10) / 10;
}
