// Schlafzyklus-Rechnung. Reine Funktionen, kein DOM.
const MIN = 60_000;

export function addMinutes(date, min) {
  return new Date(date.getTime() + min * MIN);
}

/** Nächster Zeitpunkt mit Uhrzeit HH:MM, der strikt nach `after` liegt. */
export function parseHHMM(hhmm, after) {
  const [h, m] = hhmm.split(':').map(Number);
  const r = new Date(after.getFullYear(), after.getMonth(), after.getDate(), h, m, 0, 0);
  if (r.getTime() <= after.getTime()) r.setDate(r.getDate() + 1);
  return r;
}

export function formatHHMM(date) {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

const round1 = (x) => Math.round(x * 10) / 10;

/**
 * Vorschläge für die Weckzeit: das späteste Zyklusende, das nicht nach `latest` liegt,
 * plus die zwei nächstfrüheren Zyklusenden. Mit `notBefore` fallen Zeiten in der Vergangenheit weg.
 */
export function suggestWakeTimes({ bedtime, latest, latencyMin = 15, cycleMin = 90, notBefore = null }) {
  const onset = addMinutes(bedtime, latencyMin);
  const options = [];
  for (let n = 1; n <= 10; n++) {
    const wake = addMinutes(onset, n * cycleMin);
    if (wake.getTime() > latest.getTime()) break;
    if (notBefore && wake.getTime() <= notBefore.getTime()) continue;
    options.push({ wake, cycles: n, sleepMin: n * cycleMin });
  }
  if (options.length === 0) {
    const sleepMin = Math.max(0, Math.round((latest.getTime() - onset.getTime()) / MIN));
    return {
      best: { wake: latest, cycles: round1(sleepMin / cycleMin), sleepMin, tooShort: true },
      alternatives: [],
    };
  }
  options.reverse();
  return { best: options[0], alternatives: options.slice(1, 3) };
}

/** Bettzeiten für 6, 5 und 4 Zyklen bis zur Weckzeit. */
export function suggestBedtimes({ wake, latencyMin = 15, cycleMin = 90 }) {
  return [6, 5, 4].map((cycles) => ({
    bedtime: addMinutes(wake, -(cycles * cycleMin + latencyMin)),
    cycles,
    sleepMin: cycles * cycleMin,
  }));
}
