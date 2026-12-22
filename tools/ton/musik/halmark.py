"""Halmark, das Land der Stellungen: tiefe Trommeln und Blech, weite Räume, d-dorisch.
Hauptmotiv: d g a c' h a, zwei Takte lang in der Betonung 3+3+2. In Achteln (Kampf) oder Sechzehnteln (Spannung) liegen
dieselben sechs Töne auf den Betonungen eines Ostinatos über dem Orgelpunkt d. Ruhe und Spannung 88, Kampf 132 (2:3)."""
from klang import *
RUHIG, KAMPF = 88, 132

# ---------------------------------------------------------------- Tonvorrat
MOTIV = [(1.5, 62), (1.5, 67), (1, 69), (1.5, 72), (.5, 71), (2, 69)]
ANTWORT = [(1.5, 67), (1.5, 65), (1, 64), (1.5, 62), (.5, 60), (2, 62)]
AUFSTIEG = [(1.5, 72), (1.5, 74), (1, 76), (2.5, 77), (.5, 76), (1, 74), (3, 76), (1, 73)]
DOR, MOLL, PHRYG = (2, 4, 5, 7, 9, 11, 0), (2, 4, 5, 7, 9, 10, 0), (2, 3, 5, 7, 9, 10, 0)
AK = {'D5': (2, 9), 'Dm': (2, 5, 9), 'D': (2, 6, 9), 'Dsus': (2, 7, 9), 'F': (5, 9, 0), 'G': (7, 11, 2), 'Gm': (7, 10, 2), 'Am': (9, 0, 4), 'A': (9, 1, 4), 'Asus': (9, 2, 4), 'A7': (9, 1, 4, 7),
      'C': (0, 4, 7), 'B': (10, 2, 5), 'Es': (3, 7, 10), 'Edim': (4, 7, 10), 'Fm': (5, 8, 0), 'As': (8, 0, 3), 'Cis': (1, 4, 7), 'Hm': (11, 2, 6)}   # B = b-Dur, Hm = h-Moll

b = lambda takt, s=0: (takt - 1) * 4 + s                       # Takt (ab 1) und Schlag im Viervierteltakt
hoeher = lambda f, n: [(x[0], x[1] and x[1] + n, *x[2:]) for x in f]
dehne = lambda f, k: [(x[0] * k, *x[1:]) for x in f]
def lage(akk, ab, zahl=4):
    """enge Lage eines Akkords ab der Tonhöhe ab"""
    return [h for h in range(ab, ab + 48) if h % 12 in AK[akk]][:zahl]
def grund(akk, ab=33): return next(h for h in range(ab, ab + 12) if h % 12 == AK[akk][0])
def stufe(h, n, leiter=DOR):
    """verschiebt einen Ton um n Leiterstufen"""
    alle = [x for x in range(20, 110) if x % 12 in leiter]; return alle[alle.index(h) + n]
def satz(s, t, folge, ab, zahl=4, vel=75):
    """liegende Akkorde [(Dauer, Name)]; gemeinsame Töne bleiben liegen"""
    liegt = {}
    for d, akk in folge + [(0, None)]:
        neu = lage(akk, ab, zahl) if akk else []
        for h in [h for h in liegt if h not in neu]: s.note(liegt[h], t - liegt.pop(h), h, vel)
        for h in neu: liegt.setdefault(h, t)
        t += d
def baesse(s, t, folge, ab=33, vel=80):
    for d, akk in folge: s.note(t, d * .97, grund(akk, ab), vel); t += d
def ost(n=0, leiter=DOR, orgel=50, okt=0):
    """das Motiv als 16 kurze Töne: Betonungen 3+3+2 tragen das um n Stufen verschobene Motiv, dazwischen Orgelpunkt"""
    r = [orgel] * 16
    for i, h in zip((0, 3, 6, 8, 11, 14), (50, 55, 57, 60, 59, 57)):
        if leiter[5] == 10 and h == 59: h = 58
        r[i] = stufe(h if h % 12 in leiter else h - 1, n, leiter) + okt
    return r
def lauf(s, t, toene, schritt=.25, akz='X.oX.oX.X.oX.oX.', vel=95):
    """gleichmäßige kurze Töne mit Betonungsraster"""
    for i, h in enumerate(toene):
        if h is not None: s.note(t + i * schritt, schritt * .85, h, vel * {'X': 1, '.': .66, 'o': .58}[akz[i % len(akz)]])
def figur(s, t, akk, text, ab=50, schritt=.25, vel=90, akz='X.oX.oX.X.oX.oX.'):
    """Akkordtöne nach Ziffern, '-' ist Pause"""
    tn = lage(akk, ab, 7); lauf(s, t, [None if c == '-' else tn[int(c)] for c in text.replace(' ', '')], schritt, akz, vel)

# ---------------------------------------------------------------- Eigene Instrumente
def strich(h, d, v, r):
    """kurzer, bissiger Bogenstrich einer Streichergruppe (Stereo)"""
    n = int((d + .3) * SR); f = hz(h); t = np.arange(n) / SR; o = []
    for _ in (0, 1):
        y = sum(_s(f * 2 ** (r.uniform(-9, 9) / 1200), n, r.uniform()) for _ in range(4)) / 3
        o.append(y + band(r.normal(0, 1, n), 1800, 5200) * np.exp(-t * 45) * .5 * v)
    y = tief(np.stack(o, 1), 1100 + 3800 * v)
    y = glocke(glocke(hoch(y, 90), 480, 4, 1.2), 1500, 3, 1)
    return y * (np.minimum(t / .009, 1) * (np.exp(-t * 7) * .75 + .25) * np.where(t > d, np.exp(-(t - d) * 24), 1))[:, None] * (.25 + .75 * v) * .5
def _s(f, n, ph):
    p = (np.arange(n) * f / SR + ph) % 1; dt = f / SR; y = 2 * p - 1
    a, c = p < dt, p > 1 - dt; u, w = p[a] / dt, (p[c] - 1) / dt
    y[a] -= 2 * u - u * u - 1; y[c] -= w * w + 2 * w + 1; return y
def holz(h, d, v, r):
    """Schlag auf den Trommelrand"""
    n = int(.16 * SR); t = np.arange(n) / SR; k = 2 ** ((h - 60) / 12) * r.uniform(.99, 1.01)
    return (np.sin(2 * np.pi * 820 * k * t) * np.exp(-t * 60) + .6 * np.sin(2 * np.pi * 1370 * k * t) * np.exp(-t * 85) + hoch(r.normal(0, 1, n), 2500) * np.exp(-t * 260) * .5) * v * .5
def wind(h, d, v, r):
    """Bergwind: Rauschen, dessen Pfeifton langsam wandert (Stereo)"""
    n = int((d + 2) * SR); t = np.arange(n) / SR; o = []
    for _ in (0, 1):
        x = r.normal(0, 1, n); y = band(x, 180, 700, 1) * .5
        for f in (1, 1.5, 2.2):
            y += band(x, hz(h) * f * .93, hz(h) * f * 1.07) * (.5 + .5 * np.sin(2 * np.pi * r.uniform(.05, .13) * t + r.uniform(0, 6))) ** 2 * 1.4
        o.append(y)
    e = np.minimum(t / min(3, d / 3), 1) * np.clip((d + 2 - t) / 2, 0, 1)
    return np.stack(o, 1) * e[:, None] * v * .4

# ---------------------------------------------------------------- Besetzung: Klang, Ausgleich auf gleiche Lautheit, Vorgaben
B = {'streicher': (gm(STREICHER), 11, dict(vor=.08, hall=.3)), 'zupfer': (gm(STACCATO), 22, dict(hall=.35)), 'tremolo': (gm(TREMOLO), 11, dict(vor=.06, hall=.3, pan=.15)),
     'cello': (gm(CELLO), 7, dict(vor=.05, hall=.3, pan=.2)), 'bass': (gm(KONTRABASS), 13, dict(vor=.05, hall=.15, fx=[lambda x: glocke(saettigung(x * 6, 1.5) / 6, 280, 4)])),
     'horn': (gm(HORN), 10, dict(vor=.03, hall=.45, pan=-.25)), 'trompete': (gm(TROMPETE), 8, dict(hall=.35, pan=.25)), 'posaune': (gm(POSAUNE), 4, dict(hall=.3, pan=.15)),
     'tuba': (gm(TUBA), 9, dict(hall=.2, pan=.05)), 'blech': (gm(BLECH), 10, dict(vor=.03, hall=.3)), 'chor': (gm(CHOR), 13, dict(vor=.1, hall=.5)),
     'pauke': (gm(PAUKE), 17, dict(hall=.3)), 'taiko': (gm(TAIKO), 12, dict(hall=.3)), 'harfe': (gm(HARFE), 19, dict(hall=.4, pan=-.3)), 'oboe': (gm(OBOE), 9, dict(hall=.4, pan=.2)),
     'floete': (gm(FLOETE), 11, dict(hall=.45, pan=-.15)), 'klarinette': (gm(KLARINETTE), 10, dict(hall=.4, pan=-.2)), 'fagott': (gm(FAGOTT), 9, dict(hall=.3, pan=.3)), 'klavier': (gm(KLAVIER), 10, dict(hall=.4)),
     'strich': (strich, -3, dict(hall=.18)), 'strich2': (strich, -3, dict(hall=.22, pan=-.3)), 'ebass': (e_bass, -7, dict(hall=.03)), 'braam': (braam, -9, dict(hall=.35)), 'reese': (reese, -9, dict(hall=.1)),
     'flaeche': (flaeche, -4, dict(hall=.4)), 'glocke': (fm_glocke, -4, dict(hall=.6)), 'wind': (wind, 0, dict(hall=.3)), 'anlauf': (anlauf, -8, dict(hall=.25)), 'tick': (tick, 0, dict(hall=.2, pan=.3))}
def sp(t, art, pegel=0, name=None, **k):
    kl, aus, vor = B[art]; return t.spur(name or art, kl, **{**vor, **k, 'gain': pegel + aus})
