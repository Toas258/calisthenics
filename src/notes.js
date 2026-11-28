// Schlafnotizen und ihre Wirkung auf Fitness und Schlafeffizienz. Reine Funktionen.
import { efficiency } from './stats.js';

export const TAGS = [
  { id: 'kaffee', label: 'Kaffee nach 14 Uhr', hint: 'Koffein wirkt 6–8 Stunden nach.' },
  { id: 'alkohol', label: 'Alkohol', hint: 'Macht müde, aber der Schlaf wird unruhiger.' },
  { id: 'sport', label: 'Sport', hint: 'Bewegung am Tag vertieft meist den Schlaf.' },
  { id: 'stress', label: 'Stress', hint: 'Grübeln oder ein anstrengender Tag.' },
  { id: 'bildschirm', label: 'Handy/TV in der letzten Stunde', hint: 'Licht und Inhalte halten wach.' },
  { id: 'essen', label: 'Spätes Essen', hint: 'Weniger als 3 Stunden vor dem Schlafen.' },
  { id: 'nickerchen', label: 'Mittagsschlaf', hint: 'Ein Schläfchen am Tag.' },
  { id: 'ort', label: 'Anderer Schlafort', hint: 'Nicht im eigenen Bett geschlafen.' },
  { id: 'krank', label: 'Krank', hint: 'Erkältet oder angeschlagen.' },
];

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function tagImpact(entries) {
  const tagged = entries.filter((e) => Array.isArray(e.tags));
  const out = [];
  for (const tag of TAGS) {
    const withTag = tagged.filter((e) => e.tags.includes(tag.id));
    const without = tagged.filter((e) => !e.tags.includes(tag.id));
    if (withTag.length < 3 || without.length < 1) continue;
    const effW = withTag.map(efficiency).filter((v) => v !== null);
    const effO = without.map(efficiency).filter((v) => v !== null);
    out.push({
      id: tag.id,
      label: tag.label,
      n: withTag.length,
      delta: Math.round((mean(withTag.map((e) => e.rating)) - mean(without.map((e) => e.rating))) * 10) / 10,
      deltaEff: effW.length && effO.length ? Math.round(mean(effW) - mean(effO)) : null,
    });
  }
  return out.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}
