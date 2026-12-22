"""Klangwerkstatt für die Musik der Völker: Spuren mit Noten, Instrumente, Effekte, Mischung und Ausgabe.

Zeiten stehen in Schlägen ab Teilbeginn, Tonhöhen als MIDI-Nummer, Anschlag 0..127, Pegel in dB.
Instrumente sind entweder gm(...) (Klangsatz FluidR3 oder MuseScore General, beide MIT-Lizenz) oder die
Funktionen weiter unten, die ihren Klang selbst errechnen. Braucht numpy, scipy, mido, pyloudnorm, ffmpeg, fluidsynth.
"""
import functools, hashlib, os, subprocess, tempfile, zlib
import mido
import numpy as np
import pyloudnorm
from scipy.signal import butter, fftconvolve, lfilter, resample_poly, sosfilt

SR = 44100
AUS = 32000           # Abtastrate der fertigen Dateien
VORLAUF = 0.15        # Sekunden zwischen Startmarke und erstem Schlag
AUSKLANG = 3.5        # Hall nach dem letzten Takt; er überlappt mit dem nächsten Teil
SF = {'fluid': '/usr/share/sounds/sf2/FluidR3_GM.sf2', 'muse': '/usr/share/sounds/sf3/MuseScore_General.sf3'}

db = lambda x: 10 ** (x / 20)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
_seed = lambda *a: np.random.default_rng(zlib.crc32(repr(a).encode()))


# ---------------------------------------------------------------- Filter und Effekte (Signal: (n,) oder (n, 2))
def _sos(x, art, f, ordn):
    f = np.clip(f, 15, SR * 0.49) if np.isscalar(f) else [max(f[0], 15), min(f[1], SR * 0.49)]
    return sosfilt(butter(ordn, f, art, fs=SR, output='sos'), x, axis=0)
def tief(x, f, ordn=2): return _sos(x, 'lowpass', f, ordn)
def hoch(x, f, ordn=2): return _sos(x, 'highpass', f, ordn)
def band(x, a, b, ordn=2): return _sos(x, 'bandpass', (a, b), ordn)
def glocke(x, f, g, q=1.0):
    """Glockenfilter: Anhebung oder Absenkung um g dB bei f"""
    A, w = 10 ** (g / 40), 2 * np.pi * f / SR
    al, c = np.sin(w) / (2 * q), np.cos(w)
    b, a = np.array([1 + al * A, -2 * c, 1 - al * A]), np.array([1 + al / A, -2 * c, 1 - al / A])
    return lfilter(b / a[0], a / a[0], x, axis=0)
def saettigung(x, drive=2.0):
    return np.tanh(x * drive) / np.tanh(drive)
def fahrt(x, f0, f1, stufen=8, art='lowpass'):
    """Filterfahrt über die ganze Länge, exponentiell von f0 nach f1"""
    n, y = len(x), np.zeros_like(x)
    p = np.linspace(0, stufen - 1, n)
    for i, f in enumerate(np.geomspace(f0, f1, stufen)):
        w = np.clip(1 - np.abs(p - i), 0, 1)
        y += _sos(x, art, f, 2) * (w if x.ndim == 1 else w[:, None])
    return y
def stereo(x, pan=0.0):
    if x.ndim == 2:
        return x * np.array([min(1, 1 - pan), min(1, 1 + pan)])
    a = (pan + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], 1) * 1.2
def breit(x, ms=11.0, tiefe=0.35):
    """verbreitert ein Monosignal über eine kurze, gegenläufige Verzögerung; bleibt in Mono hörbar"""
    x = x.mean(1) if x.ndim == 2 else x
    d = np.concatenate([np.zeros(int(ms * SR / 1000)), x])[:len(x)]
    return np.stack([x + tiefe * d, x - tiefe * d], 1)
def chor(x, tiefe=0.0025, rate=0.6):
    """Chorus, liefert Stereo"""
    m = x.mean(1) if x.ndim == 2 else x
    t = np.arange(len(m)); out = []
    for ph in (0, np.pi / 2):
        d = (0.012 + tiefe * np.sin(2 * np.pi * rate * t / SR + ph)) * SR
        out.append(0.7 * m + 0.6 * np.interp(t - d, t, m, left=0))
    return np.stack(out, 1)
