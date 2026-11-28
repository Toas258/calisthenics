// Kennzahlen für den Überblick. Reine Funktionen.
const DAY = 86_400_000;

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const minutesOfDay = (d) => d.getHours() * 60 + d.getMinutes();

export function localDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function sleepDurationMin(entry) {
  return Math.round((new Date(entry.wake) - new Date(entry.onset)) / 60000);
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
