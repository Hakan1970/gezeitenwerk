"""Varnholt: Bergbauland aus Stollen, Schmieden und Schrott. e-phrygisch, 96 (Ruhe, Spannung) und 104 Schläge (Kampf).

Hauptmotiv: e g f H d | e im Rhythmus 3+3+4+2+4 Sechzehntel, mit dem fallenden Tritonus f-H als Haken. Der
Rhythmus allein trägt schon: Hämmer, Riffs und Ostinati benutzen ihn auch ohne die Töne.
"""
from types import SimpleNamespace
from klang import *
from klang import _h, _saege
import klang

RUHE, KAMPF = 96, 104


# ---------------------------------------------------------------- Eigene Klänge
def heul(h, d, v, r):
    """singende Sologitarre mit Anziehen und Vibrato, Futter für verstaerker()"""
    n = int((d + .2) * SR); t = np.arange(n) / SR
    f = hz(h) * 2 ** ((.28 * np.sin(2 * np.pi * 5.4 * t) * np.clip((t - .25) * 2.5, 0, 1) - .9 * np.exp(-t * 20)) / 12)
    y = _saege(f, n) + .5 * np.sin(2 * np.pi * np.cumsum(f) / SR) + hoch(r.normal(0, 1, n), 2000) * np.exp(-t * 160) * .5
    return tief(y, 3000) * _h(n, .004, 1.6, .55, d, .14) * (.4 + .6 * v)
def bogenstahl(h, d, v, r):
    """gestrichener Stahlträger: langsam wachsende, schwebende Teiltöne (Stereo)"""
    n = int((d + 1.5) * SR); t = np.arange(n) / SR; f = hz(h); y = np.zeros((n, 2))
    for m, a in ((1, .8), (2, .55), (3.01, .35), (4.98, .22), (7.03, .13)):
        for k in (0, 1):
            s = .6 + .4 * np.sin(2 * np.pi * r.uniform(.1, .45) * t + r.uniform(0, 6))
            y[:, k] += a * np.sin(2 * np.pi * f * m * r.uniform(.9985, 1.0015) * t + r.uniform(0, 6)) * s
    return saettigung(y * .5, 1.5) * _h(n, d * .35, 9, 1, d, 1.4)[:, None] * v * .5
def stollenwind(h, d, v, r):
    """Luftzug im Schacht: Rauschen mit wandernder Farbe (Stereo)"""
    n = int((d + 1) * SR); t = np.arange(n) / SR; f = hz(h); y = r.normal(0, 1, (n, 2))
    w = (.5 + .5 * np.sin(2 * np.pi * .13 * t + r.uniform(0, 6)))[:, None]
    return (band(y, f, f * 2.2) * (1 - w) + band(y, f * 2, f * 5) * w * .7) * _h(n, .5, 9, 1, d, .9)[:, None] * v * .5
def kette(h, d, v, r):
    """rasselnde Kette: viele kleine Glieder über die Dauer d"""
    n = int((d + .3) * SR); y = np.zeros(n); g = int(.09 * SR); t = np.arange(g) / SR
    for a in np.sort(r.uniform(0, d, int(d * 26) + 2)):
        p = int(a * SR); f = r.uniform(1700, 4200) * 2 ** ((h - 60) / 12)
        y[p:p + g] += (np.sin(2 * np.pi * f * t) + .6 * np.sin(2 * np.pi * f * 1.58 * t)) * np.exp(-t * 70) * r.uniform(.3, 1)
    return y * v * .3
def stampfer(h, d, v, r):
    """Dampfhammer: Schlag, Stahl darunter, Dampf danach"""
    n = int(1.7 * SR); y = np.zeros(n)
    for x, p, a in ((trommel(h - 5, d, v, r), 0, 1.0), (metall(h - 9, d, v, r), .004, .8), (rausch(62, .35, v, r), .24, .4)):
        i = int(p * SR); m = min(len(x), n - i); y[i:i + m] += x[:m] * a
    return saettigung(y * .7, 1.5)
klang.TONAL = klang.TONAL + (heul,)   # damit warnungen() die Sologitarre mitprüft


# ---------------------------------------------------------------- Mischpult
class Stimme(Spur):
    """Spur, die sich selbst einpegelt: soll = gehörte Lautheit (LUFS) dort, wo sie spielt. So passen Klangsatz und eigene Klänge zusammen."""
    def klingt(self, n):
        laut, self.laut, self.gain = self.laut, None, 0
        x = super().klingt(n); self.laut = laut
        x = x * db(self.soll - pyloudnorm.Meter(SR).integrated_loudness(np.pad(x, ((0, SR), (0, 0)))))
        if laut:
            b, g = zip(*laut); x = x * db(np.interp(np.arange(n) / SR * self.t.bpm / 60, b, g))[:, None]
        return x
def st(t, name, klang, soll=-22, **k):
    s = Stimme(t, name, klang, **k); s.soll = soll; t.spuren.append(s); return s
def geige(t, name='streicher', prog=STREICHER, soll=-24, **k):
    return st(t, name, gm(prog), soll, **{'vor': .03 if prog == STACCATO else .08, 'hall': .3, **k})
def blech(t, name, prog=HORN, soll=-21, **k):
    return st(t, name, gm(prog), soll, **{'vor': .03, 'hall': .3, **k})
def gitarren(t, soll=-22, drive=16.0, hell=4600, bass=-22, **k):
    """zwei getrennt gestreute Verzerrergitarren links und rechts, dazu der Bass; zusammen das Ziel von riff()"""
    fx = [lambda x: verstaerker(x, drive, hell)]
    return [st(t, 'git' + s, saite, soll, pan=p, hall=.07, fx=fx, streu=.007, **k) for s, p in (('L', -.78), ('R', .78))] + [ebass(t, bass, **k)]
def ebass(t, soll=-23, **k):
    return st(t, 'bass', e_bass, soll, **{'hall': .03, 'fx': [lambda x: glocke(saettigung(x, 2.6), 850, 4, .8)], **k})
def sauber(t, name='klar', soll=-23, dumpf=2600, e=.75, **k):
    """dunkle Gitarre ohne Verzerrer, mit Chorus und Echo"""
    return st(t, name, saite, soll, **{'hall': .35, 'fx': [lambda x: echo(chor(saettigung(hoch(tief(x, dumpf), 90), 1.4)), t.sek(e), .4, .28)], **k})
def solo(t, soll=-20, drive=6.0, **k):
    return st(t, 'solo', heul, soll, **{'hall': .3, 'pan': .12, 'fx': [lambda x: echo(verstaerker(x, drive, 3600), t.sek(.75), .35, .22)], **k})
def kit(t, soll=-20, **k):
    """Schlagwerk: k Bass, s Snare, h Hihat, b Becken, t Trommel, m Metall, a Amboss, d Dampf"""
    n = lambda name, kl, s, **q: st(t, name, kl, soll + s, streu=.004, **{**q, **k})
    return SimpleNamespace(k=n('kick', kick, -2, hall=.04), s=n('snare', snare, 0, hall=.16), h=n('hihat', hihat, -12, hall=.05, pan=.25), b=n('becken', becken, -8, hall=.2, pan=-.2),
                           t=n('trommel', trommel, -2, hall=.25, pan=-.15), m=n('metall', metall, -6, hall=.25, pan=.35), a=n('amboss', amboss, -10, hall=.3, pan=-.4), d=n('dampf', rausch, -11, hall=.3, pan=.3))


# ---------------------------------------------------------------- Schreibhilfen
TON = dict(zip('hcdsefxgabijklmn', (35, 36, 38, 39, 40, 41, 42, 43, 45, 46, 47, 48, 50, 52, 53, 55)))
def riff(git, takt, texte, v=104, tr=0, oktave=False):
    """Riffschrift, ein Zeichen je Sechzehntel: großer Buchstabe = offener Powerchord, kleiner = abgedämpft, '-' hält, '.' schweigt.
    h c d s(dis) e f x(fis) g a b i(H) j(c) k(d) l(e) m(f) n(g) aufwärts ab der tiefen H-Saite"""
    s = ''.join(texte).replace(' ', '').replace('|', ''); assert len(s) == 16 * len(texte), (len(s), texte)
    *gits, bass = git; i = 0
    while i < len(s):
        j = i + 1
        while j < len(s) and s[j] == '-': j += 1
        if s[i] != '.':
            h, d = TON[s[i].lower()] + tr, (j - i) * .25 * .96; w = v * (1.08 if i % 4 == 0 else .92 if i % 2 == 0 else .84)
            for g in gits: g.akkord(takt * 4 + i / 4, d, (h, h + 7, h + 12) if s[i].isupper() else (h, h + 7), w if s[i].isupper() else w * .82)
            bass.note(takt * 4 + i / 4, d, h - 12 + 12 * oktave, w)
        i = j
