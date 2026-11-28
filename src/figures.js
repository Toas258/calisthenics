// Animierte Strichfiguren für jede Stufe (Seitenansicht). Kein DOM: liefert SVG als Text.
// Eine Figur besteht aus Start- (a) und Endhaltung (b); Ellbogen und Knie werden berechnet.
export const VIEW = { w: 200, h: 120 };
const F = 112; // Boden
const UA = 17, FA = 17, TH = 22, SH = 22, TORSO = 32;

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const len = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l]; };
const rot = (v, t) => [v[0] * Math.cos(t) - v[1] * Math.sin(t), v[0] * Math.sin(t) + v[1] * Math.cos(t)];
const along = (a, b, k) => add(a, mul(sub(b, a), k));
const deg = (d) => (d * Math.PI) / 180;

/** Zwei-Glieder-Kette von a nach c; bend (+1/−1) wählt die Seite des Gelenks. Zu weit = gestreckt. */
function limb(a, c, l1, l2, bend) {
  const v = sub(c, a);
  const d = Math.max(0.5, Math.min(len(v), l1 + l2 - 0.01));
  const dir = unit(v);
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const A = Math.acos(Math.max(-1, Math.min(1, cosA)));
  let j = add(a, mul(rot(dir, bend * A), l1));
  // Gelenk nie in den Boden: dann die andere Beugerichtung nehmen.
  if (j[1] > F + 0.5) {
    const other = add(a, mul(rot(dir, -bend * A), l1));
    if (other[1] < j[1]) j = other;
  }
  return { j, end: add(a, mul(dir, d)) };
}

/** Schnittpunkt zweier Kreise; pick wählt die Lösung (+1/−1). */
function meet(p1, r1, p2, r2, pick = 1) {
  const d = len(sub(p2, p1));
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const m = add(p1, mul(sub(p2, p1), a / d));
  const n = unit(rot(sub(p2, p1), Math.PI / 2));
  return add(m, mul(n, pick * h));
}

/** Gerader Körper vom Drehpunkt aus (Füße oder Knie), so geneigt, dass die Schulter d vom Ziel entfernt ist. */
function lean(pivot, L, target, d, dir = 1, steep = false) {
  let best = null, err = Infinity;
  for (let i = 0; i <= 356; i++) {
    const t = steep ? 89 - i * 0.25 : i * 0.25;
    const s = [pivot[0] + dir * L * Math.cos(deg(t)), pivot[1] - L * Math.sin(deg(t))];
    const e = Math.abs(len(sub(s, target)) - d);
    if (e < 0.6) return s; // erster Treffer von flach nach steil
    if (e < err) { err = e; best = s; }
  }
  return best;
}

function pose({ sh, hip, ha, ft, eb = 1, kb = -1, ha2, eb2, ft2, kb2, head }) {
  const arm = limb(sh, ha, UA, FA, eb);
  const leg = limb(hip, ft, TH, SH, kb);
  const p = {
    head: head || add(sh, mul(unit(sub(sh, hip)), 15)),
    sh, el: arm.j, ha: arm.end, hip, kn: leg.j, ft: leg.end,
  };
  if (ha2) { const a2 = limb(sh, ha2, UA, FA, eb2 ?? eb); p.el2 = a2.j; p.ha2 = a2.end; }
  if (ft2) { const l2 = limb(hip, ft2, TH, SH, kb2 ?? kb); p.kn2 = l2.j; p.ft2 = l2.end; }
  return p;
}

/** Liegestütz-artige Haltung: gerader Körper vom Drehpunkt, Hände am Ziel; up = Arme gestreckt. */
function plank({ pivot, L = 76, hipAt = 44, ha, d, ft, eb = 1, kb = -1, ha2, ft2, steep = false }) {
  const sh = lean(pivot, L, ha, d, 1, steep);
  const hip = along(pivot, sh, hipAt / L);
  return pose({ sh, hip, ha, ft: ft || pivot, eb, kb, ha2, ft2 });
}

/** Gerader Körper von den Füßen bis zur Schulter (Rudern unter dem Tisch). */
const lie = (ft, sh, o = {}) => pose({ sh, hip: along(ft, sh, 44 / 76), ft, eb: 1, kb: -1, ...o });

const pushPair = (o) => ({ a: plank({ ...o, d: 34 }), b: plank({ ...o, d: 15 }) });