TR = {'g': ('gross', trommel, 57, -7, dict(hall=.35)), 'm': ('mittel', trommel, 66, -7, dict(hall=.35, pan=-.45)), 'k': ('klein', trommel, 73, -8, dict(hall=.35, pan=.45)), 's': ('snare', snare, 58, -7, dict(hall=.2, pan=.1)),
      'h': ('holz', holz, 60, -5, dict(hall=.25, pan=-.3)), 'b': ('becken', becken, 58, -9, dict(hall=.2)), 'e': ('einschlag', einschlag, 60, -8, dict(hall=.3)), 't': ('bassdrum', kick, 60, -8, dict(hall=.05))}
class Trommeln:
    """Trommelensemble. takt(3, g='X.....x.', s='....X...') schreibt Raster, 16 Zeichen sind ein Viervierteltakt"""
    def __init__(ich, t, pegel=0, **extra):
        ich.s = {k: t.spur(n, kl, gain=pegel + p + extra.get(k, 0), **a) for k, (n, kl, h, p, a) in TR.items()}
    def takt(ich, *takte, vel=100, schlag=4, schritt=.25, **muster):
        for tk in takte:
            for k, x in muster.items(): ich.s[k].muster((tk - 1) * schlag, x, TR[k][2], vel, schritt)
    def wirbel(ich, k, t, dauer, v0=30, v1=115, schritt=.125):
        n = round(dauer / schritt)
        for i in range(n): ich.s[k].note(t + i * schritt, .1, TR[k][2] + i % 2, v0 + (v1 - v0) * (i / n) ** 1.6 * (1 if i % 2 == 0 else .86))
    def fill(ich, takt):
        """Ensemble läuft in den letzten zwei Schlägen eines Takts abwärts"""
        ich.takt(takt, k='........Xxx.....', m='...........Xxx..', g='..............XX')

# ---------------------------------------------------------------- Ruhe
def ruhe1():
    """Morgen am Pass: Horn ruft über Bordun und Wind, die Harfe antwortet, am Ende steigt ein Choral auf"""
    t = Teil('', RUHIG, 14, raum='schlucht', lufs=-21, druck=.6)
    f = [(8, 'D5'), (4, 'G'), (4, 'Dm'), (4, 'B'), (4, 'F'), (4, 'C'), (4, 'G'), (4, 'Dm'), (4, 'F'), (4, 'Gm'), (4, 'B'), (4, 'Asus'), (4, 'A')]
    satz(sp(t, 'streicher', -7, laut=[(0, -2), (16, 0), (30, -2), (46, 3), (52, 1), (56, -1)]), 0, f, 50, 3, 66)
    ba = sp(t, 'bass', -3); baesse(ba, 0, [(8, 'D5'), (8, 'D5')], 38, 74); baesse(ba, 16, f[3:], 33, 76)
    h = sp(t, 'horn', -1, hall=.8); h.folge(0, MOTIV, 74); h.folge(b(9), hoeher(MOTIV, 0), 80).folge(b(11), [(1.5, 67), (1.5, 72), (1, 74), (1.5, 77), (.5, 76), (2, 74)], 88).folge(b(13), [(3, 76), (1, 74), (3, 73), (1, 69, 60)], 78)
    ha = sp(t, 'harfe', -3); ha.fx = [lambda x: echo(x, t.sek(.75), .4, .3)]
    ha.folge(b(3), [(.5, 79), (.5, 74), (.5, 71), (1.5, 67), (1, 64)], 70).folge(b(4), [(.5, None), (.5, 69), (.5, 74), (1.5, 77), (1, 74)], 64)
    for i, a in enumerate(('B', 'F', 'C', 'G')): figur(ha, b(5 + i), a, ('02143-5-', '-0213546', '0-24-351', '02413---')[i], 46, .5, 66, 'X..X..X.')
    figur(ha, b(9), 'Dm', '0-2-4-5-', 50, .5, 60); figur(ha, b(13), 'Asus', '0123 4--5', 57, .5, 66)
    o = sp(t, 'oboe', -4); o.folge(b(5), [(1, None), (2, 77), (1, 74), (2.5, 72), (.5, 74), (1, 69), (1.5, 67), (1.5, 72), (1, 76), (3, 74)], 72)
    c = sp(t, 'cello', -4, laut=[(16, -3), (30, 0), (44, 2)]); c.folge(b(5), [(3, 62), (1, 60), (3, 57), (1, 55), (2, 52), (2, 55), (3, 59), (1, 57)], 74).folge(b(9), [(4, 53), (4, 57), (3, 58), (1, 62), (4, 65), (4, 64), (4, 61)], 78)
    p = sp(t, 'posaune', -7, laut=[(32, -4), (46, 1), (56, -2)]); satz(p, b(9), f[7:], 45, 3, 62)
    d = Trommeln(t, -6); d.takt(1, 3, 5, 7, g='X.........o.x...', vel=70); d.takt(4, k='..........o.oo..', vel=62); d.takt(8, m='........o.o.x.x.', vel=66)
    d.takt(9, 11, g='X.....x.........', m='..........o.....', vel=74); d.takt(10, 12, g='X.....x.........', m='..........o.x.x.', vel=78); d.takt(13, g='X.....X.....X...', m='..o.o...o.o...oo', vel=78); d.takt(14, g='X.....X.....X...', m='..x.o.o.x.x.xxxx', vel=84)
    sp(t, 'wind', -12).note(0, 24, 74, 90).note(28, 26, 69, 90)
    return t
def ruhe2():
    """Im Tal: Harfenfigur in 3+3+2, Flöte mit dem umgekehrten Motiv, dann Oboe, ein kurzer Schatten auf Es"""
    t = Teil('', RUHIG, 12, raum='halle', lufs=-21, druck=.6)
    f = ['Dm', 'G', 'Dm', 'Am', 'F', 'C', 'Gm', 'Dm', 'B', 'Es', 'Gm', 'A']
    ha, z = sp(t, 'harfe', 0), sp(t, 'zupfer', -5, pan=.15)
    m = ['0243 5342', '0143 5241', '0243 6542', '0142 -342', '0245 3-42', '01-3 4352', '0243 5---', '02-4 -5--', '0243 5342', '0124 3542', '0-24 -3-5', '0135 -4-2']
    for i, a in enumerate(f):
        figur(ha, b(i + 1), a, m[i], 45, .5, 74, 'X..X..X.'); g = grund(a, 38)
        for s, h in ((0, g), (1.5, g + 7 if a != 'Es' else g), (3, lage(a, g + 3, 1)[0])) if i not in (7, 11) else ((0, g), (2, g), (2.5, g)): z.note(b(i + 1, s), .6, h, 92 if s == 0 else 74)
    fl = sp(t, 'floete', -2)
    fl.folge(b(2, 0), [(2, None), (.5, 71), (.5, 72), (1, 74), (1.5, 81), (1.5, 76), (1, 74), (1.5, 72), (.5, 74), (2, 76)], 74).folge(b(8), [(1, None), (1.5, 74), (1.5, 81), (3, 77), (1, 74), (3, 79), (1, 75)], 78).folge(b(11), [(1.5, 74), (1.5, 72), (1, 70), (2, 69), (1.5, 73)], 74)
    o = sp(t, 'oboe', -4); o.folge(b(5), [(1.5, 72), (1.5, 77), (1, 79), (1.5, 76), (.5, 74), (2, 72), (1.5, 70), (1.5, 74), (1, 72), (1.5, 69)], 74)
    c = sp(t, 'cello', -5); c.folge(b(5), [(4, 57), (3, 55), (1, 52), (2, 50), (2, 55), (3, 53), (1, 57), (4, 58), (3, 55), (1, 51), (2, 50), (2, 55), (3, 52), (1, 49)], 72)
    satz(sp(t, 'streicher', -10, laut=[(32, -4), (40, 2), (48, -2)]), b(9), [(4, 'B'), (4, 'Es'), (4, 'Gm'), (4, 'A')], 62, 3, 66)
    k = sp(t, 'horn', -8, hall=.8); k.folge(b(1), MOTIV[:3], 62).folge(b(7), [(2, None), (2, 62), (1.5, 65), (.5, 64), (2, 62)], 64).folge(b(12, 2), [(1, 64), (1, 61)], 60)
    d = Trommeln(t, -12, h=-3); d.takt(3, 4, 5, 6, 9, 11, k='X.....o...x...o.', h='....o.......o...', vel=70); d.takt(10, k='X.....o...x.....', g='X...............', vel=72); d.takt(1, 7, g='X.......', vel=66); d.takt(8, h='......o.o.......', vel=60); d.takt(12, k='X.....x...x.x.xx', g='............x...', vel=74)
    return t
