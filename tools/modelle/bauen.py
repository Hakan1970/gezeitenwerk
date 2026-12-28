"""Macht aus den Blender-Modellen kleine Dateien fürs Spiel.

Aufruf: python tools/modelle/bauen.py <Blender-Projekt> [<volk>_<einheit> ...]   (Python mit bpy, numpy, pillow)

Je Eintrag in tabelle.py entstehen in src/render/modelle:
<volk>_<einheit>.bin        zlib: u32 Kopflänge, Kopf als JSON, dann Netz in zwei Feinheiten (a, b) und die Bewegungen als halbgenaue 3x4-Matrizen
<volk>_<einheit>_farbe.webp Farbe mit eingerechneter Verschattung, bei Soldaten mit Alpha
<volk>_<einheit>_form.webp  Rot, Grün = Normale, Blau = Rauheit
Aufbau eines Punkts: siehe BEWEGUNG in src/render/modelle.ts
"""
import io
import json
import os
import re
import struct
import subprocess
import sys
import zlib

import numpy as np
from PIL import Image

HIER = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HIER)
import tabelle  # noqa: E402

ZIEL = os.path.join(HIER, '..', '..', 'src', 'render', 'modelle')
TAKT = {'soldat': 20, 'gebaeude': 10, 'fahrzeug': 15}
DREIECKE = {'soldat': (1700, 480), 'gebaeude': (8000, 2000), 'fahrzeug': (6000, 1700)}
# Dreiecke der groben Fassung, wo sonst aus der Ferne Rotorblätter, Gitter, Triebwerke, Rohre oder Helme verschwinden
FERN = {'heli': 3000, 'transport': 3000, 'jet': 3000, 'drohne': 3000, 'flak': 3000, 'moerser': 6000, 'kundschafter': 4600, 'raketer': 4600, 'varnholt_heli': 4600, 'thalvor_heli': 4600, 'varnholt_salzwerk': 5000,
        'raketen': 900, 'soeldner': 900, 'scharf': 900, 'halmark_schuetzen': 900, 'pioniere': 720, 'sanitaeter': 720, 'sturm': 720, 'saboteure': 720, 'halmark_elite': 720, 'thalvor_elite': 720, 'varnholt_schuetzen': 720,
        'besatzung': 720, 'makler': 900, 'kumpel': 720, 'schuetzin': 900, 'sprengmeister': 900, 'agentin': 900, 'krad': 3000, 'kraehe': 3000, 'habicht': 3000, 'hornisse': 3000, 'schild': 900, 'flakturm': 3000}
BILD = {'soldat': 512, 'gebaeude': 1024, 'fahrzeug': 768}
WEG = 8.0      # Maßstab von aWeg
FAHRWERK = ('track', 'wheel', 'idler', 'sprocket', 'roller')
TYP = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
ANZ = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def matrix(t, r, s):
    """Verschiebung, Quaternionen (n, 4), Größe -> (n, 4, 4)"""
    x, y, z, w = (r / np.linalg.norm(r, axis=1, keepdims=True)).T
    m = np.zeros((len(r), 4, 4))
    m[:, 0, :3] = np.c_[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)]
    m[:, 1, :3] = np.c_[2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)]
    m[:, 2, :3] = np.c_[2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]
    m[:, :3, :3] *= s[:, None, :]
    m[:, :3, 3] = t
    m[:, 3, 3] = 1
    return m


