"""Baut die Tondateien in src/render/ton. Nur nötig, wenn sich an Aufnahmen, Funksprüchen oder Menümusik etwas ändern soll.
Die Musik der Partien baut tools/ton/musik/bauen.py.

  python3 -m venv v && v/bin/pip install piper-tts mido numpy    (dazu ffmpeg, fluidsynth und fluid-soundfont-gm)
  v/bin/python tools/ton/bauen.py <Arbeitsordner> [effekte] [stimmen] [umgebung] [musik]

Der Arbeitsordner enthält clips/<Nummer>.wav (Freesound-Nummern, siehe quellen.md) dazu die Piper-Stimmen
stimme.onnx (de_DE-thorsten_emotional-medium) und kerstin.onnx (de_DE-kerstin-low), jeweils mit .onnx.json.
"""
import hashlib, difflib, json, os, random, re, subprocess, sys, wave
import mido
import numpy as np

WORK = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '../../src/render/ton')
SR = 32000
rng = random.Random(904)


def lade(path, filt=''):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, *(['-af', filt] if filt else []), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, '<f4').copy()


def norm(x, peak=0.9):
    return x * (peak / max(np.abs(x).max(), 1e-6))


def clip(nr, start, dur, filt='', out=0.35, vor=0.012):
    """Ausschnitt ab dem ersten lauten Punkt nach start; blendet am Ende aus"""
    x = lade(f'{WORK}/clips/{nr}.wav', filt)[int(start * SR):]
    on = int(np.argmax(np.abs(x) > np.abs(x[:int(max(dur, 0.6) * SR)]).max() * 0.25))
    x = x[max(on - int(vor * SR), 0):][:int(dur * SR)]
    n, k = int(vor * SR), int(min(out, dur * 0.7) * SR)
    x[:n] *= np.linspace(0, 1, n)
    x[-k:] *= np.linspace(1, 0, k) ** 2
    return norm(x)


def schleife(nr, start, dur, filt=''):
    """nahtlose Schleife: das Ende wird in den Anfang geblendet"""
    x, n, k = lade(f'{WORK}/clips/{nr}.wav', filt)[int(start * SR):], int(dur * SR), int(0.4 * SR)
    x = x[:n + k]
    t = np.linspace(0, 1, k)
    y = x[:n].copy()
    y[:k] = x[:k] * np.sqrt(t) + x[n:n + k] * np.sqrt(1 - t)
    return norm(y, 0.8)


def rotor(n=22, hz=11.0):
    """Hubschrauber, künstlich: dumpfe Rotorschläge über Turbinenrauschen, nahtlos nach n Schlägen"""
    g, m = np.random.default_rng(7), int(n / hz * SR)
    f = np.fft.rfftfreq(m, 1 / SR)
    band = lambda von, bis: np.fft.irfft(np.fft.rfft(g.normal(0, 1, m)) * ((f > von) & (f < bis)), m)
    ph = (np.arange(m) / SR * hz) % 1
    x = np.exp(-ph * 9) * (np.sin(2 * np.pi * 62 * ph / hz) * 1.6 + band(60, 420) * 3.2) + band(500, 2600) * (0.35 + 0.5 * np.exp(-ph * 5)) * 1.1
    return norm(x.astype('f4'), 0.8)


def duese(dur=3.0):
    """Strahltriebwerk, künstlich: breites Rauschen mit leisem Pfeifen; im Frequenzraum gebaut, darum nahtlos"""
    g, m = np.random.default_rng(8), int(dur * SR)
    f = np.fft.rfftfreq(m, 1 / SR)
    x = np.fft.irfft(np.fft.rfft(g.normal(0, 1, m)) / (1 + (f / 420) ** 1.1) * (f > 45), m)
    t = np.arange(m) / SR
    return norm((x / np.abs(x).max() + 0.05 * np.sin(2 * np.pi * 2300 * t) + 0.03 * np.sin(2 * np.pi * 3100 * t)).astype('f4'), 0.8)


