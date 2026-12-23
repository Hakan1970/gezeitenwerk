# Quellen der Tondateien

`bauen.py` erzeugt Geräusche, Umgebung und Menümusik in `src/render/ton`, `schneiden.py` die Funksprüche.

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

Umgebungsklänge, ebenfalls Freesound über FSD50K, CC0 1.0:

| Nummer | Titel | Von | Seite |
|---|---|---|---|
| 20062 | Cicada 1 euroblues.wav | euroblues | https://freesound.org/s/20062/ |
| 54545 | distant_dog.wav | Heigh-hoo | https://freesound.org/s/54545/ |
| 54973 | crow1.wav | davidworksonline | https://freesound.org/s/54973/ |
| 157870 | Owl in Arkansas Backyard 01 | gfrog | https://freesound.org/s/157870/ |
| 219047 | Church Clock Strikes 1.wav | JarredGibb | https://freesound.org/s/219047/ |
| 232882 | cardboard_factory_machine-014.wav | lagezon | https://freesound.org/s/232882/ |
| 246259 | Crickets.wav | Mike888 | https://freesound.org/s/246259/ |
| 340632 | Factory_Crane_Bang.wav | mickyman5000 | https://freesound.org/s/340632/ |
| 340634 | Factory_Crane_Roll.wav | mickyman5000 | https://freesound.org/s/340634/ |
| 340708 | Hand_Crane.wav | mickyman5000 | https://freesound.org/s/340708/ |
| 344573 | City_Ambience_Cars_Night.wav | kmyers1316 | https://freesound.org/s/344573/ |
| 344887 | Sound Of Strong Wind.mp3 | thearxx08 | https://freesound.org/s/344887/ |
| 346318 | raven x3 | nielstii | https://freesound.org/s/346318/ |
| 380156 | Howl_Echo.wav | taure | https://freesound.org/s/380156/ |
| 387543 | corvo.mp3 | sonia98cristina | https://freesound.org/s/387543/ |
| 400992 | Winter Winds | UrsaDaBear | https://freesound.org/s/400992/ |
| 403048 | water_forest_stream_03_l.wav | teadrinker | https://freesound.org/s/403048/ |
| 407013 | Wind_Arctic_Storm_Breeze-001.wav | erothebest | https://freesound.org/s/407013/ |
| 422865 | WindWhistle2.wav | ciaranm758 | https://freesound.org/s/422865/ |
| 427085 | Forest Birds singing | Maxyspb | https://freesound.org/s/427085/ |
| 429156 | great_tit.wav | isbeorn | https://freesound.org/s/429156/ |

Prasselnder Sand (`koernig()`), Rotor und Triebwerk der Flugzeuge sind künstlich erzeugt, siehe `rotor()` und `duese()` in `bauen.py`.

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
