"""Macht aus den Blender-Modellen (.glb) kleine Dateien fürs Spiel.

Aufruf: python tools/modelle/bauen.py <ordner mit modelle/> [<id> ...]   (braucht numpy, pillow, scipy)

Je Modell entstehen in src/render/modelle: <id>.bin (Netz in zwei Feinheiten, Ketten in einer, quantisiert) sowie <id>_farbe.webp, <id>_normal.webp
und <id>_maske.webp (Rot = Teamfarbe, Grün = Rauheit, Blau = Leuchten).
Netzteile: wanne, turm, rohr, ketteL, ketteR. Kettenglieder tragen den Weg zum nächsten Glied (lauf), Räder ihre Achse (achse).
"""
import io
import json
import os
import struct
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.spatial import cKDTree

HIER = os.path.dirname(os.path.abspath(__file__))
ZIEL = os.path.join(HIER, '..', '..', 'src', 'render', 'modelle')
GROESSE = 1024
MASS = 0.68      # Modelle in echten Metern -> Maßstab des Spiels
TYP = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
ANZ = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
TEILE = ('wanne', 'turm', 'rohr', 'ketteL', 'ketteR')


class Glb:
    def __init__(s, pfad):
        d = open(pfad, 'rb').read()
        n = struct.unpack('<I', d[12:16])[0]
        s.j, s.b = json.loads(d[20:20 + n]), d[28 + n:]

    def feld(s, i):
        a = s.j['accessors'][i]
        t, k = TYP[a['componentType']], ANZ[a['type']]
        if 'bufferView' in a:
            v = s.j['bufferViews'][a['bufferView']]
            r = np.frombuffer(s.b, t, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k).copy()
        else:
            r = np.zeros((a['count'], k), t)
        if 'sparse' in a:
            sp = a['sparse']
            v = s.j['bufferViews'][sp['indices']['bufferView']]
            ix = np.frombuffer(s.b, TYP[sp['indices']['componentType']], sp['count'], v.get('byteOffset', 0) + sp['indices'].get('byteOffset', 0))
            v = s.j['bufferViews'][sp['values']['bufferView']]
            r[ix] = np.frombuffer(s.b, t, sp['count'] * k, v.get('byteOffset', 0) + sp['values'].get('byteOffset', 0)).reshape(-1, k)
        return r

    def netz(s):
        """Körper als Punkte, Normalen, UV, stärkster Knochen, Dreiecke, Material je Dreieck, Kettenschritt"""
        me = next(m for m in s.j['meshes'] if not m['name'].startswith('UCX'))
        kn = next(n for n in s.j['nodes'] if 'skin' in n)
        haut = s.j['skins'][kn['skin']]
        namen = [s.j['nodes'][i]['name'] for i in haut['joints']]
        ibm = s.feld(haut['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
        s.gelenk = {n: np.linalg.inv(m)[:3, 3] for n, m in zip(namen, ibm)}
        P, N, U, K, F, M, L, o = [], [], [], [], [], [], [], 0
        for p in me['primitives']:
            a = p['attributes']
            co = s.feld(a['POSITION'])
            P.append(co)
            N.append(s.feld(a['NORMAL']))
            U.append(s.feld(a['TEXCOORD_0']))
            J, W = s.feld(a['JOINTS_0']), s.feld(a['WEIGHTS_0'])
            K.append(np.array(namen)[J[np.arange(len(J)), W.argmax(1)]])
            l = np.zeros_like(co)
            for t in p.get('targets', []):
                l += s.feld(t['POSITION'])
            L.append(l)
            f = s.feld(p['indices']).reshape(-1, 3).astype(np.int64) + o
            F.append(f)
            M += [s.j['materials'][p['material']]['name']] * len(f)
            o += len(co)
        return [np.concatenate(x) for x in (P, N, U, K, F)] + [np.array(M), np.concatenate(L)]

    def bild(s, teil):
        for i in s.j['images']:
            if i['name'].endswith(teil):
                v = s.j['bufferViews'][i['bufferView']]
                return Image.open(io.BytesIO(s.b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])).convert('RGB')


def teil_von(k):
    """Knochen -> Netzteil"""
    if k == 'barrel':
        return 'rohr'
    if k in ('turret',) or k.startswith('hatch'):
        return 'turm'
    if k.startswith(('track', 'wheel', 'idler', 'sprocket', 'roller')):
        return 'ketteL' if '_L' in k else 'ketteR'
    return 'wanne'


def baue(wurzel, mid):
    ordner = os.path.join(wurzel, 'modelle', mid.split('_')[0], mid)
    voll = Glb(os.path.join(ordner, mid + '.glb'))
    P0, _, U0, K0, F0, M0, L0 = voll.netz()
    kette = np.char.startswith(K0, 'track')
    baum = cKDTree(P0[kette])
    lauf0 = L0[kette]
    unten = P0[kette][:, 1] < np.percentile(P0[kette][:, 1], 15)
    if np.median(lauf0[unten][:, 2]) > 0:
        lauf0 = -lauf0      # beim Vorwärtsfahren läuft die Kette unten nach hinten
    kopf = {'teile': {}, 'gelenk': {k: [round(float(x) * MASS, 4) for x in voll.gelenk[k]] for k in ('turret', 'barrel')}}
    roh = P0[K0 == 'barrel']
    kopf['muendung'] = round(float(roh[:, 2].max() - voll.gelenk['barrel'][2]) * MASS, 4)
    kopf['lauf'] = round(float(np.median(np.linalg.norm(lauf0, axis=1))) * MASS, 5)
    kopf['mass'] = [round(float(x) * MASS, 3) for x in np.ptp(P0[K0 != 'barrel'], 0)]
    daten = bytearray()

    def lege(a):
        while len(daten) % 4:
            daten.append(0)
        o = len(daten)
        daten.extend(a.tobytes())
        return o
    for stufe in (1, 2):
        g = Glb(os.path.join(ordner, f'{mid}_LOD{stufe}.glb'))
        P, N, U, K, F, _, _ = g.netz()
        L = np.zeros_like(P)
        A = np.zeros((len(P), 2), np.float32)
        t = np.char.startswith(K, 'track')
        L[t] = lauf0[baum.query(P[t])[1]]
        for k in set(K):
            if k.startswith(('wheel', 'idler', 'sprocket', 'roller')):
                A[K == k] = g.gelenk[k][1:]
        teil = np.array([teil_von(k) for k in K])
        for n in TEILE:
            if n.startswith('kette') and stufe == 1:
                continue      # feine Ketten kosten drei Viertel der Dreiecke und fallen im Spiel nicht auf
            f = F[(teil[F] == n).all(1)]
            nr, neu = np.unique(f, return_inverse=True)
            f = neu.reshape(-1, 3)
            p = P[nr].copy()
            if n in ('turm', 'rohr'):
                p -= voll.gelenk['turret' if n == 'turm' else 'barrel']
            p *= MASS
            sk = float(np.abs(p).max()) or 1
            e = {'punkte': len(nr), 'ecken': int(f.size), 'skala': round(sk / 32767, 10),
                 'pos': lege(np.c_[np.round(p / sk * 32767), np.zeros(len(p))].astype(np.int16)), 'nor': lege(np.c_[np.round(N[nr] * 127), np.zeros(len(p))].astype(np.int8)),
                 'uv': lege(np.round(np.clip(U[nr], 0, 1) * 65535).astype(np.uint16)), 'index': lege(f.astype(np.uint16).ravel())}
            if n.startswith('kette'):      # Weg eines Glieds, Achse (y, z) des Rads
                e['lauf'] = lege((np.c_[L[nr], np.zeros(len(p))] * MASS / 0.5 * 32767).round().clip(-32767, 32767).astype(np.int16))
                e['achse'] = lege((A[nr] * MASS / 8 * 32767).round().astype(np.int16))
            kopf['teile'][f'{n}{stufe}'] = e
    os.makedirs(ZIEL, exist_ok=True)
    h = json.dumps(kopf, separators=(',', ':')).encode()
    h += b' ' * (-len(h) % 4)
    open(os.path.join(ZIEL, mid + '.bin'), 'wb').write(struct.pack('<I', len(h)) + h + bytes(daten))
    # ---- Bilder
    q = GROESSE
    farbe, normal, orm = (voll.bild(n).resize((q, q), Image.LANCZOS) for n in ('farbe', 'normal', 'orm'))
    maske = {}
    for name in ('M_Team', 'M_Glow'):
        b = Image.new('L', (q * 2, q * 2))
        z = ImageDraw.Draw(b)
        for f in F0[M0 == name]:
            z.polygon([tuple(x) for x in U0[f] * q * 2], fill=255)
        maske[name] = np.array(b.filter(ImageFilter.MaxFilter(5)).resize((q, q), Image.BOX))
    o = np.asarray(orm, np.float32) / 255
    f = np.asarray(farbe, np.float32) * (0.45 + 0.55 * o[..., :1])
    Image.fromarray(f.clip(0, 255).astype(np.uint8)).save(os.path.join(ZIEL, mid + '_farbe.webp'), quality=82, method=6)
    normal.save(os.path.join(ZIEL, mid + '_normal.webp'), quality=80, method=6)
    Image.fromarray(np.dstack([maske['M_Team'], (o[..., 1] * 255).astype(np.uint8), maske['M_Glow']])).save(os.path.join(ZIEL, mid + '_maske.webp'), quality=70, method=6)
    print(mid, {k: v['ecken'] // 3 for k, v in kopf['teile'].items()}, {k: v for k, v in kopf.items() if k != 'teile'},
          sum(os.path.getsize(os.path.join(ZIEL, x)) for x in os.listdir(ZIEL) if x.startswith(mid)) // 1024, 'KB')


if __name__ == '__main__':
    for m in sys.argv[2:] or [f'{v}_kampfpanzer' for v in ('halmark', 'varnholt', 'thalvor')]:
        baue(sys.argv[1], m)