def zu_kick(texte): return [''.join('X' if c.isupper() else 'x' if c.isalpha() else '.' for c in x.replace(' ', '')) for x in texte]
def raster(sp, takt, texte, h=60, v=104, **k):
    for i, x in enumerate([texte] if isinstance(texte, str) else texte): sp.muster((takt + i) * 4, x, h, v, **k)
def rolle(sp, von, bis, v0=40, v1=112, h=60, schritt=.25, steig=0):
    n = round((bis - von) / schritt)
    for i in range(n): sp.note(von + i * schritt, schritt, h + steig * i / n, (v0 + (v1 - v0) * i / n) * (1 if i % 2 == 0 else .82))
def liegen(sp, takt, plan, v=70):
    """liegende Akkorde: (Takte, Töne[, Anschlag]) nacheinander"""
    for p in plan:
        if p[1]: sp.akkord(takt * 4, p[0] * 4 * .97, p[1], p[2] if len(p) > 2 else v)
        takt += p[0]
def arp(sp, takt, toene, schema, v=70, dauer=1.6):
    """Zerlegung in Achteln: Ziffer = Stelle im Akkord, Punkt = Pause"""
    for i, c in enumerate(schema):
        if c != '.': sp.note(takt * 4 + i / 2, dauer, toene[int(c)], v * (1.1 if i % 4 == 0 else .85 if i % 2 else .95))
def motiv(sp, schlag, h, v=90, mal=1.0, ende=2.5, kuerze=.93, enge=None):
    """e g f H d | e; mal dehnt, enge ersetzt die Tonschritte"""
    for d, x, a in zip((.75, .75, 1, .5, 1, ende / mal), enge or (0, 3, 1, -5, -2, 0), (1, .92, 1.04, .86, .92, 1)):
        sp.note(schlag, d * mal * kuerze, h + x, v * a); schlag += d * mal
THEMA = [[(.75, 0), (.75, 3), (1, 1), (.5, -5), (1, -2)], [(2.5, 0), (.5, -5), (1, -2)], [(.75, 0), (.75, 3), (1, 5), (.5, 7), (1, 8)], [(3, 7), (1, 5)],
         [(.75, 8), (.75, 7), (1, 5), (.5, 3), (1, 1)], [(1.5, 3), (1.5, 0), (1, -2)], [(.75, 1), (.75, 0), (1, -2), (.5, -5), (1, -1)], [(4, 0)]]   # Harmonie: e | e | a | e | F | C | F/H | e
def thema(sp, takt, h, teile=range(8), v=96, kuerze=.95):
    for i in teile:
        t = takt * 4
        for d, x in THEMA[i]: sp.note(t, d * kuerze, h + x, v * (1.05 if t % 4 == 0 else .95)); t += d
        takt += 1


# ---------------------------------------------------------------- Ruhe
def ruhe1():
    """Stollen: zerlegte dunkle Gitarre, ferne Schläge, das Motiv gedehnt im Cello"""
    t = Teil('ruhe1', RUHE, 16, raum='schlucht', lufs=-21, druck=.5)
    g, c, s = sauber(t), geige(t, 'cello', CELLO, -21, vor=.05, pan=-.25), geige(t, soll=-28, pan=.2)
    b, w, kl = ebass(t, -27), st(t, 'wind', stollenwind, -34), blech(t, 'klarinette', KLARINETTE, -23, hall=.5, pan=.3)
    f, m = st(t, 'fern', trommel, -27, hall=.8, pan=.3), st(t, 'stahl', metall, -33, hall=.9, pan=-.5)
    E, G, C, A, F, H = (40, 47, 52, 55, 59), (47, 50, 55, 59, 65), (48, 52, 55, 59, 64), (45, 52, 57, 60, 64), (41, 48, 53, 57, 64), (47, 51, 57, 59, 66)
    for i, (ak, sch) in enumerate(((E, '0.12.3.4'), (E, '0213..21'), (C, '0.12.3.4'), (C, '0243.2..'), (E, '0.1.2.3.'), (G, '0.2.3.1.'), (C, '0.12.3.2'), (A, '0.1234..'))): arp(g, i, ak, sch)
    for i, (ak, sch) in enumerate(((E, '0.12.3.4'), (C, '0.1243.1'), (A, '0213.42.'), (H, '0123.2..'))): arp(g, 12 + i, ak, sch, 76)
    g.note(32, 3, 40, 80).note(39, 1, 41, 60).note(40, 3, 43, 70).note(46.5, 1.5, 47, 60)
    motiv(c, 16, 52, 76, 2, 5); c.folge(29.5, [(1, 55), (1.5, 57), (4, 59), (3, 57), (1, 55), (4, 53)], 70)
    c.folge(48, [(3, 52), (1, 55), (2.5, 52), (1.5, 48), (3, 45), (1, 47), (4, 51)], 72)
    kl.folge(34.25, [(.75, 64), (.75, 67), (1.25, 65), (3, 59)], 62).folge(42, [(.75, 65), (.75, 67), (1, 69), (3.2, 71)], 66)
    liegen(s, 4, [(1, (52, 59)), (1, (50, 59)), (2, (55, 64)), (1, (52, 59)), (1, (53, 60)), (1, (55, 62)), (1, (53, 59)), (1, (52, 59, 67)), (1, (52, 55, 64)), (1, (52, 57, 60)), (1, (51, 57, 59))], 62)
    for a, h, d in ((0, 28, 4), (8, 36, 4), (16, 28, 4), (20, 35, 4), (24, 36, 4), (28, 33, 4), (32, 28, 3), (36, 29, 3), (40, 31, 3), (44, 29, 3), (48, 28, 4), (52, 36, 4), (56, 33, 4), (60, 35, 3)): b.note(a, d * .95, h, 74)
    w.note(0, 30, 64, 80).note(30, 33, 60, 90)
    for a, h, v in ((0, 55, 92), (6, 60, 50), (14, 55, 70), (22, 58, 60), (30, 55, 88), (32, 53, 96), (34, 57, 55), (36, 53, 84), (40, 53, 96), (41.5, 57, 55), (44, 53, 84), (46, 57, 70), (62, 55, 70), (63, 57, 90)): f.note(a, 1, h, v)
    for a, h, v in ((3.5, 62, 60), (10.75, 67, 50), (19.5, 62, 60), (27, 70, 45), (33, 60, 70), (37, 64, 60), (38.5, 60, 50), (41, 60, 70), (45, 64, 66), (57.5, 67, 50), (61.5, 62, 70)): m.note(a, 1, h, v)
    return t

def ruhe2():
    """Förderturm: Maschinenrhythmus im Motivtakt, zwei Dumpfgitarren werfen sich Bruchstücke zu"""
    t = Teil('ruhe2', RUHE, 14, raum='werk', lufs=-21, druck=.6)
    b, l, r = ebass(t, -24), sauber(t, 'dumpfL', -23, 1900, .5, pan=-.55), sauber(t, 'dumpfR', -24, 2300, .75, pan=.55)
    h, s, bo = blech(t, 'horn', HORN, -23, hall=.5), geige(t, 'tiefe', CELLO, -26, vor=.05), st(t, 'traeger', bogenstahl, -30, hall=.4)
    k = kit(t, -28); k.m.pan, k.m.hall = .5, .5
    kol, po = ('X..o..x...o.x...', 'X..o..x...x..o..'), st(t, 'kolben', tick, -33, pan=-.3, hall=.2)
    for i in range(14):
        if i in (8, 9): continue
        raster(po, i, 'x.oox.oox.oox.o.' if i % 2 else 'x.oox.oox.o.x.oo', 55, 80)
        raster(k.m, i, kol[i % 2] if i % 4 != 3 else 'X..o..x...x.X.x.', 50 if i % 2 else 48, 74)
        k.d.note(i * 4 + (1.5 if i % 2 else 3.5), .4, 56 + i % 3, 70)
        if i > 3: raster(k.k, i, 'X.........x.....', 58, 84)
    zeile = {'e': [(1.5, 28), (1, 28), (.5, 35), (1, 38)], 'g': [(1.5, 31), (1, 31), (.5, 38), (1, 36)], 'f': [(1.5, 29), (1, 36), (.5, 29), (1, 33)], 'c': [(1.5, 36), (1, 31), (.5, 28), (1, 31)], 'a': [(1.5, 33), (1, 28), (.5, 33), (1, 31)], 'h': [(1.5, 35), (1, 30), (.5, 33), (1, 39)]}
    for i, x in enumerate('eefegcfe--afeh'):
        if x != '-': b.folge(i * 4, zeile[x], 84, .85)
    b.note(32, 6, 28, 80).note(38.5, 1.4, 31, 70)
    for a, sp, x in ((0, l, (52, 55, 53)), (2.5, r, (47, 50, 52)), (6, l, (52, 59)), (8, l, (53, 57, 53)), (10.5, r, (48, 53)), (13, r, (50, 47, 52)), (16, l, (55, 59, 57)), (18.5, r, (50, 55)), (20, l, (52, 55, 60)), (22.5, r, (48, 52)), (24, l, (53, 57, 60)), (26.5, r, (57, 53)), (29, l, (47, 50, 52)),
                     (40, l, (57, 60, 64)), (42.5, r, (52, 57)), (44, l, (53, 57, 60)), (46.5, r, (57, 65)), (48, l, (52, 55, 53)), (50.5, r, (47, 50, 52)), (52, l, (54, 57, 63)), (54, r, (59, 57, 51))):
        for i, y in enumerate(x): sp.note(a + i * .75, .28 if i < len(x) - 1 else 1.2, y, 84 - i * 6)
    h.folge(16, [(3, 59), (1, 62), (3, 60), (1, 59), (3.5, 57)], 60); motiv(h, 32, 52, 66, 1, 3.5); h.folge(40, [(3, 60), (1, 59), (3, 57), (1, 60), (2.5, 59), (1.5, 55), (3.6, 54)], 66)
    liegen(s, 4, [(1, (43, 50)), (1, (48, 55)), (1, (45, 53)), (1, (40, 52)), (2, (40, 47)), (1, (45, 52)), (1, (45, 53)), (1, (40, 52)), (1, (47, 51))], 64)
    bo.note(8, 6, 64, 70).note(30, 9, 71, 90).note(46, 8, 64, 70)
    for a in (28, 35.5, 38, 39): k.a.note(a, .5, 53, 60)
    k.d.note(32, 1.5, 50, 90).note(37, 1.8, 52, 80); rolle(k.t, 54, 56, 25, 80, 57, .5)
    return t

