"""Thalvor: Frachtkonzern mit Privatarmee. fis-Moll, 117 Schläge in Ruhe und Spannung, 156 im Gefecht (Verhältnis 3 zu 4).

Hauptmotiv "Konvoi": fis cis h gis a e fis im Rhythmus 3+3+2+4+2+2 Sechzehntel. Es steckt in jedem Teil,
als Glocke, Sequenz, Bassriff, verengt auf Halbtöne oder groß im Blech.
"""
import re
import numpy as np
import klang
from klang import *

RT, KT = 117, 156
_TON = dict(c=0, cis=1, d=2, dis=3, e=4, eis=5, f=5, fis=6, g=7, gis=8, a=9, ais=10, h=11, his=12)
def N(text): return [_TON[a] + 12 * (int(o) + 1) for a, o in re.findall(r'([a-z]+)(\d)', text)]
def st(g):
    """Stufe der fis-Moll-Leiter (0 = fis4) als Tonhöhe; halbe Werte erhöhen um einen Halbton (6.5 = eis5)"""
    i = int(np.floor(g)); return 66 + 12 * (i // 7) + (0, 2, 3, 5, 7, 8, 10)[i % 7] + (1 if g != i else 0)

# Melodiezellen aus (Dauer, Stufe): Ruf, Antwort, Abschluss; ENG in Halbtönen
RUF = [(.75, 0), (.75, 4), (.5, 3), (1, 1), (.5, 2), (.5, -1), (3, 0), (1, None)]
ANTWORT = [(.75, 0), (.75, 4), (.5, 5), (1, 6), (.5, 4), (.5, 3), (3, 1), (1, None)]
HEIM = [(.75, 2), (.75, 6), (.5, 5), (1, 3), (.5, 4), (.5, 1), (2, 2), (1, 1), (1, -.5)]
ENG = [(.75, 0), (.75, 6), (.5, 5), (1, 1), (.5, 2), (.5, -1), (3, 0), (1, None)]
RIFF = RUF[:6]
RIFF2 = [(.5, 0), (.25, None), (.25, 0), (.5, -1), (.5, 0), (.75, 2), (.75, 1), (.5, -1)]
def linie(s, t, zellen, vel=90, grad=0, okt=0, mal=1.0, kuerze=.92, halb=False):
    """Zellen spielen: grad versetzt leitereigen, mal streckt, halb liest Halbtöne statt Stufen"""
    for i, (d, g) in enumerate(zellen):
        if g is not None: s.note(t, d * mal * kuerze, (66 + g if halb else st(g + grad)) + 12 * okt, vel * (1.06 if i == 0 else .93 + .05 * (d > .5)))
        t += d * mal
    return t

# Akkordlagen ohne liegende Halbtöne
AK = {k: N(v) for k, v in dict(fis='fis3 cis4 e4 a4', fis9='fis3 cis4 gis4 h4', fisq='fis3 h3 e4 a4', d='d3 a3 cis4 fis4', d6='fis3 a3 d4 e4', a='a3 cis4 e4 h4', ae='e3 a3 cis4 h4',
      h='h3 d4 fis4 a4', h9='h2 fis3 cis4 a4', e='e3 h3 e4 gis4', e6='e3 h3 cis4 gis4', cism='cis3 gis3 e4 h4', sus='cis3 gis3 fis4 h4', dom='cis3 gis3 eis4 h4', g='g3 h3 d4 fis4',
      am='a3 c4 e4 g4', f='f3 a3 c4 g4', gd='g3 d4 h4', fisv='fis3 h3 cis4 fis4', dim='fis3 a3 c4 dis4').items()}
def akkorde(s, t, text, dauer=4, vel=70, okt=0, kuerze=.97):
    for i, a in enumerate(text.split()):
        if a != '.': s.akkord(t + i * dauer, dauer * kuerze, [h + 12 * okt for h in AK[a]], vel)
def seq(s, t, bis, toene, idx, vel=70, schritt=.25, akz=(1, .6, .75, .55), dauer=None):
    """Sequenz: idx wählt aus toene ('.' = Pause) und läuft unabhängig von der Akzentreihe, so verschieben sich Fahrpläne"""
    idx = idx.split() if isinstance(idx, str) else idx; i = 0
    while t < bis - 1e-6:
        c = idx[i % len(idx)]
        if c != '.': s.note(t, dauer or schritt * .9, toene[int(c) % len(toene)], vel * akz[i % len(akz)])
        t += schritt; i += 1
def raster(s, t, takte, hoehe=60, vel=95, lang=4, **k):
    for i, m in enumerate(takte): s.muster(t + i * lang, m, hoehe, vel, **k)

# ---------------------------------------------------------------- eigene Klänge und Effekte
def stoerfunk(h, d, v, r):
    """abgehackter Funkfetzen: Rauschen, Trägerpfeifen und Datentöne"""
    n = int((d + .05) * SR); t = np.arange(n) / SR; m = max(int(d / .034), 1)
    stufe = np.repeat(r.choice([0, 1, 1, .5, .15], m + 3), int(.034 * SR) + 1)[:n]; fsk = np.repeat(r.choice([1150, 1500, 1500, 2100], m * 2 + 5), int(.017 * SR) + 1)[:n]
    y = band(r.normal(0, 1, n), 700, 3400) * .6 + .35 * np.sin(2 * np.pi * np.cumsum(fsk) / SR) * (r.random() < .7)
    return band(saettigung(y * tief(stufe, 180, 1), 2), 500, 4200) * _rand(n) * v * .5
def _rand(n, ms=4):
    m = min(int(ms * SR / 1000), n // 2); e = np.ones(n); e[:m] = np.linspace(0, 1, m); e[-m:] = np.linspace(1, 0, m); return e
def relais(h, d, v, r):
    """Schaltschütz: trockenes Klacken mit kleinem Körper"""
    n = int(.12 * SR); t = np.arange(n) / SR; k = 2 ** ((h - 60) / 12)
    return (np.sin(2 * np.pi * 420 * k * t) * np.exp(-t * 70) + band(r.normal(0, 1, n), 1200, 5200) * np.exp(-t * 190) * 1.3 + .5 * np.sin(2 * np.pi * 1130 * k * t) * np.exp(-t * 110)) * v * .5
def tasten(h, d, v, r):
    """kühles FM-Tastenklavier"""
    n = int((d + .5) * SR); t = np.arange(n) / SR; f = hz(h)
    y = np.sin(2 * np.pi * f * t + 1.5 * v * np.exp(-t * 4) * np.sin(2 * np.pi * f * t)) + .16 * v * np.sin(2 * np.pi * f * 7 * t) * np.exp(-t * 14)
    return y * np.minimum(t / .003, 1) * np.exp(-t * 1.1) * np.where(t > d, np.exp(-(t - d) / .12), 1) * (.25 + .75 * v) * .5
def stich(h, d, v, r):
    """kurzer breiter Akkordstoß (Stereo) mit zuschnappendem Filter"""
    n = int((d + .25) * SR); t = np.arange(n) / SR; f = hz(h)
    y = np.stack([sum(klang._saege(f * 2 ** (c / 1200), n, r.uniform()) for c in cs) for cs in ((-11, 2, 8), (-7, -1, 12))], 1) / 3
    return (tief(y, 5200 * (.3 + v), 2) * np.exp(-t * 13)[:, None] + tief(y, 1100, 2) * .7) * klang._h(n, .002, .5, .5, d, .14)[:, None] * (.3 + .7 * v) * .7
def klinge(h, d, v, r):
    """Hauptstimme im Gefecht: harte Doppelsäge mit Quintschimmer und kurzem Anrutschen (Stereo)"""
    n = int((d + .25) * SR); t = np.arange(n) / SR
    f = hz(h) * 2 ** (-1.2 / 12 * np.exp(-t * 60) + .14 / 12 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - .25) * 3, 0, 1))
    y = np.stack([klang._saege(f * a, n, .1) + klang._saege(f * b, n, .6) + .35 * klang._saege(f * 2 * a, n, .3) for a, b in ((.997, 1.004), (1.003, .996))], 1) * .4
    y = saettigung(tief(y, 5200 * (.45 + .6 * v), 3), 1.7)
    return y * klang._h(n, .006, .35, .72, d, .18)[:, None] * (.3 + .7 * v) * .45
def alarm(h, d, v, r):
    """Warnton: hohler Zweitonruf, Grundton und kleine Terz darüber im Wechsel"""
    n = int((d + .1) * SR); t = np.arange(n) / SR; f = hz(h) * np.where((t * 8) % 2 < 1, 1, 2 ** (3 / 12))
    p = 2 * np.pi * np.cumsum(tief(f - f[0], 60, 1) + f[0]) / SR
    return tief(np.sin(p) + np.sin(3 * p) / 3 + .2 * np.sin(5 * p), 3800) * klang._h(n, .01, 9, 1, d, .08) * v * .4
def sog(h, d, v, r):
    """anschwellendes Rauschen ohne Ton, endet genau nach d (Stereo)"""
    n = int(d * SR); t = np.arange(n) / n; x = np.stack([r.normal(0, 1, n), r.normal(0, 1, n)], 1) * .6 + r.normal(0, 1, n)[:, None] * .6
    return fahrt(x, 250, 9000, 12) * (t ** 2.2 * _rand(n, 10))[:, None] * v * .6
klang.TONAL = klang.TONAL + (tasten, stich, klinge)

