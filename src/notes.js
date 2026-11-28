// Schlafnotizen und ihre Wirkung auf die Fitness am Morgen. Reine Funktionen.
export const TAGS = [
  { id: 'kaffee', label: 'Kaffee spät' },
  { id: 'alkohol', label: 'Alkohol' },
  { id: 'sport', label: 'Sport' },
  { id: 'stress', label: 'Stress' },
  { id: 'bildschirm', label: 'Bildschirm spät' },
  { id: 'essen', label: 'Spät gegessen' },
  { id: 'nickerchen', label: 'Nickerchen' },
];

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;

export function tagImpact(entries) {
  const out = [];
  for (const tag of TAGS) {
    const withTag = entries.filter((e) => (e.tags || []).includes(tag.id)).map((e) => e.rating);
    const without = entries.filter((e) => !(e.tags || []).includes(tag.id)).map((e) => e.rating);
    if (withTag.length < 3 || without.length < 1) continue;
    out.push({ id: tag.id, label: tag.label, n: withTag.length, delta: Math.round((mean(withTag) - mean(without)) * 10) / 10 });
  }
  return out.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
}