EFFEKTE = {
    # Handwaffen
    'gewehr1': lambda: clip(162397, 0, 0.55), 'gewehr2': lambda: clip(162398, 0, 0.55), 'gewehr3': lambda: clip(162403, 0, 0.55),
    'mg': lambda: clip(239138, 0, 0.75, 'highpass=f=60'), 'kanone': lambda: clip(162262, 0.2, 0.8),
    'scharf': lambda: clip(182051, 0, 1.8, out=1.0), 'rakete': lambda: clip(162361, 0, 1.0, out=0.6), 'zisch': lambda: clip(186956, 0, 1.2, out=0.8),
    # schwere Waffen
    'panzer1': lambda: clip(187767, 0, 1.9, out=1.2), 'panzer2': lambda: clip(187767, 6.2, 1.9, out=1.2),
    'haubitze': lambda: clip(161343, 0, 0.75, out=0.4), 'bastion': lambda: clip(182797, 0.4, 2.2, out=1.5),
    # Einschläge
    'knall1': lambda: clip(171971, 0, 1.4, out=0.9), 'knall2': lambda: clip(174281, 0, 1.8, out=1.2),
    'explosion1': lambda: clip(182429, 0, 2.6, out=1.8), 'explosion2': lambda: clip(165911, 0.5, 2.8, out=1.8), 'explosion3': lambda: clip(165910, 0.7, 2.8, out=1.8),
    'einsturz': lambda: clip(132929, 0, 5.0, out=2.5), 'grollen': lambda: clip(184275, 1.0, 3.2, 'lowpass=f=420', out=2.2),
    'schweissen': lambda: clip(396240, 0.6, 1.0, out=0.3),
    # Dauerschleifen
    'raeder': lambda: schleife(186935, 0.3, 4.0), 'ketten': lambda: schleife(186940, 0.0, 3.2, 'lowpass=f=1800'),
    'rotor': rotor, 'duese': duese,
}

