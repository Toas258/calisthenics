// Zählt Liegestütze aus der Gesichtsgröße im Kamerabild (Handy liegt unter dem Gesicht).
// Runter = Gesicht wird größer, hoch = kleiner. Ganz unten ist das Gesicht oft zu nah,
// dann kommt null – das zählt als „unten“, wenn es vorher schon deutlich größer wurde.
const DOWN_REL = 1.25;   // mindestens 25 % größer als oben, sonst ist es keine Bewegung
const DOWN_AT = 0.6;     // Anteil der Spanne oben→unten, ab dem „unten“ gilt
const UP_AT = 0.35;      // zurück unter diesen Anteil = wieder oben
const MIN_REP_MS = 600;  // schneller ist kein echter Liegestütz
const MIN_DOWN_MS = 200; // so lange muss man unten sein (kein Wackler)

export function createRepCounter({ onRep = () => {} } = {}) {
  let lo, hi, phase, lastRep, lastSize, count, downSince;
  const reset = () => { lo = null; hi = null; phase = 'wait'; lastRep = -Infinity; lastSize = null; count = 0; downSince = 0; };
  reset();

  function update(size, t) {
    if (size === null || size === undefined || !Number.isFinite(size)) {
      // Gesicht weg: zählt nur als unten, wenn wir schon auf dem Weg nach unten waren.
      if (phase === 'up' && lastSize !== null && lo !== null && lastSize > lo * 1.15) { phase = 'down'; downSince = t; }
      return;
    }
    lastSize = size;
    if (lo === null) { lo = size; hi = size; phase = 'up'; return; }
    // „oben“ folgt dem Minimum, gleitet aber langsam mit, falls sich das Handy verschiebt.
    lo = size < lo ? size : lo + (size - lo) * 0.004;
    hi = size > hi ? size : hi - (hi - size) * 0.006;
    const top = Math.max(hi, lo * DOWN_REL);
    const span = top - lo;
    if (phase === 'up') {
      if (size >= lo * DOWN_REL && size >= lo + span * DOWN_AT) { phase = 'down'; downSince = t; }
    } else if (phase === 'down') {
      if (size <= lo + span * UP_AT) {
        phase = 'up';
        if (t - lastRep >= MIN_REP_MS && t - downSince >= MIN_DOWN_MS) {
          lastRep = t;
          count++;
          onRep(count);
        }
      }
    }
  }

  return { update, reset, state: () => ({ phase, lo, hi, count }) };
}