def ruhe3():
    """Halde bei Nacht: tiefer Streicherchoral, einsame Trompete weit weg, einzelne Klaviersaiten"""
    t = Teil('ruhe3', RUHE, 16, raum='schlucht', lufs=-21, druck=.4)
    s = geige(t, soll=-24, laut=[(0, -2), (12, 0), (16, -3), (30, 1), (32, -4), (46, 1), (52, 2), (64, -2)])
    tr, p, b = blech(t, 'trompete', TROMPETE, -22, hall=.9, pan=.25), st(t, 'klavier', gm(KLAVIER), -25, hall=.6, pan=-.3), geige(t, 'kontrabass', KONTRABASS, -26, vor=.06)
    w, f, a, g = st(t, 'wind', stollenwind, -34), st(t, 'fern', stampfer, -28, hall=.9, pan=-.35), st(t, 'amboss', amboss, -36, hall=.9, pan=.5), sauber(t, 'klar', -26, 2200, 1.5, pan=.4)
    akk = [(40, (52, 59, 64)), (40, (52, 60, 64)), (41, (53, 57, 64)), (43, (50, 59, 67)), (45, (52, 60, 69)), (41, (53, 60, 69)), (36, (55, 64, 67)), (35, (54, 59, 66)),
           (40, (52, 59, 67)), (38, (53, 57, 65)), (36, (52, 55, 64)), (41, (53, 60, 69)), (45, (52, 60, 69)), (43, (50, 59, 67)), (41, (53, 57, 65)), (35, (51, 57, 66))]
    for i, (ba, x) in enumerate(akk):
        liegen(s, i, [(1, x)], 66); b.note(i * 4, 3.8, ba, 70)
        p.note(i * 4 + (0 if i % 2 == 0 else .5), 3, ba, 66)
        if i % 4 != 3: p.note(i * 4 + 2.5, 1.5, x[-1] + 12, 46)
    tr.folge(9.5, [(.5, 59), (1, 62), (4, 64)], 62)
    thema(tr, 4, 64, (2, 3), 68); motiv(tr, 32, 64, 74, 1, 3); tr.folge(39.5, [(.5, 59), (3, 60)], 62).folge(48, [(.75, 72), (.75, 71), (1, 69), (.5, 67), (1, 69), (3, 67), (.5, 64), (.5, 62), (3, 65)], 74)
    for i, x in ((3, (59, 62, 67)), (7, (59, 62, 66)), (10, (60, 64, 67)), (13, (59, 62, 67)), (15, (57, 59, 63))):
        for j, y in enumerate(x): g.note(i * 4 + 1 + j * .5, 2.5, y, 62)
    w.note(0, 34, 57, 80).note(34, 29, 62, 80)
    for x, v in ((0, 80), (16, 90), (31, 60), (32, 100), (48, 84), (62, 70)): f.note(x, 1, 58, v)
    for x in (5, 5.75, 21.5, 36, 36.75, 37.75, 53, 61.5): a.note(x, .5, 52, 60)
    return t

def ruhe4():
    """Schicht: verhaltener Groove mit wanderndem Bass, Ausflug nach G, Klarinette und Cello singen das Thema"""
    t = Teil('ruhe4', RUHE, 14, raum='werk', lufs=-21, druck=.6)
    k, b, g = kit(t, -26), ebass(t, -22), sauber(t, 'klar', -24, 3200, .75, pan=.45)
    c, kl, s = geige(t, 'cello', CELLO, -21, vor=.05, pan=-.2), blech(t, 'klarinette', KLARINETTE, -23, hall=.45, pan=.25), geige(t, soll=-27)
    n = st(t, 'nachschlag', saite, -28, pan=-.6, hall=.2, fx=[lambda x: verstaerker(x, 5, 2600)])
    for i in range(14):
        if i > 1 and i not in (8,): raster(k.k, i, 'X.....x...x.....' if i % 2 else 'X..x......x.....', 58, 90)
        if i > 3 and i != 8: raster(k.s, i, '....x.......x..o' if i % 4 < 3 else '....x..o....x.oo', 55, 58)
        raster(k.h, i, 'x.o.x.oox.o.x.o.' if i % 2 else 'x.oox.o.x.oox.o.', 58, 76)
        if i % 2: k.a.note(i * 4 + 2.75, .5, 50 + i % 3, 66)
    k.d.note(7.5, .5, 58, 70).note(31, 1, 55, 90).note(52, 3.5, 52, 80); k.m.note(16, 1, 48, 70).note(32, 1, 46, 90).note(40, 1, 48, 70).note(54.5, 1, 52, 70).note(55.25, 1, 50, 80)
    gang = [(28, 28, 35, 38), (28, 31, 33, 35), (36, 36, 43, 40), (38, 38, 33, 30), (31, 31, 38, 42), (36, 36, 43, 40), (33, 33, 40, 43), (38, 38, 45, 42), (43, 43, 38, 35), (36, 40, 43, 36), (33, 36, 40, 33), (29, 29, 36, 40), (28, 28, 35, 31), (35, 35, 30, 27)]
    for i, (w, x, y, z) in enumerate(gang): b.folge(i * 4, [(.75, w), (.75, x, 70), (1, w), (.5, z, 72), (.5, y), (.5, z, 74)] if i % 2 == 0 else [(1.5, w), (.5, x, 70), (.75, y), (.75, z, 74), (.5, y, 80)], 86, .85)
    akk = [(55, 59, 64), (55, 59, 62), (55, 60, 64), (57, 62, 66), (59, 62, 67), (60, 64, 67), (60, 64, 69), (57, 62, 66), (59, 62, 67), (60, 64, 67), (57, 60, 64), (57, 60, 65), (55, 59, 64), (57, 59, 63)]
    for i, x in enumerate(akk):
        for a in ((1, 2.5) if i % 2 == 0 else (1, 1.75, 3.25)): n.akkord(i * 4 + a, .3, x, 78)
        for j, a in enumerate((0, .75, 1.5) if i % 2 == 0 else (.5, 2, 2.75)): g.note(i * 4 + a, 1.5, x[j], 74)
    c.folge(4, [(.75, 52), (.75, 55), (2, 53), (.5, 47)], 66)
    c.folge(8, [(2.5, 52), (.5, 50), (1, 52), (3, 54)], 70)
    kl.folge(16, [(.75, 67), (.75, 71), (1, 69), (.5, 62), (1, 66), (2.5, 67), (.5, 64), (1, 67), (.75, 69), (.75, 72), (1, 71), (.5, 69), (1, 67), (3, 66), (1, 69)], 68)
    c.folge(32, [(.75, 55), (.75, 59), (1, 57), (.5, 50), (1, 54), (2, 55), (1, 52), (1, 55), (.75, 57), (.75, 60), (1, 59), (.5, 57), (1, 55), (3, 53), (1, 50), (4, 52), (2, 54), (1.8, 51)], 78)
    kl.folge(41, [(1, 64), (2, 67), (1, 64), (3, 65), (1, 64), (1, 69), (2, 67), (1, 65), (4, 64), (3.5, 63)], 58)
    liegen(s, 4, [(1, akk[4]), (1, akk[5]), (1, akk[6]), (1, akk[7]), (1, (59, 62, 71)), (1, (60, 67, 72)), (1, (60, 64, 72)), (1, (57, 65, 72)), (1, (59, 64, 71)), (1, (59, 63, 69))], 60)
    return t