def echo(x, sek, rueck=0.4, mix=0.3, hell=3500):
    """Pingpong-Echo; sek z. B. teil.sek(0.75)"""
    s = stereo(x) if x.ndim == 1 else x
    y, d, n = s.copy(), hoch(tief(s, hell), 200), int(sek * SR)
    for i in range(1, 9):
        if n * i >= len(s) or rueck ** (i - 1) * mix < 0.01: break
        y[n * i:] += d[:-n * i][:, ::-1 if i % 2 else 1] * mix * rueck ** (i - 1)
    return y
def verstaerker(x, drive=18.0, hell=4800):
    """Gitarrenverstärker mit Box; Eingang ist die trockene Saitenspur (Akkorde vorher mischen!)"""
    m = x.mean(1) if x.ndim == 2 else x
    m = m / (np.abs(m).max() + 1e-9)
    m = glocke(hoch(m, 95), 750, 5, 0.7)
    up = resample_poly(m, 4, 1)
    up = np.tanh(up * drive + 0.12) - np.tanh(0.12)
    up = np.tanh(up * 2.2)
    y = resample_poly(up, 1, 4)[:len(m)]
    y = tief(tief(hoch(y, 85), hell, 4), 7500)
    y = glocke(glocke(glocke(y, 120, 3, 1.0), 420, -4, 1.0), 2600, 3.5, 1.0)
    return y * 0.4

@functools.lru_cache(None)
def raum(art):
    """Impulsantwort: Nachhallzeit, Vorverzögerung, Klangfarbe"""
    rt, vor, hell, dunkel = {'raum': (0.7, 0.006, 7000, 180), 'halle': (2.4, 0.022, 5200, 140), 'schlucht': (4.2, 0.04, 3600, 160), 'platte': (1.5, 0.004, 9000, 300), 'werk': (1.9, 0.012, 6500, 220)}[art]
    n = int(rt * 1.1 * SR); t = np.arange(n) / SR; r = _seed('raum', art); out = []
    for k in range(2):
        g = r.normal(0, 1, n)
        lo, mi, hi = tief(g, 500), band(g, 500, 3000), hoch(g, 3000)
        y = lo * np.exp(-6.9 * t / (rt * 1.1)) + mi * np.exp(-6.9 * t / rt) + hi * np.exp(-6.9 * t / (rt * 0.45))
        y *= np.clip(t / 0.012, 0, 1)
        for _ in range(9):
            i = int(r.uniform(0.004, 0.07) * SR); y[i] += r.choice([-1, 1]) * r.uniform(3, 7)
        out.append(np.concatenate([np.zeros(int(vor * SR)), hoch(tief(y, hell), dunkel)]))
    ir = np.stack(out, 1)
    return ir / np.sqrt((ir ** 2).sum(0).mean())
def hall(x, art='halle'):
    s = stereo(x) if x.ndim == 1 else x
    ir = raum(art)
    return np.stack([fftconvolve(s[:, k], ir[:, k])[:len(s)] for k in (0, 1)], 1)


# ---------------------------------------------------------------- Klangsatz-Instrumente
def gm(prog, sf='muse', drums=False):
    """General-MIDI-Instrument (prog 0..127). drums=True: Schlagzeugkanal, Tonhöhe = Trommel, prog = Kit (48 Orchester)"""
    return {'prog': prog, 'sf': sf, 'drums': drums}
STREICHER, STACCATO, TREMOLO, CELLO, KONTRABASS, HORN, TROMPETE, POSAUNE, TUBA, BLECH = 48, 45, 44, 42, 43, 60, 56, 57, 58, 61
CHOR, PAUKE, HARFE, OBOE, FLOETE, KLARINETTE, FAGOTT, TAIKO, KLAVIER, GITARRE_CLEAN, GITARRE_DUMPF = 52, 47, 46, 68, 73, 71, 70, 116, 0, 27, 28