# Jede Truppenart hat ihren eigenen Funker: Stimme, Ausdruck (Sprechernummer der Thorsten-Stimme), Tonlage, Tempo.
# Die Völker unterscheiden sich zusätzlich im Spiel durch die Tonlage.
FUNKER = {
    'schuetzen': ('stimme', 4, 1.0, 0.86), 'raketen': ('kerstin', None, 0.97, 0.98), 'scharf': ('stimme', 4, 0.9, 1.05), 'sturm': ('stimme', 1, 0.97, 0.92), 'saboteure': ('kerstin', None, 0.96, 1.0),
    'pioniere': ('stimme', 4, 1.08, 0.94), 'bauwagen': ('stimme', 4, 0.94, 1.0), 'laster': ('stimme', 4, 0.97, 0.97), 'spaeher': ('stimme', 4, 1.15, 0.9), 'geleit': ('kerstin', None, 1.1, 0.96),
    'moerser': ('stimme', 0, 1.05, 0.98), 'stoerer': ('kerstin', None, 1.0, 1.0), 'panzer': ('stimme', 4, 0.87, 0.98), 'haubitze': ('stimme', 0, 0.94, 1.0), 'bastion': ('stimme', 4, 0.8, 1.02), 'flak': ('stimme', 0, 1.1, 0.94), 'heli': ('stimme', 4, 1.04, 0.9), 'jet': ('kerstin', None, 0.94, 0.94), 'lage': ('stimme', 4, 1.03, 0.88),
    'werkstatt': ('stimme', 4, 0.91, 0.96), 'sanitaeter': ('kerstin', None, 1.05, 1.02), 'jaeger': ('stimme', 0, 0.88, 1.02), 'brand': ('stimme', 1, 0.89, 0.95),
    'sprenger': ('stimme', 0, 1.15, 0.96), 'drohne': ('kerstin', None, 0.91, 1.0), 'soeldner': ('stimme', 4, 0.84, 1.0),
}
# Sprüche je Truppenart und Auftrag: wahl, los (fahren, gehen), feuer, dazu salz, bau, werkzeug (reparieren), bergen, erobern
SPRUECHE = {
    'schuetzen': {'wahl': ['Schützentrupp bereit.', 'Wir hören.', 'Was liegt an?'], 'los': ['Verstanden, wir rücken vor.', 'Bewegung, Leute!', 'Sind unterwegs.'], 'feuer': ['Feuer frei!', 'Auf sie!', 'Feind voraus, wir greifen an.']},
    'raketen': {'wahl': ['Raketentrupp hört.', 'Rohr ist geladen.', 'Wo steht der Panzer?'], 'los': ['Wir wechseln die Stellung.', 'Schweres Gepäck, wir kommen.', 'Verstanden, wir gehen.'], 'feuer': ['Rakete ist unterwegs!', 'Der fährt nirgendwo mehr hin.', 'Ziel aufgefasst.']},
    'scharf': {'wahl': ['Ich höre.', 'Auge am Glas.', 'Ganz ruhig.'], 'los': ['Ich suche mir einen Platz.', 'Niemand wird mich sehen.', 'Wechsle die Position.'], 'feuer': ['Ein Schuss genügt.', 'Ziel im Fadenkreuz.', 'Ich habe ihn.']},
    'sturm': {'wahl': ['Sturmtrupp, was gibt es?', 'Wir wollen nach vorn.', 'Der Helm sitzt.'], 'los': ['Los, los, los!', 'Im Laufschritt!', 'Wir sind gleich da.'], 'feuer': ['Tür auf und rein!', 'Drauf mit allem!', 'Jetzt wird es laut.']},
    'saboteure': {'wahl': ['Bitte seid leise.', 'Wir sind nie hier gewesen.', 'Ladung ist scharf.'], 'los': ['Wir schleichen uns hin.', 'Auf Umwegen, verstanden.', 'Licht aus, wir gehen.'], 'feuer': ['Das fliegt gleich in die Luft.', 'Ladung wird angebracht.', 'Die merken es zu spät.']},
    'pioniere': {'wahl': ['Pioniere bereit.', 'Wer braucht uns?', 'Werkzeug ist dabei.'], 'los': ['Wir packen zusammen.', 'Kommen zu Fuß.'], 'feuer': ['Lieber würde ich schrauben, aber gut.', 'Wir wehren uns.'],
                 'werkzeug': ['Das kriegen wir wieder hin.', 'Schweißgerät läuft.', 'Wir flicken das.'], 'bergen': ['Da ist noch Gutes dran.', 'Wir zerlegen das Wrack.'], 'erobern': ['Das Gebäude gehört gleich uns.', 'Wir tauschen die Schlösser aus.', 'Tür ist offen, wir gehen rein.']},
    'bauwagen': {'wahl': ['Baufahrzeug hier.', 'Wo soll es hin?', 'Pläne liegen bereit.'], 'los': ['Ich fahre schon mal vor.', 'Langsam, aber sicher.'], 'bau': ['Das wird gebaut.', 'Fundament kommt sofort.', 'Fahren zur Baustelle.'], 'werkzeug': ['Wir bessern das aus.', 'Kommt wieder in Ordnung.']},
    'laster': {'wahl': ['Laster hier.', 'Der Motor läuft.', 'Was soll ich holen?'], 'los': ['Bin auf der Straße.', 'Der Tank ist voll, ich fahre.', 'Ich komme, macht Platz.'], 'salz': ['Das Salz wird geladen.', 'Nächste Ladung kommt.', 'Mache den Kipper voll.']},
    'spaeher': {'wahl': ['Späher hört!', 'Ich sehe alles.', 'Fernglas ist sauber.'], 'los': ['Bin schon weg!', 'Ich schaue mal nach.', 'Vollgas!'], 'feuer': ['Ich ärgere sie ein bisschen.', 'Kurzer Feuerstoß, dann weg.']},
    'geleit': {'wahl': ['Geleitwagen bereit.', 'Wen begleiten wir?', 'Maschinengewehr besetzt.'], 'los': ['Wir halten die Straße frei.', 'Kolonne, folgen.', 'Schnell und sauber.'], 'feuer': ['Wir holen sie ein.', 'Wir geben Dauerfeuer!', 'Runter von unserer Straße!']},
    'moerser': {'wahl': ['Mörserwagen steht.', 'Granaten sind gestapelt.', 'Entfernung?'], 'los': ['Rohr runter, wir fahren.', 'Neue Stellung, verstanden.', 'Wir verlegen.'], 'feuer': ['Granate im Rohr!', 'Köpfe einziehen da drüben!', 'Es regnet gleich.']},
    'stoerer': {'wahl': ['Störwagen, Leitung steht.', 'Ich höre den Feind mit.', 'Alle Kanäle offen.'], 'los': ['Antenne eingefahren, wir fahren.', 'Suche besseren Empfang.', 'Verstanden, verlege.'], 'feuer': ['Gleich hören sie nur noch Rauschen.', 'Sender auf volle Leistung.']},
    'panzer': {'wahl': ['Panzer einsatzbereit.', 'Luke ist zu.', 'Der Turm ist besetzt.'], 'los': ['Ketten rollen.', 'Wir walzen durch.', 'Panzer fährt.'], 'feuer': ['Geschütz geladen, Feuer!', 'Turm auf Ziel!', 'Den machen wir platt.']},
    'haubitze': {'wahl': ['Haubitze in Stellung.', 'Koordinaten, bitte.', 'Wir reichen weit.'], 'los': ['Stützen hoch, wir rollen.', 'Das dauert einen Moment.', 'Neue Feuerstellung, verstanden.'], 'feuer': ['Schwere Granate, Feuer!', 'Koordinaten bestätigt.', 'Einschlag in wenigen Sekunden.']},
    'bastion': {'wahl': ['Bastion hört.', 'Uns hält nichts auf.', 'Alle Rohre bereit.'], 'los': ['Der Boden bebt schon.', 'Aus dem Weg!', 'Bastion setzt sich in Bewegung.'], 'feuer': ['Volle Breitseite!', 'Nichts bleibt stehen.', 'Feuer aus allen Rohren!']},
    'flak': {'wahl': ['Flugabwehr bereit.', 'Der Himmel ist klar.', 'Radar läuft.'], 'los': ['Wir fahren mit und schauen nach oben.', 'Neue Stellung, verstanden.', 'Radar bleibt an.'], 'feuer': ['Holt sie herunter!', 'Ziel auf dem Schirm!', 'Der Himmel gehört uns.']},
    'heli': {'wahl': ['Hubschrauber hört.', 'Rotor dreht.', 'Wo sollen wir hin?'], 'los': ['Wir fliegen los.', 'Im Tiefflug, verstanden.', 'Über den Berg geht es schneller.'], 'feuer': ['Wir greifen von oben an.', 'Raketen los!', 'Ziel liegt unter uns.']},
    'jet': {'wahl': ['Pilotin bereit zum Start.', 'Triebwerk läuft.', 'Nennen Sie mir das Ziel.'], 'los': ['Ich sehe mir das von oben an.', 'Startfreigabe erhalten.', 'Bin gleich dort.'], 'feuer': ['Anflug auf das Ziel.', 'Raketen sind scharf.', 'Zwei Raketen, ein Ziel.']},
    'werkstatt': {'wahl': ['Werkstattwagen hier.', 'Was ist kaputt?', 'Ersatzteile sind an Bord.'], 'los': ['Wir fahren zur Panne.', 'Die Werkstatt rollt.'], 'werkzeug': ['Das ist schnell repariert.', 'Haube auf, wir schauen nach.', 'Neue Kette kommt drauf.']},
    'sanitaeter': {'wahl': ['Sanitäter bereit.', 'Wer ist verletzt?', 'Verbandszeug ist gepackt.'], 'los': ['Wir kommen zu euch.', 'Haltet durch, wir laufen.'], 'werkzeug': ['Ganz ruhig, wir helfen dir.', 'Der Verband sitzt gleich.', 'Du bist bald wieder auf den Beinen.']},
    'jaeger': {'wahl': ['Jagdpanzer wartet.', 'Tarnnetz liegt drüber.', 'Wir haben Geduld.'], 'los': ['Wir suchen uns eine Deckung.', 'Neuer Hinterhalt, verstanden.', 'Wir bleiben flach am Boden.'], 'feuer': ['Er ist in die Falle gefahren.', 'Panzer im Visier, Schuss!', 'Genau zwischen Turm und Wanne.']},
    'brand': {'wahl': ['Brandtrupp hört.', 'Die Flaschen sind voll.', 'Riecht ihr das Benzin?'], 'los': ['Wir müssen näher heran.', 'Schutzanzug zu und los.', 'Abstand halten, wir gehen.'], 'feuer': ['Flamme an!', 'Wir räuchern sie aus.', 'Gleich brennt der Boden.']},
    'sprenger': {'wahl': ['Fernlenkung steht.', 'Karren hört auf mein Signal.', 'Finger weg vom Zünder.'], 'los': ['Ich lenke ihn hin.', 'Der Karren rollt los.', 'Signal ist stabil.'], 'feuer': ['Er fährt genau hinein.', 'Zünder ist scharf!', 'Alle in Deckung!']},
    'drohne': {'wahl': ['Drohne ist in der Luft.', 'Das Kamerabild ist klar.', 'Bodenstation hört.'], 'los': ['Neuer Kurs liegt an.', 'Ich fliege näher heran.', 'Drohne dreht ab.']},
    'soeldner': {'wahl': ['Der Vertrag gilt.', 'Für wen arbeiten wir heute?', 'Profis am Apparat.'], 'los': ['Steht so im Vertrag.', 'Wir erledigen das.', 'Bezahlt ist bezahlt.'], 'feuer': ['Das kostet extra.', 'Sauber und ohne Aufsehen.', 'Ziel ist gebucht.']},
    'lage': {'fertig': ['Gebäude fertiggestellt.'], 'forschung': ['Forschung abgeschlossen.'], 'einheit': ['Verstärkung eingetroffen.'], 'angriff': ['Wir werden angegriffen!'], 'basis': ['Unsere Basis wird angegriffen!'],
             'verloren': ['Gebäude verloren.'], 'erobert': ['Gebäude übernommen.'], 'weg': ['Der Feind hat ein Gebäude übernommen!'], 'sieg': ['Auftrag erfüllt. Gute Arbeit.'], 'niederlage': ['Wir haben die Stellung verloren.']},
}


