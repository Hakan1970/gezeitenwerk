"""Besetzung und Regie der Geschichte: Wer spricht welche Zeile, und wie. Die Texte selbst stehen in src/campaign.

  python3 tools/ton/geschichte.py <Ordner>          zeigt, welche Aufnahmen noch fehlen, mit Text für ElevenLabs
  python3 tools/ton/geschichte.py <Ordner> --alle   plant alles neu

Der Ordner enthält die Rohaufnahmen und geschichte.json: {"datei.mp3": ["veit", [Zeilenkennung, ...]]}.
Danach schneidet geschichte_schneiden.py daraus die Pakete für das Spiel.
"""
import json, os, subprocess, sys

MODELL = 'eleven_v4'
# Stimmen aus der ElevenLabs-Bibliothek, (Name, voice_id). Keine Nachahmung echter Personen, keine Stimme doppelt mit den Einheiten.
STIMMEN = {
    'erzaehler': ('Cornelius', '2baru8J0e15nxuG3bzXy'),  # von Hakan ausgesucht
    'brandt': ('Hans, reif und fest', '4Xg9AicinH9mkjyX3jai'),
    'veit': ('Andy', 'hiRIE2rUsBxDiYaYgOk2'),
    'marrek': ('Irene', '6BJSwM3QRbAChpMT6OLF'),
    'grat': ('Marek', 'VatflTWtrbEh3nBzvwpy'),
    'hedda': ('Bettina', '1kRkkTk6CySAmbtAq5Qe'),
    'weller': ('Rupert', 'ePq0nhpHQHo8zKNrjiFX'),
    'jaro': ('Chris', 'VPaD8I8x0XByq4c6DNHP'),
    'arn': ('Viktoria', 'jhIIBq3by2TfwALvg97s'),
    'kolb': ('Holger', 'Cx9eG8CNCDtCPeLiemtm'),
    'losch': ('Victor Voss', 'BxoyaO1xuQUNkP2tJIrR'),
    'vessin': ('Heidi, leicht schweizerisch', 'kMdYHZK2wkocJnpZxE08'),
    'krahl': ('Rumble Rufus', '6H3bSMYtaOIq4PGDaXum'),
    'serrano': ('Dana', 'nF7t9cuYo0u3kuVI9q4B'),
    'thoma': ('Mira', 'ejM73v7z5O3dYKKbxtgI'),
    'rabenau': ('Yannick, leicht schweizerisch', 'CnTRFeXku5Q4B6WgoiqZ'),
    'stahr': ('Frederick', 'uVKHymY7OYMd6OailpG5'),
    'flinz': ('Sabine', 'X3pPkRqi74RbpbXMpacI'),
    'aydar': ('Vincent Berg', 'JYudphO8UYOu2c2dTwFg'),
    'lindqvist': ('Laura Vox', 'jZJWpEeGQznlV5jOQPVA'),
}
# Grundton je Figur; er gilt für jede Zeile ohne eigene Regie
TON = {
    'erzaehler': '[ernst, langsam]', 'brandt': '[calm, dry]', 'veit': '[alert]', 'marrek': '[cold, commanding]', 'grat': '[gruff, calm]', 'hedda': '[firm, matter of fact]',
    'weller': '[overly friendly]', 'jaro': '[warmly]', 'arn': '[cool, precise]', 'kolb': '[laconic, dry]', 'losch': '[polite, cold]',
    'vessin': '[dry, precise]', 'krahl': '[cheerful, gruff]', 'serrano': '[brisk, wry]',
    'thoma': '[stern, dry]', 'rabenau': '[relaxed, wry]', 'stahr': '[gruff, warm]', 'flinz': '[curious, matter of fact]', 'aydar': '[calm, correct, dry humor]', 'lindqvist': '[quietly, precise]',
}
# Abweichungen: Satzanfang -> Regie. Der Anfang muss eindeutig sein.
REGIE = {
    'veit': {
        'Der Strom ist da': '[excited]', 'Die Bremsen glühen': '[urgent]', 'Die Weiche liegt! Und': '[shouting]', 'Artillerie von oben': '[shouting]', 'Der Schneestaub': '[quietly, moved]',
        'Warum haben Sie': '[quietly, hurt]', 'Treffer im ersten': '[shocked]', 'Wir schießen nicht': '[relieved]', 'Sie sind draußen': '[happy, relieved]', 'Ich habe den Funkspruch': '[thoughtful]',
        'Ab hier wird': '[whispers]', 'Werkschutz auf Streife': '[whispers]', 'Tonbänder, vom': '[whispers] [amazed]', 'Herr Oberst? Sind': '[whispers] [nervous]', 'Sie. Hören Sie': '[whispers]',
        'Elf Mal hat': '[quietly, sad]', 'Und dann hat ihm': '[quietly, angry]', 'Durch die Lücke im Norden': '[whispers]', 'Das Rauschen wird': '[whispers]', 'Der Werkschutz ist fort': '[quietly]',
        'Dreital. In den': '[worried]', 'Die Dritte Kompanie': '[shouting]', 'Sie hat gezündet': '[shouting]', 'Der Bunker hält': '[exhausted, relieved]', 'Die Zweite Brigade kommt': '[urgent]',
        'Die Blöcke rollen': '[shouting]', 'Viertausend Menschen, und': '[quietly]', 'Sie werden vor': '[quietly, sad]', 'Zwei Trupps kommen': '[urgent]', 'Hier Veit. Nicht schießen': '[shouting]', 'Hier Veit. Auf der': '[urgent]', 'Hier Leutnant Veit': '[whispers] [nervous]', 'Erste Welle': '[urgent]',
    },
    'brandt': {
        'Ohne Lokführer': '[urgent]', 'Feuer einstellen': '[shouting]', 'Welchen Befehl': '[puzzled]', 'Das Gefecht ist vorbei': '[urgent]', 'Hier oben gibt': '[quietly, thoughtful]', 'Hier Brandt. Das ist eine': '[commanding]',
        'Hier Brandt. An alle': '[commanding]', 'Ich sitze hier': '[quietly, alarmed]', 'Hier Brandt. Dreital ist geräumt. Wer': '[commanding]', 'Ja. Endlich': '[tired, relieved]', 'Hier Brandt, der echte': '[urgent]',
        'Viertausend Gründe': '[firm]', 'Gut. Dann schlafen': '[softly]', 'Ich weiß. Bringen': '[calm, slight smile]', 'Hier Oberst Brandt. Feuerpause': '[commanding]', 'Hier Brandt. Dreital ist geräumt. Feuer': '[commanding]',
        'Ich habe sie gekannt': '[softly]', 'Steck das Funkgerät': '[warmly]', 'Hier Brandt. Hört ihr': '[warmly, firm]', 'Hier Brandt. Neue Koordinaten': '[urgent, commanding]', 'Hier Brandt. Vessin ist': '[commanding]', 'Hier Brandt. Vessin, brechen': '[commanding]',
        'Hier Brandt. Die Brücke': '[commanding]', 'Alle einundvierzig leben': '[quietly, relieved]', 'Hier Brandt. Keine Glocke': '[warmly, firm]', 'Ich saß heute': '[quietly, serious]',
        'Hier Brandt. Öffnen': '[commanding]', 'Hier Brandt. Kommandantin': '[commanding]', 'Hier Brandt. Thoma': '[commanding]', 'Hier Brandt. Das war ich': '[urgent]', 'Hier Brandt. Der Vertrag': '[commanding]', 'Hier Brandt. Alle Gesch': '[commanding]', 'Hier Brandt. Der echte': '[urgent, commanding]', 'Ich möchte nur einmal': '[tired, dry]',
    },
    'marrek': {'Halmark bekommt alle': '[angry]', 'Sie haben gerade': '[bitter]', 'Vessin, Sie treffen': '[furious]', 'Hier Marrek. Wenn': '[angry, commanding]', 'Dann eben mitten': '[angry]'},
    'grat': {
        'Hier Grat. Meine Verwundeten': '[bitter, sad]', 'Meine Leute graben': '[tired]', 'Aufzeichnung, neunter': '[tired, pleading]', 'Hier Grat an das': '[tired, pleading]', 'Halt! Alle halten': '[shouting]', 'Er hat mich': '[quietly, thoughtful]',
        'Das war nicht': '[quietly]', 'Zweite Welle': '[shouting]', 'Noch mehr, aus': '[urgent]', 'Weller. Und die': '[grim]', 'Wenn ich loslasse': '[strained, calm]', 'Die Weiche liegt. Ich': '[strained, shouting]',
        'Hier Grat. An alle': '[exhausted]', 'Zwei Jahre im selben': '[warmly, teasing]', 'Er hängt in': '[warmly]', 'Jetzt kommt die Revision': '[urgent]', 'Neunte Nacht, das': '[tired]', 'Hier Grat. Krahl, das Werk': '[urgent]', 'Welche Nummer': '[quietly, tense]',
    },
    'hedda': {
        'Das ist die Mütze': '[quietly, shaken]', 'Meine drei Laster': '[loud, urgent]', 'Noch zwei. Unten': '[determined]', 'Sechs! Das': '[happy, relieved]', 'Granaten! Auf': '[shouting]', 'Die Straße ist weg. Die': '[shocked]', 'Und?': '[quietly]',
        'Niemand gräbt mehr': '[urgent]', 'Er hat geantwortet': '[excited]', 'Wer hat dann': '[quietly, uneasy]', 'Achthundertelf sind eingefahren': '[quietly, astonished]', 'Er sitzt im': '[shouting]', 'Glück auf, meine': '[grim satisfaction]', 'Wir sind gleich': '[shouting]',
        'Grat? Grat': '[trembling voice]', 'Alle drüben. Ich': '[tired, sad]', 'Vielleicht. Halt': '[quietly, sad]', 'Und dann bist': '[softly, moved]', 'Zug 904, Meldung': '[proud, tired]', 'Der letzte Korb': '[tired]', 'Hier Hedda. Mara, der': '[shouting]', 'Hier Hedda. Mara, sofort': '[shouting]', 'Dreihundert. Wollen': '[angry, controlled]', 'Dann hat ihn': '[grim]', 'Er ist offen': '[loud, relieved]', 'Die Lok heizt': '[urgent]', 'Damit halten wir': '[relieved, warmly]', 'Hier Rusk, Tiefenrod. Vor': '[suspicious]',
    },
    'jaro': {
        'Sie sind nicht wegen': '[quietly, tense]', 'Die Bremse greift': '[shouting]', 'Das Gleis trägt': '[excited]', 'Scheinwerfer hinter': '[shouting]', 'Frei! Ich': '[happy, loud]', 'Sie wird schneller': '[shouting]', 'Festhalten! Wir': '[shouting] [overjoyed]',
        'Dreiundzwanzig Uhr': '[shouting]', 'Ich habe sie gesehen': '[quietly, nervous]', 'Vielleicht hat er': '[softly]', 'Hier 904. Ich': '[worried]', 'Hier Zug 904. Haltepunkt': '[calm, friendly]',
    },
    'arn': {'Welcher letzte': '[puzzled]', 'Kolb, was haben': '[quietly, alarmed]', 'Kolb. Suchen': '[quietly, firm]', 'Kolb, hier Arn': '[urgent, pleading]', 'Dafür der ganze': '[shaken]', 'Und ich habe das': '[quietly, resolute]', 'Das geht leider': '[calm, satisfied]', 'Dafür gibt es': '[dry, slight smile]', 'Als angekommen': '[softly, warmly]', 'Tragen Sie es': '[warmly]', 'Dann läutet irgendwo': '[quietly, thoughtful]', 'Behalten Sie den': '[quietly, serious]'},
    'kolb': {
        'Sprengladung, gleich': '[shouting]', 'Hinterhalt! Vor': '[shouting]', 'Licht aus. Wir': '[whispers]', 'Links Halmark': '[quietly]', 'Der Hang! Rück': '[shouting]', 'Das ist kein Geld': '[quietly, uneasy]', 'Stimmen.': '[quietly, uneasy]', 'Hört das denn': '[quietly, angry]', 'Sie haben uns': '[shouting]',
        'Über den See': '[quietly, tense]', 'Durch das Lager': '[quietly]', 'Lichter im Süden': '[shouting]', 'Durch! Er': '[shouting]', 'Er ist drauf': '[excited, loud]', 'Dann haben wir': '[firm]', 'Drohnen! Alles': '[shouting]', 'Grat ist tot': '[bitter]', 'Keine Glocke. Kein': '[excited]',
        'Am Nordpfeiler': '[shouting]', 'Ladung entschärft': '[relieved, warmly]', 'Den Krieg gab': '[quietly, guilty]', 'Hier Kolb. Meine Wagen': '[deadpan]', 'Hier Kolb, Werkschutz. Da schleicht': '[suspicious]', 'Die erste hatte': '[urgent]', 'Als was': '[puzzled]', 'Hier Kolb. Sie kommen von': '[shouting]', 'Auf der offenen': '[quietly, uneasy]',
    },
    'losch': {'Hier Losch. Mein Zug': '[polite, tense]', 'Verbrennen Sie das': '[cold, urgent]'},
    'vessin': {
        'Batterie, Verschlüsse auf': '[firm]', 'Ich habe noch nie daneben': '[quietly, thoughtful]', 'Das ist Brandt. Und': '[puzzled]', 'Zwei Uhr vierzehn. Ich': '[quietly, serious]', 'Dort liegt meterhoch': '[suspicious]',
        'Und jetzt sage mir': '[quietly, cold]', 'Netter Versuch': '[amused, dry]', 'Dreital. Da hängt': '[softly, dry]', 'Eben. Es hat': '[quietly, serious]', 'Erste Linie steht': '[satisfied]',
    },
    'krahl': {
        'Er läuft! Klingt': '[delighted, loud]', 'Kupplung ist auf': '[shouting, delighted]', 'Hubschrauber! Schöne': '[excited]', 'Der Major sagt': '[suspicious]', 'Filz. Kupferdraht': '[quietly, thoughtful]', 'Wir sind drin': '[excited]',
        'In der anderen liegt': '[quietly, serious]', 'Der ist noch nicht': '[quietly, serious]', 'Vierzehn.': '[quietly, serious]', 'Alles doppelt. Und': '[serious]', 'Zwei Gruben neben': '[thoughtful]',
    },
    'serrano': {
        'Eine Bahnglocke, ganz': '[quietly, puzzled]', 'Regel Eins': '[quietly, puzzled]', 'Zum ersten Mal weiß': '[softly, moved]', 'Vierzig Kisten, alle': '[softly, relieved]', 'Drin! Grüner': '[excited]', 'Hier. „Zwei Bahn': '[quietly, serious]',
        'Dann hole ich mir': '[determined]', 'Ein Kunde, der ab': '[suspicious]', 'Der Durchschlag. Ich': '[serious]', 'Startbahn frei': '[excited]',
    },
    'thoma': {
        'Alle drin. Erste': '[shouting]', 'Von der Seite auch': '[urgent]', 'Ich sehe die eigene': '[urgent]', 'Da sind sie. Die': '[commanding]', 'Hundertsechzig Leute': '[tired, relieved]', 'Elf Winter. Und': '[quietly, bitter]',
        'Lichter im Süden. Die': '[urgent, determined]', 'Dann eben noch eine': '[commanding]', 'Eintrag, zweiundvierzigster': '[softly, content]', 'Varnholt ist in einer': '[urgent]',
    },
    'rabenau': {
        'Jost, du siehst': '[relieved, teasing]', 'Asche noch warm': '[quietly, tense]', 'Motoren aus. Licht': '[whispers]', 'Hört ihr? Schwere': '[whispers]', 'Halt sie ruhig': '[whispers]', 'Guter Berg. Nur': '[quietly, thoughtful]',
        'Einen Eisenbahnwagen, der': '[quietly, serious]', 'Er fährt hin und': '[urgent]', 'Rabenau, von links': '[excited]', 'Auf ein Tor. Sechs': '[serious]',
    },
    'stahr': {
        'Hören Sie das? Zwölf': '[delighted]', 'Das war das Tor. Jetzt': '[shouting]', 'Ein Storno mit': '[loud, defiant]', 'Licht aus, Tor zu. Und': '[quietly, serious]', 'Lag bei der letzten': '[quietly, thoughtful]', 'Ich habe sie an den': '[quietly, serious]',
        'Die zweite Glocke habe': '[quietly, serious]', 'Wir sind drin. Die': '[loud, urgent]', 'Hört ihr das Läuten': '[excited, tense]', 'Wagen 13 läutet hell': '[quietly, serious]', 'Der Amboss steht vor': '[grim, amused]',
    },
    'flinz': {
        'Und leise. Der Boden': '[whispers]', 'Tock, tock, tock': '[quietly, listening]', 'Moment. Alt Kuxen': '[alarmed, loud]', 'Zwanzig sind oben': '[shouting]', 'Achtunddreißig, neununddreißig': '[relieved]', 'Alle vierzig oben': '[relieved, warmly]',
        'Helme auf, Filzschuhe': '[quietly]', 'Schienen, Lampen, eine': '[quietly, amazed]', 'Unten rechts steht': '[quietly, serious]', 'Beide Eingänge stehen': '[excited]', 'Meine Leute sind raus': '[determined]', 'Nichts. Das kränkt': '[offended]',
    },
    'aydar': {
        'Da unten sind achthundert': '[serious, moved]', 'Zwölf Mann, ein Rundschreiben': '[dry, determined]', 'Den habe ich verliehen': '[cold, satisfied]', 'Alle drei Lager. Keiner': '[tired, proud]', 'Sie auch, Herr Kommissar': '[cold]', 'Ein Kommissar der Gruben': '[quietly, angry]',
        'Hundertvierzig Namen, bezahlt': '[serious]', 'Die Namen stehen auf': '[cold, commanding]', 'Söldner nach vorn': '[commanding]',
    },
    'lindqvist': {
        'Im Norden ist niemand': '[alarmed]', 'Und ich habe nichts': '[urgent, loud]', 'Er schaltet das Mikrofon': '[urgent]', 'Mikrofon ist aus. Aber': '[urgent]', 'Drei Uhr. Klick': '[whispers]', 'Still. Da übt': '[whispers]', 'Schade. Ich glaube': '[sad]',
        'Hören Sie das? Nein': '[softly, content]', 'Das ist erst übermorgen': '[quietly, shocked]', 'Danke, Leutnant. Das': '[warmly, dry]',
    },
    'weller': {}, 'erzaehler': {},
}
# Aussprache: wird nur für die Aufnahme ersetzt
AUSSPRACHE = {'Zug 904': 'Zug neun-null-vier', 'auf 904': 'auf neun-null-vier', 'und 904': 'und neun-null-vier', 'danach 904': 'danach neun-null-vier', 'Hier 904': 'Hier neun-null-vier', '612': 'sechs-zwölf', '733': 'sieben-drei-drei', '„': '', '“': ''}
LAENGE = 1300  # Zeichen je Aufnahme; längere Stücke driften im Ton


