// Sanfte Weckklänge, im Code erzeugt. Jeder Klang ist etwa 16 s lang und wird in Schleife
// gespielt, während die Lautstärke langsam steigt.
import { mulberry32 } from './sounds.js';

export const WAKE_SOUNDS = [
  { id: 'schale', label: 'Klangschale' },
  { id: 'glocken', label: 'Glockenspiel' },
  { id: 'voegel', label: 'Vogelmorgen' },
  { id: 'harfe', label: 'Harfe' },
  { id: 'wellen', label: 'Sanfte Wellen' },
];

const LEN_S = 16;
const TAU = 2 * Math.PI;

/** Ton aus Teiltönen [{f, a, decay}] ab Sample `at` hinzufügen. */
function strike(out, rate, at, partials, maxS = 8) {
  const len = Math.min(out.length - at, Math.floor(maxS * rate));
  for (const { f, a, decay, beat = 0 } of partials) {
    for (let j = 0; j < len; j++) {
      const t = j / rate;
      const attack = Math.min(1, t / 0.006);
      const trem = beat ? 0.75 + 0.25 * Math.cos(TAU * beat * t) : 1;
      out[at + j] += a * attack * trem * Math.exp(-t / decay) * Math.sin(TAU * f * t);
    }
  }
}

function schale(out, rate) {
  // Klangschale: unharmonische Teiltöne, langes Ausklingen, leichtes Schweben
  for (const [s, f0] of [[0, 196], [8, 220]]) {
    strike(out, rate, Math.floor(s * rate), [
      { f: f0, a: 0.5, decay: 4.5, beat: 0.8 },
      { f: f0 * 2.76, a: 0.3, decay: 3, beat: 1.3 },
      { f: f0 * 5.4, a: 0.12, decay: 1.6 },
      { f: f0 * 8.9, a: 0.05, decay: 0.8 },
    ], 8);
  }
}

const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];

function glocken(out, rate) {
  // Glockenspiel: kleine Melodie, dann Pause
  const melody = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 3, 1];
  melody.forEach((k, i) => {
    const f = PENTA[k];
    strike(out, rate, Math.floor((0.3 + i * 0.55) * rate), [
      { f, a: 0.45, decay: 1.4 }, { f: f * 2.76, a: 0.12, decay: 0.5 }, { f: f * 5.4, a: 0.04, decay: 0.2 },
    ], 3);
  });
}

function voegel(out, rate, rnd) {
  // leises Rauschen (Wind) + Vogelrufe: kurze Glissandi und Triller
  let b = 0;
  for (let i = 0; i < out.length; i++) { b = 0.985 * b + 0.015 * (rnd() * 2 - 1); out[i] += b * 0.6; }
  for (let c = 0; c < 14; c++) {
    const at = Math.floor((0.4 + rnd() * (LEN_S - 1.5)) * rate);
    const notes = 2 + Math.floor(rnd() * 5);
    const base = 2200 + rnd() * 2000;
    const amp = 0.15 + rnd() * 0.2;
    for (let k = 0; k < notes; k++) {
      const s = at + Math.floor(k * 0.11 * rate);
      const len = Math.floor((0.05 + rnd() * 0.06) * rate);
      const f1 = base * (1 + rnd() * 0.3), f2 = base * (0.8 + rnd() * 0.5);
      let ph = 0;
      for (let j = 0; j < len && s + j < out.length; j++) {
        const x = j / len;
        ph += (TAU * (f1 + (f2 - f1) * x)) / rate;
        out[s + j] += amp * Math.sin(Math.PI * x) * Math.sin(ph);
      }
    }
  }
}

function harfe(out, rate, rnd) {
  // Harfe: gezupfte Saiten (Karplus-Strong), ruhige Arpeggien
  const chords = [[261.63, 329.63, 392, 523.25], [220, 261.63, 329.63, 440], [174.61, 220, 261.63, 349.23], [196, 246.94, 293.66, 392]];
  chords.forEach((ch, ci) => {
    ch.forEach((f, k) => {
      const at = Math.floor((ci * 4 + k * 0.35) * rate);
      const p = Math.max(2, Math.round(rate / f));
      const buf = Float32Array.from({ length: p }, () => rnd() * 2 - 1);
      const len = Math.min(out.length - at, Math.floor(3.5 * rate));
      let idx = 0;
      for (let j = 0; j < len; j++) {
        const nxt = (idx + 1) % p;
        const v = buf[idx];
        buf[idx] = 0.996 * 0.5 * (buf[idx] + buf[nxt]);
        out[at + j] += v * 0.35;
        idx = nxt;
      }
    });
  });
}

function wellen(out, rate, rnd) {
  // weiche Welle (zwei Wellen à 8 s) und alle 4 s eine leise Glocke
  let b = 0;
  for (let i = 0; i < out.length; i++) {
    b = (b + 0.02 * (rnd() * 2 - 1)) / 1.02;
    const env = (0.5 - 0.5 * Math.cos((TAU * i) / (8 * rate))) ** 1.5;
    out[i] += b * 2.2 * env;
  }
  for (let s = 0.5; s < LEN_S; s += 4) {
    const f = PENTA[Math.floor(s) % PENTA.length] / 2;
    strike(out, rate, Math.floor(s * rate), [{ f, a: 0.35, decay: 2.2 }, { f: f * 3, a: 0.06, decay: 0.9 }], 4);
  }
}

const MAKERS = { schale, glocken, voegel, harfe, wellen };

/** Weckklang als Mono-Samples (-1..1), Ende weich ausgeblendet für eine saubere Schleife. */
export function generateWakeSound(id, rate) {
  const make = MAKERS[id];
  if (!make) throw new Error(`Unbekannter Weckklang: ${id}`);
  const out = new Float32Array(LEN_S * rate);
  make(out, rate, mulberry32(11));
  const tail = Math.floor(0.4 * rate);
  for (let j = 0; j < tail; j++) out[out.length - 1 - j] *= j / tail;
  let max = 0;
  for (const v of out) max = Math.max(max, Math.abs(v));
  const k = max > 0 ? 0.8 / max : 0;
  for (let i = 0; i < out.length; i++) out[i] *= k;
  return out;
}
