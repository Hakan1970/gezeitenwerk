# Kaltjoch

Ein eigenes Echtzeit-Strategiespiel für Browser und Handy. Moderner Krieg um 2005 in erfundenen Ländern: Halmark, das Bergbauland Varnholt und der Konzern Thalvor kämpfen auf einer trockenen Hochebene um Salz, Pässe und die einzige Bahnlinie. Gebaut wird mit Baufahrzeugen, die zum Bauplatz fahren und dort arbeiten.

Das Spiel hieß früher Gezeitenwerk, Repository und Adresse tragen noch den alten Namen.

Icons, Porträts, Karten und Texte entstehen im Code dieses Projekts. Die Modelle der meisten Einheiten und Gebäude sind eigene Arbeiten aus Blender, die übrigen entstehen im Code; die Soldaten beruhen zum Teil auf zwei Vorlagen unter CC BY 4.0 von buh und SpatialNeglect, siehe [Quellen der Modelle](tools/modelle/quellen.md). Waffen, Explosionen, Motoren, Umgebungsklänge und die Musik der Partien sind mit [elevenlabs.io](https://elevenlabs.io) erzeugt, die Menümusik ist ein eigenes Stück, die Funksprüche eigene Texte mit Stimmen von [elevenlabs.io](https://elevenlabs.io) (nur nicht-kommerziell nutzbar), siehe [Quellen](tools/ton/quellen.md). Es werden keine Dateien oder Inhalte anderer Spiele verwendet. Das Titelbild ist eine Aufnahme aus dem Spiel selbst. Schrift: Barlow von Jeremy Tribby, [SIL Open Font License](src/ui/schrift/LICENSE). Länder, Abzeichen und Personen sind frei erfunden.

**[Jetzt im Browser spielen](https://hakan1970.github.io/gezeitenwerk/)**, am PC oder am Handy.

## Was es gibt

- **Kampagnen:** drei, je Volk eine, alle von Anfang an offen: „Die Wacht am Kaltjoch“ (Halmark), „Grubenluft“ (Varnholt) und „Nach Fahrplan“ (Thalvor). Jede hat eigene Lagekarte, Briefings, Funksprüche, Haupt- und Nebenziele und Auszeichnungen. Alle drei erzählen dieselben dreißig Tage um Wagen 13 aus eigener Sicht. Halmark: ein führerloser Zug, eine Lawine, eine Nacht ohne Basis und ein verweigerter Befehl. Varnholt: Lüfter einzeln vom Zug holen, Verwundete durch einen alten Stollen bringen, 811 Bergleute durch drei Schächte retten und mit einem Zug als fahrender Basis vorrücken. Thalvor: drei Züge nach der Uhr durchbringen, nachts mit oder ohne Licht durch eine fremde Schlacht fahren, einen Zug über Weichen aufs tote Gleis lenken und ein Viadukt bis Mitternacht halten. Dazu gibt es Zwischensequenzen in Spielgrafik (überspringbar), Entscheidungen mit Folgen und gefälschten Funksprüchen, die man an einer leisen Bahnglocke erkennt; alles ist vertont, mit Erzähler und eigener Stimme für jede Figur; wer alle zwölf Missionen schafft, sieht eine gemeinsame Schlussszene
- **Kampagnen der Kommandanten:** je drei eigene Missionen, die neben der Hauptgeschichte spielen und immer mit dem Kommandanten und seinen Eigenheiten geführt werden. Halmark: Edda Vessin („Fernfeuer“), Ragna Thoma („Die Mauer“, Türme und Rückzug von Mauer zu Mauer) und Till Rabenau („Der Jäger“, Hubschrauber und Spuren im Schnee). Varnholt: Odo Krahl („Alteisen“, Pioniere machen liegen gebliebene Fahrzeuge wieder flott), Gerold Stahr („Der Amboss“, eine einzelne Bastion gegen drei Sperren) und Mara Flinz („Unter Tage“, Stollen und Flugabwehr). Thalvor: Livia Serrano („Eilzustellung“, Lieferungen aus der Luft), Cem Aydar („Werkschutz“, eigene Leute zurückholen) und Iva Lindqvist („Rauschen“, Sender finden, falsche Stimmen erkennen). Wer eine davon schafft, bekommt ein Beweisstück für die Akte zu Wagen 13. Alle neun schalten eine geheime letzte Mission frei
- **Baufahrzeuge:** Gebäude entstehen nur, wo ein Baufahrzeug arbeitet. Mehrere bauen schneller, weitere Aufträge werden vorgemerkt. Zieht das Fahrzeug ab, ruht der Bau
- **Gefecht:** freie Partie auf einer gewürfelten oder selbst gewählten Karte (klein oder groß) in einer von sieben Landschaften. Du wählst Tageszeit, Jahreszeit und Wetter oder lässt alles würfeln, dazu dein Volk samt Kommandant, den Gegner und einen von drei Schwierigkeitsgraden
- **Mehrspieler:** eins gegen eins über das Internet, auch Handy gegen PC. Einer richtet den Raum ein und verschickt Code oder Link, der andere wählt sein Volk. Ein Konto braucht niemand. Bricht die Verbindung ab, wartet die Partie und geht an derselben Stelle weiter, solange beide die Seite offen lassen. Danach gibt es eine Revanche auf neuer Karte. Pause, Tempo und Speichern gibt es zu zweit nicht
- **Landschaften und Rohstoffe:** Salz gibt es überall. Vier Landschaften haben zusätzlich umkämpfte Punkte, die jedem Volk denselben Nutzen bringen. Eine Truppe im Kreis nimmt sie in wenigen Sekunden ein

  | Landschaft | Rohstoff | Wirkung |
  |---|---|---|
  | Gebirgspässe, Offene Salzpfanne, Enge Schlucht | nur Salz | |
  | Wüste mit Oase | Wasser | Eigene Einheiten erholen sich außerhalb des Kampfes |
  | Verschneites Hochgebirge | Kohle | Mehr Strom für die Basis |
  | Altes Bergbaurevier | Erz | Kampffahrzeuge kosten weniger |
  | Handelsstadt | Fracht | Regelmäßige Lieferung Salz |
- **Wetter:** Nebel, Schneesturm und Sandsturm ziehen auf und wieder ab. Solange sehen beide Seiten weniger weit. Welches Wetter vorkommt, hängt von Landschaft und Jahreszeit ab
- **Häuser:** In leeren Wohnhäusern finden je zwei Trupps Deckung und schießen heraus, bis das Haus zerschossen ist
- **Drei Völker:** Halmark setzt auf Stellungen und Reichweite, Varnholt auf schwere Fahrzeuge und das Bergen von Wracks, Thalvor auf Tempo, Konvois und Störfunk. Dazu kommen eigene Einheiten und Gebäude: Halmark hat Jagdpanzer, Felsbunker und Minenfelder, Varnholt Brandtrupps, Sprengkarren und verbundene Stollen, Thalvor Söldner, Spähdrohnen und Störmasten. Sanitäter und Rüstwagen gibt es überall. Jedes Volk hat 15 oder 16 Einheiten und zwei Kommandofähigkeiten
- **Technikbaum:** Kaserne, Fahrzeugwerk und Lagezentrum schalten nacheinander stärkere Einheiten frei. Die Übersicht gibt es im Gefecht, in der Pause und in der Anleitung
- **Luftwaffe:** Nur Thalvor hat einen Flugplatz: Kampfhubschrauber, Abfangjäger, Raketenflieger, Jagdbomber und Frachtflugzeuge, die von selbst Salz holen und Trupps per Fallschirm absetzen. Flugzeuge kehren zum Nachladen auf einen der vier Stellplätze zurück. Halmark hat einen Hubschrauberplatz für Transport und Aufklärung, Varnholt fliegt nicht. Dagegen helfen Flakturm, Flakpanzer, Flakburg, Raketentrupps und Geschütztürme. Ein Jagdbomber mit Raketen an Bord ist im Anflug schwerer zu treffen. In den Missionen gibt es noch keine
- **Eigene Werke:** Halmark baut in der Geschützwerkstatt Raketenwerfer und Belagerungsgeschütze, Varnholt in der Grubenschmiede Bohrpanzer, Flakburg und Schlackenwagen
- **Kommandanten:** Vor dem Gefecht wählst du für dein Volk einen von drei Kommandanten, der Gegner bekommt ebenfalls einen. Jeder hat Stärken und Schwächen, dazu eine Einheit, die nur er baut: Rollbunker (Thoma), Habicht (Rabenau), Fernlanze (Vessin), Zwillingspanzer (Stahr), Maulwurf (Flinz), Flickenpanzer (Krahl), Hornisse (Serrano), Schildwache (Aydar) und Rauschwagen (Lindqvist). Manche verzichten auf Einheiten ihres Volks. Werte stehen in `CHEFS` in `src/shared/data.ts`
- **Statistik:** Am Ende einer Partie stehen Zahlen beider Seiten und der Verlauf der Truppenstärke
- **Endphase:** Ab Minute 15 nehmen Gebäude im Gefecht bei beiden Seiten immer mehr Schaden, damit lange Partien zu einem Ende kommen
- **Superwaffen:** Nach dem Lagezentrum kann im Gefecht jedes Volk ein großes Bauwerk errichten. Es lädt 4:30 Minuten, danach jedes Mal etwas schneller, und beide Seiten sehen den Countdown. Ohne Strom oder bei Funkstörung steht er, mit dem Bauwerk geht er verloren. In den Missionen gibt es noch keine
  - Halmark, Steinschlag aus dem Blockwerk: Sieben Granitblöcke rollen in einer langen Bahn durch alles hindurch. Fels hält sie auf, Truppen weichen zur Seite aus
  - Varnholt, Grubenbruch aus dem Grubenkopf: Eine Vortriebsmaschine gräbt sich zum Ziel, dort bricht der Boden ein. Pioniere stützen den Boden ab, und wer den Grubenkopf rechtzeitig ausschaltet, bricht den Schlag ab
  - Thalvor, Frachtschwarm aus dem Schwarmhof: Vierzig Drohnen suchen sich im Zielkreis einzelne Ziele. Flakpanzer, Raketentrupps und Geschütztürme schießen sie ab
- **Forschung:** Im Lagezentrum gibt es je vier Stufen für Soldaten, Fahrzeuge, Gebäude und Versorgung, im Gefecht dazu vier Stufen für die eigenen Waffen des Volks. Die vierte Stufe ist bei jedem Volk eine andere. Erforschte Stufen sieht man an den Modellen
- **Erfahrung:** Einheiten steigen durch Abschüsse in drei Graden auf, werden stärker und heilen sich im höchsten Grad selbst
- **Generalspunkte:** Wer im Gefecht Gegner ausschaltet, sammelt Ruhm und steigt in fünf Rängen auf, vom Hauptmann bis zum Marschall. Jeder Rang bringt Punkte, die beim Kommandanten (Taste K) gegen dauerhafte Vorteile und neue Fähigkeiten getauscht werden. Jedes Volk hat eine eigene Tafel, jeder Kommandant dazu einen Vorteil, den nur er hat
  - Halmark: Absetzung von Trupps, Minensperre aus der Luft, dichteres Trommelfeuer, erfahrene Kaserne
  - Varnholt: Ausbruch aus dem Boden, Grubengas, mehr aus Wracks und Abschüssen
  - Thalvor: Tiefflug, Kurzschluss, laufende Dividende, günstigere Großaufträge
- **Helden:** Jedes Volk hat eine Person, die es nur einmal gibt: Silja Krogh schaltet Fahrer aus, Bruno Esch legt Sprengladungen an Gebäude, Mirea Voss übernimmt aus der Ferne, stiehlt Salz und legt Fahrzeuge lahm
- **Besatzungen:** Aus zerstörten Fahrzeugen mit Dienstgrad rettet sich die Besatzung. Steigt sie in ein anderes Fahrzeug um, bringt sie ihren Dienstgrad mit
- **Spätes Einkommen:** Nach dem Lagezentrum verdienen Zollstation, Tiefschacht und Handelskontor dauerhaft Salz, auch wenn die Salzfelder leer sind
- **Überrollen:** Panzer, Panzerhaubitze und Bastion überfahren in voller Fahrt gegnerische Trupps
- **Ausbau:** Kraftwerke liefern nach dem Ausbau mehr Strom, Geschütztürme schießen weiter und härter
- **Aufsätze:** Im Gefecht trägt die Bastion Flakkranz, Schartenkasten oder Signalhorn, Halmarks Transporthubschrauber Geschützkorb oder Panzerwanne und Thalvors Kampfpanzer eine Flick- oder Schussdrohne. Je Fahrzeug einer, montiert wird unterwegs. Werte stehen in `AUFSAETZE` in `src/shared/data.ts`
- **Eigenheiten im Gefecht:** Varnholts Trupps schießen zu viert schneller, sein Sprengkarren sieht für Gegner aus wie ein Förderlaster. Thalvor stellt Turmattrappen auf. Der Störwagen lenkt Raketen von eigenen Einheiten ab
- **Drehen:** Gebäude lassen sich vor dem Bau in Vierteln drehen, Einheiten verlassen sie nach vorn
- **Musik:** Jedes Volk hat eigene Stücke, rund acht Minuten: Halmark einen Orchestermarsch, Varnholt schweres Metall mit Ambossen, Thalvor Elektronik mit Marschtrommeln. Sie folgen der Lage: ruhig beim Bauen, gespannt bei Gegnern in der Nähe, treibend im Gefecht, dazu eigene Teile für Angriffe auf die Basis und kurz vor dem Sieg. Gewechselt wird auf dem Takt, geladen wird nur das eigene Volk
- **Umgebung:** Landschaft, Tageszeit und Wetter sind zu hören: Jedes Gelände hat eigenen Wind, dazu kommen Grillen in der Nacht, Vögel am Morgen, Wasser an der Oase, das eigene Feldlager und Stürme, die an- und abschwellen. Hinter dem Horizont grollt die Front. Nebel dämpft die Geräusche
- **Tutorial:** führt Schritt für Schritt vom ersten Förderlaster und Baufahrzeug über das Lagezentrum und die erste Fähigkeit bis zum Angriff
- **Grafik:** „Auto“ passt die Darstellung laufend an das Gerät an und merkt sich, womit es flüssig lief; „Niedrig“, „Mittel“ und „Hoch“ setzen eine Obergrenze. Am Handy gibt es dazu die Bildrate „Flüssig“ (rund 60) oder „Akku sparen“ (30). Die Pause zeigt, wie viele Bilder pro Sekunde zuletzt liefen
- **Spielstände:** drei feste Plätze und ein automatischer Stand, gespeichert im Browser
- **Checkpoints:** Jede Kampagnenmission sichert von selbst nach erfüllten und neuen Zielen, nach Entscheidungen und sonst spätestens in einer ruhigen Phase nach vier Minuten. Nach einer Niederlage geht es dort weiter, die letzten sechs Punkte stehen auch in der Pause, der jüngste auf der Lagekarte und im Briefing. Ein Sieg räumt sie weg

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
node e2e/karten.mjs    # startet die neuen Landschaften über das Menü, abwechselnd am PC und am Handy, mit Wetter, Rohstoffpunkt und Haus
node e2e/layout.mjs    # vermisst das HUD in zwölf Formaten ab 320 Pixel Breite; einzelne Formate als Argument, z. B. "hoch quer"; TEIL=basis oder TEIL=voelker prüft nur eine Hälfte
```

`node e2e/gleichlauf.mjs` rechnet dieselben Partien in Node, Chrome, Firefox und WebKit und vergleicht sie; auf GitHub läuft das bei jedem Pull Request. `node e2e/duell.mjs` lässt PC und Handy gegeneinander antreten, samt Abbruch und Revanche. Es braucht eine eigene Vermittlung, die Befehle stehen oben in der Datei.

`node e2e/lichter.mjs zeit=nacht` stellt ein Gefecht mit Explosionen und Scheinwerfern nach und misst die Zeit je Bild; `stufe=0` bis `stufe=6` wählt die Grafikstufe. Mit `streng` rechnen `pow()` und `sqrt()` wie echte Grafikchips, dann fallen fehlerhafte Lichtpunkte auch ohne Grafikeinheit auf.

`node e2e/bedienung.mjs` prüft Tipps am Handy, den Stand unter „Fortsetzen“, Escape, Zurück und den Blitz bei Strommangel.

`node e2e/checkpoints.mjs` verliert eine Mission und spielt ab dem Checkpoint weiter, am PC und am Handy.

`node e2e/groessen.mjs vorher halmark` stellt immer dieselbe Basis mit Fahrzeugen und Trupps auf, für Vorher-Nachher-Bilder. Die Größenverhältnisse stehen in `src/render/massstab.ts` und gelten nur für das Bild, nicht für die Regeln.

`VOLK=thalvor node e2e/musik.mjs` prüft im Browser, dass die Musik der Lage folgt und auf dem Takt wechselt. `VOLK=varnholt node e2e/funk.mjs` prüft, dass die passenden Funksprüche kommen und nur das eigene Volk lädt. `node e2e/geschichte.mjs` prüft, dass Erzähler, Briefing, Zwischenszene und Funk den Satz sprechen, der gerade dasteht. `node e2e/umgebung.mjs` prüft die Umgebungsklänge je Landschaft und Wetter, `node e2e/umgebung-karten.mjs` in echten Partien auf den vier neuen Landschaften.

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
| Gebäude bauen | Baufahrzeug antippen, Karte wählen, Vorschau ziehen, „Hier bauen“ | Baufahrzeug wählen, dann Karte oder Z, U, I, O und H, J, L, Ä, Minus, Superwaffe mit ß, dann Linksklick auf den Bauplatz |
| Vorschau drehen | lange drücken oder „Drehen“ | Mausrad oder R (Zoomen mit Strg und Mausrad) |
| Nächstes Baufahrzeug ohne Arbeit | „Baufahrzeug“ | D oder B |
| Einheiten bestellen | Gebäude antippen, dann Karte | Gebäude wählen, dann Karte oder Q und Komma, Fahrzeuge W, E, R, T, Ö, Plus, Trupps Y, X, C, V, ´, #, Flugzeuge mit P und Ü |
| Kommandofähigkeit einsetzen | runder Knopf, Kreis auf das Ziel ziehen, „Auslösen“ | N und M, Superwaffe mit Punkt, dann Linksklick auf das Ziel |
| Gebäude ausbauen, verkaufen | Gebäude antippen, dann Karte oder Knopf | Gebäude wählen, dann Karte oder Knopf |
| Gegnerisches Gebäude übernehmen | Pioniere wählen, dann Gebäude antippen | Pioniere wählen, dann Rechtsklick auf das Gebäude |
| Beschädigtes Fahrzeug übernehmen (höchstens 40 % Leben) | Pioniere wählen, dann Fahrzeug antippen; Elitetrupp: „Kapern“, dann Fahrzeug | Pioniere wählen, dann Rechtsklick; Elitetrupp: F, dann Fahrzeug |
| Einsteigen, Gebäude besetzen | Trupp wählen, „Einsteigen“, dann Transport-Lkw oder Gebäude antippen | Trupp wählen, dann Rechtsklick auf Transport-Lkw oder Gebäude, oder G |
| Leeres Wohnhaus besetzen | Trupp wählen, dann das Haus antippen | Trupp wählen, dann Rechtsklick auf das Haus |
| Rohstoffpunkt einnehmen | Truppe hinschicken, sie muss im Kreis stehen | genauso |
| Zum nächsten Rohstoffpunkt springen | Rohstoffknopf in der Leiste | Rohstoffknopf in der Leiste |
| Kommandant, Fähigkeiten und alle Forschungen ansehen | Stern in der Leiste | „General“ oder K |
| Aussteigen | Knopf „Aussteigen“ | G |
| Angriffsmarsch, Stopp, Reparatur | Knöpfe in der Auswahl | A, S, F |
| Gruppe speichern, abrufen | Gruppenknopf lange drücken, antippen | Strg oder Umschalt und Zahl, Zahl |
| Werte einer Karte ansehen | Karte lange drücken | Mauszeiger darüber |
| Zum letzten Alarm, Pause | Meldung antippen, Pausenknopf | Leertaste, Esc |

Unten liegt in jedem Format eine einzige Leiste: Karte, Schnellzugriff, Salz und Strom, Bildkarten und Auswahl. Der Strombalken wird gelb, wenn es knapp wird, und rot, wenn mehr verbraucht als erzeugt wird; der weiße Strich ist die Grenze. Gebäude, die dann nur halb arbeiten oder stillstehen, tragen einen Blitz. Die Leiste zeigt nur, was die Auswahl kann. Jede Taste steht für genau eine Karte und gilt, solange diese Karte zu sehen ist. Wie sich neue Einheiten, Gebäude und Befehle dort einhängen, steht in `src/ui/optionen.ts`.

## Aufbau

- `src/shared`: Schnittstellen, Spielwerte (`data.ts`) und Geländefunktionen
- `src/sim`: Spiellogik, Wegfindung, Karte, Missionsablauf und Computergegner, ohne Browser lauffähig
- `src/campaign`: Kapitel, Missionen, Briefings, Zwischensequenzen und Sprecher als reine Daten; alle Bedingungen und Aktionen stehen in `types.ts`
- `src/render`: 3D-Darstellung mit three.js, Effekte und Ton; `lichtfeld.ts` malt alle Lampen, Feuer und Körper von oben in kleine Bilder, aus denen jedes Material sein Licht liest, `nachbild.ts` lässt helle Stellen überstrahlen; `takt.ts` enthält die Stufen der Darstellung und regelt die Bildrate
- `src/ui`: alles, was über der Karte liegt
  - `menu.ts`, `campaign.ts`, `briefing.ts`, `skirmish.ts`, `nation.ts`, `pages.ts`, `ending.ts`: Bildschirme vom Hauptmenü bis zum Abschluss
  - `hud.ts`, `minimap.ts`, `objectives.ts`, `radio.ts`, `coach.ts`: Anzeigen in der Partie
  - `general.ts`: Fenster des Kommandanten; `kartenbild.ts`: Bilder der Einheiten und Gebäude
  - `style.css` Grundlagen, `leiste.css` die Leiste in der Partie, `screens.css` und `menues.css` die Bildschirme davor
  - `controller.ts`, `input.ts`, `camera.ts`: Auswahl, Befehle, Maus, Tastatur und Touch
  - `umwelt.ts`: Auswürfeln von Tageszeit, Jahreszeit und Wetter, dazu die Meldungen
  - `chart.ts`, `hand.ts`, `portraits.ts`: Geländekarte, handschriftliche Markierungen und Porträts als SVG
  - `chronicle.ts`: Mitschrift und Verlauf für die Statistik
  - `saves.ts`, `progress.ts`, `settings.ts`: Spielstände, Kampagnenfortschritt und Einstellungen
- `src/netz`: Mehrspieler
  - `gleichtakt.ts`: Beide Geräte rechnen die ganze Partie und tauschen nur Befehle aus. Ein Zug (0,1 Sekunden) läuft erst, wenn die Befehle beider Seiten da sind; alle zwei Sekunden vergleichen sie eine Prüfsumme
  - `sitzung.ts`: der Raum vom Einladen bis zur Revanche; `nachricht.ts`: alle Nachrichten und ihre Prüfung
  - `peer.ts`: direkte Verbindung über WebRTC. Zum Finden dient der kostenlose Vermittler von [PeerJS](https://peerjs.com), ein eigener lässt sich beim Bauen mit `VITE_VERMITTLER=host:port` eintragen
- `src/main.ts`: Weg durch die Bildschirme, Zurück-Taste und Spielschleife

Die Bilder der Karten und die Hintergründe der Menüs sind Aufnahmen aus dem Spiel. Ändern sich Modelle, Größen oder Licht, entstehen sie neu mit `npx vite --port 5190` und `URL=http://localhost:5190/ node tools/bilder/portraets.mjs` sowie `URL=http://localhost:5190/ node tools/bilder/titel.mjs`.

Damit alle Browser dasselbe rechnen, benutzen `src/sim`, `src/shared` und `src/campaign` für Winkel und Abstände nur `src/shared/mathe.ts`, nie `Math.sin`, `Math.hypot` oder `**`. Welche Seite am Gerät spielt, steht in `src/shared/seite.ts`; Bedienung, Darstellung und Ton fragen dort nach statt nach Seite 0.

Kosten, Lebenspunkte und Waffen stehen in `src/shared/data.ts`. Wer dort, an Karten oder an Missionen etwas ändert, erhöht `SAVE_VERSION`, weil alte Spielstände dann nicht mehr passen.
