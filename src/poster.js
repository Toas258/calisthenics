// Motivationsbilder: selbst gezeichnete Poster (SVG) mit eigenen Sprüchen und Tipps. Kein DOM.
import { figureSvg } from './figures.js';

/** Eigene Sprüche (keine Zitate von anderen). */
export const QUOTES = [
  'Ein Satz mehr als gestern. Das ist alles.',
  'Dein Körper ist dein Fitnessstudio.',
  'Kleine Schritte, jeden Tag.',
  'Stark wird man nicht an einem Tag – aber an vielen.',
  'Fang an. Der Rest kommt beim Machen.',
  'Fünf Minuten zählen mehr als null.',
  'Disziplin ist Motivation, die bleibt.',
  'Heute schwer. Morgen leichter.',
  'Nicht perfekt. Aber gemacht.',
  'Jede Wiederholung ist eine Stimme für dein neues Ich.',
  'Du musst nicht schnell sein. Nur dranbleiben.',
  'Müde Muskeln, wacher Kopf.',
  'Der schwerste Satz ist der erste.',
  'Du bist stärker als deine Ausreden.',
  'Gewohnheit schlägt Talent.',
  'Halte durch. Genau jetzt wirst du stärker.',
  'Kein Gerät, keine Ausrede.',
  'Erst kommt die Form, dann die Zahl.',
  'Atmen. Spannen. Weitermachen.',
  'Fortschritt ist leise. Bleib trotzdem dran.',
  'Wer jeden Tag ein bisschen macht, macht am Ende viel.',
  'Die Pause gehört zum Training.',
  'Zähl nicht die Tage. Mach, dass sie zählen.',
  'Dein Zukunfts-Ich sagt danke.',
  'Langsam runter, kraftvoll hoch.',
  'Schweiß ist nur Schwäche, die geht.',
  'Ein schlechtes Training ist besser als keins.',
  'Heute ist ein guter Tag für einen Satz mehr.',
  'Wachsen tut man außerhalb der Komfortzone.',
  'Rückschläge sind Anlauf.',
  'Du trainierst nicht für heute. Du trainierst für immer.',
  'Kraft beginnt im Kopf.',
  'Bleib neugierig, was dein Körper kann.',
  'Lieber kurz und oft als lang und nie.',
  'Ein Klimmzug fängt mit Hängen an.',
  'Stolz kommt nach der letzten Wiederholung.',
  'Mach es für das Gefühl danach.',
  'Jeder Profi war mal Anfänger.',
  'Nicht aufhören, wenn es weh tut – aufhören, wenn es fertig ist. (Schmerz im Gelenk: sofort stopp!)',
  'Du hast es angefangen. Jetzt zieh es durch.',
];

/** Kurze Trainings-Tipps. */
export const TIPS = [
  'Saubere Wiederholungen zählen mehr als viele.',
  'Bei Liegestützen: Körper wie ein Brett, Bauch fest.',
  'Langsam absenken (2–3 Sekunden) macht jede Übung schwerer – ohne Gerät.',
  'Ausatmen bei der Anstrengung, einatmen beim Zurückgehen.',
  'Schlaf ist dein bestes Trainingsgerät.',
  'Trink genug – besonders an Trainingstagen.',
  'Muskelkater ist kein Muss. Fortschritt zeigt sich in mehr Wiederholungen.',
  'Ein Ruhetag pro Woche hilft dem Körper, stärker zu werden.',
  'Schultern weg von den Ohren – auch beim Hängen.',
  'Bei Kniebeugen: Knie zeigen in Richtung Zehen.',
  'Plank: lieber 20 saubere Sekunden als 60 mit Hohlkreuz.',
  'Trainiere zur gleichen Uhrzeit – so wird es schneller Gewohnheit.',
  'Leg dir die Sportsachen schon am Abend raus.',
  'Eiweiß in jeder Mahlzeit unterstützt den Muskelaufbau.',
  'Stagnation? Eine leichtere Woche wirkt oft Wunder.',
  'Handstand-Übungen: Finger breit, Druck durch die Fingerspitzen.',
];

const dayNo = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);

export const quoteOfDay = (now, offset = 0) => QUOTES[(dayNo(now) * 7 + offset) % QUOTES.length];
export const tipOfDay = (now, offset = 0) => TIPS[(dayNo(now) * 5 + offset) % TIPS.length];

/** Farbwelten für die Poster. */
const THEMES = [
  ['#2b3a12', '#0e1408', '#c6f36d'],
  ['#3a2410', '#120b05', '#ffae5c'],
  ['#102a3a', '#060f15', '#7cd3ff'],
  ['#2e1238', '#0f0614', '#e39bff'],
  ['#3a1414', '#140606', '#ff8f7d'],
  ['#0f3329', '#05120e', '#6df3c3'],
];

/** Figuren, die auf Postern gezeigt werden (Linie, Stufe). */
export const POSTER_FIGS = [['push', 3], ['legs', 2], ['core', 0], ['hand', 2], ['hinge', 1], ['push', 5], ['legs', 6], ['side', 1]];

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function wrap(text, max) {
  const lines = [];
  let cur = '';
  for (const w of text.split(/\s+/)) {
    if (cur && (cur + ' ' + w).length > max) { lines.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Ein Poster: Farbverlauf, Formen, eine Figur und der Spruch.
 * @param {{seed:number, quote:string, pathId?:string, idx?:number, label?:string}} o
 */
export function posterSvg({ seed = 0, quote, pathId, idx, label = 'Motivation' }) {
  const s = Math.abs(Math.floor(seed));
  const [c1, c2, ac] = THEMES[s % THEMES.length];
  const [fp, fi] = pathId ? [pathId, idx ?? 0] : POSTER_FIGS[s % POSTER_FIGS.length];
  const id = `pg${s}`;
  const lines = wrap(quote, 17).slice(0, 6);
  const size = lines.length > 4 ? 17 : 20;
  const lh = size * 1.25;
  const y0 = 112 - ((lines.length - 1) * lh) / 2;
  const text = lines.map((l, i) => `<tspan x="22" y="${(y0 + i * lh).toFixed(1)}">${esc(l)}</tspan>`).join('');
  // Die Strichfigur kommt als eingebettetes SVG; Farben setzt die CSS-Klasse .poster.
  const fig = figureSvg(fp, fi, { at: 'b' }).replace('<svg class="fig"', '<svg class="fig" x="178" y="98" width="176" height="106"');
  const cx = 250 + (s % 3) * 20, cy = 60 + (s % 2) * 20;
  return `<svg class="poster-svg" viewBox="0 0 360 220" role="img" aria-label="${esc(label)}: ${esc(quote)}" xmlns="http://www.w3.org/2000/svg" style="--pa:${ac}">`
    + `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>`
    + `<rect width="360" height="220" rx="20" fill="url(#${id})"/>`
    + `<circle cx="${cx}" cy="${cy}" r="70" fill="${ac}" opacity="0.10"/>`
    + `<circle cx="${cx + 40}" cy="${cy + 30}" r="34" fill="${ac}" opacity="0.08"/>`
    + `<path d="M0 ${190 - (s % 4) * 6} Q 120 ${170 + (s % 5) * 4} 360 ${180 - (s % 3) * 8} L360 220 L0 220 Z" fill="${ac}" opacity="0.07"/>`
    + `<text x="22" y="34" fill="${ac}" font-size="11" font-weight="700" letter-spacing="2">${esc(label.toUpperCase())}</text>`
    + `<text fill="#f6f5f0" font-size="${size}" font-weight="800">${text}</text>`
    + fig
    + `</svg>`;
}
