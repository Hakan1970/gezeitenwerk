"""Schneidet die Aufnahmen von ElevenLabs in einzelne Funksprüche und packt sie je Volk in src/render/ton/stimmen-<volk>.

  pip install numpy faster-whisper    (dazu ffmpeg)
  python tools/ton/schneiden.py <Ordner> [Volk ...]    (ohne Volk alle; --teil packt auch unvollständige Völker, zum Probehören)

Der Ordner enthält die Aufnahmen und aufnahmen.json: {"datei.mp3": ["varnholt", ["laster_wahl1", "laster_salz1", ...]]}.
Die Schlüssel stehen in der gesprochenen Reihenfolge. Eine Spracherkennung ordnet die gehörten Wörter
den Sätzen zu und meldet, was undeutlich klingt. Spätere Dateien ersetzen frühere Fassungen desselben Spruchs.
"""
import difflib, json, os, re, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel
from funksprueche import SPRUECHE, zeilen

ORDNER = sys.argv[1]
VOELKER = [v for v in SPRUECHE if v in sys.argv] or list(SPRUECHE)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/render/ton')
SR = 32000
# Funkgerät: enges Band mit betonten Mitten, dazu in funkgeraet() Verzerrung, Rauschen und Knacken der Sprechtaste
FUNK = 'highpass=f=430:poles=2,highpass=f=430:poles=2,lowpass=f=3400:poles=2,lowpass=f=3400:poles=2,equalizer=f=1900:t=q:w=1.0:g=6,acompressor=threshold=-24dB:ratio=6:makeup=6'
TEXTE = {v: {k: t for r in SPRUECHE[v] for k, t in zeilen(v, r)} for v in SPRUECHE}
ohr = WhisperModel('small', compute_type='int8', cpu_threads=2)
glatt = lambda t: re.sub('[^a-zäöüß]', '', t.lower())
gleich = lambda a, b: difflib.SequenceMatcher(None, glatt(a), glatt(b)).ratio()


def lade(path, rate, filt='anull'):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', filt, '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<f4').copy()


def hoere(x16):
    """alle Wörter mit Beginn und Ende in Sekunden"""
    seg = ohr.transcribe(np.concatenate([x16, np.zeros(8000, 'f4')]), language='de', beam_size=5, word_timestamps=True, condition_on_previous_text=False)[0]
    return [(w.word, w.start, w.end) for s in seg for w in s.words]


def zuordnen(texte, woerter):
    """Teilt die gehörten Wörter der Reihe nach auf die Sätze auf, so dass die Texte am besten passen"""
    n, m = len(texte), len(woerter)
    best = np.full((n + 1, m + 1), -1e9); best[0, 0] = 0; woher = {}
    for i in range(n):
        lang = len(texte[i].split())
        for j in range(i, m):
            if best[i, j] < -1e8: continue
            for k in range(j + 1, min(j + lang + 4, m) + 1):
                g = best[i, j] + gleich(texte[i], ''.join(w[0] for w in woerter[j:k]))
                if g > best[i + 1, k]: best[i + 1, k] = g; woher[i + 1, k] = j
    if best[n, m] < -1e8: raise SystemExit(f'{m} Wörter für {n} Sätze: Aufnahme anhören')
    teile, k = [], m
    for i in range(n, 0, -1): teile.insert(0, (woher[i, k], k)); k = woher[i, k]
    return teile


