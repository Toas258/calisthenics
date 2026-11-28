# Calisthenics

Eine private Trainings-App für Übungen mit dem eigenen Körpergewicht. Sie eignet sich für kurze Einheiten zwischendurch und zeigt, wie du stärker wirst. Sie läuft als Web-App auf dem iPhone und am PC, funktioniert offline und speichert alles nur auf deinem Gerät.

## So funktioniert es

1. **Heute:** Wähle, wie viel Zeit du hast:
   - **5 Minuten** („Mal eben“)
   - **10, 20 oder 30 Minuten**
   - Dazu einen Schwerpunkt: Ganzkörper, Oberkörper oder Beine & Rumpf.

   Die App stellt das Training passend zusammen und wechselt die Übungen von Mal zu Mal. Der Ring zeigt dein Wochenziel, die Flamme zeigt, wie viele Tage am Stück du trainiert hast.
2. **Training:** Pro Satz siehst du die Übung, eine kurze Anleitung und den Zielbereich, zum Beispiel 8–20.
   - Du trägst ein, wie viele Wiederholungen du geschafft hast.
   - Bei Halte-Übungen startest du die Stoppuhr.
   - Danach läuft die Pause mit einem Ton am Ende.
   - „Leichter“ und „Schwerer“ wechseln die Stufe sofort, „Übung überspringen“ springt zur nächsten Übung.
   - Der Bildschirm bleibt während des Trainings an.
3. **Übungen:** Neun Übungsreihen, jede mit 4–8 Stufen von leicht bis schwer:
   - Liegestütz, Klimmzug, Rudern, Dips, Kniebeuge
   - Po & Beinrückseite
   - Rumpf, seitlicher Rumpf
   - Handstand

   Zu jeder Stufe gibt es eine Anleitung und Technik-Tipps. Wenn du in mindestens 2 Sätzen jeweils die obere Zahl schaffst, steigst du automatisch eine Stufe auf. War eine Stufe viel zu schwer, schlägt die App eine leichtere vor. Du kannst jede Stufe auch selbst wählen.
4. **Fortschritt:**
   - Trainings, Wiederholungen, Haltezeit und Minuten insgesamt
   - ein Kalender der letzten 12 Wochen
   - Wiederholungen pro Woche
   - deine aktuelle Stufe mit Rekord pro Übung
   - der Verlauf aller Trainings
5. **Einstellungen** (Zahnrad):
   - Ausstattung: Klimmzugstange, Barren oder Stühle für Dips. Ohne Stange gibt es Rudern am Tisch oder an der Tür.
   - Wochenziel
   - Ton und Vibration
   - Sicherung als Datei

## Auf dem iPhone installieren

1. Öffne **https://toas258.github.io/calisthenics/** in **Safari**.
2. Tippe auf **Teilen** und dann auf **„Zum Home-Bildschirm“**.
3. Starte „Calisthenics“ vom Home-Bildschirm. Ab jetzt funktioniert die App auch offline.

## Sicherung

Unter **Einstellungen → Sicherung** exportierst du deine Daten als JSON-Datei und importierst sie wieder, zum Beispiel auf einem anderen Gerät.

## Entwicklung

```
npm test                    # Unit-Tests (Node 20+, keine Abhängigkeiten)
node scripts/serve.js       # lokal unter http://localhost:5173
node scripts/make-icons.js  # Icons neu erzeugen
```

## Hinweise

- Die Stufen folgen dem Prinzip der progressiven Überlastung: Erst die Wiederholungen steigern, dann zur schwereren Variante wechseln.
- Wärm dich vor längeren Einheiten auf. Ab 10 Minuten ist das Aufwärmen automatisch dabei.
- Bei Schmerzen abbrechen und eine leichtere Stufe wählen.
