"""Schneidet die Rohaufnahmen der Geschichte in einzelne Zeilen und packt sie je Mission nach src/render/ton/geschichte.

  pip install numpy faster-whisper    (dazu ffmpeg)
  python tools/ton/geschichte_schneiden.py <Ordner> [--nur-pruefen]

Ein Paket <mission>.bin besteht aus aneinandergehängten MP3-Dateien, je Zeile eine; geschichte.json nennt
je Zeile [Beginn, Länge in Byte, Dauer in Sekunden]. So lädt das Spiel nur die laufende Mission und
entpackt immer nur den Satz, der gerade dran ist.
"""
import json, os, re, subprocess, sys
import numpy as np
from geschichte import sprechbar, zeilen_alle
from schnitt import SR, gleich, hoere, lade, leiseste, rand, funkgeraet, zuordnen, FUNK

ORDNER = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/render/ton/geschichte')
KLAR = 'highpass=f=85,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=2'
# In Zwischensequenzen und Besprechungen steht man beieinander, außer hier: über Funk, am Feldtelefon oder vom Band
AUCH_FUNK = ('Zug 904. Die Lampen', 'Am Haltepunkt 47 lädt', 'Der Strom ist da', 'Hier ', 'Ich sitze hier und halte', 'Aufzeichnung, neunter', 'Sie haben gerade einen Krieg', 'Alle Blockwerke laden',
             'Grat? Grat', 'Und hier Rusk', 'Zug 904, Meldung', 'Tag 30, zwanzig Uhr')
ZU_LANG = 1.16  # so viel schneller darf eine Zeile werden, damit sie in ihre Szene passt


def ist_funk(z):
    return z['falsch'] or z['wo'] == 'funk' or z['wo'] != 'erzaehler' and z['text'].startswith(AUCH_FUNK)


def klar(y):
    """gleiche Lautheit für alle, Spitzen weich begrenzt"""
    y = y / max(np.sqrt(np.mean(y ** 2)), 1e-5) * 0.13
    y = np.tanh(y * 1.1) / 1.1
    n = int(0.01 * SR); y[:n] *= np.linspace(0, 1, n); y[-n * 3:] *= np.linspace(1, 0, n * 3)
    return y.astype('f4')


def woerter_von(datei, x16):
    """Hören dauert, das Ergebnis liegt deshalb neben der Aufnahme"""
    f = f'{ORDNER}/gehoert/{datei[:-4]}.json'
    if not os.path.exists(f):
        os.makedirs(os.path.dirname(f), exist_ok=True); w = hoere(x16); json.dump(w, open(f, 'w'), ensure_ascii=False, default=float)
    return json.load(open(f))


def mp3(y, tempo=1.0):
    f = ['-af', f'atempo={tempo:.3f}'] if tempo > 1 else []
    return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', *f, '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '40k', '-map_metadata', '-1', '-id3v2_version', '0', '-write_xing', '0', '-f', 'mp3', '-'],
                          input=y.astype('<f4').tobytes(), check=True, capture_output=True).stdout


if __name__ == '__main__':
    nach_id = {z['id']: z for z in zeilen_alle}
    fertig = {}
    for datei, (wer, ids) in json.load(open(f'{ORDNER}/geschichte.json')).items():
        ids_da = [i for i in ids if i in nach_id]
        if ids_da != ids: print(f'{datei}: {len(ids) - len(ids_da)} Zeilen haben inzwischen einen anderen Text, Aufnahme übersprungen'); continue
        texte = [sprechbar(nach_id[i]['text']) for i in ids]
        x16 = lade(f'{ORDNER}/{datei}', 16000); woerter = woerter_von(datei, x16); teile = zuordnen(texte, woerter)
        schnitt = [0, *(leiseste(x16, woerter[k - 1][2], woerter[k][1]) for _, k in teile[:-1]), len(x16) / 16000]
        roh = {f: lade(f'{ORDNER}/{datei}', SR, f) for f in (FUNK, KLAR)}
        for n, (i, (j, k)) in enumerate(zip(ids, teile)):
            z = nach_id[i]; gehoert = ''.join(w[0] for w in woerter[j:k]).strip(); g = gleich(texte[n], gehoert)
            if g < 0.88: print(f'prüfen ({g:.2f}) {datei} {i}: „{texte[n]}“ gehört: „{gehoert}“')
            y = rand(roh[FUNK if ist_funk(z) else KLAR][int(schnitt[n] * SR):int(schnitt[n + 1] * SR)])
            # das übersteuerte Funkgerät klingt bei gleichem Pegel lauter als eine klare Stimme
            fertig[i] = funkgeraet(y, n) * 0.55 if ist_funk(z) else klar(y)
    fehlt = [z for z in zeilen_alle if z['id'] not in fertig]
    if fehlt: print(len(fehlt), 'Zeilen ohne Aufnahme, erste:', fehlt[0]['sprecher'], fehlt[0]['text'][:50])
    pakete = {}
    for z in zeilen_alle:
        if z['id'] not in fertig: continue
        y = fertig[z['id']]; dauer = len(y) / SR; tempo = 1.0
        if z.get('platz') and dauer > z['platz'] - 0.15:
            tempo = dauer / (z['platz'] - 0.15)
            print(f'{"ZU LANG" if tempo > ZU_LANG else "gerafft"} {z["paket"]} {tempo:.2f}: {dauer:.1f} s in {z["platz"]} s, „{z["text"]}“'); tempo = min(tempo, ZU_LANG)
        pakete.setdefault(z['paket'], []).append((z['id'], y, tempo))
    if '--nur-pruefen' in sys.argv: sys.exit()
    os.makedirs(OUT, exist_ok=True); liste = {}
    for paket, teile in pakete.items():
        pos, daten, eintrag = 0, b'', {}
        for i, y, tempo in teile:
            b = mp3(y, tempo); eintrag[i] = [pos, len(b), round(len(y) / SR / tempo, 2)]; daten += b; pos += len(b)
        open(f'{OUT}/{paket}.bin', 'wb').write(daten); liste[paket] = eintrag
        print(f'{paket:16} {len(teile):3} Zeilen {sum(e[2] for e in eintrag.values()):5.0f} s {len(daten) // 1000:5} kB')
    json.dump(liste, open(f'{OUT}/geschichte.json', 'w'), separators=(',', ':'))