# ---------------------------------------------------------------- Spannung
def spannung1():
    """Anmarsch: Celli hämmern das Motiv als Ostinato, darunter Herzschlag und abgedämpfte Gitarren"""
    t = Teil('spannung1', RUHE, 14, raum='werk', lufs=-18.5, druck=.9)
    o, vi = geige(t, 'ostinato', STACCATO, -20, hall=.2, pan=-.2), geige(t, 'violinen', TREMOLO, -26, laut=[(16, -4), (30, 1), (32, -3), (48, 3), (56, 0)])
    git, h, k = gitarren(t, -26, 10, 3400, -22), blech(t, 'posaune', POSAUNE, -21), kit(t, -23)
    ost = lambda i, x: [o.note(i * 4 + a, .3, x + y, 96 if a in (0, .75, 1.5, 2.5, 3) else 62) for a, y in ((0, 0), (.5, 0), (.75, 3), (1.25, 0), (1.5, 1), (2, 0), (2.5, -5), (3, -2), (3.5, 0))]
    for i, x in enumerate((52, 52, 52, 52, 52, 52, 55, 53, None, 52, 57, 57, 53, 51)):
        if x: ost(i, x)
        if x and i > 9: ost(i, x + 12)
    o.folge(32, [(.5, 52), (.5, 53), (.5, 52), (1, 58), (.5, 57), (.5, 53), (.5, 50)], 90, .5)
    riff(git, 2, ['e..e..e...e.....', 'e..e..e...e.f.g.', 'e..e..e.e.e.e...', 'e..e..e.e.e.F---', 'g..g..g.g.g.g...', 'f..f..f.f.f.F-G-', 'E-------........', 'e..e..eee.e.e.e.', 'a..a..aaa.a.a.a.', 'a..a..aaa.a.G---', 'f..f..fff.f.ff.f', 'H---..h.S---..s.'], 92)
    raster(k.k, 0, ['X.......x.......'] * 2 + ['X..x....X.......', 'X..x....X.x.....'] * 3 + ['X...............'] + ['X..x..x.X.x.x...'] * 4 + ['X..x..X...X.X.X.'], 60, 100)
    raster(k.m, 0, ['....x..o....x...', '....x.......x..o'] * 4 + ['................'] + ['....X..o....x.oo'] * 4 + ['X..x..x...x.X.X.'], 57, 80)
    raster(k.h, 4, ['x.o.x.o.x.o.x.o.'] * 4 + ['................'] + ['xoooxoooxoooxooo'] * 5, 60, 80)
    raster(k.s, 9, ['............o.oo', '....x.......x...', '....x.......x.oo', '....x..o....x.ox']); rolle(k.s, 54, 56, 40, 90)
    k.t.note(0, 1, 58, 90).note(16, 1, 58, 100).note(32, 1, 55, 115); k.d.note(33, 2, 55, 90).note(15, 1, 60, 80); rolle(k.t, 34, 36, 40, 100, 57, .5)
    h.folge(16, [(1.5, 52), (2.5, 53), (2.5, 52), (1.5, 47), (4, 50), (4, 48)], 74); motiv(h, 36, 52, 88, 1, 3); h.folge(43, [(1, 55), (4, 57), (4, 53)], 88); h.folge(52, [(1.5, 47), (2.4, 51)], 96)
    liegen(vi, 4, [(2, (64, 71)), (1, (62, 70)), (1, (65, 72)), (1, (64, 70)), (1, (64, 71)), (2, (64, 72)), (1, (65, 72)), (1, (63, 69))], 76)
    return t

def spannung2():
    """Unter Tage: 3+3+3+3+4 im tiefen Synthesizerbass, Tropfen, Löcher, kriechende Halbtöne in der Oberstimme"""
    t = Teil('spannung2', RUHE, 14, raum='halle', lufs=-18.5, druck=.8)
    b = st(t, 'puls', synthbass, -20, hall=.08, fx=[lambda x: glocke(saettigung(x, 2), 900, 4)]); dr = st(t, 'drohne', reese, -27, hall=.15)
    s, z = geige(t, 'tremolo', TREMOLO, -23, laut=[(0, -8), (14, 0), (16, -8), (30, 2), (32, -6), (46, 1), (56, 3)]), st(t, 'zupf', zupf, -25, pan=.4, hall=.3, fx=[lambda x: echo(x, t.sek(.75), .45, .35)])
    c, k, bo, g = geige(t, 'cello', CELLO, -20, vor=.05, pan=-.25), kit(t, -24), st(t, 'traeger', bogenstahl, -27, hall=.5), sauber(t, 'dumpf', -22, 2000, .75, pan=-.45)
    grund = (28, 28, 29, 28, 31, 30, 29, 28, 34, 33, 28, 29, 31, 35)
    for i, x in enumerate(grund):
        if i in (3, 7): b.note(i * 4, .4, x, 100).note(i * 4 + .75, .4, x, 80)
        elif i != 8:
            for j, a in enumerate((0, .75, 1.5, 2.25, 3, 3.5)): b.note(i * 4 + a, .32, x + (0, 0, 12, 0, 0, 1)[j], (108, 84, 96, 84, 100, 76)[j])
            if i > 8:
                for a in (.25, 1, 1.75, 2.5, 3.25): b.note(i * 4 + a, .18, x + 12, 62)
        dr.note(i * 4, 3.9, x + 12, 70)
        raster(k.h, i, 'xooxooxooxooxoxo' if i % 4 != 3 else 'xoox............', 64, 78)
        if i > 3 and i % 4 != 3: raster(k.t, i, 'X.....x.....X.o.', 62, 82)
        if i > 8: raster(k.k, i, 'X..x..X..x..X.x.', 60, 100); raster(k.m, i, '......x.....x...', 62, 84)
    oben = [(64, 71), (64, 72), (65, 72), (64, 70), (67, 71), (66, 71), (65, 71), (64, 70), (65, 70), (64, 69), (64, 71), (65, 72), (67, 74), (66, 75)]
    for i, x in enumerate(oben): liegen(s, i, [(1, x)], 78)
    for a, h in ((2, 76), (3.5, 83), (9.5, 77), (13.5, 88), (18, 79), (19.25, 83), (25.5, 77), (29.5, 88), (30.25, 82), (34, 77), (35, 82), (42, 76), (43.25, 83), (47, 77), (50.5, 79), (52, 83), (53.5, 81)): z.note(a, .3, h, 80)
    motiv(g, 12, 52, 84, .5, 1); motiv(g, 28, 52, 92, .5, 1); g.folge(31, [(.5, 47), (.5, 50)], 80, .5)
    c.folge(8, [(2.5, 53), (1.5, 52)], 74).folge(16, [(3, 55), (1, 57), (3, 54), (1, 55), (2.5, 53), (.5, 47), (1, 50), (3, 52)], 82)
    motiv(c, 40, 52, 92, 1.5, 1); c.folge(48, [(.75, 55), (.75, 59), (1, 57), (.5, 50), (1, 53), (2, 54), (2, 51)], 98)
    bo.note(11, 5, 70, 80).note(27, 8, 64, 90); k.d.note(13.5, 1.5, 55, 80).note(33, 2.5, 50, 100); k.t.note(32, 1, 53, 118).note(34.75, 1, 57, 70).note(35.25, 1, 57, 90); k.a.note(12.75, .5, 50, 80).note(28.75, .5, 50, 90)
    rolle(k.s, 52, 56, 20, 95); k.b.note(36, 1, 58, 80)
    return t