class Glb:
    def __init__(s, pfad):
        d = open(pfad, 'rb').read()
        n = struct.unpack('<I', d[12:16])[0]
        s.j, s.b = json.loads(d[20:20 + n]), d[28 + n:]
        N = s.j['nodes']
        s.eltern = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
        kn = next(n for n in N if 'skin' in n)
        s.haut = s.j['skins'][kn['skin']]['joints']
        s.namen = [N[i]['name'] for i in s.haut]
        s.nummer = dict(zip(s.namen, s.haut))
        s.ibm = s.feld(s.j['skins'][kn['skin']]['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).astype(float)
        s.ruhe = {i: np.linalg.inv(m) for i, m in zip(s.haut, s.ibm)}      # Knochen in Ruhe, im Raum des Modells
        s.gelenk = {N[i]['name']: m[:3, 3] for i, m in s.ruhe.items()}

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
        me = next(m for m in s.j['meshes'] if not m['name'].startswith('UCX'))
        sam = {k: [] for k in 'PNUJWFML'}
        o = 0
        for p in me['primitives']:
            a = p['attributes']
            co = s.feld(a['POSITION'])
            l = np.zeros_like(co)
            for t in p.get('targets', []):
                l += s.feld(t['POSITION'])
            for k, v in zip('PNUJWL', (co, s.feld(a['NORMAL']), s.feld(a['TEXCOORD_0']), s.feld(a['JOINTS_0']).astype(int), s.feld(a['WEIGHTS_0']).astype(float), l)):
                sam[k].append(v)
            sam['F'].append(s.feld(p['indices']).reshape(-1, 3).astype(np.int64) + o)
            sam['M'] += [s.j['materials'][p['material']]['name']] * len(co)
            o += len(co)
        return {k: np.array(v) if k == 'M' else np.concatenate(v) for k, v in sam.items()}

    def bild(s, teil):
        for i in s.j['images']:
            if i['name'].endswith(teil):
                v = s.j['bufferViews'][i['bufferView']]
                return Image.open(io.BytesIO(s.b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]))

    def dauer(s, name):
        a = next(a for a in s.j['animations'] if a['name'] == name)
        return max(s.j['accessors'][q['input']]['max'][0] for q in a['samplers'])

    def pose(s, name, zeiten, fest):
        """Hautmatrizen (Zeit, Knochen, 4, 4) einer Bewegung. Knochen in fest bleiben in Ruhe"""
        a = next(a for a in s.j['animations'] if a['name'] == name)
        n = len(zeiten)
        spur = {}
        for c in a['channels']:
            q = a['samplers'][c['sampler']]
            t, v = s.feld(q['input'])[:, 0], s.feld(q['output']).astype(float)
            if q.get('interpolation') == 'STEP':
                w = v[np.clip(np.searchsorted(t, zeiten + 1e-5) - 1, 0, len(v) - 1)]
            else:
                if c['target']['path'] == 'rotation':      # kurzer Weg
                    v = v * np.cumprod(np.r_[1, np.where((v[1:] * v[:-1]).sum(1) < 0, -1, 1)])[:, None]
                w = np.stack([np.interp(zeiten, t, v[:, i]) for i in range(v.shape[1])], 1)
            spur.setdefault(c['target']['node'], {})[c['target']['path']] = w
        welt = {}

        def hole(i):
            if i in welt:
                return welt[i]
            e = s.eltern.get(i)
            e_ruhe = s.ruhe.get(e, np.eye(4))
            lokal = np.linalg.inv(e_ruhe) @ s.ruhe[i]
            m = np.repeat(lokal[None], n, 0)
            if s.j['nodes'][i]['name'] not in fest and i in spur:
                sp, no = spur[i], s.j['nodes'][i]
                m = matrix(sp.get('translation', np.repeat([no.get('translation', [0, 0, 0])], n, 0)), sp.get('rotation', np.repeat([no.get('rotation', [0, 0, 0, 1])], n, 0)),
                           sp.get('scale', np.repeat([no.get('scale', [1, 1, 1])], n, 0)))
                if e not in s.ruhe:      # Wurzel: Drehung von Blender nach glTF steckt im Rahmen darüber
                    m = s.rahmen()[None] @ m
            welt[i] = (hole(e) if e in s.ruhe else np.eye(4)[None]) @ m
            return welt[i]
        return np.stack([hole(i) @ b for i, b in zip(s.haut, s.ibm)], 1)

    def rahmen(s):
        """Lage des Skelettrahmens im Raum des Modells"""
        i = next(i for i in s.haut if s.eltern.get(i) not in s.ruhe)
        m, e = np.eye(4), s.eltern.get(i)
        while e is not None:
            no = s.j['nodes'][e]
            m = matrix(np.array([no.get('translation', [0, 0, 0])], float), np.array([no.get('rotation', [0, 0, 0, 1])], float), np.array([no.get('scale', [1, 1, 1])], float))[0] @ m
            e = s.eltern.get(e)
        return m

    def ahnen(s, k):
        i, r = s.nummer[k], []
        while i in s.ruhe:
            r.append(s.j['nodes'][i]['name'])
            i = s.eltern.get(i)
        return r


def baue(wurzel, volk, art, sorte, eintrag):
    modell, lang = eintrag[0], eintrag[1]
    mid, name = f'{volk}_{modell}', f'{volk}_{art}'
    ordner = os.path.join(wurzel, 'modelle', volk, mid)
    voll = Glb(os.path.join(ordner, mid + '.glb'))
    X = voll.netz()
    K0 = np.array(voll.namen)[X['J'][np.arange(len(X['J'])), X['W'].argmax(1)]]
    opt = eintrag[2] if len(eintrag) > 2 and isinstance(eintrag[2], dict) else {}
    tuerme, rohre, rueck, ladung = (opt.get(k, []) for k in ('turm', 'rohr', 'rueck', 'ladung'))
    dreh = opt.get('dreh', {})
    if sorte == 'soldat':
        felder = eintrag[2]
    elif sorte == 'gebaeude':
        da = [a['name'] for a in voll.j['animations']]
        felder = opt.get('feld', [f for f in ('idle_loop', 'open') if f in da])
    else:
        felder = opt.get('feld', [])
    # ---- Maßstab: Rohre zählen nicht zur Länge, bei Gebäuden gilt die größere Seite
    rumpf = np.array([not any(a.startswith(('barrel', 'recoil', 'rotor', 'arm_', 'boom', 'bucket', 'dipper', 'stick')) for a in voll.ahnen(k)) for k in K0])
    gr = np.ptp(X['P'][rumpf], 0)
    mass = float(1.0 if sorte == 'soldat' else -lang if lang < 0 else lang / (max(gr[0], gr[2]) if sorte == 'gebaeude' else gr[2]))
    # ---- Bewegungen: nur bewegte Knochen bekommen eine Spalte
    fest = set() if sorte == 'soldat' else {'root', 'hull', *tuerme, *rohre, *rueck, *dreh} | {k for k in voll.namen if k.startswith(FAHRWERK)}
    reihen, clips, zeile = [np.repeat(np.eye(4)[None, None], len(voll.namen), 1)], {}, 1
    kanal = {}
    for f in felder:
        d = voll.dauer(f)
        n = max(2, min(600, int(round(d * TAKT[sorte])) + 1))
        m = voll.pose(f, np.linspace(0, d, n), fest)
        clips[f] = [zeile, n, round(d, 3)]
        zeile += n
        reihen.append(m)
        for i, k in enumerate(voll.namen):
            if np.ptp(m[:, i], 0).max() > 1e-3 or abs(m[0, i] - np.eye(4)).max() > 1e-3:
                kanal.setdefault(k, 2 if f == 'open' else 1)
    alle = np.concatenate(reihen)
    alle[:, :, :3, 3] *= mass
    spalten = [k for k in voll.namen if k in kanal]
    if sorte == 'soldat':      # Finger bewegen sich mit der Hand, gleiche Knochen teilen sich eine Spalte
        spalten = list(voll.namen)
    spalte = {k: i + 1 for i, k in enumerate(spalten)}
    M = np.concatenate([np.repeat(np.eye(4)[None, None], len(alle), 0), alle[:, [voll.namen.index(k) for k in spalten]]], 1) if spalten else None
    # ---- Kettenschritt
    kette = np.char.startswith(K0, 'track')
    lauf0, glied = X['L'][kette] * mass, 0.0
    if kette.any():
        glied = round(float(np.median(np.linalg.norm(lauf0, axis=1))), 5)
        unten = X['P'][kette][:, 1] < np.percentile(X['P'][kette][:, 1], 15)
        if np.median(lauf0[unten][:, 2]) > 0:
            lauf0 = -lauf0      # beim Vorwärtsfahren läuft die Kette unten nach hinten
        from scipy.spatial import cKDTree
        baum = cKDTree(X['P'][kette])
    rund = {k: float(np.linalg.norm((X['P'][K0 == k] - voll.gelenk[k])[:, 1:], axis=1).max()) * mass for k in set(K0) if k.startswith(FAHRWERK[1:])}
    # ---- Angaben fürs Spiel
    hoch = X['P'][:, 1].max() * mass
    # Mündungen: vorderster Punkt jedes Rohrs
    mund = []
    for k in opt.get('mund', rohre):
        p = X['P'][[k in voll.ahnen(b) for b in K0]]
        v = p[p[:, 2] > p[:, 2].max() - 0.12].mean(0) * mass
        t = next((i for i, x in enumerate(tuerme) if x in voll.ahnen(k)), -1)
        mund.append([t, rohre.index(k) if k in rohre else -1, *(round(float(x), 3) for x in v)])
    kopf = {'art': sorte, 'mass': [round(float(x) * mass, 3) for x in np.ptp(X['P'][rumpf], 0)], 'hoch': round(float(hoch), 3), 'glied': glied, 'clips': clips,
            'turm': [[round(float(x) * mass, 4) for x in voll.gelenk[k]] for k in tuerme], 'rohr': [[round(float(x) * mass, 4) for x in voll.gelenk[k]] for k in rohre],
            'mund': mund, 'netz': {}, 'spalten': len(spalten) + 1, 'zeilen': len(alle) if spalten else 0, 'maske': bool((X['M'] == 'M_Alpha').any())}
    daten = bytearray()

    def lege(a):
        while len(daten) % 4:
            daten.append(0)
        o = len(daten)
        daten.extend(a.tobytes())
        return o
    if spalten:
        kopf['bewegung'] = lege(np.concatenate([M[:, :, :3, :]], 0).astype(np.float16))
    for stufe, ziel in zip('ab', DREIECKE[sorte]):
        if art == 'bastion':
            ziel = int(ziel * 1.6)
        if stufe == 'b':
            ziel = FERN.get(name, FERN.get(art, ziel))
        g = Glb(leicht(ordner, mid, ziel))
        Y = g.netz()
        P, W = Y['P'] * mass, Y['W'] / Y['W'].sum(1, keepdims=True)
        rang = np.argsort(-W, 1)
        zeil = np.arange(len(P))
        N1, N2, w1 = g.namen, g.namen, W[zeil, rang[:, 0]]
        k1 = np.array(N1)[Y['J'][zeil, rang[:, 0]]]
        k2 = np.array(N2)[Y['J'][zeil, rang[:, 1]]] if W.shape[1] > 1 else k1
        G, A = np.zeros((len(P), 4), np.uint8), np.zeros((len(P), 4))
        G[:, 3] = np.isin(Y['M'], ['M_Team']) * 1 + np.isin(Y['M'], ['M_Glow']) * 2
        for k in set(k1):
            s, ah = k1 == k, voll.ahnen(k)
            if sorte == 'soldat':
                continue
            t = next((i + 1 for i, x in enumerate(tuerme) if x in ah), 0)
            r = next((i + 1 for i, x in enumerate(rohre) if x in ah), 0)
            G[s, 0] = t + 4 * r + (128 if any(x in ah for x in rueck) else 0)
            sp = next((x for x in ah if x in spalte), None)      # auch Kinder ohne eigene Bewegung wandern mit
            G[s, 2] = (spalte[k] if k in spalte else spalte[sp] if sp else 0) + (128 if kanal.get(k if k in spalte else sp) == 2 else 0)
            if any(x in ah for x in ladung):
                G[s, 3] |= 4
                A[s, 1] = P[s][:, 1].min()
            seite = 1 if re.search(r'(_L|\dL|FL|ML|RL)', k) else 2
            lenk = next((x for x in ah if x.startswith('steer')), None)
            if k.startswith('track'):
                G[s, 1] = 2 + seite
                A[s, :3] = lauf0[baum.query(Y['P'][s])[1]]
            elif k.startswith(FAHRWERK):
                G[s, 1] = seite
                A[s] = [*(voll.gelenk[k] * mass), rund.get(k, 0.3)]
                if lenk or k in ('wheel_FL', 'wheel_FR') and volk + modell != 'halmarkfoerderlaster':
                    G[s, 1] += 16
            elif lenk:
                G[s, 1] = 16
                A[s, :3] = voll.gelenk[lenk] * mass
            d = next((x for x in ah if x in dreh), None)
            if d:
                G[s, 1] = 5 + 'xyz'.index(dreh[d][-1]) + (8 if dreh[d][0] == '-' else 0)
                A[s, :3] = voll.gelenk[d] * mass
        if sorte == 'soldat':      # zwei stärkste Knochen und Gewicht des ersten
            G[:, 0] = [spalte[k] for k in k1]
            G[:, 1] = [spalte[k] for k in k2]
            zw = W[zeil, rang[:, 1]] if W.shape[1] > 1 else np.zeros(len(P))
            G[:, 2] = np.round(w1 / (w1 + zw) * 255)
        sk = float(np.abs(P).max())
        F = Y['F']
        assert len(P) < 65536, name
        kopf['netz'][stufe] = {'punkte': len(P), 'ecken': int(F.size), 'skala': round(sk / 32767, 10),
                               'pos': lege(np.c_[np.round(P / sk * 32767), np.zeros(len(P))].astype(np.int16)), 'nor': lege(np.c_[np.round(Y['N'] * 127), np.zeros(len(P))].astype(np.int8)),
                               'uv': lege(np.round(np.clip(Y['U'], 0, 1) * 65535).astype(np.uint16)), 'glied': lege(G), 'index': lege(F.astype(np.uint16).ravel())}
        if sorte == 'fahrzeug' or tuerme or dreh or ladung:
            kopf['netz'][stufe]['weg'] = lege(np.round(np.clip(A / WEG, -1, 1) * 32767).astype(np.int16))
    os.makedirs(ZIEL, exist_ok=True)
    h = json.dumps(kopf, separators=(',', ':')).encode()
    h += b' ' * (-(len(h)) % 4)
    open(os.path.join(ZIEL, name + '.bin'), 'wb').write(zlib.compress(struct.pack('<I', len(h)) + h + bytes(daten), 9))
    # ---- Bilder
    q = BILD[sorte]
    farbe, normal, orm = (voll.bild(n).resize((q, q), Image.LANCZOS) for n in ('farbe', 'normal', 'orm'))
    o = np.asarray(orm.convert('RGB'), np.float32) / 255
    f = np.asarray(farbe.convert('RGBA'), np.float32)
    rgb = (f[..., :3] * (0.45 + 0.55 * o[..., :1])).clip(0, 255)
    b = np.dstack([rgb, f[..., 3]]) if kopf['maske'] else rgb
    Image.fromarray(b.astype(np.uint8)).save(os.path.join(ZIEL, name + '_farbe.webp'), quality=80, method=6)
    n = np.asarray(normal.convert('RGB'))
    Image.fromarray(np.dstack([n[..., 0], n[..., 1], (o[..., 1] * 255).astype(np.uint8)])).save(os.path.join(ZIEL, name + '_form.webp'), quality=74, method=6)
    print('FERTIG', name, 'Maßstab', round(mass, 3), 'Dreiecke', [v['ecken'] // 3 for v in kopf['netz'].values()], 'Spalten', len(spalten), 'Zeilen', len(alle), kopf['mass'], 'hoch', kopf['hoch'],
          sum(os.path.getsize(os.path.join(ZIEL, x)) for x in (name + '.bin', name + '_farbe.webp', name + '_form.webp')) // 1024, 'KB', flush=True)


def leicht(ordner, mid, ziel):
    """Leichte Fassung aus der .blend rechnen; liefert den Pfad einer vorläufigen .glb"""
    import bpy
    stil = os.path.join(ordner, '..', '..', '..', 'stil')
    if stil not in sys.path:
        sys.path.insert(0, stil)
    import ausgabe as A
    pfad = f'/tmp/modell_{mid}_{ziel}.glb'
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ordner, mid + '.blend'))
    ob = bpy.data.objects[mid]
    rig = ob.parent
    rig.data.pose_position = 'REST'
    neu = A.leichter(ob, ziel / A.dreiecke(ob), mid + '_L')
    rig.data.pose_position = 'POSE'
    for m in neu.data.materials:      # Bilder kommen aus dem vollen Modell
        for no in list(m.node_tree.nodes):
            if no.type == 'TEX_IMAGE':
                m.node_tree.nodes.remove(no)
    A.export([rig, neu], pfad, anim=False)
    return pfad


def liste():
    for sorte, tab in (('fahrzeug', tabelle.FAHRZEUGE), ('gebaeude', tabelle.GEBAEUDE), ('soldat', tabelle.SOLDATEN)):
        for volk, e in tab.items():
            for art, x in e.items():
                yield f'{volk}_{art}', (volk, art, sorte, x)


if __name__ == '__main__':
    alles = dict(liste())
    fremd = [n for n in sys.argv[2:] if n not in alles]
    if fremd:      # sonst ruft sich das Skript mit demselben Namen endlos selbst auf
        sys.exit(f'Unbekannt: {", ".join(fremd)}. Erwartet wird volk_art aus tabelle.py, etwa halmark_panzer.')
    if len(sys.argv) == 3 and sys.argv[2] in alles:
        baue(sys.argv[1], *alles[sys.argv[2]])
    else:
        namen = sys.argv[2:] or list(alles)
        lauf = subprocess.run(['xargs', '-P', '4', '-I{}', sys.executable, os.path.abspath(__file__), sys.argv[1], '{}'], input='\n'.join(namen), text=True)
        sys.exit(lauf.returncode)
