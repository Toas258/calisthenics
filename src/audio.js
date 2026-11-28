// Sanfter Weckton, komplett mit Web Audio erzeugt (keine Dateien nötig).
const NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33]; // C-Dur-Pentatonik

/** Startet den AudioContext wieder – auch im iOS-Zustand "interrupted" (nach Anruf, Siri …). */
export function ensureRunning(ctx) {
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}

export function unlockAudio(ctx) {
  const buf = ctx.createBuffer(1, 1, 22050);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.start(0);
  ensureRunning(ctx);
}

/**
 * Weckton mit langsam steigender Lautstärke. Mit `buffer` (Weckklang oder eigene Musik als
 * AudioBuffer) läuft dieser in Schleife, sonst der eingebaute Pentatonik-Ton.
 */
export function createAlarmSound(ctx, buffer = null) {
  let master = null;
  let timer = null;
  let src = null;
  let i = 0;

  function note(freq, at) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(0.5, at + 0.05);
    env.gain.exponentialRampToValueAtTime(0.001, at + 1.6);
    osc.connect(env).connect(master);
    osc.start(at);
    osc.stop(at + 1.7);
  }

  return {
    start(rampSec = 180) {
      if (master) return;
      ensureRunning(ctx);
      master = ctx.createGain();
      master.gain.setValueAtTime(0.001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.6, ctx.currentTime + rampSec);
      master.connect(ctx.destination);
      if (buffer) {
        src = ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        src.connect(master);
        src.start(ctx.currentTime + 0.02);
        return;
      }
      const tick = () => {
        note(NOTES[i % NOTES.length], ctx.currentTime + 0.02);
        if (i % 4 === 0) note(NOTES[0] / 2, ctx.currentTime + 0.02);
        i++;
      };
      tick();
      timer = setInterval(tick, 800);
    },
    stop() {
      clearInterval(timer);
      timer = null;
      if (src) {
        const s = src;
        try { s.stop(ctx.currentTime + 0.35); } catch { /* schon gestoppt */ }
        src = null;
      }
      if (master) {
        const m = master;
        m.gain.cancelScheduledValues(ctx.currentTime);
        m.gain.setValueAtTime(m.gain.value, ctx.currentTime);
        m.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3);
        setTimeout(() => m.disconnect(), 400);
      }
      master = null;
    },
    get running() {
      return master !== null;
    },
  };
}
