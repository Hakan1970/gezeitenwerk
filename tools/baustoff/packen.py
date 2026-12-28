"""Packt die Baustoffe der Häuser, Züge und Bahnbauten in zwei Bildstreifen: eine Lage je Stoff, von oben nach unten.

Aufruf: QUELLE=<Ordner mit tex/> python tools/baustoff/packen.py
farbe.webp: Farbe im Verhältnis zum Mittel des Stoffs, je Kanal sqrt(Verhältnis) / 2; die Grundfarbe kommt im Spiel vom Bauteil.
form.webp:  Rot und Grün Neigung (OpenGL), Blau Verschattung.
"""
import os
import numpy as np
from PIL import Image, ImageFilter

N = 512
# Reihenfolge wie LAGE in src/render/baustoff.ts; Zahl = Anteil der Eigenfarbe, der erhalten bleibt
LAGEN = [('plastered_wall_04', .5), ('factory_brick', .9), ('roof_tiles_14', .55), ('grey_roof_tiles_02', .8), ('weathered_brown_planks', .8), ('clay_plaster', .8),
         ('broken_wall', .7), ('medieval_blocks_03', .8), ('worn_corrugated_iron', .5), ('ganges_river_pebbles', .55), ('rusty_metal_02', 1)]
Q = os.path.join(os.environ['QUELLE'], 'tex')
ZIEL = os.path.join(os.path.dirname(__file__), '../../src/render/baustoff')


def lade(n, art, modus='RGB'):
    return Image.open(f'{Q}/{n}_{art}_1k.jpg').convert(modus).resize((N, N), Image.LANCZOS)


farbe, form = [], []
for name, eigen in LAGEN:
    b = lade(name, 'Diffuse')
    weich = lambda i, r: np.asarray(Image.fromarray(np.tile(np.asarray(i), (3, 3, 1))).filter(ImageFilter.GaussianBlur(r)).crop((N, N, 2 * N, 2 * N)), np.float32) / 255
    a = (np.asarray(b, np.float32) / 255) ** 2.2
    if name == 'rusty_metal_02':
        v = a / np.percentile(a, 85, axis=(0, 1))
    else:
        # große Flecken abschwächen, sonst sieht man die Kachelung
        gross = weich(b, 70) ** 2.2
        v = a / (a.mean((0, 1)) * .35 + gross * .65)
        grau = v @ np.array([.3, .59, .11], np.float32)
        v = grau[..., None] * (1 - eigen) + v * eigen
        v /= v.mean((0, 1))
    farbe.append(np.clip(np.sqrt(np.clip(v, 0, 4)) / 2 * 255 + .5, 0, 255).astype(np.uint8))
    n = np.asarray(lade(name, 'nor_gl'))[..., :2]
    ao = np.asarray(lade(name, 'AO', 'L'), np.float32) if os.path.exists(f'{Q}/{name}_AO_1k.jpg') else np.full((N, N), 255, np.float32)
    ao *= 250 / np.percentile(ao, 80)
    form.append(np.dstack([n, np.clip(ao, 0, 255).astype(np.uint8)]))
Image.fromarray(np.vstack(farbe)).save(f'{ZIEL}/farbe.webp', quality=82, method=6)
Image.fromarray(np.vstack(form)).save(f'{ZIEL}/form.webp', quality=86, method=6)
for d in ('farbe', 'form'):
    print(d, os.path.getsize(f'{ZIEL}/{d}.webp') // 1024, 'KB')
