# Wecker

Ein privater Wecker, der dich am Ende eines Schlafzyklus weckt statt mitten im Tiefschlaf. Er läuft als Web-App auf dem iPhone und auf dem Mini-PC, funktioniert offline und speichert alles nur auf deinem Gerät.

## So funktioniert es

1. **Abends:** Gib ein, wann du spätestens aufstehen musst. Die App rechnet mit deiner Einschlafdauer und deiner Zykluslänge und schlägt die beste Weckzeit vor, dazu zwei frühere Alternativen.
2. **„Wecker stellen“:** Die App öffnet den Kurzbefehl, und der Kurzbefehl stellt einen normalen iPhone-Wecker. Danach kannst du die App schließen, YouTube schauen und so weiter. Der iPhone-Wecker klingelt auf jeden Fall.
3. **Morgens:** Beim ersten Öffnen fragt die App kurz, wie fit du bist und wie schnell du eingeschlafen bist. Daraus lernt sie deine Einschlafdauer und deine Zykluslänge (80–110 Minuten).
4. **Überblick:** Schlafdauer, Schlafschuld, wie stark deine Aufstehzeit schwankt, Social Jetlag und die letzten 30 Nächte.
5. **Nacht-Modus (optional):** Wenn das Gerät offen bleibt (Mini-PC, iPhone am Ladekabel), bleibt der Bildschirm an. Er wird vor der Weckzeit langsam hell wie ein Sonnenaufgang, dann beginnt ein leiser Ton, der über 3 Minuten lauter wird. Schlummern geht höchstens 2-mal.

## Auf dem iPhone installieren

1. Öffne **https://toas258.github.io/wecker/** in **Safari**.
2. Tippe auf **Teilen** und dann auf **„Zum Home-Bildschirm“**.
3. Starte „Wecker“ vom Home-Bildschirm. Ab jetzt funktioniert die App auch offline.

## Kurzbefehl einrichten (einmalig)

1. Öffne die **Kurzbefehle**-App und tippe auf **+**.
2. Nenne den Kurzbefehl genau **Wecker stellen**. Den Namen kannst du in den Einstellungen der App ändern.
3. **Alte Wecker ausschalten** (damit beim Neu-Planen nicht der alte klingelt): Füge die Aktion **„Alle Wecker abrufen“** hinzu, mit dem Filter **Bezeichnung ist Schlafzyklus**.
4. Darunter **„Mit jedem wiederholen“** und darin **„Wecker umschalten“**: **Wiederholungsobjekt** → **Aus**.
5. Nach der Wiederholung: Aktion **„Wecker erstellen“**. Tippe auf die Uhrzeit, wähle **„Kurzbefehleingabe“** und als Bezeichnung **Schlafzyklus**.
6. Öffne die Details des Kurzbefehls (ⓘ) und stelle **„Eingabe empfangen“** auf **Text**.
7. Tippe einmal in der App auf „Wecker stellen“ und erlaube die Anfrage von iOS. Prüfe danach in der Uhr-App, ob der Wecker zur richtigen Zeit an ist.

Die Namen der Aktionen können je nach iOS-Version leicht abweichen. Gib in der Aktionssuche einfach „Wecker“ ein.

## Auf dem Mini-PC

Öffne https://toas258.github.io/wecker/ in Chrome oder Edge und installiere die App über das Installieren-Symbol in der Adressleiste. Wähle unter **Planen** die Zeit aus und tippe auf **„Stattdessen Nacht-Modus mit dieser Zeit“**. Der Lautsprecher muss an sein. Auf dem iPhone ist dieser Knopf ausgeblendet, denn dort klingelt nur der iPhone-Wecker sicher.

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
- Licht wird langsam heller (Sonnenaufgang) und der Ton wird langsam lauter: Das weckt sanfter als ein plötzlicher, lauter Ton.
- Grenzen: Die Weckzeit wird berechnet, nicht gemessen. Auch Apps, die mit Sensoren messen, schätzen die Schlafphase nur grob.