def _fluid(kl, noten, sek, n):
    # der Klangsatz braucht je Spur mehrere Sekunden zum Laden, darum bleiben fertige Spuren liegen
    merk = os.path.join(tempfile.gettempdir(), 'kaltjoch-spuren', hashlib.sha1(repr((sorted(kl.items()), noten, n)).encode()).hexdigest() + '.npy')
    if os.path.exists(merk): return np.load(merk).astype('f8')
    with tempfile.TemporaryDirectory() as d:
        m = mido.MidiFile(ticks_per_beat=960); tr = mido.MidiTrack(); m.tracks.append(tr)
        tr.append(mido.MetaMessage('set_tempo', tempo=500000))   # 1 Schlag = 0,5 s, 1 s = 1920 Ticks
        k = 9 if kl['drums'] else 0
        tr.append(mido.Message('program_change', channel=k, program=kl['prog']))
        ev = []
        for a, e, h, v in noten: ev += [(round(a * 1920), 1, h, v), (max(round(e * 1920), round(a * 1920) + 20), 0, h, 0)]
        jetzt = 0
        for t, an, h, v in sorted(ev):
            tr.append(mido.Message('note_on' if an else 'note_off', channel=k, note=int(h), velocity=int(np.clip(v, 1, 127)) if an else 0, time=t - jetzt)); jetzt = t
        m.save(f'{d}/m.mid')
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.5', '-R', '0', '-C', '0', '-F', f'{d}/m.wav', '-r', str(SR), SF[kl['sf']], f'{d}/m.mid'], check=True, capture_output=True)
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{d}/m.wav', '-ac', '2', '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    x = np.frombuffer(raw, '<f4').reshape(-1, 2).astype('f8')
    x = np.pad(x, ((0, max(0, n - len(x))), (0, 0)))[:n]
    os.makedirs(os.path.dirname(merk), exist_ok=True); np.save(f'{merk[:-4]}-{os.getpid()}.npy', x.astype('f4')); os.replace(f'{merk[:-4]}-{os.getpid()}.npy', merk)
    return x


# ---------------------------------------------------------------- Eigene Instrumente: f(hoehe, dauer_s, anschlag 0..1, r) -> Signal
def _h(n, a, d, s, dauer, rel):
    """Hüllkurve: Anstieg, Abfall auf s, Ausklang ab dauer (Sekunden)"""
    t = np.arange(n) / SR
    e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    return e * np.where(t > dauer, np.exp(-(t - dauer) / max(rel / 4, 1e-4)), 1)
def _saege(f, n, ph=0.0):
    """Sägezahn mit geglätteter Kante (PolyBLEP); f Zahl oder Verlauf"""
    dt = np.broadcast_to(np.asarray(f, 'f8') / SR, n); p = (np.cumsum(dt) + ph) % 1; y = 2 * p - 1
    a = p < dt; b = p > 1 - dt; u = p[a] / dt[a]; w = (p[b] - 1) / dt[b]
    y = y.copy(); y[a] -= 2 * u - u * u - 1; y[b] -= w * w + 2 * w + 1
    return y

def saite(h, d, v, r):
    """gezupfte Stahlsaite, trocken; Futter für verstaerker(). Kurze Dauer klingt abgedämpft."""
    f, n = hz(h), int((d + 0.12) * SR)
    N = SR / f - 0.5; k = int(N); fr = N - k
    x = np.zeros(n); m = min(k + 1, n)
    x[:m] = tief(r.uniform(-1, 1, m), 1800 + 5000 * v, 1); x[:m] -= x[:m].mean()
    pos = int(k * 0.13); x[pos:m + pos] -= 0.8 * x[:m][:len(x[pos:m + pos])].copy() if pos else 0
    g = 0.5 ** (1 / (f * (1.6 if d > 0.3 else 0.35)))
    a = np.zeros(k + 3); a[0] = 1; a[k] = -g * 0.5 * (1 - fr); a[k + 1] = -g * 0.5; a[k + 2] = -g * 0.5 * fr
    return lfilter([1], a, x) * _h(n, 0.0005, 9, 1, d, 0.06) * (0.4 + 0.6 * v)
def e_bass(h, d, v, r):
    """angerissener Bass, leicht angezerrt"""
    x = saite(h, d, v, r); n = len(x); t = np.arange(n) / SR
    return saettigung(tief(x, 1400) * 1.6 + 0.6 * np.sin(2 * np.pi * hz(h) * t) * _h(n, 0.004, 0.8, 0.4, d, 0.08) * v, 1.8) * 0.7
