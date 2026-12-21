# Gezeitenwerk

Ein eigenes Echtzeit-Strategiespiel für Browser und Handy. Moderner Krieg um 2005 in erfundenen Ländern: Die Küstenrepublik Halmark, das Bergbauland Varnholt und der Konzern Thalvor kämpfen auf trockengefallenem Meeresboden um Salz. In festem Takt kommt die Flut, überspült die Senken und bremst alles, was dort unterwegs ist.

Alle Modelle, Klänge, Icons, Porträts, Karten und Texte entstehen im Code dieses Projekts. Es werden keine Dateien oder Inhalte anderer Spiele verwendet. Länder, Abzeichen und Personen sind frei erfunden.

**[Jetzt im Browser spielen](https://hakan1970.github.io/gezeitenwerk/)**, am PC oder am Handy.

## Was es gibt

- **Kampagne:** drei Kapitel mit Lagekarte, Briefings, Funksprüchen, Haupt- und Nebenzielen und Auszeichnungen
- **Gefecht:** freie Partie auf einer gewürfelten oder selbst gewählten Karte. Du wählst dein Volk und den Gegner, dazu einen von drei Schwierigkeitsgraden
- **Drei Völker:** Halmark setzt auf Aufklärung und Reichweite, Varnholt auf Masse und Panzerung, Thalvor auf Tempo und die Flut. Jedes Volk hat acht Einheiten und zwei Kommandofähigkeiten
- **Technikbaum:** Kaserne, Fahrzeugwerk und Lagezentrum schalten nacheinander stärkere Einheiten frei. Die Übersicht gibt es im Gefecht, in der Pause und in der Anleitung
- **Statistik:** Am Ende einer Partie stehen Zahlen beider Seiten und der Verlauf der Truppenstärke
- **Tutorial:** führt Schritt für Schritt vom ersten Laster über das Lagezentrum und die erste Fähigkeit bis zum Angriff
- **Spielstände:** drei feste Plätze und ein automatischer Stand, gespeichert im Browser

## Starten

```bash
npm install
npm run dev            # Entwicklung, auch vom Handy im selben WLAN erreichbar
npm test               # Tests der Spiellogik
npm run build          # fertige Version in dist/, geht bei jedem Push auf main automatisch online
npm run build:single   # alles in einer Datei: dist-single/index.html
```

Browsertests in PC- und Handyformat, mit Bildschirmfotos in `e2e/shots`:

```bash
npx playwright install chromium
npm run build && npx vite preview --port 5190
node e2e/play.mjs      # Gefecht mit jedem Volk samt Fähigkeit, dann Kampagne mit Speichern und Laden (zweites Terminal)
node e2e/battle.mjs    # Handy: Angriff, Abriss und Sieg mit Touch
node e2e/layout.mjs    # vermisst das HUD in sieben Formaten; einzelne Formate als Argument, z. B. "hoch quer"
```

Eine andere Adresse geht mit `URL=http://localhost:5204/ node e2e/play.mjs`.

## Steuerung

| | Handy | PC |
|---|---|---|
| Karte bewegen | ein Finger | Pfeiltasten, Bildrand, mittlere Maustaste |
| Zoomen | zwei Finger | Mausrad |
| Auswählen | antippen | Linksklick |
| Alle gleichen auswählen | doppelt tippen | Doppelklick |
| Mehrere auswählen | lange drücken und ziehen | ziehen |
| Bewegen, angreifen, Salz abbauen | Ziel antippen | Rechtsklick |
| Gebäude bauen | „Bauen“ | T, Z, U und G, H, J |
| Einheiten bestellen | „Bauen“, dann „Einheiten“, oder das Gebäude antippen | Q, W, E, R und Y, X, C, V |
| Kommandofähigkeit einsetzen | runder Knopf, Kreis auf das Ziel ziehen, „Auslösen“ | N und M, dann Linksklick auf das Ziel |
| Zwischen Gebäuden und Einheiten wechseln | Reiter im Baumenü | B |
| Angriffsmarsch, Stopp, Reparatur | Knöpfe in der Auswahl | A, S, F |
| Gruppe speichern, abrufen | Gruppenknopf lange drücken, antippen | Strg oder Umschalt und Zahl, Zahl |
| Werte einer Karte ansehen | Karte lange drücken | Mauszeiger darüber |
| Zum letzten Alarm, Pause | Meldung antippen, Pausenknopf | Leertaste, Esc |

Jede Bautaste steht für genau eine Karte und gilt immer, egal welcher Reiter offen ist. Die Tasten liegen auf der Tastatur so wie die Karten im Baumenü.

## Aufbau

- `src/shared`: Schnittstellen, Spielwerte (`data.ts`) und Geländefunktionen
- `src/sim`: Spiellogik, Wegfindung, Karte, Missionsablauf und Computergegner, ohne Browser lauffähig
- `src/campaign`: Kapitel, Missionen, Briefings und Sprecher als reine Daten
- `src/render`: 3D-Darstellung mit three.js, Effekte und Ton
- `src/ui`: alles, was über der Karte liegt
  - `menu.ts`, `campaign.ts`, `briefing.ts`, `skirmish.ts`, `nation.ts`, `pages.ts`, `ending.ts`: Bildschirme vom Hauptmenü bis zum Abschluss
  - `hud.ts`, `minimap.ts`, `tide.ts`, `objectives.ts`, `radio.ts`, `coach.ts`: Anzeigen in der Partie
  - `controller.ts`, `input.ts`, `camera.ts`: Auswahl, Befehle, Maus, Tastatur und Touch
  - `chart.ts`, `hand.ts`, `portraits.ts`: Seekarte, handschriftliche Markierungen und Porträts als SVG
  - `chronicle.ts`: Mitschrift und Verlauf für die Statistik
  - `saves.ts`, `progress.ts`, `settings.ts`: Spielstände, Kampagnenfortschritt und Einstellungen
- `src/main.ts`: Weg durch die Bildschirme, Zurück-Taste und Spielschleife

Kosten, Lebenspunkte und Waffen stehen in `src/shared/data.ts`. Wer dort, an Karten oder an Missionen etwas ändert, erhöht `SAVE_VERSION`, weil alte Spielstände dann nicht mehr passen.