def ruhe3():
    """Wachablösung: verhaltener Blechchoral im Dreiertakt, gedämpfte Trommel, ein fernes Trompetensolo"""
    t = Teil('', RUHIG, 16, 3, raum='halle', lufs=-21, druck=.6); T = lambda n: (n - 1) * 3
    f = [(3, x) for x in ('Dm', 'F', 'G', 'Am', 'Dm', 'B', 'Gm', 'A', 'F', 'C', 'Dm', 'Am', 'B', 'Gm', 'Asus', 'A')]
    ob = [(1, 62), (1, 67), (1, 69), (1.5, 72), (.5, 71), (1, 69), (1.5, 67), (.5, 65), (1, 62), (3, 64), (1, 65), (1, 69), (1, 74), (1.5, 74), (.5, 72), (1, 70), (1, 70), (1, 69), (1, 67), (2, 69), (1, 64)]
    h = sp(t, 'horn', 0, laut=[(0, -1), (18, 1), (24, -2), (36, -1), (42, 3), (48, 0)]); h.folge(0, ob, 78, .98).folge(T(13), [(1, 70), (1, 65), (1, 70), (1.5, 74), (.5, 72), (1, 70), (2, 69), (1, 74), (1, 73), (1, 69), (1, 64)], 84, .98)
    p = sp(t, 'posaune', -5, laut=[(0, 0), (24, -1), (36, -1), (42, 3), (48, 0)]); satz(p, 0, f[:8], 45, 3, 66); satz(p, T(13), f[12:], 45, 3, 70)
    tu = sp(t, 'tuba', -5); baesse(tu, 0, f[:8], 33, 70); baesse(tu, T(13), f[12:], 33, 76)
    st = sp(t, 'streicher', -7, laut=[(20, -6), (28, 0), (36, 0), (48, 1)]); satz(st, T(8), f[7:], 57, 3, 68)
    tr = sp(t, 'trompete', -6, hall=1.0); tr.fx = [lambda x: tief(x, 2600)]; tr.folge(T(9), [(1, 69), (.5, 72), (1.5, 77), (2, 76), (1, 72), (1, 74), (1, 72), (1, 69), (1.5, 72), (.5, 71), (1, 69)], 78)
    z = sp(t, 'zupfer', -6)
    for i in range(8, 12): figur(z, T(i + 1), f[i][1], ('0-2-1-', '0-21-3', '0-2-31', '0-1-2-')[i - 8], 41, .5, 80, 'X.o.x.'.replace('x', '.'))
    ba = sp(t, 'bass', -5); baesse(ba, T(9), f[8:12], 33, 70)
    fg = sp(t, 'fagott', -7); fg.folge(T(5), [(1, 50), (1, 53), (1, 57), (2, 58), (1, 53), (1.5, 55), (1.5, 58), (3, 57)], 70)
    d = Trommeln(t, -9); D = dict(schlag=3)
    d.takt(1, 5, 13, k='X...o.x...oo', g='X...........', vel=74, **D); d.takt(2, 6, 14, k='X...x...o...', vel=72, **D); d.takt(3, 7, k='X..ox...x.oo', g='x...........', vel=74, **D); d.takt(4, k='X.......oooo', vel=70, **D); d.takt(8, k='X...o.......', g='X.......x...', vel=72, **D)
    d.takt(9, 11, h='....o...o...', vel=62, **D); d.takt(10, h='....o.....o.', vel=62, **D); d.takt(12, k='......o.o.oo', vel=66, **D); d.takt(15, k='X..oX..oX.oo', g='X.....x.....', vel=80, **D); d.takt(16, k='X.x.X.x.xxxx', g='X.......X...', vel=86, **D)
    return t
def ruhe4():
    """Nachtposten: Cello spielt das Motiv in doppelter Länge, Glockentöne, Funkstille, ein Lichtstreif in Es und F"""
    t = Teil('', RUHIG, 14, raum='schlucht', lufs=-21, druck=.6)
    f = [(4, 'D5'), (4, 'Dsus'), (8, 'Dm'), (4, 'B'), (4, 'C'), (4, 'Dm'), (4, 'G'), (4, 'Es'), (4, 'F'), (4, 'Gm'), (4, 'B'), (4, 'Asus'), (4, 'A')]
    satz(sp(t, 'flaeche', -8, laut=[(0, 0), (16, 1), (32, -3), (44, 3), (56, 0)]), 0, f, 50, 3, 72)
    c = sp(t, 'cello', 1, hall=.5, laut=[(0, 0), (12, 2), (16, 0), (24, 2), (32, 0)]); c.folge(0, dehne([(1.5, 50), (1.5, 55), (1, 57), (1.5, 60), (.5, 59), (2, 57)], 2), 80, .99).folge(b(5), [(3, 58), (1, 62), (3, 64), (1, 60), (1.5, 57), (1.5, 62), (1, 65), (3, 62), (1, 59)], 82, .99).folge(b(11), [(1.5, 55), (1.5, 58), (1, 62), (3, 65), (1, 62), (3, 64), (1, 62), (3, 61), (1, 57)], 84, .99)
    ba = sp(t, 'bass', -4); ba.note(0, 7.8, 38, 72).note(8, 7.8, 38, 70); baesse(ba, 16, f[3:], 33, 72)
    g = sp(t, 'glocke', -8); g.fx = [lambda x: echo(x, t.sek(1.5), .45, .35)]
    for tk, s, h, v in ((1, 1.5, 81, 70), (2, 3, 86, 55), (4, 1, 77, 60), (4, 2.5, 81, 50), (6, 2, 79, 60), (8, 1.5, 83, 66), (9, 0, 82, 70), (9, 1.5, 87, 60), (9, 3, 79, 55), (10, .5, 81, 70), (10, 2, 84, 62), (10, 3, 89, 55), (12, 2.5, 86, 60), (14, 2, 85, 60)): g.note(b(tk, s), 1, h, v)
    st = sp(t, 'streicher', -6, laut=[(30, -8), (36, 0), (42, 0), (46, -4)]); satz(st, b(9), [(4, 'Es'), (4, 'F')], 67, 3, 70)
    h = sp(t, 'horn', -4, hall=.9); h.folge(b(9), [(1.5, 63), (1.5, 67), (1, 70), (1.5, 72), (.5, 70), (2, 69)], 76).folge(b(13, 2), [(1, 64), (1, 69), (2, 69), (2, 64)], 62)
    kl = sp(t, 'klarinette', -6); kl.folge(b(4), [(1, None), (.5, 69), (.5, 72), (2, 74)], 62).folge(b(8), [(2, None), (.5, 74), (.5, 71), (1, 67)], 62)
    v = sp(t, 'klavier', -6, hall=.7); [v.note(b(tk), 3, h, 66) for tk, h in ((1, 38), (3, 38), (5, 46), (7, 38), (9, 39), (10, 41), (11, 43), (13, 45))]
    d = Trommeln(t, -8); d.takt(2, 4, g='........x.o.....', vel=62); d.takt(6, 8, m='............o.o.', vel=66); d.takt(9, g='X...............', vel=76); d.takt(12, g='X.....o.........', vel=70); d.takt(13, g='x.....x.....x...', vel=70); d.takt(14, g='x.....x.....x...', m='........o.o.x.xx', vel=82)
    sp(t, 'wind', -13).note(0, 14, 69, 90).note(24, 28, 76, 90)
    return t

# ---------------------------------------------------------------- Spannung
def spannung1():
    """Bewegung am Hang: das Motiv als Sechzehntelostinato, darüber schwellende Hörner mit kleiner Sekunde"""
    t = Teil('', RUHIG, 12, raum='halle', lufs=-18.5)
    s = sp(t, 'strich', 0, laut=[(0, -3), (12, 0), (16, -2), (32, 0), (47, 3)])
    for i, (n, l, o) in enumerate(((0, DOR, 50), (0, DOR, 50), (0, DOR, 50), (0, MOLL, 50), (-2, MOLL, 46), (-2, MOLL, 46), (-4, MOLL, 43), (-3, MOLL, 43), (1, PHRYG, 51), (1, PHRYG, 51))):
        x = ost(n, l, o)
        if i == 2: x[9:] = [50, 50, 62, 50, 50, 60, 57]
        if i == 7: x[8:] = [None] * 3 + [62, None, None, 57, 55]
        lauf(s, b(i + 1), x)
    figur(s, b(11), 'Asus', '0010 0200 3003 0020', 45); figur(s, b(12), 'A', '0010 0200 3013 2313', 45, vel=102)
    s2 = sp(t, 'strich2', -4); [figur(s2, b(k), a, m, 62) for k, a, m in ((5, 'B', '--1--2-- --1--3--'), (6, 'B', '--1--2-- 3-2-1-0-'), (7, 'Gm', '--1--2-- --1--3--'), (9, 'Es', '0-10-21- 0-10-32-'), (10, 'Es', '0-10-21- 3-23-21-'), (11, 'Asus', '010201020103 0204'), (12, 'A', '010201030203 0405'))]
    ba = sp(t, 'bass', 0); f = [(4, x) for x in ('D5', 'D5', 'D5', 'D5', 'B', 'B', 'Gm', 'Gm', 'Es', 'Es', 'A', 'A')]
    for i, (_, a) in enumerate(f): g = grund(a, 33); ba.folge(b(i + 1), [(2.5, g, 84), (.5, g, 66), (1, g + (7 if i % 2 else 0) if i != 11 else 37, 78)])
    h = sp(t, 'horn', -2, laut=[(0, -10), (4, -8), (7, 1), (8, -9), (15, 2), (16, -4), (20, -1), (32, -5), (39, 2), (40, -2), (47, 3)])
    h.note(b(2), 4, 57, 84).note(b(2, 2), 2, 58, 84).note(b(4), 4, 62, 88).note(b(4, 2), 2, 63, 88).folge(b(5), [(1.5, 62), (1.5, 65), (1, 70), (4, 69), (1.5, 67), (1.5, 70), (1, 74), (3, 72)], 80).folge(b(9), [(4, 67), (3, 70), (1, 69), (4, 69), (3, 73), (1, 76)], 88)
    p = sp(t, 'posaune', -4); [p.akkord(b(k, x), .35, lage(a, 43, 3), 92) for k, a, xs in ((5, 'B', (0, 1.5)), (7, 'Gm', (0, 1.5)), (9, 'Es', (0, 1.5, 3)), (10, 'Es', (0, 2.75, 3.5)), (11, 'Asus', (0, 1.5, 3)), (12, 'A', (0, .75, 1.5, 2, 2.75, 3.5))) for x in xs]
    tr = sp(t, 'tremolo', -5, laut=[(16, -10), (28, -1), (32, -6), (47, 3)]); tr.note(16, 8, 77, 80).note(24, 8, 79, 80).note(32, 8, 82, 84).note(40, 8, 81, 90).note(44, 4, 85, 88)
    d = Trommeln(t, -4, h=-4)
    d.takt(1, 3, g='X.......', h='......x.....x...', vel=92); d.takt(2, 4, g='X.....x.........', h='......x.....x.o.', k='..........o..o..', vel=92); d.takt(5, 6, 7, g='X.....x.....x...', h='..o...o...o...o.', m='...x.......x....', vel=94); d.takt(8, g='X.....x.', m='...........x..xx', vel=94)
    d.takt(9, 10, g='X..x..X...x.x...', h='o.o.o.o.o.o.o.o.', m='......x...x...x.', k='...........x..x.', vel=98); d.takt(11, g='X..X..X.X..X..X.', h='oooooooooooooooo', vel=98); d.takt(12, g='X..X..X.X..X..XX', m='....x.x...x.xxXX', k='........xxxxXXXX', vel=104)
    return t