// Klimmzug an der Stange
const BAR = { t: 'bar', x1: 70, x2: 170, y: 20 };
const hang = (o = {}) => pose({ sh: [120, 54], hip: [120, 86], ha: [120, 21], ft: [108, 118], kb: 1, eb: 1, ...o });
const top = (o = {}) => pose({ sh: [120, 32], hip: [120, 64], ha: [120, 21], ft: [108, 98], kb: 1, eb: 1, ...o });

// Kniebeuge
const stand = (o = {}) => pose({ sh: [100, 36], hip: [100, 68], ha: [101, 70], ft: [100, F], kb: 1, eb: -1, ...o });
const squat = (o = {}) => pose({ sh: [96, 64], hip: [78, 92], ha: [124, 66], ft: [100, F], kb: 1, eb: -1, ...o });

// Pike: Beine gerade vom Fuß nach oben, Schulter zwischen Hüfte und Händen
function pike(ft, angle, ha, d, eb = 1) {
  const hip = add(ft, [44 * Math.cos(deg(angle)), -44 * Math.sin(deg(angle))]);
  const sh = meet(hip, TORSO, ha, d, -1);
  return pose({ sh, hip, ha, ft, eb, kb: 1, head: add(sh, mul(unit(sub(sh, hip)), 14)) });
}

const nordic = (phi) => {
  const k = [90, F];
  const dir = [Math.sin(deg(phi)), -Math.cos(deg(phi))];
  const hip = add(k, mul(dir, TH));
  const sh = add(k, mul(dir, TH + TORSO));
  return pose({ sh, hip, ha: add(sh, [16, 26]), ft: [68, F], kb: phi > 0 ? 1 : 1, eb: -1 });
};

const sidePlank = (o = {}) => {
  const ft = o.pivot || [64, F];
  const sh = [140, 95];
  const hip = o.hip || along(ft, sh, o.pivot ? 22 / 54 : 44 / 76);
  return pose({ sh, hip, ha: [158, F], ft: o.ft || ft, eb: 1, kb: -1, ha2: add(hip, [6, -6]), eb2: -1, ft2: o.ft2, kb2: 1 });
};

