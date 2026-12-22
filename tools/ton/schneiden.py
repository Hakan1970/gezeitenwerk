"""Schneidet die Aufnahmen von ElevenLabs in einzelne Funksprüche und packt sie je Volk in src/render/ton/stimmen-<volk>.

  pip install numpy faster-whisper    (dazu ffmpeg)
  python tools/ton/schneiden.py <Ordner>

Der Ordner enthält die Aufnahmen und aufnahmen.json: {"datei.mp3": ["varnholt", ["laster_wahl1", "laster_salz1", ...]]}.
Die Schlüssel stehen in der gesprochenen Reihenfolge. Eine Spracherkennung ordnet die Stücke zwischen den Pausen
den Sätzen zu und meldet, was undeutlich klingt. Spätere Dateien ersetzen frühere Fassungen desselben Spruchs.
"""
import difflib, json, os, re, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel
from funksprueche import SPRUECHE, zeilen

ORDNER = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/render/ton')
SR = 32000
FUNK = 'highpass=f=300,lowpass=f=3800,acompressor=threshold=-20dB:ratio=4:makeup=4'
TEXTE = {v: {k: t for r in SPRUECHE[v] for k, t in zeilen(v, r)} for v in SPRUECHE}
ohr = WhisperModel('small', compute_type='int8', cpu_threads=4)
glatt = lambda t: re.sub('[^a-zäöüß]', '', t.lower())
gleich = lambda a, b: difflib.SequenceMatcher(None, glatt(a), glatt(b)).ratio()


def lade(path, rate, filt='anull'):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', filt, '-ac', '1', '-ar', str(rate), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<f4').copy()


def stuecke(x, rate, luecke=0.22):
    """[Beginn, Ende] in Sekunden aller Abschnitte zwischen Pausen"""
    n = int(rate * 0.01)
    e = np.sqrt(np.mean(x[:len(x) // n * n].reshape(-1, n) ** 2, axis=1))
    an = np.flatnonzero(e > max(np.percentile(e, 95) * 0.04, 1e-4))
    grenzen = np.flatnonzero(np.diff(an) > luecke * 100)
    return [(an[a] * 0.01, an[b] * 0.01 + 0.01) for a, b in zip([0, *grenzen + 1], [*grenzen, len(an) - 1])]


def hoere(x16):
    x16 = np.concatenate([np.zeros(4000, 'f4'), x16, np.zeros(6000, 'f4')])
    return ' '.join(s.text for s in ohr.transcribe(x16, language='de', beam_size=1, condition_on_previous_text=False)[0])


def zuordnen(texte, gehoert):
    """Teilt die Stücke der Reihe nach auf die Sätze auf, so dass die Texte am besten passen"""
    n, m = len(texte), len(gehoert)
    best = np.full((n + 1, m + 1), -1e9); best[0, 0] = 0; woher = {}
    for i in range(n):
        for j in range(i, m):
            if best[i, j] < -1e8: continue
            for k in range(j + 1, min(j + 5, m) + 1):
                g = best[i, j] + gleich(texte[i], ' '.join(gehoert[j:k])) + 0.001 * (j - k)
                if g > best[i + 1, k]: best[i + 1, k] = g; woher[i + 1, k] = j
    if best[n, m] < -1e8: raise SystemExit(f'{m} Stücke für {n} Sätze: Pausen fehlen')
    teile, k = [], m
    for i in range(n, 0, -1): teile.insert(0, (woher[i, k], k)); k = woher[i, k]
    return teile


fertig = {v: {} for v in SPRUECHE}
for datei, (volk, keys) in json.load(open(f'{ORDNER}/aufnahmen.json')).items():
    x16, x = lade(f'{ORDNER}/{datei}', 16000), lade(f'{ORDNER}/{datei}', SR, FUNK)
    st = stuecke(x16, 16000)
    gehoert = [hoere(x16[int(a * 16000):int(b * 16000)]) for a, b in st]
    for key, (j, k) in zip(keys, zuordnen([TEXTE[volk][k] for k in keys], gehoert)):
        g = gleich(TEXTE[volk][key], ' '.join(gehoert[j:k]))
        if g < 0.8: print(f'prüfen ({g:.2f}) {volk} {key}: „{TEXTE[volk][key]}“ gehört: „{" ".join(gehoert[j:k]).strip()}“')
        y = x[int(max(st[j][0] - 0.04, 0) * SR):int((st[k - 1][1] + 0.08) * SR)]
        # gleiche Lautheit für alle, Spitzen weich begrenzt; Ein- und Ausblenden gegen Knacken
        y = np.tanh(y / max(np.sqrt(np.mean(y ** 2)), 1e-5) * 0.2) * 0.9
        r = min(int(0.015 * SR), len(y) // 4); y[:r] *= np.linspace(0, 1, r); y[-r:] *= np.linspace(1, 0, r)
        fertig[volk][key] = y

for volk, alle in fertig.items():
    fehlt = [k for k in TEXTE[volk] if k not in alle]
    if fehlt: print(f'{volk}: {len(fehlt)} Sprüche fehlen noch: {", ".join(fehlt[:6])}'); continue
    pos, teile, liste = 0, [], {}
    for key in TEXTE[volk]:
        y = alle[key]; liste[key] = [round(pos / SR, 3), round(len(y) / SR, 3)]
        teile += [y, np.zeros(int(0.08 * SR), 'f4')]; pos += len(y) + len(teile[-1])
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', f'{OUT}/stimmen-{volk}.mp3'], input=np.concatenate(teile).astype('<f4').tobytes(), check=True)
    json.dump(liste, open(f'{OUT}/stimmen-{volk}.json', 'w'), separators=(',', ':'))
    print(volk, len(liste), 'Sprüche', f'{pos / SR:.0f} s', os.path.getsize(f'{OUT}/stimmen-{volk}.mp3') // 1000, 'kB')