def spannung3():
    """Schwere Kolonne: schleppender Marsch in halbem Tempo, Stampfer, Blech in Blöcken, Gitarren schwellen aus dem Rauschen"""
    t = Teil('spannung3', RUHE, 12, raum='werk', lufs=-18.5, druck=.9)
    k, st_, git = kit(t, -22), st(t, 'stampfer', stampfer, -20, hall=.3), gitarren(t, -24, 14, 3800, -22, laut=[(0, 0), (12, 0), (12.1, -9), (16, 2), (28, 0), (28.1, -9), (32, 1)])
    bl, tu, s, ke = blech(t, 'blech', BLECH, -20), blech(t, 'tuba', TUBA, -23), geige(t, 'hoch', STREICHER, -23), st(t, 'kette', kette, -32, hall=.2, pan=-.4)
    riff(git, 0, ['E-----..........', '......e.e.F-G-..', 'E-----..........', 'F---------------', 'E-----....e.e...', 'D-----....d.d.d.', 'C-----....c.D-..', 'H---------------', 'E--e..E.G--g..G.', 'A--a..A.G--g..F.', 'C--c..C.D--d..D.', 'F-----F-H-hhS-ss'], 98)
    for i in range(12):
        st_.note(i * 4, 1, 60, 112)
        if i % 4 != 3: st_.note(i * 4 + 2, 1, 63, 84)
        raster(k.m, i, ('..x...o...x.o...', '..x...o.x...x.x.')[i % 2], 63, 70)
        ke.note(i * 4 + (1 if i % 2 else 2.5), 1.2, 58 + i % 3, 80)
        if i > 3: raster(k.s, i, ('o.ooo.o.X.ooo.oo', 'o.ooo.o.X.o.xoxo')[i % 2], 58, 76)
        if i > 7: raster(k.k, i, 'X..x..x.....x.x.', 60, 100); raster(k.h, i, 'x.x.x.x.x.x.x.x.', 57, 80)
    bl.folge(5, [(.5, 52), (.5, 55), (1, 53), (1, 47)], 84, .8)
    for x in (0, 12): motiv(bl, 16, 52 + x, 92 if not x else 76, 1, 2)
    bl.akkord(22, 1.6, (50, 57), 84).akkord(24, 2.6, (48, 55, 64), 88).akkord(27, .8, (50, 57, 66), 88).akkord(28, 3.6, (47, 54, 63), 96)
    for i, x in enumerate(((52, 59, 67), (55, 62, 67), (57, 64, 69), (55, 62, 67), (48, 55, 64), (50, 57, 66), (53, 60, 69), (47, 57, 63))): bl.akkord(32 + i * 2, 1.4, x, 88 + i * 2)
    for a, d, h in ((0, 3, 28), (8, 3, 28), (12, 3.8, 29), (16, 3, 28), (20, 3, 38), (24, 3, 36), (28, 3.8, 35), (32, 1.8, 40), (34, 1.8, 43), (36, 1.8, 45), (38, 1.8, 43), (40, 1.8, 36), (42, 1.8, 38), (44, 1.8, 41), (46, 1.8, 35)): tu.note(a, d, h, 84)
    s.folge(9, [(1, 71), (1, 72), (1, 71), (3.8, 69)], 74).folge(18, [(2, 76), (2, 77), (2, 74), (3, 76), (1, 78), (3.8, 75)], 82).folge(32, [(2, 76), (2, 79), (2, 81), (2, 83), (2, 84), (2, 81), (2, 81), (1.8, 75)], 92)
    k.d.note(13, 2.6, 56, 100).note(29, 2.6, 58, 110); rolle(k.t, 30, 32, 40, 110, 58, .25); rolle(k.t, 46, 48, 50, 112, 57, .25, 6); k.b.note(16, 1, 58, 80).note(32, 1, 60, 96)
    return t


# ---------------------------------------------------------------- Kampf
RIFF_A = ['EeeGeeF-eeH-D-.e', 'E--.eeee.eF-E-..', 'EeeGeeF-eeH-D-.e', 'E-.eA-.eG-.eF-F-']
def kampf1():
    """Hammerwerk: das Motiv als Riff, Amboss antwortet in den Lücken, dann Bläserblöcke und ein Stopptakt"""
    t = Teil('kampf1', KAMPF, 16, raum='werk', lufs=-15.5, druck=1.1)
    git, k, po, ho, s = gitarren(t, -20), kit(t, -19), blech(t, 'posaunen', POSAUNE, -20), blech(t, 'hoerner', HORN, -19), geige(t, 'laeufe', STACCATO, -22)
    B = ['F--ffF-f.ffG--g.', 'C--ccC-c.ccD--d.', 'E--eeE-e.eeG-A-.', 'H-hhH-hhD-dhS-ss']
    halt = ['E-..........E-..', '..E-......ffG-F-']
    alles = RIFF_A + RIFF_A[:3] + ['E-.eB-.eA-.eG-F-'] + B + halt + [RIFF_A[0], 'F-ffF-f.H-hhS-ss']
    riff(git, 0, alles); raster(k.k, 0, zu_kick(alles), 60, 112)
    zwei = '....X.......X...'
    raster(k.s, 0, [zwei, '....X..o.o..X...', zwei, '....X..o....X.xx'] * 2 + ['....X.......X..o'] * 3 + ['....X..oX...X.xX'] + ['', '......X.........', zwei, ''], 60, 112)
    raster(k.h, 0, ['x.x.x.x.x.x.x.x.'] * 8 + ['X...X...X...X...'] * 4 + ['', '', 'x.x.x.x.x.x.x.x.', 'x.x.x.x.'], 57, 92, dauer=.15)
    raster(k.a, 0, ['..............x.', '...X.........xx.'] * 4, 55, 104); raster(k.a, 12, ['....X..x..x.....', '......X..x......'], 55, 116); raster(k.m, 8, ['X.......x.......', 'X.......x.....x.'] * 2 + ['..x..X...X..x...', 'X...x..X.x......'], 50, 100)
    for b in (0, 16, 32, 40, 56): k.b.note(b, 1, 60, 108)
    rolle(k.t, 30, 32, 60, 112, 64, .25, -8); rolle(k.t, 53.5, 56, 50, 116, 58, .25, 6); rolle(k.s, 62, 64, 60, 118)
    for i, x in ((4, (40, 47, 52)), (6, (40, 47, 52))): po.akkord(i * 4, 1, x, 104).akkord(i * 4 + 1.5, .9, tuple(y + 1 for y in x), 100)
    motiv(ho, 16, 64, 100, 1, 2.5); motiv(ho, 24, 64, 104, 1, 1.5); ho.folge(29.5, [(1, 65), (.75, 64), (.75, 62)], 100)
    ho.folge(32, [(1.5, 69), (1.25, 72), (1.25, 71), (1.5, 67), (1.25, 72), (1.25, 74), (1.5, 76), (1, 74), (1.5, 72), (2, 71), (1.8, 75)], 108)
    liegen(po, 8, [(1, (41, 53, 60)), (1, (48, 55, 64)), (1, (40, 52, 59)), (1, (47, 54, 59))], 96)
    for i, x in enumerate(((65, 69, 72), (64, 67, 72), (64, 67, 71), (63, 66, 71))):
        for j in range(16): s.note(32 + i * 4 + j / 4, .22, x[(0, 1, 2, 1, 2, 1, 0, 2, 1, 2, 0, 1, 2, 1, 0, 1)[j]] + 12 * (j % 8 > 5), 98 if j % 3 == 0 else 72)
    po.akkord(48, .5, (40, 52, 59), 112).akkord(51, .5, (40, 52, 59), 112).akkord(52.5, .5, (40, 52, 59), 112).akkord(55, .4, (43, 55, 62), 112).akkord(55.5, .4, (41, 53, 60), 112)
    return t

def kampf2():
    """Durchbruch: gefühlt doppelt so schnell, Galopp in den Gitarren, das ganze Thema in Hörnern und Trompeten darüber"""
    t = Teil('kampf2', KAMPF, 16, raum='werk', lufs=-15.5, druck=1.1)
    git, k = gitarren(t, -21, 15), kit(t, -20)
    ho, tr, s, so = blech(t, 'hoerner', HORN, -18), blech(t, 'trompete', TROMPETE, -22, pan=.2), geige(t, soll=-24), solo(t, -19)
    gal = lambda x, m='R-rrr.rrR-rrr.rr': m.replace('R', x.upper()).replace('r', x)
    alles = [gal('e'), 'E-eee.eeF-ffG-gg', gal('e'), 'D-ddd.ddF-..S-..', gal('e'), 'C-ccc.ccD-ddd.dd', gal('a'), 'G-ggg.ggE-eee.ee', gal('f'), gal('c'), 'F-fff.ffH-hhh.hh', gal('e', 'R-..R-..RrrrRrrr'),
             'A-aaa.aaG-ggg.gg', 'F-fff.ffC-ccc.cc', 'D-ddd.ddF-fff.ff', 'H-..H-..H-hhS-ss']
    riff(git, 0, alles, 100)
    raster(k.k, 0, ['X..xX..xX..xX..x'] * 3 + ['X..xX..xX...X...'] + ['X.xxX.xxX.xxX.xx'] * 7 + ['X...X...XxxxXxxx'] + ['X..xX.xxX..xX.xx'] * 3 + ['X...X...X.X.X.X.'], 62, 108)
    raster(k.s, 0, ['..X...X...X...X.'] * 3 + ['..X...X...X...XX'] + ['..X...X...X...X.'] * 7 + ['..X...X.X...X.XX'] + ['..X...X...X...X.'] * 3 + ['..X...X.X.X.XXXX'], 62, 100)
    raster(k.h, 0, ['x.x.x.x.x.x.x.x.'] * 4 + ['X...X...X...X...'] * 12, 60, 96, dauer=.15)
    raster(k.m, 4, ['X...............', '........X.......'] * 6, 52, 96)
    for b in (0, 16, 32, 48): k.b.note(b, 1, 60, 108)
    motiv(tr, 4, 64, 92, .5, 1.5)
    for sp, o in ((ho, 64), (tr, 76)): thema(sp, 4, o, range(7), 104, .92)
    ho.note(44, 3, 64, 104); tr.note(44, 3, 76, 100)
    liegen(s, 4, [(1, (64, 67, 71)), (.5, (64, 67, 72)), (.5, (62, 65, 69)), (1, (64, 69, 72)), (1, (62, 67, 71)), (1, (65, 69, 72)), (1, (64, 67, 72)), (.5, (65, 69, 72)), (.5, (63, 66, 71)), (1, (64, 67, 71)),
                  (.5, (69, 72, 76)), (.5, (67, 71, 74)), (.5, (65, 69, 72)), (.5, (64, 67, 72)), (.5, (62, 65, 69)), (.5, (65, 69, 72)), (1, (63, 66, 71))], 88)
    so.folge(48, [(.75, 76), (.25, 74), (.5, 72), (.5, 76), (1.5, 79), (.5, 74), (.75, 77), (.25, 76), (.5, 72), (.5, 69), (1.5, 72), (.5, 76), (.75, 74), (.25, 72), (.5, 69), (.5, 74), (1, 77), (.5, 81), (.5, 77), (2, 78), (1, 75), (.9, 71)], 104)
    ho.folge(48, [(2, 60), (2, 59), (2, 57), (2, 55), (2, 57), (2, 60), (3.8, 59)], 92)
    return t

