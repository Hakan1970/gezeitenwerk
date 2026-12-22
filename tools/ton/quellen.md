# Quellen der Tondateien

`bauen.py` erzeugt alle Dateien in `src/render/ton`.

## Geräusche

Alle Aufnahmen stammen von Freesound, bezogen über den Datensatz FSD50K, und stehen dort unter [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Eine Namensnennung ist nicht nötig, wir danken trotzdem.

| Nummer | Titel | Von | Seite |
|---|---|---|---|
| 132929 | Explosion and Rubble/Debris | CkSned | https://freesound.org/s/132929/ |
| 161343 | Howitzer Artillery Gun Shot Sound Effect 01 | qubodup | https://freesound.org/s/161343/ |
| 162262 | Firing 25mm from LAVS during training | qubodup | https://freesound.org/s/162262/ |
| 162361 | Launching/Shooting Propelled Grenade | qubodup | https://freesound.org/s/162361/ |
| 162397 | M16 Single Shot 2.flac | qubodup | https://freesound.org/s/162397/ |
| 162398 | M16 Single Shot 1.flac | qubodup | https://freesound.org/s/162398/ |
| 162403 | M16 Single Shot 5.flac | qubodup | https://freesound.org/s/162403/ |
| 165910 | Explosion 2.wav | Deganoth | https://freesound.org/s/165910/ |
| 165911 | Explosion 1.wav | Deganoth | https://freesound.org/s/165911/ |
| 171971 | Explosion, short [sidohzen 165808] | qubodup | https://freesound.org/s/171971/ |
| 174281 | Explosion gMPnaYlErS0 | qubodup | https://freesound.org/s/174281/ |
| 182051 | Sniper Rifle Shot [FpR3Ni1LSBg].flac | qubodup | https://freesound.org/s/182051/ |
| 182429 | Explosion | qubodup | https://freesound.org/s/182429/ |
| 182797 | Windy Explosion.flac | qubodup | https://freesound.org/s/182797/ |
| 184275 | Distant Tank Shots.flac | qubodup | https://freesound.org/s/184275/ |
| 186935 | engine_idle_loop.wav | ReadeOnly | https://freesound.org/s/186935/ |
| 186940 | engine3_idle_loop.wav | ReadeOnly | https://freesound.org/s/186940/ |
| 186956 | woosh.wav | ReadeOnly | https://freesound.org/s/186956/ |
| 187767 | Cannon Shot | qubodup | https://freesound.org/s/187767/ |
| 239138 | 50 Cal MG | qubodup | https://freesound.org/s/239138/ |
| 396240 | Welding_Electric Sparks.wav | weaveofkev | https://freesound.org/s/396240/ |

Rotor und Triebwerk der Flugzeuge sind künstlich erzeugt, siehe `rotor()` und `duese()` in `bauen.py`.

## Funksprüche

Eigene Texte, gesprochen von der Sprachsynthese [Piper](https://github.com/OHF-Voice/piper1-gpl) mit den Stimmen `de_DE-thorsten_emotional-medium` und `de_DE-kerstin-low`, je Truppenart in eigener Tonlage. Die Stimme beruht auf dem Datensatz [Thorsten-Voice](https://github.com/thorstenMueller/Thorsten-Voice) (CC0), Kerstin auf dem Datensatz [dataset-voice-kerstin](https://github.com/rhasspy/dataset-voice-kerstin) (CC0).

## Musik

Eigene Stücke. Das Menüstück ist in `bauen.py` notiert und mit FluidSynth und dem Klangsatz FluidR3 GM (MIT-Lizenz) gespielt.

Die Musik der Partien steht in `musik/halmark.py`, `musik/varnholt.py` und `musik/thalvor.py`, je Volk 17 Teile: Ruhe, Spannung, Kampf, Krise (eigene Basis unter Beschuss oder fast verloren), Triumph (kurz vor dem Sieg), dazu Auftakt und zwei Schlussstücke. `musik/klang.py` errechnet Gitarren, Bässe, Synthesizer, Trommeln, Metallschläge und Raumhall selbst; Orchesterinstrumente kommen aus den Klangsätzen MuseScore General und FluidR3 GM (beide MIT-Lizenz).

```bash
apt install ffmpeg fluidsynth fluid-soundfont-gm musescore-general-soundfont
python3 -m venv v && v/bin/pip install numpy scipy mido pyloudnorm
v/bin/python tools/ton/musik/bauen.py halmark          # ein Volk, einzelne Teile mit z. B. kampf1 dahinter
```

Im Spiel erkennt `src/render/stimmung.ts` die Lage, `src/render/musik.ts` wechselt auf dem Takt zwischen den Teilen. Jede Datei beginnt mit einem unhörbar abgeschnittenen Knack als Startmarke, damit der Einsatz in jedem Browser genau stimmt.
