import { falsch, funk } from './funk';
import type { Condition, MissionDef } from './types';

const KEINE_PIONIERE: Condition = { type: 'not', of: { type: 'have', kind: 'pioniere', count: 1 } };
/** letzte Schicht: Auch der Ersatz ist gefallen, und kein anderer Pionier ist mehr da */
const ZUG_ODER_PIONIERE_WEG: Condition = { type: 'any', of: [{ type: 'zug', id: '904', ist: 'kaputt' }, { type: 'all', of: [{ type: 'dead', tag: 'ersatz' }, KEINE_PIONIERE] }] };

/** Varnholt: Major Grat und Hedda Rusk brauchen zwölf Lüfter und suchen einen Lokführer */
export const VARNHOLT: MissionDef[] = [
  // Kleines Lager, dann die Fracht einzeln vom Zug holen und rechtzeitig aufhören
  {
    id: 'zug-904', title: 'Zwölf Lüfter', region: 'Haltepunkt 47', mapPos: { x: 41, y: 70 },
    teaser: 'Hol die Lüfter für die Grube einzeln vom Zug. Und hör auf, bevor es zu spät ist.',
    briefing: [
      { speaker: 'hedda', text: 'Tag 1. In der Grube Tiefenrod wird die Luft schlecht. Unsere Lüfter stehen auf Zug 904, und der steht seit gestern Abend auf der Weißen Pfanne. Achthundert Leute sind unten und halten die Pumpen am Laufen.' },
      { speaker: 'grat', text: 'Halmark hat eine Wache davor gestellt. Ich habe höflich angefragt. Niemand geht ans Funkgerät.' },
      { speaker: 'hedda', text: 'Höflich haben wir also hinter uns. Ich habe drei Laster mit Kran. Jeder trägt einen Lüfter, und damit kriecht er.' },
    ],
    tips: [
      'Halte einen Laster dicht neben dem Zug an. Er lädt von selbst, fährt heim und kommt zurück.',
      'Ein beladener Laster ist langsam und wehrlos. Stell deine Trupps zwischen ihn und den Gegner.',
      'Pioniere können den Führerstand der Lok durchsuchen. Sie heilen auch Trupps und bergen Wracks.',
    ],
    debriefing: [
      { speaker: 'grat', text: 'Zwölf Lüfter waren bestellt, acht standen auf dem Zug. Hast du alle, die wir brauchen?' },
      { speaker: 'hedda', text: 'Es reicht zum Atmen. Aber ich habe die Mütze von Jaro hier, und Jaro lässt keine Lok allein. Er spricht mit ihr.' },
      { speaker: 'grat', text: 'Halmark sagt, sie hätten niemanden gefunden.' },
      { speaker: 'hedda', text: 'Dann hat ihn jemand anders gefunden.' },
    ],
    par: 480, seed: 3, player: 'varnholt', enemy: 'halmark', tageszeit: 'morgen', start: { player: 'basis', enemy: 'keine' }, salt: 900, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne'], units: ['bauwagen', 'laster', 'schuetzen', 'pioniere'] },
    fracht: { tag: 'kran', zug: '904', sekunden: 9, heim: [-58, 0], r: 11 },
    anfang: 'pfanne', schluss: 'muetze',
    szenen: [
      {
        id: 'pfanne',
        aktionen: [{ type: 'zug', id: '904', wagen: ['lok', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter'], ab: 0.6 }],
        bilder: [
          { dauer: 6, blick: [-66, 0], nach: [-60, 0], dist: [50, 40], neigung: [34, 30], drehung: [-20, 5] },
          { dauer: 7.4, blick: { zug: '904', versatz: 50 }, nach: { zug: '904', versatz: 14 }, dist: [34, 28], neigung: [24, 22], drehung: [-50, -30] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'hedda', text: 'Da vorn steht unsere Luft, Grat. Auf Rädern.' },
          { ab: 6.2, speaker: 'grat', text: 'Und davor steht Halmark. Bau dir ein Lager und hol dir Leute, dann reden wir mit ihnen.' },
        ],
      },
      {
        id: 'muetze',
        aktionen: [{ type: 'spawn', side: 0, units: { pioniere: 1 }, at: [-6, 24], tag: 'hedda' }],
        bilder: [
          { dauer: 6, blick: { zug: '904', versatz: 30 }, nach: { zug: '904', versatz: 4 }, dist: [26, 18], neigung: [22, 16], drehung: [-60, -40] },
          { dauer: 10, blick: { zug: '904', versatz: 1 }, dist: [15, 11], neigung: [16, 14], drehung: [-40, -65] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'hedda', text: 'Der Führerstand ist leer. Aber der Kaffee auf dem Pult dampft noch.' },
          { ab: 6.4, speaker: 'grat', text: 'Kennst du den Lokführer?' },
          { ab: 10, speaker: 'hedda', text: 'Das ist die Mütze von meinem Bruder.' },
        ],
      },
    ],
    place: [
      { side: 1, kind: 'schuetzen', at: [-7, -8], count: 2, tag: 'wache', order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [-6, 14], count: 1, tag: 'wache', order: 'posten' },
      { side: 1, kind: 'spaeher', at: [-9, 2], count: 2, tag: 'wache', order: 'posten' },
    ],
    objectives: [
      { id: 'kaserne', text: 'Baue mit dem Baufahrzeug eine Kaserne', done: { type: 'have', kind: 'kaserne', count: 1 } },
      { id: 'trupps', text: 'Stelle fünf Schützentrupps auf', hidden: true, done: { type: 'have', kind: 'schuetzen', count: 5 } },
      { id: 'wache', text: 'Vertreibe die Wache am Zug', hidden: true, done: { type: 'dead', tag: 'wache' }, marker: { at: [-7, 2], r: 14 } },
      { id: 'vier', text: 'Bringe vier Lüfter ins Lager', hidden: true, done: { type: 'fracht', count: 4 }, fail: { type: 'dead', tag: 'kran' }, marker: { at: [-3, 0], r: 12 } },
      { id: 'sechs', text: 'Hol zwei weitere Lüfter', hidden: true, done: { type: 'fracht', count: 6 }, fail: { type: 'dead', tag: 'kran' }, marker: { at: [-3, 0], r: 12 } },
      { id: 'abzug', text: 'Zieh alle Leute und Laster vom Zug ab', hidden: true, done: { type: 'all', of: [{ type: 'not', of: { type: 'inZone', at: [0, 0], r: 34, count: 1 } }, { type: 'not', of: { type: 'fracht', count: 1, unterwegs: true } }] } },
      { id: 'lok', text: 'Durchsuche mit Pionieren den Führerstand der Lok', optional: true, hidden: true, done: { type: 'arbeit', kind: 'pioniere', at: [-3, 21], r: 8, seconds: 12 }, marker: { at: [-3, 21], r: 8 } },
    ],
    triggers: [
      { id: 'hallo', when: { type: 'time', at: 2 }, actions: [
        funk('hedda', 'Meine zwei Baufahrzeuge stehen neben der Kommandozentrale. Wähl eines aus und lass es eine Kaserne bauen.'),
      ] },
      { id: 'kaserne-steht', when: { type: 'objective', id: 'kaserne', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'trupps' },
        funk('grat', 'Gut. Fünf Schützentrupps, dann fahren wir. Das zweite Fahrzeug kann solange ein Salzwerk bauen.'),
      ] },
      { id: 'abmarsch', when: { type: 'objective', id: 'trupps', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'wache' }, { type: 'reveal', objective: 'lok' }, { type: 'scout', at: [-4, 2], r: 14 },
        funk('grat', 'Der Zug steht hinter dem Pass, mitten auf der Strecke. Vertreib die Wache. Und nimm Pioniere mit, Hedda will in die Lok.'),
      ] },
      { id: 'laden', when: { type: 'objective', id: 'wache', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'vier' },
        { type: 'spawn', side: 0, units: { laster: 3 }, at: [-50, 0], tag: 'kran' }, { type: 'send', tag: 'kran', to: [-6, -6] },
        funk('hedda', 'Meine drei Laster rollen. Zwei Meter hoch und eine Tonne schwer ist so ein Lüfter. Haltet mir die Straße frei!'),
      ] },
      { id: 'streife1', when: { type: 'after', trigger: 'laden', seconds: 28 }, actions: [
        funk('grat', 'Halmark schickt Spähwagen. Sie wollen zu den Lastern, nicht zu uns.'),
        { type: 'spawn', side: 1, units: { spaeher: 2 }, at: [44, -8], order: 'angriff', to: [-20, 12] },
      ] },
      { id: 'streife2', when: { type: 'after', trigger: 'laden', seconds: 70 }, actions: [
        { type: 'spawn', side: 1, units: { spaeher: 1, schuetzen: 2 }, at: [40, 50], order: 'angriff', to: [-8, 6] },
      ] },
      { id: 'kompanie', when: { type: 'objective', id: 'vier', status: 'erfuellt' }, actions: [
        funk('grat', 'Vier sind im Lager. Und von Osten kommt Licht, viel Licht. Das ist eine ganze Kompanie.'),
        { type: 'frage', id: 'weiter', text: 'Vier Lüfter sind im Lager, Halmark rückt mit einer Kompanie an. Was tust du?', optionen: ['Abziehen', 'Noch zwei holen'], zeit: 20, sonst: 0 },
        { type: 'spawn', side: 1, units: { schuetzen: 3, spaeher: 1, raketen: 1 }, at: [66, -4], order: 'angriff', to: [-6, 0] },
      ] },
      { id: 'genug', when: { type: 'wahl', frage: 'weiter', wahl: 0 }, actions: [
        { type: 'pendeln', an: false }, { type: 'entfaellt', objective: 'sechs' }, { type: 'reveal', objective: 'abzug' },
        funk('hedda', 'Vier. Damit bekommen wir Luft, wenn wir gut rechnen. Alle weg vom Zug!'),
      ] },
      { id: 'gier', when: { type: 'wahl', frage: 'weiter', wahl: 1 }, actions: [
        { type: 'reveal', objective: 'sechs' },
        funk('hedda', 'Noch zwei. Unten zählt jeder Lüfter. Halt mir die Kompanie vom Leib!'),
      ] },
      { id: 'zweite', when: { type: 'after', trigger: 'gier', seconds: 45 }, actions: [
        { type: 'spawn', side: 1, units: { schuetzen: 2, spaeher: 2, panzer: 1 }, at: [50, 44], order: 'angriff', to: [-6, 0] },
        funk('grat', 'Noch mehr, aus dem Süden, mit einem Panzer. Beeil dich.'),
      ] },
      { id: 'sechs-da', when: { type: 'objective', id: 'sechs', status: 'erfuellt' }, actions: [
        { type: 'merke', id: 'sechs' }, { type: 'pendeln', an: false }, { type: 'reveal', objective: 'abzug' },
        funk('hedda', 'Sechs! Das vergesse ich dir nicht, und die da unten auch nicht. Jetzt aber weg.'),
      ] },
      { id: 'gefunden', when: { type: 'objective', id: 'lok', status: 'erfuellt' }, actions: [
        funk('hedda', 'Ein Vesperbrot, ein Dienstplan und kein Tropfen Blut. Der ist nicht geflohen. Der ist mitten im Kaffee aufgestanden.'),
      ] },
    ],
  },
  // Rückzug ohne Basis: Fälschung, Lawine, alter Stollen
  {
    id: 'weisse-lampen', title: 'Weiße Lampen', region: 'Senke am Kaltjoch', mapPos: { x: 50, y: 41 },
    teaser: 'Bring fünf Wagen mit Verwundeten nach Hause, bevor der Berg den Weg verschließt.',
    briefing: [
      { speaker: 'grat', text: 'Neunte Nacht, das Kaltjoch. Ich habe den Pass angegriffen und nicht bekommen. Das war meine Entscheidung.' },
      { speaker: 'hedda', text: 'Fünf Wagen mit Verwundeten stehen in der Senke. Ich habe weiße Lampen aufgesetzt, damit jeder sieht, was sie sind.' },
      { speaker: 'grat', text: 'Zehn Mal habe ich Halmark um eine Stunde Feuerpause gebeten. Ich frage noch ein elftes Mal.' },
    ],
    tips: [
      'Es gibt keine Basis und keinen Nachschub. Halte die Wagen hinter der Truppe.',
      'Pioniere reparieren Wagen und versorgen Trupps, sobald ihr anhaltet.',
      'Zum Graben schickst du Pioniere in den markierten Kreis und lässt sie dort stehen. Zwei Trupps sind doppelt so schnell.',
    ],
    debriefing: [
      { speaker: 'hedda', text: 'Die Wagen sind drüben. Ich habe die Lampen abgenommen. Zwei hatten Einschüsse.' },
      { speaker: 'grat', text: 'Unter der Lawine lagen noch einundvierzig. Halmark hat mitgegraben, mit bloßen Händen. Leute, die auf Lampen schießen lassen, graben nicht.' },
      { speaker: 'hedda', text: 'Wer hat dann mit uns geredet?' },
    ],
    par: 420, seed: 14, player: 'varnholt', enemy: 'halmark', tageszeit: 'nacht', jahreszeit: 'winter', start: { player: 'keine', enemy: 'keine' }, salt: 0, zuschlag: { schwer: 0.3 }, ai: { on: false },
    allowed: { buildings: [], units: [] },
    anfang: 'senke', schluss: 'lampe',
    szenen: [
      {
        id: 'senke',
        bilder: [
          { dauer: 6, blick: { tag: 'wagen' }, dist: [20, 16], neigung: [20, 18], drehung: [50, 25] },
          { dauer: 6.4, blick: { tag: 'wagen' }, dist: [30, 48], neigung: [28, 36], drehung: [25, 0] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'grat', text: 'Hier Grat an das Kaltjoch. Ich bitte um eine Stunde Feuerpause. Ich habe Verwundete.' },
          { ab: 6, speaker: 'hedda', text: 'Elf Mal, Grat. Es rauscht nur. Wir verladen weiter, und du hältst uns den Rücken frei.' },
        ],
      },
      {
        id: 'pass',
        aktionen: [
          { type: 'ruhe', an: true }, { type: 'sammeln', at: [6, 26], r: 14, ausser: 'vorhut' }, { type: 'beschuss', at: [-20, 0], r: 9, n: 14, sekunden: 3.4 },
          { type: 'lawine', von: [-22, 0], nach: [8, 0], r: 9 }, { type: 'lawine', von: [26, -4], nach: [4, -4], r: 9 },
        ],
        bilder: [
          { dauer: 3.4, blick: [-18, 0], nach: [-10, 0], dist: [44, 40], neigung: [22, 22], drehung: [-150, -160] },
          { dauer: 7, blick: [0, 0], nach: [0, 8], dist: [54, 60], neigung: [28, 34], drehung: [-165, -180] },
          { dauer: 5.2, blick: { tag: 'wagen' }, dist: [26, 22], neigung: [24, 22], drehung: [10, 30] },
        ],
        zeilen: [
          { ab: 0.3, speaker: 'hedda', text: 'Granaten! Auf dem Hang, über der Straße!' },
          { ab: 3.6, speaker: 'grat', text: 'Halt! Alle halten! Der Berg kommt!' },
          { ab: 10.6, speaker: 'hedda', text: 'Die Straße ist weg. Die drei vorderen Wagen auch.' },
        ],
      },
      {
        id: 'lampe',
        aktionen: [{ type: 'spawn', side: 0, units: { laster: 1, schuetzen: 1 }, at: [14, 16], tag: 'letzter', last: 'verwundete' }, { type: 'beschuss', at: [21, 16], r: 4, n: 6, sekunden: 2 }],
        bilder: [
          { dauer: 5, blick: [20, 16], dist: [40, 34], neigung: [30, 26], drehung: [-20, -5] },
          { dauer: 14.6, blick: { tag: 'letzter' }, dist: [16, 12], neigung: [18, 15], drehung: [30, 55] },
        ],
        zeilen: [
          { ab: 0.4, speaker: 'hedda', text: 'Der Eingang ist zu. Hier folgt uns keiner mehr.' },
          { ab: 5.2, speaker: 'grat', text: 'Er hat mich „Herr Major“ genannt. Wir haben zwei Jahre im selben Zelt geschlafen.' },
          { ab: 11, speaker: 'hedda', text: 'Und?' },
          { ab: 14, speaker: 'grat', text: 'Das war nicht Brandt.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'laster', at: [2, 46], count: 5, tag: 'wagen', last: 'verwundete' },
      { side: 0, kind: 'panzer', at: [-8, 36], count: 3 },
      { side: 0, kind: 'panzer', at: [12, 38], count: 1 },
      { side: 0, kind: 'schuetzen', at: [-6, 40], count: 4 },
      { side: 0, kind: 'raketen', at: [4, 38], count: 2 },
      { side: 0, kind: 'brand', at: [8, 34], count: 1 },
      { side: 0, kind: 'pioniere', at: [4, 50], count: 2 },
    ],
    objectives: [
      { id: 'senke', text: 'Halte die Senke, bis alle Verwundeten verladen sind', done: { type: 'time', at: 75 }, fail: { type: 'dead', tag: 'wagen', count: 3 }, clock: 75, marker: { at: [2, 44], r: 14 } },
      { id: 'nordpass', text: 'Fahrt mit Licht zum Nordpass', hidden: true, done: { type: 'any', of: [{ type: 'szene', id: 'pass' }, { type: 'inZone', at: [2, -40], r: 10, count: 3, tag: 'wagen' }] }, fail: { type: 'dead', tag: 'wagen', count: 3 }, marker: { at: [2, -40], r: 10 } },
      { id: 'graben', text: 'Stell Pioniere in den markierten Kreis und räume den alten Stollen frei', hidden: true, done: { type: 'arbeit', kind: 'pioniere', at: [19, 16], r: 7, seconds: 150 }, fail: { type: 'any', of: [{ type: 'dead', tag: 'wagen', count: 3 }, { type: 'dead', tag: 'ersatz' }] }, marker: { at: [19, 16], r: 7 }, eingang: { dx: -3.5, dz: -3.5, grad: 20 } },
      { id: 'heim', text: 'Bring die Wagen in den Stollen', hidden: true, done: { type: 'all', of: [{ type: 'angekommen', tag: 'wagen', count: 3 }, { type: 'not', of: { type: 'inZone', at: [0, 0], r: 200, count: 1, tag: 'wagen' } }] }, fail: { type: 'dead', tag: 'wagen', count: 3 }, marker: { at: [20, 16], r: 9 } },
      { id: 'alle', text: 'Alle fünf Wagen kommen an', optional: true, done: { type: 'angekommen', tag: 'wagen', count: 5 }, fail: { type: 'dead', tag: 'wagen', count: 1 } },
    ],
    triggers: [
      { id: 'verfolger1', when: { type: 'time', at: 14 }, actions: [
        funk('grat', 'Sie kommen uns nach, durch die Lücke im Westen. Die Panzer nach vorn, die Wagen bleiben hinten.'),
        { type: 'spawn', side: 1, units: { spaeher: 2, schuetzen: 2 }, at: [-44, 34], order: 'angriff', to: [2, 44] },
      ] },
      { id: 'verfolger2', when: { type: 'time', at: 46 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 2 }, at: [-44, 34], order: 'angriff', to: [2, 44] },
      ] },
      { id: 'antwort', when: { type: 'objective', id: 'senke', status: 'erfuellt' }, actions: [
        falsch('brandt', 'Hier Oberst Brandt. Feuerpause gewährt, Herr Major. Fahrt mit Licht durch den Nordpass.'),
        funk('hedda', 'Er hat geantwortet! Lampen an, wir fahren am Gleis entlang nach Norden.'),
        { type: 'reveal', objective: 'nordpass' }, { type: 'scout', at: [2, -40], r: 8 },
        { type: 'spawn', side: 0, units: { laster: 3 }, at: [2, 26], tag: 'vorhut', schutz: true, last: 'verwundete', order: 'posten' }, { type: 'send', tag: 'vorhut', to: [-3, 0] },
      ] },
      { id: 'lawine', when: { type: 'all', of: [{ type: 'after', trigger: 'antwort', seconds: 9 }, { type: 'any', of: [{ type: 'inZone', at: [0, 10], r: 16, count: 1, tag: 'wagen' }, { type: 'inZone', at: [0, 4], r: 14, count: 3 }] }] }, actions: [
        { type: 'schutz', tag: 'vorhut', an: false }, { type: 'szene', id: 'pass' },
        { type: 'reveal', objective: 'graben' }, { type: 'scout', at: [19, 16], r: 9 }, { type: 'focus', at: [19, 16] },
      ] },
      { id: 'stollen', when: { type: 'after', trigger: 'lawine', seconds: 1 }, actions: [
        { type: 'ruhe', an: false },
        funk('hedda', 'Links am Felsen ist der alte Kuxer Stollen, halb verschüttet. Meine Pioniere graben ihn frei. Er kommt auf unserer Seite wieder heraus.'),
        funk('grat', 'Um die Vorderen kümmern sich Brandts Leute, ich sehe Schaufeln. Um uns kümmert sich gerade die Zweite Brigade.'),
      ] },
      { id: 'w1', when: { type: 'after', trigger: 'stollen', seconds: 12 }, actions: [
        { type: 'spawn', side: 1, units: { spaeher: 2, schuetzen: 2 }, at: [38, 36], order: 'angriff', to: [16, 18] },
      ] },
      { id: 'w2', when: { type: 'after', trigger: 'stollen', seconds: 38 }, actions: [
        funk('grat', 'Zweite Welle, aus dem Westen. Haltet den Eingang!'),
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 2 }, at: [-44, 34], order: 'angriff', to: [16, 18] },
      ] },
      // Ohne Pioniere ließe sich der Stollen nie öffnen, und Nachschub gibt es hier nicht
      { id: 'ersatz', when: { type: 'all', of: [{ type: 'after', trigger: 'stollen', seconds: 2 }, KEINE_PIONIERE, { type: 'not', of: { type: 'objective', id: 'graben', status: 'erfuellt' } }] }, actions: [
        { type: 'spawn', side: 0, units: { pioniere: 2 }, at: [6, 26], tag: 'ersatz' },
        funk('hedda', 'Niemand gräbt mehr! Ich nehme zwei Trupps von den Wagen. Passt auf sie auf, das sind die letzten.'),
      ] },
      { id: 'offen', when: { type: 'objective', id: 'graben', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'heim' }, { type: 'ausgang', tag: 'wagen', at: [20, 16], r: 9 },
        funk('hedda', 'Er ist offen! Einer nach dem anderen hinein, Licht an lassen. Hinter dem letzten sprenge ich.'),
      ] },
      { id: 'w3', when: { type: 'after', trigger: 'offen', seconds: 4 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, raketen: 1, spaeher: 1 }, at: [38, 36], order: 'angriff', to: [16, 18] },
      ] },
    ],
  },
  // Strom zwischen drei Schächten einteilen, ein Umspannwerk zurückholen
  {
    id: 'grubenluft', title: 'Grubenluft', region: 'Grube Tiefenrod', mapPos: { x: 84, y: 72 },
    teaser: 'Hol 811 Bergleute durch drei Schächte nach oben. Der Strom reicht nur für zwei.',
    briefing: [
      { speaker: 'hedda', text: 'Tag 17. Thalvor will die Lüfter zurück, weil sie nicht bezahlt seien. Wenn sie stehen bleiben, ersticken unten achthundertelf Leute.' },
      { speaker: 'weller', text: 'Aber, aber, Obersteigerin. Laut meinen Akten ist die Grube seit einer Woche geräumt. Da wird sich doch niemand verzählt haben?' },
      { speaker: 'hedda', text: 'Ich zähle jeden, der einfährt, Kommissar. Drei Schächte, und das Umspannwerk schafft zwei. Also schalten wir um, bis alle oben sind.' },
    ],
    tips: [
      'Tippe in der Grubentafel auf einen Schacht, um ihm Strom zu geben. Ein anderer geht dafür aus.',
      'Ohne Strom wird die Luft knapp. Ist sie weg, fällt der Schacht aus, und seine Leute müssen zu den anderen laufen.',
      'Halte Pioniere in Reserve. Nur sie können ein Umspannwerk zurückholen.',
    ],
    debriefing: [
      { speaker: 'grat', text: 'Weller ist fort. In seinem Schreibtisch lag der Kaufvertrag. Er hat die Grube an Thalvor verkauft, leer geräumt, mit Unterschrift.' },
      { speaker: 'jaro', text: 'Ich habe sie gesehen, an dem Abend. Sie haben den letzten Wagen abgehängt, und darin hat jemand geredet. Mit fünf Stimmen. Es war aber nur einer drin.' },
      { speaker: 'hedda', text: 'Und dann bist du in die Grube gelaufen. Statt nach Hause.' },
      { speaker: 'jaro', text: 'Du zählst doch immer. Ich dachte, dort findest du mich zuerst.' },
    ],
    par: 560, seed: 16, player: 'varnholt', enemy: 'thalvor', tageszeit: 'abend', jahreszeit: 'herbst', start: { player: 'basis', enemy: 'keine' }, salt: 2600, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'sturm', 'moerser', 'panzer', 'flak', 'brand', 'lkw'] },
    grube: { schaechte: [{ name: 'Nordschacht', tag: 'nord', leute: 250 }, { name: 'Mittelschacht', tag: 'mitte', leute: 321 }, { name: 'Südschacht', tag: 'sued', leute: 240 }], zugleich: 2, jeSekunde: 1.05, luft: 85, umspannwerk: 'werk' },
    anfang: 'korb', schluss: 'gezaehlt',
    szenen: [
      {
        id: 'korb',
        bilder: [
          { dauer: 6, blick: { tag: 'mitte' }, dist: [24, 19], neigung: [22, 20], drehung: [40, 15] },
          { dauer: 6.6, blick: { tag: 'werk' }, nach: { tag: 'mitte' }, dist: [34, 50], neigung: [28, 38], drehung: [10, 0] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'hedda', text: 'Achthundertelf sind unten. Der Korb fasst dreißig. Es dauert, so lange es dauert.' },
          { ab: 6, speaker: 'hedda', text: 'Das Umspannwerk trägt zwei Schächte, nie drei. Wer keinen Strom hat, hält die Luft an.' },
        ],
      },
      {
        id: 'gezaehlt',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { pioniere: 1, schuetzen: 1 }, at: [-32, 14], tag: 'liste' }],
        bilder: [
          { dauer: 5, blick: { tag: 'mitte' }, dist: [30, 24], neigung: [26, 22], drehung: [30, 15] },
          { dauer: 11.5, blick: { tag: 'liste' }, dist: [15, 11], neigung: [18, 14], drehung: [20, 50] },
        ],
        zeilen: [
          { ab: 0.4, speaker: 'hedda', text: 'Der letzte Korb. Haken dran.' },
          { ab: 4.6, speaker: 'hedda', text: 'Achthundertelf sind eingefahren. Ich zähle achthundertzwölf.' },
          { ab: 10.6, speaker: 'jaro', text: 'Sie sind nicht wegen der Lüfter hier, Hedda. Sie suchen mich.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kaserne', at: [-54, -16] },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 0, kind: 'stollen', at: [-40, 12], tag: 'mitte' },
      { side: 0, kind: 'stollen', at: [-42, 48], tag: 'sued' },
      { side: 0, kind: 'stollen', at: [-42, -50], tag: 'nord' },
      { side: 0, kind: 'kraftwerk', at: [-48, 28], tag: 'werk', schutz: true },
      { side: 0, kind: 'turm', at: [-34, 50] },
      { side: 0, kind: 'turm', at: [-34, -52] },
      { side: 0, kind: 'panzer', at: [-44, 4], count: 2 },
      { side: 0, kind: 'raketen', at: [-38, 44], count: 1 },
      { side: 0, kind: 'raketen', at: [-38, -46], count: 1 },
      { side: 0, kind: 'pioniere', at: [-56, 14], count: 1 },
    ],
    objectives: [
      { id: 'leute', text: 'Bring alle Bergleute nach oben', done: { type: 'gerettet', count: 811 }, fail: { type: 'schachtaus', count: 2 } },
      { id: 'werk', text: 'Hol das Umspannwerk mit Pionieren zurück', hidden: true, done: { type: 'erobert', tag: 'werk' }, marker: { at: [-48, 28], r: 9 } },
      { id: 'alle', text: 'Kein Schacht fällt aus', optional: true, done: { type: 'gerettet', count: 811 }, fail: { type: 'schachtaus', count: 1 } },
    ],
    triggers: [
      { id: 'sechs', when: { type: 'folge', id: 'sechs' }, actions: [{ type: 'luft', faktor: 1.35 }] },
      { id: 'start', when: { type: 'time', at: 3 }, actions: [
        funk('hedda', 'Nord- und Mittelschacht laufen. In einer Minute braucht der Südschacht Luft, dann schaltest du um. Behalte die Tafel im Auge.'),
      ] },
      { id: 'dank', when: { type: 'all', of: [{ type: 'folge', id: 'sechs' }, { type: 'time', at: 14 }] }, actions: [
        funk('hedda', 'Übrigens laufen sechs Lüfter statt vier. Die Luft hält länger, als sie müsste. Das warst du.'),
      ] },
      { id: 'mahnung', when: { type: 'time', at: 45 }, actions: [
        funk('kolb', 'Hier Kolb, Werkschutz Thalvor. Ich habe eine Pfändungsliste mit Lüftern. Ich habe mir das nicht ausgesucht.'),
        funk('grat', 'Dann suchen Sie sich etwas anderes aus.'),
      ] },
      { id: 'p1', when: { type: 'time', at: 62 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 3, schuetzen: 2 }, at: [36, 54], order: 'angriff', to: [-40, 50] },
      ] },
      { id: 'p2', when: { type: 'time', at: 125 }, actions: [
        funk('hedda', 'Sie kommen am anderen Hang. Die fahren schneller, als ich gucken kann.'),
        { type: 'spawn', side: 1, units: { geleit: 2, panzer: 2 }, at: [36, -52], order: 'angriff', to: [-40, -50] },
      ] },
      { id: 'weller', when: { type: 'gerettet', count: 330 }, actions: [
        { type: 'seite', tag: 'werk', side: 1 }, { type: 'reveal', objective: 'werk' }, { type: 'focus', at: [-48, 28] },
        { type: 'spawn', side: 1, units: { schuetzen: 2 }, at: [-44, 32], order: 'posten' },
        funk('weller', 'Hier Kommissar Weller. Ich habe den Strom abgestellt. Eine geräumte Grube braucht keinen, nicht wahr?'),
        funk('hedda', 'Er sitzt im Umspannwerk! Alle Schächte stehen. Pioniere hin, sofort!'),
      ] },
      { id: 'zurueck', when: { type: 'objective', id: 'werk', status: 'erfuellt' }, actions: [
        funk('hedda', 'Der Strom ist wieder da. Weller ist durch den Kabelschacht verschwunden. Freundlich gegrüßt hat er auch noch.'),
      ] },
      { id: 'p3', when: { type: 'after', trigger: 'zurueck', seconds: 14 }, actions: [
        funk('grat', 'Eine ganze Kolonne, geradewegs zum mittleren Schacht. Kolb fährt vorneweg.'),
        { type: 'spawn', side: 1, units: { geleit: 4, panzer: 2 }, at: [30, -13], tag: 'kolb', order: 'posten', schutz: true }, { type: 'send', tag: 'kolb', to: [-16, 0] },
      ] },
      { id: 'zoegern', when: { type: 'after', trigger: 'p3', seconds: 8 }, actions: [
        funk('kolb', 'Ist es wahr, dass da unten noch Leute sind? Bei uns heißt es, die Grube sei geräumt.'),
        funk('hedda', 'Dreihundert. Wollen Sie die Namen?'),
        funk('arn', 'Kolb, brechen Sie das Gespräch ab. Die Kolonne fährt weiter.'),
      ] },
      { id: 'kolb', when: { type: 'after', trigger: 'p3', seconds: 22 }, actions: [
        { type: 'schutz', tag: 'kolb', an: false }, { type: 'seite', tag: 'kolb', side: 0 },
        funk('kolb', 'Hier Kolb. Meine Wagen haben gerade die Richtung verloren. Alle. Gleichzeitig. Wo sollen wir uns hinstellen, Frau Rusk?'),
      ] },
      { id: 'p4', when: { type: 'after', trigger: 'kolb', seconds: 20 }, actions: [
        funk('grat', 'Jetzt kommt die Revision selbst. Schwarze Wagen, keine Kennzeichen, von beiden Seiten.'),
        { type: 'spawn', side: 1, units: { panzer: 3, geleit: 2, saboteure: 1 }, at: [36, 54], order: 'angriff', to: [-40, 50] },
        { type: 'spawn', side: 1, units: { panzer: 2, soeldner: 2 }, at: [36, -52], order: 'angriff', to: [-40, -50] },
      ] },
      { id: 'p5', when: { type: 'after', trigger: 'p4', seconds: 75 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 4, raketen: 2, geleit: 2 }, at: [42, -13], order: 'angriff', to: [-38, 12] },
      ] },
      { id: 'bald', when: { type: 'gerettet', count: 700 }, actions: [
        funk('hedda', 'Siebenhundert. Ich habe mir jedes Gesicht angesehen. Weiter.'),
      ] },
    ],
  },
  // Vormarsch mit einem Zug, der repariert und versorgt; am Schluss versagen die Bremsen
  {
    id: 'letzte-schicht', title: 'Letzte Schicht', region: 'Strecke nach Quarn', mapPos: { x: 80, y: 53 },
    teaser: 'Bring Zug 904 mit den Familien aus Dreital durch. Er ist deine Basis, und er fährt nur auf heilem Gleis.',
    briefing: [
      { speaker: 'jaro', text: 'Tag 30, zwanzig Uhr. Dreital wird geräumt, diesmal wirklich. Hinter mir sitzen Familien in drei Wagen, dahinter die letzten Lüfter.' },
      { speaker: 'grat', text: 'Die Strecke nach Quarn ist an zwei Stellen gesprengt, und die Revision hat sich quer darüber eingegraben. Wir gehen zu Fuß voraus.' },
      { speaker: 'hedda', text: 'Im Gepäckwagen ist eine Werkstatt. Wer nah am Zug steht, wird versorgt. Also lauft nicht zu weit weg.' },
    ],
    tips: [
      'Der Zug fährt erst weiter, wenn Pioniere das Gleis repariert haben. Räumt zuerst den Platz frei.',
      'Neben dem Zug werden Fahrzeuge repariert und Trupps versorgt. Zieh Angeschlagene dorthin zurück.',
      'Die Festung der Revision ist zu stark für einen Frontalangriff. Unter ihr liegt ein alter Stollen.',
    ],
    debriefing: [
      { speaker: 'hedda', text: 'Alle drüben. Ich habe gezählt, zweimal. Einer fehlt.' },
      { speaker: 'jaro', text: 'Vielleicht hat er nur kein Funkgerät mehr.' },
      { speaker: 'hedda', text: 'Vielleicht. Halt die Lampe an, Jaro. Und fahr langsamer, wenn du kannst.' },
      { speaker: 'jaro', text: 'Das kann ich eben nicht. Nächster Halt ist Quarn. Um elf Uhr neunundfünfzig sind wir am Viadukt.' },
    ],
    par: 480, seed: 29, player: 'varnholt', enemy: 'thalvor', tageszeit: 'nacht', jahreszeit: 'herbst', start: { player: 'keine', enemy: 'keine' }, salt: 0, zuschlag: { schwer: 0.12 }, ai: { on: false },
    allowed: { buildings: [], units: [] },
    gleise: [{ id: 'tot', ab: 0.82, seite: 1, laenge: 32 }],
    zugbasis: { zug: '904', r: 13, anteil: 0.025 },
    anfang: 'abfahrt', schluss: 'hebel',
    szenen: [
      {
        id: 'abfahrt',
        aktionen: [
          { type: 'zug', id: '904', wagen: ['lok', 'fracht', 'person', 'person', 'person', 'luefter', 'luefter'], ab: 0.24, tempo: 3, bis: 0.31 },
          { type: 'gleisbruch', id: 'g1', ab: 0.37 }, { type: 'gleisbruch', id: 'g2', ab: 0.62 }, { type: 'weiche', gleis: 'tot', an: true },
        ],
        bilder: [
          { dauer: 7.4, blick: { zug: '904', versatz: 34 }, nach: { zug: '904', versatz: 4 }, dist: [26, 20], neigung: [20, 18], drehung: [60, 35] },
          { dauer: 6.6, blick: [0, -27], dist: [46, 40], neigung: [36, 34], drehung: [15, 0] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'jaro', text: 'Hier Zug 904, mit Lokführer. Dreihundert Leute an Bord, und keiner weint. Noch nicht.' },
          { ab: 7.6, speaker: 'grat', text: 'Dort vorn fehlt ein Stück Gleis. Pioniere zu mir, der Rest macht den Platz frei.' },
        ],
      },
      {
        id: 'einsturz',
        aktionen: [{ type: 'schlag', power: 'grubenbruch', side: 0, von: [-40, 8], at: [2, 32] }],
        bilder: [
          { dauer: 5, blick: [-22, 12], nach: [-6, 24], dist: [36, 44], neigung: [26, 30], drehung: [-40, -20] },
          { dauer: 8, blick: [2, 32], dist: [50, 44], neigung: [32, 28], drehung: [-20, 10] },
        ],
        zeilen: [
          { ab: 0.4, speaker: 'hedda', text: 'Die Ladungen sitzen. Der alte Stollen läuft genau unter ihrem Hof durch.' },
          { ab: 5.2, speaker: 'hedda', text: 'Glück auf, meine Herren.' },
        ],
      },
      {
        id: 'bremsen',
        aktionen: [{ type: 'fahr', id: '904', tempo: 0.25 }],
        bilder: [
          { dauer: 5.6, blick: { zug: '904', versatz: 0 }, dist: [18, 15], neigung: [18, 16], drehung: [40, 20] },
          { dauer: 5.6, blick: { zug: '904', versatz: 0 }, nach: [7, 64], dist: [34, 40], neigung: [32, 36], drehung: [20, 5] },
        ],
        zeilen: [
          { ab: 0.4, speaker: 'jaro', text: 'Die Bremse greift nicht! Da hat einer die Leitung durchgesägt, ganz sauber.' },
          { ab: 5, speaker: 'grat', text: 'Weller. Und die letzte Weiche steht aufs tote Gleis. Die muss jemand von Hand umlegen und halten.' },
        ],
      },
      {
        id: 'hebel',
        aktionen: [
          { type: 'ruhe', an: true }, { type: 'zug', id: 'ende', wagen: ['lok', 'fracht', 'person', 'person', 'person', 'luefter', 'luefter'], ab: 0.62, tempo: 13 },
          { type: 'spawn', side: 0, units: { sturm: 1 }, at: [3, 60], tag: 'grat' }, { type: 'spawn', side: 1, units: { geleit: 3 }, at: [34, 58], tag: 'licht', order: 'posten' }, { type: 'send', tag: 'licht', to: [14, 60] },
        ],
        bilder: [
          { dauer: 6.5, blick: { tag: 'grat' }, dist: [17, 14], neigung: [16, 15], drehung: [60, 40] },
          { dauer: 10.6, blick: { tag: 'grat' }, dist: [16, 40], neigung: [18, 32], drehung: [40, 5] },
        ],
        zeilen: [
          { ab: 0.6, speaker: 'hedda', text: 'Wir sind gleich da. Grat, steig auf!' },
          { ab: 4.6, speaker: 'grat', text: 'Wenn ich loslasse, springt sie zurück. Zähl sie, wenn ihr drüben seid.' },
          { ab: 10.4, speaker: 'hedda', text: 'Grat? Grat, bitte kommen.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'panzer', at: [-8, -48], count: 4 },
      { side: 0, kind: 'bastion', at: [2, -50], count: 1 },
      { side: 0, kind: 'schuetzen', at: [-10, -44], count: 3 },
      { side: 0, kind: 'raketen', at: [4, -46], count: 3 },
      { side: 0, kind: 'moerser', at: [-6, -54], count: 1 },
      { side: 0, kind: 'pioniere', at: [-4, -56], count: 2 },
      { side: 1, kind: 'schuetzen', at: [-4, -24], count: 3, order: 'posten' },
      { side: 1, kind: 'geleit', at: [8, -22], count: 2, order: 'posten' },
      { side: 1, kind: 'turm', at: [-8, -17] },
      { side: 1, kind: 'turm', at: [10, 26], tag: 'festung' },
      { side: 1, kind: 'turm', at: [12, 36], tag: 'festung' },
      { side: 1, kind: 'bunker', at: [8, 32], tag: 'festung' },
      { side: 1, kind: 'kraftwerk', at: [14, 30], tag: 'festung' },
      { side: 1, kind: 'panzer', at: [4, 28], count: 2, tag: 'festung', order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [-6, 30], count: 3, tag: 'festung', order: 'posten' },
      { side: 1, kind: 'soeldner', at: [-20, 8], count: 1, order: 'posten' },
      { side: 1, kind: 'geleit', at: [-18, 14], count: 1, order: 'posten' },
      { side: 1, kind: 'geleit', at: [6, 60], count: 3, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [9, 66], count: 3, order: 'posten' },
      { side: 1, kind: 'panzer', at: [2, 62], count: 2, order: 'posten' },
      { side: 1, kind: 'turm', at: [14, 58] },
      { side: 1, kind: 'kraftwerk', at: [22, 56] },
    ],
    objectives: [
      { id: 'gleis1', text: 'Repariere mit Pionieren das Gleis vor dem Zug', done: { type: 'arbeit', kind: 'pioniere', at: [0, -27], r: 8, seconds: 90 }, fail: ZUG_ODER_PIONIERE_WEG, marker: { at: [0, -27], r: 8 } },
      { id: 'stollen', text: 'Leg Ladungen in den alten Stollen unter der Festung', hidden: true, done: { type: 'arbeit', kind: 'pioniere', at: [-21, 10], r: 7, seconds: 100 }, fail: ZUG_ODER_PIONIERE_WEG, marker: { at: [-21, 10], r: 7 } },
      { id: 'gleis2', text: 'Räume die Trümmer der Festung und repariere das Gleis', hidden: true, done: { type: 'arbeit', kind: 'pioniere', at: [0, 25], r: 8, seconds: 110 }, fail: ZUG_ODER_PIONIERE_WEG, marker: { at: [0, 25], r: 8 } },
      { id: 'weiche', text: 'Nimm die letzte Weiche und halte sie fünfzehn Sekunden', hidden: true, done: { type: 'hold', at: [7, 64], r: 11, seconds: 15 }, fail: { type: 'any', of: [{ type: 'zug', id: '904', ist: 'neben' }, { type: 'zug', id: '904', ist: 'kaputt' }] }, marker: { at: [7, 64], r: 11 } },
      { id: 'durch', text: 'Zug 904 kommt durch', hidden: true, done: { type: 'zug', id: '904', ist: 'ziel' }, fail: { type: 'any', of: [{ type: 'zug', id: '904', ist: 'neben' }, { type: 'zug', id: '904', ist: 'kaputt' }] } },
      { id: 'heil', text: 'Der Zug nimmt kaum Schaden', optional: true, done: { type: 'objective', id: 'durch', status: 'erfuellt' }, fail: { type: 'zugschaden', id: '904', unter: 0.7 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 1 }, actions: [
        { type: 'fahr', id: '904', tempo: 3, bis: 0.31, hp: 4200 },
        funk('grat', 'Erst die Posten am Gleis, dann die Pioniere. Und bleibt in der Nähe des Zuges, dort wird geflickt.'),
      ] },
      // Alle drei Arbeiten brauchen Pioniere, und Nachschub gibt es hier nicht
      { id: 'ersatz', when: { type: 'all', of: [{ type: 'after', trigger: 'start', seconds: 1 }, KEINE_PIONIERE, { type: 'not', of: { type: 'objective', id: 'gleis2', status: 'erfuellt' } }] }, actions: [
        { type: 'spawn', side: 0, units: { pioniere: 2 }, at: [-4, -44], tag: 'ersatz' },
        funk('hedda', 'Niemand gräbt mehr! Ich nehme zwei Trupps von den Wagen. Passt auf sie auf, das sind die letzten.'),
      ] },
      { id: 'gegen1', when: { type: 'time', at: 50 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2, schuetzen: 2 }, at: [42, -18], order: 'angriff', to: [0, -34] },
      ] },
      { id: 'weiter1', when: { type: 'objective', id: 'gleis1', status: 'erfuellt' }, actions: [
        { type: 'gleisheil', id: 'g1' }, { type: 'fahr', id: '904', tempo: 5, bis: 0.42 }, { type: 'reveal', objective: 'stollen' },
        { type: 'scout', at: [2, 30], r: 13 }, { type: 'scout', at: [-21, 10], r: 9 },
        { type: 'spawn', side: 0, units: { sturm: 2, panzer: 3, brand: 1, pioniere: 1 }, at: [-4, -44] },
        funk('jaro', 'Das Gleis trägt! Ich fahre nach. Ein paar Bergleute steigen aus und wollen mit euch gehen.'),
        funk('hedda', 'Die Festung steht genau über dem Annenstollen. Der Eingang liegt links am Felsen. Haltet euch von den Türmen fern und lasst mich sprengen.'),
      ] },
      { id: 'gegen2', when: { type: 'after', trigger: 'weiter1', seconds: 32 }, actions: [
        funk('losch', 'Hier Losch, Revision. Sie befördern Personen ohne gültigen Fahrschein. Ich muss Sie bitten, anzuhalten.'),
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 2 }, at: [46, -12], order: 'angriff', to: [2, -10] },
      ] },
      { id: 'gegen2b', when: { type: 'after', trigger: 'gegen2', seconds: 34 }, actions: [
        funk('jaro', 'Scheinwerfer hinter uns! Sie wollen den Zug, nicht euch. Ich habe hier noch Leute, die lieber kämpfen als sitzen.'),
        { type: 'spawn', side: 0, units: { sturm: 1, raketen: 1, panzer: 1 }, at: [-4, -26] },
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 1 }, at: [-40, -14], order: 'angriff', to: [0, -22] },
      ] },
      { id: 'bumm', when: { type: 'objective', id: 'stollen', status: 'erfuellt' }, actions: [
        { type: 'szene', id: 'einsturz' }, { type: 'reveal', objective: 'gleis2' },
      ] },
      { id: 'truemmer', when: { type: 'after', trigger: 'bumm', seconds: 2 }, actions: [
        funk('grat', 'Der halbe Hof ist weg. Räumt auf, was noch steht, und dann das Gleis.'),
      ] },
      { id: 'gegen3', when: { type: 'after', trigger: 'bumm', seconds: 25 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, soeldner: 1 }, at: [40, 52], order: 'angriff', to: [2, 20] },
      ] },
      { id: 'weiter2', when: { type: 'objective', id: 'gleis2', status: 'erfuellt' }, actions: [
        { type: 'gleisheil', id: 'g2' }, { type: 'fahr', id: '904', tempo: 5 }, { type: 'scout', at: [7, 64], r: 12 },
        { type: 'spawn', side: 0, units: { sturm: 2, panzer: 2, brand: 1 }, at: [-3, 6] },
        funk('jaro', 'Frei! Ich komme. Ab hier geht es nur noch bergab.'),
      ] },
      { id: 'bremsen', when: { type: 'zugbei', id: '904', ab: 0.6 }, actions: [
        { type: 'szene', id: 'bremsen' }, { type: 'reveal', objective: 'weiche' },
      ] },
      { id: 'schneller', when: { type: 'after', trigger: 'bremsen', seconds: 60 }, actions: [
        { type: 'fahr', id: '904', tempo: 0.6 },
        funk('jaro', 'Sie wird schneller! Ist die Weiche frei?'),
      ] },
      { id: 'gegen4', when: { type: 'after', trigger: 'bremsen', seconds: 12 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2, soeldner: 1 }, at: [38, 54], order: 'angriff', to: [8, 60] },
      ] },
      { id: 'liegt', when: { type: 'objective', id: 'weiche', status: 'erfuellt' }, actions: [
        { type: 'weiche', gleis: 'tot', an: false }, { type: 'fahr', id: '904', tempo: 16 }, { type: 'reveal', objective: 'durch' },
        funk('grat', 'Die Weiche liegt. Ich halte den Hebel fest. Fahr, Jaro!'),
      ] },
    ],
  },
];
