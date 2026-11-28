// Übungskatalog: Jede Linie ist eine Progression von leicht nach schwer.
// Eine Stufe gilt als geschafft, wenn mindestens 2 Sätze jeweils das Ziel (goal) erreichen.
const R = (name, min, goal, how, cues, sets = 3) => ({ name, type: 'reps', min, goal, sets, how, cues });
const H = (name, min, goal, how, cues, sets = 3) => ({ name, type: 'hold', min, goal, sets, how, cues });

export const PATHS = [
  {
    id: 'push', name: 'Liegestütz', area: 'oben', needs: null, muscles: 'Brust, Schultern, Trizeps',
    levels: [
      R('Wand-Liegestütz', 10, 25, 'Hände schulterbreit an die Wand, Körper gerade, Brust zur Wand und zurück.', ['Körper bleibt ein Brett', 'Ellbogen etwa 45° vom Körper']),
      R('Schräge Liegestütz', 8, 20, 'Hände auf Tisch, Bank oder Sofalehne. Je niedriger, desto schwerer.', ['Po nicht hängen lassen', 'Brust bis an die Kante']),
      R('Knie-Liegestütz', 8, 20, 'Auf den Knien, Hüfte gestreckt, Brust bis knapp über den Boden.', ['Linie von Knie bis Kopf', 'Ganz nach unten gehen']),
      R('Liegestütz', 5, 15, 'Klassisch: Hände unter den Schultern, Brust berührt fast den Boden.', ['Bauch und Po anspannen', 'Oben Arme ganz strecken']),
      R('Enge Liegestütz', 5, 15, 'Hände eng unter der Brust, Ellbogen streifen den Körper.', ['Mehr Trizeps', 'Langsam ablassen']),
      R('Füße-erhöht-Liegestütz', 5, 15, 'Füße auf Stuhl oder Bett, Hände am Boden.', ['Mehr Schulter', 'Hüfte nicht abknicken']),
      R('Archer-Liegestütz', 3, 8, 'Hände sehr breit, zu einer Seite absenken, anderer Arm bleibt gestreckt. Wiederholungen pro Seite.', ['Gewicht auf den beugenden Arm', 'Pro Seite zählen']),
      R('Pseudo-Planche-Liegestütz', 3, 10, 'Hände auf Hüfthöhe, Finger nach außen, Schultern weit vor den Händen.', ['Schultern vorlehnen', 'Arme bleiben nah am Körper']),
    ],
  },
  {
    id: 'pull', name: 'Klimmzug', area: 'oben', needs: 'bar', muscles: 'Rücken, Bizeps, Griff',
    levels: [
      H('Totes Hängen', 15, 45, 'An der Stange hängen, Arme gestreckt, Schultern locker.', ['Griff fest', 'Ruhig atmen']),
      R('Schulterblatt-Züge', 6, 15, 'Im Hang nur die Schulterblätter nach unten ziehen, Arme bleiben gestreckt.', ['Brust leicht nach vorn', 'Kurz halten']),
      R('Negative Klimmzüge', 3, 8, 'Mit Sprung oder Stuhl nach oben, dann 3–5 s langsam ablassen.', ['So langsam wie möglich', 'Ganz bis unten']),
      R('Klimmzug Untergriff', 3, 8, 'Handflächen zu dir, Kinn über die Stange.', ['Ohne Schwung', 'Unten Arme strecken']),
      R('Klimmzug', 3, 10, 'Obergriff schulterbreit, Kinn über die Stange.', ['Brust zur Stange', 'Kontrolliert ablassen']),
      R('Breiter Klimmzug', 3, 10, 'Griff deutlich breiter als die Schultern.', ['Ellbogen nach unten ziehen', 'Kein Schwung']),
      R('Archer-Klimmzug', 2, 6, 'Zu einer Hand ziehen, der andere Arm hilft gestreckt mit. Wiederholungen pro Seite.', ['Pro Seite zählen', 'Gerader Körper']),
    ],
  },
  {
    id: 'row', name: 'Rudern', area: 'oben', needs: null, muscles: 'Rücken, Bizeps',
    levels: [
      R('Handtuch-Rudern an der Tür', 8, 20, 'Handtuch um beide Türklinken (Tür zu!), nach hinten lehnen und heranziehen.', ['Tür muss sicher geschlossen sein', 'Schulterblätter zusammen']),
      R('Tisch-Rudern, Knie gebeugt', 6, 15, 'Unter einen stabilen Tisch legen, an der Kante greifen, Brust zur Kante ziehen.', ['Nur sehr stabiler Tisch', 'Hüfte gestreckt']),
      R('Tisch-Rudern, Beine gestreckt', 6, 15, 'Wie vorher, aber Beine lang, nur Fersen am Boden.', ['Körper ein Brett', 'Oben kurz halten']),
      R('Tisch-Rudern, Füße erhöht', 5, 12, 'Füße auf einem Stuhl, Körper waagerecht.', ['Langsam ablassen', 'Kein Hohlkreuz']),
      R('Einarmiges Tisch-Rudern', 3, 8, 'Wie vorher mit einem Arm. Wiederholungen pro Seite.', ['Nicht verdrehen', 'Pro Seite zählen']),
    ],
  },
  {
    id: 'dips', name: 'Dips', area: 'oben', needs: 'dips', muscles: 'Trizeps, Brust, Schultern',
    levels: [
      R('Bank-Dips, Knie gebeugt', 8, 20, 'Hände hinter dir auf Stuhl oder Bank, Po davor, absenken und hochdrücken.', ['Schultern weg von den Ohren', 'Ellbogen nach hinten']),
      R('Bank-Dips, Beine gestreckt', 8, 20, 'Wie vorher, Beine lang.', ['Rücken nah an der Kante', 'Nicht zu tief bei Schulterschmerz']),
      H('Stütz halten', 10, 30, 'Zwischen zwei stabilen Stühlen oder am Barren mit gestreckten Armen halten.', ['Schultern nach unten drücken', 'Körper ruhig']),
      R('Negative Dips', 3, 8, 'Oben im Stütz starten, 3–5 s absenken, mit den Füßen wieder hoch.', ['Langsam', 'Oberarm bis waagerecht']),
      R('Dips', 3, 12, 'Am Barren oder zwischen zwei Stühlen absenken bis Oberarm waagerecht, hochdrücken.', ['Leicht nach vorn lehnen', 'Oben Arme strecken']),
    ],
  },
  {
    id: 'legs', name: 'Kniebeuge', area: 'unten', needs: null, muscles: 'Oberschenkel, Po',
    levels: [
      R('Kniebeuge mit Halt', 10, 25, 'An Türrahmen oder Tisch festhalten und tief in die Hocke gehen.', ['Fersen bleiben am Boden', 'Knie zeigen über die Zehen']),
      R('Kniebeuge', 10, 30, 'Füße schulterbreit, Po nach hinten unten, so tief es sauber geht.', ['Rücken gerade', 'Durch die Fersen hochdrücken']),
      R('Ausfallschritte', 8, 16, 'Großer Schritt nach vorn, hinteres Knie Richtung Boden. Wiederholungen pro Bein.', ['Oberkörper aufrecht', 'Pro Bein zählen']),
      R('Bulgarische Kniebeuge', 6, 15, 'Hinterer Fuß auf Stuhl oder Bett, vorderes Bein beugen. Pro Bein.', ['Vorderes Knie stabil', 'Tief gehen']),
      R('Sprung-Kniebeuge', 8, 20, 'Aus der Hocke explosiv hochspringen, weich landen.', ['Leise landen', 'Sofort in die nächste']),
      R('Pistol mit Halt', 3, 10, 'Einbeinige Kniebeuge, an Türrahmen festhalten. Pro Bein.', ['Freies Bein nach vorn', 'Ferse am Boden']),
      R('Pistol Squat', 2, 8, 'Einbeinige Kniebeuge ohne Halt. Pro Bein.', ['Arme nach vorn zum Ausgleich', 'Kontrolliert runter']),
    ],
  },
  {
    id: 'hinge', name: 'Po & Beinrückseite', area: 'unten', needs: null, muscles: 'Po, hinterer Oberschenkel',
    levels: [
      R('Glute Bridge', 12, 25, 'Auf dem Rücken, Füße aufgestellt, Hüfte hochdrücken.', ['Oben Po fest anspannen', 'Nicht ins Hohlkreuz']),
      R('Einbeinige Glute Bridge', 8, 15, 'Wie vorher, ein Bein gestreckt in der Luft. Pro Bein.', ['Becken bleibt gerade', 'Pro Bein zählen']),
      R('Schulterbrücke, Schultern erhöht', 8, 15, 'Schultern auf Sofa oder Bett, einbeinig Hüfte hochdrücken (Hip Thrust). Pro Bein.', ['Kinn zur Brust', 'Oben kurz halten']),
      R('Rumänisches Kreuzheben einbeinig', 6, 12, 'Auf einem Bein, Oberkörper nach vorn kippen, anderes Bein nach hinten. Pro Bein.', ['Rücken gerade', 'Hüfte bleibt waagerecht']),
      R('Nordic Curl negativ', 3, 8, 'Knien, Fersen unter Sofa klemmen, Oberkörper langsam nach vorn sinken lassen, mit Händen abfangen.', ['So langsam wie möglich', 'Hüfte gestreckt']),
    ],
  },
  {
    id: 'core', name: 'Rumpf', area: 'rumpf', needs: null, muscles: 'Bauch, unterer Rücken',
    levels: [
      H('Unterarmstütz', 20, 60, 'Auf Unterarmen und Zehen, Körper gerade.', ['Po anspannen', 'Bauchnabel einziehen']),
      H('Hollow Hold gehockt', 15, 40, 'Rückenlage, Knie zur Brust, Schultern und Füße knapp über dem Boden.', ['Unterer Rücken am Boden', 'Ruhig atmen']),
      H('Hollow Hold', 15, 45, 'Wie vorher mit gestreckten Beinen und Armen über dem Kopf.', ['Rücken bleibt am Boden', 'Beine höher = leichter']),
      R('Beinheben liegend', 8, 20, 'Rückenlage, gestreckte Beine langsam heben und senken.', ['Rücken am Boden', 'Beine nicht ablegen']),
      H('L-Sitz gehockt', 5, 20, 'Hände neben der Hüfte auf Boden oder Stühlen, Po und Füße abheben, Knie angezogen.', ['Schultern nach unten drücken', 'Arme gestreckt']),
      H('L-Sitz', 5, 20, 'Wie vorher mit gestreckten Beinen.', ['Beine waagerecht', 'Zehen strecken']),
    ],
  },
  {
    id: 'side', name: 'Seitlicher Rumpf', area: 'rumpf', needs: null, muscles: 'Seitliche Bauchmuskeln',
    levels: [
      H('Seitstütz auf den Knien', 15, 40, 'Seitlich auf Unterarm und Knie, Hüfte hoch. Zeit pro Seite.', ['Gerade Linie', 'Pro Seite']),
      H('Seitstütz', 15, 45, 'Seitlich auf Unterarm und Füßen. Zeit pro Seite.', ['Hüfte nicht absacken', 'Pro Seite']),
      R('Seitstütz mit Hüftheben', 8, 15, 'Im Seitstütz Hüfte senken und heben. Pro Seite.', ['Langsam', 'Pro Seite zählen']),
      H('Seitstütz, Bein gehoben', 10, 30, 'Im Seitstütz das obere Bein anheben. Pro Seite.', ['Ruhig bleiben', 'Pro Seite']),
    ],
  },
  {
    id: 'hand', name: 'Handstand', area: 'oben', needs: null, muscles: 'Schultern, Gleichgewicht',
    levels: [
      R('Pike-Liegestütz', 5, 15, 'Hüfte hoch wie ein umgedrehtes V, Kopf zwischen die Hände absenken.', ['Gewicht über die Hände', 'Ellbogen nach hinten']),
      R('Pike-Liegestütz, Füße erhöht', 4, 12, 'Wie vorher, Füße auf Stuhl oder Bett.', ['Hüfte über die Schultern', 'Kopf vor die Hände']),
      H('Wand-Handstand, Bauch zur Wand', 15, 45, 'Mit den Füßen die Wand hochlaufen, Hände nah an die Wand.', ['Arme durchdrücken', 'Ohren zwischen den Armen']),
      R('Negative Handstand-Liegestütz', 2, 6, 'Im Wand-Handstand langsam den Kopf zum Boden senken, dann herunterkommen.', ['Weiche Unterlage', 'Langsam absenken']),
      H('Freier Handstand üben', 5, 30, 'Gegen die Wand aufschwingen und kurz frei balancieren. Beste Zeit pro Versuch.', ['Über die Finger ausgleichen', 'Sicher abrollen üben']),
    ],
  },
];

