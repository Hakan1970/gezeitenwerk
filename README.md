# Gezeitenwerk

Ein eigenes Echtzeit-Strategiespiel für Browser und Handy. Zwei Maschinenvölker, die Lotsen und der Rostbund, kämpfen auf trockengefallenem Meeresboden um Salz. In festem Takt kommt die Flut, überspült die Senken und bremst alles, was dort unterwegs ist.

Alle Modelle, Klänge, Icons und Texte entstehen im Code dieses Projekts. Es werden keine Dateien oder Inhalte anderer Spiele verwendet.

**[Jetzt im Browser spielen](https://hakan1970.github.io/gezeitenwerk/)**, am PC oder am Handy.

## Starten

```bash
npm install
npm run dev            # Entwicklung, auch vom Handy im selben WLAN erreichbar
npm test               # Tests der Spiellogik
npm run build          # fertige Version in dist/, geht bei jedem Push auf main automatisch online
npm run build:single   # alles in einer Datei: dist-single/index.html
```

Browsertest in PC- und Handyformat, mit Bildschirmfotos in `e2e/shots`:

```bash
npx playwright install chromium
npm run build && npx vite preview --port 5190
node e2e/play.mjs      # in einem zweiten Terminal
```

## Steuerung

| | Handy | PC |
|---|---|---|
| Karte bewegen | ein Finger | Pfeiltasten, Bildrand, mittlere Maustaste |
| Zoomen | zwei Finger | Mausrad |
| Auswählen | antippen | Linksklick |
| Alle gleichen auswählen | doppelt tippen | Doppelklick |
| Mehrere auswählen | lange drücken und ziehen | ziehen |
| Bewegen, angreifen, ernten | Ziel antippen | Rechtsklick |
| Bauen | „Bauen“ | B, dann Q/W/E/R |
| Angriff mit Bewegung | Schalter „Angriff“ | A |

## Aufbau

- `src/shared`: Schnittstellen, Spielwerte (`data.ts`) und Geländefunktionen
- `src/sim`: Spiellogik, Wegfindung, Karte und Computergegner, ohne Browser lauffähig
- `src/render`: 3D-Darstellung mit three.js, Effekte und Ton
- `src/ui`: Menü, HUD, Kamera, Maus-, Tastatur- und Touch-Eingabe

Kosten, Lebenspunkte und Waffen stehen in `src/shared/data.ts`.
