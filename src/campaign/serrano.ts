import { falsch, funk } from './funk';
import type { MissionDef } from './types';

/** Livia Serrano, Thalvor: liefert alles pünktlich, bis sie wissen will, was in den Kisten ist */
export const SERRANO: MissionDef[] = [
  // Reine Flugmission nach Fahrplan: drei Lieferungen über die Berge, um die Flugabwehr herum
  {
    id: 'eilzustellung', title: 'Eilzustellung', region: 'Bergposten über Lohe', mapPos: { x: 31, y: 44 },
    teaser: 'Drei Bergposten, drei Uhrzeiten, drei Hubschrauber. Und eine Kiste, die niemand haben will.',
    erzaehler: 'Fünfter Tag des Krieges. Die Straßen sind gesperrt, die Züge stehen, und auf den Bergen warten Menschen auf Brot. Livia Serrano hat einen Tourenplan, drei geliehene Hubschrauber und keine Fragen.',
    briefing: [
      { speaker: 'arn', text: 'Fünfter Tag. Die Straßen sind zu, aber unsere Leute sitzen noch auf den Bergposten. Sie brauchen Öl, Brot und Batterien. Können Sie das fliegen?' },
      { speaker: 'serrano', text: 'Ich habe drei Transporthubschrauber von Halmark geliehen. Sie wissen noch nichts davon. In sechseinhalb Minuten ist alles zugestellt.' },
      { speaker: 'arn', text: 'Varnholts Grenztruppen schießen auf alles, was fliegt.' },
      { speaker: 'serrano', text: 'Dann fliegen wir dort, wo sie nicht hinschauen. Das steht so in jeder guten Tourenplanung.' },
    ],
    tips: [
      'Hubschrauber fliegen über Felsen hinweg. Bleib weg von Flakpanzern und Raketentrupps.',
      'Zum Ausladen muss ein Transporthubschrauber ruhig im Ring stehen. Zwei laden doppelt so schnell aus.',
      'Mit den Kampfhubschraubern räumst du einzelne Trupps ab. An Flakpanzer gehst du besser nur zu zweit.',
    ],
    debriefing: [
      { speaker: 'serrano', text: 'Drei Lieferungen, alle pünktlich. Eine Annahme verweigert. Auf der Kiste steht kein Absender, und innen läutet sie.' },
      { speaker: 'arn', text: 'Was ist darin?' },
      { speaker: 'serrano', text: 'Leere Tonbänder, ein Mikrofon und eine Bahnglocke. Empfänger ist die Revision. Ich fliege seit elf Jahren, und ich habe noch nie eine Kiste aufgemacht.' },
      { speaker: 'arn', text: 'Behalten Sie den Zettel, Serrano. Und sagen Sie am Funk nichts davon.' },
    ],
    par: 240, seed: 3, karte: 'hochgebirge', player: 'thalvor', chef: 'serrano', enemy: 'varnholt', tageszeit: 'morgen', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    allowed: { buildings: [], units: [] },
    anfang: 'tour', schluss: 'kiste',
    szenen: [
      {
        id: 'tour',
        bilder: [
          { dauer: 6, blick: { tag: 'fracht' }, dist: [32, 24], neigung: [20, 16], drehung: [-30, -5] },
          { dauer: 7, blick: [-50, 0], nach: [-10, 0], dist: [40, 74], neigung: [26, 42], drehung: [0, 10] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'serrano', text: 'Tour Eins, drei Stopps. Erst der Nordposten, dann der Südposten, dann ganz nach Osten.' },
          { ab: 5.8, speaker: 'serrano', text: 'Wer zu spät kommt, zahlt den Kaffee. Bisher habe ich immer umsonst getrunken.' },
        ],
      },
      {
        id: 'kiste',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { pioniere: 1 }, at: [-58, 4], tag: 'packer' }],
        bilder: [
          { dauer: 6.2, blick: { tag: 'packer' }, dist: [26, 18], neigung: [22, 17], drehung: [-20, 0] },
          { dauer: 8, blick: { tag: 'packer' }, dist: [14, 11], neigung: [16, 14], drehung: [0, 25] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'serrano', text: 'Regel Eins: Man öffnet keine Sendung. Regel Zwei: Eine Sendung läutet nicht.' },
          { ab: 6, speaker: 'serrano', text: 'Eine Bahnglocke, ganz klein, in Holzwolle. Und auf dem Zettel steht: „Zweites Stück folgt.“' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'transport', at: [-62, 0], count: 3, tag: 'fracht', zaeh: 2.8 },
      { side: 0, kind: 'heli', at: [-58, -8], count: 2 },
      { side: 1, kind: 'schuetzen', at: [-30, -18], count: 2, order: 'posten' },
      { side: 1, kind: 'flak', at: [-6, -30], count: 1, order: 'posten' },
      { side: 1, kind: 'raketen', at: [-28, 28], count: 1, order: 'posten' },
      { side: 1, kind: 'flak', at: [-12, 36], count: 1, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [0, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'flak', at: [6, 6], count: 1, order: 'posten' },
      { side: 1, kind: 'raketen', at: [32, 18], count: 1, order: 'posten' },
      { side: 1, kind: 'flak', at: [36, -26], count: 1, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [54, 10], count: 1, order: 'streife', route: [[50, 22], [44, -4]] },
    ],
    objectives: [
      { id: 'nord', text: 'Liefere Öl zum Nordposten', done: { type: 'arbeit', kind: 'transport', at: [-30, -56], r: 11, seconds: 30 }, fail: { type: 'any', of: [{ type: 'time', at: 100 }, { type: 'dead', tag: 'fracht' }] }, clock: 100, marker: { at: [-30, -56], r: 11 } },
      { id: 'sued', text: 'Liefere Brot zum Südposten', hidden: true, done: { type: 'arbeit', kind: 'transport', at: [14, 60], r: 11, seconds: 30 }, fail: { type: 'any', of: [{ type: 'time', at: 230 }, { type: 'dead', tag: 'fracht' }] }, clock: 230, marker: { at: [14, 60], r: 11 } },
      { id: 'ost', text: 'Liefere Batterien zum Ostposten', hidden: true, done: { type: 'arbeit', kind: 'transport', at: [60, -4], r: 11, seconds: 30 }, fail: { type: 'any', of: [{ type: 'time', at: 380 }, { type: 'dead', tag: 'fracht' }] }, clock: 380, marker: { at: [60, -4], r: 11 } },
      { id: 'heim', text: 'Bring die verweigerte Kiste zurück zum Startplatz', hidden: true, done: { type: 'arbeit', kind: 'transport', at: [-60, 0], r: 11, seconds: 4 }, fail: { type: 'dead', tag: 'fracht' }, marker: { at: [-60, 0], r: 11 } },
      { id: 'heil', text: 'Alle drei Transporthubschrauber kommen heim', optional: true, done: { type: 'objective', id: 'heim', status: 'erfuellt' }, fail: { type: 'dead', tag: 'fracht', count: 1 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 1 }, actions: [
        { type: 'scout', at: [-6, -30], r: 8 }, { type: 'scout', at: [-30, -56], r: 8 },
        funk('serrano', 'Auf dem direkten Weg nach Norden steht ein Flakpanzer. Am Westrand vorbei sind es zwanzig Sekunden mehr und null Löcher.'),
      ] },
      { id: 'eins', when: { type: 'objective', id: 'nord', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'sued' }, { type: 'scout', at: [-12, 36], r: 8 }, { type: 'scout', at: [14, 60], r: 8 }, { type: 'scout', at: [6, 6], r: 8 },
        { type: 'spawn', side: 0, units: { raketen: 1, geleit: 1 }, at: [-30, -54], tag: 'posten' },
        funk('serrano', 'Unterschrift, Stempel, danke. Der Nordposten kommt mit, denen ist es dort zu laut geworden. Weiter nach Süden.'),
      ] },
      { id: 'zwei', when: { type: 'objective', id: 'sued', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'ost' }, { type: 'scout', at: [36, -26], r: 8 }, { type: 'scout', at: [60, -4], r: 8 }, { type: 'scout', at: [32, 18], r: 8 },
        { type: 'spawn', side: 0, units: { heli: 1 }, at: [-60, 10] },
        funk('serrano', 'Brot ist noch warm. Jetzt der lange Weg nach Osten. Ein dritter Kampfhubschrauber ist unterwegs zu euch.'),
      ] },
      { id: 'drei', when: { type: 'objective', id: 'ost', status: 'erfuellt' }, actions: [
        funk('serrano', 'Die Batterien nehmen sie. Die letzte Kiste nicht. „Nicht bestellt.“ Das höre ich zum ersten Mal.'),
        { type: 'frage', id: 'kiste', text: 'Die Kiste läutet, wenn man sie schüttelt. Was tust du?', optionen: ['Zu lassen und heimfliegen', 'Den Zettel abschreiben'], zeit: 20, sonst: 0 },
      ] },
      { id: 'zu', when: { type: 'wahl', frage: 'kiste', wahl: 0 }, actions: [
        { type: 'reveal', objective: 'heim' },
        funk('serrano', 'Zurück an Absender. Auch wenn keiner draufsteht.'),
      ] },
      { id: 'zettel', when: { type: 'wahl', frage: 'kiste', wahl: 1 }, actions: [
        { type: 'merke', id: 'zettel' }, { type: 'reveal', objective: 'heim' },
        funk('serrano', 'Revision, Lager Neun, zwei Stück. Ist notiert. Und jetzt schnell, da kommt Besuch.'),
        { type: 'spawn', side: 1, units: { raketen: 1, flak: 1 }, at: [20, -40], order: 'angriff', to: [-20, -10] },
      ] },
      { id: 'anruf', when: { type: 'any', of: [{ type: 'after', trigger: 'zu', seconds: 12 }, { type: 'after', trigger: 'zettel', seconds: 12 }] }, actions: [
        falsch('arn', 'Hier Arn. Serrano, werfen Sie die letzte Kiste ab. Sofort, egal wo.'),
        funk('serrano', 'Abwerfen? In elf Jahren habe ich noch nichts abgeworfen, das nicht dafür verpackt war. Ich bringe sie heim.'),
      ] },
    ],
  },
  // Luftkampf: Flugplatz aufbauen, den Himmel freikämpfen, dann Filter für die Grube einfliegen
  {
    id: 'luftfracht', title: 'Luftfracht', region: 'Flugfeld vor Tiefenrod', mapPos: { x: 90, y: 60 },
    teaser: 'Nimm der Revision den Himmel ab und bring Atemfilter in eine Grube, die nicht deine ist.',
    erzaehler: 'Sechzehn Tage lang hat Serrano geliefert, was bestellt war. An diesem Abend liefert sie zum ersten Mal etwas, das niemand bestellt hat. Es wiegt zwei Tonnen, und achthundert Menschen warten darauf, ohne davon zu wissen.',
    briefing: [
      { speaker: 'serrano', text: 'Sechzehnter Tag. In Tiefenrod haben achthundert Bergleute keine Luft mehr. Die Lüfter kommen nicht durch. In meinem Lager liegen zweitausend Atemfilter.' },
      { speaker: 'arn', text: 'Die Revision hat den Luftraum gesperrt. Mit unseren eigenen Flugzeugen, Serrano. Ich habe es ihnen verboten, und sie haben sich bedankt.' },
      { speaker: 'serrano', text: 'Dann hole ich mir den Himmel zurück. Die Filter gehen heute Nacht raus. Rechnung an niemanden.' },
    ],
    tips: [
      'Baue Kaserne und Fahrzeugwerk, danach den Flugplatz. Dort entstehen Abfangjäger und Jagdbomber.',
      'Abfangjäger starten von selbst, wenn Flieger deiner Basis zu nahe kommen. Flakpanzer helfen ihnen vom Boden.',
      'Steht der Flugplatz der Revision nicht mehr, kommt auch kein Nachschub aus der Luft.',
    ],
    debriefing: [
      { speaker: 'hedda', text: 'Hier Rusk, Tiefenrod. Vor dem Tor stehen vierzig Kisten mit Filtern. Von Thalvor. Ist das ein Trick?' },
      { speaker: 'serrano', text: 'Das ist eine Eilzustellung. Bitte hier unterschreiben.' },
      { speaker: 'hedda', text: 'Damit halten wir bis morgen Abend durch. Wer auch immer Sie sind: danke.' },
      { speaker: 'serrano', text: 'In den Papieren der Revision steht der Kunde von neulich noch einmal. Lager Neun, zwei Stück, dieselbe Bestellung. Ich finde das Original.' },
    ],
    par: 660, seed: 9, karte: 'revier', player: 'thalvor', chef: 'serrano', enemy: 'thalvor', tageszeit: 'abend', jahreszeit: 'herbst', start: { player: 'basis', enemy: 'keine' }, salt: 2400, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'flugplatz', 'turm', 'lage'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'geleit', 'panzer', 'flak', 'heli', 'abfang', 'raketer', 'jet', 'lkw'] },
    anfang: 'sperre', schluss: 'filter',
    szenen: [
      {
        id: 'sperre',
        bilder: [
          { dauer: 6.2, blick: { tag: 'feld' }, dist: [54, 42], neigung: [28, 22], drehung: [35, 15] },
          { dauer: 6.8, blick: [-66, 0], nach: [-58, 0], dist: [52, 40], neigung: [34, 28], drehung: [-15, 5] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'serrano', text: 'Das ist mein Flugfeld. Meine Halle, meine Maschinen. Nur der Anstrich ist neu.' },
          { ab: 6, speaker: 'serrano', text: 'Wir bauen uns ein eigenes. Einen Flugplatz, zwei Abfangjäger, und dann reden wir über Landerechte.' },
        ],
      },
      {
        id: 'filter',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [
          { dauer: 6, blick: [30, -54], dist: [40, 28], neigung: [26, 20], drehung: [-25, -5] },
          { dauer: 7.4, blick: [30, -54], dist: [26, 60], neigung: [18, 36], drehung: [-5, 15] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'serrano', text: 'Vierzig Kisten, alle heil. Und da unten geht im Schacht ein Licht an.' },
          { ab: 6, speaker: 'serrano', text: 'Zum ersten Mal weiß ich, was in meinen Kisten war. Daran könnte ich mich gewöhnen.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'flak', at: [-54, -6], count: 1 },
      { side: 1, kind: 'flugplatz', at: [56, 6], tag: 'feld' },
      { side: 1, kind: 'kraftwerk', at: [66, -8] },
      { side: 1, kind: 'kraftwerk', at: [66, 22] },
      { side: 1, kind: 'turm', at: [44, 0] },
      { side: 1, kind: 'turm', at: [50, -12] },
      { side: 1, kind: 'turm', at: [46, 18] },
      { side: 1, kind: 'flak', at: [48, 8], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [42, 8], count: 4, order: 'posten' },
      { side: 1, kind: 'raketen', at: [40, 14], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [24, -46], count: 1, tag: 'sperre', order: 'posten' },
      { side: 1, kind: 'flak', at: [32, -44], count: 1, tag: 'sperre', order: 'posten' },
    ],
    objectives: [
      { id: 'platz', text: 'Baue einen Flugplatz', done: { type: 'have', kind: 'flugplatz', count: 1 } },
      { id: 'jaeger', text: 'Stelle zwei Abfangjäger auf', done: { type: 'have', kind: 'abfang', count: 2 } },
      { id: 'feld', text: 'Zerstöre den Flugplatz der Revision', done: { type: 'dead', tag: 'feld' }, marker: { at: [56, 6], r: 11 } },
      { id: 'filter', text: 'Setz die Filter mit den Transporthubschraubern vor der Grube ab', hidden: true, done: { type: 'arbeit', kind: 'transport', at: [30, -54], r: 9, seconds: 24 }, fail: { type: 'dead', tag: 'filter' }, marker: { at: [30, -54], r: 9 } },
      { id: 'beide', text: 'Beide Transporthubschrauber überstehen den Flug', optional: true, hidden: true, done: { type: 'objective', id: 'filter', status: 'erfuellt' }, fail: { type: 'dead', tag: 'filter', count: 1 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        funk('serrano', 'Kaserne, Fahrzeugwerk, Flugplatz. Der Flakpanzer bleibt bei den Baufahrzeugen, sie fangen gern mit denen an.'),
      ] },
      { id: 'l1', when: { type: 'time', at: 120 }, actions: [
        { type: 'spawn', side: 1, units: { heli: 1, geleit: 1 }, at: [44, -20], order: 'angriff' },
        funk('losch', 'Hier Losch, Revision. Dieser Luftraum ist wegen Inventur geschlossen.'),
      ] },
      { id: 'l2', when: { type: 'all', of: [{ type: 'time', at: 240 }, { type: 'not', of: { type: 'dead', tag: 'feld' } }] }, actions: [
        { type: 'spawn', side: 1, units: { heli: 2 }, at: [50, 24], order: 'angriff' },
        { type: 'spawn', side: 1, units: { abfang: 1 }, at: [54, 10], tag: 'jaeger' },
      ] },
      { id: 'l3', when: { type: 'all', of: [{ type: 'time', at: 380 }, { type: 'not', of: { type: 'dead', tag: 'feld' } }] }, actions: [
        { type: 'spawn', side: 1, units: { heli: 2, panzer: 1, geleit: 1 }, at: [44, -24], order: 'angriff' },
        funk('serrano', 'Die fliegen alle dieselbe Schneise. Meine Schneise. Wer die Karten gezeichnet hat, weiß auch, wo man wartet.'),
      ] },
      { id: 'l4', when: { type: 'all', of: [{ type: 'time', at: 520 }, { type: 'not', of: { type: 'dead', tag: 'feld' } }] }, actions: [
        { type: 'spawn', side: 1, units: { heli: 3, panzer: 1 }, at: [48, 24], order: 'angriff' },
      ] },
      { id: 'steht', when: { type: 'objective', id: 'platz', status: 'erfuellt' }, actions: [
        funk('serrano', 'Startbahn frei. Jäger zuerst, Bomber danach. Mit einem Lagezentrum baue ich auch die schweren.'),
      ] },
      { id: 'frei', when: { type: 'objective', id: 'feld', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'filter' }, { type: 'reveal', objective: 'beide' },
        { type: 'spawn', side: 0, units: { transport: 2 }, at: [-60, -8], tag: 'filter' }, { type: 'scout', at: [28, -48], r: 14 },
        funk('serrano', 'Der Himmel gehört wieder uns. Die Hubschrauber von Halmark sind beladen. Ja, ich habe sie immer noch.'),
        funk('serrano', 'Vor der Grube steht noch Flugabwehr. Erst aufräumen, dann ausladen.'),
      ] },
      { id: 'glocke', when: { type: 'after', trigger: 'frei', seconds: 25 }, actions: [
        falsch('hedda', 'Hier Rusk. Wir brauchen nichts. Drehen Sie um, der Schacht ist leer.'),
        funk('serrano', 'Ein Kunde, der abbestellt, während er erstickt. Und dahinter läutet meine Kiste. Wir liefern.'),
      ] },
    ],
  },
  // Luftangriff bei Nacht auf ein Archiv: Strom weg, Türme aus, Papiere holen, bevor sie brennen
  {
    id: 'zweite-ausfertigung', title: 'Zweite Ausfertigung', region: 'Archiv der Revision, Lager Neun', mapPos: { x: 34, y: 76 },
    teaser: 'Die Revision verbrennt ihre Papiere. Hol einen Lieferschein heraus, bevor er dran ist.',
    erzaehler: 'Es ist die vorletzte Nacht. In Lager Neun brennen Papiere, und mit jedem Blatt hat der Krieg ein bisschen weniger Schuldige. Serrano weiß, dass es von jeder Lieferung einen Durchschlag gibt. Sie hat selbst darauf bestanden.',
    briefing: [
      { speaker: 'serrano', text: 'Neunundzwanzigster Tag. Losch räumt auf. Aus dem Schornstein von Lager Neun kommt seit heute Mittag schwarzer Rauch. Das sind Akten.' },
      { speaker: 'arn', text: 'Kolb hat den Wagen, und er hat den Vertrag. Was fehlt Ihnen noch?' },
      { speaker: 'serrano', text: 'Der Durchschlag. Ich habe im Krieg eine Glocke geflogen, Frau Direktorin, und auf dem Zettel stand „zwei Stück“. Ich möchte wissen, wer das zweite bekommen hat.' },
    ],
    tips: [
      'Ohne Strom schießen die Türme nicht. Jagdbomber zerstören ein Kraftwerk mit wenigen Anflügen.',
      'Flakpanzer und Raketentrupps zuerst vom Boden aus angreifen, dann kommen die Bomber durch.',
      'Das Archiv nehmen Pioniere ein. Ein Frachtflugzeug setzt sie auch mitten im Lager ab.',
    ],
    debriefing: [
      { speaker: 'serrano', text: 'Lieferschein, zweite Ausfertigung. Zwei Bandmaschinen, zwei Mikrofone, zwei Glocken. Geliefert an zwei Adressen.' },
      { speaker: 'arn', text: 'Die erste ist Wagen 13. Und die zweite?' },
      { speaker: 'serrano', text: 'Geschwärzt. Mit so dickem Stift, dass man sieht, wie eilig er es hatte.' },
      { speaker: 'arn', text: 'Dann läutet irgendwo noch eine.' },
    ],
    par: 720, seed: 4, karte: 'stadt', player: 'thalvor', chef: 'serrano', enemy: 'thalvor', tageszeit: 'nacht', jahreszeit: 'herbst', start: { player: 'basis', enemy: 'keine' }, salt: 4200, zuschlag: { mittel: 0.08, schwer: 0.14 }, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'flugplatz', 'turm', 'mast'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'soeldner', 'geleit', 'panzer', 'flak', 'drohne', 'heli', 'abfang', 'raketer', 'jet', 'frachter', 'lkw'] },
    anfang: 'rauch', schluss: 'durchschlag',
    szenen: [
      {
        id: 'rauch',
        aktionen: [{ type: 'beschuss', at: [62, 6], r: 3, n: 5, sekunden: 6 }],
        bilder: [
          { dauer: 6.4, blick: { tag: 'archiv' }, dist: [50, 38], neigung: [26, 20], drehung: [40, 20] },
          { dauer: 6.8, blick: [-66, 0], nach: [-56, 0], dist: [50, 40], neigung: [32, 28], drehung: [-15, 5] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'serrano', text: 'Sie heizen mit Beweisen. Dreißig Regalmeter, ein Ofen. In sechzehn Minuten sind sie fertig.' },
          { ab: 6.6, speaker: 'serrano', text: 'Wir haben Bomber, Jäger und ein Frachtflugzeug. Alles, was man für eine Abholung braucht.' },
        ],
      },
      {
        id: 'durchschlag',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { pioniere: 1 }, at: [52, 4], tag: 'packer' }],
        bilder: [
          { dauer: 6.4, blick: { tag: 'archiv' }, nach: { tag: 'packer' }, dist: [38, 22], neigung: [24, 18], drehung: [25, 5] },
          { dauer: 6.6, blick: { tag: 'packer' }, dist: [15, 12], neigung: [16, 14], drehung: [5, -15] },
          { dauer: 6.6, blick: { tag: 'packer' }, dist: [12, 38], neigung: [14, 30], drehung: [-15, -40] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'serrano', text: 'Der Ofen ist noch heiß. Aber wer Akten verbrennt, vergisst immer den Durchschlag.' },
          { ab: 6.4, speaker: 'serrano', text: 'Hier. „Zwei Bahnglocken, eine Rechnung.“ Zwei Empfänger. Einer davon ist schwarz.' },
          { ab: 13, speaker: 'losch', text: 'Hier Losch. Frau Serrano, Sie haben da etwas, das es nicht gibt.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'geleit', at: [-54, 4], count: 2 },
      { side: 1, kind: 'lage', at: [60, 0], tag: 'archiv', schutz: true },
      { side: 1, kind: 'kraftwerk', at: [58, -34], tag: 'strom' },
      { side: 1, kind: 'kraftwerk', at: [58, 34], tag: 'strom' },
      { side: 1, kind: 'turm', at: [48, -8] },
      { side: 1, kind: 'turm', at: [48, 10] },
      { side: 1, kind: 'turm', at: [50, -26] },
      { side: 1, kind: 'turm', at: [50, 26] },
      { side: 1, kind: 'flak', at: [54, -28], count: 1, order: 'posten' },
      { side: 1, kind: 'flak', at: [54, 4], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [54, 28], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [42, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'soeldner', at: [46, 4], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [10, 4], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'strom', text: 'Zerstöre beide Kraftwerke der Revision', done: { type: 'dead', tag: 'strom' } },
      { id: 'archiv', text: 'Nimm das Archiv mit Pionieren ein, bevor alles verbrannt ist', done: { type: 'erobert', tag: 'archiv' }, fail: { type: 'time', at: 960 }, clock: 960, marker: { at: [60, 0], r: 11 } },
      { id: 'schein', text: 'Sucht den Lieferschein', hidden: true, done: { type: 'arbeit', kind: 'pioniere', at: [52, 2], r: 11, seconds: 40 }, marker: { at: [52, 2], r: 11 } },
      { id: 'puenktlich', text: 'Nimm das Archiv in zwölf Minuten ein', optional: true, done: { type: 'erobert', tag: 'archiv' }, fail: { type: 'time', at: 720 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        { type: 'scout', at: [58, -34], r: 8 }, { type: 'scout', at: [58, 34], r: 8 }, { type: 'scout', at: [60, 0], r: 9 },
        funk('serrano', 'Zwei Kraftwerke, eines nördlich, eines südlich vom Archiv. Ohne die sind alle Türme nur Möbel.'),
      ] },
      { id: 'notiz', when: { type: 'all', of: [{ type: 'time', at: 8 }, { type: 'folge', id: 'zettel' }] }, actions: [
        { type: 'salt', amount: 600 },
        funk('arn', 'Sie haben damals die Nummer vom Zettel abgeschrieben, Serrano. Damit habe ich den Etat für Lager Neun gefunden. Er gehört jetzt Ihnen.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 160 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2, heli: 1 }, at: [40, -36], order: 'angriff' },
      ] },
      { id: 'w2', when: { type: 'time', at: 330 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, heli: 1, raketen: 1 }, at: [40, 36], order: 'angriff' },
        falsch('arn', 'Hier Arn. Die Revision hat mir alles erklärt. Kommen Sie nach Hause, Serrano.'),
        funk('serrano', 'Die echte Arn hätte eine Quittung verlangt.'),
      ] },
      { id: 'w3', when: { type: 'time', at: 520 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, heli: 2, geleit: 1 }, at: [38, -30], order: 'angriff' },
      ] },
      { id: 'dunkel', when: { type: 'objective', id: 'strom', status: 'erfuellt' }, actions: [
        funk('serrano', 'Licht aus in Lager Neun. Pioniere los, zu Fuß oder am Fallschirm.'),
      ] },
      { id: 'knapp', when: { type: 'all', of: [{ type: 'time', at: 800 }, { type: 'not', of: { type: 'objective', id: 'archiv', status: 'erfuellt' } }] }, actions: [
        funk('serrano', 'Der Rauch wird heller. Das ist das letzte Regal.'),
      ] },
      { id: 'drin', when: { type: 'objective', id: 'archiv', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'schein' },
        funk('serrano', 'Drin! Grüner Durchschlag, sechs Wochen vor dem Krieg, Buchstabe G wie Glocke. Sucht!'),
        { type: 'spawn', side: 1, units: { panzer: 2, soeldner: 1 }, at: [44, -44], order: 'angriff', to: [54, 0] },
      ] },
      { id: 'zurueck', when: { type: 'after', trigger: 'drin', seconds: 16 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2, heli: 1 }, at: [44, 46], order: 'angriff', to: [54, 4] },
        funk('losch', 'Hier Losch. Einbruch in Lager Neun. Bitte alle vorhandenen Mitarbeiter dorthin.'),
      ] },
    ],
  },
];
