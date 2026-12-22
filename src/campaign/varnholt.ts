import { funk } from './funk';
import type { MissionDef } from './types';

/** Varnholt: Major Grat und Hedda Rusk brauchen zwölf Lüfter und bekommen einen Krieg */
export const VARNHOLT: MissionDef[] = [
  // Basisaufbau, Einführung des Baufahrzeugs
  {
    id: 'zug-904', title: 'Zwölf Lüfter', region: 'Haltepunkt 47', mapPos: { x: 41, y: 70 },
    teaser: 'Hole die Lüfter für die Gruben aus dem liegen gebliebenen Zug.',
    briefing: [
      { speaker: 'hedda', text: 'In der Grube Tiefenrod wird die Luft schlecht. Zwölf Lüfter waren bestellt. Sie stehen auf Zug 904, und der steht seit heute Abend auf der Weißen Pfanne.' },
      { speaker: 'grat', text: 'Der Zug steht auf Halmarks Gebiet, und Halmark hat eine Wache davor gestellt. Ich habe höflich angefragt. Niemand geht ans Funkgerät.' },
      { speaker: 'hedda', text: 'Achthundert Leute sind noch unter Tage und halten die Pumpen am Laufen. Höflich haben wir hinter uns.' },
      { speaker: 'grat', text: 'Dann also mit Gerät. Erst steht hier ein Lager, dann holen wir die Kisten.' },
    ],
    tips: [
      'Wähle das Baufahrzeug aus, dann ein Gebäude und dann den Bauplatz. Es fährt selbst hin und baut.',
      'Pioniere heilen Trupps. In Varnholt bergen sie außerdem Wracks und gewinnen daraus Salz.',
      'Bleib mit der Truppe am Zug, bis verladen ist. Wer das Gebiet verlässt, fängt von vorn an.',
    ],
    debriefing: [
      { speaker: 'hedda', text: 'Vier Lüfter haben wir herausgebracht. Dann kam Halmark mit einer ganzen Kompanie.' },
      { speaker: 'grat', text: 'Vier von zwölf. Reicht das?' },
      { speaker: 'hedda', text: 'Es reicht zum Atmen. Zum Reden nicht.' },
    ],
    par: 480, seed: 3, player: 'varnholt', enemy: 'halmark', start: { player: 'basis', enemy: 'keine' }, salt: 900, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne'], units: ['bauwagen', 'laster', 'schuetzen', 'pioniere'] },
    place: [
      { side: 1, kind: 'schuetzen', at: [-8, -20], count: 2, tag: 'wache', order: 'posten' },
      { side: 1, kind: 'spaeher', at: [2, -32], count: 2, tag: 'wache', order: 'posten' },
    ],
    objectives: [
      { id: 'kaserne', text: 'Baue mit dem Baufahrzeug eine Kaserne', done: { type: 'have', kind: 'kaserne', count: 1 } },
      { id: 'trupps', text: 'Stelle sechs Schützentrupps auf', hidden: true, done: { type: 'have', kind: 'schuetzen', count: 6 } },
      { id: 'verladen', text: 'Halte den Haltepunkt 47, bis die Lüfter verladen sind', hidden: true, done: { type: 'hold', at: [-4, -28], r: 13, seconds: 40 }, marker: { at: [-4, -28], r: 13 } },
      { id: 'kompanie', text: 'Decke die Abfahrt und schlage Halmarks Kompanie zurück', hidden: true, done: { type: 'dead', tag: 'kompanie' }, marker: { at: [-4, -28], r: 13 } },
      { id: 'pioniere', text: 'Bilde einen Trupp Pioniere aus', optional: true, hidden: true, done: { type: 'have', kind: 'pioniere', count: 1 } },
      { id: 'vorrat', text: 'Liefere 1.500 Salz ab', optional: true, done: { type: 'mined', amount: 1500 } },
    ],
    triggers: [
      { id: 'hallo', when: { type: 'time', at: 3 }, actions: [
        funk('hedda', 'Meine zwei Baufahrzeuge stehen neben der Kommandozentrale. Wähl eines aus und lass es eine Kaserne bauen. Es kann das, es ist nur langsam.'),
      ] },
      { id: 'erinnerung', when: { type: 'time', at: 60 }, actions: [
        funk('hedda', 'Ein Bau wächst nur, solange das Fahrzeug daran arbeitet. Holst du es weg, bleibt ein Rohbau stehen.'),
      ] },
      { id: 'kaserne-steht', when: { type: 'objective', id: 'kaserne', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'trupps' }, { type: 'reveal', objective: 'pioniere' },
        funk('grat', 'Gute Arbeit. Sechs Schützentrupps, dann fahren wir. Hedda, das zweite Fahrzeug kann solange ein zweites Salzwerk bauen.'),
        funk('hedda', 'Nimm Pioniere mit. Wenn draußen ein Fahrzeug liegen bleibt, holen sie das Salz aus dem Schrott.'),
      ] },
      { id: 'abmarsch', when: { type: 'objective', id: 'trupps', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'verladen' }, { type: 'scout', at: [-4, -28], r: 12 },
        funk('grat', 'Der Zug steht hinter dem Pass, mitten auf dem Gleis. Vertreibt die Wache und stellt euch davor. Geschossen wird nur, wenn es sein muss.'),
      ] },
      { id: 'streife', when: { type: 'time', at: 220 }, actions: [
        funk('grat', 'Halmark schickt eine Streife zu unserem Lager. Es wird also sein müssen.'),
        { type: 'spawn', side: 1, units: { spaeher: 1, schuetzen: 1 }, at: [40, -13], order: 'angriff' },
      ] },
      { id: 'laden', when: { type: 'inZone', at: [-4, -28], r: 13, count: 3 }, actions: [
        funk('hedda', 'Ich sehe die Kisten. Zwei Meter hoch, eine Tonne schwer. Haltet mir den Platz frei, ich brauche vierzig Sekunden je Fuhre.'),
      ] },
      { id: 'weg', when: { type: 'objective', id: 'verladen', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'kompanie' },
        { type: 'spawn', side: 1, units: { schuetzen: 3, spaeher: 2 }, at: [56, -12], tag: 'kompanie', order: 'angriff', to: [-4, -28] },
        funk('hedda', 'Vier sind verladen. Die übrigen acht stehen noch auf dem Wagen, und von Osten kommt Licht.'),
        funk('grat', 'Das ist eine Kompanie aus Halmark. Hedda, fahr los. Wir halten sie auf.'),
      ] },
    ],
  },
  // Rückzug decken
  {
    id: 'weisse-lampen', title: 'Weiße Lampen', region: 'Senke am Kaltjoch', mapPos: { x: 50, y: 41 },
    teaser: 'Bringe die Verwundeten vom Kaltjoch nach Hause.',
    briefing: [
      { speaker: 'grat', text: 'Neunter Tag, das Kaltjoch. Ich habe den Pass angegriffen und nicht bekommen. Das war meine Entscheidung.' },
      { speaker: 'hedda', text: 'Fünf Wagen mit Verwundeten stehen in der Senke unter dem Pass. Wir haben weiße Lampen aufgesetzt, damit jeder sieht, was sie sind.' },
      { speaker: 'grat', text: 'Ich bitte Halmark um eine Stunde Feuerpause. Wenn niemand antwortet, gehen wir ohne. Du deckst die Wagen.' },
    ],
    tips: [
      'Es gibt keine Basis und keinen Nachschub. Halte die Wagen in der Mitte der Truppe.',
      'Schick die Kampftruppe voraus und hole die Wagen in Etappen nach.',
      'Pioniere reparieren die Wagen, sobald ihr anhaltet.',
    ],
    debriefing: [
      { speaker: 'hedda', text: 'Die Wagen sind zu Hause. Ich habe die Lampen abgenommen. Zwei hatten Einschüsse.' },
      { speaker: 'grat', text: 'Elf Mal habe ich gefunkt. Brandt ist hart, aber er ist kein Schlächter. Er hätte geantwortet.' },
      { speaker: 'hedda', text: 'Vielleicht hat er dich nicht gehört.' },
      { speaker: 'grat', text: 'Auf der ganzen Welt gibt es genau eine Firma, der das nützt.' },
    ],
    par: 330, seed: 22, player: 'varnholt', enemy: 'halmark', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    allowed: { buildings: [], units: [] },
    place: [
      { side: 0, kind: 'laster', at: [2, -26], count: 5, tag: 'wagen' },
      { side: 0, kind: 'panzer', at: [10, -30], count: 4 },
      { side: 0, kind: 'schuetzen', at: [12, -22], count: 4 },
      { side: 0, kind: 'raketen', at: [6, -34], count: 2 },
      { side: 0, kind: 'moerser', at: [0, -34], count: 1 },
      { side: 0, kind: 'pioniere', at: [-2, -22], count: 2 },
      { side: 1, kind: 'schuetzen', at: [-26, -39], count: 3, order: 'posten' },
      { side: 1, kind: 'raketen', at: [-28, -42], count: 2, order: 'posten' },
      { side: 1, kind: 'spaeher', at: [4, 14], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [-8, 18], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'senke', text: 'Halte die Senke, bis alle Verwundeten verladen sind', done: { type: 'time', at: 100 }, fail: { type: 'dead', tag: 'wagen', count: 3 }, clock: 100, marker: { at: [2, -26], r: 14 } },
      { id: 'mitte', text: 'Bringe drei Wagen zum Verbandplatz an der alten Verladerampe', hidden: true, done: { type: 'inZone', at: [-6, 40], r: 13, count: 3, tag: 'wagen' }, fail: { type: 'dead', tag: 'wagen', count: 3 }, marker: { at: [-6, 40], r: 13 } },
      { id: 'tal', text: 'Bringe drei Wagen über den Südpass nach Hause', hidden: true, done: { type: 'inZone', at: [-69, 0], r: 13, count: 3, tag: 'wagen' }, fail: { type: 'dead', tag: 'wagen', count: 3 }, marker: { at: [-69, 0], r: 13 } },
      { id: 'alle', text: 'Verliere keinen Wagen', optional: true, done: { type: 'objective', id: 'tal', status: 'erfuellt' }, fail: { type: 'dead', tag: 'wagen', count: 1 } },
    ],
    triggers: [
      { id: 'ruf', when: { type: 'time', at: 3 }, actions: [
        funk('grat', 'Hier Grat an das Kaltjoch. Ich bitte um eine Stunde Feuerpause. Ich habe Verwundete in der Senke. Bitte kommen.'),
      ] },
      { id: 'rauschen', when: { type: 'time', at: 18 }, actions: [
        funk('hedda', 'Es rauscht nur. Auf jeder Frequenz. Selbst unser eigener Funk reicht kaum bis zu dir.'),
      ] },
      { id: 'beschuss', when: { type: 'time', at: 34 }, actions: [
        funk('grat', 'Sie schießen. Von oben, auf die Lampen. Alle Mann zwischen die Wagen und den Hang!'),
        { type: 'spawn', side: 1, units: { schuetzen: 2, spaeher: 2 }, at: [32, -36], order: 'angriff', to: [2, -26] },
      ] },
      { id: 'beschuss2', when: { type: 'time', at: 68 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 1 }, at: [32, -36], order: 'angriff', to: [2, -26] },
      ] },
      { id: 'los', when: { type: 'objective', id: 'senke', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'mitte' },
        funk('hedda', 'Alle sind verladen. Den Nordpass hat Halmark gesperrt. Wir fahren am Gleis entlang nach Süden, zur alten Verladerampe. Dort wartet ein Arzt.'),
      ] },
      { id: 'verfolger', when: { type: 'after', trigger: 'los', seconds: 25 }, actions: [
        funk('grat', 'Sie kommen uns nach. Nicht stehen bleiben, die Panzer nach hinten.'),
        { type: 'spawn', side: 1, units: { spaeher: 2, schuetzen: 2 }, at: [32, -36], order: 'angriff' },
      ] },
      { id: 'rampe', when: { type: 'objective', id: 'mitte', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'tal' },
        { type: 'spawn', side: 0, units: { sturm: 2, pioniere: 1 }, at: [-4, 46] },
        funk('hedda', 'Meine Pioniere von der Rampe kommen mit. Sie haben Sprengladungen und schlechte Laune.'),
        funk('grat', 'Jetzt über den Südpass. Dahinter steht noch ein Spähtrupp von ihnen, aber dahinter ist zu Hause.'),
        { type: 'spawn', side: 1, units: { panzer: 1, raketen: 1, schuetzen: 2 }, at: [-48, 18], order: 'posten' },
      ] },
      { id: 'nachhut', when: { type: 'after', trigger: 'rampe', seconds: 25 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, spaeher: 2 }, at: [32, 38], order: 'angriff' },
        funk('grat', 'Fremde Fahrzeuge auf der Talstraße, ohne Licht, mit einem Störmast auf dem Dach. Die sind nicht aus Halmark. Merk dir das, Hedda.'),
      ] },
    ],
  },
  // Haltepunkt schützen, Lagezentrum und Fähigkeiten
  {
    id: 'grubenluft', title: 'Grubenluft', region: 'Grube Tiefenrod', mapPos: { x: 84, y: 72 },
    teaser: 'Schütze die Schächte der Grube Tiefenrod vor der Pfändung.',
    briefing: [
      { speaker: 'hedda', text: 'Vier Lüfter laufen in drei Schächten. Für Thalvor sind sie nicht bezahlt. Der Werkschutz kommt, um sie abzuholen.' },
      { speaker: 'grat', text: 'Unser Ministerium sagt, das Geld sei überwiesen. Thalvor sagt, es sei nie angekommen. Darum werden heute Menschen erschossen.' },
      { speaker: 'hedda', text: 'Die letzte Schicht braucht zehn Minuten bis nach oben. Fallen zwei Schächte aus, erstickt sie. Also fallen sie nicht aus.' },
    ],
    tips: [
      'Dein Baufahrzeug darf überall bauen. Stelle Geschütztürme direkt neben die Schächte.',
      'Baue ein Lagezentrum. Feldversorgung repariert Fahrzeuge, Großbergung macht aus Wracks Salz.',
      'Zwei Schächte sicher zu halten ist besser, als drei halb zu verteidigen.',
    ],
    debriefing: [
      { speaker: 'hedda', text: 'Alle oben. Achthundertundzwölf, ich habe sie selbst gezählt. Dann habe ich mich auf eine Kiste gesetzt.' },
      { speaker: 'grat', text: 'Und zwei Tage später kam das hier mit der Bahnpost. Ein Umschlag ohne Absender.' },
      { speaker: 'hedda', text: 'Der Frachtbrief von Zug 904. Bezahlt, mit Stempel, um sechs Uhr zehn. Das Signal stand seit sechs Uhr auf Rot.' },
      { speaker: 'grat', text: 'Zehn Minuten. Der ganze Krieg wegen zehn Minuten.' },
    ],
    par: 620, seed: 16, player: 'varnholt', enemy: 'thalvor', start: { player: 'basis', enemy: 'keine' }, salt: 2600, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'sturm', 'moerser', 'panzer'] },
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kaserne', at: [-54, -16] },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 0, kind: 'kraftwerk', at: [-40, 12], tag: 'schacht' },
      { side: 0, kind: 'kraftwerk', at: [-42, 48], tag: 'schacht' },
      { side: 0, kind: 'kraftwerk', at: [-42, -50], tag: 'schacht' },
      { side: 0, kind: 'turm', at: [-34, 50] },
      { side: 0, kind: 'turm', at: [-34, -52] },
      { side: 0, kind: 'panzer', at: [-44, 4], count: 2 },
      { side: 0, kind: 'raketen', at: [-38, 44], count: 1 },
      { side: 0, kind: 'raketen', at: [-38, -46], count: 1 },
    ],
    objectives: [
      { id: 'schaechte', text: 'Halte zwei der drei Schächte, bis die letzte Schicht oben ist', done: { type: 'time', at: 600 }, fail: { type: 'dead', tag: 'schacht', count: 2 }, clock: 600 },
      { id: 'lage', text: 'Baue ein Lagezentrum', done: { type: 'have', kind: 'lage', count: 1 } },
      { id: 'alle', text: 'Verliere keinen Schacht', optional: true, done: { type: 'objective', id: 'schaechte', status: 'erfuellt' }, fail: { type: 'dead', tag: 'schacht', count: 1 } },
      { id: 'bastion', text: 'Stelle eine Bastion auf', optional: true, hidden: true, done: { type: 'have', kind: 'bastion', count: 1 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 4 }, actions: [
        funk('hedda', 'Ein Schacht liegt vor deinem Lager, zwei liegen außen an den Pässen. Und bau mir ein Lagezentrum, damit ich weiß, wer wo steht.'),
      ] },
      { id: 'mahnung', when: { type: 'time', at: 80 }, actions: [
        funk('kolb', 'Hier Kolb, Werkschutz Thalvor. Ich habe eine Pfändungsliste mit vier Lüftern. Ich habe mir das nicht ausgesucht.'),
        funk('grat', 'Dann suchen Sie sich etwas anderes aus.'),
      ] },
      { id: 'p1', when: { type: 'time', at: 100 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 3, schuetzen: 2 }, at: [36, 54], order: 'angriff', to: [-40, 50] },
      ] },
      { id: 'p2', when: { type: 'time', at: 185 }, actions: [
        funk('hedda', 'Sie kommen am anderen Hang. Die fahren schneller, als ich gucken kann.'),
        { type: 'spawn', side: 1, units: { geleit: 2, panzer: 2 }, at: [36, -52], order: 'angriff', to: [-40, -50] },
      ] },
      { id: 'zentrum', when: { type: 'objective', id: 'lage', status: 'erfuellt' }, actions: [
        { type: 'unlock', kinds: ['bastion'] }, { type: 'reveal', objective: 'bastion' },
        funk('grat', 'Mit dem Lagezentrum kannst du die Feldversorgung rufen. Und das Werk hat die Pläne der Bastion. Sie ist langsam, aber sie geht nicht zurück.'),
      ] },
      { id: 'p3', when: { type: 'time', at: 275 }, actions: [
        funk('grat', 'Der nächste Trupp will geradewegs zum mittleren Schacht.'),
        { type: 'spawn', side: 1, units: { panzer: 3, raketen: 1, geleit: 2 }, at: [42, -13], order: 'angriff', to: [-38, 12] },
      ] },
      { id: 'halbzeit', when: { type: 'time', at: 320 }, actions: [
        funk('hedda', 'Vierhundert sind oben. Der Korb fasst dreißig. Rechne es bitte nicht nach.'),
      ] },
      { id: 'p4', when: { type: 'time', at: 370 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 2, saboteure: 1 }, at: [36, 54], order: 'angriff', to: [-40, 50] },
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 2 }, at: [36, -52], order: 'angriff', to: [-40, -50] },
      ] },
      { id: 'zoegern', when: { type: 'time', at: 455 }, actions: [
        funk('kolb', 'Ist es wahr, dass da unten noch Leute sind? Bei uns heißt es, die Grube sei geräumt.'),
        funk('hedda', 'Zweihundertsechzig. Wollen Sie die Namen?'),
        funk('arn', 'Kolb, brechen Sie das Gespräch ab. Die Kolonne fährt weiter.'),
      ] },
      { id: 'p5', when: { type: 'time', at: 480 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 4, raketen: 2, geleit: 2 }, at: [42, -13], order: 'angriff', to: [-38, 12] },
      ] },
      { id: 'kolb-geht', when: { type: 'time', at: 540 }, actions: [
        funk('kolb', 'Hier Kolb. Meine Wagen haben einen Motorschaden. Alle. Gleichzeitig. Wir fahren nach Hause.'),
      ] },
    ],
  },
  // Großangriff, die Basis wird erst gegründet
  {
    id: 'letzte-schicht', title: 'Letzte Schicht', region: 'Betriebshof Dreital', mapPos: { x: 80, y: 53 },
    teaser: 'Gründe ein Lager vor Dreital und hole Lok 904 aus dem Schuppen.',
    briefing: [
      { speaker: 'grat', text: 'Einunddreißigster Tag, Dreital. Thalvor hat Zug 904 hierher geschleppt, und unsere acht Lüfter stehen auf einem Abstellgleis. Die Lok steht im Betriebshof, hinter Thalvors Revision.' },
      { speaker: 'hedda', text: 'Die Revision hat den Auftrag, alles zu sprengen, was sich bewegt. Und alles, worauf es sich bewegt.' },
      { speaker: 'grat', text: 'Unser Generalstab will die ganze Strecke, samt Halmarks Pässen. Ich will eine Lok. Du bekommst zwei Baufahrzeuge und kein Lager. Das baust du dir selbst.' },
    ],
    tips: [
      'Lass beide Baufahrzeuge gemeinsam eine Kommandozentrale errichten, möglichst nah am Salz.',
      'Ohne die beiden Umspannwerke fehlt der Revision Strom für ihre Geschütztürme.',
      'Hebe dir Truppen für den Schluss auf. Der Lokschuppen muss gehalten werden, bis der Motor läuft.',
    ],
    debriefing: [
      { speaker: 'hedda', text: 'Sie läuft. Acht Lüfter, ein Güterwagen und eine Obersteigerin auf dem Führerstand.' },
      { speaker: 'grat', text: 'Der Generalstab fragt, warum ich nicht weiter vorrücke.' },
      { speaker: 'hedda', text: 'Und was sagst du ihm?' },
      { speaker: 'grat', text: 'Dass Feierabend ist.' },
    ],
    par: 1080, seed: 29, player: 'varnholt', enemy: 'thalvor', start: { player: 'keine', enemy: 'basis' }, salt: 4200, ai: { on: false, level: { normal: 'leicht', schwer: 'normal' } },
    allowed: { buildings: ['kommando', 'kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'sturm', 'moerser', 'panzer', 'bastion'] },
    place: [
      { side: 0, kind: 'bauwagen', at: [-70, 0], count: 2, tag: 'bau' },
      { side: 0, kind: 'laster', at: [-74, 4], count: 2 },
      { side: 0, kind: 'panzer', at: [-58, 0], count: 3 },
      { side: 0, kind: 'raketen', at: [-60, 8], count: 2 },
      { side: 0, kind: 'schuetzen', at: [-60, -8], count: 3 },
      { side: 0, kind: 'pioniere', at: [-64, 6], count: 1 },
      { side: 1, kind: 'kraftwerk', at: [6, -36], tag: 'strom1' },
      { side: 1, kind: 'schuetzen', at: [0, -32], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [2, -40], count: 1, order: 'posten' },
      { side: 1, kind: 'kraftwerk', at: [6, 36], tag: 'strom2' },
      { side: 1, kind: 'geleit', at: [0, 32], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [2, 40], count: 1, order: 'posten' },
      { side: 1, kind: 'fabrik', at: [50, 14], tag: 'schuppen' },
      { side: 1, kind: 'turm', at: [42, 6] },
      { side: 1, kind: 'turm', at: [42, 20] },
      { side: 1, kind: 'turm', at: [46, -10] },
      { side: 1, kind: 'panzer', at: [46, 4], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [50, 2], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [54, -8], count: 3, order: 'posten' },
    ],
    objectives: [
      { id: 'lager', text: 'Errichte mit den Baufahrzeugen eine Kommandozentrale', done: { type: 'have', kind: 'kommando', count: 1 }, fail: { type: 'dead', tag: 'bau' } },
      { id: 'strom1', text: 'Zerstöre das nördliche Umspannwerk', hidden: true, done: { type: 'dead', tag: 'strom1' }, marker: { at: [6, -36], r: 10 } },
      { id: 'strom2', text: 'Zerstöre das südliche Umspannwerk', hidden: true, done: { type: 'dead', tag: 'strom2' }, marker: { at: [6, 36], r: 10 } },
      { id: 'zentrale', text: 'Zerstöre die Kommandozentrale der Revision im Betriebshof', hidden: true, done: { type: 'dead', tag: 'herz' }, marker: { at: [69, 0], r: 10 } },
      { id: 'lok', text: 'Halte den Lokschuppen, bis der Motor läuft', hidden: true, done: { type: 'hold', at: [50, 12], r: 14, seconds: 45 }, marker: { at: [50, 12], r: 14 } },
      { id: 'bastionen', text: 'Führe zwei Bastionen zugleich ins Feld', optional: true, done: { type: 'have', kind: 'bastion', count: 2 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 4 }, actions: [
        funk('hedda', 'Hier ist fester Boden, und Salz ist auch in der Nähe. Setz die Kommandozentrale gleich hierher, mit beiden Fahrzeugen zusammen.'),
      ] },
      { id: 'streife', when: { type: 'time', at: 130 }, actions: [
        funk('grat', 'Eine Streife der Revision hat uns gefunden. Nur eine kleine. Die große kommt noch.'),
        { type: 'spawn', side: 1, units: { geleit: 2, schuetzen: 1 }, at: [2, 10], order: 'angriff' },
      ] },
      { id: 'steht', when: { type: 'objective', id: 'lager', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'strom1' }, { type: 'reveal', objective: 'strom2' }, { type: 'reveal', objective: 'zentrale' }, { type: 'ai', on: true },
        { type: 'scout', at: [6, 36], r: 8 }, { type: 'scout', at: [6, -36], r: 8 },
        { type: 'spawn', side: 0, units: { laster: 2 }, at: [-66, 0] },
        funk('grat', 'Das Lager steht. Der Strom für ihre Türme kommt aus zwei Umspannwerken am Gleis, eines im Norden und eines im Süden. Fang dort an.'),
      ] },
      { id: 'dunkel', when: { type: 'all', of: [{ type: 'objective', id: 'strom1', status: 'erfuellt' }, { type: 'objective', id: 'strom2', status: 'erfuellt' }] }, actions: [
        funk('hedda', 'Drüben ist es dunkel. Das Werk hat noch einen Notdiesel, aber für alle Türme reicht er nicht.'),
      ] },
      { id: 'brandt', when: { type: 'time', at: 480 }, actions: [
        funk('brandt', 'Hier Oberst Brandt. Ich habe Ihre Funksprüche vom Kaltjoch gehört, Major. Alle elf. Drei Wochen zu spät.'),
        funk('grat', 'Ich höre Sie auch. Was wollen Sie?'),
        funk('brandt', 'Zwei meiner Panzerhaubitzen stehen auf Ihrer Seite der Weiche. Behalten Sie sie bis heute Abend.'),
        { type: 'spawn', side: 0, units: { haubitze: 2, schuetzen: 2 }, at: [-40, -40] },
      ] },
      { id: 'schluss', when: { type: 'objective', id: 'zentrale', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'lok' },
        funk('hedda', 'Ich bin im Schuppen, die Lok ist heil. Der Motor ist kalt und hat Charakter. Gebt mir eine Dreiviertelminute.'),
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 2, schuetzen: 2 }, at: [72, 22], order: 'angriff', to: [50, 12] },
      ] },
    ],
  },
];
