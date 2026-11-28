# Wecker

Ein privater Wecker, der dich am Ende eines Schlafzyklus weckt statt mitten im Tiefschlaf. Er läuft als Web-App auf dem iPhone und auf dem Mini-PC, funktioniert offline und speichert alles nur auf deinem Gerät.

## So funktioniert es

Die App hat vier Bereiche unten. Die Einstellungen öffnest du über das Zahnrad oben rechts.

1. **Heute:** Morgens fragt eine Karte kurz, wie fit du bist und wie schnell du eingeschlafen bist. Außerdem kannst du Schlafnotizen setzen, zum Beispiel „Kaffee spät“, „Sport“ oder „Alkohol“. Darunter siehst du:
   - deine **Energie-Kurve** für heute mit Morgen-Tief, Vormittags-Hoch, Mittagstief, Abend-Hoch und Bett-Fenster (die Kurve ist eine Schätzung),
   - die Schlafschuld,
   - die ideale Bettzeit,
   - den nächsten Wecker.
2. **Wecker:**
   - Die Schlafuhr zeigt den Bogen von Bett bis Wecken mit den Zyklusgrenzen.
   - Gib ein, wann du spätestens aufstehen musst. Die App schlägt die beste Weckzeit am Ende eines Zyklus vor, dazu frühere Alternativen.
   - Im **Wochenplan** legst du für jeden Wochentag eine übliche Aufstehzeit fest. Sie wird dann vorbelegt.
   - **„Wecker stellen“** öffnet den Kurzbefehl, und der stellt einen normalen iPhone-Wecker. Danach kannst du die App schließen und zum Beispiel YouTube schauen.
3. **Einschlafen:**
   - Geräusche (Regen, Meer, Rauschen) mit Timer,
   - eine Atemübung (4 s ein, 6 s aus),
   - der Nacht-Modus.
4. **Statistik:**
   - Schlafdauer,
   - Schlafschuld, die du zurücksetzen kannst,
   - wie stark deine Aufstehzeit schwankt,
   - Social Jetlag,
   - die letzten 30 Nächte,
   - **„Was deinen Schlaf beeinflusst“**: Sobald eine Notiz in 3 Nächten vorkommt, zeigt die App, wie sie sich auf deine Fitness auswirkt.
5. **Lernen:** Aus den Morgen-Rückmeldungen lernt die App deine Einschlafdauer und deine Zykluslänge (80–110 Minuten).
6. **Nacht-Modus (optional, nicht auf dem iPhone):** Das Gerät muss dafür offen bleiben, zum Beispiel der Mini-PC.
   - Der Bildschirm bleibt an.
   - Vor der Weckzeit wird er langsam hell wie ein Sonnenaufgang.
   - Dann beginnt ein leiser Ton, der über 3 Minuten lauter wird.
   - Schlummern geht höchstens 2-mal.

## Auf dem iPhone installieren

1. Öffne **https://toas258.github.io/wecker/** in **Safari**.
2. Tippe auf **Teilen** und dann auf **„Zum Home-Bildschirm“**.
3. Starte „Wecker“ vom Home-Bildschirm. Ab jetzt funktioniert die App auch offline.

## Kurzbefehl einrichten (einmalig)

1. Öffne die **Kurzbefehle**-App und tippe auf **+**.
2. Nenne den Kurzbefehl genau **Wecker stellen**. Den Namen kannst du in den Einstellungen der App ändern.
3. **Alte Wecker ausschalten**, damit beim Neu-Planen nicht der alte Wecker klingelt: Füge die Aktion **„Alle Wecker abrufen“** hinzu, mit dem Filter **Bezeichnung ist Schlafzyklus**.
4. Füge darunter **„Mit jedem wiederholen“** hinzu und darin **„Wecker umschalten“**: **Wiederholungsobjekt** → **Aus**.
5. Füge nach der Wiederholung die Aktion **„Wecker erstellen“** hinzu. Tippe auf die Uhrzeit und wähle **„Kurzbefehleingabe“**. Als Bezeichnung wählst du **Schlafzyklus**.
6. Öffne die Details des Kurzbefehls (ⓘ) und stelle **„Eingabe empfangen“** auf **Text**.
7. Tippe einmal in der App auf „Wecker stellen“ und erlaube die Anfrage von iOS. Prüfe danach in der Uhr-App, ob der Wecker zur richtigen Zeit an ist.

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
3. Wähle unter **Wecker** die Zeit aus und tippe auf **„Stattdessen Nacht-Modus mit dieser Zeit“**. Der Lautsprecher muss an sein.

Auf dem iPhone ist dieser Knopf ausgeblendet, denn dort klingelt nur der iPhone-Wecker sicher.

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