def pruefer():
    """Wenn faster-whisper da ist: wie gut eine Spracherkennung den Satz versteht, 0 bis 1"""
    try: from faster_whisper import WhisperModel
    except ImportError: return None
    ohr = WhisperModel('base', compute_type='int8', cpu_threads=4)
    glatt = lambda t: re.sub('[^a-zäöüß]', '', t.lower())
    def hoert(path, text):
        roh = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', 'adelay=250,apad=pad_dur=0.3', '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], check=True, capture_output=True).stdout
        gehoert = ' '.join(s.text for s in ohr.transcribe(np.frombuffer(roh, '<f4'), language='de', beam_size=1, max_new_tokens=30)[0])
        return difflib.SequenceMatcher(None, glatt(text), glatt(gehoert)).ratio()
    return hoert


def sprueche():
    hoert = pruefer()
    from piper_tts import PiperVoice, SynthesisConfig
    stimmen = {n: PiperVoice.load(f'{WORK}/{n}.onnx') for n in ('stimme', 'kerstin')}
    # Kerstins Stimme kennt das ç von »ich« nur als ein Zeichen
    k = stimmen['kerstin']; zerlegt = k.phonemize
    k.phonemize = lambda t: [[*''.join(satz).replace('c\u0327', '\u00e7')] for satz in zerlegt(t)]
    for wer, anlass in SPRUECHE.items():
        stimme, art, lage, tempo = FUNKER[wer]
        for was, zeilen in anlass.items():
            for i, text in enumerate(zeilen):
                p = f'{WORK}/s.wav'
                merk = f'{WORK}/fertig/{hashlib.sha1(repr((text, was, FUNKER[wer], i)).encode()).hexdigest()}.npy'
                if os.path.exists(merk): yield f'{wer}_{was}{i + 1}', np.load(merk); continue
                laut = 1 if stimme == 'stimme' and (was in ('angriff', 'basis', 'weg') or was == 'feuer' and wer == 'schuetzen') else art
                best = -1.0
                for anlauf in range(8 if hoert else 1):
                    q = f'{WORK}/s{anlauf}.wav'
                    with wave.open(q, 'wb') as w:
                        # die Tonlage verschiebt auch das Tempo, das gleicht length_scale aus
                        stimmen[stimme].synthesize_wav(text, w, syn_config=SynthesisConfig(speaker_id=laut, length_scale=tempo * lage * (1 + 0.03 * anlauf)))
                    g = hoert(q, text) if hoert else 0
                    if g > best: best = g; os.replace(q, p)
                    if best > 0.92: break
                if hoert and best < 0.75: print(f'undeutlich ({best:.2f}): {wer}, {text}')
                with wave.open(p) as w: sr = w.getframerate()
                funk = f'asetrate={int(sr * lage)},highpass=f=380,lowpass=f=3400,acompressor=threshold=-20dB:ratio=5:makeup=6,volume=2,asoftclip'
                x = norm(lade(p, funk + ',silenceremove=start_periods=1:start_threshold=-38dB'), 0.8)
                r = np.random.default_rng(i).normal(0, 0.012, len(x) + int(0.16 * SR)).astype('f4')  # Rauschen der offenen Leitung
                r[int(0.05 * SR):int(0.05 * SR) + len(x)] += x
                r[:int(0.012 * SR)] *= 6
                os.makedirs(f'{WORK}/fertig', exist_ok=True); np.save(merk, r)
                yield f'{wer}_{was}{i + 1}', r


