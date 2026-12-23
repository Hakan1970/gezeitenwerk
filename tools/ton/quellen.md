# Quellen der Tondateien

`bauen.py` erzeugt Geräusche, Umgebung und Menümusik in `src/render/ton`, `schneiden.py` die Funksprüche.

## Geräusche

Waffen, Einschläge, Motoren, Baustelle, Fähigkeiten und Meldungen (`effekte.mp3`) sind mit [ElevenLabs](https://elevenlabs.io) erzeugt (Modell `eleven_text_to_sound_v3`, Dezember 2026), je Klang drei bis vier Versuche. Welcher Versuch im Spiel ist, steht in `EFFEKTE` und `SCHLEIFEN` in `bauen.py`. `bauen.py` schneidet die Stille ab, gleicht die Lautstärke an, nimmt schweren Schlägen etwas Bass und macht die Motoren zu nahtlosen Schleifen.

**Lizenz:** Aufgenommen in einem bezahlten Monat (Creator), anders als die ersten Funksprüche also auch für ein verkauftes Spiel verwendbar.

Ausnahme: Die Flak behält den alten Klang, [„50 Cal MG“ von qubodup](https://freesound.org/s/239138/) (CC0 1.0). `roh/flak_alt.flac` ist aus der alten `effekte.mp3` geschnitten.

Solange die Datei lädt, springen künstliche Klänge aus `src/render/sound.ts` ein. Menüklicks und das Aufnehmen der Waffe beim Auswählen bleiben künstlich.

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

Eigene Stücke. Das Menüstück ist in `bauen.py` notiert und mit FluidSynth und dem Klangsatz FluidR3 GM (MIT-Lizenz) gespielt.

Die Musik der Partien steht in `musik/halmark.py`, `musik/varnholt.py` und `musik/thalvor.py`, je Volk 17 Teile: Ruhe, Spannung, Kampf, Krise (eigene Basis unter Beschuss oder fast verloren), Triumph (kurz vor dem Sieg), dazu Auftakt und zwei Schlussstücke. `musik/klang.py` errechnet Gitarren, Bässe, Synthesizer, Trommeln, Metallschläge und Raumhall selbst; Orchesterinstrumente kommen aus den Klangsätzen MuseScore General und FluidR3 GM (beide MIT-Lizenz).

```bash
apt install ffmpeg fluidsynth fluid-soundfont-gm musescore-general-soundfont
python3 -m venv v && v/bin/pip install numpy scipy mido pyloudnorm
v/bin/python tools/ton/musik/bauen.py halmark          # ein Volk, einzelne Teile mit z. B. kampf1 dahinter
```

Im Spiel erkennt `src/render/stimmung.ts` die Lage, `src/render/musik.ts` wechselt auf dem Takt zwischen den Teilen. Jede Datei beginnt mit einem unhörbar abgeschnittenen Knack als Startmarke, damit der Einsatz in jedem Browser genau stimmt.
