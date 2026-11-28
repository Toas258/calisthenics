// Kurze Hinweise aus der Schlafforschung, höchstens einer pro Tag.
export const TIPS = [
  { text: 'Geh nach dem Aufstehen möglichst bald ans Tageslicht. Das vertreibt die Morgen-Müdigkeit schneller und stellt deine innere Uhr.', source: 'Blume, Garbazza & Spitschan 2019, Somnologie' },
  { text: 'Die Benommenheit direkt nach dem Aufwachen ist normal (Schlafträgheit). Sie lässt meist nach 15–30 Minuten nach.', source: 'Tassi & Muzet 2000, Sleep Medicine Reviews' },
  { text: 'Eine ähnliche Aufstehzeit an allen Tagen – auch am Wochenende – hängt mit besserer Erholung und Stimmung zusammen.', source: 'Phillips et al. 2017, Scientific Reports' },
  { text: 'Helles Licht und Bildschirme spät am Abend verschieben das Einschlafen nach hinten. Die App rechnet deine gelernte Einschlafdauer schon mit ein.', source: 'Chang et al. 2015, PNAS' },
  { text: 'Koffein kann den Schlaf noch 6 Stunden später stören. Der letzte Kaffee also lieber am frühen Nachmittag.', source: 'Drake et al. 2013, Journal of Clinical Sleep Medicine' },
  { text: 'Ein kühles (etwa 16–19 °C), dunkles und ruhiges Schlafzimmer erleichtert den Tiefschlaf.', source: 'Okamoto-Mizuno & Mizuno 2012, Journal of Physiological Anthropology' },
  { text: 'Schlummern kostet echten Schlaf. Wenn überhaupt, dann kurz – deshalb ist es hier auf 2-mal begrenzt.', source: 'Sundelin et al. 2023, Journal of Sleep Research' },
  { text: 'Liegst du lange wach, steh kurz auf und mach etwas Ruhiges bei wenig Licht. Geh erst wieder ins Bett, wenn du müde bist.', source: 'Stimuluskontrolle nach Bootzin, Standard der Insomnie-Therapie (KVT-I)' },
];

export function tipForToday(today, lastTipDate) {
  if (lastTipDate === today) return null;
  const [y, m, d] = today.split('-').map(Number);
  const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  const index = dayNumber % TIPS.length;
  return { tip: TIPS[index], index };
}
