// Einschlafgeräusche: werden im Code erzeugt (keine Downloads, keine Lizenzen) und als
// Stereo-WAV-Schleife abgespielt. Alle Funktionen sind rein und deterministisch.
export const SOUNDS = [
  { id: 'regen', label: 'Regen' },
  { id: 'meer', label: 'Meer' },
  { id: 'rauschen', label: 'Rauschen' },
  { id: 'feuer', label: 'Lagerfeuer' },
  { id: 'white', label: 'White Noise' },
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const white = (n, rnd) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = rnd() * 2 - 1; return o; };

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

/** Einpoliger Tiefpass (in place). `hz` = Grenzfrequenz. */
function lowpass(s, hz, rate) {
  const a = Math.exp((-2 * Math.PI * hz) / rate);
  let y = 0;
  for (let i = 0; i < s.length; i++) { y = (1 - a) * s[i] + a * y; s[i] = y; }
  return s;
}

/** Einpoliger Hochpass (in place). */
function highpass(s, hz, rate) {
  const a = Math.exp((-2 * Math.PI * hz) / rate);
  let y = 0, x1 = 0;
  for (let i = 0; i < s.length; i++) { const x = s[i]; y = a * (y + x - x1); x1 = x; s[i] = y; }
  return s;
}

/** Kurzer, gefilterter Rauschimpuls (Tropfen, Knistern) in beide Kanäle, mit Panorama. */
function addTick(L, R, at, len, amp, pan, rnd, tone) {
  let y = 0;
  for (let j = 0; j < len && at + j < L.length; j++) {
    const env = Math.exp(-j / (len / 4));
    y = tone * y + (1 - tone) * (rnd() * 2 - 1); // je größer tone, desto dumpfer
    const v = amp * env * y;
    L[at + j] += v * (1 - pan);
    R[at + j] += v * pan;
  }
}

function channelBed(type, n, rate, rnd) {
  switch (type) {
    case 'rauschen': return lowpass(brown(n, rnd), 900, rate);
    case 'white': return lowpass(white(n, rnd), 5000, rate); // ruhiger Ventilator statt scharfem Zischen
    case 'regen': return lowpass(highpass(pink(n, rnd), 300, rate), 7000, rate);
    case 'meer': { const b = brown(n, rnd); const p = pink(n, rnd); for (let i = 0; i < n; i++) b[i] = b[i] * 0.7 + p[i] * 0.5; return b; }
    case 'feuer': return lowpass(brown(n, rnd), 250, rate);
    default: throw new Error(`Unbekanntes Geräusch: ${type}`);
  }
}

function raw(type, n, total, rate, rnd) {
  const L = channelBed(type, n, rate, rnd);
  const R = channelBed(type, n, rate, rnd);
  if (type === 'regen') {
    for (let i = 0; i < n; i++) { L[i] *= 0.6; R[i] *= 0.6; }
    const drops = Math.floor((n / rate) * 45); // viele feine Tropfen
    for (let k = 0; k < drops; k++) {
      const big = rnd() < 0.08;
      addTick(L, R, Math.floor(rnd() * n), Math.floor(rate * (big ? 0.012 : 0.004)), big ? 0.5 : 0.18 + rnd() * 0.15, rnd(), rnd, big ? 0.6 : 0.2);
    }
  } else if (type === 'meer') {
    const waves = Math.max(1, Math.round(total / rate / 9));
    const period = total / waves;
    for (let i = 0; i < n; i++) {
      const ph = (2 * Math.PI * i) / period;
      const envL = (0.5 - 0.5 * Math.cos(ph)) ** 1.6;
      const envR = (0.5 - 0.5 * Math.cos(ph - 0.35)) ** 1.6;
      L[i] *= 0.2 + 0.8 * envL;
      R[i] *= 0.2 + 0.8 * envR;
    }
    lowpass(L, 2500, rate); lowpass(R, 2500, rate);
  } else if (type === 'feuer') {
    for (let i = 0; i < n; i++) { L[i] *= 0.9; R[i] *= 0.9; }
    // Knistern in kleinen Gruppen, dazwischen einzelne Knackser
    const clusters = Math.floor((n / rate) * 3);
    for (let c = 0; c < clusters; c++) {
      const at = Math.floor(rnd() * n);
      const pan = 0.2 + rnd() * 0.6;
      const count = 2 + Math.floor(rnd() * 6);
      for (let k = 0; k < count; k++) {
        addTick(L, R, at + Math.floor(rnd() * rate * 0.25), Math.floor(rate * (0.001 + rnd() * 0.003)), 0.5 + rnd() * 0.5, pan, rnd, 0.1);
      }
    }
    const pops = Math.floor((n / rate) * 0.4);
    for (let k = 0; k < pops; k++) addTick(L, R, Math.floor(rnd() * n), Math.floor(rate * 0.012), 1.6, 0.3 + rnd() * 0.4, rnd, 0.35);
  } else if (type === 'white') {
    for (let i = 0; i < n; i++) { L[i] *= 0.5; R[i] *= 0.5; }
  }
  return [L, R];
}

/** Erzeugt `seconds` Sekunden Stereo, nahtlos wiederholbar, Spitze 0,7. */
export function generateSound(type, seconds, rate, seed = 1) {
  const n = Math.round(seconds * rate);
  const fade = Math.min(rate, Math.floor(n / 4));
  const rnd = mulberry32(seed);
  const chans = raw(type, n + fade, n, rate, rnd).map((r) => {
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (i < fade) {
        // Equal-Power-Übergang: keine Lautstärke-Delle an der Naht
        const x = (i / fade) * (Math.PI / 2);
        out[i] = r[i] * Math.sin(x) + r[n + i] * Math.cos(x);
      } else {
        out[i] = r[i];
      }
    }
    return out;
  });
  let max = 0;
  for (const c of chans) for (const v of c) max = Math.max(max, Math.abs(v));
  const k = max > 0 ? 0.7 / max : 0;
  for (const c of chans) for (let i = 0; i < n; i++) c[i] *= k;
  return { left: chans[0], right: chans[1] };
}

/** 16-bit-PCM-WAV mit 1 oder 2 Kanälen (verschachtelt). */
export function encodeWav(channels, rate) {
  const ch = channels.length;
  const len = channels[0].length;
  const bytes = len * ch * 2;
  const buf = new ArrayBuffer(44 + bytes);
  const dv = new DataView(buf);
  const str = (o, s) => [...s].forEach((c, i) => dv.setUint8(o + i, c.charCodeAt(0)));
  str(0, 'RIFF'); dv.setUint32(4, 36 + bytes, true); str(8, 'WAVE');
  str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
  dv.setUint32(24, rate, true); dv.setUint32(28, rate * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true);
  str(36, 'data'); dv.setUint32(40, bytes, true);
  let o = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, channels[c][i]));
      dv.setInt16(o, v < 0 ? v * 32768 : v * 32767, true);
      o += 2;
    }
  }
  return new Uint8Array(buf);
}
