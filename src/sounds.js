// Einschlafgeräusche: werden mathematisch erzeugt (keine Downloads) und als WAV-Schleife abgespielt.
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function brown(n, rnd) {
  const out = new Float32Array(n);
  let b = 0;
  for (let i = 0; i < n; i++) {
    b = (b + 0.02 * (rnd() * 2 - 1)) / 1.02;
    out[i] = b * 3.5;
  }
  return out;
}

function pink(n, rnd) {
  const out = new Float32Array(n);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = rnd() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return out;
}

function raw(type, n, total, rate, rnd) {
  if (type === 'rauschen') return brown(n, rnd);
  if (type === 'regen') {
    const s = pink(n, rnd);
    // weiches Rauschen plus vereinzelte Tropfen
    for (let i = 0; i < n; i++) s[i] *= 0.8;
    const drops = Math.floor((n / rate) * 6);
    for (let k = 0; k < drops; k++) {
      const start = Math.floor(rnd() * n);
      const f = 1800 + rnd() * 2500;
      const amp = 0.08 + rnd() * 0.12;
      const len = Math.floor(rate * 0.02);
      for (let j = 0; j < len && start + j < n; j++) {
        s[start + j] += amp * Math.sin((2 * Math.PI * f * j) / rate) * Math.exp(-j / (len / 5));
      }
    }
    return s;
  }
  if (type === 'meer') {
    const s = brown(n, rnd);
    const p = pink(n, rnd);
    const waves = Math.max(1, Math.round(total / rate / 8));
    const period = total / waves;
    for (let i = 0; i < n; i++) {
      const env = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / period);
      s[i] = (s[i] * 0.6 + p[i] * 0.6) * (0.25 + 0.75 * env ** 1.5);
    }
    return s;
  }
  throw new Error(`Unbekanntes Geräusch: ${type}`);
}

/** Erzeugt `seconds` Sekunden eines Geräuschs, nahtlos wiederholbar, Werte in -1..1. */
export function generateSound(type, seconds, rate, seed = 1) {
  const n = Math.round(seconds * rate);
  const fade = Math.min(rate, Math.floor(n / 4));
  const rnd = mulberry32(seed);
  const r = raw(type, n + fade, n, rate, rnd);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    out[i] = i < fade ? r[i] * (i / fade) + r[n + i] * (1 - i / fade) : r[i];
  }
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  const k = max > 0 ? 0.7 / max : 0;
  for (let i = 0; i < n; i++) out[i] *= k;
  return out;
}

/** 16-bit-PCM-WAV (mono). */
export function encodeWav(samples, rate) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const dv = new DataView(buf);
  const str = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); dv.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  str(36, 'data'); dv.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    dv.setInt16(44 + i * 2, v < 0 ? v * 32768 : v * 32767, true);
  }
  return new Uint8Array(buf);
}
