// Auswertung der Nacht-Aufnahme: aus einem Lautstärke-Wert pro Sekunde werden Ereignisse.
// Das ist eine Schätzung über Geräusche, keine Messung der Schlafphasen.
const LOUD_DB = 10;      // so viel über dem Grundpegel gilt als Geräusch
const SHORT_S = 3;       // Bursts bis 3 s sind kurz
const SNORE_MIN = 4;     // so viele regelmäßige kurze Bursts ergeben Schnarchen
const SNORE_GAP = [2, 7]; // Abstand von Burst-Beginn zu Burst-Beginn in s
const MERGE_MS = 60_000;
const MAX_EVENTS = 300;

function percentile(xs, p) {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
}

function bursts(samples) {
  const base = percentile(samples.map((s) => s.db), 0.2);
  const out = [];
  let cur = null;
  for (const s of samples) {
    if (s.db > base + LOUD_DB) {
      if (cur && s.t - cur.end <= 1000) cur.end = s.t;
      else { cur = { start: s.t, end: s.t }; out.push(cur); }
    } else {
      cur = null;
    }
  }
  return out.map((b) => ({ ...b, durS: Math.round((b.end - b.start) / 1000) + 1 }));
}

/** samples: [{t: ms, db}] (1 pro Sekunde) → [{t, type: 'schnarchen'|'laut'|'unruhe', durS}] */
export function detectEvents(samples) {
  if (samples.length < 10) return [];
  const bs = bursts(samples);
  const events = [];
  let chain = [];
  const flush = () => {
    if (chain.length >= SNORE_MIN) {
      const last = chain[chain.length - 1];
      events.push({ t: chain[0].start, type: 'schnarchen', durS: Math.round((last.end - chain[0].start) / 1000) + 1 });
    } else {
      for (const b of chain) events.push({ t: b.start, type: 'unruhe', durS: b.durS });
    }
    chain = [];
  };
  for (const b of bs) {
    if (b.durS > SHORT_S) {
      flush();
      events.push({ t: b.start, type: 'laut', durS: b.durS });
      continue;
    }
    const prev = chain[chain.length - 1];
    const gap = prev ? (b.start - prev.start) / 1000 : null;
    if (prev && (gap < SNORE_GAP[0] || gap > SNORE_GAP[1])) flush();
    chain.push(b);
  }
  flush();
  events.sort((a, b) => a.t - b.t);
  // Unruhe innerhalb einer Minute ist ein Ereignis; höchstens MAX_EVENTS pro Auswertung.
  const merged = [];
  for (const e of events) {
    const last = merged[merged.length - 1];
    if (e.type === 'unruhe' && last?.type === 'unruhe' && e.t - last.t <= MERGE_MS) last.durS += e.durS;
    else merged.push({ ...e });
  }
  return merged.slice(0, MAX_EVENTS);
}

/** Mittlere Lautstärke pro Minute für die Nacht-Kurve. */
export function minuteLevels(samples) {
  if (!samples.length) return [];
  const t0 = samples[0].t;
  const groups = new Map();
  for (const s of samples) {
    const k = Math.floor((s.t - t0) / 60_000);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(s.db);
  }
  return [...groups].map(([k, dbs]) => ({ t: t0 + k * 60_000, db: Math.round(dbs.reduce((a, b) => a + b, 0) / dbs.length) }));
}

/** Sanftes Weckfenster: früher wecken, wenn im Fenster gerade Unruhe war (leichter Schlaf). */
export function smartWakeDue({ events, wake, windowMin, now }) {
  const t = now.getTime();
  const w = wake.getTime();
  if (t >= w) return true;
  const start = w - windowMin * 60_000;
  if (t < start) return false;
  return events.some((e) => (e.type === 'unruhe' || e.type === 'laut') && e.t >= start && e.t <= t && t - e.t <= 2 * 60_000);
}