const FIGS = {
  push: [
    { props: [{ t: 'wall', x: 172 }], ...pushPair({ pivot: [100, F], ha: [170, 52], steep: true }) },
    { props: [{ t: 'table', x1: 150, x2: 196, y: 82 }], ...pushPair({ pivot: [60, F], ha: [158, 82], steep: true }) },
    { ...pushPair({ pivot: [92, F], L: 54, hipAt: 22, ha: [150, F], ft: [72, 100], kb: 1 }) },
    { ...pushPair({ pivot: [40, F], ha: [114, F] }) },
    { ...pushPair({ pivot: [40, F], ha: [110, F] }) },
    { props: [{ t: 'chair', x: 22, y: 84, w: 34 }], ...pushPair({ pivot: [40, 84], ha: [128, F] }) },
    { ...pushPair({ pivot: [40, F], ha: [114, F], ha2: [150, F] }) },
    { ...(() => { const o = { pivot: [40, F], ha: [100, F] }; return { a: plank({ ...o, d: 34 }), b: plank({ ...o, d: 22 }) }; })() },
  ],
  pull: [
    { props: [BAR], noFloor: true, a: hang(), b: hang() },
    { props: [BAR], noFloor: true, a: hang(), b: hang({ sh: [120, 48], hip: [120, 80], ft: [108, 112] }) },
    { props: [BAR], noFloor: true, a: top(), b: hang() },
    { props: [BAR], noFloor: true, a: hang(), b: top() },
    { props: [BAR], noFloor: true, a: hang(), b: top() },
    { props: [BAR], noFloor: true, a: hang({ ha: [112, 21], ha2: [140, 21] }), b: top({ ha: [112, 21], ha2: [140, 21] }) },
    { props: [BAR], noFloor: true, a: hang({ ha2: [156, 21] }), b: top({ sh: [124, 34], ha2: [156, 21] }) },
  ],
  row: [
    { props: [{ t: 'door', x: 180 }], a: pose({ sh: [134, 54], hip: [144, 84], ha: [178, 60], ft: [160, F], eb: 1, kb: 1 }), b: pose({ sh: [152, 44], hip: [154, 76], ha: [178, 60], ft: [160, F], eb: 1, kb: 1 }) },
    { props: [{ t: 'table', x1: 100, x2: 190, y: 58 }], a: pose({ sh: [150, 94], hip: [118, 104], ha: [150, 60], ft: [96, F], eb: 1, kb: 1 }), b: pose({ sh: [150, 74], hip: [120, 90], ha: [150, 60], ft: [96, F], eb: 1, kb: 1 }) },
    { props: [{ t: 'table', x1: 100, x2: 190, y: 58 }], a: lie([82, F], [150, 94], { ha: [150, 60] }), b: lie([82, F], [148, 74], { ha: [150, 60] }) },
    { props: [{ t: 'table', x1: 100, x2: 190, y: 58 }, { t: 'chair', x: 62, y: 86, w: 32 }], a: lie([80, 86], [150, 94], { ha: [150, 60] }), b: lie([80, 86], [148, 74], { ha: [150, 60] }) },
    { props: [{ t: 'table', x1: 100, x2: 190, y: 58 }], a: lie([82, F], [150, 94], { ha: [150, 60], ha2: [146, 110] }), b: lie([82, F], [148, 74], { ha: [150, 60], ha2: [146, 96] }) },
  ],
  dips: [
    { props: [{ t: 'chair', x: 80, y: 80, w: 36 }], a: pose({ sh: [122, 48], hip: [128, 80], ha: [116, 80], ft: [172, F], eb: -1, kb: -1 }), b: pose({ sh: [124, 64], hip: [130, 96], ha: [116, 80], ft: [172, F], eb: -1, kb: -1 }) },
    { props: [{ t: 'chair', x: 80, y: 80, w: 36 }], a: pose({ sh: [122, 48], hip: [128, 80], ha: [116, 80], ft: [160, F], eb: -1, kb: -1 }), b: pose({ sh: [124, 64], hip: [132, 96], ha: [116, 80], ft: [160, F], eb: -1, kb: -1 }) },
    { props: [{ t: 'bars', x1: 90, x2: 150, y: 70 }], a: pose({ sh: [120, 37], hip: [118, 69], ha: [120, 70], ft: [100, 100], kb: 1 }), b: pose({ sh: [120, 37], hip: [118, 69], ha: [120, 70], ft: [100, 100], kb: 1 }) },
    { props: [{ t: 'bars', x1: 90, x2: 150, y: 70 }], a: pose({ sh: [120, 37], hip: [118, 69], ha: [120, 70], ft: [100, 100], kb: 1, eb: -1 }), b: pose({ sh: [126, 54], hip: [116, 84], ha: [120, 70], ft: [98, 110], kb: 1, eb: -1 }) },
    { props: [{ t: 'bars', x1: 90, x2: 150, y: 70 }], a: pose({ sh: [120, 37], hip: [118, 69], ha: [120, 70], ft: [100, 100], kb: 1, eb: -1 }), b: pose({ sh: [126, 54], hip: [116, 84], ha: [120, 70], ft: [98, 110], kb: 1, eb: -1 }) },
  ],
  legs: [
    { props: [{ t: 'post', x: 150 }], a: stand({ ha: [148, 60], eb: 1 }), b: squat({ ha: [148, 74], eb: 1 }) },
    { a: stand(), b: squat() },
    { a: stand({ ft2: [96, F] }), b: pose({ sh: [100, 52], hip: [100, 84], ha: [101, 86], ft: [128, F], ft2: [70, F], kb: 1, kb2: 1, eb: -1 }) },
    { props: [{ t: 'chair', x: 40, y: 86, w: 32 }], a: pose({ sh: [100, 36], hip: [98, 68], ha: [99, 70], ft: [118, F], ft2: [66, 86], kb: 1, kb2: 1, eb: -1 }), b: pose({ sh: [98, 56], hip: [94, 88], ha: [97, 90], ft: [118, F], ft2: [66, 86], kb: 1, kb2: 1, eb: -1 }) },
    { a: squat(), b: stand({ sh: [100, 26], hip: [100, 58], ft: [100, 100], ha: [110, 4], eb: 1 }) },
    { props: [{ t: 'post', x: 150 }], a: stand({ ha: [148, 60], eb: 1, ft2: [122, 104] }), b: pose({ sh: [98, 62], hip: [84, 90], ha: [148, 66], ft: [100, F], ft2: [128, 88], kb: 1, eb: 1 }) },
    { a: stand({ ft2: [122, 104] }), b: pose({ sh: [98, 62], hip: [84, 90], ha: [128, 62], ft: [100, F], ft2: [128, 88], kb: 1, eb: -1 }) },
  ],
  hinge: [
    { a: pose({ sh: [54, 108], hip: [88, 108], ha: [72, F], ft: [126, F], kb: -1, head: [40, 106] }), b: pose({ sh: [54, 108], hip: [84, 90], ha: [72, F], ft: [126, F], kb: -1, head: [40, 106] }) },
    { a: pose({ sh: [54, 108], hip: [88, 108], ha: [72, F], ft: [126, F], kb: -1, ft2: [128, 96], head: [40, 106] }), b: pose({ sh: [54, 108], hip: [84, 90], ha: [72, F], ft: [126, F], kb: -1, ft2: [124, 78], head: [40, 106] }) },
    { props: [{ t: 'chair', x: 24, y: 86, w: 36 }], a: pose({ sh: [58, 86], hip: [86, 104], ha: [70, 108], ft: [128, F], kb: -1, ft2: [124, 92], head: [46, 82] }), b: pose({ sh: [58, 86], hip: [90, 84], ha: [70, 108], ft: [128, F], kb: -1, ft2: [130, 76], head: [46, 82] }) },
    { a: stand({ ft2: [98, F] }), b: pose({ sh: [130, 66], hip: [100, 70], ha: [130, 100], ft: [100, F], ft2: [58, 76], kb: 1, kb2: 1, eb: 1, head: [144, 64] }) },
    { a: nordic(0), b: nordic(48) },
  ],
  core: [
    { a: pose({ sh: [112, 95], hip: [72, 103], ha: [134, F], ft: [36, F], eb: -1, kb: -1 }), b: null },
    { a: pose({ sh: [74, 98], hip: [100, 108], ha: [112, 88], ft: [118, 92], kb: -1, eb: 1, head: [62, 92] }), b: null },
    { a: pose({ sh: [74, 98], hip: [100, 108], ha: [42, 88], ft: [142, 98], kb: -1, eb: 1, head: [62, 92] }), b: null },
    { a: pose({ sh: [58, 108], hip: [90, 108], ha: [74, F], ft: [134, 106], kb: -1, head: [44, 108] }), b: pose({ sh: [58, 108], hip: [90, 108], ha: [74, F], ft: [92, 64], kb: -1, head: [44, 108] }) },
    { props: [{ t: 'block', x: 92, y: 100, w: 16 }], a: pose({ sh: [100, 64], hip: [100, 96], ha: [100, 100], ft: [124, 92], kb: -1, eb: 1 }), b: null },
    { props: [{ t: 'block', x: 92, y: 100, w: 16 }], a: pose({ sh: [100, 64], hip: [100, 96], ha: [100, 100], ft: [144, 96], kb: -1, eb: 1 }), b: null },
  ],
  side: [
    { a: sidePlank({ pivot: [86, F], ft: [66, F] }), b: null },
    { a: sidePlank(), b: null },
    { a: sidePlank(), b: sidePlank({ hip: [100, 108] }) },
    { a: sidePlank({ ft2: [66, 86] }), b: null },
  ],
  hand: [
    { a: pike([76, F], 66, [132, F], 34), b: pike([76, F], 66, [132, F], 15) },
    { props: [{ t: 'chair', x: 40, y: 84, w: 34 }], a: pike([58, 84], 52, [128, F], 34), b: pike([58, 84], 52, [128, F], 15) },
    { props: [{ t: 'wall', x: 178 }], a: pose({ sh: [160, 78], hip: [166, 46], ha: [158, F], ft: [174, 4], eb: 1, kb: 1, head: [156, 92] }), b: null },
    { props: [{ t: 'wall', x: 178 }], a: pose({ sh: [160, 78], hip: [166, 46], ha: [158, F], ft: [174, 4], eb: 1, kb: 1, head: [156, 92] }), b: pose({ sh: [154, 97], hip: [162, 66], ha: [158, F], ft: [172, 24], eb: -1, kb: 1, head: [148, 107] }) },
    { a: pose({ sh: [110, 78], hip: [110, 46], ha: [110, F], ft: [112, 4], eb: 1, kb: 1, head: [108, 92] }), b: null },
  ],
};

