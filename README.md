# Wecker

Ein privater Wecker, der dich am Ende eines Schlafzyklus weckt statt mitten im Tiefschlaf. Er läuft als Web-App auf dem iPhone und auf dem Mini-PC, funktioniert offline und speichert alles nur auf deinem Gerät.

## So funktioniert es

Die App hat vier Bereiche unten. Die Einstellungen öffnest du über das Zahnrad oben rechts.

1. **Heute:**
   - **Schlaf-Tagebuch** am Morgen:
     - wann du ins Bett gegangen und aufgestanden bist,
     - wie schnell du eingeschlafen bist,
     - wie oft und wie lange du nachts wach warst,
     - wie fit du bist,
     - ob es gestern etwas Besonderes gab, zum Beispiel „Kaffee nach 14 Uhr“, „Sport“ oder „Anderer Schlafort“.
   - **Sonne und Wetter**: Sonnenauf- und -untergang werden offline aus deinem Standort berechnet. Das Wetter kommt von Open-Meteo, mit dem Standort auf etwa 1 km gerundet.
   - **Energie-Kurve** für heute (Schätzung), Schlafschuld, ideale Bettzeit, nächster Wecker.
2. **Wecker:**
   - Die Schlafuhr zeigt den Bogen von Bett bis Wecken mit den Zyklusgrenzen.
   - Die App schlägt die beste Weckzeit am Ende eines Zyklus vor. Im **Wochenplan** legst du übliche Aufstehzeiten fest.
   - **„Wecker stellen“** speichert den Plan und zeigt die Zeit groß an, Den iPhone-Wecker stellst du dann selbst in der Uhr-App – oder per Knopf **„Mit Kurzbefehl stellen“**.
   - Wenn du willst, erledigt das ein Kurzbefehl automatisch. Er ist optional und wird unten erklärt.
3. **Einschlafen:**
   - Geräusche: Regen, Meer, Rauschen, Lagerfeuer und White Noise, in Stereo und mit Timer.
   - Eine Atemübung (4 s ein, 6 s aus).
   - Der **Nacht-Modus**, auf Wunsch **mit Aufnahme**.
4. **Statistik:**
   - Schlafdauer, Schlafschuld, **Schlafeffizienz** (Schlaf geteilt durch die Zeit im Bett, Ziel über 85 %) und **Regelmäßigkeit** (0–100).
   - Ein **Wochenbericht** im Vergleich zur Vorwoche.
   - **„Was deinen Schlaf beeinflusst“**: die Wirkung jeder Notiz auf Fitness und Effizienz, sobald sie in 3 Nächten vorkommt.
   - **Aufgenommene Nächte** mit Lautstärke-Kurve, Schnarchen, Geräuschen, Unruhe und Ausschnitten zum Anhören.
5. **Lernen:** Aus den Morgen-Rückmeldungen lernt die App deine Einschlafdauer und deine Zykluslänge (80–110 Minuten).
6. **Nacht-Modus** (iPhone und Mini-PC): Die App bleibt offen, das Handy liegt am Ladekabel.
   - Vor der Weckzeit wird der Bildschirm langsam hell wie ein Sonnenaufgang.
   - Dann spielt dein **Weckklang**: Klangschale, Glockenspiel, Vogelmorgen, Harfe, sanfte Wellen oder **eigene Musik**. Er wird über 3 Minuten lauter.
   - Mit Aufnahme erkennt die App Schnarchen, Geräusche und Unruhe. Bist du kurz vor dem Wecker unruhig, also eher im leichten Schlaf, weckt sie bis zu 20 Minuten früher.
   - Das ist eine Schätzung über Geräusche, keine Messung der Schlafphasen.
   - Auf dem iPhone: „Automatische Sperre“ auf „Nie“ stellen und zur Sicherheit zusätzlich einen Wecker in der Uhr-App auf die späteste Zeit stellen.

## Auf dem iPhone installieren

1. Öffne **https://toas258.github.io/wecker/** in **Safari**.
2. Tippe auf **Teilen** und dann auf **„Zum Home-Bildschirm“**.
3. Starte „Wecker“ vom Home-Bildschirm. Ab jetzt funktioniert die App auch offline.

## Kurzbefehl einrichten (optional)