export const WARMUP = [
  { name: 'Armkreisen', sec: 20 },
  { name: 'Schulterblätter zusammen und auseinander', sec: 20 },
  { name: 'Hüftkreisen', sec: 20 },
  { name: 'Katze-Kuh', sec: 20 },
  { name: 'Tiefe Hocke halten', sec: 20 },
  { name: 'Hampelmann', sec: 20 },
];

// Zum Abschluss: ruhig dehnen, je 30 Sekunden.
export const STRETCH = [
  { name: 'Brust an der Wand dehnen', sec: 30 },
  { name: 'Hüftbeuger im Ausfallschritt', sec: 30 },
  { name: 'Beinrückseite im Sitzen', sec: 30 },
  { name: 'Kindhaltung', sec: 30 },
];

/** Bei diesen Stufen zeigt das Gesicht zum Boden: Hier kann der Zähler (Kamera oder Nase) helfen. */
export const canCount = (pathId, levelIdx) => pathId === 'push' && levelIdx >= 2;

export const AREA_NAMES = { oben: 'Oberkörper', unten: 'Beine', rumpf: 'Rumpf' };
export const NEEDS_NAMES = { bar: 'Klimmzugstange', dips: 'Barren oder zwei stabile Stühle' };

/** Linien, die mit der vorhandenen Ausstattung gehen. Ohne Stange ersetzt Rudern den Klimmzug. */
export function availablePaths(equipment = {}) {
  return PATHS.filter((p) => {
    if (p.needs && !equipment[p.needs]) return false;
    if (p.id === 'row' && equipment.bar) return false;
    return true;
  });
}

export function getPath(id) {
  return PATHS.find((p) => p.id === id) || null;
}

export function clampLevel(path, idx) {
  const n = Number.isInteger(idx) ? idx : 0;
  return Math.max(0, Math.min(path.levels.length - 1, n));
}

export function targetText(level) {
  return `${level.sets} × ${level.min}–${level.goal}${level.type === 'hold' ? ' s' : ''}`;
}