def ec(t, schlag=.75, rueck=.35, mix=.25, hell=3500): return lambda x: echo(x, t.sek(schlag), rueck, mix, hell)
def tor(t, muster, tiefe=.9, schritt=.25):
    """Zerhacker im Takt: X offen, o halb, . zu"""
    def f(x):
        w = int(t.sek(schritt) * SR * len(muster)); e = np.repeat([{'X': 1, 'o': .5}.get(c, 0) for c in muster], w // len(muster) + 1)[:w]
        pos = (np.arange(len(x)) / (t.sek(schritt) * SR)).astype(int) % len(muster)
        g = tief(np.array([{'X': 1, 'o': .5}.get(c, 0) for c in muster], 'f8')[pos], 45, 1)
        return x * (1 - tiefe + tiefe * g)[:, None]
    return f
def schlank(x):
    """Bässe für kleine Lautsprecher: Fundament zurück, Obertöne vor"""
    return glocke(glocke(x, 75, -7, .6), 850, 6, .6)
class Teil(klang.Teil):
    def spur(s, name, art, **k):
        if getattr(art, 'func', art) in (synthbass, e_bass, reese): k['fx'] = [schlank, *k.get('fx', ())]
        return super().spur(name, art, **k)
class Satz:
    """Schlagzeug für gebrochene und gerade Rhythmen"""
    def __init__(s, t, laut=0, hall=.1):
        s.k = t.spur('kick', kick, gain=-8 + laut, hall=.02, streu=0, fx=[lambda x: glocke(glocke(x, 50, -4, .7), 1500, 4, .6)]); s.s = t.spur('snare', snare, gain=-8 + laut, hall=hall + .06, streu=.002)
        s.g = t.spur('geist', snare, gain=-10 + laut, pan=.12, hall=hall, streu=.004, fx=[lambda x: hoch(x, 260)]); s.h = t.spur('hihat', hihat, gain=laut, pan=.25, hall=.05, streu=.003)
        s.c = t.spur('klatsch', klatsch, gain=-5 + laut, pan=-.1, hall=hall + .12, streu=.002); s.b = t.spur('becken', becken, gain=-13 + laut, hall=.15, pan=-.2)
    def bruch(s, t, takte, nr=0, vel=105, hat='X.x.x.x.X.x.x.xo'):
        """gebrochener Beat, vier wechselnde Takte"""
        K = ('X.....x...X.....', 'X.x.......X..x..', 'X.....x.x.....x.', 'X..x......X.x...'); S = ('....X.......X...', '....X.......X..x', '....X.....x.X...', '....X..x......X.'); G = ('.......o.o.....o', '..o....o.o......', '.......o.....o.o', '......o..o.o....')
        for i in range(takte):
            j = (i + nr) % 4; u = t + 4 * i
            s.k.muster(u, K[j], 60, vel); s.s.muster(u, S[j], 63, vel); s.g.muster(u, G[j], 66, vel); s.h.muster(u, hat, 60, vel * .8)
    def gerade(s, t, takte, vel=108, klatschen=True, offen=True):
        for i in range(takte):
            u = t + 4 * i; s.k.muster(u, 'X...X...X...X...' if i % 4 < 3 else 'X...X...X...X..x', 60, vel)
            if klatschen: s.c.muster(u, '....X.......X...' if i % 2 == 0 else '....X.......X..o', 60, vel)
            s.h.muster(u, 'o.xoo.xoo.xoo.xx', 62, vel * .7)
            if offen: s.h.muster(u, '..x...x...x...x.', 60, vel * .8, dauer=.7)
    def wirbel(s, t, schlaege, v0=45, v1=112, schritt=.25):
        n = round(schlaege / schritt)
        for i in range(n): s.s.note(t + i * schritt, .2, 62 + 3 * i / n, v0 + (v1 - v0) * i / n)

# ---------------------------------------------------------------- Ruhe
def ruhe1():
    """Nachtwache im Leitstand: schwebende Fläche, tickende Uhren, das Motiv als ferne Glocke"""
    t = Teil('ruhe1', RT, 18, raum='platte', lufs=-21, druck=.6)
    fl = t.spur('flaeche', functools.partial(flaeche, hell=1300), gain=-14, hall=.35, laut=[(0, 0), (12, 2), (16, -1), (40, 2), (56, 0), (68, 3), (72, 0)])
    bs = t.spur('bass', synthbass, gain=-11, hall=.05); tk = t.spur('tick', tick, gain=-6, pan=.45, hall=.2); rl = t.spur('relais', relais, gain=-10, pan=-.5, hall=.35)
    gl = t.spur('glocke', fm_glocke, gain=-13, pan=-.15, hall=.5, fx=[ec(t, 1.5, .35, .25)])
    sq = t.spur('sequenz', functools.partial(zupf, hell=2200), gain=-4, pan=.3, hall=.3, fx=[ec(t, .75, .4, .3)], laut=[(16, -8), (32, 0), (48, -3), (64, 2), (72, -2)])
    sf = t.spur('funk', stoerfunk, gain=-20, pan=.55, hall=.5)
    for i, (a, d) in enumerate((('fis', 8), ('d', 8), ('h9', 8), ('e6', 8), ('fis9', 8), ('a', 8), ('d6', 8), ('h', 4), ('e', 4), ('sus', 4), ('dom', 4))):
        z = sum((8, 8, 8, 8, 8, 8, 8, 4, 4, 4, 4)[:i]); fl.akkord(z, d * .95, AK[a], 62)
        b = {'fis': 30, 'fis9': 42, 'd': 38, 'h9': 35, 'e6': 40, 'a': 33, 'd6': 38, 'h': 35, 'e': 40, 'sus': 37, 'dom': 37}[a]
        bs.note(z, 1.6, b, 62); bs.note(z + 2.5, .4, b, 45)
        if d == 8: bs.note(z + 6.75, 1, b + (7 if b < 38 else -5), 50)
    raster(tk, 0, ['X...o...x...o...', 'X...o...x...o.o.'] * 4 + ['X.o.x...x.o.o...', 'X.o.x..ox.o.o.o.'] * 5, 60, 80)
    for z in (6, 15, 23.5, 38, 47.5, 54, 63): rl.note(z, .1, 60, 80); rl.note(z + .25, .1, 55, 55)
    linie(gl, 8, RUF[:4], 74, okt=1, mal=2); linie(gl, 32, RUF, 78, okt=0, mal=2); linie(gl, 48, ANTWORT[:6], 74, okt=1, mal=1); gl.note(54, 2, 78, 60); linie(gl, 60, [(1.5, 3), (1.5, 2), (1, 1), (3, 1), (1, -.5)], 70, okt=1)
    for z, e, tn in ((16, 24, 'fis4 h4 cis5 fis5'), (24, 32, 'e4 h4 cis5 e5'), (32, 40, 'fis4 h4 cis5 fis5'), (40, 48, 'e4 a4 h4 e5'), (56, 60, 'fis4 a4 h4 fis5'), (60, 64, 'e4 gis4 h4 e5'), (64, 71, 'cis4 gis4 h4 cis5')): seq(sq, z, e, N(tn), '0 . 2 1 . 3 . 1', 62)
    for z, d in ((12.5, .8), (29.5, .5), (50.5, 1.2), (70, .7)): sf.note(z, d, 60, 80)
    return t

def ruhe2():
    """Fahrplan: weicher Halbtempo-Beat, singender Bass, kühle Tasten"""
    t = Teil('ruhe2', RT, 20, raum='platte', lufs=-21, druck=.7)
    ta = t.spur('tasten', tasten, gain=-13, pan=-.2, hall=.35, fx=[lambda x: chor(x)]); bs = t.spur('bass', e_bass, gain=-17, hall=.06)
    s = Satz(t, laut=-7, hall=.2); tk = t.spur('tick', tick, gain=-8, pan=.5, hall=.15); rl = t.spur('relais', relais, gain=-5, pan=-.3, hall=.3)
    me = t.spur('stimme', functools.partial(leit, hell=1500), gain=-4, pan=.15, hall=.45, fx=[ec(t, .75, .4, .3, 2500)]); fl = t.spur('flaeche', functools.partial(flaeche, hell=1700), gain=-19, hall=.4)
    folgen = [('fis', 0), ('ae', 2), ('d', -2), ('e6', -1), ('fis9', 0), ('h', 3), ('d', -2), ('sus', -3)]
    for i in range(20):
        a, g = (folgen + [('g', None), ('g', None), ('d6', -2), ('e', -1), ('fis', 0), ('ae', 2), ('h', 3), ('cism', 4), ('d', -2), ('e6', -1), ('sus', -3), ('dom', -3)])[i]; z = 4 * i
        st_ = ((0, 1.2), (1.75, .5), (2.5, 1.2)) if i % 2 == 0 else ((.5, .8), (1.75, 1.5))
        for x, d in (st_ if not 8 <= i < 10 else ((0, 3.6),)): ta.akkord(z + x, d, AK[a], 62 if x else 70)
        if i in (8, 9): bs.folge(z, [(1.5, 43, 78), (.5, 50, 60), (2, 47 if i == 9 else 43, 66)]); continue
        w = [st(g + q) - 24 for q in (0, 4, 6, 7)]; w = [q - 12 if w[0] > 45 else q for q in w]
        if i % 4 == 3: bs.folge(z, [(.75, w[0], 84), (.75, w[1], 70), (.5, None), (.5, w[3], 66), (.5, w[1], 62), (.5, w[0], 72), (.5, w[0], 56)])
        elif i % 2: bs.folge(z, [(.75, w[0], 84), (1.25, None), (.75, w[1], 68), (.25, None), (.5, w[2], 64), (.5, w[1], 60)])
        else: bs.folge(z, [(.75, w[0], 86), (.75, w[1], 70), (1, None), (.5, w[0], 74), (1, w[3], 62)])
    for i in range(20):
        z = 4 * i
        if i >= 2 and i not in (8, 9): s.k.muster(z, 'X.........x.....' if i % 2 else 'X......o..x.....', 60, 82); rl.muster(z, '........X.......' if i % 4 < 3 else '........X.....xo', 57, 92)
        if i >= 4: s.h.muster(z, '..o...x...o...xo' if i not in (8, 9) else '..............o.', 63, 62)
        tk.muster(z, 'x.o.o.o.x.o.o.oo', 60 + 5 * (i % 2), 70)
    linie(me, 16, RUF, 76); linie(me, 24, ANTWORT, 80); linie(me, 33, [(1, 4), (.5, 5), (2.5, 7), (.5, 5), (2, 4)], 66)
    linie(me, 48, RUF[:6] + [(2, 0)], 82, grad=0, okt=1); linie(me, 56, HEIM, 74); linie(me, 72, [(1.5, 3), (.5, 4), (2, 3), (2.5, 1), (1, -.5)], 76)
    akkorde(fl, 32, 'g g d6 e', 4, 70); akkorde(fl, 48, 'fis9 a h9 cism d6 e sus dom', 4, 60)
    return t

def ruhe3():
    """Verschobene Umläufe: Sequenzen aus fünf, sieben und drei Schritten gleiten gegeneinander, ohne Schlagzeug"""
    t = Teil('ruhe3', RT, 16, raum='platte', lufs=-21, druck=.6)
    a = t.spur('umlauf5', functools.partial(zupf, hell=2600), gain=-5, pan=-.5, hall=.35, fx=[ec(t, .5, .3, .2)], laut=[(0, -3), (12, 0), (32, -1), (36, -7), (44, 0), (64, 1)])
    b = t.spur('umlauf7', tasten, gain=-13, pan=.5, hall=.4, laut=[(8, -8), (20, 0), (64, 0)]); c = t.spur('umlauf3', fm_glocke, gain=-22, pan=.1, hall=.5)
    fl = t.spur('flaeche', functools.partial(flaeche, hell=900), gain=-17, hall=.4, laut=[(0, -2), (28, 2), (34, -2), (56, 3), (64, 0)]); bs = t.spur('bass', reese, gain=-19, hall=.1, fx=[lambda x: tief(x, 900)])
    ho = t.spur('horn', gm(HORN), gain=5, pan=-.1, hall=.5, vor=.04); rl = t.spur('relais', relais, gain=-12, pan=.6, hall=.4)
    plan = ((0, 8, 'fis4 h4 cis5 e5 fis5', 'fis', 30), (8, 16, 'fis4 a4 cis5 e5 fis5', 'd', 38), (16, 24, 'fis4 a4 h4 d5 fis5', 'h9', 35), (24, 32, 'e4 a4 h4 cis5 e5', 'ae', 33), (32, 40, 'g4 h4 d5 e5 g5', 'gd', 31),
            (40, 44, 'fis4 a4 d5 e5 fis5', 'd6', 38), (44, 48, 'e4 gis4 h4 cis5 e5', 'e6', 40), (48, 56, 'fis4 h4 cis5 e5 fis5', 'fis', 30), (56, 60, 'fis4 a4 h4 d5 fis5', 'h', 35), (60, 64, 'cis4 gis4 h4 cis5 gis5', 'sus', 37))
    for i, (z, e, tn, ak, tb) in enumerate(plan):
        tn = N(tn); seq(a, z, e, tn, '0 2 4 1 3' if i % 2 == 0 else '4 1 3 0 2', 66, .25, akz=(1, .55, .7))
        if z >= 8: seq(b, z, e, [h - 12 for h in tn], '1 . 3 2 . 4 .', 60, .5, dauer=.8)
        if z in (16, 24, 48, 56): seq(c, z, e, [h + 12 for h in tn], '4 2 3', 50, 1.5 if z < 40 else .75)
        fl.akkord(z, (e - z) * .96, AK[ak], 62); bs.note(z, e - z - .4, tb, 58)
    linie(ho, 16, [(1.5, 0), (1.5, 4), (1, 3), (2, 1), (1, 2), (1, -1), (6, 2)], 66, okt=-1); linie(ho, 48, RUF[:6] + [(3, 0)], 74, okt=-1, mal=1); linie(ho, 56, [(2, 3), (2, 2), (2.5, 1), (1, -.5)], 72, okt=-1)
    for z in (7.5, 21, 31.5, 39, 47.25, 59.5): rl.muster(z, 'X.o', 58, 80, .25)
    return t

def ruhe4():
    """Hochebene bei Funkstille: Sonar, einsame Gitarre, phrygische Wendung und Abstecher nach a-Moll"""
    t = Teil('ruhe4', RT, 18, raum='halle', lufs=-21, druck=.6)
    so = t.spur('sonar', puls_sinus, gain=-13, pan=.3, hall=.6, fx=[ec(t, 1.5, .5, .4)]); gi = t.spur('gitarre', gm(GITARRE_CLEAN), gain=5, pan=-.25, hall=.4, fx=[ec(t, 1.0, .35, .25, 2600)])
    fl = t.spur('flaeche', functools.partial(flaeche, hell=1100), gain=-18, hall=.4, laut=[(0, -1), (16, 1), (32, 3), (44, -1), (60, 3), (72, 0)]); bs = t.spur('bass', synthbass, gain=-14, hall=.08)
    ko = t.spur('chor', gm(CHOR), gain=0, hall=.5, vor=.08, laut=[(32, -4), (44, 2), (50, -3)]); sf = t.spur('funk', stoerfunk, gain=-21, pan=-.6, hall=.6); kk = t.spur('herz', kick, gain=-15, hall=.2); hh = t.spur('besen', hihat, gain=-17, pan=.4, hall=.3)
    ak = 'fisv fisv g g fis d6 h9 e am am f gd fis d g h sus dom'.split(); tb = (30, 30, 31, 31, 42, 38, 35, 40, 33, 33, 41, 43, 42, 38, 31, 35, 37, 37)
    for i, (x, b) in enumerate(zip(ak, tb)):
        if i == 0 or ak[i - 1] != x: fl.akkord(4 * i, (8 if ak[i:i + 2].count(x) == 2 else 4) * .96, AK[x], 60)
        bs.folge(4 * i, [(1.5, b, 66), (1.5, None), (1, b + (7 if b < 38 else 0), 48)] if i % 2 == 0 else [(2.5, None), (.5, b, 50), (1, b, 60)])
        kk.muster(4 * i, 'X.o.............' if i < 8 else 'X.o.......x.....', 58, 70)
        if i >= 4: hh.muster(4 * i, '....o..o....x...' if i % 2 else '....o.......x.o.', 58, 66)
    for z, h in ((0, 78), (6, 73), (8, 78), (14, 74), (24, 73), (30, 76), (32, 76), (38, 79), (48, 78), (64, 73), (68, 71)): so.note(z, 1, h, 74)
    gi.folge(4, [(.75, 54, 74), (.75, 61, 80), (.5, 59, 66), (2, 56, 72)]).folge(12, [(.5, 55, 66), (.5, 59), (.5, 62), (2.5, 66, 84)]); linie(gi, 16, RUF[:6] + [(1.5, 0)], 80, okt=-1); gi.folge(24, [(1.5, 61, 80), (.5, 59), (1, 57), (1, 54), (1, 56, 76), (.5, 59), (2, 64, 82)])
    gi.folge(33, [(.75, 57, 78), (.75, 64, 84), (.5, 62), (1, 59), (.5, 60), (.5, 55), (3, 57, 76)]).folge(41, [(.5, 60), (.5, 64), (1.5, 67, 86), (.5, 65), (.5, 62), (2.5, 59, 72)])
    linie(gi, 48, RUF[:6] + [(2, 0)], 86, okt=0); gi.folge(57, [(1, 62, 72), (1, 59), (1, 62), (1, 66, 80), (2, 64)]).folge(64, [(1.5, 66, 78), (.5, 64), (2, 59), (1.5, 65, 80), (.5, 61), (1.5, 56, 66)])
    akkorde(ko, 32, 'am f', 8, 66)
    for z, d in ((2.5, .6), (22.5, 1.1), (45.5, .7), (54.5, .9)): sf.note(z, d, 60, 80)
    return t

# ---------------------------------------------------------------- Spannung
def spannung1():
    """Annäherung: Achtelpuls auf fis, Motivanfang als Sequenz, darüber wandert eine Stimme in Halbtönen"""
    t = Teil('spannung1', RT, 16, raum='platte', lufs=-18.5, druck=.9); s = Satz(t, laut=-4)
    bs = t.spur('bass', synthbass, gain=-7, hall=.04); sq = t.spur('sequenz', zupf, gain=1, pan=-.3, hall=.25, fx=[ec(t, .75, .35, .25)], laut=[(0, -3), (16, 0), (32, -4), (48, 1), (64, 2)])
    fl = t.spur('flaeche', functools.partial(flaeche, hell=1600), gain=-13, hall=.3, fx=[tor(t, 'X.oXX.o.X.oXX.XX', .7)]); st_ = t.spur('streicher', gm(TREMOLO), gain=3, pan=.2, hall=.35, vor=.06, laut=[(16, -6), (31, 2), (32, -5), (64, 3)])
    sf = t.spur('funk', stoerfunk, gain=-13, pan=.5, hall=.3); tk = t.spur('tick', tick, gain=-3, pan=.4, hall=.1); st2 = t.spur('stich', stich, gain=-12, hall=.35, fx=[ec(t, .75, .4, .3)])
    B = 'X.xo..x.X.x.o.x.'; B2 = 'X.xo..x.x..X.oXx'
    for i in range(16):
        z = 4 * i; g = (42, 42, 42, 40, 42, 42, 38, 40, 43, 43, 42, 42, 38, 40, 41, 37)[i]; bs.muster(z, B2 if i % 4 == 3 else B, g - (12 if g > 40 and i % 2 == 0 else 0), 92, dauer=.2)
        if i % 4 == 2: bs.note(z + 3.75, .2, g + 12, 80)
        if i >= 2: s.k.muster(z, ('X.........x.....', 'X.....x...x.....')[i % 2] if i not in (8, 9) else 'X...............', 60, 96)
        if i >= 4 and i not in (8, 9): s.c.muster(z, '............X...' if i < 8 else '....X.......X..o', 58, 84)
        s.h.muster(z, 'x.oox.oox.oox.oo' if i % 4 < 3 else 'x.oox.oox.xxo.xo', 62, 58 if i < 4 else 72); tk.muster(z, '..x...o.x..o....', 64, 80)
    for z, e, tn in ((0, 16, 'fis4 cis5 h4 gis4 a4 e4'), (16, 24, 'fis4 cis5 h4 gis4 a4 e4'), (24, 32, 'fis4 cis5 h4 e4 a4 e4'), (32, 40, 'g4 d5 h4 g4 a4 d4'), (40, 48, 'fis4 cis5 h4 gis4 a4 e4'), (48, 56, 'fis5 cis5 h4 a4 a4 e4'), (56, 63, 'f4 cis5 h4 gis4 h4 f4')): seq(sq, z, e, N(tn), '0 . . 1 . . 2 . 3 . . . 4 . 5 .' if z % 32 < 16 else '0 5 . 1 . 0 2 . 3 . 5 3 4 . 5 1', 76, akz=(1, .55, .7, .9))
    for i, (a, b) in enumerate((('fis3 cis4', 'a4'), ('fis3 d4', 'a4'), ('fis3 dis4', 'a4'), ('fis3 d4', 'h4'), ('g3 d4', 'h4'), ('fis3 cis4', 'a4'), ('d3 a3', 'fis4'), ('cis3 h3', 'f4'))): fl.akkord(8 * i, 7.8, N(a + ' ' + b), 72)
    for z, h in ((16, 73), (20, 74), (24, 74), (28, 76), (40, 73), (44, 76), (48, 78), (52, 80), (56, 81), (60, 83)): st_.akkord(z, 3.9, [h, h - 12] if z > 47 else [h], 82)
    for z in (15, 31, 39.5, 47): sf.note(z, .9, 60, 90)
    for z in (32, 35, 38): st2.akkord(z, .3, N('g3 d4 h4'), 84)
    linie(st2, 60, [(.75, 3), (.75, 1), (.5, -.5), (.5, 1), (.75, -.5)], 84); s.wirbel(62.5, 1.5, 30, 80)
    return t

def spannung2():
    """Abfangkurs im 7/8-Takt: das Raster fehlt immer eine Achtel, nichts kommt zur Ruhe"""
    t = Teil('spannung2', RT, 18, schlaege=3.5, raum='werk', lufs=-18.5, druck=.9); s = Satz(t, laut=-4); L = 3.5
    pz = t.spur('streicher', gm(STACCATO), gain=14, pan=-.3, hall=.25, vor=.02); bs = t.spur('bass', e_bass, gain=-15, hall=.05); me = t.spur('metall', metall, gain=-11, pan=.35, hall=.35); re_ = t.spur('reese', reese, gain=-19, hall=.1, laut=[(28, -3), (42, 2), (43, -6), (63, 2)])
    hn = t.spur('horn', gm(HORN), gain=7, hall=.4, vor=.04); gl = t.spur('glocke', fm_glocke, gain=-19, pan=.3, hall=.4, fx=[ec(t, .5, .4, .3)]); sf = t.spur('funk', stoerfunk, gain=-14, pan=-.5, hall=.3)
    gr = (42, 42, 42, 40, 42, 42, 45, 43, 38, 38, 40, 40, 42, 43, 42, 40, 38, 37)
    for i, g in enumerate(gr):
        z = L * i; leer = i in (8, 9)
        bs.folge(z, [(.5, g, 98), (.5, None if i % 2 else g, 70), (.5, g + 12, 84), (.25, None), (.25, g, 66), (.5, g, 90), (.5, g + 7 if g != 43 else g + 4, 76), (.5, g + (10 if g in (42, 40, 37) else 7), 80)])
        tn = {42: 'fis4 cis5 h4 a4', 40: 'e4 h4 gis4 e4', 45: 'a4 e5 cis5 a4', 43: 'g4 d5 h4 g4', 38: 'fis4 d5 a4 fis4', 37: 'f4 cis5 h4 gis4'}[g]
        if i >= 2 and not leer: seq(pz, z, z + L, N(tn), '0 . 0 1 . 0 2 . 0 1 . 3 0 2' if i % 4 != 3 else '0 0 . 1 1 . 2 2 . 3 . 1 2 3', 92, akz=(1, .7, .8, .75))
        if not leer: s.k.muster(z, 'X.......x.....' if i % 2 == 0 else 'X..x....x...x.', 60, 98); s.h.muster(z, 'x.o.x.o.x.oox.', 62, 70)
        if i >= 4 and not leer: s.s.muster(z, '....X.......x.' if i % 4 != 3 else '....X.....o.xx', 64, 78)
        me.muster(z, 'x...........o.' if i % 2 else '............o.', 67 if i % 4 < 2 else 62, 78)
        if i >= 8: re_.note(z, L * .95, g if g > 38 else g, 74)
    hn.folge(14, [(.75, 54, 88), (.75, 61, 96), (.5, 59, 84), (1.5, 56, 86), (.5, 57, 80), (.5, 52, 78), (2, 54, 84)]).folge(28, [(1.5, 54, 80), (1, 57), (1, 61, 92), (1.5, 59), (2, 56, 90)]).folge(49, [(1.5, 57, 90), (1, 61), (1, 64, 98), (1.5, 62), (1, 59), (1, 57), (3, 56, 100), (.4, 53, 90)])
    for z in (28, 30.5, 31.5, 34): gl.akkord(z, 1, N('fis5 a5') if z < 32 else N('e5 gis5'), 80)
    linie(gl, 42, [(.5, 0), (.5, 4), (.5, 3), (.75, 2), (.5, -1), (.75, 0)], 82, okt=1)
    for z in (13, 27, 33, 48): sf.note(z, .8, 60, 90)
    s.wirbel(61.5, 1.5, 35, 90)
    return t

def spannung3():
    """Stille Kolonne: Halbtempo, fallender Drohbass, zerschnittene Beatfetzen und Sonar"""
    t = Teil('spannung3', RT, 16, raum='platte', lufs=-18.5, druck=.9); s = Satz(t, laut=-4, hall=.2)
    re_ = t.spur('reese', reese, gain=-15, hall=.1, laut=[(0, -2), (7, 2), (8, -2), (15, 2), (32, -3), (47, 3), (64, 2)]); so = t.spur('sonar', puls_sinus, gain=-13, pan=.35, hall=.5, fx=[ec(t, .75, .5, .4)])
    tr = t.spur('trommel', trommel, gain=-9, hall=.3); ta = t.spur('tasten', tasten, gain=-13, pan=-.35, hall=.35, fx=[ec(t, .75, .3, .25)]); fl = t.spur('flaeche', functools.partial(flaeche, hell=1900), gain=-18, hall=.35)
    sq = t.spur('sequenz', zupf, gain=-4, pan=.25, hall=.2, laut=[(32, -8), (60, 2)]); sf = t.spur('funk', stoerfunk, gain=-14, pan=-.5, hall=.35); vc = t.spur('cello', gm(CELLO), gain=4, pan=.1, hall=.35, vor=.05)
    gr = (42, 42, 41, 41, 40, 40, 39, 38, 42, 42, 45, 45, 38, 40, 37, 37); ak = ('fis3 cis4 a4', 'f3 cis4 gis4', 'e3 cis4 a4', 'dis3 a3 fis4', 'fis3 cis4 a4', 'a3 e4 cis5', 'fis3 d4 a4', 'cis3 gis3 f4')
    for i, g in enumerate(gr):
        z = 4 * i; re_.folge(z, [(1.75, g, 88), (.25, None), (1.5, g, 74), (.5, g + 12, 70)] if i % 2 == 0 else [(.75, g, 84), (.75, g, 76), (2.5, g, 90)])
        tr.muster(z, 'X.........x.....' if i % 2 == 0 else 'X..x............', 60, 96)
        if i % 2: s.s.muster(z, '........X.......', 58, 92)
        if i % 4 == 3 or i >= 12: s.g.muster(z, '..........oxo.xx' if i < 12 else '..o..o.o..oxo.xo', 66, 100); s.h.muster(z, 'x.xxo.x.x.xxo.xx', 62, 72)
        elif i >= 4: s.h.muster(z, 'x...o.o.x...o...', 62, 66)
        if i in (3, 11, 13): s.k.muster(z, '......x..xx...x.', 60, 88)
    for i, a in enumerate(ak):
        fl.akkord(8 * i, 7.7, N(a), 70); c = N(a)
        ta.akkord(8 * i + 1.5, .4, [c[1], c[2]], 76); ta.akkord(8 * i + 2.25, .4, [c[1], c[2]], 60)
        if i % 2: ta.akkord(8 * i + 5.5, .3, [c[2], c[1] + 12], 72)
        if i >= 4: seq(sq, 8 * i, 8 * i + 8 - (i == 7), [c[0] + 12, c[1] + 12, c[2] + 12], '0 1 2 1 0 2' if i < 6 else '0 1 2 0 1 2 1 2', 74)
    for z, h in ((0, 85), (6, 85), (16, 85), (22, 81), (26, 78), (30, 81), (32, 85)): so.note(z, 1, h, 80)
    linie(vc, 32, [(1.5, 0), (1.5, 4), (1, 3), (2, 1), (1, 2), (1, -1), (4, 2), (2, 1), (2, 2), (3, 5), (1, 4), (4, 1), (3, 1), (.9, -.5)], 94, okt=-1)
    for z, d in ((14.5, 1.2), (31, .8), (46.5, 1.2)): sf.note(z, d, 60, 92)
    return t

# ---------------------------------------------------------------- Gefecht
def bassriff(s, z, takte, grade, vel=100, okt=-2, neu=RIFF, alt=RIFF2):
    """Motiv als Bassriff, im Wechsel mit der Gegenfigur; grade je Takt"""
    for i in range(takte): linie(s, z + 4 * i, neu if i % 2 == 0 else alt, vel, grad=grade[i % len(grade)], okt=okt, kuerze=.8)

def kampf1():
    """Vorstoß: gebrochener Beat, das Motiv als Bassriff, darüber die Klinge mit dem gestreckten Thema"""
    t = Teil('kampf1', KT, 24, raum='platte', lufs=-15.5, druck=1.1); s = Satz(t)
    bs = t.spur('bass', functools.partial(synthbass, hell=1400), gain=-8, hall=.03, fx=[lambda x: saettigung(x, 1.5)]); kl = t.spur('klinge', klinge, gain=-4, hall=.22, fx=[ec(t, .75, .3, .2)]); sc = t.spur('stich', stich, gain=-8, pan=-.3, hall=.2)
    sq = t.spur('sequenz', zupf, gain=1, pan=.4, hall=.15, fx=[ec(t, .75, .3, .2)]); fl = t.spur('flaeche', functools.partial(flaeche, hell=2200), gain=-14, hall=.25); sf = t.spur('funk', stoerfunk, gain=-8, pan=.5, hall=.2); an = t.spur('sog', sog, gain=-12)
    bassriff(bs, 0, 12, (0, 0, 0, 0, 0, 0, -2, -1, 0, 0, 3, 1.0 - 4)); bassriff(bs, 64, 7, (0, 0, -2, -2, 3, 3, -1))
    for i in range(4): linie(bs, 48 + 4 * i, [(1.5, (-2, -1, 0, 2)[i]), (.5, None), (.5, (-2, -1, 0, 2)[i] + 7), (1.5, (-2, -1, 0, 2)[i])], 92, okt=-2)
    bs.folge(92, [(.75, 37, 104), (.75, 44), (.5, 42), (.5, 41, 104), (.5, 37), (.5, 40), (.5, 41, 108)])
    s.bruch(0, 11); s.bruch(64, 7, 1, 110); s.k.muster(44, 'X.....x...X.....', 60, 106); s.s.muster(44, '....X..xX.xx.xXX', 63, 104)
    for i in range(4): s.k.muster(48 + 4 * i, 'X...............' if i < 2 else 'X.........x.....', 60, 105); s.h.muster(48 + 4 * i, 'x.o.x.o.x.o.x.oo', 63, 78); s.c.muster(48 + 4 * i, '........X.......', 60, 95)
    s.wirbel(60, 4, 30, 105); s.k.muster(92, 'X.....x.X.......', 60, 106); s.s.muster(92, '....X.x.X.xxXxXX', 63, 108)
    for z in (0, 16, 64, 80): s.b.note(z, 2, 60, 100)
    linie(kl, 16, RUF[:6] + [(1.75, 0)], 96, mal=2); kl.folge(29, [(1, 73, 88), (1, 71), (1, 68, 92)]); linie(kl, 32, ANTWORT[:6] + [(2, 5), (1, 3), (1, 1)], 98, mal=2, kuerze=.9)
    linie(kl, 64, RUF[:6] + [(2, 0), (1, 2), (.5, 1), (.5, -1)], 104, okt=1); linie(kl, 72, RUF[:6] + [(2, 0), (1, 2), (1, 4)], 102, okt=1, grad=-2); linie(kl, 80, [(.75, 5), (.75, 7), (.5, 5), (1, 3), (.5, 4), (.5, 3), (1.5, 1), (1.5, 3), (1, 1)], 104, okt=0); linie(kl, 88, [(1.5, 1), (1.5, 3), (1, 6), (1.5, 4), (1.5, 3), (.9, 1)], 106)
    akkorde(fl, 16, 'fis fis d e fis fis h sus', 4, 74); akkorde(fl, 48, 'd e fis a', 4, 82); akkorde(fl, 64, 'fis d h', 8, 82); akkorde(fl, 88, 'e sus', 4, 84)
    for i in range(16):
        z = 16 + 4 * i if i < 8 else 64 + 4 * (i - 8); a = AK[('fis fis d e fis fis h sus ' + 'fis fis d d h h e sus').split()[i]][1:]
        for x in ((.5, 2.25) if i % 2 == 0 else (.5, 1.25, 3.5)): sc.akkord(z + x, .2, a, 88)
    for i, tn in enumerate(('d4 a4 cis5 fis5', 'e4 h4 cis5 e5', 'fis4 a4 cis5 fis5', 'a4 cis5 e5 a5')): seq(sq, 48 + 4 * i, 52 + 4 * i, N(tn), '0 1 2 3 1 2 3 2', 84)
    for z, tn in ((80, 'h4 d5 fis5 h5'), (88, 'e4 h4 gis4 e5')): seq(sq, z, z + (8 if z == 80 else 4), N(tn), '0 1 2 3 1 2', 84)
    for z in (7, 47, 79): sf.note(z, .9, 60, 100)
    an.note(56, 8, 60, 100); an.note(12, 4, 60, 80)
    return t

def kampf2():
    """Taktstraße: gerader Puls, Gegenschlagbass, zerhackte Akkorde, in der Mitte nach a-Moll verschoben"""
    t = Teil('kampf2', KT, 24, raum='platte', lufs=-15.5, druck=1.1); s = Satz(t)
    bs = t.spur('bass', functools.partial(synthbass, hell=1700), gain=-4, hall=.03); fl = t.spur('akkorde', functools.partial(flaeche, hell=3000), gain=-8, hall=.2, fx=[tor(t, 'X.XoX.X.XoX.X.XX', .92)]); sq = t.spur('sequenz', zupf, gain=1, pan=.3, hall=.15, fx=[ec(t, .75, .35, .25)], laut=[(0, -6), (16, 0), (47, 0), (48, -6), (64, 1), (96, 1)])
    kl = t.spur('stimme', leit, gain=2, pan=-.12, hall=.25, fx=[ec(t, .5, .3, .2), lambda x: chor(x)]); gg = t.spur('gegen', klinge, gain=-6, pan=.3, hall=.25); an = t.spur('sog', sog, gain=-11); br = t.spur('braam', braam, gain=-9, hall=.3)
    plan = ('fis', 42), ('fis', 42), ('d', 38), ('e', 40), ('fis', 42), ('a', 45), ('h', 35), ('cism', 37), ('fis', 42), ('d', 38), ('a', 45), ('e', 40), ('am', 45), ('am', 45), ('f', 41), ('gd', 43), ('fis', 42), ('fis', 42), ('d', 38), ('e', 40), ('a', 45), ('h', 35), ('d', 38), ('sus', 37)
    for i, (a, g) in enumerate(plan):
        z = 4 * i; still = 12 <= i < 16
        if i % 4 != 3: bs.muster(z, '..Xx..Xx..Xx..Xo' if not still else 'X.....x.......x.', g, 100, dauer=.2)
        else: bs.folge(z, [(.5, None), (.25, g), (.25, g), (.5, None), (.5, g + 12), (.5, None), (.25, g), (.25, g + 7), (.5, g + 12), (.5, g + (10 if a != 'gd' else 7))], 100)
        fl.akkord(z, 3.95, AK[a], 84 if i > 3 else 70)
        tn = sorted({h + 12 for h in AK[a]}); seq(sq, z, z + 4, tn, '3 1 2 0 3 2 1 3 0 2 3 1 2 3 0 2' if i % 2 == 0 else '0 2 3 1 2 3 0 2 3 1 3 2 0 3 2 1', 82)
    s.gerade(0, 4, 100, False, False); s.gerade(16, 7); s.k.muster(44, 'X...X...X.......', 60, 108); s.c.muster(44, '....X.......X.XX', 60, 104)
    for i in range(4): s.h.muster(48 + 4 * i, 'x.o.x.oox.o.x.oo', 63, 80); s.c.muster(48 + 4 * i, '........X.......', 58, 95); s.k.muster(48 + 4 * i, 'X.........x.....', 60, 100)
    s.wirbel(60, 3.5, 35, 108); s.gerade(64, 7, 112); s.g.muster(64, '..o..o....o..o.o' * 7, 66, 90); s.k.muster(92, 'X...X...XxXx....', 60, 110); s.c.muster(92, '....X...X.X.XXXX', 60, 104)
    for z in (0, 16, 48, 64, 80): s.b.note(z, 2, 62, 96)
    kl.folge(16, [(3, 73, 96), (1, 71), (2, 69), (1.5, 68), (.5, 64), (3, 66, 100), (1, 69), (2, 74, 98), (1.5, 73), (.5, 71)])   # weit ausgesungenes Gegenthema
    kl.folge(32, [(2.5, 73, 100), (.5, 71), (1, 69), (3, 66, 94), (1, 69), (3, 76, 104), (1, 73), (2, 71, 96), (1, 68), (1, 71)])
    kl.folge(49, [(.75, 69, 90), (.75, 76, 98), (.5, 74), (1, 71), (.5, 72), (.5, 67), (3, 69, 94), (1, None), (1.5, 72, 90), (1.5, 69), (1, 67), (1.5, 71, 96), (1.5, 74)])
    linie(kl, 64, RUF[:6] + [(2.5, 0), (1.5, 4)], 104, okt=1); linie(kl, 72, ANTWORT[:6] + [(3, 4), (1, 6)], 106, okt=0); kl.folge(80, [(3, 81, 108), (1, 80), (2, 78), (1, 76), (1, 74), (3, 73, 104), (1, 74), (1.5, 71, 104), (1.5, 68), (.9, 65)])
    linie(gg, 68, [(1, None), (.5, 4), (.5, 5), (1, 4), (1, 2), (1.5, 0), (1.5, 2), (1, 5)], 92); gg.folge(80, [(2, 64, 90), (2, 69), (2, 66), (2, 62), (4, 66), (3.5, 66)])
    br.note(48, 4, 33, 100); br.note(56, 4, 41, 90); an.note(56, 8, 60, 100); an.note(12, 4, 60, 85); an.note(44, 4, 60, 85)
    return t

def kampf3():
    """Schwere Ladung: Halbtempo mit atmendem Drohbass und Triolentor, dann bricht für vier Takte das volle Tempo durch"""
    t = Teil('kampf3', KT, 20, raum='werk', lufs=-15.5, druck=1.2); s = Satz(t, hall=.16)
    drei = 1 / 3; re_ = t.spur('reese', reese, gain=-12, hall=.06, fx=[tor(t, 'XX.XX.X..XX.', .8, drei), lambda x: saettigung(glocke(x, 700, 5), 1.6)]); un = t.spur('unter', synthbass, gain=-7, hall=.02); br = t.spur('braam', braam, gain=-11, hall=.25)
    kl = t.spur('klinge', klinge, gain=-5, hall=.28, pan=.08, fx=[ec(t, 1, .35, .25)]); sc = t.spur('stich', stich, gain=-10, pan=-.25, hall=.3, fx=[ec(t, .75, .3, .2)]); me = t.spur('metall', metall, gain=-11, pan=.4, hall=.3); tr = t.spur('trommel', trommel, gain=-4, hall=.2)
    ch = t.spur('chor', gm(CHOR), gain=1, hall=.35, vor=.08); sf = t.spur('funk', stoerfunk, gain=-10, pan=-.5, hall=.2); an = t.spur('sog', sog, gain=-14)
    gr = (42, 42, 43, 40, 42, 42, 38, 41, 42, 42, 38, 40, 42, 40, 38, 43, 42, 42, 38, 37)
    for i, g in enumerate(gr):
        z = 4 * i; schnell = 8 <= i < 12
        if schnell:
            linie(un, z, RIFF if i % 2 == 0 else RIFF2, 108, grad={42: 0, 38: -2, 40: -1}[g], okt=-2, kuerze=.8); continue
        re_.note(z, 3.9 if i % 2 == 0 else 2.9, g, 104); un.folge(z, [(1.5, g, 100), (1, None), (.5, g, 84), (1, g + (12 if g < 40 else -5) if i % 4 != 3 else g, 92)])
        s.k.muster(z, ('X.....x.........', 'X..x............', 'X.........xx....', 'X.x..........x..')[i % 4], 57, 116); s.s.muster(z, '........X.......' if i % 4 < 3 else '........X....xX.', 57, 116); s.c.muster(z, '........X.......', 55, 105)
        s.h.muster(z, 'x..x..x.x..x..x.' if i < 12 else 'x.oxo.x.x.oxo.xx', 61, 84); tr.muster(z, '..........x..x..' if i % 2 else '..............x.', 64, 95)
        if i % 2 == 0: me.note(z + 3, 1, 62 if i % 4 else 57, 95)
    for z, h in ((0, 30), (8, 31), (16, 30), (24, 38), (48, 30), (60, 31), (64, 30), (72, 38)): br.note(z, 3.5, h, 106)
    s.bruch(32, 3, 0, 114, 'X.xxx.xxX.xxx.xx'); s.k.muster(44, 'X.....x.X.......', 60, 112); s.s.muster(44, '....X..xXxX.....', 63, 112)
    for z in (0, 32, 48, 64): s.b.note(z, 2, 58, 104)
    linie(kl, 8, [(.75, 1.0), (.75, 4), (.5, 3), (2, -1)], 98); linie(kl, 16, RUF[:6] + [(2, 0)], 104, mal=2, okt=0); linie(kl, 32, RUF[:6] + [(1.5, 0), (.5, 2), (1, 4), (.5, 3), (.5, 2)], 108, okt=1); linie(kl, 40, [(.75, 5), (.75, 7), (.5, 9), (1.5, 8), (.5, 7), (1.5, 8)], 108)
    linie(kl, 64, [(1.5, 7), (1.5, 11), (1, 10), (2, 8), (1, 9), (1, 6), (3, 7), (1, 5), (1.5, 4), (1.5, 3), (.9, 1.0)], 106)
    for z, a in ((32, 'fis'), (36, 'fis'), (40, 'd'), (44, 'e')):
        for x in (0, .75, 1.5, 2.5, 3.25): sc.akkord(z + x, .2, AK[a][1:], 96)
    for z, a in ((5.5, 'fis'), (13.5, 'e'), (21.5, 'fis'), (53.5, 'e')): sc.akkord(z, .3, AK[a][1:], 96); sc.akkord(z + 1, .3, AK[a][1:], 88)
    for i, a in enumerate(('fis3 cis4 fis4 a4', 'e3 h3 e4 gis4', 'd3 a3 d4 fis4', 'g3 d4 g4 h4', 'fis3 cis4 fis4 a4', 'fis3 cis4 fis4 a4', 'd3 a3 d4 fis4', 'cis3 gis3 cis4 f4')): ch.akkord(48 + 4 * i, 3.9, [h + 12 for h in N(a)[:3]], 92 + 2 * i)
    for z in (7, 30.5, 46.5, 62.5): sf.note(z, 1, 60, 105)
    an.note(28, 4, 60, 95); an.note(76, 4, 60, 100); s.wirbel(78, 1.75, 60, 112)
    return t

def kampf4():
    """Alle Einheiten: 2-Step auf 3+3+2-Bass, jede vier Takte steigt eine Stimme zu, Harmonie klettert bis zur Dominante"""
    t = Teil('kampf4', KT, 24, raum='platte', lufs=-15.5, druck=1.1); s = Satz(t)
    bs = t.spur('bass', e_bass, gain=-11, hall=.04); b2 = t.spur('bass2', functools.partial(synthbass, hell=2000), gain=-8, hall=.03); sq = t.spur('sequenz', zupf, gain=1, pan=-.4, hall=.15, fx=[ec(t, .5, .3, .2)]); sx = t.spur('staccato', gm(STACCATO), gain=19, pan=.35, hall=.2, vor=.02)
    bl = t.spur('blech', gm(BLECH), gain=10, hall=.25, vor=.03); kl = t.spur('klinge', klinge, gain=-5, hall=.22, fx=[ec(t, .75, .3, .2)]); fl = t.spur('flaeche', functools.partial(flaeche, hell=2400), gain=-14, hall=.2); tr = t.spur('trommel', trommel, gain=-3, hall=.15, pan=-.2); sf = t.spur('funk', stoerfunk, gain=-8, pan=.5, hall=.2); an = t.spur('sog', sog, gain=-12)
    plan = 'fis fis e e d d e e fis fis a a h h cism cism d e fis a h d sus dom'.split(); W = dict(fis=42, e=40, d=38, a=45, h=47, cism=37, sus=37, dom=37); K = ('X.....x...x.....', 'X.......x.x.....', 'X..x......x...x.', 'X.....x..xx.....')
    for i, a in enumerate(plan):
        z = 4 * i; g = W[a]; o = g + 12 if g < 46 else g
        bs.folge(z, [(.75, g, 104), (.75, o, 86), (.5, g, 92), (.75, g, 100), (.75, g + 7, 86), (.5, o if i % 2 else g, 94)] if i % 4 != 3 else [(.75, g, 104), (.5, g + 7, 84), (.25, g, 70), (.5, o, 98), (.5, g, 88), (.5, g + 7, 90), (.5, g, 94), (.5, o, 96)], kuerze=.85)
        if i >= 12: b2.muster(z, 'X..X..X.X..X..X.', g, 100, dauer=.4)
        if i not in (11, 23): s.k.muster(z, K[i % 4], 60, 108)
        s.h.muster(z, 'x.o.x.o.x.o.x.o.' if i < 4 else 'x.xox.xoxox.x.xo', 62, 84)
        if i >= 2 and i not in (11, 23): s.s.muster(z, '....X.......X...' if i % 2 == 0 else '....X..o.o..X..o', 62, 106)
        if i >= 16: s.g.muster(z, '..o....o.o.o..oo', 66, 104); s.h.muster(z, '..x...x...x...x.', 60, 90, dauer=.7)
        tn = [h + 12 for h in AK[a]]
        if i >= 4: seq(sq, z, z + 4, tn, '0 . 1 2 . 3 1 . 2 0 . 3 2 . 1 3' if i < 12 else '0 2 1 3 2 1 3 2 0 3 1 2 3 1 2 3', 84)
        if i >= 8: seq(sx, z, z + 4, [h if h < 78 else h - 12 for h in tn], '3 . 3 2 . . 1 1 . 2 . 2 3 . 2 1', 98)
        if i >= 12: fl.akkord(z, 3.9, AK[a], 76 + (i - 12))
        if i >= 8: tr.muster(z, '......x..x....x.' if i % 2 else 'x.............xx', 62, 92)
    s.k.muster(44, 'X.....x.........', 60, 108); s.s.muster(44, '....X..xX..XX.XX', 62, 108); s.k.muster(92, 'X...X...X.X.XXXX', 60, 108); s.wirbel(92, 4, 50, 114)
    linie(kl, 16, [(.75, 0), (.75, 4), (.5, 3), (1.5, 1)], 90); linie(kl, 24, [(.75, 1), (.75, 5), (.5, 4), (1.5, 3)], 92); linie(bl, 32, RUF[:6] + [(3, 0)], 100, okt=-1); linie(bl, 40, ANTWORT[:6] + [(3, 4)], 104, okt=-1)
    linie(bl, 48, RUF[:6] + [(3, 0)], 106, okt=-1, grad=3); linie(bl, 56, RUF[:6] + [(3, 1)], 108, okt=-1, grad=4)
    linie(kl, 50, [(1, 7), (1, 6), (2, 5), (1, 7), (1, 8)], 90); linie(kl, 58, [(1, 8), (1, 6), (1.5, 4), (1.5, 6), (1, 8)], 92)
    linie(kl, 64, [(1.5, 5), (1.5, 9), (1, 8), (1.5, 6), (1.5, 8), (1, 6), (3, 7), (1, 9), (2.5, 9), (1.5, 11), (3, 12), (1, 10), (2, 9), (2, 7), (2.5, 8), (1.5, 7), (2, 6.5), (1.9, 8)], 104)
    bl.folge(64, [(4, 57, 104), (4, 59), (4, 61), (4, 64, 108), (4, 62), (4, 57), (4, 56), (3.9, 59, 114)]).folge(64, [(4, 50, 100), (4, 52), (4, 54), (4, 57, 104), (4, 54), (4, 50), (4, 54), (3.9, 53, 112)])
    for z in (0, 32, 48, 64, 80): s.b.note(z, 2, 60, 98)
    for z in (15, 31, 47): sf.note(z, .9, 60, 100)
    an.note(24, 8, 60, 80); an.note(88, 8, 60, 100)
    return t

# ---------------------------------------------------------------- Krise
def krise1():
    """Leitstand unter Beschuss: Motiv auf Halbtöne verengt, Warnton, hastiger Bruchbeat über fis, g und c"""
    t = Teil('krise1', KT, 18, raum='werk', lufs=-15, druck=1.2); s = Satz(t)
    bs = t.spur('bass', functools.partial(synthbass, hell=1500), gain=-8, hall=.03, fx=[lambda x: saettigung(x, 1.8)]); al = t.spur('alarm', alarm, gain=-9, pan=-.4, hall=.35); kl = t.spur('klinge', klinge, gain=-2, hall=.25, fx=[ec(t, .75, .25, .15)])
    st_ = t.spur('streicher', gm(TREMOLO), gain=3, pan=.25, hall=.3, vor=.08, laut=[(0, -3), (16, 0), (31, 3), (32, -1), (64, 3)]); sc = t.spur('stich', stich, gain=-6, pan=.3, hall=.2); sf = t.spur('funk', stoerfunk, gain=-4, pan=.5, hall=.2); br = t.spur('braam', braam, gain=-10, hall=.25); an = t.spur('sog', sog, gain=-10)
    E = [(.25, 0), (.25, 0), (.25, None), (.25, 1), (.25, 0), (.25, None), (.5, -1), (.25, 0), (.25, 0), (.25, None), (.25, 6), (.5, 5), (.5, 1)]; E2 = [(.75, 0), (.75, 6), (.5, 5), (.5, 1), (.25, 1), (.25, None), (.5, 2), (.5, -1)]
    gr = (0, 0, 0, 0, 0, 0, 1, 1, -4, -4, -2, -2, 0, 1, 3, 3, -5, -5)
    for i, g in enumerate(gr):
        z = 4 * i
        if i in (8, 9): bs.folge(z, [(1.5, 38, 104), (1.5, 38, 96), (1, 45, 90)]); continue
        if i >= 16: bs.muster(z, 'X.xX.xX.X.xX.xXx', 37, 104, dauer=.2); continue
        linie(bs, z, E if i % 2 == 0 else E2, 104, okt=-2, kuerze=.85, halb=True) if g == 0 else bs.folge(z, [(d, None if q is None else 42 + g + q, 104) for d, q in (E if i % 2 == 0 else E2)], kuerze=.85)
    s.bruch(0, 8, 0, 112, 'X.xxx.xxX.xxx.xx'); s.bruch(40, 6, 2, 112, 'X.xxx.xxX.xxx.xx')
    for i in (8, 9): s.k.muster(4 * i, 'X.....X.........', 57, 112); s.s.muster(4 * i, '............X.xX' if i == 9 else '............X...', 60, 108); s.h.muster(4 * i, 'x.xxx.xxx.xxx.xx', 62, 74)
    s.k.muster(64, 'X.X...X.X.X...X.' 'X.X.X.X.XXXXXXXX', 60, 110); s.wirbel(64, 8, 55, 116)
    for z in (0, 16, 32, 40, 64): s.b.note(z, 2, 57, 104)
    for z in (8, 12, 24, 28, 40, 44, 56, 60): al.note(z + 2, 1.4, 73 if z < 40 else 78, 86)
    linie(kl, 16, ENG[:6] + [(2, 0), (.5, 1), (.5, 3), (1, 6)], 104, halb=True, okt=0); kl.folge(24, [(.75, 67, 104), (.75, 73), (.5, 72), (1, 68), (.5, 70), (.5, 67), (3.5, 68, 108)])
    kl.folge(32, [(3, 73, 100), (1, 74), (3, 69, 98), (1, 72)]); kl.folge(40, [(.75, 76, 108), (.75, 82), (.5, 81), (1, 77), (.5, 76), (.5, 75), (3.5, 76, 106)]); kl.folge(48, [(1.5, 78, 108), (1.5, 84), (1, 83), (1.5, 79, 108), (1.5, 85), (1, 83), (4, 81, 112), (2, 84), (2, 83)]); kl.folge(64, [(1.5, 80, 110), (1.5, 77), (1, 80), (1.5, 83, 114), (1.5, 80), (.9, 77)])
    for z, d, tn in ((0, 8, 'fis4 a4 c5'), (8, 8, 'fis4 a4 cis5'), (16, 8, 'fis4 a4 c5'), (24, 8, 'g4 ais4 cis5'), (32, 8, 'd5 fis5 a5'), (40, 8, 'e4 g4 ais4'), (48, 4, 'fis4 a4 c5'), (52, 4, 'g4 ais4 cis5'), (56, 8, 'a4 c5 dis5'), (64, 7.8, 'gis4 h4 d5')): st_.akkord(z, d * .97, N(tn), 100)
    for i in range(18):
        if i in (8, 9): continue
        c = N('fis4 a4 c5') if gr[i] in (0, 3) else N('g4 ais4 cis5') if gr[i] == 1 else N('e4 g4 ais4') if gr[i] == -2 else N('f4 gis4 h4')
        for x in ((1.25, 2.75) if i % 2 == 0 else (.5, 1.25, 3.25)): sc.akkord(4 * i + x, .15, c, 92)
    for z in (6.5, 30.5, 39, 54.5): sf.note(z, 1.1, 60, 108)
    for z, h in ((0, 30), (32, 38), (64, 37)): br.note(z, 5, h, 108)
    an.note(36, 4, 60, 100); an.note(64, 8, 60, 105)
    return t

def krise2():
    """Netzausfall: rasende Trommelmaschine mit Löchern, sinkender Bass, Notsignal aus dem Motivkopf"""
    t = Teil('krise2', KT, 20, raum='schlucht', lufs=-15, druck=1.2); s = Satz(t, laut=-1)
    re_ = t.spur('reese', reese, gain=-13, hall=.05, fx=[tor(t, 'X.XXX.XXX.XXX.XX', .75), lambda x: saettigung(glocke(x, 800, 5), 1.5)]); tr = t.spur('trommel', trommel, gain=-8, hall=.1); vc = t.spur('cello', gm(STACCATO), gain=14, pan=-.25, hall=.12, vor=.02)
    po = t.spur('posaune', gm(POSAUNE), gain=4, hall=.15, vor=.03); ge = t.spur('geigen', gm(STREICHER), gain=1, pan=.2, hall=.18, vor=.08); no = t.spur('notruf', puls_sinus, gain=-14, pan=.4, hall=.2, fx=[ec(t, .5, .35, .3)]); sf = t.spur('funk', stoerfunk, gain=-9, pan=-.45, hall=.15); an = t.spur('sog', sog, gain=-14); kl = t.spur('klinge', klinge, gain=-6, hall=.15)
    gr = (42, 42, 41, 41, 40, 40, 38, 37, 42, 43, 42, 43, 45, 45, 44, 44, 42, 38, 37, 37)
    ak = {42: 'fis3 a3 cis4', 41: 'f3 gis3 cis4', 40: 'e3 a3 cis4', 38: 'd3 fis3 h3', 37: 'cis3 f3 h3', 43: 'g3 h3 d4', 45: 'a3 c4 fis4', 44: 'gis3 h3 f4'}
    for i, g in enumerate(gr):
        z = 4 * i; loch = i in (7, 11); d = 1.9 if loch else 3.9
        re_.note(z, d, g, 104); c = [h + 12 for h in N(ak[g])]
        m = ('X..x..x.X..x.xx.', 'X.x..x..X.x..x.x', 'X..x..x.XX.x..xx', 'X.xx.x.xX.xx.xxx')[i % 4]
        if loch: m = m[:8] + '........'
        tr.muster(z, m, 62, 108); tr.muster(z, m.replace('x', '.').replace('X', 'x'), 55, 112); s.k.muster(z, ('X.......X.......' if i < 8 else 'X...X...X...X...')[:8 if loch else 16], 60, 112)
        seq(vc, z, z + (2 if loch else 4), c, '0 0 1 0 2 0 1 0 0 2 0 1 0 2 1 2' if i % 2 == 0 else '2 1 0 2 1 0 2 1 0 2 1 0 2 1 2 1', 108, akz=(1, .7, .85, .7))
        if i >= 4 and not loch: s.s.muster(z, '....X.......X...' if i < 16 else 'X...X...X...X.xx', 60, 108); s.h.muster(z, 'x.xxx.xxx.xxx.xx', 62, 84)
    for z in (28, 44): sf.note(z + 2, 1.9, 60, 118); no.muster(z + 2, 'X.x.X.X.', 85, 105, dauer=.2)
    for z in (4, 6, 12, 14): no.muster(z, 'X.xX', 85, 95, dauer=.2)
    po.folge(0, [(.75, 42, 108), (.75, 48), (2.5, 47)]).folge(8, [(.75, 41, 108), (.75, 47), (2.5, 44)]); linie(po, 16, [(.75, 0), (.75, 4), (.5, 3), (1, 1), (.5, 2), (.5, -1), (2, 0), (2, 2)], 110, okt=-1); po.folge(32, [(.75, 54, 112), (.75, 61), (.5, 59), (2, 54), (.75, 55, 114), (.75, 62), (.5, 59), (2, 55), (.75, 54, 112), (.75, 61), (.5, 59), (2, 54), (2, 55, 116)])
    for z, d, tn in ((16, 8, 'a4 cis5'), (24, 4, 'h4 d5'), (32, 4, 'a4 cis5'), (36, 4, 'h4 d5'), (40, 4, 'cis5 fis5'), (44, 2, 'd5 g5'), (48, 8, 'c5 fis5'), (56, 8, 'h4 f5'), (64, 4, 'cis5 fis5'), (68, 4, 'd5 fis5'), (72, 7.8, 'cis5 f5')): ge.akkord(z, d * .97, [h for h in N(tn)] + ([N(tn)[0] + 12] if z >= 48 else []), 104)
    kl.folge(48, [(.75, 66, 104), (.75, 72), (.5, 71), (1, 69), (.5, 66), (.5, 69), (3, 72, 108), (1, 69), (.75, 71, 108), (.75, 77), (.5, 75), (1, 71), (.5, 68), (.5, 71), (3, 74, 110), (1, 77)]).folge(64, [(1.5, 78, 114), (1.5, 73), (1, 71), (1.5, 74), (1.5, 69), (1, 66), (1.5, 68, 112), (1.5, 71), (1, 73), (3.8, 77, 116)])
    for z in (0, 16, 32, 48, 64): s.b.note(z, 2, 55, 100)
    an.note(76, 4, 60, 100); s.wirbel(76, 4, 60, 116)
    return t

# ---------------------------------------------------------------- Entscheidung
def triumph1():
    """Konvoi am Ziel: das Motiv groß in Blech und Klinge, D und A hellen fis-Moll auf"""
    t = Teil('triumph1', KT, 24, raum='halle', lufs=-15, druck=1.0); s = Satz(t)
    bs = t.spur('bass', functools.partial(synthbass, hell=1500), gain=-6, hall=.03); bl = t.spur('blech', gm(BLECH), gain=8, hall=.2, vor=.03); kl = t.spur('klinge', klinge, gain=-4, hall=.2, fx=[ec(t, .75, .25, .15)]); ho = t.spur('hoerner', gm(HORN), gain=10, pan=-.25, hall=.25, vor=.03)
    ch = t.spur('chor', gm(CHOR), gain=5, hall=.25, vor=.08); sq = t.spur('sequenz', zupf, gain=1, pan=.4, hall=.12); fl = t.spur('akkorde', functools.partial(flaeche, hell=2600), gain=-11, hall=.15, fx=[tor(t, 'X.XXX.XXX.XXX.XX', .7)]); tr = t.spur('trommel', trommel, gain=-6, hall=.15); an = t.spur('sog', sog, gain=-14)
    plan = 'fis d a e fis d h e d e fis a h d sus dom fis d a e d e sus dom'.split(); W = dict(fis=42, e=40, d=38, a=45, h=35, sus=37, dom=37)
    for i, a in enumerate(plan):
        z = 4 * i; g = W[a]; ruhig = 8 <= i < 12
        bs.muster(z, 'X.xxX.xxX.xxX.xx' if not ruhig else 'X.....x...x.....', g, 100, dauer=.2); bs.note(z + 3.5, .4, g + (12 if g < 42 else 7), 94)
        fl.akkord(z, 3.9, AK[a], 84); seq(sq, z, z + 4, [h + 12 for h in AK[a]], '0 1 2 3 2 1 3 2' if i % 2 == 0 else '3 2 1 0 1 2 3 1', 84)
        ch.akkord(z, 3.9, [h + (12 if h < 58 else 0) for h in AK[a][1:]], 90 + (i >= 16) * 14)
        if i % 4 == 3: tr.muster(z, 'x.....x.x.x.xxXX', 62, 104)
        else: tr.muster(z, 'X.........x.....', 60, 98)
    s.gerade(0, 8, 108); s.g.muster(16, '..o..o.o..o..o.o' * 4, 66, 96); s.bruch(48, 3, 0, 110); s.gerade(64, 7, 114); s.g.muster(64, '..o..o.o..o..o.o' * 7, 66, 100)
    for i in range(4): s.k.muster(32 + 4 * i, 'X.........x.....', 60, 106); s.s.muster(32 + 4 * i, '........X.......', 60, 104); s.h.muster(32 + 4 * i, 'x.o.x.o.x.o.x.oo', 62, 84)
    s.wirbel(60, 4, 50, 114); s.k.muster(60, 'X...X...X.X.XXXX', 60, 108); s.k.muster(92, 'X...X...X.X.....', 60, 112); s.wirbel(92, 4, 60, 116)
    for z in (0, 8, 16, 32, 48, 64, 72, 80, 88): s.b.note(z, 2, 60, 102)
    R = RUF[:6] + [(2.5, 0), (1.5, 4)]; A2 = [(.75, 2), (.75, 6), (.5, 5), (1, 4), (.5, 5), (.5, 4), (2.5, 6), (1.5, 1)]
    for s1, o, v in ((bl, 0, 106), (kl, 0, 96)): linie(s1, 0, R, v, okt=o); linie(s1, 8, A2, v, okt=o); linie(s1, 16, R, v, okt=o); linie(s1, 24, [(1.5, 3), (1.5, 5), (1, 7), (3, 6), (1, 8)], v, okt=o)
    ho.folge(32, [(3, 66, 98), (1, 64), (2, 68), (2, 71, 104), (3, 69), (1, 73), (3, 76, 108), (1, 73), (3, 74, 106), (1, 71), (2, 69), (2, 66), (4, 68, 106), (3.8, 65, 112)]); kl.folge(48, [(1.5, 78, 98), (1.5, 74), (1, 71), (1.5, 73), (1.5, 78), (1, 81), (4, 80, 104), (3.8, 77, 110)])
    ho.folge(2, [(1, None), (1, 61, 90), (4, 62, 94), (1, None), (3, 64), (1, 61), (4, 59)])
    for s1, o, v in ((bl, 0, 114), (kl, 1, 104)): linie(s1, 64, R, v, okt=o); linie(s1, 72, A2, v, okt=o)
    bl.folge(80, [(1.5, 74, 114), (1.5, 73), (1, 69), (1.5, 71), (1.5, 76), (1, 80, 118), (3, 78, 116), (1, 76), (3.8, 77, 120)]); kl.folge(80, [(4, 81, 108), (3, 83), (1, 80), (4, 78), (3.8, 80, 114)]); ho.folge(64, [(3, 57, 104), (1, 61), (4, 62), (4, 64), (4, 59), (4, 62), (4, 64), (4, 66), (3.8, 65)])
    an.note(56, 8, 60, 100); an.note(88, 8, 60, 100)
    return t

def sieg():
    """Lieferung erfolgt: Motiv im Blech, Schluss auf hellem Fis-Dur"""
    t = Teil('sieg', KT, 7, raum='halle', lufs=-16, druck=.8); s = Satz(t)
    bl = t.spur('blech', gm(BLECH), gain=2, hall=.3, vor=.03); kl = t.spur('klinge', klinge, gain=-6, hall=.3, fx=[ec(t, .75, .3, .2)]); ho = t.spur('hoerner', gm(HORN), gain=5, pan=-.2, hall=.3, vor=.03); bs = t.spur('bass', synthbass, gain=-6, hall=.05); fl = t.spur('flaeche', functools.partial(flaeche, hell=2300), gain=-13, hall=.35)
    sq = t.spur('sequenz', zupf, gain=3, pan=.35, hall=.3, fx=[ec(t, .75, .4, .3)], laut=[(16, 0), (27, -16)]); tr = t.spur('trommel', trommel, gain=-4, hall=.3); es = t.spur('schlag', einschlag, gain=-3, hall=.2); gl = t.spur('glocke', fm_glocke, gain=-13, pan=.2, hall=.5)
    linie(bl, 0, RUF[:6], 108); linie(kl, 0, RUF[:6], 100, okt=1); bl.folge(4, [(1.5, 66, 110), (1.5, 69), (1, 73)]); kl.folge(4, [(1.5, 78, 102), (1.5, 81), (1, 85)]); linie(bl, 8, ANTWORT[:6], 114); linie(kl, 8, ANTWORT[:6], 104, okt=1); bl.folge(12, [(1.5, 71, 114), (1.5, 68), (1, 77, 118)])
    kl.folge(12, [(1.5, 83, 104), (1.5, 80), (1, 77)]); bl.akkord(16, 8, N('fis3 cis4 fis4 ais4 fis5'), 112); kl.note(16, 6, 78, 96)
    for z, a, b in ((0, 'fis', 42), (4, 'd', 38), (8, 'a', 45), (12, 'sus', 37)): fl.akkord(z, 3.8, AK[a], 84); bs.muster(z, 'X.xxX.xxX.xxX.xx', b, 98, dauer=.2); ho.akkord(z, 3.8, AK[a][1:3], 94)
    fl.akkord(16, 9, N('fis3 cis4 ais4 cis5'), 88); bs.note(16, 6, 30, 104); bs.note(16, 6, 42, 90); s.gerade(0, 3, 108); s.k.muster(12, 'X...X...X.X.....', 60, 110); s.wirbel(12, 4, 50, 114)
    seq(sq, 16, 27, N('fis4 ais4 cis5 fis5'), '0 1 2 3 2 3 1 2', 84); tr.muster(16, 'X.....x.x...o...', 58, 116); es.note(16, 1, 60, 112); s.b.note(0, 2, 60, 100); s.b.note(16, 3, 58, 110); s.k.note(16, 1, 57, 116)
    for z, h in ((18, 85), (19.5, 90), (21, 94)): gl.note(z, 3, h, 76)
    return t

def niederlage():
    """Verbindung getrennt: Motiv sinkt Ton für Ton, das letzte Signal bleibt ohne Antwort"""
    t = Teil('niederlage', RT, 6, raum='halle', lufs=-18, druck=.7)
    ho = t.spur('horn', gm(HORN), gain=8, hall=.35, vor=.04); vc = t.spur('cello', gm(CELLO), gain=8, pan=-.2, hall=.35, vor=.06); fl = t.spur('flaeche', functools.partial(flaeche, hell=1200), gain=-12, hall=.35, laut=[(0, 1), (16, 0), (24, -4)]); bs = t.spur('bass', reese, gain=-13, hall=.1)
    tr = t.spur('trommel', trommel, gain=-5, hall=.35); so = t.spur('sonar', puls_sinus, gain=-10, pan=.3, hall=.5, fx=[ec(t, .75, .45, .35)]); sf = t.spur('funk', stoerfunk, gain=-11, pan=-.4, hall=.4)
    linie(ho, 0, [(1.5, 0), (1.5, 4), (1, 3), (2, 1), (1, 2), (1, -1), (2, -2), (1, -1), (1, .0)], 92, okt=0); ho.folge(12, [(2, 62, 84), (1.5, 61, 76), (.5, 56, 66), (6, 54, 78)])
    for z, d, a, b in ((0, 4, 'fis', 42), (4, 4, 'e6', 40), (8, 4, 'd', 38), (12, 4, 'h9', 35), (16, 7, 'fisv', 30)): fl.akkord(z, d * .97, AK[a], 74); bs.note(z, d * .95, b, 78); tr.note(z, 1, 58, 100); tr.note(z + .75, 1, 58, 60)
    vc.folge(0, [(4, 57, 84), (4, 56), (4, 54), (2, 50), (2, 49), (6.5, 49, 74)])
    for z, v in ((16.5, 88), (17.25, 80), (19.5, 72), (20.25, 60)): so.note(z, 1, 85, v)
    sf.note(14.5, 1.2, 60, 90); sf.note(21.5, .5, 60, 60)
    return t

def auftakt():
    """ein Takt Anlauf: Rausch, Wirbel, Funkfetzen, kein Ton"""
    t = Teil('auftakt', KT, 1, raum='platte', lufs=-17, druck=.8); s = Satz(t)
    an = t.spur('sog', sog, gain=-6, hall=.1); tr = t.spur('trommel', trommel, gain=-8, hall=.1); sf = t.spur('funk', stoerfunk, gain=-12, pan=.4, hall=.1); tk = t.spur('tick', tick, gain=-8, pan=-.4, hall=.1)
    an.note(0, 4, 60, 110); s.wirbel(1, 2, 45, 90); s.wirbel(3, 1, 90, 118, .125); s.k.muster(0, 'X.....x...x.x.xx', 60, 104); tr.muster(0, 'X.......x...x.xX', 60, 105); sf.note(.5, .9, 60, 105); tk.muster(0, 'x.xxx.xxxxxxxxxx', 62, 90)
    return t

TEILE = [ruhe1, ruhe2, ruhe3, ruhe4, spannung1, spannung2, spannung3, kampf1, kampf2, kampf3, kampf4, krise1, krise2, triumph1, sieg, niederlage, auftakt]
