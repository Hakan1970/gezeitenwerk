# Quellen der Baustoffe

Häuser, Bahnstrecke, Viadukt und Züge werden im Code gebaut (`haus.ts`, `bahn.ts`, `viadukt.ts`, `zug.ts` in `src/render`). Ihre Oberflächen sind Aufnahmen von [Poly Haven](https://polyhaven.com), Lizenz CC0:
plastered_wall_04, factory_brick, roof_tiles_14, grey_roof_tiles_02, weathered_brown_planks, clay_plaster, broken_wall, medieval_blocks_03, worn_corrugated_iron, ganges_river_pebbles, rusty_metal_02.

Neu erzeugen (Python mit `numpy`, `pillow`): `ZIEL=<Ordner> python tools/landschaft/laden.py tex <Namen>`, dann `QUELLE=<Ordner> python tools/baustoff/packen.py`. Das schreibt `src/render/baustoff`.
