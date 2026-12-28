# Quellen der Tondateien

`bauen.py` erzeugt Geräusche, Umgebung und Menümusik in `src/render/ton`, `schneiden.py` die Funksprüche.

## Geräusche

Waffen, Einschläge, Motoren, Baustelle, Fähigkeiten und Meldungen (`effekte.mp3`) sind mit [ElevenLabs](https://elevenlabs.io) erzeugt (Modell `eleven_text_to_sound_v3`, Dezember 2026), je Klang drei bis vier Versuche. Welcher Versuch im Spiel ist, steht in `EFFEKTE` und `SCHLEIFEN` in `bauen.py`. `bauen.py` schneidet die Stille ab, gleicht die Lautstärke an, nimmt schweren Schlägen etwas Bass und macht die Motoren zu nahtlosen Schleifen.

**Lizenz:** Aufgenommen in einem bezahlten Monat (Creator), anders als die ersten Funksprüche also auch für ein verkauftes Spiel verwendbar.

Ausnahme: Die Flak behält den alten Klang, [„50 Cal MG“ von qubodup](https://freesound.org/s/239138/) (CC0 1.0). `roh/flak_alt.flac` ist aus der alten `effekte.mp3` geschnitten.

Solange die Datei lädt, springen künstliche Klänge aus `src/render/sound.ts` ein. Menüklicks und das Aufnehmen der Waffe beim Auswählen bleiben künstlich.

## Bewegungen

Schritte je Boden, Ketten, Turmdrehen, Anfahren und Bremsen, Laden, laufende Gebäude, Stromausfall, Lawine und Zug (`bewegung.mp3`) sind mit [ElevenLabs](https://elevenlabs.io) erzeugt (Modell `eleven_text_to_sound_v3`, Dezember 2026, bezahlter Monat), je Klang drei bis vier Versuche. Die Zahlen in `SCHRITTE`, `BEWEGUNG` und `BEWEGT` in `bauen.py` nennen den gewählten Versuch. Einzelne Tritte schneidet `bauen.py` aus einer Laufaufnahme. Die laufenden Ketten setzt `kette()` Schlag für Schlag aus einzelnen Aufnahmen von Stahl auf Stahl zusammen, darunter liegt das Grollen; das Quietschen (`quietsch1` bis `quietsch5`) spielt das Spiel je Fahrzeug dazu. `HELL` nimmt dumpfen Aufnahmen den Mulm. Wie laut etwas im Spiel ist und wann es klingt, steht in `src/render/bewegung.ts`. Die Datei lädt erst mit der ersten Partie.

## Umgebung

Wind je Landschaft, Tiere, Wetter, Wasser, Anlagen, Feldlager und das ferne Gefecht (`umgebung/`) sind mit [ElevenLabs](https://elevenlabs.io) erzeugt (Modell `eleven_text_to_sound_v3`, Dezember 2026, bezahlter Monat), je Klang drei bis vier Versuche. Die Zahlen in `BETTEN` und `RUFE` in `bauen.py` nennen den gewählten Versuch. `bauen.py` macht aus den Dauerklängen nahtlose Schleifen und bringt alle auf dieselbe Lautheit. Wie laut etwas im Spiel ist, steht darum allein in `src/render/umgebung.ts`.

Bis alles geladen ist, springen der künstliche Wind und das künstliche Grollen aus `src/render/sound.ts` ein. Die früheren Aufnahmen von Freesound (CC0) stehen in der Git-Geschichte.

## Funksprüche

Eigene Texte, gesprochen mit [ElevenLabs](https://elevenlabs.io) (Modell `eleven_v4`, Stimmen aus der dortigen Bibliothek). Texte, Rollen und Stimmen stehen in `funksprueche.py`: jedes Volk hat eigene Sätze und je Aufgabe eine eigene Stimme.

**Lizenz:** Aufgenommen im Gratis-Tarif, außer Transport-Lkw und Elitetrupp (Dezember 2026, bezahlter Tarif). Diese Aufnahmen dürfen nur nicht-kommerziell verwendet werden, auch nach einem späteren Abo, und „elevenlabs.io“ muss im Titel der Veröffentlichung stehen (siehe `index.html`). Soll das Spiel Geld verdienen, müssen alle Funksprüche mit einem bezahlten Tarif neu aufgenommen werden.

Neu aufnehmen: Je Rolle liefert `aufnahme()` in `funksprueche.py` die Sätze in Sprechreihenfolge, eine Aufnahme je Rolle, die Sätze durch Leerzeilen getrennt. `schneiden.py` erkennt die Sätze, legt den Funkklang darüber und packt je Volk eine Datei. Im Spiel lädt nur das eigene Volk.

## Gesprochene Geschichte

Eigene Texte aus `src/campaign`, gesprochen mit [ElevenLabs](https://elevenlabs.io) (`eleven_v4`). Diese Aufnahmen entstanden in einem bezahlten Tarif (Creator, Dezember 2026). Wer wen spricht und in welchem Ton, steht in `geschichte.py`.

1. `python tools/ton/geschichte.py <Ordner>` nennt die Sätze ohne Aufnahme, nach Sprechern zu Aufnahmen gebündelt.
2. Aufnehmen, die MP3-Dateien in einen Ordner legen und in dessen `geschichte.json` eintragen: Datei, Sprecher, Kennungen der Sätze.
3. `python tools/ton/geschichte_schneiden.py <Ordner>` findet die Sätze, legt bei Funksprüchen den Funkklang darüber und packt je Mission eine Datei nach `src/render/ton/geschichte`.

Die Kennung eines Satzes entsteht aus Sprecher und Text. Wird ein Text geändert, passt die alte Aufnahme nicht mehr: Das Spiel zeigt ihn dann stumm, und `tests/geschichte.test.ts` nennt ihn. In Zwischensequenzen muss der Satz außerdem fertig sein, bevor der nächste beginnt.

## Musik

Das Menüstück ist ein eigenes Stück, in `bauen.py` notiert und mit FluidSynth und dem Klangsatz FluidR3 GM (MIT-Lizenz) gespielt.

Die Musik der Partien (`musik/`) ist mit [ElevenLabs](https://elevenlabs.io) erzeugt (Modell `eleven_music_v2_5`, Dezember 2026), nur nach Beschreibungen von Stil, Tempo und Besetzung, ohne Namen von Stücken oder Musikern: Halmark Orchestermarsch (120 Schläge je Minute), Varnholt Metal mit Ambossen (104), Thalvor Elektronik mit Marschtrommeln (140). Je Volk 17 Teile: Ruhe, Spannung, Kampf, Krise (eigene Basis unter Beschuss oder fast verloren), Triumph (kurz vor dem Sieg), dazu Auftakt und zwei Schlussstücke.

`musik/schneiden.py` schneidet die Aufnahmen auf dem Takt in Teile, bringt jede Lage auf ihre Lautstärke und hängt einen Nachklang an. Welche Takte welcher Teil sind, steht dort in `SCHNITT`. Der Auftakt, ein Takt Trommelwirbel, ist kein Stück von ElevenLabs, sondern aus der früheren, selbst notierten Musik übernommen (Klangsätze MuseScore General und FluidR3 GM, beide MIT-Lizenz). Diese steht samt Werkzeug in der Git-Geschichte (Commit 8b8e637).

```bash
python3 -m venv v && v/bin/pip install numpy scipy pyloudnorm     # dazu ffmpeg
v/bin/python tools/ton/musik/schneiden.py <Ordner mit den Aufnahmen> halmark
```

**Lizenz:** Erzeugt in einem bezahlten Monat (Creator). Nach den [Bedingungen für Musik](https://elevenlabs.io/eleven-music-model-specific-terms) (Fassung vom 9.10.2026) auch für ein verkauftes Spiel verwendbar, solange das Spiel insgesamt unter 500.000 $ Umsatz bleibt und sein Entwickler unter 1 Mio. $ im Jahr. Die Musikdateien in `src/render/ton/musik` sind nur Teil dieses Spiels und nicht zur Weiterverwendung freigegeben.

Im Spiel erkennt `src/render/stimmung.ts` die Lage, `src/render/musik.ts` wechselt auf dem Takt zwischen den Teilen. Jede Datei beginnt mit einem unhörbar abgeschnittenen Knack als Startmarke, damit der Einsatz in jedem Browser genau stimmt.