def spannung2():
    """Beobachtet: fallender Bass d cis c h b a unter liegendem a, Uhrwerk aus Trommelrand und Zupftönen, wenig Boden"""
    t = Teil('', RUHIG, 12, raum='schlucht', lufs=-18.5)
    f = [(8, x) for x in ('Dm', 'A', 'F', 'G', 'B', 'A')]; tiefe = (38, 37, 36, 35, 34, 33)
    satz(sp(t, 'tremolo', -3, laut=[(0, -4), (14, -1), (16, -4), (30, 0), (32, -3), (46, 4), (48, 2)]), 0, f, 57, 3, 80)
    ba, r = sp(t, 'bass', 0), sp(t, 'reese', -9, laut=[(0, -4), (24, -1), (47, 2)])
    for i, g in enumerate(tiefe):
        r.note(i * 8, 7.9, g, 80)
        if i < 3: ba.folge(i * 8, [(3, g, 88), (.5, g, 60), (3, g, 80), (1.5, g + (12 if i else 7), 70)])
        else: [ba.note(i * 8 + k * .5, .4, g if k % 8 != 7 else g + 12, 92 if k % 8 in (0, 3, 6) else 66) for k in range(16)]
    z = sp(t, 'zupfer', 0); z.fx = [lambda x: echo(x, t.sek(.75), .5, .4)]; z.folge(b(1), [(.75, 74), (.75, 79), (.5, 81), (.75, 84), (.25, 83), (1, 81)], 96, .6).folge(b(3, 2), [(.75, 73), (.75, 76), (.5, 81)], 90, .6).folge(b(5), [(.75, 72), (.75, 77), (.5, 79), (.75, 84), (.25, 83), (1, 81)], 92, .6).folge(b(7, 1), [(.75, 71), (.75, 74), (1, 79)], 90, .6).folge(b(9), [(.75, 70), (.75, 74), (.5, 77), (.75, 82), (.25, 81), (1, 77)], 98, .6)
    kl = sp(t, 'klarinette', -3, laut=[(0, 0), (6, 1)]); kl.folge(b(2), [(1.5, 62), (.5, 61), (2, 62)], 76).folge(b(4), [(1.5, 64), (.5, 63), (2, 64)], 78).folge(b(6), [(1.5, 65), (.5, 64), (1, 65), (1, 69)], 80)
    fg = sp(t, 'fagott', -1); fg.folge(b(2, 2), [(.5, 50), (.5, 53), (1, 57)], 82).folge(b(6, 2), [(.5, 48), (.5, 53), (1, 57)], 84).folge(b(8), [(.5, 47), (.5, 50), (.5, 55), (1.5, 59), (1, 55)], 88)
    p = sp(t, 'posaune', -4, laut=[(0, -2), (32, -2), (47, 3)]); [p.akkord(b(k, 2), 1.8, lage(a, 45, 3), 74) for k, a in ((4, 'A'), (6, 'F'), (8, 'G'))]; p.folge(b(9), dehne([(1.5, 58), (1.5, 62), (1, 65), (1.5, 64), (.5, 62), (2, 61)], 2), 88, .98)
    h = sp(t, 'horn', -3); h.folge(b(9, 2), [(1, 70), (1, 74), (4, 77), (3, 76), (1, 74), (3, 73), (1, 76)], 88)
    s = sp(t, 'strich', -3, laut=[(32, -5), (47, 2)]); [figur(s, b(9 + i), a, '01-0 1-01 01-0 1-23', 53, vel=88) for i, a in enumerate('BB')]; figur(s, b(11), 'A', '01-0 1-01 01-0 1-23', 52); figur(s, b(12), 'A', '0101 1212 2323 3434', 52, vel=100)
    d = Trommeln(t, -5, h=0)
    for k in range(1, 9): d.takt(k, h=('x...o...x...o...', 'x...o...x...o.o.', 'x...o...x..oo...', 'x...o...x.o.o.oo')[(k - 1) % 4], g=('X.o.............', 'X.o.......x.....')[k % 2] if k < 7 else 'X.o...x.x.o.....', vel=88)
    d.takt(9, 10, g='X.o...x.X.o...x.', h='x.o.x.o.x.o.x.o.', m='...x.......x....', vel=94); d.takt(11, g='X.o.X.o.X.o.X.o.', h='xoxoxoxoxoxoxoxo', vel=96); d.takt(12, g='X.o.X.o.X.X.X.X.', h='xxxxxxxxxxxxxxxx', vel=100); d.wirbel('k', b(12), 4, 20, 100)
    return t
def spannung3():
    """Alarmbereitschaft: gehender Bass, Marschtrommel, Signale zwischen Horn und Trompete, plötzliche Stille in Takt 8"""
    t = Teil('', RUHIG, 12, raum='halle', lufs=-18.5)
    f = ['Dm', 'Dm', 'F', 'Gm', 'Dm', 'B', 'Es', 'Es', 'Gm', 'B', 'Asus', 'A']
    eb, tu, fg = sp(t, 'ebass', 0), sp(t, 'tuba', -4), sp(t, 'fagott', -3)
    gang = [[38, 38, 41, 38, 43, 38, 45, 43], [38, 38, 41, 38, 36, 36, 37, 37], [41, 41, 45, 41, 48, 41, 45, 43], [43, 43, 46, 43, 50, 43, 46, 41], [38, 38, 41, 38, 43, 38, 45, 48], [46, 46, 41, 46, 38, 46, 41, 34], [39, 39, 43, 39, 46, 39, 43, 39], [39, None, None, 39, None, None, None, None],
            [43, 43, 46, 43, 50, 43, 41, 43], [34, 34, 41, 34, 46, 34, 38, 41], [33, 33, 40, 33, 38, 33, 40, 38], [33, 33, 37, 33, 40, 33, 43, 37]]
    for i, g in enumerate(gang):
        lauf(eb, b(i + 1), g, .5, 'X..X..X.', 104)
        if i > 1: lauf(tu, b(i + 1), [g[0], None, None, g[3], None, None, g[6], None], .5, 'X..X..X.', 90)
        if i in (0, 1, 3, 4, 8, 9): lauf(fg, b(i + 1), [x and x + 12 for x in g], .5, 'X..X..X.', 84)
    h, tr = sp(t, 'horn', 0), sp(t, 'trompete', -5, hall=.6)
    h.folge(b(2, 0), [(.75, 62), (.75, 67), (2, 69)], 92, .9).folge(b(5), [(.75, 62), (.75, 67), (.5, 69), (.75, 72), (.25, 71), (1, 69)], 94, .9).folge(b(9), [(1.5, 67), (1.5, 70), (1, 74), (3, 77), (1, 74), (2, 76), (2, 74), (3, 73), (1, 69)], 94)
    tr.folge(b(3), [(.75, 65), (.75, 72), (2, 74)], 82, .9).folge(b(4, 1.5), [(.75, 67), (.75, 74), (1, 75)], 82, .9).folge(b(6), [(.75, 65), (.75, 70), (.5, 74), (1.5, 77)], 88, .9).folge(b(7), [(.75, 70), (.75, 75), (.5, 77), (.75, 79), (.25, 77), (1, 75)], 94, .9).folge(b(11), [(.5, 69), (.25, 69), (.25, 69), (.5, 69), (.5, 74), (2, 76)], 88, .7).folge(b(12), [(.5, 69), (.25, 69), (.25, 69), (.5, 73), (.5, 73), (.75, 76), (.75, 76), (.5, 79)], 96, .7)
    st = sp(t, 'streicher', -4, laut=[(8, -6), (24, -1), (28, 3), (29.5, 1), (32, -5), (46, 3)]); satz(st, b(3), [(4, x) for x in f[2:7]] + [(1.5, 'Es')], 57, 3, 78); satz(st, b(9), [(4, x) for x in f[8:]], 58, 4, 82)
    p = sp(t, 'posaune', -4); [p.akkord(b(k, x), .3, lage(f[k - 1], 45, 3), 96) for k in (3, 4, 6, 7, 9, 10, 11, 12) for x in ((1.5, 3) if k % 2 else (.5, 2.5, 3))]; p.akkord(b(8), .4, lage('Es', 43, 3), 104).akkord(b(8, 1.5), .4, lage('Es', 43, 3), 108)
    z = sp(t, 'zupfer', -2); z.folge(b(8, 2), [(.5, 75), (.5, 70), (.5, 67), (.5, 63)], 92, .6)
    d = Trommeln(t, -5, s=-1)
    m = ('X.xox.x.X.xoxxoo', 'X..xx.x.X.x.x.oo', 'X.xox.x.X..xx.xx', 'X.xxx.x.xoxoxxxx')
    for k in (1, 2, 3, 4, 5, 6, 7, 9, 10, 11): d.takt(k, s=m[k % 4], g='X.......x.......' if k < 5 else 'X.....x.X.....x.', vel=78 if k < 9 else 88)
    d.takt(8, g='X.....X.', e='X...............', vel=104); d.takt(8, k='.............ooo', vel=90); d.takt(11, m='...x..x....x..x.', vel=92); d.takt(12, s='X.X.X.X.XxXxXXXX', g='X..X..X.X..X..X.', m='..x..x..x.x.xxxx', vel=100)
    return t

