// Kennzahlen für den Überblick. Reine Funktionen.
const DAY = 86_400_000;

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const minutesOfDay = (d) => d.getHours() * 60 + d.getMinutes();

export function localDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function sleepDurationMin(entry) {
  return Math.round((new Date(entry.wake) - new Date(entry.onset)) / 60000) - (Number(entry.wakeMin) || 0);
}

/** Schlafzeit / Zeit im Bett in Prozent, oder null für Einträge ohne Tagebuch-Zeiten. */
export function efficiency(entry) {
  if (!entry.inBed || !entry.outOfBed) return null;
  const inBedMin = (new Date(entry.outOfBed) - new Date(entry.inBed)) / 60000;
  if (!(inBedMin > 0)) return null;
  return Math.max(0, Math.min(100, Math.round((sleepDurationMin(entry) / inBedMin) * 100)));
}

const circDiff = (a, b) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };

/** 0–100: wie gleich Einschlaf- und Aufwachzeiten von Nacht zu Nacht sind. */
export function regularity(entries) {
  const rows = [...entries].sort((a, b) => new Date(a.wake) - new Date(b.wake));
  if (rows.length < 3) return null;
  const shifts = [];
  for (let i = 1; i < rows.length; i++) {
    const on = circDiff(minutesOfDay(new Date(rows[i].onset)), minutesOfDay(new Date(rows[i - 1].onset)));
    const wk = circDiff(minutesOfDay(new Date(rows[i].wake)), minutesOfDay(new Date(rows[i - 1].wake)));
    shifts.push((on + wk) / 2);
  }
  return Math.round(100 * Math.max(0, 1 - mean(shifts) / 120));
}

function weekStats(rows) {
  if (!rows.length) return null;
  const effs = rows.map(efficiency).filter((v) => v !== null);
  const r1 = (x) => Math.round(x * 10) / 10;
  return {
    n: rows.length,
    sleepMin: Math.round(mean(rows.map(sleepDurationMin))),
    eff: effs.length ? Math.round(mean(effs)) : null,
    rating: r1(mean(rows.map((e) => e.rating))),
    wakeCount: r1(mean(rows.map((e) => Number(e.wakeCount) || 0))),
  };
}

/** Diese Woche (letzte 7 Tage) gegenüber der Woche davor. */
export function weeklyReport(entries, now) {
  const age = (e) => now - new Date(e.wake);
  return {
    cur: weekStats(entries.filter((e) => age(e) >= 0 && age(e) < 7 * DAY)),
    prev: weekStats(entries.filter((e) => age(e) >= 7 * DAY && age(e) < 14 * DAY)),
  };
}

export function summary(entries, now, goalMin = 480, debtSince = null) {
  const rows = entries
    .map((e) => ({ wake: new Date(e.wake), dur: sleepDurationMin(e), rating: e.rating }))
    .filter((r) => r.wake.getTime() <= now.getTime())
    .sort((a, b) => a.wake - b.wake);
  const last = (days) => rows.filter((r) => now - r.wake < days * DAY);
  const r7 = last(7);
  const r30 = last(30);

  const avg = (rs) => (rs.length ? Math.round(mean(rs.map((r) => r.dur))) : null);
  const since = debtSince ? new Date(debtSince).getTime() : -Infinity;
  const debt7Min = Math.max(0, r7.filter((r) => r.wake.getTime() > since).reduce((s, r) => s + (goalMin - r.dur), 0));

  let wakeSdMin = null;
  if (r30.length >= 3) {
    const ms = r30.map((r) => minutesOfDay(r.wake));
    const m = mean(ms);
    wakeSdMin = Math.round(Math.sqrt(mean(ms.map((x) => (x - m) ** 2))) * 10) / 10;
  }

  const weekend = r30.filter((r) => [0, 6].includes(r.wake.getDay())).map((r) => minutesOfDay(r.wake));
  const workday = r30.filter((r) => ![0, 6].includes(r.wake.getDay())).map((r) => minutesOfDay(r.wake));
  const socialJetlagMin = weekend.length && workday.length ? Math.round(Math.abs(mean(weekend) - mean(workday))) : null;

  return {
    avg7Min: avg(r7),
    avg30Min: avg(r30),
    debt7Min,
    wakeSdMin,
    socialJetlagMin,
    series: r30.map((r) => ({ date: localDate(r.wake), sleepMin: r.dur, rating: r.rating })),
  };
}
