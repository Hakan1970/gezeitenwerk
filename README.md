# Kaltjoch

Ein eigenes Echtzeit-Strategiespiel für Browser und Handy. Moderner Krieg um 2005 in erfundenen Ländern: Halmark, das Bergbauland Varnholt und der Konzern Thalvor kämpfen auf einer trockenen Hochebene um Salz, Pässe und die einzige Bahnlinie. Gebaut wird mit Baufahrzeugen, die zum Bauplatz fahren und dort arbeiten.

Das Spiel hieß früher Gezeitenwerk, Repository und Adresse tragen noch den alten Namen.

Alle Modelle, Icons, Porträts, Karten und Texte entstehen im Code dieses Projekts. Waffen, Explosionen und Motoren sind gemeinfreie Aufnahmen (CC0), Musik und Funksprüche eigene Stücke und Texte, siehe [Quellen](tools/ton/quellen.md). Es werden keine Dateien oder Inhalte anderer Spiele verwendet. Das Titelbild ist eine Aufnahme aus dem Spiel selbst. Schrift: Barlow von Jeremy Tribby, [SIL Open Font License](src/ui/schrift/LICENSE). Länder, Abzeichen und Personen sind frei erfunden.

**[Jetzt im Browser spielen](https://hakan1970.github.io/gezeitenwerk/)**, am PC oder am Handy.

## Was es gibt

- **Kampagnen:** drei, je Volk eine, alle von Anfang an offen: „Die Wacht am Kaltjoch“ (Halmark), „Grubenluft“ (Varnholt) und „Nach Fahrplan“ (Thalvor). Jede hat eigene Lagekarte, Briefings, Funksprüche, Haupt- und Nebenziele und Auszeichnungen
- **Baufahrzeuge:** Gebäude entstehen nur, wo ein Baufahrzeug arbeitet. Mehrere bauen schneller, weitere Aufträge werden vorgemerkt. Zieht das Fahrzeug ab, ruht der Bau
- **Gefecht:** freie Partie auf einer gewürfelten oder selbst gewählten Karte (klein oder groß) in einem von drei Geländen (Gebirgspässe, Offene Salzpfanne, Enge Schlucht). Du wählst dein Volk und den Gegner, dazu einen von drei Schwierigkeitsgraden
- **Drei Völker:** Halmark setzt auf Stellungen und Reichweite, Varnholt auf schwere Fahrzeuge und das Bergen von Wracks, Thalvor auf Tempo, Konvois und Störfunk. Jedes Volk hat zwölf Einheiten und zwei Kommandofähigkeiten
- **Technikbaum:** Kaserne, Fahrzeugwerk und Lagezentrum schalten nacheinander stärkere Einheiten frei. Die Übersicht gibt es im Gefecht, in der Pause und in der Anleitung
- **Luftwaffe:** Der Flugplatz baut Kampfhubschrauber, die über Fels und Schluchten fliegen und einen Trupp mitnehmen, und Jagdbomber, die nach zwei Raketen zum Nachladen auf ihren Stellplatz zurückkehren. Dagegen helfen Flakpanzer, Raketentrupps und Geschütztürme. In den Missionen gibt es noch keinen Flugplatz
- **Statistik:** Am Ende einer Partie stehen Zahlen beider Seiten und der Verlauf der Truppenstärke
- **Superwaffen:** Nach dem Lagezentrum kann im Gefecht jedes Volk ein großes Bauwerk errichten. Es lädt 4:30 Minuten, danach jedes Mal etwas schneller, und beide Seiten sehen den Countdown. Ohne Strom oder bei Funkstörung steht er, mit dem Bauwerk geht er verloren. In den Missionen gibt es noch keine
  - Halmark, Steinschlag aus dem Blockwerk: Sieben Granitblöcke rollen in einer langen Bahn durch alles hindurch. Fels hält sie auf, Truppen weichen zur Seite aus
  - Varnholt, Grubenbruch aus dem Grubenkopf: Eine Vortriebsmaschine gräbt sich zum Ziel, dort bricht der Boden ein. Pioniere stützen den Boden ab, und wer den Grubenkopf rechtzeitig ausschaltet, bricht den Schlag ab
  - Thalvor, Frachtschwarm aus dem Schwarmhof: Vierzig Drohnen suchen sich im Zielkreis einzelne Ziele. Flakpanzer, Raketentrupps und Geschütztürme schießen sie ab
- **Forschung:** Im Lagezentrum gibt es je vier Stufen für Soldaten, Fahrzeuge, Gebäude und Versorgung. Die vierte Stufe ist bei jedem Volk eine andere. Erforschte Stufen sieht man an den Modellen
- **Erfahrung:** Einheiten steigen durch Abschüsse in drei Graden auf, werden stärker und heilen sich im höchsten Grad selbst
- **Überrollen:** Panzer, Panzerhaubitze und Bastion überfahren in voller Fahrt gegnerische Trupps
- **Ausbau:** Kraftwerke liefern nach dem Ausbau mehr Strom, Geschütztürme schießen weiter und härter
- **Drehen:** Gebäude lassen sich vor dem Bau in Vierteln drehen, Einheiten verlassen sie nach vorn
- **Musik:** Jedes Volk hat eigene Stücke, rund acht Minuten. Sie folgen der Lage: ruhig beim Bauen, gespannt bei Gegnern in der Nähe, treibend im Gefecht, dazu eigene Teile für Angriffe auf die Basis und kurz vor dem Sieg. Gewechselt wird auf dem Takt, geladen wird nur das eigene Volk
- **Tutorial:** führt Schritt für Schritt vom ersten Förderlaster und Baufahrzeug über das Lagezentrum und die erste Fähigkeit bis zum Angriff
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
node e2e/play.mjs      # je Format ein Volk: Basis mit Baufahrzeugen, Fähigkeit, Bergung, erste Mission, Speichern und Laden (zweites Terminal)
node e2e/battle.mjs    # Handy: Angriff, Abriss und Sieg mit Touch
node e2e/layout.mjs    # vermisst das HUD in sieben Formaten; einzelne Formate als Argument, z. B. "hoch quer"; TEIL=basis oder TEIL=voelker prüft nur eine Hälfte
```

`VOLK=thalvor node e2e/musik.mjs` prüft im Browser, dass die Musik der Lage folgt und auf dem Takt wechselt.

Eine andere Adresse geht mit `URL=http://localhost:5204/ node e2e/play.mjs`.

## Steuerung

| | Handy | PC |
|---|---|---|
| Karte bewegen | ein Finger | Pfeiltasten, Bildrand, mittlere Maustaste |
| Zoomen | zwei Finger | Mausrad |
| Auswählen | antippen | Linksklick |
| Alle derselben Art auswählen | doppelt tippen | Doppelklick oder Strg und Klick |
| Einzelne dazunehmen oder weglassen | weitere eigene Einheiten einrahmen | Umschalt und Klick |
| Mehrere auswählen | lange drücken und ziehen | ziehen |
| Bewegen, angreifen, Salz abbauen, Wrack bergen, weiterbauen | Ziel antippen | Rechtsklick |
| Gebäude bauen | Baufahrzeug antippen, Karte wählen, Vorschau ziehen, „Hier bauen“ | Baufahrzeug wählen, dann Karte oder Z, U, I, O und H, J, K, L, Ö, dann Linksklick auf den Bauplatz |
| Vorschau drehen | lange drücken oder „Drehen“ | Mausrad oder R (Zoomen mit Strg und Mausrad) |
| Nächstes Baufahrzeug ohne Arbeit | „Baufahrzeug“ | D oder B |
| Einheiten bestellen | Gebäude antippen, dann Karte | Gebäude wählen, dann Karte oder Q, W, E, R, Komma und Y, X, C, V, Flugzeuge mit P und Ü |
| Kommandofähigkeit einsetzen | runder Knopf, Kreis auf das Ziel ziehen, „Auslösen“ | N und M, Superwaffe mit Punkt, dann Linksklick auf das Ziel |
| Gebäude ausbauen, verkaufen | Gebäude antippen, dann Karte oder Knopf | Gebäude wählen, dann Karte oder Knopf |
| Gegnerisches Gebäude übernehmen | Pioniere wählen, dann Gebäude antippen | Pioniere wählen, dann Rechtsklick auf das Gebäude |
| Einsteigen, Gebäude besetzen | Trupp wählen, „Einsteigen“, dann Fahrzeug oder Gebäude antippen | Trupp wählen, dann Rechtsklick auf Fahrzeug oder Gebäude, oder G |
| Aussteigen | Knopf „Aussteigen“ | G |
| Angriffsmarsch, Stopp, Reparatur | Knöpfe in der Auswahl | A, S, F |
| Gruppe speichern, abrufen | Gruppenknopf lange drücken, antippen | Strg oder Umschalt und Zahl, Zahl |
| Werte einer Karte ansehen | Karte lange drücken | Mauszeiger darüber |
| Zum letzten Alarm, Pause | Meldung antippen, Pausenknopf | Leertaste, Esc |

Die Leiste zeigt nur, was die Auswahl kann. Jede Taste steht für genau eine Karte und gilt, solange diese Karte zu sehen ist. Wie sich neue Einheiten, Gebäude und Befehle dort einhängen, steht in `src/ui/optionen.ts`.

## Aufbau

- `src/shared`: Schnittstellen, Spielwerte (`data.ts`) und Geländefunktionen
- `src/sim`: Spiellogik, Wegfindung, Karte, Missionsablauf und Computergegner, ohne Browser lauffähig
- `src/campaign`: Kapitel, Missionen, Briefings und Sprecher als reine Daten
- `src/render`: 3D-Darstellung mit three.js, Effekte und Ton
- `src/ui`: alles, was über der Karte liegt
  - `menu.ts`, `campaign.ts`, `briefing.ts`, `skirmish.ts`, `nation.ts`, `pages.ts`, `ending.ts`: Bildschirme vom Hauptmenü bis zum Abschluss
  - `hud.ts`, `minimap.ts`, `objectives.ts`, `radio.ts`, `coach.ts`: Anzeigen in der Partie
  - `controller.ts`, `input.ts`, `camera.ts`: Auswahl, Befehle, Maus, Tastatur und Touch
  - `chart.ts`, `hand.ts`, `portraits.ts`: Geländekarte, handschriftliche Markierungen und Porträts als SVG
  - `chronicle.ts`: Mitschrift und Verlauf für die Statistik
  - `saves.ts`, `progress.ts`, `settings.ts`: Spielstände, Kampagnenfortschritt und Einstellungen
- `src/main.ts`: Weg durch die Bildschirme, Zurück-Taste und Spielschleife

Kosten, Lebenspunkte und Waffen stehen in `src/shared/data.ts`. Wer dort, an Karten oder an Missionen etwas ändert, erhöht `SAVE_VERSION`, weil alte Spielstände dann nicht mehr passen.