def synthbass(h, d, v, r, hell=900):
    """Sägezahnbass mit Unterton und schnappendem Filter"""
    n = int((d + 0.15) * SR); f = hz(h); x = _saege(f, n) + _saege(f * 1.006, n, .3)
    e = _h(n, 0.002, 0.13, 0.12, d, 0.1)
    y = tief(x, 160 + f) * 0.6 + tief(x, hell * (0.5 + 1.5 * v), 4) * e
    return (saettigung(y * 0.8, 1.6) * 0.6 + 0.6 * np.sin(2 * np.pi * f * np.arange(n) / SR)) * _h(n, 0.003, 0.4, 0.75, d, 0.08) * (0.3 + 0.7 * v)
def reese(h, d, v, r):
    """breiter, schwebender Drohbass (Stereo)"""
    n = int((d + 0.4) * SR); f = hz(h)
    y = np.stack([sum(_saege(f * c, n, r.uniform()) for c in cs) for cs in ((0.992, 1.0, 1.009), (0.995, 1.004, 1.012))], 1)
    y = tief(y, 420 + 900 * v, 4) * 0.35 + 0.5 * np.sin(2 * np.pi * f * np.arange(n) / SR)[:, None]
    return saettigung(y, 1.5) * _h(n, 0.03, 1, 0.9, d, 0.35)[:, None] * (0.3 + 0.7 * v)
def flaeche(h, d, v, r, hell=1500):
    """weiche Synthesizerfläche aus sieben Sägezähnen (Stereo), langsamer Anstieg"""
    n = int((d + 1.6) * SR); f = hz(h)
    y = np.stack([sum(_saege(f * 2 ** (c / 1200), n, r.uniform()) for c in r.uniform(-14, 14, 4)) for _ in (0, 1)], 1) / 4
    w = 0.5 + 0.5 * np.sin(2 * np.pi * 0.11 * np.arange(n) / SR + r.uniform(0, 6))
    y = tief(y, hell * 0.6) * (1 - w)[:, None] + tief(y, hell * 1.5) * w[:, None]
    return y * _h(n, min(0.7, d * 0.4), 9, 1, d, 1.5)[:, None] * (0.25 + 0.75 * v) * 0.6
def leit(h, d, v, r, hell=3200):
    """Synthesizerstimme mit Vibrato, singend"""
    n = int((d + 0.3) * SR); t = np.arange(n) / SR
    f = hz(h) * 2 ** (0.18 / 12 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 0.2) * 3, 0, 1))
    y = _saege(f, n) * 0.5 + _saege(f * 1.005, n, 0.4) * 0.4 + 0.3 * np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR))
    return tief(y, hell * (0.5 + v), 3) * _h(n, 0.012, 0.5, 0.7, d, 0.22) * (0.3 + 0.7 * v) * 0.5
def zupf(h, d, v, r, hell=4000):
    """kurzer, gläserner Sequenzerton"""
    n = int((min(d, 0.5) + 0.3) * SR); f = hz(h); x = _saege(f, n) * 0.6 + np.sign(np.sin(2 * np.pi * f * np.arange(n) / SR)) * 0.3
    e = _h(n, 0.0015, 0.05 + 0.08 * v, 0, d, 0.2); e2 = _h(n, 0.0015, 0.16, 0.0, d, 0.2)
    return (tief(x, hell * (0.3 + v), 2) * e + tief(x, 700 + f) * e2 * 0.6) * (0.25 + 0.75 * v) * 0.7
def fm_glocke(h, d, v, r, verh=3.51, index=2.2):
    """metallischer Glockenton"""
    n = int((d + 1.8) * SR); t = np.arange(n) / SR; f = hz(h)
    return np.sin(2 * np.pi * f * t + index * v * np.exp(-t * 3.5) * np.sin(2 * np.pi * f * verh * t)) * _h(n, 0.002, 0.9, 0, 99, 1) * (0.2 + 0.8 * v) * 0.6
def puls_sinus(h, d, v, r):
    """Sonar: reiner Ton mit weichem Einsatz"""
    n = int((d + 0.8) * SR); t = np.arange(n) / SR
    return np.sin(2 * np.pi * hz(h) * t) * _h(n, 0.006, 0.35, 0.0, 99, 1) * v * 0.7
