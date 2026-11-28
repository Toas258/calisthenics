// Schlafuhr: 24-Stunden-Ring (0 Uhr oben) mit Bogen von Bettzeit bis Wecken und Zyklusgrenzen.
const C = 100;
const R = 78;

const minutes = (d) => d.getHours() * 60 + d.getMinutes();
const angle = (d) => (minutes(d) / 1440) * 2 * Math.PI - Math.PI / 2;
const pt = (a, r = R) => [C + r * Math.cos(a), C + r * Math.sin(a)];
const f = (x) => x.toFixed(1);

export function dialSvg({ bedtime, wake, cycles, cycleMin, latencyMin, label = '', sub = '' }) {
  const a0 = angle(bedtime);
  let a1 = angle(wake);
  if (a1 <= a0) a1 += 2 * Math.PI;
  const [x0, y0] = pt(a0);
  const [x1, y1] = pt(a1);
  const large = a1 - a0 > Math.PI ? 1 : 0;

  const ticks = [];
  const onset = new Date(bedtime.getTime() + latencyMin * 60000);
  for (let k = 1; k <= Math.ceil(cycles) - 1; k++) {
    const t = new Date(onset.getTime() + k * cycleMin * 60000);
    if (t >= wake) break;
    const a = angle(t);
    const [ix, iy] = pt(a, R - 9);
    const [ox, oy] = pt(a, R + 9);
    ticks.push(`<line class="tick" x1="${f(ix)}" y1="${f(iy)}" x2="${f(ox)}" y2="${f(oy)}"/>`);
  }

  const hours = [0, 6, 12, 18].map((h) => {
    const a = (h / 24) * 2 * Math.PI - Math.PI / 2;
    const [x, y] = pt(a, R - 24);
    return `<text class="hour" x="${f(x)}" y="${f(y + 4)}" text-anchor="middle">${h}</text>`;
  }).join('');

  const dots = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * 2 * Math.PI;
    const [x, y] = pt(a, R - 15);
    return `<circle class="dot" cx="${f(x)}" cy="${f(y)}" r="${i % 12 === 0 ? 1.6 : 0.8}"/>`;
  }).join('');

  return `<svg viewBox="0 0 200 200" role="img" aria-label="Schlafuhr: Bett ${label ? 'bis ' + label : ''}">`
    + `<circle class="track" cx="${C}" cy="${C}" r="${R}"/>`
    + dots + hours
    + `<path class="arc" d="M ${f(x0)} ${f(y0)} A ${R} ${R} 0 ${large} 1 ${f(x1)} ${f(y1)}"/>`
    + ticks.join('')
    + `<circle class="knob bed" cx="${f(x0)}" cy="${f(y0)}" r="9"/><path class="knob-icon" d="M ${f(x0 - 3)} ${f(y0 - 3)} a 4 4 0 1 0 5 5 a 3 3 0 0 1 -5 -5z"/>`
    + `<circle class="knob wake" cx="${f(x1)}" cy="${f(y1)}" r="9"/><circle class="knob-icon" cx="${f(x1)}" cy="${f(y1)}" r="3"/>`
    + (label ? `<text class="dial-time" x="${C}" y="${C + 6}" text-anchor="middle">${label}</text>` : '')
    + (sub ? `<text class="dial-sub" x="${C}" y="${C + 26}" text-anchor="middle">${sub}</text>` : '')
    + `</svg>`;
}
