"""Baut die Musik eines Volks:  python tools/ton/musik/bauen.py halmark [teil ...]
Jedes Volk hat eine Datei halmark.py, varnholt.py, thalvor.py mit einer Liste TEILE aus Funktionen, die je einen Teil liefern."""
import importlib, json, os, sys
import numpy as np, pyloudnorm
from concurrent.futures import ProcessPoolExecutor
import klang
OUT = os.environ.get('MUSIK_AUS') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../src/render/ton/musik')

def baue(volk, name):
    teil = next(f for f in importlib.import_module(volk).TEILE if f.__name__ == name)()
    teil.name = name
    info, pfad, y = klang.schreibe(teil, OUT, volk)
    sr = klang.AUS; n = int(info['takt'] * info['takte'] * sr); k = y[:n]
    f = np.fft.rfftfreq(n, 1 / sr); p = (np.abs(np.fft.rfft(k.mean(1))) ** 2); ges = p.sum()
    anteil = ' '.join(f'{b}:{100 * p[(f >= a) & (f < c)].sum() / ges:.0f}%' for b, a, c in (('tief', 0, 120), ('bass', 120, 300), ('mitte', 300, 2000), ('hoch', 2000, 16000)))
    korr = np.corrcoef(k[:, 0], k[:, 1])[0, 1]
    verlauf = ' '.join(f'{20 * np.log10(np.sqrt((q ** 2).mean()) + 1e-9):.0f}' for q in np.array_split(k, max(info['takte'] // 2, 1)))
    text = (f"{volk}-{name}: {n / sr:.1f} s, {os.path.getsize(pfad) // 1000} kB, {pyloudnorm.Meter(sr).integrated_loudness(k):.1f} LUFS, Spitze {np.abs(y).max():.2f}, L/R {korr:.2f}\n"
            f"   Farbe {anteil}\n   Pegel je 2 Takte: {verlauf}\n   Spuren: " + ', '.join(f'{a} {b:.0f}' for a, b in sorted(teil.pegel.items(), key=lambda q: -q[1])))
    for (a, b, art), z in list(teil.warnungen().items()): text += f'\n   {art} {a}/{b}: {len(z)}x, z. B. Schlag {z[:4]}'
    return name, info, text

if __name__ == '__main__':
    volk, nur = sys.argv[1], sys.argv[2:]
    os.makedirs(OUT, exist_ok=True)
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    alle = [f.__name__ for f in importlib.import_module(volk).TEILE]; ziel = f'{OUT}/{volk}.json'
    liste = json.load(open(ziel)) if os.path.exists(ziel) else {}
    with ProcessPoolExecutor(int(os.environ.get('KERNE', 2))) as ex:
        for name, info, text in ex.map(baue, *zip(*[(volk, n) for n in alle if not nur or n in nur])): liste[name] = info; print(text, flush=True)
    json.dump({n: liste[n] for n in alle if n in liste}, open(ziel, 'w'), separators=(',', ':'))
