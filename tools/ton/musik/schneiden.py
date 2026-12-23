"""Schneidet die Musik der Partien aus den Aufnahmen von ElevenLabs:  python tools/ton/musik/schneiden.py <Ordner mit den Aufnahmen> [Volk ...]

Jede Aufnahme hält ihr Tempo taktgenau, deshalb reicht je Teil: Aufnahme, erster Takt, letzter Takt (nicht mehr dabei).
Die Lautstärke je Lage gibt LAUT vor, denn die Aufnahmen sind von sich aus überall fast gleich laut.
Der Auftakt ist ein eigenes Stück Trommelwirbel und wird nur übernommen (siehe quellen.md)."""
import json, os, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np, pyloudnorm
from scipy.signal import fftconvolve, lfilter

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../src/render/ton/musik')
SR = 32000
VORLAUF = 0.15      # Sekunden zwischen Startmarke und erstem Schlag, wie in src/render/musik.ts
ANLAUF = 0.003      # so viel früher sitzt der Schnitt, damit der Anschlag ganz bleibt
NACHKLANG = 1.4     # so lange klingt der Raum unter dem nächsten Teil aus
LAUT = dict(ruhe=-21.4, spannung=-18.9, kampf=-16, krise=-15.4, triumph=-15.6, sieg=-16, niederlage=-19)   # LUFS

# Teil: (Aufnahme, von Takt, bis Takt)
SCHNITT = dict(
    halmark=dict(bpm=120, teile=dict(
        ruhe1=('probe', 1, 12), ruhe2=('ruhig', 20, 32), ruhe3=('ruhig', 32, 44), ruhe4=('probe', 12, 24),
        spannung1=('probe', 24, 40), spannung2=('ruhig', 52, 68), spannung3=('ruhig', 68, 84),
        kampf1=('probe', 40, 56), kampf2=('hart', 0, 20), kampf3=('hart', 20, 40), kampf4=('hart', 40, 56),
        krise1=('probe', 56, 68), krise2=('hart', 56, 72), triumph1=('hart', 72, 88))),
    varnholt=dict(bpm=104, teile=dict(
        ruhe1=('probe', 0, 15), ruhe2=('ruhig', 1, 17), ruhe3=('ruhig', 17, 33), ruhe4=('ruhig', 33, 48),
        spannung1=('probe', 15, 31), spannung2=('ruhig', 48, 60), spannung3=('ruhig', 60, 74),
        kampf1=('probe', 31, 47), kampf2=('hart', 0, 16), kampf3=('hart', 16, 32), kampf4=('hart', 32, 48),
        krise1=('probe', 47, 58), krise2=('hart', 48, 64), triumph1=('hart', 64, 80))),
    thalvor=dict(bpm=140, teile=dict(
        ruhe1=('probe', 0, 24), ruhe2=('ruhig', 0, 24), ruhe3=('ruhig', 24, 40), ruhe4=('ruhig', 40, 56),
        spannung1=('probe', 24, 40), spannung2=('ruhig', 64, 80), spannung3=('ruhig', 80, 96),
        kampf1=('probe', 43, 59), kampf2=('hart', 0, 20), kampf3=('hart', 20, 42), kampf4=('hart', 46, 62),
        krise1=('probe', 59, 78), krise2=('hart', 64, 84), triumph1=('hart', 84, 104))))
# erster Schlag in Sekunden, gemessen; sonst gleich am Anfang
ERSTER = {'varnholt-probe': 0.14, 'thalvor-probe': 0.216}
# Schlussstücke enden von selbst; dieses hört vor seinem dritten Schlag auf, sonst dauerte es 38 Sekunden
SCHLUSS = {'varnholt-niederlage': 20.3}