def sprite(datei, teile, rate):
    """alles hintereinander in eine Datei, dazu ein Verzeichnis [Beginn, Dauer]"""
    pos, stueck, liste = 0, [], {}
    for name, x in teile:
        liste[name] = [round(pos / SR, 3), round(len(x) / SR, 3)]
        stueck += [x, np.zeros(int(0.08 * SR), 'f4')]
        pos += len(stueck[-2]) + len(stueck[-1])
    pcm = np.concatenate(stueck)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, f'{OUT}/{datei}.mp3'], input=pcm.astype('<f4').tobytes(), check=True)
    json.dump(liste, open(f'{OUT}/{datei}.json', 'w'), separators=(',', ':'))
    print(datei, f'{pos / SR:.1f} s', os.path.getsize(f'{OUT}/{datei}.mp3') // 1000, 'kB')


# ---- Umgebung: Dauerklänge je Landschaft, Tageszeit und Wetter, dazu einzelne Rufe und Geräusche ----
def koernig(dur=11.0):
    """Sand prasselt gegen Blech, künstlich: tausende winzige Körner in Böen; im Kreis gerechnet, darum nahtlos"""
    g, m = np.random.default_rng(11), int(dur * SR)
    t = np.arange(m) / m
    boe = 0.45 + 0.3 * np.sin(2 * np.pi * 2 * t) + 0.25 * np.sin(2 * np.pi * 5 * t + 1)
    x = g.normal(0, 1, m) * (g.random(m) < 0.06 * boe) + 0.12 * g.normal(0, 1, m) * boe
    f = np.fft.rfftfreq(m, 1 / SR)
    return norm(np.fft.irfft(np.fft.rfft(x) * (f > 1800) / (1 + (f / 7000) ** 2), m).astype('f4'), 0.8)


BETTEN = {
    'grillen': lambda: schleife(246259, 0.2, 7.6, 'highpass=f=1500'), 'zikaden': lambda: schleife(20062, 1.0, 12.0, 'highpass=f=1200'),
    'voegel': lambda: schleife(427085, 1.0, 20.0, 'highpass=f=900'), 'bach': lambda: schleife(403048, 0.2, 8.6, 'highpass=f=150'),
    'sandwind': lambda: schleife(344887, 0.3, 17.0, 'highpass=f=70'), 'sand': koernig, 'schneewind': lambda: schleife(407013, 0.3, 10.6, 'highpass=f=80'),
    'pfeifen': lambda: schleife(422865, 0.6, 2.4), 'stadt': lambda: schleife(344573, 0.5, 20.0, 'highpass=f=90,lowpass=f=2200'),
    'werk': lambda: schleife(232882, 0.3, 14.0, 'highpass=f=60,lowpass=f=1500'), 'foerder': lambda: schleife(340708, 0.2, 5.8, 'highpass=f=70,lowpass=f=5000'),
}
RUFE = {
    'kraehe1': lambda: clip(54973, 0, 0.5, out=0.15), 'kraehe2': lambda: clip(387543, 0, 2.0, 'highpass=f=400', out=0.4), 'rabe': lambda: clip(346318, 0, 2.7, 'highpass=f=350', out=0.4),
    'eule': lambda: clip(157870, 2.5, 3.6, 'highpass=f=250,lowpass=f=1100', out=0.8, vor=0.05), 'hund': lambda: clip(54545, 2.5, 3.2, 'highpass=f=450,lowpass=f=3000', out=0.6),
    'wolf': lambda: clip(380156, 2.0, 5.6, out=1.2, vor=0.05), 'meise': lambda: clip(429156, 0, 1.6, 'highpass=f=1500', out=0.2), 'glocke': lambda: clip(219047, 0, 3.8, 'lowpass=f=2600', out=2.0),
    'kran1': lambda: clip(340632, 0, 1.7, out=0.6), 'kran2': lambda: clip(340634, 0, 5.2, out=1.2), 'boe': lambda: clip(400992, 0.2, 6.5, 'highpass=f=200', out=2.5, vor=0.3),
}


def umgebung():
    """Dauerklänge laufen im Spiel zwischen 0,1 s und 0,1 s + Länge. Weil hinter der Länge der Anfang noch einmal steht,
    ist die Naht unabhängig davon, wie viel Stille der Decoder davorsetzt."""
    os.makedirs(f'{OUT}/umgebung', exist_ok=True); laenge = {}
    for name, f in BETTEN.items():
        x = f(); laenge[name] = round(len(x) / SR, 4)
        y = np.concatenate([x, x[:int(0.4 * SR)]])
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '56k', f'{OUT}/umgebung/{name}.mp3'], input=y.astype('<f4').tobytes(), check=True)
    json.dump(laenge, open(f'{OUT}/umgebung/laenge.json', 'w'), separators=(',', ':'))
    sprite('umgebung/rufe', ((n, f()) for n, f in RUFE.items()), '64k')


# ---- Menümusik (die Musik der Partien baut musik/bauen.py): eigenes Stück, gespielt vom Orchester des General-MIDI-Klangsatzes ----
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
NUR = sys.argv[2:]  # z. B. nur 'stimmen'
if not NUR or 'effekte' in NUR: sprite('effekte', ((n, f()) for n, f in EFFEKTE.items()), '96k')
if not NUR or 'stimmen' in NUR: sprite('stimmen', sprueche(), '40k')
if not NUR or 'umgebung' in NUR: umgebung()
if not NUR or 'musik' in NUR: musik()