Der Kurzbefehl ist nicht nötig. Er trägt die Weckzeit nur automatisch in die Uhr-App ein, damit du sie nicht abtippen musst. Wenn du ihn nutzen willst, schalte ihn in den Einstellungen unter „Kurzbefehl verwenden“ ein.


1. Öffne die **Kurzbefehle**-App und tippe auf **+**.
2. Nenne den Kurzbefehl genau **Wecker stellen**. Den Namen kannst du in den Einstellungen der App ändern.
3. Füge die Aktion **„Wecker suchen“** hinzu, mit dem Filter **Beschreibung ist Schlafzyklus**.
4. Füge direkt darunter **„Wecker löschen“** hinzu. Dort muss das blaue **Wecker** stehen (das Ergebnis der Suche), kein fester Wecker aus der Liste. Alle Aktionen gehören in **denselben** Kurzbefehl.
5. Füge darunter **„Neuer Wecker“** hinzu. Tippe auf die Uhrzeit und wähle **„Kurzbefehleingabe“**. Als Name trägst du **Schlafzyklus** ein.
6. Oben erscheint dann automatisch „… von Nirgendwo erhalten“. Das bleibt so; **Text** muss angehakt sein.
7. Schalte in der App unter Einstellungen **„Kurzbefehl verwenden“** ein, tippe auf „Wecker stellen“ und erlaube die Anfrage von iOS. In der Uhr-App sollte genau ein Wecker „Schlafzyklus“ stehen.
8. Damit iOS beim Löschen nicht jedes Mal nachfragt: iPhone-Einstellungen → Apps → Kurzbefehle → Erweitert → **„Löschen ohne Bestätigung erlauben“**.

Mit ▶ in der Kurzbefehle-App kannst du nicht testen, weil dabei keine Uhrzeit mitkommt.

Die Namen der Aktionen können je nach iOS-Version leicht abweichen. Gib in der Aktionssuche einfach „Wecker“ ein.

## Erinnerung „Zeit fürs Bett“ (optional)

Ohne Server kann die App keine Mitteilungen schicken. Stattdessen richtest du in Kurzbefehle eine Automation ein:

1. Öffne **Automation** und tippe auf **+**.
2. Wähle **Tageszeit**, zum Beispiel 22:30, täglich, und **Sofort ausführen**.
3. Füge die Aktion **„Mitteilung anzeigen“** mit dem Text „Zeit fürs Bett“ hinzu.
4. Optional: Füge danach **„URL öffnen“** mit https://toas258.github.io/wecker/ hinzu.

## Auf dem Mini-PC

1. Öffne https://toas258.github.io/wecker/ in Chrome oder Edge.
2. Installiere die App über das Installieren-Symbol in der Adressleiste.
3. Wähle unter **Wecker** die Zeit aus und tippe auf **„Nacht-Modus mit dieser Zeit starten“**. Der Lautsprecher muss an sein.


## Sicherung

Unter **Einstellungen → Sicherung** kannst du deine Daten als JSON-Datei exportieren und wieder importieren, zum Beispiel um sie vom iPhone auf den Mini-PC zu übertragen.

## Entwicklung

```
npm test            # Unit-Tests (Node 20+, keine Abhängigkeiten)
node scripts/serve.js   # lokal unter http://localhost:5173
node scripts/make-icons.js  # Icons neu erzeugen
```

## Wissenschaftlicher Hintergrund (Kurzfassung)

- Ein Schlafzyklus dauert im Schnitt etwa 90 Minuten, ist aber von Person zu Person verschieden. Deshalb lernt die App deine Zykluslänge.
- Wer aus dem Tiefschlaf geweckt wird, ist länger benommen (Schlafträgheit, Tassi & Muzet 2000).
- Regelmäßige Aufstehzeiten und Tageslicht am Morgen stabilisieren die innere Uhr (Phillips et al. 2017, Blume et al. 2019).
- Licht, das langsam heller wird (Sonnenaufgang), und ein Ton, der langsam lauter wird, wecken sanfter als ein plötzlicher, lauter Ton.
- Die Energie-Kurve ist eine vereinfachte Version des Zwei-Prozess-Modells (Borbély 1982). Schlafschuld dämpft die Hochs.
- Langsames Atmen mit etwa 6 Atemzügen pro Minute beruhigt messbar.
- Grenzen: Die Weckzeit wird berechnet, nicht gemessen. Auch Apps, die mit Sensoren messen, schätzen die Schlafphase nur grob.