def kampf3():
    """Schrottpresse: Bruch in halbes Tempo, das Motiv gedehnt in tiefen Akkorden, ein Loch voller Dampf, dann Wiederanlauf"""
    t = Teil('kampf3', KAMPF, 14, raum='werk', lufs=-15.5, druck=1.0)
    git, k, so, st_ = gitarren(t, -19, 18, 4400), kit(t, -19), solo(t, -19), st(t, 'presse', stampfer, -21, hall=.25)
    c, ch, br, ke = geige(t, 'celli', CELLO, -20, vor=.05), geige(t, 'chor', CHOR, -25, vor=.1), st(t, 'stoss', braam, -22, hall=.3), st(t, 'kette', kette, -30, hall=.2, pan=-.4)
    alles = ['E-----G-----F---', '----H---D---..d.', 'E---------.eH.eF', '-.F-E-..B---A---', 'E..e..E.......e.', 'E..e..F-..G-..f.', 'C..c..C.......c.', 'D-..D-..H---S---', 'E---............', '................',
             'e...e...e.e.e.e.', 'g...g...g.g.gggg', 'a.a.a.a.aaaajjjj', 'F-ffF-ffH-hhS-ss']
    riff(git, 0, alles, 108)
    raster(k.k, 0, zu_kick(alles[:8]) + ['X...............', ''] + ['X...X...X...X...', 'X...X...X...X...', 'X.X.X.X.XxXxXxXx', 'X.xxX.xxX.xxX.xx'], 57, 115)
    halb = '........X.......'
    raster(k.s, 0, [halb, halb, halb, '........X.....xx', halb, '........X..o..o.', halb, '........X...X.xx', '', '', halb, halb, '....X.......X...'], 56, 120)
    raster(k.h, 0, ['X...x...x...x...'] * 4 + ['x.x.x.x.x.x.x.x.'] * 4, 54, 96, dauer=.3)
    for b in (0, 8, 16, 24, 32, 40, 52): k.b.note(b, 1, 57, 110); st_.note(b, 1, 57, 116)
    for b, h in ((0, 28), (6, 29), (8, 28), (32, 28)): br.note(b, 2, h + 12, 105)
    raster(k.m, 4, ['....x..x..x.....', '..............x.', '....x..x..x.....', '..........X.X.X.', '....x..o..x.....', '..x..x...x..x.x.'], 58, 96); raster(k.a, 4, ['..........x.xx..', '', '..........x.xx..', ''], 52, 110)
    so.folge(18.5, [(.5, 71), (1, 72), (2.5, 71), (.5, 67), (1.5, 69), (1.5, 67)], 100).folge(26, [(.5, 67), (1, 72), (1.5, 74), (1.5, 78), (1.4, 75)], 108)
    motiv(c, 32, 52, 96, 1, 2.5); c.folge(38.5, [(.5, 47), (.9, 50), (4, 52), (4, 55), (4, 57), (2, 53), (1.9, 51)], 100)
    liegen(ch, 0, [(1.5, (52, 59, 64)), (.5, (53, 59, 65)), (1.5, (52, 59, 64)), (.5, (52, 58, 64)), (1, (59, 64, 67)), (1, (60, 64, 67)), (1, (55, 60, 64)), (1, (59, 63, 66)), (2, ()), (1, (59, 64, 67)), (1, (59, 62, 67)), (1, (60, 64, 69)), (1, (59, 63, 66))], 84)
    k.d.note(33, 2, 50, 110).note(36.5, .5, 60, 90).note(37.5, .5, 62, 90).note(38.5, 1.4, 58, 110); ke.note(33.5, 2, 60, 100).note(37, 2.6, 57, 110)
    rolle(k.t, 38, 40, 40, 110, 57, .5); rolle(k.s, 48, 56, 25, 112); rolle(k.t, 54, 56, 70, 118, 60, .25, 5)
    return t

def kampf4():
    """Schlagende Wetter: Akzente 3+3+3+3+4 und 5+5+6 gegen den geraden Rückschlag, stufenweise höher bis zur Dominante"""
    t = Teil('kampf4', KAMPF, 16, raum='werk', lufs=-15.5, druck=1.1)
    git, k, s = gitarren(t, -20, 17), kit(t, -20), geige(t, 'laeufe', STACCATO, -20, pan=-.2)
    tr, po, h = blech(t, 'trompeten', TROMPETE, -21, pan=.15), blech(t, 'posaunen', POSAUNE, -20), geige(t, 'hoch', STREICHER, -24)
    drei, fuenf, sieben = 'EeeFeeEeeGeeF-ee', 'E-eeeG-eeeF-eee.', 'E-eeeeeF-eeG-.H-'
    stufen = [(0, [drei, drei, fuenf, sieben]), (3, [drei, fuenf]), (5, [drei, fuenf]), (0, ['E..E..E..E..EEEE', '..E..E..G..G..F.']), (0, [drei, fuenf]), (5, [drei]), (1, [drei]), (0, ['H-hhhD-hhhF-hhh.', 'H-hhH-hhH.H.S.S.'])]
    i = 0
    for tr_, x in stufen:
        riff(git, i, x, 104, tr_); raster(k.k, i, zu_kick(x), 61, 110)
        for j, y in enumerate(x):   # Streicher brechen die Akzente in der Oktave
            for q, zc in enumerate(y):
                if i > 3 and i not in (8, 9) and zc.isalpha(): s.note((i + j) * 4 + q / 4, .22, TON[zc.lower()] + tr_ + (24 if zc.isupper() else 24 + (7, 12, 7, 3)[q % 4]), 104 if zc.isupper() else 66)
        i += len(x)
    raster(k.s, 0, ['....X.......X...', '....X.......X..o', '....X..o....X...', '....X.......X.xx'] * 2 + ['X..X..X..X..XXXX', '..X..X..X..X..X.'] + ['....X.......X...'] * 4 + ['....X.......X...', ''], 61, 112)
    raster(k.h, 0, ['x.x.x.x.x.x.x.x.'] * 4 + ['X.x.X.x.X.x.X.x.'] * 4 + ['', ''] + ['X...X...X...X...'] * 6, 60, 94, dauer=.15)
    raster(k.m, 0, ['X..x..x..x..x...', 'X..x..x..x..x...', 'X....x....x.....', 'X......x...x..x.'] * 2 + ['X..X..X..X..XXXX', '..X..X..X..X..X.'] + ['X..x..x..x..x...', 'X....x....x.....'] * 2, 55, 96)
    raster(k.t, 8, ['X..X..X..X..XXXX', '..X..X..X..X..X.'], 57, 116)
    for b in (0, 16, 24, 32, 40, 48, 52, 56): k.b.note(b, 1, 61, 104)
    po.folge(16, [(3, 55), (1, 58), (3, 57), (1, 55), (3, 57), (1, 60), (2.5, 59), (1.4, 57)], 100, .9)
    motiv(tr, 40, 64, 106, 1, 3.5); motiv(po, 40, 52, 104, 1, 3.5); tr.folge(48, [(.75, 69), (.75, 72), (1, 70), (.5, 64), (1, 67), (.75, 65), (.75, 68), (1, 72), (.5, 70), (1, 68), (4, 66), (2, 69), (1.9, 71)], 110)
    po.folge(48, [(3.9, 57), (3.9, 53), (3.9, 54), (3.8, 51)], 100)
    liegen(h, 4, [(2, (67, 74)), (2, (69, 76)), (2, ()), (2, (71, 76)), (1, (72, 76)), (1, (72, 77)), (1, (71, 78)), (1, (71, 75))], 88)
    rolle(k.s, 60, 64, 50, 118); rolle(k.t, 62, 64, 70, 118, 56, .25, 7)
    return t