export function figureFor(pathId, idx) {
  const f = FIGS[pathId]?.[idx];
  if (!f) return null;
  return { props: f.props || [], noFloor: !!f.noFloor, a: f.a, b: f.b || f.a, still: !f.b };
}

const r1 = (n) => Math.round(n * 10) / 10;

function propSvg(p) {
  switch (p.t) {
    case 'wall': return `<line x1="${p.x}" y1="0" x2="${p.x}" y2="${F}"/>`;
    case 'post': return `<line x1="${p.x}" y1="8" x2="${p.x}" y2="${F}"/>`;
    case 'door': return `<rect x="${p.x}" y="8" width="10" height="${F - 8}" rx="1"/><circle cx="${p.x + 2}" cy="60" r="1.6"/>`;
    case 'table': return `<line x1="${p.x1}" y1="${p.y}" x2="${p.x2}" y2="${p.y}"/><line x1="${p.x1 + 4}" y1="${p.y}" x2="${p.x1 + 4}" y2="${F}"/><line x1="${p.x2 - 4}" y1="${p.y}" x2="${p.x2 - 4}" y2="${F}"/>`;
    case 'chair': return `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${F - p.y}" rx="2"/>`;
    case 'block': return `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${F - p.y}" rx="2"/>`;
    case 'bar': return `<line x1="${p.x1}" y1="${p.y}" x2="${p.x2}" y2="${p.y}"/><line x1="${p.x1}" y1="${p.y}" x2="${p.x1}" y2="${VIEW.h}"/><line x1="${p.x2}" y1="${p.y}" x2="${p.x2}" y2="${VIEW.h}"/>`;
    case 'bars': return `<line x1="${p.x1}" y1="${p.y}" x2="${p.x2}" y2="${p.y}"/><line x1="${p.x1 + 4}" y1="${p.y}" x2="${p.x1 + 4}" y2="${F}"/><line x1="${p.x2 - 4}" y1="${p.y}" x2="${p.x2 - 4}" y2="${F}"/>`;
    default: return '';
  }
}