def braam(h, d, v, r):
    """tiefer, anschwellender Blechstoß aus verstimmten Sägezähnen (Stereo)"""
    n = int((d + 0.9) * SR); f = hz(h); t = np.arange(n) / SR
    g = 2 ** (-0.25 / 12 * np.exp(-t * 9))
    y = np.stack([sum(_saege(f * m * g * 2 ** (c / 1200), n, r.uniform()) * a for m, a, c in ((1, 1, r.uniform(-9, 9)), (1, 1, r.uniform(-9, 9)), (2, .6, r.uniform(-9, 9)), (1.4983, .5, r.uniform(-9, 9)))) for _ in (0, 1)], 1)
    e = np.minimum(t / 0.05, 1) * np.exp(-t * 0.9 / max(d, 0.3))
    y = tief(y, 260) * 0.8 + tief(y, 1500 + 1700 * v, 3) * (e ** 2)[:, None]
    return saettigung(y * 0.7, 2.2) * _h(n, 0.02, 9, 1, d, 0.8)[:, None] * (0.3 + 0.7 * v) * 0.6

# Schlagwerk; die Tonhöhe verschiebt die Stimmung (60 = normal)
_st = lambda h: 2 ** ((h - 60) / 12)
def kick(h, d, v, r):
    n = int(0.45 * SR); t = np.arange(n) / SR; k = _st(h)
    return saettigung(np.sin(2 * np.pi * k * (48 * t + 150 / 32 * (1 - np.exp(-t * 32)))) * np.exp(-t * 7.5) * 1.3 + hoch(r.normal(0, 1, n), 1800) * np.exp(-t * 420) * 0.35, 1.8) * v
def trommel(h, d, v, r):
    """große Felltrommel mit Raum und Schlägelgeräusch"""
    n = int(1.6 * SR); t = np.arange(n) / SR; k = _st(h) * r.uniform(0.985, 1.015)
    y = sum(a * np.sin(2 * np.pi * k * f * (t + 0.012 * v * (1 - np.exp(-t * 30))) + r.uniform(0, 1)) * np.exp(-t * q) for f, a, q in ((62, 1, 3.6), (99, .55, 6), (133, .35, 8), (182, .22, 11), (228, .15, 15)))
    return saettigung(y + band(r.normal(0, 1, n), 200, 1400) * np.exp(-t * 38) * 0.9 * v + tief(r.normal(0, 1, n), 300) * np.exp(-t * 9) * 0.5, 1.3) * v ** 1.3
def snare(h, d, v, r):
    n = int(0.5 * SR); t = np.arange(n) / SR; k = _st(h)
    return saettigung((np.sin(2 * np.pi * 185 * k * t) + .6 * np.sin(2 * np.pi * 331 * k * t)) * np.exp(-t * 26) * .8 + band(r.normal(0, 1, n), 900, 9000) * (np.exp(-t * 17) * .9 + np.exp(-t * 90) * .6), 1.5) * v * .8
def klatsch(h, d, v, r):
    n = int(0.4 * SR); t = np.arange(n) / SR
    e = sum(np.where(t >= o, np.exp(-(t - o) * q), 0) for o, q in ((0, 180), (.011, 180), (.023, 22)))
    return band(r.normal(0, 1, n), 800 * _st(h), 6500) * e * v * .8
def hihat(h, d, v, r):
    """d kurz = geschlossen, d > 0,2 s = offen"""
    q = 55 if d < 0.2 else 9; n = int((.12 if d < 0.2 else .5) * SR); t = np.arange(n) / SR
    m = sum(np.sign(np.sin(2 * np.pi * f * 1.34 * _st(h) * t + r.uniform(0, 6))) for f in (2050, 3073, 3691, 4129, 5411, 6173))
    return hoch(m * .12 + r.normal(0, 1, n) * .5, 7000) * np.exp(-t * q) * v * .5
def becken(h, d, v, r):
    """Crash"""
    n = int(2.6 * SR); t = np.arange(n) / SR
    m = sum(np.sin(2 * np.pi * f * _st(h) * t + r.uniform(0, 6)) for f in r.uniform(900, 9500, 40)) / 14
    y = hoch(np.stack([r.normal(0, 1, n), r.normal(0, 1, n)], 1) * .6 + m[:, None], 1200)
    return y * (np.exp(-t * 1.9) * .6 + np.exp(-t * 11) * .5)[:, None] * v * .45