# ---------------------------------------------------------------- Kampf
RIFF, HALB = 'X..X..X.X..X..X.', .5
def riff(t, spuren, takt, n=0, leiter=DOR, orgel=38, okt=-12, vel=110):
    """zwei Takte Motivriff in Achteln auf mehreren Spuren (Spur, Oktavversatz)"""
    for s, o in spuren: lauf(s, b(takt), [h + o for h in ost(n, leiter, orgel - okt, 0)], HALB, vel=vel)
def kampf1():
    """Riff: das Motiv in tiefen Streichern, Bass und Posaunen, Blech wirft Akkorde dagegen, Bruch auf die Trommeln"""
    t = Teil('', KAMPF, 16, raum='halle', lufs=-15.5, druck=1.2)
    s, eb, s2 = sp(t, 'strich', 2), sp(t, 'ebass', 1), sp(t, 'strich2', -3)
    for k, n, l, o in ((1, 0, DOR, 38), (3, 0, DOR, 38), (5, -2, MOLL, 34), (7, -1, DOR, 36), (9, 3, MOLL, 43), (11, 2, DOR, 41)): riff(t, [(s, 0)], k, n, l, o); riff(t, [(eb, -12)], k, n, l, o)
    riff(t, [(s, 12)], 13, 0, DOR, 38, vel=96); figur(s, b(15), 'Asus', '00200301', 45, .5, 108, 'X..X..X.'); figur(s, b(16), 'A', '0011 2233 3322 3344', 45, .25, 112); lauf(eb, b(15), [33, 33, 40, 33, 38, 33, 40, 33, 33, 33, 37, 33, 40, 40, 37, 37], .5, vel=112)
    p = sp(t, 'posaune', -2)
    for k, n, l in ((3, 0, DOR), (5, -2, MOLL), (7, -1, DOR), (11, 2, DOR)): x = ost(n, l); [p.note(b(k, i * .5), .6, x[i], 104) for i in (0, 3, 6, 8, 11, 14)]
    p.folge(b(15), [(1.5, 57), (1.5, 62), (1, 64), (1.5, 61), (1.5, 64), (1, 67)], 108, .8)
    bl = sp(t, 'blech', -1)
    def stoss(k, akk, wo, ab=62): [bl.akkord(b(k, x), d, lage(akk, ab, 4), 108) for x, d in wo]
    stoss(4, 'Dm', ((2.5, .3), (3, .3))); stoss(5, 'B', ((0, .4), (1.5, .4))); stoss(6, 'B', ((1, .3), (2.5, 1.2))); stoss(7, 'C', ((0, .4), (1.5, .4))); stoss(8, 'C', ((1, .3), (1.5, .3), (3, .8))); stoss(9, 'Gm', ((0, 1.2), (3, .8))); stoss(10, 'Gm', ((1.5, .3), (2, .3), (3, .4))); stoss(11, 'F', ((0, 1.2), (3, .8))); stoss(12, 'F', ((1.5, .3), (2, .3), (3, .4)))
    stoss(13, 'Dm', ((0, .4),)); stoss(15, 'Asus', ((0, 1.2), (3, .4))); stoss(16, 'A', ((0, .4), (1.5, .4), (3, .8)))
    tr = sp(t, 'trompete', -2); tr.folge(b(9), [(1.5, 74), (1.5, 79), (1, 77), (1.5, 74), (.5, 72), (2, 70), (1.5, 72), (1.5, 77), (1, 81), (3, 79), (1, 77)], 100, .92)
    for k in (5, 6, 7, 8): figur(s2, b(k), 'B' if k < 7 else 'C', '0120 1201 2012 0123', 62, .25, 92)
    for k, a in ((9, 'Gm'), (10, 'Gm'), (11, 'F'), (12, 'F'), (15, 'Asus'), (16, 'A')): figur(s2, b(k), a, '0-12 0-12 0-23 1-23', 65, .25, 92)
    d = Trommeln(t, 0)
    G, H = dict(t='X.....X.....X...', s='....X.......X...'), dict(t='X.....X.....X...', s='....X..o.o..X.oo')
    d.takt(1, 5, 9, b='X...'); d.takt(1, 2, 3, g='X.....X.....X...', m='..x.....x.x...x.', t='X.....X.....X...', vel=106); d.takt(2, 3, s='....X.......X...', vel=96); d.takt(4, g='X.....X.....X...', s='....X.......X.xx', t='X.....X.....X...', vel=106)
    for k in (5, 6, 7, 9, 10, 11): d.takt(k, **(G if k % 2 else H), vel=104); d.takt(k, g='X.....x.....x...', h='..x...x...x...x.', k='..........x..x..' if k % 2 else '...x..x...x..xx.', vel=98)
    d.takt(8, 12, **G, vel=104); d.takt(8, 12, g='X.....X.'); d.fill(8); d.fill(12); d.takt(13, e='X...', vel=112); d.takt(13, g='X.....X.....X...', m='...x.x...xx...x.', k='..x....x....x..x', vel=98); d.takt(14, g='X.....X.....X...', m='..xx.x..xx..xx.x', k='x......xx..x..xx', s='............xxxx', vel=102)
    d.takt(15, t='X.....X.....X...', g='X.....X.....X...', s='....X.......X...', b='X...', vel=106); d.takt(16, t='X.....X...X.X.X.', g='X.....X.....X.X.', s='x.x.X.x.xxxxXXXX', vel=108); d.takt(16, k='........XxXxXXXX')
    return t
