import { falsch, funk } from './funk';
import type { MissionDef } from './types';

/** Gerold Stahr, Varnholt: baut Panzer wie Tresore und hört einem Stück Metall an, woher es kommt */
export const STAHR: MissionDef[] = [
  // Geleitschutz für eine einzige, sehr langsame Bastion
  {
    id: 'kalter-stahl', title: 'Kalter Stahl', region: 'Talstraße vor Grenzfeld', mapPos: { x: 68, y: 26 },
    teaser: 'Bring einen einzigen, sehr langsamen Panzer durch drei Sperren.',
    erzaehler: 'Gerold Stahr hat drei Jahre an einer Bastion gebaut. Sie wiegt so viel wie eine Dorfkirche und fährt ungefähr so schnell. Heute soll sie zeigen, was sie aushält. Er geht nebenher.',
    briefing: [
      { speaker: 'grat', text: 'Vierter Tag. Halmark hat die Talstraße dreimal gesperrt. Meister Stahr, Ihr Panzer ist angeblich dafür gemacht.' },
      { speaker: 'stahr', text: 'Der Amboss ist nicht dafür gemacht, Herr Major. Er ist dagegen gemacht. Gegen alles.' },
      { speaker: 'grat', text: 'Er ist langsam.' },
      { speaker: 'stahr', text: 'Ein Hammer ist auch langsam, bis er unten ist.' },
    ],
    tips: [
      'Rüstwagen reparieren Fahrzeuge von selbst. Lass beide dicht hinter dem Amboss fahren.',
      'Schick Schützen gegen Raketentrupps vor. Die sind für den Amboss am gefährlichsten.',
      'Hinter der zweiten Sperre steht ein Kraftwerk. Ohne Strom schweigen die Türme.',
    ],
    debriefing: [
      { speaker: 'stahr', text: 'Hundertvierzehn Treffer, zwei Dellen. Die eine war schon vorher drin.' },
      { speaker: 'grat', text: 'Und was haben Sie da in der Hand?' },
      { speaker: 'stahr', text: 'Lag bei der letzten Sperre im Graben. Eine Glockenkrone, zersprungen. Frischer Guss, Bahnglocke. Wer gießt im Krieg Glocken?' },
    ],
    par: 240, seed: 9, player: 'varnholt', chef: 'stahr', enemy: 'halmark', tageszeit: 'mittag', jahreszeit: 'herbst', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    allowed: { buildings: [], units: [] },
    anfang: 'koloss', schluss: 'krone',
    szenen: [
      {
        id: 'koloss',
        bilder: [
          { dauer: 6.4, blick: { tag: 'amboss' }, dist: [23, 18], neigung: [22, 18], drehung: [116, 100] },
          { dauer: 6.6, blick: { tag: 'amboss' }, nach: [-34, 0], dist: [18, 44], neigung: [18, 26], drehung: [100, 70] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'stahr', text: 'Hören Sie das? Zwölf Zylinder, und jeder ist gut gelaunt.' },
          { ab: 5.8, speaker: 'stahr', text: 'Drei Sperren, eine Straße. Wir halten nicht an. Anhalten ist das Einzige, was er nicht mag.' },
        ],
      },
      {
        id: 'krone',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [{ dauer: 9, blick: { tag: 'amboss' }, dist: [26, 14], neigung: [20, 13], drehung: [30, -5] }],
        zeilen: [
          { ab: 0.5, speaker: 'stahr', text: 'Brav. Motor auslassen und abkühlen. Und du da, sag mir, wo du gegossen worden bist.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'bastion', at: [-58, 0], count: 1, tag: 'amboss', zaeh: 1.4 },
      { side: 0, kind: 'werkstatt', at: [-64, 2], count: 2, tag: 'ruest' },
      { side: 0, kind: 'panzer', at: [-54, 5], count: 2 },
      { side: 0, kind: 'schuetzen', at: [-54, -4], count: 3 },
      { side: 0, kind: 'sturm', at: [-56, 8], count: 2 },
      { side: 0, kind: 'moerser', at: [-62, -5], count: 1 },
      { side: 1, kind: 'schuetzen', at: [-26, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [-22, 6], count: 1, order: 'posten' },
      { side: 1, kind: 'turm', at: [2, -12] },
      { side: 1, kind: 'turm', at: [4, 10] },
      { side: 1, kind: 'kraftwerk', at: [20, 0] },
      { side: 1, kind: 'jaeger', at: [8, 0], count: 1, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [6, -6], count: 1, order: 'posten' },
      { side: 1, kind: 'panzer', at: [40, 4], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [42, -6], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'eins', text: 'Brich die erste Sperre auf', done: { type: 'hold', at: [-24, 2], r: 10, seconds: 3 }, fail: { type: 'dead', tag: 'amboss' }, marker: { at: [-24, 2], r: 10 } },
      { id: 'zwei', text: 'Brich die zweite Sperre auf', hidden: true, done: { type: 'hold', at: [6, 0], r: 14, seconds: 3 }, fail: { type: 'dead', tag: 'amboss' }, marker: { at: [6, 0], r: 14 } },
      { id: 'durch', text: 'Bring den Amboss bis Grenzfeld', hidden: true, done: { type: 'inZone', at: [52, 0], r: 11, count: 1, tag: 'amboss' }, fail: { type: 'dead', tag: 'amboss' }, marker: { at: [52, 0], r: 11 } },
      { id: 'heil', text: 'Beide Rüstwagen kommen durch', optional: true, done: { type: 'objective', id: 'durch', status: 'erfuellt' }, fail: { type: 'dead', tag: 'ruest', count: 1 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 1 }, actions: [
        { type: 'scout', at: [-24, 2], r: 9 },
        funk('stahr', 'Schützen nach vorn, Rüstwagen nach hinten, der Amboss in die Mitte. Wie beim Frühstück.'),
      ] },
      { id: 'weiter', when: { type: 'objective', id: 'eins', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'zwei' }, { type: 'scout', at: [6, 0], r: 13 }, { type: 'scout', at: [20, 0], r: 5 },
        funk('stahr', 'Das war das Tor. Jetzt kommt die Wand. Zwei Türme, und dahinter summt ein Kraftwerk.'),
      ] },
      { id: 'flanke', when: { type: 'after', trigger: 'weiter', seconds: 15 }, actions: [
        { type: 'spawn', side: 1, units: { spaeher: 2, schuetzen: 1 }, at: [-6, -46], order: 'angriff' },
      ] },
      { id: 'letzte', when: { type: 'objective', id: 'zwei', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'durch' }, { type: 'scout', at: [44, 0], r: 12 },
        falsch('grat', 'Hier Grat. Stahr, lassen Sie den Panzer stehen und sprengen Sie ihn.'),
        funk('stahr', 'Der Major hat gestern gesagt, der Amboss sei der einzige Kollege, der nicht widerspricht. Den sprengt er nicht. Weiter.'),
      ] },
      { id: 'hinten', when: { type: 'after', trigger: 'letzte', seconds: 12 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 1, raketen: 1 }, at: [26, 44], order: 'angriff' },
      ] },
    ],
  },
  // Produktion unter Beschuss: Die Schmiede muss stehen bleiben, bis alles geliefert ist
  {
    id: 'nachtschicht', title: 'Nachtschicht', region: 'Hammerwerk Stahr und Söhne', mapPos: { x: 82, y: 22 },
    teaser: 'Liefere zwei Bohrpanzer und zwei Bastionen, bevor es hell wird.',
    erzaehler: 'Das Hammerwerk hat noch nie eine Lieferung versäumt, weder bei Hochzeiten noch bei Hochwasser. Stahr sieht nicht ein, warum ein Luftangriff etwas daran ändern sollte.',
    briefing: [
      { speaker: 'grat', text: 'Fünfzehnter Tag. Ich brauche bis zum Morgen zwei Bohrpanzer und zwei Bastionen. In Tiefenrod wird bald gekämpft.' },
      { speaker: 'stahr', text: 'Dann eben Nachtschicht. Söhne habe ich keine, das steht nur am Schild. Aber vierzig Gesellen.' },
      { speaker: 'grat', text: 'Thalvor weiß von dem Werk.' },
      { speaker: 'stahr', text: 'Jeder weiß von dem Werk, Herr Major. Man hört es bis ins nächste Tal.' },
    ],
    tips: [
      'Die Schmiede steht schon. Für Bastionen brauchst du ein Fahrzeugwerk und ein Lagezentrum.',
      'Es zählt, was gleichzeitig dasteht. Schick die fertigen Panzer nicht zu weit nach vorn.',
      'Thalvor kommt auch durch die Luft. Zwei Flakpanzer neben der Schmiede reichen am Anfang.',
    ],
    debriefing: [
      { speaker: 'stahr', text: 'Geliefert um fünf Uhr vierzig. Rechnung liegt bei, zwei Prozent Nachlass wegen der Löcher im Dach.' },
      { speaker: 'grat', text: 'Und Ihre Glocke?' },
      { speaker: 'stahr', text: 'Ich habe sie an den Kran gehängt und angeschlagen. Zinn aus Halde Neun, gegossen in der alten Gießerei Sommerau. Die hat seit zehn Jahren zu. Angeblich.' },
    ],
    par: 560, seed: 7, karte: 'revier', player: 'varnholt', chef: 'stahr', enemy: 'thalvor', tageszeit: 'nacht', jahreszeit: 'herbst', start: { player: 'basis', enemy: 'keine' }, salt: 3600, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm', 'stollen'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'panzer', 'flak', 'werkstatt', 'bohrer', 'bastion', 'flakburg'] },
    anfang: 'hammer', schluss: 'morgen',
    szenen: [
      {
        id: 'hammer',
        bilder: [
          { dauer: 6.6, blick: { tag: 'schmiede' }, dist: [36, 25], neigung: [24, 18], drehung: [-35, -10] },
          { dauer: 6.2, blick: [-60, 0], nach: [-40, 0], dist: [46, 38], neigung: [28, 24], drehung: [-10, 15] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'stahr', text: 'Die Esse brennt, die Kannen sind voll. Zwei Bohrpanzer, zwei Bastionen, dann Feierabend.' },
          { ab: 6.6, speaker: 'stahr', text: 'Und wenn etwas vom Himmel fällt, dann bitte auf die Buchhaltung.' },
        ],
      },
      {
        id: 'morgen',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [{ dauer: 9.4, blick: { tag: 'schmiede' }, dist: [24, 52], neigung: [16, 32], drehung: [-10, 20] }],
        zeilen: [
          { ab: 0.5, speaker: 'stahr', text: 'Licht aus, Tor zu. Und jetzt seid alle mal still. Ich möchte diese Glocke noch einmal hören.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'schmiede', at: [-46, 4], tag: 'schmiede' },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 0, kind: 'flak', at: [-42, 10], count: 1 },
      { side: 0, kind: 'panzer', at: [-40, -4], count: 2 },
      { side: 0, kind: 'schuetzen', at: [-40, 2], count: 2 },
    ],
    objectives: [
      { id: 'bohrer', text: 'Baue zwei Bohrpanzer', done: { type: 'have', kind: 'bohrer', count: 2 }, fail: { type: 'any', of: [{ type: 'dead', tag: 'schmiede' }, { type: 'time', at: 900 }] }, clock: 900 },
      { id: 'bastion', text: 'Baue zwei Bastionen', done: { type: 'have', kind: 'bastion', count: 2 }, fail: { type: 'any', of: [{ type: 'dead', tag: 'schmiede' }, { type: 'time', at: 900 }] }, clock: 900 },
      { id: 'dach', text: 'Liefere eine Flakburg obendrauf', optional: true, done: { type: 'have', kind: 'flakburg', count: 1 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        funk('stahr', 'Erst Kaserne und Fahrzeugwerk, dann das Lagezentrum. Und zählt mir das Salz nach, Bastionen sind teuer.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 110 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2, schuetzen: 2 }, at: [40, -30], order: 'angriff', to: [-44, 4] },
      ] },
      { id: 'w2', when: { type: 'time', at: 220 }, actions: [
        { type: 'spawn', side: 1, units: { heli: 1, geleit: 2 }, at: [44, 20], order: 'angriff', to: [-44, 4] },
        funk('losch', 'Hier Losch, Revision. Meister Stahr, ich biete Ihnen das Dreifache, wenn Sie heute Nacht einfach schlafen.'),
        funk('stahr', 'Ich schlafe seit vierzig Jahren schlecht. Umsonst.'),
      ] },
      { id: 'w3', when: { type: 'time', at: 340 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, raketen: 2 }, at: [42, -34], order: 'angriff', to: [-44, 4] },
      ] },
      { id: 'halb', when: { type: 'objective', id: 'bohrer', status: 'erfuellt' }, actions: [
        funk('stahr', 'Zwei Bohrpanzer stehen im Hof. Die Hälfte ist geschafft, die schwerere kommt noch.'),
      ] },
      { id: 'w4', when: { type: 'time', at: 470 }, actions: [
        { type: 'spawn', side: 1, units: { heli: 2, panzer: 2 }, at: [44, 32], order: 'angriff', to: [-44, 4] },
        falsch('grat', 'Hier Grat. Der Auftrag ist storniert. Löschen Sie die Esse.'),
        funk('stahr', 'Ein Storno mit Geläut. Nachheizen!'),
      ] },
      { id: 'w5', when: { type: 'time', at: 620 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, geleit: 2, raketen: 1 }, at: [44, 0], order: 'angriff', to: [-44, 4] },
      ] },
    ],
  },
  // Offene Schlacht gegen eine lebende Basis um die Gießerei in der Mitte
  {
    id: 'der-guss', title: 'Der Guss', region: 'Gießerei Sommerau', mapPos: { x: 60, y: 78 },
    teaser: 'In der Mitte steht eine Gießerei, drüben eine ganze Armee. Hol dir die Gussform.',
    erzaehler: 'Eine Glocke vergisst ihre Form nicht, und eine Form vergisst ihre Glocken nicht. In Sommerau steht beides im selben Raum. Stahr hat seinen Hammer mitgebracht. Diesmal den kleinen.',
    briefing: [
      { speaker: 'stahr', text: 'Neunundzwanzigster Tag. Sommerau. Hier wurden die Glocken gegossen, die in den falschen Funksprüchen läuten.' },
      { speaker: 'krahl', text: 'Hier Krahl. Gerold, auf meinem Deckel steht vierzehn. Wenn es zwei Wagen gibt, gibt es auch zwei Glocken.' },
      { speaker: 'stahr', text: 'Das hören wir gleich. Drüben hat Thalvor eine ganze Basis stehen. Wir müssen sie nicht umwerfen. Nur lange genug beschäftigen.' },
    ],
    tips: [
      'Der Gegner baut selbst und greift an. Sichere zuerst deine Basis, dann geh in die Mitte.',
      'Pioniere nehmen die Gießerei ein. Danach müssen sie eine Weile an der Form arbeiten.',
      'Zwei Bastionen mit einem Rüstwagen halten die Mitte fast allein.',
    ],
    debriefing: [
      { speaker: 'stahr', text: 'Zwei Kerben in der Form. Also zwei Güsse. Beim zweiten war das Zinn knapp, und sie haben Blei genommen. Das macht den Ton tiefer. Einen halben, würde ich sagen.' },
      { speaker: 'grat', text: 'Das heißt, man kann sie unterscheiden?' },
      { speaker: 'stahr', text: 'Wagen 13 läutet hell. Der andere läutet dunkel. Und den hellen haben Sie schon, Herr Major.' },
    ],
    par: 720, seed: 3, karte: 'revier', player: 'varnholt', chef: 'stahr', enemy: 'thalvor', tageszeit: 'abend', jahreszeit: 'herbst', start: { player: 'basis', enemy: 'basis' }, salt: 3600, zuschlag: { schwer: 0.25 }, ai: { on: true, level: { normal: 'leicht', schwer: 'normal' }, schwer: 'leicht' },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'schmiede', 'turm', 'stollen'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'sturm', 'brand', 'panzer', 'moerser', 'flak', 'werkstatt', 'bohrer', 'bastion', 'flakburg', 'schlacke', 'lkw'] },
    anfang: 'schornstein', schluss: 'klang',
    szenen: [
      {
        id: 'schornstein',
        bilder: [
          { dauer: 6.6, blick: { tag: 'giesserei' }, dist: [48, 34], neigung: [26, 20], drehung: [35, 10] },
          { dauer: 6, blick: [-66, 0], nach: [-54, 0], dist: [50, 38], neigung: [32, 26], drehung: [-15, 5] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'stahr', text: 'Da drin habe ich gelernt. Der Ofen links raucht, der rechts zieht nicht. Seit vierzig Jahren.' },
          { ab: 6.6, speaker: 'stahr', text: 'Geht sorgsam damit um. Es ist die einzige Gießerei, die ich je leiden konnte.' },
        ],
      },
      {
        id: 'klang',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { pioniere: 1 }, at: [20, -3], tag: 'meister' }],
        bilder: [
          { dauer: 6.4, blick: { tag: 'meister' }, dist: [26, 17], neigung: [22, 16], drehung: [25, 5] },
          { dauer: 7, blick: { tag: 'meister' }, dist: [14, 34], neigung: [14, 26], drehung: [5, -20] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'stahr', text: 'Zwei Kerben. Der Geselle macht für jeden Guss eine. Das haben wir hier immer so gemacht.' },
          { ab: 6.6, speaker: 'stahr', text: 'Die zweite Glocke habe ich nie gehört. Aber ich weiß jetzt, wie sie klingt.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'panzer', at: [-54, -4], count: 2 },
      { side: 0, kind: 'pioniere', at: [-56, 6], count: 1 },
      { side: 1, kind: 'schmiede', at: [20, -13], tag: 'giesserei', schutz: true },
      { side: 1, kind: 'schuetzen', at: [10, -14], count: 3, order: 'posten' },
      { side: 1, kind: 'raketen', at: [16, -22], count: 1, order: 'posten' },
      { side: 1, kind: 'panzer', at: [12, -4], count: 2, order: 'posten' },
      { side: 1, kind: 'soeldner', at: [22, -4], count: 1, order: 'posten' },
      { side: 1, kind: 'raketen', at: [26, -20], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'giesserei', text: 'Nimm die Gießerei mit Pionieren ein', done: { type: 'erobert', tag: 'giesserei' }, marker: { at: [20, -13], r: 11 } },
      { id: 'form', text: 'Löst mit Pionieren die Gussform aus dem Boden', hidden: true, done: { type: 'arbeit', kind: 'pioniere', at: [20, -3], r: 10, seconds: 75 }, marker: { at: [20, -3], r: 10 } },
      { id: 'basis', text: 'Zerstöre die Kommandozentrale drüben', optional: true, done: { type: 'dead', tag: 'herz' }, marker: { at: [69, 0], r: 10 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        { type: 'scout', at: [20, -13], r: 11 },
        funk('stahr', 'Bastionen brauchen Zeit und Salz. Also fangt mit dem Salz an.'),
      ] },
      { id: 'angebot', when: { type: 'time', at: 200 }, actions: [
        funk('losch', 'Hier Losch. Die Gießerei wird heute abgeschrieben, Meister Stahr. Mit allem, was darin steht.'),
      ] },
      { id: 'drin', when: { type: 'objective', id: 'giesserei', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'form' },
        funk('stahr', 'Wir sind drin. Die Form sitzt fest im Boden. Drei Trupps mit Hebeln, und keiner benutzt Sprengstoff!'),
        { type: 'spawn', side: 1, units: { panzer: 1, geleit: 2 }, at: [36, -36], order: 'angriff', to: [20, -13] },
      ] },
      { id: 'gegen', when: { type: 'after', trigger: 'drin', seconds: 40 }, actions: [
        falsch('grat', 'Hier Grat. Stahr, zerschlagen Sie die Form, bevor sie dem Feind in die Hände fällt.'),
        funk('stahr', 'Hört genau hin. Das ist die helle. Danke, die hatte ich noch gebraucht.'),
        { type: 'spawn', side: 1, units: { panzer: 2, raketen: 1 }, at: [36, 38], order: 'angriff', to: [20, -6] },
      ] },
    ],
  },
];