def lies(pfad):
    roh = subprocess.run(['ffmpeg', '-v', 'error', '-i', pfad, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(roh, '<f4').reshape(-1, 2).astype(float)

def dach(x, hoch=0.93):
    """Spitzen sanft begrenzen"""
    s = np.abs(x).max(1); w = 256
    m = np.pad(s, (0, -len(s) % w)).reshape(-1, w).max(1); m = np.maximum(np.maximum(m, np.roll(m, 1)), np.roll(m, -1)); g = np.minimum(1, hoch / np.maximum(m, 1e-9))
    for i in range(1, len(g)): g[i] = min(g[i], g[i - 1] + 0.02)
    for i in range(len(g) - 2, -1, -1): g[i] = min(g[i], g[i + 1] + 0.12)
    return np.clip(x * np.interp(np.arange(len(s)), np.arange(len(g)) * w + w / 2, g)[:, None], -hoch, hoch)

def hall(x):
    """Nachklang hinter dem letzten Takt. Die Aufnahme selbst weiterlaufen zu lassen ginge nicht: Dort käme schon ihr nächster Schlag."""
    n = int(NACHKLANG * SR); t = np.arange(n) / SR
    raum = np.random.default_rng(7).standard_normal((n, 2)) * (10 ** (-3 * t / 1.1) * np.minimum(t / .02, 1))[:, None]
    raum = lfilter([.25], [1, -.75], raum, axis=0); raum /= np.sqrt((raum ** 2).sum(0))
    return fftconvolve(x[-n:], raum, axes=0)[n:n + n] * .35 * (1 - t[:n - 1, None] / NACHKLANG)

def schreibe(name, x, lage):
    """MP3 mit Startmarke: ein kurzer Knack, genau VORLAUF Sekunden später beginnt der erste Schlag"""
    x = dach(x * 10 ** ((LAUT[lage] - pyloudnorm.Meter(SR).integrated_loudness(x)) / 20))
    kopf = np.zeros((int((VORLAUF + .03) * SR), 2)); i = int(.03 * SR); kopf[i - 6:i + 7] = (.9 * np.hanning(13))[:, None]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', '-map_metadata', '-1', f'{OUT}/{name}.mp3'],
                   input=np.concatenate([kopf, x]).astype('<f4').tobytes(), check=True)
    return x

def baue(ordner, volk):
    bpm, teile = SCHNITT[volk]['bpm'], SCHNITT[volk]['teile']; takt = 240 / bpm; liste, text, band = {}, [], {}
    def merke(name, x, takte): liste[name] = {'takt': round(takt, 5), 'takte': takte}; text.append(f'{volk}-{name}: {takte} Takte, {takte * takt:.1f} s, Spitze {np.abs(x).max():.2f}')
    for name, (art, a, b) in teile.items():
        if art not in band: band[art] = lies(f'{ordner}/{volk}-{art}.mp3')
        i, n = int((ERSTER.get(f'{volk}-{art}', 0) - ANLAUF + a * takt) * SR), int((b - a) * takt * SR); auf, zu = int(.004 * SR), int(.012 * SR)
        x = np.pad(band[art], ((max(-i, 0), 0), (0, 0)))[max(i, 0):max(i, 0) + n].copy(); assert len(x) == n, f'{volk}-{name}: Aufnahme zu kurz'
        x[:auf] *= np.linspace(0, 1, auf)[:, None]; x[-zu:] *= np.linspace(1, 0, zu)[:, None]
        x = np.concatenate([x, hall(x)])
        merke(name, schreibe(f'{volk}-{name}', x, name.rstrip('0123456789')), b - a)
    for name in ('sieg', 'niederlage'):
        x = lies(f'{ordner}/{volk}-{name}.mp3'); s = np.abs(x).max(1); i = max(int(np.argmax(s > .03)) - int(ANLAUF * SR), 0)
        x = x[i:]; s = s[i:]; n = int(len(s) - np.argmax(s[::-1] > .004)); ende = SCHLUSS.get(f'{volk}-{name}')
        if ende: n = min(n, int(ende * SR))
        x = x[:n].copy(); r = SR // 2; x[-r:] *= np.cos(np.linspace(0, np.pi / 2, r))[:, None]
        merke(name, schreibe(f'{volk}-{name}', x, name), int(np.ceil(n / SR / takt)))
    alt = json.load(open(f'{OUT}/{volk}.json')); liste['auftakt'] = alt['auftakt']
    json.dump(liste, open(f'{OUT}/{volk}.json', 'w'), separators=(',', ':'))
    return '\n'.join(text)

if __name__ == '__main__':
    ordner, wer = sys.argv[1], sys.argv[2:] or list(SCHNITT)
    with ProcessPoolExecutor(3) as ex: print('\n'.join(ex.map(baue, [ordner] * len(wer), wer)))