# ---------------------------------------------------------------- Krise
ENG = (0, 1, 0, -1, -4, 0)   # das Motiv zusammengepresst: e f e dis c e
def krise1():
    """Wassereinbruch: heulende Sirene, das Motiv auf Halbtöne verengt, der Boden rutscht chromatisch weg"""
    t = Teil('krise1', KAMPF, 14, raum='werk', lufs=-15, druck=1.2)
    git, k = gitarren(t, -21, 18), kit(t, -20)
    si = st(t, 'sirene', leit, -23, hall=.45, pan=.3, fx=[lambda x: verstaerker(x, 3, 3200)])
    tr, po, br = geige(t, 'tremolo', TREMOLO, -22, laut=[(0, -2), (16, 0), (30, 3), (32, -2), (55, 4)]), blech(t, 'posaunen', POSAUNE, -19), st(t, 'stoss', braam, -22, hall=.3)
    sech = lambda x: f'{x.upper()}-{x * 6}{x.upper()}-{x * 6}'
    alles = [sech('e'), 'E-eeF-eeE-eeS-ss', sech('e'), 'E-eeG-eeF-..S-..', 'S-sssss.S-sssss.', 'D-ddddd.D-ddddd.', 'C-ccccc.D-ddS-ss', 'H-hhH-hhC-ccH-hh', 'E...........E.E.', 'E.......f.f.f.s.', sech('e'), 'C-ccccccB-bbbbbb', 'A-aaaaaaF-ffffff', 'H-hhS-ssH-hhS-ss']
    riff(git, 0, alles, 106)
    raster(k.k, 0, ['X.x.X.x.X.x.X.x.'] * 8 + ['X.....x.X.....x.'] * 2 + ['XxxxXxxxXxxxXxxx'] * 4, 62, 108)
    raster(k.s, 0, ['....X.......X...'] * 7 + ['....X...X.X.X.XX'] + ['', '............X.XX'] + ['..X...X...X...X.'] * 3, 61, 112); rolle(k.s, 52, 56, 60, 120)
    raster(k.h, 0, ['X.X.X.X.X.X.X.X.'] * 8 + ['', ''] + ['X...X...X...X...'] * 4, 62, 90, dauer=.15); raster(k.a, 0, ['X.....X.....X...', '..X.....X.....X.'] * 4 + ['X.....X.....X...'] * 2, 57, 96)
    for i in range(0, 56, 4):
        x = 0 if i < 16 or 32 <= i < 44 else -1 if i < 32 else 1
        si.note(i, 1.9, 76 + x, 84).note(i + 2, 1.9, 71 + x, 78)
    for b, v in ((0, 0), (8, 0), (32, 0), (40, 0), (24, -4)): br.note(b, 2, 40 + v, 108); k.b.note(b, 1, 62, 106)
    for a, h in ((0, 52), (8, 52), (16, 51), (36, 52), (40, 52)): motiv(po, a, h, 104, 1, 2.5, .9, ENG)
    po.folge(24, [(1.5, 48), (2.5, 50), (1.5, 47), (2.3, 51)], 106).folge(47, [(1, 50), (2, 52), (2, 53), (2, 54), (1.8, 57)], 112)
    liegen(tr, 0, [(2, (64, 71)), (1, (65, 71)), (1, (64, 70)), (1, (63, 70)), (1, (62, 69)), (1, (64, 67)), (1, (63, 66)), (1, (64, 71)), (1, (65, 71)), (1, (67, 76)), (.5, (67, 76)), (.5, (70, 77)), (.5, (72, 76)), (.5, (72, 77)), (1, (75, 78))], 92)
    return t

def krise2():
    """Einsturz: stockender Puls mit Atemlöchern, Chor und fallender Bass, danach rennt alles los"""
    t = Teil('krise2', KAMPF, 12, raum='halle', lufs=-15, druck=1.1)
    k, git, o = kit(t, -20), gitarren(t, -21, 18), geige(t, 'jagd', STACCATO, -19, hall=.2, pan=-.15)
    ch, ho, ein, tr = geige(t, 'chor', CHOR, -22, vor=.1), blech(t, 'hoerner', HORN, -19), st(t, 'einsturz', einschlag, -21, hall=.3), geige(t, 'hoch', TREMOLO, -23)
    alles = ['E-......E-......', 'D-......D-..d.d.', 'C-......C-......', 'H-......H-hhS-ss', 'E..E..e.E..E..ee', 'D..D..d.D..D..dd', 'C..C..c.C..C..cc', 'F-ffF-f.H-hhS-s.', 'EeeeeeEeeeeeGggg', 'FfffffFfffffDddd', 'CcccccCcccccAaaa', 'H-hhC-ccD-ddS-ss']
    riff(git, 0, alles, 106)
    # zwölfmal ein Ostinato aus dem beschleunigten Motiv: e g f H d e in Sechzehnteln, ab Takt 5 mit Oktave
    for i, x in enumerate((52, 50, 48, 47, 52, 50, 48, 47, 52, 53, 48, 47)):
        ton = {52: (0, 3, 1, -5, -2, 0), 50: (0, 3, 2, -5, -2, 0), 48: (0, 4, 2, -5, -1, 0), 47: (0, 4, 1, -5, -2, 0), 53: (0, 4, 2, -5, -1, 0)}[x]
        for q in range(16):
            if i > 3 or q % 8 < 6: o.note(i * 4 + q / 4, .22, x + 12 + ton[q % 6 if i > 3 else q % 8] + 12 * (i > 7), 104 if q % 6 == 0 else 76)
    raster(k.k, 0, ['X.X.....X.X.....'] * 3 + ['X.X.....X.X.X.X.'] + ['X..X..x.X..X..xx'] * 4 + ['XxxxxxXxxxxxXxxx'] * 4, 58, 112)
    raster(k.s, 4, ['....X.......X...'] * 3 + ['....X...X..XX.XX'] + ['..X...X...X...X.'] * 3, 60, 112); raster(k.h, 4, ['x.x.x.x.x.x.x.x.'] * 8, 60, 94, dauer=.15); raster(k.m, 0, ['......X.......X.'] * 4 + ['X..X....X..X....'] * 3, 50, 100)
    for b, v in ((0, 118), (8, 100), (16, 118), (32, 120)): ein.note(b, 1, 60, v); k.b.note(b, 1, 58, v * .85)
    liegen(ch, 0, [(1, (52, 59, 67)), (1, (50, 57, 65)), (1, (55, 60, 64)), (1, (54, 59, 63)), (1, (59, 64, 71)), (1, (57, 62, 69)), (1, (55, 64, 72)), (.5, (57, 65, 72)), (.5, (59, 66, 75)), (1, (64, 71, 76)), (1, (65, 69, 77)), (1, (64, 67, 76)), (1, (63, 66, 75))], 96)
    ho.folge(2.5, [(.5, 59), (1, 62), (2.5, 65), (1.5, 62), (3, 64), (1, 60), (3.8, 59)], 96)
    motiv(ho, 16, 64, 108, 1, 1.5); ho.folge(21.5, [(1, 65), (1.5, 69), (2.5, 67), (.5, 64), (1, 67), (2, 69), (1.9, 71)], 108)
    motiv(ho, 32, 64, 112, 1, 1.5, .9); ho.folge(37.5, [(1, 69), (1.5, 72), (1.5, 72), (1, 71), (1.5, 69), (4, 66)], 114)
    liegen(tr, 4, [(1, (71, 76)), (1, (69, 77)), (1, (67, 76)), (.5, (69, 77)), (.5, (71, 78)), (1, (76, 83)), (1, (77, 81)), (1, (76, 79)), (1, (75, 78))], 92)
    rolle(k.s, 14, 16, 40, 110); rolle(k.s, 44, 48, 50, 120); rolle(k.t, 46, 48, 80, 120, 62, .25, -7)
    return t


