// Energie-Kurve des Tages (vereinfacht nach dem Zwei-Prozess-Modell, Borbély 1982). Reine Funktionen.
import { parseHHMM, addMinutes } from './sleep.js';

const HOUR = 3_600_000;
const g = (x, mu, sd) => Math.exp(-((x - mu) ** 2) / (2 * sd * sd));
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const at = (base, h) => new Date(base.getTime() + h * HOUR);

function dayLength(wake, bedtime) {
  const L = (bedtime - wake) / HOUR;
  // Unter 14 h Wachzeit (z. B. sehr spätes Aufwachen) wäre die Reihenfolge der Phasen falsch → normaler Tag.
  return L < 14 ? 16 : L;
}

export function energyPhases({ wake, bedtime }) {
  const L = dayLength(wake, bedtime);
  const span = (a, b) => ({ start: at(wake, a), end: at(wake, b) });
  return {
    inertia: span(0, 1.5),
    morningPeak: span(2, 5),
    dip: span(7, 9),
    eveningPeak: span(L - 4, L - 2),
    bedWindow: span(L - 1, L),
  };
}

/** Geschätzte Energie (0..1) h Stunden nach dem Aufwachen bei einer Wachzeit von L Stunden. */
export function energyAt(h, L, debtMin = 0) {
  const damp = 1 - Math.min(0.3, debtMin / 600);
  const e = 0.55 - Math.min(0.1, debtMin / 1200)
    + damp * 0.3 * g(h, 3.5, 1.5)
    - 0.22 * g(h, 8, 1.1)
    + damp * 0.22 * g(h, L - 3, 1.2)
    - 0.45 * g(h, 0, 0.6)
    - 0.3 * clamp((h - (L - 1)) / 2, 0, 1);
  return clamp(e, 0, 1);
}

export function energyCurve({ wake, bedtime, debtMin = 0, steps = 97 }) {
  const L = dayLength(wake, bedtime);
  const total = L + 1;
  return Array.from({ length: steps }, (_, i) => {
    const h = (total * i) / (steps - 1);
    return { t: at(wake, h), e: energyAt(h, L, debtMin) };
  });
}

/** Bettzeit für so viele Zyklen, wie dem Schlafziel am nächsten kommen. */
export function idealBedtime({ wake, goalMin, cycleMin, latencyMin }) {
  const n = Math.max(1, Math.round(goalMin / cycleMin));
  return addMinutes(wake, -(n * cycleMin + latencyMin));
}

/** Gewünschte Aufstehzeit für einen Tag: Wochenplan, sonst gemerkte Zeit, sonst 07:00. */
export function wakeTarget(state, day) {
  const wd = day.getDay();
  return state.weekPlan?.[wd] || state.lastWakeByWeekday?.[wd] || '07:00';
}

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Aufwachzeit von heute: geplanter Wecker von heute, sonst die Zielzeit für heute. */
export function todaysWake(state, now) {
  const plans = state.plans.filter((p) => sameDay(new Date(p.wake), now));
  if (plans.length) return new Date(plans[plans.length - 1].wake);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  return parseHHMM(wakeTarget(state, now), new Date(midnight.getTime() - 1));
}