def leiseste(x16, von, bis):
    """Mitte der leisesten 40 ms zwischen zwei Wörtern, dort wird geschnitten"""
    a, b, n = int(max(von - 0.1, 0) * 16000), int((bis + 0.1) * 16000), 640
    e = np.convolve(x16[a:b] ** 2, np.ones(n) / n, 'valid')
    stille = np.flatnonzero(e <= max(e.min() * 2, 1e-7))
    return (a + stille[len(stille) // 2] + n // 2) / 16000


def rand(y, grenze=0.02):
    """Stille am Anfang und Ende weg"""
    laut = np.flatnonzero(np.abs(y) > np.abs(y).max() * grenze)
    return y[max(laut[0] - int(0.03 * SR), 0):laut[-1] + int(0.08 * SR)]


def band(n, g, von, bis):
    f = np.fft.rfftfreq(n, 1 / SR)
    x = np.fft.irfft(np.fft.rfft(g.normal(0, 1, n)) * ((f > von) & (f < bis)), n)
    return x / np.sqrt(np.mean(x ** 2))


def funkgeraet(y, nr):
    """Gleiche Lautheit für alle, dann übersteuert wie ein kleiner Lautsprecher, mit offener Leitung davor und danach"""
    g = np.random.default_rng(nr)
    y = y / max(np.sqrt(np.mean(y ** 2)), 1e-5) * 0.2
    y = np.tanh(y * 2.6) * 0.42 + np.clip(y, -0.16, 0.16) * 0.9
    vor, nach = int(0.07 * SR), int(0.13 * SR)
    y = np.concatenate([np.zeros(vor), y, np.zeros(nach)])
    y += band(len(y), g, 500, 3000) * 0.022
    # Taste drücken: kurzer Klick; loslassen: Rauschstoß, der abreißt
    k = int(0.012 * SR); y[:k] += band(k, g, 900, 3200) * np.linspace(0.3, 0, k)
    e = int(0.075 * SR); y[-e:] += band(e, g, 700, 3200) * 0.13 * np.concatenate([np.ones(e - 160), np.linspace(1, 0, 160)])
    y[:32] *= np.linspace(0, 1, 32); y[-64:] *= np.linspace(1, 0, 64)
    return (np.tanh(y * 1.15) * 0.92).astype('f4')


fertig = {v: {} for v in VOELKER}
for datei, (volk, keys) in json.load(open(f'{ORDNER}/aufnahmen.json')).items():
    if volk not in fertig: continue
    x16, x = lade(f'{ORDNER}/{datei}', 16000), lade(f'{ORDNER}/{datei}', SR, FUNK)
    woerter = hoere(x16); teile = zuordnen([TEXTE[volk][k] for k in keys], woerter)
    schnitt = [0, *(leiseste(x16, woerter[k - 1][2], woerter[k][1]) for _, k in teile[:-1]), len(x16) / 16000]
    for i, (key, (j, k)) in enumerate(zip(keys, teile)):
        gehoert = ''.join(w[0] for w in woerter[j:k]).strip()
        g = gleich(TEXTE[volk][key], gehoert)
        if g < 0.85: print(f'prüfen ({g:.2f}) {volk} {key}: „{TEXTE[volk][key]}“ gehört: „{gehoert}“')
        y = rand(x[int(schnitt[i] * SR):int(schnitt[i + 1] * SR)])
        y = funkgeraet(y, len(fertig[volk]))
        fertig[volk][key] = y

for volk, alle in fertig.items():
    fehlt = [k for k in TEXTE[volk] if k not in alle]
    if fehlt and '--teil' not in sys.argv: print(f'{volk}: {len(fehlt)} Sprüche fehlen noch: {", ".join(fehlt[:6])}'); continue
    pos, teile, liste = 0, [], {}
    for key in alle:
        y = alle[key]; liste[key] = [round(pos / SR, 3), round(len(y) / SR, 3)]
        teile += [y, np.zeros(int(0.08 * SR), 'f4')]; pos += len(y) + len(teile[-1])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', f'{OUT}/stimmen-{volk}.mp3'], input=np.concatenate(teile).astype('<f4').tobytes(), check=True)
    json.dump(liste, open(f'{OUT}/stimmen-{volk}.json', 'w'), separators=(',', ':'))
    print(volk, len(liste), 'Sprüche', f'{pos / SR:.0f} s', os.path.getsize(f'{OUT}/stimmen-{volk}.mp3') // 1000, 'kB')