def metall(h, d, v, r):
    """Schlag auf Stahl: Schiene, Rohr, Träger. Tief klingt nach Träger, hoch nach Rohr."""
    n = int(1.5 * SR); t = np.arange(n) / SR; f = 210 * _st(h)
    y = sum(a * np.sin(2 * np.pi * f * m * r.uniform(.997, 1.003) * t + r.uniform(0, 6)) * np.exp(-t * q) for m, a, q in ((1, .8, 4), (2.76, 1, 5), (5.40, .7, 8), (8.93, .5, 13), (3.93, .35, 7), (13.3, .3, 22)))
    return saettigung(y * .5 + band(r.normal(0, 1, n), 1500, 9000) * np.exp(-t * 130) * 1.2, 1.6) * v * .6
def amboss(h, d, v, r):
    """hoher, trockener Hammerschlag"""
    n = int(.7 * SR); t = np.arange(n) / SR; f = 1150 * _st(h)
    return (sum(a * np.sin(2 * np.pi * f * m * t + r.uniform(0, 6)) * np.exp(-t * q) for m, a, q in ((1, 1, 9), (1.61, .8, 11), (2.43, .6, 15), (3.87, .5, 24))) * .4 + hoch(r.normal(0, 1, n), 3000) * np.exp(-t * 250)) * v * .5
def tick(h, d, v, r):
    """winziger digitaler Klick"""
    n = int(.06 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 2400 * _st(h) * t) * np.exp(-t * 160) + hoch(r.normal(0, 1, n), 5000) * np.exp(-t * 300) * .6) * v * .5
def rausch(h, d, v, r):
    """Dampf, Zischen: Rauschstoß der Länge d; Tonhöhe verschiebt die Farbe"""
    n = int((d + .25) * SR); f = 1800 * _st(h)
    return band(r.normal(0, 1, n), f * .5, f * 2.5) * _h(n, .01, .3, .5, d, .2) * v * .5
def anlauf(h, d, v, r):
    """anschwellendes Rauschen mit steigendem Ton, endet genau nach d Sekunden (Stereo)"""
    n = int(d * SR); t = np.arange(n) / max(n, 1)
    x = np.stack([r.normal(0, 1, n), r.normal(0, 1, n)], 1)
    y = fahrt(x, 300, 7000, 10) * .5 + (tief(_saege(hz(h) * 2 ** t, n), 2200) * .4)[:, None]
    e = t ** 2.4; m = min(int(.012 * SR), n); e[-m:] *= np.linspace(1, 0, m)
    return y * e[:, None] * v * .8
def einschlag(h, d, v, r):
    """tiefer Kinoschlag mit fallendem Unterton und langem Ausklang"""
    n = int(3.2 * SR); t = np.arange(n) / SR; k = _st(h)
    y = np.sin(2 * np.pi * k * (34 * t + 60 / 5 * (1 - np.exp(-t * 5)))) * np.exp(-t * 1.6) + tief(r.normal(0, 1, n), 900) * np.exp(-t * 9) * 1.4 + band(r.normal(0, 1, n), 60, 400) * np.exp(-t * 2.5) * .7
    return saettigung(y, 1.6) * v * .8


