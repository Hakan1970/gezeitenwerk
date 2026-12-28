"""Baut die Tondateien in src/render/ton. Nur nötig, wenn sich an Aufnahmen oder Menümusik etwas ändern soll.
Die Funksprüche baut tools/ton/schneiden.py, die Musik der Partien schneidet tools/ton/musik/schneiden.py.

  python3 -m venv v && v/bin/pip install mido numpy    (dazu ffmpeg, fluidsynth und fluid-soundfont-gm)
  v/bin/python tools/ton/bauen.py <Arbeitsordner> [effekte] [bewegung] [umgebung] [musik]

Der Arbeitsordner enthält roh/<Name>_<Versuch>.flac (Geräusche) oder .mp3 (Umgebung), alles von ElevenLabs, siehe quellen.md.
Geräusche, Bewegung und Umgebung liegen in getrennten Ordnern, also einzeln bauen.
"""
import json, os, random, re, subprocess, sys
import mido
import numpy as np

WORK = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '../../src/render/ton')
SR = 32000
rng = random.Random(904)


def lade(path, filt='', kanaele=1):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, *(['-af', filt] if filt else []), '-ac', str(kanaele), '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    x = np.frombuffer(raw, '<f4').copy()
    return x if kanaele == 1 else x.reshape(-1, kanaele)


def laut(x, ziel=0.3):
    """gleicht nach dem lautesten Moment (30 ms) an statt nach der Spitze, darüber fängt eine weiche Kante ab"""
    w = int(0.03 * SR)
    e = np.sqrt(np.convolve(x ** 2, np.ones(w) / w, 'same').max())
    x = x * (ziel / max(e, 1e-6))
    y = np.abs(x)
    return np.where(y < 0.6, x, np.sign(x) * (0.6 + 0.35 * np.tanh((y - 0.6) / 0.35))).astype('f4')


def roh(name, versuch, filt=''):
    # unter 35 Hz gibt kein Lautsprecher etwas wieder, es kostet nur Aussteuerung
    return lade(f'{WORK}/roh/{name}_{versuch}.flac', 'highpass=f=35' + (filt and ',' + filt))