def kampf2():
    """Thema: Hörner tragen die ganze Melodie über Streicherläufe und Marschtrommel, Posaunen übernehmen, Trompeten krönen"""
    t = Teil('', KAMPF, 20, raum='halle', lufs=-15.5, druck=1.1)
    f = ['Dm', 'F', 'G', 'B', 'Dm', 'Am', 'B', 'A', 'Gm', 'C', 'F', 'B', 'Gm', 'Es', 'Asus', 'A', 'Dm', 'F', 'B', 'A']
    h = sp(t, 'horn', 4, laut=[(0, 0), (24, 2), (32, 0), (64, 2)]); h.folge(0, MOTIV + ANTWORT + MOTIV[:3] + AUFSTIEG, 108).folge(b(17), MOTIV + [(1.5, 74), (1.5, 77), (1, 74), (3, 76), (1, 73)], 112)
    p = sp(t, 'posaune', 0); p.folge(b(9), [(2, 55), (1, 58), (1, 62), (3, 64), (1, 62), (1.5, 60), (1.5, 57), (1, 53), (2.5, 62), (.5, 60), (1, 58), (1.5, 58), (1.5, 62), (1, 67), (3, 70), (1, 67), (1.5, 69), (1.5, 67), (1, 64), (3, 61), (1, 64)], 106)
    p.akkord(b(1), .8, (50, 57), 100).akkord(b(5), .8, (50, 57), 100); [p.akkord(b(k, x), .5, lage(f[k - 1], 50, 3), 100) for k in (7, 8, 17, 18, 19, 20) for x in (0, 1.5, 3)]
    tr = sp(t, 'trompete', -1); tr.folge(b(10, 1), [(.5, 67), (.5, 72), (2, 76)], 92, .9).folge(b(12, 2), [(.5, 70), (.5, 74), (1, 77)], 96, .9).folge(b(14), [(1, None), (.5, 75), (.5, 79), (2, 82)], 98, .9).folge(b(16), [(1.5, 73), (1.5, 76), (1, 81)], 104, .9).folge(b(17), hoeher(MOTIV, 12)[:3] + [(1.5, 84), (.5, 83), (2, 81), (1.5, 82), (1.5, 81), (1, 77), (3, 81), (1, 79)], 106)
    s, s2 = sp(t, 'strich', 0), sp(t, 'strich2', -2)
    for i, a in enumerate(f):
        figur(s, b(i + 1), a, ('0012 0012 0012 0321', '0021 0021 0021 0123', '00-2 00-2 00-3 1-21')[(i // 2) % 3] if i < 16 else '0123 2101 2343 2123', 50 if i < 16 else 57, .25, 98, 'X.oX.oX.X.oX.oX.' if i % 4 < 3 else 'X.X.X.X.X.X.X.X.')
        if i in (2, 3, 6, 7, 10, 11, 14, 15) or i > 15: figur(s2, b(i + 1), a, '0-1-0-2-', 69, .5, 96) if i % 2 == 0 else figur(s2, b(i + 1), a, '0121 0121 2321 3432', 69, .25, 92)
    eb, tu = sp(t, 'ebass', 1), sp(t, 'tuba', -2)
    for i, a in enumerate(f):
        g, n = grund(a, 33), grund(f[(i + 1) % 20], 33); w = n - 1 if n > g else n + 1 if n < g else g + 7
        lauf(eb, b(i + 1), [g, g, g + 12, g, g + 7, g, g + 12 if i % 4 < 3 else g + 7, w], .5, 'X..X..X.', 108); tu.folge(b(i + 1), [(1.5, g), (1.5, g), (1, g + 7 if g < 38 else g)], 98, .8)
    c = sp(t, 'streicher', -3, laut=[(28, -8), (36, 0), (60, 2), (80, 3)]); satz(c, b(9), [(4, x) for x in f[8:]], 62, 3, 88)
    d = Trommeln(t, -1, s=1)
    M = ('X.x.X.xxX.x.Xoxo', 'X.x.X.xoX.xxX.x.', 'X.xxX.x.X.x.Xxxx', 'X.x.X.x.XxxxXXXX')
    for k in range(1, 21): d.takt(k, s=M[(k - 1) % 4], vel=80 if k < 9 else 90); d.takt(k, t='X...x...X...x...' if k < 17 else 'X...X...X...X...', g='X.....X.....X...', vel=100)
    for k in (3, 7, 10, 11, 14, 15, 18, 19): d.takt(k, m='..x..x....x..x..', k='........x..x..x.', vel=96)
    d.takt(1, 5, 9, 13, 17, 19, b='X...', vel=100); [d.fill(k) for k in (8, 16, 20)]
    return t
def kampf3():
    """Bruch: halbes Tempo, Posaunen und Tuba schleppen das gedehnte Motiv, dann fast leer mit einsamem Horn, dann Anlauf"""
    t = Teil('', KAMPF, 18, raum='schlucht', lufs=-15.5, druck=1.1)
    gross = [(3, 50), (3, 55), (2, 57), (3, 60), (1, 59), (4, 57)]
    p, tu, br, eb = sp(t, 'posaune', 2), sp(t, 'tuba', -1), sp(t, 'braam', -4), sp(t, 'ebass', 0)
    p.folge(0, gross, 110, .96).folge(b(5), [(3, 58), (3, 62), (2, 65), (3, 64), (1, 60), (4, 62)], 112, .96); tu.folge(0, hoeher(gross, -12), 104, .96).folge(b(5), [(3, 34), (3, 34), (2, 41), (3, 36), (1, 40), (4, 43)], 104, .96)
    [br.note(b(k), 3.5, h, 104) for k, h in ((1, 38), (3, 33), (5, 34), (7, 36), (8, 31), (11, 39), (15, 38))]
    for k, g in ((1, 38), (2, 38), (3, 33), (4, 33), (5, 34), (6, 34), (7, 36), (8, 43)): eb.folge(b(k), [(1, g, 112), (.5, g, 84), (1, None), (.5, g + 12, 96), (.5, g, 90), (.5, g + (7 if k % 2 else 10), 96)], kuerze=.8)
    bl = sp(t, 'blech', -2); [bl.akkord(b(k, 2), 1.2, lage(a, 62, 4), 102) for k, a in ((2, 'Dm'), (4, 'Am'), (6, 'B'), (7, 'C'), (8, 'Gm'))]
    tm = sp(t, 'tremolo', -2, laut=[(0, -6), (14, 1), (16, -5), (30, 3), (32, -6), (40, -4), (56, -4), (72, 4)]); satz(tm, 0, [(8, 'D5'), (8, 'Am'), (8, 'B'), (4, 'C'), (4, 'Gm'), (8, 'Dm'), (8, 'Es'), (8, 'Gm'), (4, 'Dm'), (4, 'B'), (4, 'Asus'), (4, 'A')], 69, 3, 90)
    h = sp(t, 'horn', 3, hall=.7); h.folge(b(9, 1), [(1, 69), (.5, 74), (4.5, 72), (1, 69), (1.5, 70), (1.5, 67), (1, 63), (4, 67)], 98).folge(b(13), [(1.5, 67), (1.5, 70), (1, 74), (1.5, 77), (.5, 75), (2, 74), (4, 74), (3, 77), (1, 74), (2, 76), (2, 74), (4, 73)], 108)
    z = sp(t, 'zupfer', 0); [figur(z, b(k), a, m, 50, .5, 96, 'X..X..X.') for k, a, m in ((9, 'Dm', '0--2--1-'), (10, 'Dm', '0--2-31-'), (11, 'Es', '0--2--1-'), (12, 'Es', '0-2-3-1-'))]
    s = sp(t, 'strich', 1, laut=[(48, -8), (71, 2)])
    for k, a in ((13, 'Gm'), (14, 'Gm'), (15, 'Dm'), (16, 'B'), (17, 'Asus'), (18, 'A')): figur(s, b(k), a, '0-00 1-00 2-00 1-21' if k < 15 else '0010 0200 1002 0123', 50, .25, 98)
    for k, g in ((13, 43), (14, 41), (15, 38), (16, 34), (17, 33), (18, 33)): lauf(eb, b(k), [g] * 6 + [g + 12, g + (4 if k == 18 else 0)], .5, 'X..X..X.', 88 + 4 * (k - 13))
    d = Trommeln(t, 1)
    for k in range(1, 9): d.takt(k, t='X.........X.....' if k % 2 else 'X..X......X...x.', g='X.........X.....', s='........X.......', vel=112); d.takt(k, h='....x.......x.x.', m='............x..x' if k % 2 == 0 else '......o.........', vel=88)
    d.takt(1, 5, e='X...', b='X...', vel=114); d.takt(9, e='X...', vel=100); d.fill(8); d.takt(9, 10, 11, 12, h='x...o.x...o.x...', vel=90); d.takt(10, 12, k='..........o.x.xx', vel=86); d.takt(11, g='X...............', vel=100)
    d.takt(13, 14, t='X.......X.......', h='x.x.x.x.x.x.x.x.', vel=100); d.takt(15, 16, t='X...X...X...X...', g='X.....X.....X...', m='..x..x....x..x..', vel=102); d.takt(17, 18, t='X...X...X...X...', g='X..X..X.X..X..X.', vel=106); d.takt(15, b='X...', vel=106); d.wirbel('s', b(17), 7.8, 26, 118)
    return t
def kampf4():
    """Steigerung: allein das Trommelensemble im Zwiegespräch, dann Schicht um Schicht, Rückung nach f und g, Fanfaren"""
    t = Teil('', KAMPF, 20, raum='halle', lufs=-15.5, druck=1.1)
    f = ['Dm'] * 4 + ['Dm', 'Dm', 'B', 'C'] + ['Fm', 'Fm', 'As', 'Es'] + ['Gm', 'Gm', 'B', 'C'] + ['Dm', 'B', 'Asus', 'A']
    eb, s, s2 = sp(t, 'ebass', 1), sp(t, 'strich', 1, laut=[(16, -3), (32, 0), (79, 2)]), sp(t, 'strich2', -2)
    eb.folge(0, [(1.5, 38), (1.5, 38), (5, 38), (1.5, 38), (1.5, 41), (3.5, 38), (1.5, 36), (.5, 37)], 112, .7)
    for i, a in enumerate(f[4:], 4):
        g = grund(a, 33); eb.folge(b(i + 1), [(.75, g, 112), (.75, g, 96), (.5, g + 12, 104), (.75, g, 108), (.75, g + 7, 96), (.5, g + 12 if i % 2 else g, 104)], kuerze=.85)
        figur(s, b(i + 1), a, ('0-01-02- 0-01-03-', '0-01-02- 3-02-01-')[i % 2] if i < 8 else ('0101 2012 0101 2321', '0102 1021 0102 3212')[i % 2], 50, .25, 100, 'X..X..X.')
        if i > 11: figur(s2, b(i + 1), a, ('0-1-2-1-', '3-2-1-0-', '0-1-2-3-', '4-3-2-1-')[i % 4], 72, .5, 100)
    z = sp(t, 'zupfer', 1); z.folge(b(3), [(.75, 62), (.75, 67), (.5, 69), (.75, 72), (.75, 71), (.5, 69)], 100, .6).folge(b(4), [(.75, 74), (.75, 79), (.5, 81)], 104, .6)
    p = sp(t, 'posaune', 0); p.folge(b(5), [(1.5, 50), (1.5, 55), (1, 57), (4, 53), (1.5, 58), (1.5, 62), (1, 65), (3, 64), (1, 60)], 100, .9); [p.akkord(b(k, x), .4, lage(f[k - 1], 48, 3), 106) for k in range(9, 21) for x in ((0, 1.5, 3) if k % 2 else (0, 1.5, 2, 3.5))]
    h = sp(t, 'horn', 3); h.folge(b(9), hoeher(MOTIV[:3], 3) + [(3, 72), (1, 70), (1.5, 68), (1.5, 72), (1, 75), (3, 79), (1, 75)], 106).folge(b(13), hoeher(MOTIV[:3], 5) + [(1.5, 77), (.5, 75), (2, 74), (1.5, 70), (1.5, 74), (1, 77), (3, 79), (1, 76)], 110).folge(b(17), [(4, 74), (4, 77), (2, 76), (2, 74), (4, 73)], 112)
    tr = sp(t, 'trompete', 0); [tr.folge(b(k), [(.5, a), (.25, a), (.25, a), (.5, a), (1, c), (.75, e)], 100, .8) for k, a, c, e in ((14, 74, 79, 82), (16, 76, 79, 84))]; tr.folge(b(17), [(.75, 74), (.75, 79), (.5, 81), (.75, 84), (.25, 83), (1, 81), (.75, 77), (.75, 82), (.5, 86), (2, 84), (.5, 81), (.25, 81), (.25, 81), (.5, 81), (2, 86), (.5, 81)], 108, .88).folge(b(20), [(.75, 81), (.75, 81), (.5, 85), (2, 88)], 112, .9)
    satz(sp(t, 'streicher', -3, laut=[(30, -8), (36, 0), (80, 3)]), b(9), [(4, x) for x in f[8:]], 65, 3, 88)
    d = Trommeln(t, 1)
    d.takt(1, e='X...', vel=112); d.takt(1, g='X.....X.....X...', vel=112); d.takt(1, m='........x.x...xx', vel=92); d.takt(2, k='X.xx..X.xx..X.X.', g='X...............', h='....x...x.x...x.', vel=104); d.takt(3, g='X..X..X...X.X...', m='.xx.xx.x.x.x..xx', vel=104); d.takt(4, g='X.....X.........', k='..xx....X.xxX...', m='....xx....x..xXX', s='............xxxx', vel=108)
    for k in range(5, 21): d.takt(k, t='X.....X...X.....' if k < 13 else 'X...X...X...X...', g='X.....X.....X...', s=('....X.......X...', '....X..o....X.xo')[k % 2], vel=104); d.takt(k, m=('..x..x..x..x..x.', '..xx..x...xx..x.')[k % 2], k=('...x..x....x..x.', 'x..x......x..xx.')[k // 2 % 2] if k > 8 else '......x.......x.', h='x.xxx.xxx.xxx.xx' if k > 12 else '', vel=92)
    d.takt(5, 9, 13, 17, 19, b='X...', vel=104); [d.fill(k) for k in (8, 12, 16)]; d.wirbel('s', b(20), 3.9, 40, 118); d.fill(20)
    an = sp(t, 'anlauf', -4); an.note(b(12), 4, 57, 100).note(b(19), 8, 57, 110)
    return t

# ---------------------------------------------------------------- Krise
ENG = [50, 51, 53, 56, 55, 53]   # das Motiv zusammengedrückt: d es f as g f
def krise1():
    """Einbruch: verengtes Motiv in hastigen Sechzehnteln, Signalblech in kleinen Sekunden, Löcher statt Pausen"""
    t = Teil('', KAMPF, 16, raum='werk', lufs=-15, druck=1.2)
    def eng(n=0, voll=True):
        r = [50 + n if voll else None] * 16
        for i, h in zip((0, 3, 6, 8, 11, 14), ENG): r[i] = h + n
        return r
    s, s2, eb = sp(t, 'strich', 2), sp(t, 'strich2', -1), sp(t, 'ebass', 1)
    for k, n in ((1, 0), (2, 0), (3, 1), (4, 0), (5, 3), (6, 3), (7, 5), (9, 0), (10, 1), (11, 3), (12, 4), (13, 6), (14, 6)): lauf(s, b(k), eng(n), .25, vel=104)
    lauf(s, b(8), eng(6)[:6], .25, vel=112); [figur(s, b(k), 'A7', m, 49, .25, 108) for k, m in ((15, '0101 2121 2323 4343'), (16, '0123 1234 2345 3456'))]
    for k, n in ((5, 15), (6, 15), (7, 17), (11, 15), (12, 16), (13, 18), (14, 18)): lauf(s2, b(k), eng(n, k > 10), .25, vel=96)
    tief_ = (38, 38, 39, 38, 41, 41, 43, 44, 38, 39, 41, 42, 44, 44, 45, 33)
    for k, g in enumerate(tief_, 1): lauf(eb, b(k), [g, g, g, g + 1, g, g, g + 6 if k % 2 else g + 7, g] if k != 8 else [g, None, None, g], .5, 'X..X..X.', 110)
    bl = sp(t, 'blech', 0)
    for k, a, xs in ((2, (62, 65, 69), (2.5, 3.25)), (3, (63, 67, 70), (0, 1.5)), (4, (62, 65, 69), (1, 2.5, 3.25)), (6, (65, 68, 72), (0, 1.5, 3)), (7, (67, 70, 73), (0, 1.5, 3)), (8, (68, 71, 74), (0, 1.5)), (12, (66, 69, 72), (0, .75, 1.5, 3)), (14, (68, 71, 74), (0, .75, 1.5, 2.25, 3)), (15, (69, 73, 76), (0, 1.5, 3)), (16, (69, 73, 79), (0, 1.5, 2.5, 3.25))): [bl.akkord(b(k, x), .35, a, 112) for x in xs]
    tr = sp(t, 'trompete', -2); alarm = lambda k, h: tr.folge(b(k), [(.5, h + 1), (.5, h), (.5, h + 1), (.5, h), (1.5, h + 1), (.5, h)], 100, .85)
    alarm(5, 72); alarm(7, 74); alarm(13, 74); alarm(14, 77)
    h = sp(t, 'horn', 3, laut=[(32, -1), (46, 2)]); h.folge(b(9), [(1.5, 62), (1.5, 63), (1, 65), (1.5, 68), (.5, 67), (2, 65), (1.5, 65), (1.5, 68), (1, 72), (4, 73), (4, 74), (4, 71), (3, 73), (1, 76), (4, 73)], 110)
    p = sp(t, 'posaune', 0); [p.note(b(k, x), d, g + 12, 108) for k, g in ((1, 38), (3, 39), (9, 38), (10, 39), (11, 41), (12, 42), (13, 44), (15, 45)) for x, d in ((0, .4), (1.5, .4), (3, .8))]
    br = sp(t, 'braam', -5); [br.note(b(k), 2.5, g, 108) for k, g in ((1, 38), (5, 41), (8, 32), (13, 32), (15, 33))]
    d = Trommeln(t, 1)
    for k in (1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14): d.takt(k, t='X.x...X.x...X.x.' if k % 2 else 'X.x...X...X.X.X.', s='....X..x....X..x' if k % 3 else '....X..x.x..X.xx', g='X.....X.....X...', h='x.xx.xx.x.xx.xx.', vel=104)
    for k in (3, 6, 7, 11, 12, 14): d.takt(k, m='.x..x..x.x..x..x', k='..x..x....x..xx.', vel=94)
    d.takt(8, t='X.....X.', g='X.....X.', e='......X.', s='..............XX', vel=112); d.takt(1, 5, 9, 13, b='X...', vel=104); d.takt(15, 16, t='X...X...X...X...', g='X..X..X.X..X..X.', vel=108); d.wirbel('s', b(15), 7.9, 40, 118); d.fill(16)
    sp(t, 'anlauf', -5).note(b(8, 2), 2, 62, 110).note(b(16), 4, 57, 105)
    return t
def krise2():
    """Letzte Linie: Herzschlag und tickende Uhr, steigende Bässe, das Thema klagend mit b statt h, Chor und Blech drücken nach"""
    t = Teil('', KAMPF, 18, raum='schlucht', lufs=-15, druck=1.2)
    f = [(8, 'Dm'), (8, 'Es'), (4, 'Dm'), (4, 'Fm'), (8, 'Gm'), (8, 'Cis'), (8, 'Dm'), (8, 'B'), (4, 'Es'), (4, 'Es'), (4, 'Asus'), (4, 'A')]
    ba = [38, 38, 39, 39, 38, 41, 43, 43, 40, 40, 38, 38, 34, 34, 39, 39, 33, 33]
    eb, r = sp(t, 'ebass', 0), sp(t, 'reese', -7, laut=[(0, 0), (40, 0), (71, 2)])
    for k, g in enumerate(ba, 1): r.note(b(k), 3.9, g, 90); eb.folge(b(k), [(.5, g, 114), (1, g, 84), (.5, g, 100), (.5, g, 84), (.5, g + 12, 92), (.5, g, 100), (.5, g + (1 if k % 2 else 7), 92)] if k > 4 else [(.5, g, 112), (1.5, g, 84), (.5, g, 104), (1.5, g, 84)], kuerze=.85)
    satz(sp(t, 'tremolo', 0, laut=[(0, -7), (15, 0), (16, -5), (31, 1), (32, -3), (71, 4)]), 0, f, 69, 3, 96)
    satz(sp(t, 'chor', -3, laut=[(30, -10), (40, 0), (72, 3)]), b(9), f[5:], 57, 4, 96)
    klage = [(1.5, 62), (1.5, 67), (1, 69), (1.5, 72), (.5, 70), (2, 69)]
    h = sp(t, 'horn', 4); h.folge(b(2), [(1, None), (1, 62), (2, 63), (3, 62), (1, None)], 98).folge(b(5), klage + [(1.5, 67), (1.5, 70), (1, 74), (1.5, 75), (.5, 74), (2, 70)], 110).folge(b(9), [(3, 73), (1, 70), (4, 67)], 106).folge(b(11), [(1.5, 69), (1.5, 74), (1, 76), (1.5, 77), (.5, 76), (2, 74), (3, 70), (1, 74), (3, 77), (1, 74), (3, 75), (1, 74), (4, 70), (2, 69), (2, 74), (4, 73)], 114)
    p = sp(t, 'posaune', 1); p.folge(b(3), [(1.5, 51), (1.5, 53), (5, 51)], 100, .92).folge(b(9), [(1.5, 52), (1.5, 55), (1, 58), (3, 61), (1, 58)], 106, .92).folge(b(11), [(1.5, 50), (1.5, 53), (1, 57), (4, 62), (1.5, 58), (1.5, 53), (1, 58), (4, 62), (1.5, 58), (1.5, 55), (1, 51), (4, 55), (1.5, 57), (1.5, 62), (1, 57), (1.5, 57), (1.5, 61), (1, 64)], 108, .92)
    tr = sp(t, 'trompete', -2); [tr.folge(b(k, 2), [(.5, a), (.5, a), (.75, c)], 104, .8) for k, a, c in ((4, 70, 75), (8, 74, 79), (10, 73, 79), (12, 77, 81), (14, 77, 82), (16, 79, 82))]; tr.folge(b(17), [(.5, 76), (.5, 76), (.5, 76), (1.5, 81), (1, 76), (.5, 76), (.5, 76), (.5, 76), (2.5, 85)], 112, .85)
    s = sp(t, 'strich', 0, laut=[(16, -4), (71, 2)])
    for i, a in enumerate(['Dm', 'Fm', 'Gm', 'Gm', 'Cis', 'Cis', 'Dm', 'Dm', 'B', 'B', 'Es', 'Es', 'Asus', 'A']): figur(s, b(5 + i), a, ('0-10 -10- 0-10 -21-', '0101 2121 0101 2321')[i > 5], 50, .25, 102, 'X..X..X.')
    d = Trommeln(t, 1, h=1); d.takt(1, 3, 11, e='X...', vel=112); d.takt(5, 11, 13, 15, b='X...', vel=104)
    for k in range(1, 5): d.takt(k, t='X.x.....X.x.....', h='x...o...x...o...' if k % 2 else 'x...o...x.o.x.oo', vel=106)
    for k in range(5, 17): d.takt(k, t='X.x...X.X.x...X.', s='........X.......' if k < 11 else '....X.......X..x', g='X.....X.....X...' if k > 6 else 'X...............', h='x.o.x.o.x.o.x.o.', vel=106)
    for k in (8, 10, 12, 14, 16): d.takt(k, m='......x...x..xx.', k='..........x..xxx', vel=96)
    d.takt(4, m='..........o.x.xx', vel=100); d.takt(17, 18, t='X...X...X...X...', g='X..X..X.X..X..X.', vel=110); d.wirbel('s', b(17), 7.9, 30, 118); d.wirbel('k', b(18), 3.9, 40, 112)
    return t

# ---------------------------------------------------------------- Entscheidung
def triumph1():
    """Der Pass hält: das ganze Thema im vollen Blech, breite Gegenstimme, am Ende hellt sich d-Moll nach D-Dur auf"""
    t = Teil('', KAMPF, 20, raum='halle', lufs=-15, druck=1.1)
    f = ['Dm', 'F', 'G', 'B', 'Dm', 'Am', 'B', 'A', 'F', 'C', 'Gm', 'Dm', 'B', 'F', 'Gm', 'A', 'D', 'G', 'B', 'A']
    thema = MOTIV + ANTWORT + MOTIV[:3] + AUFSTIEG + [(1.5, 72), (1.5, 77), (1, 79), (1.5, 76), (.5, 74), (2, 72), (1.5, 70), (1.5, 74), (1, 79), (3, 77), (1, 76), (1.5, 77), (1.5, 74), (1, 70), (2.5, 72), (.5, 74), (1, 77), (1.5, 74), (1.5, 70), (1, 79), (3, 76), (1, 73)] + [(1.5, 74), (1.5, 79), (1, 81), (1.5, 83), (.5, 81), (2, 79), (1.5, 77), (1.5, 82), (1, 81), (3, 76), (1, 73)]
    h, tr = sp(t, 'horn', 4), sp(t, 'trompete', 0); h.folge(0, [(d, x if x < 78 else x - 12) for d, x in thema], 112, .97); tr.folge(b(5), hoeher(MOTIV[:3], 12) + [(1.5, 84), (1.5, 81), (1, 79), (2.5, 77), (.5, 79), (1, 82), (3, 81), (1, 79)], 100).folge(b(9), [x for x in thema[23:]], 108, .97)
    p = sp(t, 'posaune', -1); [p.akkord(b(i + 1, x), d, lage(a, 50, 3), 104) for i, a in enumerate(f) for x, d in (((0, 1.2), (1.5, 1.2), (3, .8)) if i % 4 < 3 else ((0, 2.6), (3, .8)))]
    c = sp(t, 'cello', 0); c.folge(b(3), [(2, 59), (2, 62), (3, 65), (1, 62)], 100).folge(b(7), [(2, 62), (2, 65), (2, 64), (2, 61)], 100).folge(b(9), [(2, 57), (2, 60), (3, 64), (1, 60), (2, 62), (2, 58), (2, 57), (2, 62), (3, 65), (1, 62), (2, 60), (2, 57), (3, 58), (1, 62), (4, 64), (3, 66), (1, 62), (3, 62), (1, 59), (2, 62), (2, 65), (2, 64), (2, 61)], 102, .98)
    satz(sp(t, 'streicher', 0, laut=[(0, -3), (32, 0), (64, 3)]), 0, [(4, x) for x in f], 62, 4, 94)
    s = sp(t, 'strich', -2); [figur(s, b(i + 1), a, '0012 0012 0012 0321' if i < 8 else ('0123 4321 0123 4543', '0121 2321 2343 4321')[i % 2], 57, .25, 98) for i, a in enumerate(f)]
    eb, tu = sp(t, 'ebass', 1), sp(t, 'tuba', 0)
    for i, a in enumerate(f):
        g = grund(a, 33); q = lage(a, g + 1, 2); lauf(eb, b(i + 1), [g, g, g, q[1], g, g, q[0], q[1]] if i % 2 else [g, g, g + 12, g, g, g, g + 12, q[0]], .5, 'X..X..X.', 108); tu.folge(b(i + 1), [(1.5, g), (1.5, g), (1, q[1] if q[1] < 46 else g)], 104, .9)
    satz(sp(t, 'chor', -3), b(9), [(4, x) for x in f[8:]], 60, 4, 100)
    d = Trommeln(t, 0)
    for k in range(1, 21): d.takt(k, t='X.....X.X.....x.' if k < 9 else 'X...X...X...X...', s=('....X.......X...', '....X..o.x..X.xx')[k % 2 == 0] if k % 4 else 'X.x.X.x.XxxxXXXX', g='X.....X.....X...', vel=104)
    for k in (5, 6, 7, 10, 11, 13, 14, 15, 17, 18, 19): d.takt(k, m='..x..x..x..x..x.', k='...x..x...x..xx.', vel=94)
    d.takt(1, 5, 9, 11, 13, 15, 17, 18, 19, b='X...', vel=106); d.takt(1, 9, 17, e='X...', vel=106); [d.fill(k) for k in (4, 8, 12, 16, 20)]
    g = sp(t, 'glocke', -9); [g.note(b(k), 2, x, 100) for k, x in ((9, 77), (11, 79), (13, 82), (15, 79), (17, 86), (18, 83), (19, 82), (20, 81))]
    pk = sp(t, 'pauke', -2); [pk.note(b(k, 2 + i / 6), .15, 45, 60 + 4 * i) for k in (8, 16, 20) for i in range(12)]
    return t
def sieg():
    """Motiv als Ruf, drei Schläge über b und c, dann D-Dur, stehend und ausklingend"""
    t = Teil('', KAMPF, 6, raum='halle', lufs=-16, druck=1.0)
    ab = [(0, 0), (12.5, 0), (13.5, -5), (15, 0), (18, 0), (24, -14), (30, -40)]
    h = sp(t, 'horn', 4, laut=ab); h.folge(0, MOTIV[:3] + [(1.5, 72), (.5, 71), (1, 69), (1, 72), (1.5, 74), (1.5, 76), (1, 73)], 112).akkord(b(4), 8.5, (62, 66, 69), 110)
    tr = sp(t, 'trompete', 0, laut=ab); tr.folge(b(2), [(1.5, 77), (.5, 76), (1, 72), (1, 77), (1.5, 77), (1.5, 79), (1, 76)], 108).akkord(b(4), 1.2, (69, 74, 78), 112).folge(b(4, 1.5), [(1.5, 74), (1, 81), (5, 78)], 106)
    f = [(4, 'Dm'), (4, 'F'), (1.5, 'B'), (1.5, 'C'), (1, 'A'), (8.5, 'D')]
    satz(sp(t, 'streicher', 1, laut=ab), 0, f, 62, 4, 98); satz(sp(t, 'posaune', 0, laut=ab), 0, f, 50, 3, 104); baesse(sp(t, 'tuba', 1, laut=ab), 0, f, 33, 104); baesse(sp(t, 'ebass', 1), 0, f, 33, 108)
    s = sp(t, 'strich', 0); figur(s, 0, 'Dm', '0012 0012 0012 0321', 50); figur(s, 4, 'F', '0123 2101 2343 2345', 53); figur(s, 8, 'B', '012012', 58, vel=104); figur(s, 9.5, 'C', '012012', 60, vel=108); figur(s, 11, 'A', '0123', 61, vel=112)
    d = Trommeln(t, 0); d.takt(1, 4, b='X...', e='X...', vel=108); d.takt(1, 2, g='X.....X.....X...', t='X.....X.....X...', s='....X..o....X.xx', vel=104); d.takt(3, g='X.....X.....X.X.', t='X.....X.....X...', m='..xx..xx..xx.x.x', s='X.xxX.xxX.xxXXXX', vel=106); d.takt(4, g='X.....X...X.....', m='......X...X.....', t='X...............', vel=106); d.takt(5, 6, g='X...............', vel=78)
    pk = sp(t, 'pauke', 0); [pk.note(b(4, 2.5 + i / 6), .15, 38, 96 - i * 1.6 if i > 6 else 60 + i * 6) for i in range(32)]
    g = sp(t, 'glocke', -7); g.note(b(4), 4, 86, 100).note(b(5), 4, 81, 70)
    return t
def niederlage():
    """Das Horn bringt das Motiv nicht mehr zu Ende, der Boden sinkt über b und g, eine leere Quinte und ein letzter Trommelschlag"""
    t = Teil('', RUHIG, 5, raum='schlucht', lufs=-18, druck=.6)
    ab = [(0, 0), (6, 1), (13, 0), (20, -14), (24, -40)]
    h = sp(t, 'horn', 2, hall=.7, laut=ab); h.folge(0, [(1.5, 62), (1.5, 67), (1, 69), (1.5, 70), (.5, 69), (2, 65), (1.5, 67), (1, 65), (1.5, 64), (6, 62)], 92, .98)
    f = [(4, 'Dm'), (4, 'B'), (2.5, 'Gm'), (1.5, 'A'), (6.5, 'D5')]
    satz(sp(t, 'streicher', -3, laut=ab), 0, f, 50, 4, 78); baesse(sp(t, 'bass', 1, laut=ab), 0, f, 33, 88)
    c = sp(t, 'cello', -1, laut=ab); c.folge(4, [(2, 58), (2, 53), (2.5, 55), (1.5, 49), (6, 50)], 86, .98)
    p = sp(t, 'posaune', -6, laut=[(4, -8), (8, 0), (12, -1), (20, -16), (24, -40)]); satz(p, 4, f[1:], 45, 3, 72)
    d = Trommeln(t, -2); d.takt(1, g='X.........o.x...', vel=88); d.takt(2, g='X.........o.....', vel=80); d.takt(3, g='X.........x.....', vel=88); d.takt(4, g='X...............', e='X...', vel=100); d.takt(5, g='o...............', vel=72)
    sp(t, 'glocke', -8).note(12, 3, 74, 70); sp(t, 'wind', -10).note(5, 15, 69, 90)
    return t
def auftakt():
    """ein Takt Anlauf: das Ensemble verdichtet sich über 3+3+2 zum Wirbel"""
    t = Teil('', KAMPF, 1, raum='halle', lufs=-17)
    d = Trommeln(t, 0); d.takt(1, g='X.....X.....X.X.', vel=106); d.takt(1, m='...x....x.x..x.x', k='..........x.xxXX', vel=100); d.wirbel('s', 0, 3.95, 30, 120)
    sp(t, 'anlauf', 0).note(0, 4, 50, 115)
    return t

TEILE = [ruhe1, ruhe2, ruhe3, ruhe4, spannung1, spannung2, spannung3, kampf1, kampf2, kampf3, kampf4, krise1, krise2, triumph1, sieg, niederlage, auftakt]