# ---------------------------------------------------------------- Teil und Spuren
class Spur:
    """Eine Stimme im Mischpult. gain in dB, pan -1..1, hall Anteil 0..1, fx Liste von Funktionen Signal->Signal,
    streu = Zeitstreuung in Sekunden, vor = Sekunden früher einsetzen (träge Streicher 0.06 bis 0.1), laut = [(Schlag, dB), ...] Lautstärkeverlauf"""
    def __init__(self, teil, name, klang, gain=0.0, pan=0.0, hall=0.2, fx=(), streu=0.006, vor=0.0, laut=None):
        self.vor = vor; self.t, self.name, self.klang, self.gain, self.pan, self.hall, self.fx, self.streu, self.laut, self.n = teil, name, klang, gain, pan, hall, fx, streu, laut, []
    def note(self, t, dauer, hoehe, vel=80):
        self.n.append((float(t), float(dauer), int(hoehe), float(vel))); return self
    def akkord(self, t, dauer, hoehen, vel=80):
        for h in hoehen: self.note(t, dauer, h, vel)
        return self
    def folge(self, t, toene, vel=80, kuerze=0.95):
        """Linie aus (Dauer, Tonhöhe oder None für Pause[, Anschlag])"""
        for x in toene:
            if x[1] is not None: self.note(t, x[0] * kuerze, x[1], x[2] if len(x) > 2 else vel)
            t += x[0]
        return self
    def muster(self, t, text, hoehe, vel=90, schritt=0.25, dauer=None):
        """Raster wie 'X.x.x.x.': X betont, x normal, o leise, alles andere Pause"""
        for i, c in enumerate(text.replace(' ', '').replace('|', '')):
            if c in 'Xxo': self.note(t + i * schritt, dauer or schritt * .9, hoehe, vel * {'X': 1.0, 'x': .74, 'o': .45}[c])
        return self
    def klingt(self, n):
        r = _seed(self.t.name, self.name); sek = 60 / self.t.bpm
        ev = sorted((max(a * sek + (r.normal(0, self.streu) if a > 0 and self.streu else 0) - self.vor, 0), d * sek + self.vor, h, v * r.uniform(.94, 1.05)) for a, d, h, v in self.n)
        if isinstance(self.klang, dict): x = _fluid(self.klang, [(a, a + d, h, v) for a, d, h, v in ev], sek, n)
        else:
            x = np.zeros((n, 2)); merk = {}
            for i, (a, d, h, v) in enumerate(ev):
                key = (h, round(d, 2), round(v / 8), i % 3)   # drei Spielarten je Ton, damit Wiederholungen nicht maschinell klingen
                if key not in merk:
                    y = self.klang(h, d, min(v / 127, 1), _seed(self.name, key)); merk[key] = y if y.ndim == 2 else np.repeat(y[:, None], 2, 1)
                y, p = merk[key], int(a * SR); m = min(len(y), n - p)
                if m > 0: x[p:p + m] += y[:m]
        for f in self.fx: x = f(x)
        x = stereo(x, self.pan)
        if self.laut:
            b, g = zip(*self.laut); x = x * db(np.interp(np.arange(n) / SR / sek, b, g))[:, None]
        return x * db(self.gain)

