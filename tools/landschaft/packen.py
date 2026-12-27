"""Packt Felsen, Zweige und Bodenbilder für src/render/natur.

Aufruf: python tools/landschaft/packen.py <Ordner fels aus felsen.py> <Ordner mit Zweigbildern> <Ordner mit Bodenbildern>
felsen.bin          zlib: u32 Kopflänge, Kopf als JSON (je Stein Maß und Lage), dann Punkte als int16, Normalen als int8, UV als uint16, Index als uint16
felsen_*, *_farbe   Farbe fast grau, die Landschaft tönt sie; *_form: Rot, Grün = Normale, Blau = Höhe
pflanzen.webp       2 x 2 Kacheln: Fichtenast, zweiter Fichtenast, Kiefernast, unten rechts Gras und Rinde
"""
import json
import os
import struct
import sys
import zlib

import numpy as np
from PIL import Image, ImageFilter

ZIEL = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'src', 'render', 'natur')
ATLAS = {'namaqualand_cliff_02': (0, 0, 1024), 'mountainside': (1024, 0, 1024), 'namaqualand_cliff_01': (0, 1024, 1024), 'namaqualand_boulder_02': (1024, 1024, 512),
         'namaqualand_boulder_03': (1536, 1024, 512), 'rock_moss_set_01': (1024, 1536, 512), 'rock_moss_set_02': (1536, 1536, 512)}
KURZ = {'namaqualand_cliff_02': 'wand', 'mountainside': 'hang', 'namaqualand_cliff_01': 'stufe', 'namaqualand_boulder_02': 'block', 'namaqualand_boulder_03': 'klotz', 'rock_moss_set_01': 'stein', 'rock_moss_set_02': 'brocken'}


def lin(p, modus='RGB'):
    return np.asarray(Image.open(p).convert(modus), np.float32) / 255


