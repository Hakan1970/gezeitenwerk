# Quellen der Landschaft

Alle Vorlagen stammen von [Poly Haven](https://polyhaven.com), Lizenz CC0. Umgestellt sind bisher „Verschneites Hochgebirge“ und „Gebirgspässe“ mit den Missionen (`NATUR` in `src/render/natur.ts`).

- Felsen: namaqualand_cliff_01, namaqualand_cliff_02, mountainside, namaqualand_boulder_02, namaqualand_boulder_03, rock_moss_set_01, rock_moss_set_02
- Pflanzen: fir_sapling_medium, pine_sapling_medium (auch die Rinde), grass_medium_02
- Boden: marble_cliff_06, aerial_rocks_01, cliff_side, rocky_trail, snow_02

Neu erzeugen (Python mit `bpy`, `numpy`, `pillow`): `laden.py` holt die Vorlagen, `felsen.py` backt die Felsen, `zweig.py` und `gras.py` rendern die Pflanzen, `packen.py` schreibt `src/render/natur`. Die Rinde liegt als `rinde.jpg` bei den Bodenbildern (pine_sapling_medium_bark_diff_1k.jpg).

Vergleichsbilder: `node e2e/landschaft.mjs hochgebirge`.