class Teil:
    """Ein Musikteil. takte volle Takte; danach klingt nur noch Hall aus. lufs = Ziel-Lautheit."""
    def __init__(self, name, bpm, takte, schlaege=4, raum='halle', lufs=-18.0, druck=1.0):
        self.name, self.bpm, self.takte, self.schlaege, self.raum, self.lufs, self.druck, self.spuren, self.duck = name, bpm, takte, schlaege, raum, lufs, druck, [], None
    def sek(self, schlag): return schlag * 60 / self.bpm
    @property
    def ende(self): return self.takte * self.schlaege
    def spur(self, name, klang, **k):
        s = Spur(self, name, klang, **k); self.spuren.append(s); return s
    def ducken(self, spur, ziele, db_=-6.0, erholung=0.22):
        """Pumpen: die Spuren in ziele gehen bei jedem Schlag von spur kurz zurück"""
        self.duck = (spur, ziele, db_, erholung)
    def mische(self):
        sek = 60 / self.bpm; koerper = int(self.ende * sek * SR); n = koerper + int(AUSKLANG * SR)
        trocken, nass = np.zeros((n, 2)), np.zeros((n, 2)); g = np.ones(n)
        if self.duck:
            t = np.arange(int(self.duck[3] * 4 * SR)) / SR; k = 1 - (1 - db(self.duck[2])) * np.exp(-t / self.duck[3])
            for a, *_ in self.duck[0].n:
                p = int(a * sek * SR); m = min(len(k), n - p); g[p:p + m] = np.minimum(g[p:p + m], k[:m])
        self.pegel = {}
        for s in self.spuren:
            if not s.n: continue
            x = s.klingt(n)
            if self.duck and s.name in self.duck[1]: x = x * g[:, None]
            self.pegel[s.name] = 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)
            trocken += x; nass += x * s.hall
        y = trocken + hall(nass, self.raum) * 0.9
        y = hoch(y, 28)
        # Bässe bis 110 Hz in die Mitte, damit sie auf kleinen Lautsprechern nicht auslöschen
        mitte, seite = y.mean(1), (y[:, 0] - y[:, 1]) / 2
        seite = hoch(seite, 110); y = np.stack([mitte + seite, mitte - seite], 1)
        # Zu viel Tiefe drückt alles andere weg und fehlt am Handy ganz: unter 120 Hz höchstens 38 % der Energie
        for _ in range(8):
            u = tief(y[:koerper], 120, 4)
            if (u ** 2).sum() < .38 * (y[:koerper] ** 2).sum(): break
            y = y - (1 - db(-1.5)) * tief(y, 130, 1)
        for _ in range(2):   # der Begrenzer kostet Lautheit, darum zwei Anläufe
            y = y * db(self.lufs - pyloudnorm.Meter(SR).integrated_loudness(y[:koerper]))
            y = begrenze(y, 0.84, self.druck)
        ab = int(2.6 * SR); y[-ab:] *= (np.linspace(1, 0, ab) ** 1.5)[:, None]
        return y
    def warnungen(self):
        """Halbtonreibungen zwischen gleichzeitig liegenden Tönen (ab einem halben Schlag) und Bassgedränge"""
        ton = [(a, a + d, h, s.name) for s in self.spuren if isinstance(s.klang, dict) and not s.klang['drums'] and s.klang['prog'] not in (PAUKE, TAIKO) or s.klang in TONAL for a, d, h, v in s.n]
        ton.sort(); aus = {}
        for i, (a, b, h, w) in enumerate(ton):
            for a2, b2, h2, w2 in ton[i + 1:]:
                if a2 >= b: break
                ueb = min(b, b2) - a2; x = abs(h - h2)
                if ueb >= .5 and (x in (1, 13) or (x <= 4 and x > 0 and min(h, h2) < 45)):
                    aus.setdefault((w, w2, 'Reibung' if x in (1, 13) else 'Bassmatsch'), []).append(round(a2, 2))
        return aus

TONAL = (saite, e_bass, synthbass, reese, flaeche, leit, zupf, fm_glocke, braam)

def begrenze(x, dach=0.84, druck=1.0):
    """leichte Verdichtung (druck 0..2) und weicher Spitzenbegrenzer mit Vorschau"""
    if druck:
        p = np.sqrt(lfilter([1 - np.exp(-1 / (.12 * SR))], [1, -np.exp(-1 / (.12 * SR))], (x ** 2).mean(1)) + 1e-9)
        x = x * np.minimum(1, (0.16 / np.maximum(p, 1e-6)) ** (0.33 * druck))[:, None]
    s = np.abs(x).max(1); w = 256
    m = np.pad(s, (0, -len(s) % w)).reshape(-1, w).max(1)
    m = np.maximum(np.maximum(m, np.roll(m, 1)), np.roll(m, -1)); g = np.minimum(1, dach / np.maximum(m, 1e-9))
    for i in range(1, len(g)): g[i] = min(g[i], g[i - 1] + 0.02)
    for i in range(len(g) - 2, -1, -1): g[i] = min(g[i], g[i + 1] + 0.12)
    return np.clip(x * np.interp(np.arange(len(s)), np.arange(len(g)) * w + w / 2, g)[:, None], -dach, dach)

def schreibe(teil, ordner, volk, rate='80k'):
    """MP3 mit Startmarke: ein kurzer Knack, genau VORLAUF Sekunden später beginnt der erste Schlag. So findet das
    Spiel den Anfang samplegenau, egal wie viel Stille der Decoder des Browsers davorsetzt."""
    y = resample_poly(teil.mische(), 320, 441, axis=0)
    kopf = np.zeros((int((VORLAUF + .03) * AUS), 2)); i = int(.03 * AUS); kopf[i - 6:i + 7] = (.9 * np.hanning(13))[:, None]
    pfad = f'{ordner}/{volk}-{teil.name}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(AUS), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, pfad], input=np.concatenate([kopf, y]).astype('<f4').tobytes(), check=True)
    return {'takt': round(teil.sek(teil.schlaege), 5), 'takte': teil.takte}, pfad, y