def neu(name, versuch, dauer=9.0, ab=0.0, weich=False, filt=''):
    """Einzelklang: Stille davor und danach fällt weg. weich: schwillt an, sonst sitzt der Einsatz auf den Punkt."""
    x = roh(name, versuch, filt)[int(ab * SR):]
    w = int(0.01 * SR)
    e = np.sqrt((x[:len(x) // w * w].reshape(-1, w) ** 2).mean(1))
    da = np.nonzero(e > e.max() * (0.03 if weich else 0.12))[0]
    ende = (np.nonzero(e > e.max() * 0.03)[0][-1] + 6) * w
    vor = int((0.04 if weich else 0.006) * SR)
    x = x[max(da[0] * w - vor, 0):ende][:int(dauer * SR)].copy()
    k = int(min(0.5, len(x) / SR * 0.4) * SR)
    x[:vor] *= np.linspace(0, 1, vor)
    x[-k:] *= np.linspace(1, 0, k) ** 2
    return laut(x)


def bisher(name):
    """Klang aus der Zeit vor den ElevenLabs-Aufnahmen, der besser gefiel: unverändert aus der alten effekte.mp3 geschnitten"""
    return lade(f'{WORK}/roh/{name}_alt.flac')


def dazu(x, y, anteil):
    """zwei Klänge übereinander, y leiser"""
    z = np.zeros(max(len(x), len(y)), 'f4')
    z[:len(x)] += x
    z[:len(y)] += y * anteil
    return laut(z)


# Handylautsprecher geben tiefe Bässe nicht wieder: Schwere Schläge bekommen dort etwas weniger, damit der hörbare Teil lauter sein darf
TIEF = 'bass=g=-6:f=110'
RAND = 0.1  # Sekunden vor und hinter einer Schleife


def lauf(name, versuch, filt='', von=0.0, bis=30.0):
    """Dauerschleife. Davor steht ihr Ende, dahinter ihr Anfang: So bleibt die Naht glatt, auch wenn der Decoder alles etwas verschiebt."""
    return schleife(roh(name, versuch, filt)[int(von * SR):int(bis * SR)])


def schleife(x):
    k = int(0.4 * SR)
    n, t = len(x) - k, np.linspace(0, 1, k)
    y = x[:n].copy()
    y[:k] = x[:k] * np.sqrt(t) + x[n:] * np.sqrt(1 - t)
    y, r = laut(y, 0.25), int(RAND * SR)
    return np.concatenate([y[-r:], y, y[:r]])


SCHLEIFEN = {'raeder': 2, 'ketten': 1, 'rotor': 3, 'duese': 1, 'propeller': 1, 'drohne': 1, 'feuer': 1}
EFFEKTE = {
    # Handwaffen und leichte Waffen
    'gewehr1': lambda: neu('gewehr', 2, 0.6), 'gewehr2': lambda: neu('gewehr', 1, 0.6), 'gewehr3': lambda: neu('gewehr', 3, 0.6),
    'mg': lambda: neu('mg', 2, filt=TIEF), 'gedaempft': lambda: neu('gedaempft', 2, 0.35), 'scharf': lambda: neu('scharf', 1, 1.9), 'kanone': lambda: neu('kanone', 3, 0.9),
    'flak': lambda: bisher('flak'), 'flakburg': lambda: neu('flakburg', 2), 'bordkanone': lambda: neu('bordkanone', 2), 'flamme': lambda: neu('flamme', 1),
    # Raketen
    'rakete': lambda: dazu(neu('rakete', 2), neu('kleinrakete', 1), 0.4), 'kleinrakete': lambda: neu('kleinrakete', 3), 'jetrakete': lambda: neu('jetrakete', 3, 1.4), 'werfer': lambda: neu('werfer', 2, 1.1),
    # schwere Waffen
    'panzer1': lambda: neu('panzer', 1, 1.6), 'panzer2': lambda: neu('panzer', 4, 1.6), 'turm': lambda: neu('turm', 3), 'jaeger': lambda: neu('jaeger', 1),
    'bastion': lambda: neu('bastion', 2, filt=TIEF), 'haubitze': lambda: neu('haubitze', 2), 'belagerer': lambda: neu('belagerer', 1, 2.6, ab=0.9, filt=TIEF), 'moerser': lambda: neu('moerser', 3, filt=TIEF),
    'bohrer': lambda: neu('bohrer', 2, 0.7), 'schlacke': lambda: neu('schlacke', 2),
    # Einschläge
    'knall1': lambda: neu('knall', 1, filt=TIEF), 'knall2': lambda: neu('knall', 4, filt=TIEF), 'explosion1': lambda: neu('explosion', 1, filt=TIEF), 'explosion2': lambda: neu('explosion', 4, filt=TIEF), 'explosion3': lambda: neu('explosion', 3, filt=TIEF),
    'einsturz': lambda: neu('einsturz', 1), 'grollen': lambda: neu('grollen', 1, weich=True), 'prasseln': lambda: neu('prasseln', 1, weich=True),
    'blech1': lambda: neu('blech', 2), 'blech2': lambda: neu('blech', 4), 'blech3': lambda: neu('blech', 1), 'abpraller': lambda: neu('abpraller', 3), 'erde1': lambda: neu('erde', 2), 'erde2': lambda: neu('erde', 4, 0.3),
    # nach dem Schuss, Soldaten, Fahrzeuge
    'laden': lambda: neu('laden', 1), 'huelse1': lambda: neu('huelse', 1), 'huelse2': lambda: neu('huelse', 3), 'fall': lambda: neu('fall', 2), 'tor': lambda: neu('tor', 1, weich=True),
    # Bauen, Reparieren, Bergen
    'beginn': lambda: neu('beginn', 1), 'hydraulik': lambda: neu('hydraulik', 1, weich=True), 'schaufel': lambda: neu('schaufel', 1, weich=True), 'hammer': lambda: neu('hammer', 3), 'schweissen': lambda: neu('schweissen', 3, weich=True),
    'reparatur': lambda: neu('reparatur', 2), 'geborgen': lambda: neu('geborgen', 2), 'salz': lambda: neu('salz', 1, weich=True),
    # Kommandofähigkeiten und Superwaffen
    'aufklaerung': lambda: neu('aufklaerung', 2, 4.8, weich=True), 'versorgung': lambda: neu('versorgung', 1, weich=True), 'pfiff1': lambda: neu('pfiff', 2, weich=True), 'pfiff2': lambda: neu('pfiff', 4, weich=True),
    'bergung': lambda: neu('bergung', 1, weich=True), 'konvoi': lambda: neu('konvoi', 1, weich=True), 'stoer': lambda: neu('stoer', 3, 1.9), 'steinschlag': lambda: neu('steinschlag', 1, weich=True),
    'grubenbruch': lambda: neu('grubenbruch', 2, weich=True), 'frachtschwarm': lambda: neu('frachtschwarm', 1, weich=True), 'sirene': lambda: neu('sirene', 1, weich=True), 'knistern1': lambda: neu('knistern', 3, 0.5), 'knistern2': lambda: neu('knistern', 1, 0.6),
    # Signale
    'funk': lambda: neu('piep', 1, 0.4), 'alarm': lambda: neu('alarm', 1), 'fertig': lambda: neu('fertig', 1), 'einheit': lambda: neu('einheit', 1), 'erobert': lambda: neu('erobert', 1),
    'forschung': lambda: neu('forschung', 1), 'ziel': lambda: neu('ziel', 1), 'gescheitert': lambda: neu('gescheitert', 2),
    # Dauerschleifen
    **{n: (lambda n=n, v=v: lauf(n, v, HELL if n == 'ketten' else '')) for n, v in SCHLEIFEN.items()},
}


def sprite(datei, teile, rate, schleifen=SCHLEIFEN):
    """alles hintereinander in eine Datei, dazu ein Verzeichnis [Beginn, Dauer]"""
    pos, stueck, liste = 0, [], {}
    for name, x in teile:
        rand = RAND if name in schleifen else 0
        liste[name] = [round(pos / SR + rand, 4), round(len(x) / SR - 2 * rand, 4)]
        stueck += [x, np.zeros(int(0.08 * SR), 'f4')]
        pos += len(stueck[-2]) + len(stueck[-1])
    pcm = np.concatenate(stueck)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, f'{OUT}/{datei}.mp3'], input=pcm.astype('<f4').tobytes(), check=True)
    json.dump(liste, open(f'{OUT}/{datei}.json', 'w'), separators=(',', ':'))
    print(datei, f'{pos / SR:.1f} s', os.path.getsize(f'{OUT}/{datei}.mp3') // 1000, 'kB')


# ---- Bewegung: Schritte, Ketten, Türme, laufende Gebäude. Wie laut etwas ist, steht in src/render/bewegung.ts ----
def tritte(name, versuch, zahl=4, filt=''):
    """schneidet aus einer Laufaufnahme die kräftigsten einzelnen Tritte, alle gleich laut"""
    x, w = roh(name, versuch, filt), int(0.01 * SR)
    e = np.sqrt((x[:len(x) // w * w].reshape(-1, w) ** 2).mean(1))
    # ein Tritt beginnt, wo es nach einer leisen Stelle auf das Dreifache springt; der nächste kommt frühestens nach 0,2 s
    an = []
    for i in range(6, len(e) - 34):
        if e[i:i + 3].max() > max(e[i - 5:i - 1].mean() * 3, e.max() * 0.12) and (not an or i - an[-1] > 20): an.append(i)
    an = sorted(sorted(an, key=lambda i: -e[i:i + 5].max())[:zahl])
    assert len(an) == zahl, (name, len(an))
    aus = []
    for i in an:
        y = x[max((i - 1) * w, 0):(i + 31) * w].copy()
        k = int(0.12 * SR); y[:32] *= np.linspace(0, 1, 32); y[-k:] *= np.linspace(1, 0, k) ** 2
        aus.append(laut(y))
    return aus


# nimmt den Mulm zwischen 150 und 500 Hz heraus und hebt die Höhen; für Aufnahmen, die sonst dumpf klingen
HELL = 'equalizer=f=280:t=o:w=1.6:g=-8,treble=g=7:f=2500'


def schlaege(name, versuch, zahl, filt=''):
    """die kräftigsten einzelnen Schläge von Stahl auf Stahl aus einer Aufnahme"""
    x, w = roh(name, versuch, 'highpass=f=250' + (filt and ',' + filt)), int(0.005 * SR)
    e = np.sqrt((x[:len(x) // w * w].reshape(-1, w) ** 2).mean(1)); an = []
    for i in sorted(range(8, len(e) - 40), key=lambda i: -e[i] / (e[i - 8:i - 2].mean() + e.max() * 0.01)):
        if e[i] > e.max() * 0.04 and all(abs(i - j) > 25 for j in an): an.append(i)
        if len(an) == zahl: break
    aus = []
    for i in an:
        y = x[(i - 1) * w:(i + 39) * w].copy(); y[:24] *= np.linspace(0, 1, 24); y *= np.exp(-np.arange(len(y)) / SR * 14); y[-200:] *= np.linspace(1, 0, 200)
        aus.append(y / np.sqrt((y[:int(0.03 * SR)] ** 2).mean()))
    return aus


def kette(schlag, takt, bett, grund=0.5):
    """Laufende Kette: Glied für Glied schlägt Stahl auf Stahl, dazu das Grollen auf dem Boden. Alles läuft im Kreis, daher ohne Naht."""
    n, zufall = len(bett) - int(0.4 * SR), np.random.default_rng(7); y = np.zeros(n)
    glieder = round(n / SR * takt)
    for i in range(glieder):
        for links in (0, 1):  # beide Ketten, leicht gegeneinander versetzt
            z = schlag[zufall.integers(len(schlag))]; r = zufall.uniform(0.85, 1.15) * (0.94 if links else 1)
            z = np.interp(np.arange(0, len(z) - 1, r), np.arange(len(z)), z) * zufall.uniform(0.35, 1) * (1.4 if i % 4 == 0 else 1)
            at = int(((i + links * 0.43 + zufall.uniform(-0.09, 0.09)) / glieder) * n) % n
            np.add.at(y, (at + np.arange(len(z))) % n, z)
    b = bett.copy(); k = len(b) - n; t = np.linspace(0, 1, k)
    b[:k] = b[:k] * np.sqrt(t) + b[n:] * np.sqrt(1 - t); b = b[:n]
    y = y / np.sqrt((y ** 2).mean()) + b / np.sqrt((b ** 2).mean()) * grund
    y, r = laut(y.astype('f4'), 0.3), int(RAND * SR)
    return np.concatenate([y[-r:], y, y[:r]])


SCHRITTE = {'erde': lambda: tritte('kies', 1), 'schnee': lambda: tritte('schnee', 3, filt=HELL), 'stein': lambda: tritte('stein', 1, filt=HELL), 'sand': lambda: tritte('sandhell', 2)}
BEWEGT = {  # Dauerschleifen
    'kettenlauf': lambda: kette(schlaege('klirr', 1, 10) + schlaege('klirr', 2, 10), 8, roh('kettenlauf', 4, HELL), grund=0.55),
    'kettenschwer': lambda: kette(schlaege('klirrschwer', 2, 8) + schlaege('klirrschwer', 1, 6), 5, roh('kettenschwer', 4, HELL), grund=0.8),
    'turmdreh': lambda: lauf('turmdreh', 3), 'generator': lambda: lauf('genhell', 1), 'band': lambda: lauf('band', 1), 'halle': lambda: lauf('halle', 1), 'schmelze': lambda: lauf('schmelze', 2, HELL),
    'radar': lambda: lauf('radar', 2), 'mast': lambda: lauf('mast', 3), 'seilrad': lambda: lauf('seilrad', 2, HELL), 'zug': lambda: lauf('zug', 3, HELL),
}
# Salz rieselt viel leiser, als die Klappe schlägt: anheben, sonst bleibt nur der Schlag
RIESELN = 'acompressor=threshold=0.01:ratio=5:attack=3:release=120:makeup=6'
BEWEGUNG = {
    'quietsch1': lambda: neu('quietsch', 1, 1.6, ab=0.85, weich=True), 'quietsch2': lambda: neu('quietsch', 2, 1.3, ab=1.4, weich=True), 'quietsch3': lambda: neu('quietsch', 3, 1.4, ab=1.0, weich=True),
    'quietsch4': lambda: neu('quietsch', 4, 1.9, ab=0.6, weich=True), 'quietsch5': lambda: neu('quietschlauf', 2, 2.6, ab=2.3, weich=True, filt='highpass=f=350'),
    'ausruestung': lambda: neu('schnallen', 1), 'magazin': lambda: neu('magazin', 2),
    'anfahrkette': lambda: neu('ruck', 2, weich=True), 'anfahrrad': lambda: neu('anfahrrad', 3, weich=True, filt=TIEF), 'haltkette': lambda: neu('haltkette', 2, weich=True), 'haltrad': lambda: neu('haltrad', 3, weich=True),
    'rohr': lambda: neu('rohrhell', 1, weich=True), 'abbau': lambda: neu('abbau', 1, 1.8, weich=True, filt=RIESELN), 'kippen': lambda: neu('kippen', 1, weich=True, filt=RIESELN), 'luke': lambda: neu('luke', 3, filt=HELL), 'geruest': lambda: neu('geruest', 2, weich=True),
    'jetstart': lambda: neu('jetstart', 1, weich=True, filt=HELL), 'aufsetzen': lambda: neu('aufsetzen', 2, weich=True, filt=HELL), 'schirm': lambda: neu('schirm', 1, weich=True, filt=HELL),
    'stromaus': lambda: neu('stromaus', 3), 'stroman': lambda: neu('stroman', 1), 'lawine': lambda: neu('lawine', 2, weich=True, filt=TIEF + ',treble=g=5:f=2500'), 'eisbruch': lambda: neu('eisbruch', 2, filt=HELL),
}


def bewegung():
    teile = [(f'{n}{i + 1}', y) for n, f in SCHRITTE.items() for i, y in enumerate(f())]
    teile += [(n, f()) for n, f in BEWEGUNG.items()] + [(n, f()) for n, f in BEWEGT.items()]
    sprite('bewegung', teile, '80k', BEWEGT)


# ---- Umgebung: Dauerklänge je Landschaft, Tageszeit und Wetter, dazu einzelne Rufe und fernes Gefecht ----
def lautheit(x, ziel=-20.0):
    """gleicht die empfundene Lautheit (LUFS) an, damit die Pegel in umgebung.ts vergleichbar sind; Spitzen fängt eine weiche Kante ab"""
    k = x.shape[1] if x.ndim > 1 else 1
    aus = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(SR), '-ac', str(k), '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype('<f4').tobytes(), check=True, capture_output=True).stderr.decode()
    x = x * 10 ** ((ziel - float(re.findall(r'I:\s+(-?[\d.]+) LUFS', aus)[-1])) / 20)
    y = np.abs(x)
    return np.where(y < 0.6, x, np.sign(x) * (0.6 + 0.35 * np.tanh((y - 0.6) / 0.35))).astype('f4')


def bett(name, versuch, filt='highpass=f=45', kanaele=2):
    """nahtlose Schleife: das Ende wird in den Anfang geblendet"""
    x, k = lade(f'{WORK}/roh/{name}_{versuch}.mp3', filt, kanaele), int(0.4 * SR)
    n, t = len(x) - k, np.linspace(0, 1, k)
    if kanaele > 1: t = t[:, None]
    y = x[:n].copy()
    y[:k] = x[:k] * np.sqrt(t) + x[n:] * np.sqrt(1 - t)
    # die Naht dorthin drehen, wo sich der Klang gerade kaum bewegt
    schritt = np.abs(y[1:SR] - y[:SR - 1]).reshape(SR - 1, -1).max(1)
    return lautheit(np.roll(y, -(int(np.argmin(schritt)) + 1), 0))


def ruf(name, versuch, dauer=9.0, filt='highpass=f=45', vor=0.03):
    """Einzelklang: Stille davor und danach fällt weg, das Ende klingt aus"""
    x, w = lade(f'{WORK}/roh/{name}_{versuch}.mp3', filt), int(0.02 * SR)
    e = np.sqrt((x[:len(x) // w * w].reshape(-1, w) ** 2).mean(1))
    da = np.nonzero(e > e.max() * 0.015)[0]
    an = int(np.argmax(e > e.max() * 0.05))
    x = x[max(an * w - int(vor * SR), 0):(da[-1] + 8) * w][:int(dauer * SR)].copy()
    n, k = int(vor * SR), int(min(1.5, len(x) / SR * 0.4) * SR)
    x[:n] *= np.linspace(0, 1, n)
    x[-k:] *= np.linspace(1, 0, k) ** 2
    return lautheit(x)


# Zahl = gewählter Versuch. Was einen festen Platz auf der Karte hat, ist einkanalig.
BETTEN = {
    'hochebene': lambda: bett('hochebene', 2), 'wueste': lambda: bett('wueste', 1), 'schlucht': lambda: bett('schlucht', 1), 'schneewind': lambda: bett('schneewind', 2),
    'stadt': lambda: bett('stadt', 2), 'werk': lambda: bett('werk', 2), 'palmen': lambda: bett('palmen', 1, 'highpass=f=120'), 'nebel': lambda: bett('nebel', 3, 'highpass=f=90'), 'front': lambda: bett('front', 1),
    'schneesturm': lambda: bett('schneesturm', 2), 'pfeifen': lambda: bett('pfeifen', 3), 'sandwind': lambda: bett('sandwind', 1), 'sand': lambda: bett('sand', 1, 'highpass=f=1000'),
    'grillen': lambda: bett('grillen', 1, 'highpass=f=1500'), 'zikaden': lambda: bett('zikaden', 2, 'highpass=f=1200'), 'voegel': lambda: bett('voegel', 1, 'highpass=f=900'),
    'bach': lambda: bett('bach', 2, 'highpass=f=150', 1), 'foerder': lambda: bett('foerder', 3, 'highpass=f=70', 1), 'lager': lambda: bett('lager', 2, 'highpass=f=60', 1),
}
RAUSCHT = ('sand', 'zikaden')  # fast nur Höhen, klingt bei kleiner Datenrate verwaschen
RUFE = {
    'kraehe1': lambda: ruf('kraehe', 1), 'kraehe2': lambda: ruf('kraehe', 3), 'rabe': lambda: ruf('rabe', 1, 2.5), 'eule': lambda: ruf('eule', 1, 3.5, 'highpass=f=200'), 'hund': lambda: ruf('hund', 2, 3.0),
    'wolf': lambda: ruf('wolf', 2, 5.5), 'meise': lambda: ruf('meise', 2, filt='highpass=f=1500'), 'adler': lambda: ruf('adler', 1), 'schakal': lambda: ruf('schakal', 1, 4.0),
    'glocke': lambda: ruf('glocke', 1, 5.5), 'zug': lambda: ruf('zug', 1, 5.5), 'stahl': lambda: ruf('stahl', 1), 'kran': lambda: ruf('kran', 2, 5.0), 'blechdach': lambda: ruf('blechdach', 1),
    'geroell': lambda: ruf('geroell', 3), 'eis': lambda: ruf('eis', 3), 'boe': lambda: ruf('boe', 2, vor=0.3),
    'artillerie1': lambda: ruf('artillerie', 1, 6.0), 'artillerie2': lambda: ruf('artillerie', 2, 6.0), 'artillerie3': lambda: ruf('artillerie', 4, 6.0), 'salve': lambda: ruf('salve', 1, 5.0),
    'mgfern': lambda: ruf('mgfern', 3, 3.0), 'jetfern': lambda: ruf('jetfern', 1, 8.0, vor=0.3), 'helifern': lambda: ruf('helifern', 2, 8.0, vor=0.5),
}


def umgebung():
    """Dauerklänge laufen im Spiel zwischen 0,1 s und 0,1 s + Länge. Weil hinter der Länge der Anfang noch einmal steht,
    ist die Naht unabhängig davon, wie viel Stille der Decoder davorsetzt."""
    os.makedirs(f'{OUT}/umgebung', exist_ok=True); laenge = {}
    for name, f in BETTEN.items():
        x = f(); laenge[name] = round(len(x) / SR, 4)
        k = 1 if x.ndim == 1 else 2
        y = np.concatenate([x, x[:int(0.4 * SR)]])
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(k), '-i', '-', '-c:a', 'libmp3lame', '-b:a', '56k' if k == 1 else '128k' if name in RAUSCHT else '80k', f'{OUT}/umgebung/{name}.mp3'], input=y.astype('<f4').tobytes(), check=True)
    json.dump(laenge, open(f'{OUT}/umgebung/laenge.json', 'w'), separators=(',', ':'))
    sprite('umgebung/rufe', ((n, f()) for n, f in RUFE.items()), '56k')


# ---- Menümusik (die Musik der Partien schneidet musik/schneiden.py): eigenes Stück, gespielt vom Orchester des General-MIDI-Klangsatzes ----
STREICHER, CELLO, BASS, HORN, CHOR, PAUKE, HARFE = 48, 42, 43, 60, 52, 47, 46


class Stueck:
    def __init__(self, bpm):
        self.bpm, self.ev, self.kan = bpm, [], {}

    def note(self, inst, t, dauer, hoehe, vel):
        k = 9 if inst == 'drum' else self.kan.setdefault(inst, [c for c in range(16) if c != 9][len(self.kan)])
        t += rng.uniform(0, 0.012)
        self.ev += [(max(t, 0), 1, k, hoehe, min(int(vel * rng.uniform(0.92, 1.06)), 127)), (t + dauer, 0, k, hoehe, 0)]

    def schreibe(self, datei, schlaege, rate='72k'):
        m = mido.MidiFile(ticks_per_beat=480)
        tr = mido.MidiTrack(); m.tracks.append(tr)
        tr.append(mido.MetaMessage('set_tempo', tempo=mido.bpm2tempo(self.bpm)))
        for inst, k in self.kan.items():
            tr.append(mido.Message('program_change', channel=k, program=inst)); tr.append(mido.Message('control_change', channel=k, control=91, value=70))
        jetzt = 0
        for t, an, k, h, v in sorted(self.ev):
            tick = round(t * 480)
            tr.append(mido.Message('note_on' if an else 'note_off', channel=k, note=h, velocity=v, time=tick - jetzt)); jetzt = tick
        m.save(f'{WORK}/m.mid')
        subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.6', '-R', '1', '-F', f'{WORK}/m.wav', '-r', '44100', '/usr/share/sounds/sf2/FluidR3_GM.sf2', f'{WORK}/m.mid'], check=True, capture_output=True)
        # Schleife: der Ausklang nach dem letzten Takt wird auf den Anfang gelegt
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{WORK}/m.wav', '-ac', '2', '-ar', '44100', '-f', 'f32le', '-'], check=True, capture_output=True).stdout
        x = np.frombuffer(raw, '<f4').reshape(-1, 2).copy(); n = int(schlaege * 60 / self.bpm * 44100)
        y, rest = x[:n].copy(), x[n:n + 4 * 44100]; y[:len(rest)] += rest
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', '44100', '-ac', '2', '-i', '-', '-af', 'loudnorm=I=-18:TP=-2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', rate, f'{OUT}/{datei}.mp3'], input=y.astype('<f4').tobytes(), check=True)
        print(datei, f'{n / 44100:.0f} s', os.path.getsize(f'{OUT}/{datei}.mp3') // 1000, 'kB')


def akkord(wurzel, moll=True):
    return [wurzel, wurzel + (3 if moll else 4), wurzel + 7]


def musik():
    # Menü: getragen, d-Moll, Hornthema über Streichern
    s = Stueck(66)
    folge = [(50, 1), (46, 0), (41, 0), (48, 0), (50, 1), (43, 1), (46, 0), (45, 0)]
    thema = [[(0, 2, 62), (2, 1, 65), (3, 1, 69)], [(0, 3, 70), (3, 1, 69)], [(0, 2, 65), (2, 2, 60)], [(0, 3, 64), (3, 1, 62)],
             [(0, 2, 62), (2, 1, 65), (3, 1, 69)], [(0, 2, 74), (2, 2, 70)], [(0, 2, 69), (2, 1, 67), (3, 1, 65)], [(0, 4, 64)]]
    for rund in range(3):
        for i, (w, moll) in enumerate(folge):
            t = (rund * 8 + i) * 4
            for h in akkord(w + 12, moll): s.note(STREICHER, t, 4, h, 48 + rund * 9)
            s.note(BASS, t, 4, w - 12, 62)
            s.note(CELLO, t, 3.8, w, 50 + rund * 6)
            if rund: [s.note(HORN, t + a, d * 0.96, h, 60 + rund * 10) for a, d, h in thema[i]]
            else: [s.note(HARFE, t + k * 0.5, 1.5, akkord(w + 12, moll)[k % 3] + 12 * (k // 3 % 2), 46) for k in range(8)]
            if rund == 2:
                for h in akkord(w + 12, moll)[:2]: s.note(CHOR, t, 4, h, 52)
                for k in (0, 2.5, 3): s.note('drum', t + k, 0.5, 41, 58)
            s.note(PAUKE, t, 1, 38 if w in (50, 46) else 41, 52 + rund * 12)
    s.schreibe('menue', 96)


os.makedirs(OUT, exist_ok=True)
NUR = sys.argv[2:]  # z. B. nur 'umgebung'
if not NUR or 'effekte' in NUR: sprite('effekte', ((n, f()) for n, f in EFFEKTE.items()), '80k')
if not NUR or 'bewegung' in NUR: bewegung()
if not NUR or 'umgebung' in NUR: umgebung()
if not NUR or 'musik' in NUR: musik()