def zeilen():
    aus = subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'geschichte.mjs')], check=True, capture_output=True, text=True).stdout
    return json.loads(aus)


def sprechbar(text):
    for a, b in AUSSPRACHE.items(): text = text.replace(a, b)
    return text


def regie(z):
    treffer = [r for anfang, r in REGIE[z['sprecher']].items() if z['text'].startswith(anfang)]
    assert len(treffer) < 2, z['text']
    return treffer[0] if treffer else TON[z['sprecher']]


def vorlage(zz):
    """Leerzeilen erzeugen die Pausen, an denen später geschnitten wird. Eine Regie gilt bis zur nächsten."""
    teile, jetzt = [], ''
    for z in zz:
        r = regie(z); teile.append((f'{r} ' if r != jetzt else '') + sprechbar(z['text'])); jetzt = r
    return '\n\n'.join(teile)


def plan(fertig=()):
    """(Sprecher, Zeilen) je Aufnahme, ohne die schon aufgenommenen Kennungen"""
    for s in STIMMEN:
        zz = list({z['id']: z for z in zeilen_alle if z['sprecher'] == s and z['id'] not in fertig}.values())  # manche Sätze kommen zweimal vor
        summe = sum(len(z['text']) for z in zz); je = summe / max(-(-summe // LAENGE), 1)
        stapel, n, grenze = [], 0, je
        for z in zz:
            stapel.append(z); n += len(z['text'])
            if n >= grenze - 60 and summe - n > 200: yield s, stapel; stapel = []; grenze += je
        if stapel: yield s, stapel


zeilen_alle = zeilen()
if __name__ == '__main__':
    liste = os.path.join(sys.argv[1], 'geschichte.json')
    fertig = set() if '--alle' in sys.argv or not os.path.exists(liste) else {k for _, ids in json.load(open(liste)).values() for k in ids}
    for s, r in REGIE.items():
        for a in r: assert len({z['id'] for z in zeilen_alle if z['sprecher'] == s and z['text'].startswith(a)}) == 1, (s, a)
    for i, (s, zz) in enumerate(plan(fertig)):
        print(json.dumps({'nr': i, 'sprecher': s, 'voice_id': STIMMEN[s][1], 'ids': [z['id'] for z in zz], 'text': vorlage(zz)}, ensure_ascii=False))