def speichern(a, name, q, **k):
    os.makedirs(ZIEL, exist_ok=True)
    p = os.path.join(ZIEL, name)
    Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(p, quality=q, method=6, **k)
    print(name, os.path.getsize(p) // 1024, 'KB')


def fuellen(a, da):
    """Leere Stellen aus immer gröberen Verkleinerungen füllen, damit an den Kanten nichts Fremdes durchscheint"""
    out, w = a * da[..., None], da.astype(np.float32)
    ebenen = [(out, w)]
    while ebenen[-1][0].shape[0] > 1:
        o, g = ebenen[-1]
        h, b = o.shape[0] // 2, max(o.shape[1] // 2, 1)
        ebenen.append((o[:h * 2, :b * 2].reshape(h, 2, b, 2, -1).sum((1, 3)), g[:h * 2, :b * 2].reshape(h, 2, b, 2).sum((1, 3))))
    voll = ebenen[-1][0] / np.maximum(ebenen[-1][1], 1e-6)[..., None]
    for o, g in ebenen[-2::-1]:
        gross = voll.repeat(2, 0).repeat(2, 1)[:o.shape[0], :o.shape[1]]
        voll = np.where(g[..., None] > 1e-3, o / np.maximum(g, 1e-3)[..., None], gross)
    return voll


def neutral(c, bunt, ziel, da=None, kontrast=1.):
    """Farbigkeit zurücknehmen und auf eine mittlere Helligkeit bringen"""
    h = c @ np.float32([.3, .55, .15])
    m = c[da].mean(0) if da is not None else c.mean((0, 1))
    c = c / m * (m @ np.float32([.3, .55, .15]))      # Grundton herausrechnen, nur die Unterschiede bleiben
    h2 = c @ np.float32([.3, .55, .15])
    c = h2[..., None] + (c - h2[..., None]) * bunt
    mh = h[da].mean() if da is not None else h.mean()
    return np.clip(ziel * np.maximum(c / mh, 0) ** kontrast, 0, 1)


def felsen(ordner):
    farbe, form = np.full((2048, 2048, 3), .45, np.float32), np.full((2048, 2048, 3), .5, np.float32)
    kopf, daten = [], b''
    for name, (x, y, n) in ATLAS.items():
        f, no, ao = (lin(os.path.join(ordner, f'{name}_{a}.png')) for a in ('farbe', 'form', 'schatten'))
        da = f.sum(2) > .02
        f = neutral(f, .22, .46, da, 1.15) * (.25 + .75 * ao[..., :1] ** .9)
        falsch = no[..., 2] < .55      # von innen getroffen: offene Rückseiten
        no[falsch] = (.5, .5, 1)
        farbe[y:y + n, x:x + n] = fuellen(f, da)
        form[y:y + n, x:x + n, :2] = no[..., :2]
        form[y:y + n, x:x + n, 2] = ao[..., 0]
        z = np.load(os.path.join(ordner, name + '.npz'))
        for i in range(len([k for k in z if k.endswith('_pos')])):
            p, nn, uv, ix = (z[f'{i}_{k}'] for k in ('pos', 'nor', 'uv', 'index'))
            sk = float(np.abs(p).max()) / 32767
            uv = np.c_[(x + uv[:, 0] * n) / 2048, (y + (1 - uv[:, 1]) * n) / 2048]
            teile = [np.c_[np.round(p / sk), np.zeros(len(p))].astype('<i2').tobytes(), np.c_[np.round(nn * 127), np.zeros(len(p))].astype('i1').tobytes(),
                     np.round(np.clip(uv, 0, 1) * 65535).astype('<u2').tobytes(), ix.astype('<u2').tobytes()]
            teile[3] += b'\0' * (-len(teile[3]) % 4)
            kopf.append({'art': KURZ[name], 'mass': [round(float(v), 3) for v in np.ptp(p, axis=0)], 'skala': sk, 'punkte': len(p), 'ecken': len(ix), 'ab': len(daten)})
            daten += b''.join(teile)
    k = json.dumps(kopf, separators=(',', ':')).encode()
    k += b' ' * (-(len(k) + 4) % 4)
    with open(os.path.join(ZIEL, 'felsen.bin'), 'wb') as f:
        f.write(zlib.compress(struct.pack('<I', len(k)) + k + daten, 9))
    speichern(farbe, 'felsen_farbe.webp', 80)
    speichern(form, 'felsen_form.webp', 84)


def pflanzen(ordner, boden):
    K = 512

    def ast(art, lagen, hell, bunt):
        """Mehrere Zweige übereinander, unten dunkler: (Bild, Drehung, Größe, seitlich, hoch)"""
        out = Image.new('RGBA', (K * 2, K * 2))
        for j, (i, dreh, gr, dx, dy) in enumerate(lagen):
            t = Image.open(os.path.join(ordner, f'zweig_{art}_sapling_medium_{i}.png')).convert('RGBA')
            t = t.resize((int(t.width * gr * K * 2 / 768), int(t.height * gr * K * 2 / 768)), Image.LANCZOS)
            a = np.asarray(t).astype(np.float32)
            a[int(t.height * .87):, :, 3] = 0      # Stammreste am Ansatz
            a[..., :3] = np.clip(((a[..., :3] / 255) ** .8) * 255 * hell * (.6 + .4 * j / max(len(lagen) - 1, 1)), 0, 255)
            l = a[..., :3].mean(-1, keepdims=True)
            a[..., :3] = np.clip(l + (a[..., :3] - l) * bunt, 0, 255)
            b = Image.new('RGBA', out.size)
            b.paste(Image.fromarray(a.astype(np.uint8)), (K - t.width // 2, int(K * 2 - t.height * .87)))
            out.alpha_composite(b.rotate(dreh, Image.BICUBIC, center=(K, K * 2 - 6), translate=(int(dx * K), int(-dy * K))))
        k = out.getbbox()
        return out.crop((k[0], k[1], k[2], K * 2)).resize((K - 12, K - 12), Image.LANCZOS)
    bild = Image.new('RGBA', (K * 2, K * 2))
    fichte = [(3, 24, .8, 0, 0), (5, -26, .78, 0, 0), (0, 14, .9, 0, .1), (2, -12, .9, .05, .12), (3, 0, 1.0, 0, .2), (0, -20, .8, 0, .06), (5, 8, .85, 0, .1)]
    bild.paste(ast('fir', fichte, 1.25, 1.0), (6, 6))
    bild.paste(ast('fir', [(5, -20, .85, 0, 0), (3, 18, .85, 0, .05), (2, 26, .8, 0, 0), (0, -6, 1.0, 0, .15), (2, -24, .8, 0, .05), (3, -4, .9, 0, .2)], 1.25, 1.0), (K + 6, 6))
    bild.paste(ast('pine', [(3, 22, .9, 0, 0), (0, -18, .9, 0, 0), (5, 6, 1.0, 0, .1), (0, 10, .95, 0, .12)], 1.3, 1.1), (6, K + 6))
    gras = Image.open(os.path.join(ordner, 'gras.png')).convert('RGBA')
    gras = gras.crop(gras.getbbox()).resize((K - 12, 330), Image.LANCZOS)
    bild.paste(gras, (K + 6, K + 6))
    rinde = Image.open(os.path.join(boden, 'rinde.jpg')).convert('RGBA').resize((K, K), Image.LANCZOS).crop((0, 0, K, 150))
    bild.paste(rinde, (K, 2 * K - 150))
    a = np.asarray(bild).astype(np.float32) / 255
    a = np.dstack([fuellen(a[..., :3], a[..., 3] > .5), a[..., 3]])
    speichern(a, 'pflanzen.webp', 84, exact=True)


def laub(ordner, boden):
    """Laub, Palmwedel, Gras und Rinde für warme Landschaften, aufgeteilt wie pflanzen.webp"""
    K = 512
    bild = Image.new('RGBA', (K * 2, K * 2))

    def hell(n, g, f):
        a = np.asarray(Image.open(os.path.join(ordner, n + '.png')).convert('RGBA')).astype(np.float32)
        a[..., :3] = np.clip((a[..., :3] / 255) ** g * 255 * f, 0, 255)
        t = Image.fromarray(a.astype(np.uint8))
        return t.crop(t.getbbox()).resize((K - 12, K - 12), Image.LANCZOS)

    def zweig(lagen):
        """Kleine Büschel versetzt übereinander, damit der Umriss ausfranst: (Bild, Drehung, Größe, x, y, Helligkeit)"""
        G = K - 12
        out = Image.new('RGBA', (G, G))
        for n, dreh, gr, x, y, f in lagen:
            b = hell(n, .8, f).rotate(dreh, Image.BICUBIC, expand=True)
            b = b.resize((int(b.width * gr), int(b.height * gr)), Image.LANCZOS)
            t = Image.new('RGBA', (G, G))
            t.paste(b, (int(G * x - b.width / 2), int(G * y - b.height / 2)))
            out.alpha_composite(t)
        return out
    bild.paste(zweig([('laub_1', 200, .5, .5, .55, .8), ('laub_1', 20, .42, .27, .66, 1.05), ('laub_1', 110, .4, .73, .7, 1.1), ('laub_1', 290, .44, .34, .33, 1.25), ('laub_1', 0, .42, .68, .36, 1.35), ('laub_1', 250, .3, .5, .16, 1.4)]), (6, 6))
    bild.paste(zweig([('laub_1', 90, .5, .46, .5, .85), ('laub_1', 160, .38, .76, .56, 1.1), ('laub_1', 45, .4, .24, .4, 1.2), ('laub_1', 300, .36, .4, .78, 1.05), ('laub_1', 10, .44, .6, .25, 1.35)]), (K + 6, 6))
    bild.paste(hell('palmwedel', 1., 1.), (6, K + 6))
    gras = Image.open(os.path.join(ordner, 'gras.png')).convert('RGBA')
    bild.paste(gras.crop(gras.getbbox()).resize((K - 12, 330), Image.LANCZOS), (K + 6, K + 6))
    bild.paste(Image.open(os.path.join(boden, 'rinde.jpg')).convert('RGBA').resize((K, K), Image.LANCZOS).crop((0, 0, K, 150)), (K, 2 * K - 150))
    a = np.asarray(bild).astype(np.float32) / 255
    speichern(np.dstack([fuellen(a[..., :3], a[..., 3] > .5), a[..., 3]]), 'laub.webp', 84, exact=True)


def boden(ordner):
    def form(n, st=1.):
        no, h = lin(os.path.join(ordner, n + '_nor_gl_1k.jpg')), lin(os.path.join(ordner, n + '_Displacement_1k.jpg'), 'L')
        lo, hi = np.percentile(h, (1, 99))
        return np.dstack([.5 + (no[..., :2] - .5) * st, (h - lo) / (hi - lo)])

    def farbe(n, bunt, ziel, kon=1.):
        c, ao = lin(os.path.join(ordner, n + '_Diffuse_1k.jpg')), lin(os.path.join(ordner, n + '_AO_1k.jpg'), 'L')
        return neutral(c, bunt, ziel, None, kon) * (.35 + .65 * ao[..., None])
    speichern(farbe('marble_cliff_06', .35, .5, 1.1), 'fels_farbe.webp', 80)
    speichern(form('marble_cliff_06'), 'fels_form.webp', 82)
    speichern(farbe('aerial_rocks_01', .38, .46, 1.1), 'geroell_farbe.webp', 80)
    speichern(form('aerial_rocks_01'), 'geroell_form.webp', 82)
    # trockenes Hochland: geschichteter Fels und Schotter behalten mehr von ihrer Farbe
    speichern(farbe('cliff_side', .8, .5, 1.05), 'bank_farbe.webp', 80)
    speichern(form('cliff_side'), 'bank_form.webp', 82)
    speichern(farbe('rocky_trail', .6, .5), 'schotter_farbe.webp', 78)
    speichern(form('rocky_trail'), 'schotter_form.webp', 78)
    speichern(farbe('sand_01', .5, .5, 1.1), 'sand_farbe.webp', 78)
    speichern(form('sand_01'), 'sand_form.webp', 78)
    speichern(farbe('leafy_grass', .7, .5), 'wiese_farbe.webp', 76)
    speichern(form('leafy_grass'), 'wiese_form.webp', 76)
    speichern(form('snow_02', 1.2)[::2, ::2], 'schnee_form.webp', 82)


if __name__ == '__main__':
    felsen(sys.argv[1])
    pflanzen(sys.argv[2], sys.argv[3])
    laub(sys.argv[2], sys.argv[3])
    boden(sys.argv[3])
