"""Schneidet die Aufnahmen von ElevenLabs in einzelne Funksprüche und packt sie je Volk in src/render/ton/stimmen-<volk>.

  pip install numpy faster-whisper    (dazu ffmpeg)
  python tools/ton/schneiden.py <Ordner> [Volk ...]    (ohne Volk alle; --teil packt auch unvollständige Völker, zum Probehören)

Der Ordner enthält die Aufnahmen und aufnahmen.json: {"datei.mp3": ["varnholt", ["laster_wahl1", "laster_salz1", ...]]}.
Die Schlüssel stehen in der gesprochenen Reihenfolge. Eine Spracherkennung ordnet die gehörten Wörter
den Sätzen zu und meldet, was undeutlich klingt. Spätere Dateien ersetzen frühere Fassungen desselben Spruchs.
"""
import json, os, subprocess, sys
import numpy as np
from funksprueche import SPRUECHE, zeilen
from schnitt import FUNK, SR, funkgeraet, gehoert, gleich, lade, leiseste, rand, zuordnen

ORDNER = sys.argv[1]
VOELKER = [v for v in SPRUECHE if v in sys.argv] or list(SPRUECHE)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/render/ton')
TEXTE = {v: {k: t for r in SPRUECHE[v] for k, t in zeilen(v, r)} for v in SPRUECHE}


fertig = {v: {} for v in VOELKER}
for datei, (volk, keys) in json.load(open(f'{ORDNER}/aufnahmen.json')).items():
    if volk not in fertig: continue
    x16, x = lade(f'{ORDNER}/{datei}', 16000), lade(f'{ORDNER}/{datei}', SR, FUNK)
    woerter = gehoert(ORDNER, datei); teile = zuordnen([TEXTE[volk][k] for k in keys], woerter)
    schnitt = [0, *(leiseste(x16, woerter[k - 1][2], woerter[k][1]) for _, k in teile[:-1]), len(x16) / 16000]
    for i, (key, (j, k)) in enumerate(zip(keys, teile)):
        wort = ''.join(w[0] for w in woerter[j:k]).strip()
        g = gleich(TEXTE[volk][key], wort)
        if g < 0.85: print(f'prüfen ({g:.2f}) {volk} {key}: „{TEXTE[volk][key]}“ gehört: „{wort}“')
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