# ---------------------------------------------------------------- Triumph und Schlüsse
def triumph1():
    """Das volle Thema in Blech, Chor und offenen Gitarren, Mittelteil in G, Fanfare mit Hammerschlägen"""
    t = Teil('triumph1', KAMPF, 16, raum='halle', lufs=-15, druck=1.0)
    git, k = gitarren(t, -22, 14, 4800), kit(t, -20)
    ho, tr, po, ch, s = blech(t, 'hoerner', HORN, -18), blech(t, 'trompeten', TROMPETE, -19, pan=.12), blech(t, 'posaunen', POSAUNE, -21), geige(t, 'chor', CHOR, -23, vor=.1), geige(t, 'laeufe', STACCATO, -23)
    alles = ['E-----G-F---H-D-', 'C-------ccccD-..', 'A-------aaaaaaaa', 'E-------G-----G-', 'F-------ffffffff', 'C-------cccccccc', 'F-----F-H---H-S-', 'E---eeeeE---F-X-',
             'G-------gggggggg', 'C-------ccccD---', 'A-------aaaaC---', 'D-------ddddF-X-', 'E-..E-..E-......', 'F-..F-..F-..G-..', 'A-aaA-aaC-ccC-cc', 'H-hhH-hhH-hhS-ss']
    riff(git, 0, alles, 104)
    raster(k.k, 0, ['X.....X.X...X...', 'X.......X.x.X...'] * 6 + ['X...X...X.......', 'X...X...X...X...', 'X.xxX.xxX.xxX.xx', 'X.xxX.xxX.xxX.xx'], 59, 112)
    raster(k.s, 0, ['....X.......X...', '....X.......X..o', '....X.......X...', '....X.......X.xx'] * 3 + ['....X...........', '....X.......X...', '....X.......X...'], 58, 114); rolle(k.s, 60, 64, 50, 118)
    raster(k.h, 0, ['X...X...X...X...'] * 12, 58, 90, dauer=.3)
    raster(k.a, 0, ['X.....X.........', '........X...X...'] * 6 + ['......X...X..X..', '......X.......X.'], 53, 112); raster(k.t, 0, ['X.......x...x...'] * 12 + ['X...X...X..X.XXX', 'X...X...X...X.XX'], 58, 108)
    for b in range(0, 64, 8): k.b.note(b, 1, 59, 104)
    akk = [(1, (59, 64, 67)), (.5, (60, 64, 67)), (.5, (57, 62, 66)), (1, (60, 64, 69)), (.5, (59, 64, 67)), (.5, (59, 62, 67)), (1, (60, 65, 69)), (1, (60, 64, 67)), (.5, (60, 65, 69)), (.5, (59, 63, 66)), (1, (59, 64, 67)),
           (1, (62, 67, 71)), (.5, (60, 64, 67)), (.5, (62, 66, 69)), (.5, (64, 69, 72)), (.5, (64, 67, 72)), (1, (62, 66, 69)), (1, (59, 64, 71)), (.75, (60, 65, 72)), (.25, (62, 67, 71)), (.5, (64, 69, 72)), (.5, (64, 67, 72)), (1, (63, 66, 71))]
    liegen(ch, 0, akk, 96); liegen(po, 0, [(d, (x[0] - 12, x[1] - 12)) for d, x in akk], 94)
    for sp, o in ((ho, 64), (tr, 76)): thema(sp, 0, o, range(8), 108)
    for sp, o, v in ((ho, 0, 106), (tr, 12, 104)):   # Mittelteil: Motiv in Dur, dann Fanfare zurück nach e
        sp.folge(32, [(.75, 67), (.75, 71), (1, 69), (.5, 62), (1, 66), (2.5, 67), (.5, 64), (1, 66), (.75, 69), (.75, 72), (1, 71), (.5, 69), (1, 67), (3, 66), (1, 62)], v)
    motiv(ho, 48, 64, 110, 1, 1.5); motiv(tr, 48, 76, 112, 1, 1.5)
    for sp, o in ((ho, 0), (tr, 12)): sp.folge(53.5, [(1, 65), (1.5, 67), (1.5, 69), (.5, 71), (2, 67), (2, 66), (1.8, 63)], 112)
    for i, x in enumerate(((67, 71, 74), (67, 72, 76), (69, 72, 76), (66, 69, 74))):
        for j in range(16): s.note(32 + i * 4 + j / 4, .22, x[(0, 1, 2, 1)[j % 4]] + 12 * (j // 4 % 2), 94 if j % 4 == 0 else 72)
    return t

def sieg():
    """Motiv breit, Kadenz über F und D, offener E-Dur-Schluss mit letztem Hammerschlag"""
    t = Teil('sieg', KAMPF, 5, raum='halle', lufs=-16, druck=.8)
    git, k = gitarren(t, -22, 13), kit(t, -20)
    ho, tr, po, ch = blech(t, 'hoerner', HORN, -18), blech(t, 'trompeten', TROMPETE, -20), blech(t, 'posaunen', POSAUNE, -21), geige(t, 'chor', CHOR, -22, vor=.08)
    riff(git, 0, ['E-eG-eF---H-D---', 'C-----C-D---D-D-', 'E---------------', '----------------', '................'], 106)
    for sp, o in ((ho, 64), (tr, 76)): motiv(sp, 0, o, 110, 1, 1.5); sp.folge(5.5, [(.5, o), (1, o + 2), (1, o - 2), (8.6, o)], 110)
    liegen(ch, 0, [(1, (59, 64, 67)), (.5, (60, 64, 67)), (.5, (57, 62, 66)), (2.2, (59, 64, 68, 71), 104)], 100); liegen(po, 0, [(1, (40, 52, 59)), (.5, (48, 55, 64)), (.5, (50, 57, 62)), (2.2, (40, 52, 59))], 98)
    raster(k.k, 0, ['X..X..X...X.X...', 'X.....X.X...X.X.', 'X'], 58, 114); raster(k.s, 0, ['....X.......X...', '....X...xxxxXXXX', 'X'], 57, 114); raster(k.t, 0, ['X..X..X...X.X...', '........X...X.X.', 'X.........X...X.'], 56, 112)
    k.b.note(0, 1, 59, 100).note(8, 1, 56, 116); k.a.note(3, 1, 53, 100).note(10.5, 1, 53, 90).note(11.5, 1, 50, 112); k.m.note(8, 1, 48, 110).note(11.5, 1, 46, 100); k.d.note(12, 1.5, 52, 60)
    return t

def niederlage():
    """Nur noch eine Gitarre und das Cello: das Motiv sinkt ab, der Hammer wird langsamer und bleibt stehen"""
    t = Teil('niederlage', RUHE, 5, raum='schlucht', lufs=-18, druck=.6)
    g, c, s = sauber(t, soll=-21, dumpf=2800), geige(t, 'cello', CELLO, -20, vor=.05), geige(t, soll=-25)
    f, b, d, w = st(t, 'hammer', stampfer, -24, hall=.7, pan=-.2), ebass(t, -25), st(t, 'dampf', rausch, -34, hall=.5), st(t, 'wind', stollenwind, -33)
    motiv(c, 0, 52, 92, 1, 2); c.folge(6, [(1, 48), (1, 47), (2, 45), (2, 41), (5.5, 40)], 88)
    for a, x in ((0, (40, 47, 52, 55)), (4, (36, 43, 52, 55)), (8, (45, 52, 57, 60)), (10, (41, 48, 57, 60)), (12, (40, 47, 52, 59))):
        for i, y in enumerate(x): g.note(a + i * (.25 if a < 12 else .5), 3 if a < 12 else 5, y, 80 - i * 4)
    liegen(s, 0, [(1, (55, 59, 64)), (1, (55, 60, 64)), (.5, (57, 60, 64)), (.5, (57, 60, 65)), (1.6, (55, 59, 64))], 70)
    for a, x in ((0, 28), (4, 36), (8, 33), (10, 29), (12, 28)): b.note(a, 1.9 if a > 7 else 3.8, x, 80)
    for a, v in ((0, 110), (2, 90), (4.25, 90), (7, 80), (10.5, 70), (14.75, 50)): f.note(a, 1, 58, v)
    d.note(11, 2, 55, 80).note(15.2, 2.5, 50, 60); w.note(0, 20, 60, 90)
    return t

def auftakt():
    """Anlauf ohne Tonart: Dampf und Rauschen schwellen, Wirbel von Trommel und Snare, Hammer auf den letzten Sechzehnteln"""
    t = Teil('auftakt', KAMPF, 1, raum='werk', lufs=-17, druck=.8)
    k, a = kit(t, -20), st(t, 'schwall', rausch, -26, hall=.2, laut=[(0, -14), (3.9, 3), (4, -30)])
    st(t, 'anlauf', lambda h, d, v, r: fahrt(np.stack([r.normal(0, 1, int(d * SR)) for _ in (0, 1)], 1), 300, 8000) * (np.linspace(0, 1, int(d * SR)) ** 2)[:, None] * v, -23, hall=.2).note(0, 4, 60, 100)
    a.note(0, 3.9, 66, 100); st(t, 'stampfer', stampfer, -23, hall=.3).note(0, 1, 60, 90)
    rolle(k.s, 1, 4, 25, 118); rolle(k.s, 3, 4, 50, 90, 60, .125); rolle(k.t, 0, 4, 45, 118, 55, .25, 8); raster(k.k, 0, 'X.......X...X.X.', 60, 104); raster(k.m, 0, '......x...x.X.XX', 56, 104); raster(k.a, 0, '..........x..x.X', 54, 100)
    return t


TEILE = [ruhe1, ruhe2, ruhe3, ruhe4, spannung1, spannung2, spannung3, kampf1, kampf2, kampf3, kampf4, krise1, krise2, triumph1, sieg, niederlage, auftakt]
