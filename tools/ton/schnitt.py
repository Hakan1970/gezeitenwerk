"""Gemeinsames Werkzeug zum Schneiden: hören, Sätze zuordnen, Stille finden, Funkgerät. Für schneiden.py und geschichte_schneiden.py."""
import difflib, json, os, re, subprocess
import numpy as np
from faster_whisper import WhisperModel

SR = 32000
# Funkgerät: enges Band mit betonten Mitten, dazu in funkgeraet() Verzerrung, Rauschen und Knacken der Sprechtaste
FUNK = 'highpass=f=430:poles=2,highpass=f=430:poles=2,lowpass=f=3400:poles=2,lowpass=f=3400:poles=2,equalizer=f=1900:t=q:w=1.0:g=6,acompressor=threshold=-24dB:ratio=6:makeup=6'
EINS = 'null eins zwei drei vier fünf sechs sieben acht neun zehn elf zwölf dreizehn vierzehn fünfzehn sechzehn siebzehn achtzehn neunzehn'.split()


def zahlwort(n):
    """whisper schreibt Zahlen als Ziffern, die Texte schreiben sie aus"""
    if n < 20: return EINS[n]
    if n < 100: return ((EINS[n % 10] if n % 10 != 1 else 'ein') + 'und' if n % 10 else '') + ['zwanzig', 'dreißig', 'vierzig', 'fünfzig', 'sechzig', 'siebzig', 'achtzig', 'neunzig'][n // 10 - 2]
    if n < 1000: return ('' if n < 200 else EINS[n // 100]) + 'hundert' + (zahlwort(n % 100) if n % 100 else '')
    return ('' if n < 2000 else zahlwort(n // 1000)) + 'tausend' + (zahlwort(n % 1000) if n % 1000 else '')


ziffern = lambda t: re.sub(r'\d+', lambda m: zahlwort(int(m[0])) if len(m[0]) < 6 else m[0], re.sub(r'(?<=\d)\.(?=\d)', '', t))
glatt = lambda t: re.sub('[^a-zäöüß]', '', ziffern(t.lower()))
gleich = lambda a, b: difflib.SequenceMatcher(None, glatt(a), glatt(b), autojunk=False).ratio()


ohr = None


def lade(path, rate, filt='anull'):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', filt, '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<f4').copy()


def hoere(x16):
    """alle Wörter mit Beginn und Ende in Sekunden"""
    global ohr
    ohr = ohr or WhisperModel('small', compute_type='int8', cpu_threads=2)
    seg = ohr.transcribe(np.concatenate([x16, np.zeros(8000, 'f4')]), language='de', beam_size=5, word_timestamps=True, condition_on_previous_text=False)[0]
    return [(w.word, w.start, w.end) for s in seg for w in s.words]


def gehoert(ordner, datei):
    """wie hoere(); das dauert, deshalb liegt das Ergebnis danach neben der Aufnahme"""
    f = f'{ordner}/gehoert/{datei[:-4]}.json'
    if not os.path.exists(f):
        os.makedirs(os.path.dirname(f), exist_ok=True); w = hoere(lade(f'{ordner}/{datei}', 16000))
        json.dump(w, open(f, 'w'), ensure_ascii=False, default=float)
    w = json.load(open(f))
    # in der Stille am Ende hört whisper gern einen Abspann aus dem Fernsehen
    ende = next((i for i, x in enumerate(w) if x[0].strip() == 'Untertitel' and i > len(w) - 12), len(w))
    return w[:ende]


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