const SPLINE = 'calcMode="spline" keyTimes="0;0.5;1" keySplines="0.45 0 0.55 1;0.45 0 0.55 1"';
const anim = (attr, a, b, dur) => `<animate attributeName="${attr}" values="${r1(a)};${r1(b)};${r1(a)}" dur="${dur}s" repeatCount="indefinite" ${SPLINE}/>`;

function lineSvg(f, p, q, cls, dur) {
  const A1 = f.a[p], A2 = f.a[q], B1 = f.b[p], B2 = f.b[q];
  const moves = !f.still;
  const inner = moves
    ? anim('x1', A1[0], B1[0], dur) + anim('y1', A1[1], B1[1], dur) + anim('x2', A2[0], B2[0], dur) + anim('y2', A2[1], B2[1], dur)
    : '';
  return `<line class="${cls}" x1="${r1(A1[0])}" y1="${r1(A1[1])}" x2="${r1(A2[0])}" y2="${r1(A2[1])}">${inner}</line>`;
}

/** Fertiges SVG für eine Stufe ('' wenn unbekannt). */
export function figureSvg(pathId, idx, { dur = 2.6, label = '', at = null } = {}) {
  let f = figureFor(pathId, idx);
  if (!f) return '';
  // at: 'a' oder 'b' zeigt eine Haltung unbewegt (Vorschau, Tests).
  if (at) f = { ...f, a: f[at], b: f[at], still: true };
  const bones = [];
  if (f.a.ft2) bones.push(['hip', 'kn2', 'far'], ['kn2', 'ft2', 'far']);
  if (f.a.ha2) bones.push(['sh', 'el2', 'far'], ['el2', 'ha2', 'far']);
  bones.push(['sh', 'hip', 'body'], ['hip', 'kn', 'body'], ['kn', 'ft', 'body'], ['sh', 'el', 'body'], ['el', 'ha', 'body']);
  const h = f.a.head, hb = f.b.head;
  const head = `<circle class="head" cx="${r1(h[0])}" cy="${r1(h[1])}" r="7">${f.still ? '' : anim('cx', h[0], hb[0], dur) + anim('cy', h[1], hb[1], dur)}</circle>`;
  const neck = lineSvg(f, 'sh', 'head', 'body', dur);
  return `<svg class="fig" viewBox="0 0 ${VIEW.w} ${VIEW.h}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">`
    + `<g class="props">${f.noFloor ? '' : `<line x1="4" y1="${F}" x2="${VIEW.w - 4}" y2="${F}"/>`}${f.props.map(propSvg).join('')}</g>`
    + `<g class="man">${bones.map(([p, q, c]) => lineSvg(f, p, q, c, dur)).join('')}${neck}${head}</g></svg>`;
}
