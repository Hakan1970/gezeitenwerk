import { falsch, funk } from './funk';
import type { MissionDef } from './types';

/** Thalvor: Konvoiführer Kolb hängt einen Wagen an und braucht dreißig Tage, um herauszufinden, was darin war */
export const THALVOR: MissionDef[] = [
  // Basisaufbau nach der Uhr: Drei Züge haben feste Zeiten, vor jedem liegt etwas anderes im Weg
  {
    id: 'strecke-frei', title: 'Strecke frei', region: 'Umladebahnhof Lohe', mapPos: { x: 20, y: 80 },
    teaser: 'Drei Züge, drei Uhrzeiten. Sorg dafür, dass keiner von ihnen warten muss.',
    briefing: [
      { speaker: 'arn', text: 'Der Vorabend. Noch drei Züge kommen heute durch Lohe: 612, 733 und 904. Varnholts Grenztruppen halten davon wenig, weil sie seit Monaten nicht bezahlen und wir seit Monaten mahnen.' },
      { speaker: 'kolb', text: 'Sie wollen also Züge aufhalten, auf die sie selbst warten. Ich sage es nur einmal laut.' },
      { speaker: 'arn', text: 'Bauen Sie ein Depot auf und räumen Sie die Strecke. Jeder Zug hat seine Zeit, Kolb. Ich möchte heute Abend keine Entschuldigung schreiben.' },
    ],
    tips: [
      'Wähle das Baufahrzeug aus, dann ein Gebäude und dann den Bauplatz. Es fährt selbst hin und baut.',
      'Die Uhr am Ziel zeigt, wann der nächste Zug kommt. Ist die Strecke dann nicht frei, wartet er.',
      'Nur Pioniere reparieren Gleise. Bilde früh einen zweiten Trupp aus.',
    ],
    debriefing: [
      { speaker: 'kolb', text: 'Zug 904 ist durch, mit dreizehn Wagen. Im Fahrplan stehen zwölf.' },
      { speaker: 'arn', text: 'Dann hat jemand den Fahrplan nicht gepflegt. Ich habe ihn am Haltepunkt 47 anhalten lassen, bis Varnholt bezahlt.' },
      { speaker: 'kolb', text: 'Das ist kein Bahnhof, Frau Direktorin. Das ist eine Salzpfanne zwischen zwei Armeen.' },
      { speaker: 'arn', text: 'Es ist ein Signal, Kolb. Sobald das Geld da ist, wird es grün.' },
    ],
    par: 600, seed: 12, player: 'thalvor', enemy: 'varnholt', tageszeit: 'abend', start: { player: 'basis', enemy: 'keine' }, salt: 1400, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'geleit', 'lkw'] },
    gleise: [{ id: 'abstell', ab: 0.3, seite: -1, laenge: 30 }],
    anfang: 'lohe', schluss: 'letzter-wagen',
    szenen: [
      {
        id: 'lohe',
        aktionen: [{ type: 'zug', id: 'w13', wagen: ['panzer'], ab: 0.42, gleis: 'abstell', licht: false }],
        bilder: [
          { dauer: 6.8, blick: [-66, 0], nach: [-60, 0], dist: [48, 38], neigung: [32, 28], drehung: [-20, 5] },
          { dauer: 6.6, blick: [-6, 18], dist: [34, 28], neigung: [24, 22], drehung: [40, 20] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'arn', text: 'Zug 612 in gut drei Minuten. Danach 733, danach 904. Haben Sie das, Kolb?' },
          { ab: 7, speaker: 'kolb', text: 'Habe ich. Und auf dem Gleis steht eine Sperre mit Leuten daneben. Haben Sie das auch?' },
        ],
      },
      {
        id: 'dreizehn',
        aktionen: [{ type: 'zugweg', id: 'w13' }, { type: 'zug', id: '904', wagen: ['lok', 'person', 'fracht', 'fracht', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'panzer'], ab: 0.66 }],
        bilder: [
          { dauer: 6, blick: { zug: '904', versatz: 84 }, dist: [22, 17], neigung: [18, 15], drehung: [150, 125] },
          { dauer: 6, blick: { zug: '904', versatz: 60 }, nach: { zug: '904', versatz: 6 }, dist: [30, 34], neigung: [24, 26], drehung: [30, 15] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'kolb', text: 'Kupplung sitzt. Schwerer Kasten, schwarz, keine Nummer. Es brummt darin.' },
          { ab: 6, speaker: 'kolb', text: 'Auf dem Zettel steht: anhängen, nicht öffnen. Kein Name darunter. Also gut. Abfahrt.' },
        ],
      },
      {
        id: 'letzter-wagen',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'zugweg', id: '904' }, { type: 'zug', id: 'fort', wagen: ['lok', 'person', 'fracht', 'fracht', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'panzer'], ab: 0.7, tempo: 6 }],
        bilder: [
          { dauer: 7, blick: { zug: 'fort', versatz: 83 }, dist: [20, 26], neigung: [16, 18], drehung: [150, 165] },
          { dauer: 8, blick: { zug: 'fort', versatz: 84 }, dist: [28, 52], neigung: [18, 26], drehung: [165, 180] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'arn', text: 'Das Signal am Haltepunkt 47 steht jetzt auf Rot. Gute Arbeit.' },
          { ab: 5, speaker: 'kolb', text: 'Frau Direktorin? Was ist in dem letzten Wagen?' },
          { ab: 10, speaker: 'arn', text: 'Welcher letzte Wagen?' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'geleit', at: [-50, 4], count: 2 },
      { side: 0, kind: 'schuetzen', at: [-52, -4], count: 2 },
      { side: 0, kind: 'pioniere', at: [-56, 6], count: 1 },
      { side: 1, kind: 'schuetzen', at: [-6, 14], count: 2, tag: 'sperre', order: 'posten' },
      { side: 1, kind: 'raketen', at: [-4, 20], count: 1, tag: 'sperre', order: 'posten' },
      { side: 1, kind: 'turm', at: [-5, 17], tag: 'sperre' },
      { side: 1, kind: 'kraftwerk', at: [-12, 26] },
    ],
    objectives: [
      { id: 'kaserne', text: 'Baue mit dem Baufahrzeug eine Kaserne', done: { type: 'have', kind: 'kaserne', count: 1 } },
      { id: 'sperre', text: 'Räume die Sperre, bevor Zug 612 kommt', hidden: true, done: { type: 'dead', tag: 'sperre' }, clock: 210, marker: { at: [-6, 17], r: 10 } },
      { id: 'gleis', text: 'Repariere das Gleis mit Pionieren, bevor Zug 733 kommt', hidden: true, done: { type: 'arbeit', kind: 'pioniere', at: [0, -28], r: 8, seconds: 40 }, clock: 345, marker: { at: [0, -28], r: 8 } },
      { id: 'anhaengen', text: 'Lass Pioniere den abgestellten Wagen anhängen', hidden: true, done: { type: 'arbeit', kind: 'pioniere', at: [2, -18], r: 9, seconds: 14 }, marker: { at: [2, -18], r: 9 } },
      { id: 'durch', text: 'Bring Zug 904 durch den Hinterhalt', hidden: true, done: { type: 'zug', id: '904', ist: 'ziel' }, fail: { type: 'zug', id: '904', ist: 'kaputt' } },
      { id: 'puenktlich', text: 'Kein Zug verspätet sich', optional: true, done: { type: 'objective', id: 'durch', status: 'erfuellt' }, fail: { type: 'any', of: [
        { type: 'all', of: [{ type: 'time', at: 210 }, { type: 'not', of: { type: 'objective', id: 'sperre', status: 'erfuellt' } }] },
        { type: 'all', of: [{ type: 'time', at: 345 }, { type: 'not', of: { type: 'objective', id: 'gleis', status: 'erfuellt' } }] },
        { type: 'all', of: [{ type: 'after', trigger: 'zettel', seconds: 60 }, { type: 'not', of: { type: 'objective', id: 'anhaengen', status: 'erfuellt' } }] },
      ] } },
    ],
    triggers: [
      { id: 'hallo', when: { type: 'time', at: 2 }, actions: [
        funk('kolb', 'Neben der Zentrale stehen zwei Baufahrzeuge. Eines auswählen, Kaserne auswählen, Platz zeigen. Den Rest kann der Fahrer allein.'),
      ] },
      { id: 'raus', when: { type: 'any', of: [{ type: 'objective', id: 'kaserne', status: 'erfuellt' }, { type: 'time', at: 50 }] }, actions: [
        { type: 'reveal', objective: 'sperre' }, { type: 'scout', at: [-6, 17], r: 10 },
        funk('kolb', 'Die Sperre liegt hinter dem Pass, ein Turm und ein paar Trupps. Stellt erst Leute dazu. Aber nicht zu lange, 612 ist unterwegs.'),
      ] },
      { id: 'z612', when: { type: 'all', of: [{ type: 'time', at: 210 }, { type: 'objective', id: 'sperre', status: 'erfuellt' }] }, actions: [
        { type: 'zug', id: '612', wagen: ['lok', 'person', 'person', 'person', 'fracht'], ab: 0, tempo: 14 },
        funk('kolb', 'Da kommt 612. Winkt mal, da sitzen Leute drin, die gern nach Hause wollen.'),
      ] },
      { id: 'spaet1', when: { type: 'all', of: [{ type: 'time', at: 211 }, { type: 'not', of: { type: 'objective', id: 'sperre', status: 'erfuellt' } }] }, actions: [
        funk('arn', 'Zug 612 steht vor Ihrer Sperre, Kolb. Ich führe Buch.'),
      ] },
      { id: 'bruch', when: { type: 'all', of: [{ type: 'after', trigger: 'z612', seconds: 9 }, { type: 'zugbei', id: '612', ab: 0.85 }] }, actions: [
        { type: 'gleisbruch', id: 'g1', ab: 0.37 }, { type: 'beschuss', at: [0, -28], r: 4, n: 7, sekunden: 1.6 },
        { type: 'reveal', objective: 'gleis' }, { type: 'scout', at: [0, -28], r: 9 },
        { type: 'spawn', side: 1, units: { schuetzen: 2, panzer: 1 }, at: [44, -30], order: 'angriff', to: [2, -28] },
        funk('kolb', 'Sprengladung, gleich hinter dem Zug! Dort fehlt ein Stück Gleis. Pioniere nach Norden, und jemand muss auf sie aufpassen.'),
        funk('hedda', 'Hier Rusk, Grube Tiefenrod. Ihr wisst, dass auf 904 meine Lüfter stehen? Ich rede mit unseren Grenztruppen, aber die hören auch auf mich nicht.'),
      ] },
      { id: 'z733', when: { type: 'all', of: [{ type: 'time', at: 345 }, { type: 'objective', id: 'gleis', status: 'erfuellt' }] }, actions: [
        { type: 'gleisheil', id: 'g1' }, { type: 'zug', id: '733', wagen: ['lok', 'fracht', 'fracht', 'fracht', 'leer', 'leer'], ab: 0, tempo: 13 },
        funk('arn', 'Zug 733 passiert Lohe. Fehlt noch einer.'),
      ] },
      { id: 'zettel', when: { type: 'after', trigger: 'z733', seconds: 32 }, actions: [
        { type: 'zug', id: '904', wagen: ['lok', 'person', 'fracht', 'fracht', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter'], ab: 0.2, tempo: 11, bis: 0.66 },
        { type: 'reveal', objective: 'anhaengen' }, { type: 'scout', at: [2, -18], r: 9 },
        funk('kolb', 'Der Fernschreiber spuckt etwas aus. „Zug 904 hält in Lohe. Abgestellten Wagen anhängen, nicht öffnen.“ Kein Absender.'),
        funk('kolb', 'Fragen kostet Zeit, und die steht auf der Uhr. Pioniere zum Abstellgleis.'),
      ] },
      { id: 'an', when: { type: 'objective', id: 'anhaengen', status: 'erfuellt' }, actions: [
        { type: 'szene', id: 'dreizehn' }, { type: 'reveal', objective: 'durch' },
      ] },
      { id: 'hinterhalt', when: { type: 'after', trigger: 'an', seconds: 1 }, actions: [
        { type: 'fahr', id: '904', tempo: 3.2, hp: 3600 }, { type: 'scout', at: [-10, 58], r: 14 },
        { type: 'spawn', side: 0, units: { geleit: 2 }, at: [-12, 30] },
        { type: 'spawn', side: 1, units: { panzer: 1, schuetzen: 2 }, at: [14, 62], order: 'angriff', to: [-4, 52] },
        { type: 'spawn', side: 1, units: { raketen: 1, schuetzen: 1 }, at: [-34, 60], order: 'angriff', to: [-16, 56] },
        funk('kolb', 'Hinterhalt! Vor dem Zug, auf beiden Seiten vom Gleis. Fahrt voraus und macht ihm Platz!'),
      ] },
      { id: 'hinten', when: { type: 'after', trigger: 'hinterhalt', seconds: 14 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 1, schuetzen: 1 }, at: [40, -14], order: 'angriff', to: [-2, 24] },
        funk('kolb', 'Und einer von Osten. Komisch. Die schießen auf alles, nur nicht auf den letzten Wagen.'),
      ] },
    ],
  },
  // Konvoi bei Nacht durch eine fremde Schlacht: Licht an oder aus, Lager oder Eis
  {
    id: 'unter-dem-joch', title: 'Unter dem Joch', region: 'Talstraße am Kaltjoch', mapPos: { x: 43, y: 50 },
    teaser: 'Bring vier Laster im Dunkeln durch eine Schlacht, die nicht deine ist.',
    briefing: [
      { speaker: 'arn', text: 'Neunter Tag. Halmark und Varnholt beschießen einander quer über das Tal. Unten auf der Straße stehen vier unserer Laster mit den Löhnen der ganzen Strecke.' },
      { speaker: 'kolb', text: 'Zweitausend Eisenbahner ohne Lohn sind schlimmer als zwei Armeen. Wir fahren also heute Nacht.' },
      { speaker: 'arn', text: 'Ohne einen Schuss, Kolb. Sobald Sie schießen, sind wir eine dritte Armee. Und morgens um vier wird es hell.' },
    ],
    tips: [
      'Mit Licht fährst du mehr als doppelt so schnell, bist aber weit zu sehen. Ohne Licht musst du nah heran, damit dich jemand bemerkt.',
      'Bemerkt dich eine Wache, bleib nicht stehen: Fahr aus ihrem Kreis heraus. Auch nach einem Alarm geben sie auf, wenn sie dich verlieren.',
      'Auf dem Eis brauchen Fahrzeuge Abstand. Schick sie einzeln hinüber.',
    ],
    debriefing: [
      { speaker: 'kolb', text: 'Die Löhne sind da. In einem Laster lag eine Kiste, die nicht zu uns gehört. Sie sollte an die Revision.' },
      { speaker: 'arn', text: 'Ich habe keine Kiste genehmigt.' },
      { speaker: 'kolb', text: 'Brandt und Grat stehen darauf. Und Sie auch, Frau Direktorin. „Arn, Tag 24.“ Heute ist der neunte.' },
      { speaker: 'arn', text: 'Kolb. Suchen Sie diesen Wagen.' },
    ],
    par: 300, seed: 14, player: 'thalvor', enemy: 'varnholt', tageszeit: 'nacht', jahreszeit: 'winter', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    allowed: { buildings: [], units: [] },
    schleichen: { r: 8, sekunden: 2.2, vergessen: 5 }, licht: { schnell: 1.25, langsam: 0.5 },
    anfang: 'schlacht', schluss: 'kiste',
    szenen: [
      {
        id: 'schlacht',
        aktionen: [{ type: 'eis', at: [48, 2], r: 17 }, { type: 'gefecht', a: 'h1', b: 'v1' }, { type: 'gefecht', a: 'h2', b: 'v2' }],
        bilder: [
          { dauer: 6.5, blick: [2, -40], dist: [58, 50], neigung: [26, 24], drehung: [-10, 10] },
          { dauer: 6.6, blick: { tag: 'geld' }, dist: [24, 18], neigung: [22, 18], drehung: [150, 175] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'kolb', text: 'Links Halmark, rechts Varnholt, und in der Mitte die Straße. Unsere.' },
          { ab: 6.2, speaker: 'kolb', text: 'Licht aus. Wir fahren unter ihnen durch, solange sie nur einander ansehen.' },
        ],
      },
      {
        id: 'hang',
        aktionen: [{ type: 'sammeln', at: [2, -26], r: 12 }, { type: 'lawine', von: [-22, 0], nach: [8, 0], r: 9 }, { type: 'lawine', von: [26, -4], nach: [4, -4], r: 9 }],
        bilder: [
          { dauer: 6, blick: [2, -2], dist: [56, 60], neigung: [28, 34], drehung: [10, 0] },
          { dauer: 6.4, blick: [0, 0], dist: [70, 84], neigung: [48, 58], drehung: [0, 0] },
        ],
        zeilen: [
          { ab: 0.4, speaker: 'kolb', text: 'Der Hang! Rückwärts, alle rückwärts!' },
          { ab: 5.6, speaker: 'kolb', text: 'Die Straße ist weg. Links herum liegt Halmarks Lager. Rechts herum ein See, zugefroren. Glaube ich.' },
        ],
      },
      {
        id: 'kiste',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { laster: 1, schuetzen: 1 }, at: [-6, 78], tag: 'rast', last: 'geld' }],
        bilder: [
          { dauer: 7.8, blick: { tag: 'rast' }, dist: [18, 14], neigung: [20, 17], drehung: [30, 50] },
          { dauer: 10, blick: { tag: 'rast' }, dist: [13, 18], neigung: [15, 20], drehung: [50, 75] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'kolb', text: 'Das ist kein Geld. Das sind Tonbänder. „Brandt, Tag 3.“ „Grat, Tag 5.“ Hunderte davon.' },
          { ab: 7, speaker: 'arn', text: 'Kolb, was haben wir da gefahren?' },
          { ab: 10.8, speaker: 'kolb', text: 'Stimmen.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'laster', at: [6, -84], count: 4, tag: 'geld', last: 'geld', zaeh: 2.6 },
      { side: 0, kind: 'geleit', at: [4, -76], count: 2 },
      { side: 1, kind: 'panzer', at: [-22, -46], count: 2, tag: 'h1', order: 'posten', tracht: 'halmark' },
      { side: 1, kind: 'schuetzen', at: [-20, -38], count: 2, tag: 'h1', order: 'posten', tracht: 'halmark' },
      { side: 1, kind: 'panzer', at: [26, -48], count: 2, tag: 'v1', order: 'posten' },
      { side: 1, kind: 'moerser', at: [30, -42], count: 1, tag: 'v1', order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [6, -60], count: 1, order: 'streife', route: [[-2, -58], [16, -58]] },
      { side: 1, kind: 'kaserne', at: [-60, -8], tracht: 'halmark', schutz: true },
      { side: 1, kind: 'kraftwerk', at: [-58, 6], tracht: 'halmark', schutz: true },
      { side: 1, kind: 'schuetzen', at: [-48, -4], count: 1, order: 'posten', tracht: 'halmark' },
      { side: 1, kind: 'schuetzen', at: [-40, -22], count: 1, order: 'streife', route: [[-56, -20], [-38, -26]], tracht: 'halmark' },
      { side: 1, kind: 'schuetzen', at: [-40, 18], count: 1, order: 'streife', route: [[-54, 22], [-36, 16]], tracht: 'halmark' },
      { side: 1, kind: 'schuetzen', at: [72, 0], count: 1, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [44, -26], count: 1, order: 'streife', route: [[60, -26], [42, -28]] },
      { side: 1, kind: 'schuetzen', at: [44, 30], count: 1, order: 'streife', route: [[38, 32], [52, 30]] },
      { side: 1, kind: 'panzer', at: [-28, 52], count: 2, tag: 'h2', order: 'posten', tracht: 'halmark' },
      { side: 1, kind: 'panzer', at: [18, 58], count: 2, tag: 'v2', order: 'posten' },
    ],
    objectives: [
      { id: 'mitte', text: 'Bring drei Laster zur Straßenmitte', done: { type: 'inZone', at: [2, -24], r: 11, count: 3, tag: 'geld' }, fail: { type: 'dead', tag: 'geld', count: 2 }, marker: { at: [2, -24], r: 11 } },
      { id: 'lager', text: 'Schleich ohne Licht durch Halmarks Lager', hidden: true, done: { type: 'inZone', at: [-36, 36], r: 12, count: 1, tag: 'geld' }, marker: { at: [-36, 36], r: 12 } },
      { id: 'see', text: 'Fahr einzeln über den Eissee', hidden: true, done: { type: 'inZone', at: [44, 36], r: 12, count: 1, tag: 'geld' }, marker: { at: [44, 36], r: 12 } },
      { id: 'ziel', text: 'Bring drei Laster vor Tagesanbruch zum südlichen Tunnel', hidden: true, done: { type: 'all', of: [{ type: 'angekommen', tag: 'geld', count: 3 }, { type: 'not', of: { type: 'inZone', at: [0, 0], r: 200, count: 1, tag: 'geld' } }] }, fail: { type: 'any', of: [{ type: 'dead', tag: 'geld', count: 2 }, { type: 'time', at: 480 }] }, clock: 480, marker: { at: [-6, 84], r: 9 } },
      { id: 'stumm', text: 'Gib keinen einzigen Schuss ab', optional: true, done: { type: 'objective', id: 'ziel', status: 'erfuellt' }, fail: { type: 'geschossen' } },
      { id: 'alle', text: 'Alle vier Laster kommen an', optional: true, done: { type: 'angekommen', tag: 'geld', count: 4 }, fail: { type: 'dead', tag: 'geld', count: 1 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 1 }, actions: [
        funk('kolb', 'Der Schalter fürs Licht ist links unter den Zielen. Aus: langsam und leise. An: schnell, und jeder weiß Bescheid.'),
      ] },
      { id: 'lawine', when: { type: 'objective', id: 'mitte', status: 'erfuellt' }, actions: [
        { type: 'szene', id: 'hang' }, { type: 'reveal', objective: 'ziel' }, { type: 'ausgang', tag: 'geld', at: [-6, 84], r: 9 },
      ] },
      { id: 'wohin', when: { type: 'after', trigger: 'lawine', seconds: 1 }, actions: [
        { type: 'focus', at: [2, -26] },
        { type: 'frage', id: 'weg', text: 'Die Straße ist verschüttet. Wo fährt der Konvoi lang?', optionen: ['Durch Halmarks Lager', 'Über den Eissee'], zeit: 20, sonst: 0 },
      ] },
      { id: 'links', when: { type: 'wahl', frage: 'weg', wahl: 0 }, actions: [
        { type: 'entfaellt', objective: 'see' }, { type: 'reveal', objective: 'lager' }, { type: 'scout', at: [-46, 0], r: 10 },
        funk('kolb', 'Durch das Lager. Die Posten gehen hin und her, also warten wir, bis sie weggehen. Und wehe, einer hupt.'),
      ] },
      { id: 'rechts', when: { type: 'wahl', frage: 'weg', wahl: 1 }, actions: [
        { type: 'entfaellt', objective: 'lager' }, { type: 'reveal', objective: 'see' }, { type: 'scout', at: [48, 2], r: 17 },
        funk('kolb', 'Über den See. Einzeln, mit großem Abstand. Wenn es knackt, fährt der Hintere rückwärts.'),
      ] },
      { id: 'lampen', when: { type: 'any', of: [{ type: 'objective', id: 'lager', status: 'erfuellt' }, { type: 'objective', id: 'see', status: 'erfuellt' }] }, actions: [
        funk('kolb', 'Auf der offenen Frequenz bittet einer um Feuerpause. Zum elften Mal. Er sagt, er hat Verwundete.'),
        funk('kolb', 'Hört das denn sonst keiner? Letztes Stück, dann sind wir unter dem Berg.'),
      ] },
      { id: 'entdeckt', when: { type: 'alarm' }, actions: [
        funk('kolb', 'Sie haben uns! Jetzt halten uns beide für den anderen. Licht an und weg! Wenn uns keiner mehr sieht, gehen sie auf ihre Posten zurück.'),
      ] },
    ],
  },
  // Jagd auf einen Zug: Weichen halten, in die Sackgasse lenken, der falschen Stimme nicht glauben
  {
    id: 'kraehenfels', title: 'Wagen 13', region: 'Rangierfeld am Krähenfels', mapPos: { x: 66, y: 28 },
    teaser: 'Lenk den schwarzen Zug aufs tote Gleis. Und pass auf, wessen Stimme du folgst.',
    briefing: [
      { speaker: 'arn', text: 'Vierundzwanzigster Tag. Ich habe die Revision nach Wagen 13 gefragt. Herr Losch war sehr freundlich. Eine Stunde später galt ich als beurlaubt.' },
      { speaker: 'kolb', text: 'Ein schwarzer Zug fährt nachts über den Krähenfels, hin und her, ohne Fahrplan. Dort oben gibt es zwei Weichen und zwei tote Gleise.' },
      { speaker: 'arn', text: 'Losch hat meine Stimme, Kolb. Er kann Ihnen mit mir befehlen, was er will. Achten Sie auf die Glocke.' },
    ],
    tips: [
      'Eine Weiche liegt nur um, solange deine Leute im Ring stehen und kein Gegner darin ist.',
      'Der Zug wechselt nach jeder Durchfahrt die Richtung. Die Karte zeigt, von wo er kommt.',
      'Hörst du hinter einer Stimme eine leise Bahnglocke, ist der Befehl gefälscht.',
    ],
    debriefing: [
      { speaker: 'kolb', text: 'Losch war nicht drin. Nur seine Maschinen, noch warm. Und ein Vertrag: Wird die Bahn binnen dreißig Tagen zerstört, zahlt die Versicherung.' },
      { speaker: 'arn', text: 'Dafür der ganze Krieg?' },
      { speaker: 'kolb', text: 'Den Krieg gab es schon halb. Er hat nur dafür gesorgt, dass keiner mehr zurückfragt. Und ich habe ihm den Wagen angehängt.' },
      { speaker: 'arn', text: 'Und ich habe das Signal gestellt. Fahren Sie nach Quarn, Kolb. Ich telefoniere. Mit meiner eigenen Stimme.' },
    ],
    par: 330, seed: 14, player: 'thalvor', enemy: 'thalvor', tageszeit: 'nacht', jahreszeit: 'herbst', start: { player: 'keine', enemy: 'keine' }, salt: 0, zuschlag: { mittel: 0.08, schwer: 0.2 }, ai: { on: false },
    allowed: { buildings: [], units: [] },
    gleise: [{ id: 'nord', ab: 0.36, seite: 1, laenge: 36 }, { id: 'sued', ab: 0.36, richtung: -1, seite: 1, laenge: 36 }],
    weichen: [{ gleis: 'nord', at: [2, -30], r: 9 }, { gleis: 'sued', at: [-1, 30], r: 9 }],
    anfang: 'schwarz', schluss: 'spulen',
    szenen: [
      {
        id: 'schwarz',
        aktionen: [{ type: 'zug', id: 'vorbei', wagen: ['lok', 'person', 'panzer'], ab: 0.28, tempo: 9 }],
        bilder: [
          { dauer: 6, blick: { zug: 'vorbei', versatz: 8 }, dist: [24, 20], neigung: [18, 16], drehung: [50, 35] },
          { dauer: 6.6, blick: { zug: 'vorbei', versatz: 18 }, dist: [22, 46], neigung: [18, 34], drehung: [35, 10] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'kolb', text: 'Da ist er. Den letzten Wagen kenne ich. Den habe ich selbst angekuppelt.' },
          { ab: 6.2, speaker: 'kolb', text: 'Er kommt wieder, er kann ja nur hin und her. Wir nehmen uns die Weichen.' },
        ],
      },
      {
        id: 'spulen',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { pioniere: 1 }, at: [0, 2], tag: 'finder' }],
        bilder: [
          { dauer: 6, blick: { tag: 'finder' }, dist: [24, 17], neigung: [20, 16], drehung: [-30, -10] },
          { dauer: 8, blick: { tag: 'finder' }, dist: [15, 12], neigung: [16, 14], drehung: [-10, 15] },
          { dauer: 8, blick: { tag: 'finder' }, dist: [13, 34], neigung: [15, 28], drehung: [15, 40] },
        ],
        zeilen: [
          { ab: 0.4, speaker: 'kolb', text: 'Leere Spulen, ein Mikrofon, und an der Wand hängt eine kleine Bahnglocke. Ein Band liegt noch drin.' },
          { ab: 6, speaker: 'brandt', text: 'Hier Brandt. Dreital ist geräumt. Feuer frei.', falsch: true },
          { ab: 11, speaker: 'arn', text: 'Das ist erst in sechs Tagen datiert.' },
          { ab: 16, speaker: 'kolb', text: 'Dann haben wir sechs Tage.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'geleit', at: [-54, -6], count: 5 },
      { side: 0, kind: 'panzer', at: [-58, 0], count: 3 },
      { side: 0, kind: 'raketen', at: [-60, -8], count: 2 },
      { side: 0, kind: 'schuetzen', at: [-54, 6], count: 3 },
      { side: 0, kind: 'soeldner', at: [-56, 10], count: 1 },
      { side: 0, kind: 'pioniere', at: [-64, 0], count: 1 },
      { side: 1, kind: 'schuetzen', at: [4, -32], count: 1, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [-4, 32], count: 1, order: 'posten' },
      { side: 1, kind: 'turm', at: [6, 34] },
      { side: 1, kind: 'turm', at: [8, -28] },
      { side: 1, kind: 'kraftwerk', at: [14, 36] },
      { side: 1, kind: 'soeldner', at: [-20, -44], count: 1, order: 'posten' },
      { side: 1, kind: 'geleit', at: [-24, 38], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [2, 36], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'nord', text: 'Nimm die nördliche Weiche', done: { type: 'hold', at: [2, -30], r: 9, seconds: 6 }, marker: { at: [2, -30], r: 9 } },
      { id: 'sued', text: 'Nimm die südliche Weiche', done: { type: 'hold', at: [-1, 30], r: 9, seconds: 6 }, marker: { at: [-1, 30], r: 9 } },
      { id: 'fang', text: 'Halte die richtige Weiche, wenn Wagen 13 kommt', hidden: true, done: { type: 'zug', id: '13', ist: 'neben' }, fail: { type: 'runden', id: '13', count: 5 } },
      { id: 'kessel', text: 'Kessle den Zug auf dem toten Gleis ein', hidden: true, done: { type: 'hold', at: [0, 0], r: 15, seconds: 20 }, marker: { at: [0, 0], r: 15 } },
      { id: 'sofort', text: 'Fang Wagen 13 beim ersten Versuch', optional: true, done: { type: 'zug', id: '13', ist: 'neben' }, fail: { type: 'runden', id: '13', count: 1 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 1 }, actions: [
        { type: 'scout', at: [2, -30], r: 10 },
        funk('kolb', 'Zwei Weichen, eine im Norden, eine im Süden. Beide sind bewacht. Zuerst die nördliche, die liegt näher.'),
      ] },
      { id: 'streife', when: { type: 'time', at: 35 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2, soeldner: 1 }, at: [44, -40], order: 'angriff', to: [2, -30] },
      ] },
      { id: 'stimmen', when: { type: 'all', of: [{ type: 'objective', id: 'nord', status: 'erfuellt' }, { type: 'objective', id: 'sued', status: 'erfuellt' }] }, actions: [
        { type: 'reveal', objective: 'fang' },
        falsch('arn', 'Hier Arn. Wagen 13 kommt von Norden. Ziehen Sie alle Wagen an der nördlichen Weiche zusammen.'),
        funk('arn', 'Kolb, hier Arn. Er kommt von Süden. Halten Sie die südliche Weiche, um Himmels willen.'),
        { type: 'frage', id: 'arn', text: 'Zwei Funksprüche, beide mit Arns Stimme. Hinter einem läutet eine Glocke. Welchem folgst du?', optionen: ['Zur nördlichen Weiche', 'Zur südlichen Weiche'], zeit: 20, sonst: 0 },
      ] },
      { id: 'falle', when: { type: 'wahl', frage: 'arn', wahl: 0 }, actions: [
        { type: 'spawn', side: 1, units: { soeldner: 2, geleit: 2, panzer: 1 }, at: [36, -40], order: 'angriff', to: [2, -30] },
        { type: 'spawn', side: 1, units: { raketen: 2, schuetzen: 1 }, at: [-14, -56], order: 'angriff', to: [2, -30] },
        funk('losch', 'Hier Losch, Revision. Sehr folgsam, Herr Kolb. Das schätze ich an Ihnen.'),
      ] },
      { id: 'erkannt', when: { type: 'wahl', frage: 'arn', wahl: 1 }, actions: [
        funk('kolb', 'Die erste hatte eine Glocke. Nach Süden, alle! Und dann rührt sich keiner von der Weiche weg.'),
      ] },
      { id: 'kommt', when: { type: 'any', of: [{ type: 'after', trigger: 'falle', seconds: 16 }, { type: 'after', trigger: 'erkannt', seconds: 16 }] }, actions: [
        { type: 'zug', id: '13', wagen: ['lok', 'person', 'panzer'], ab: 0, richtung: -1, tempo: 9, runde: 24 },
        funk('kolb', 'Lichter im Süden! Er kommt. Die Weiche muss frei von Gegnern sein, sonst fährt er geradeaus.'),
      ] },
      { id: 'abwehr', when: { type: 'after', trigger: 'kommt', seconds: 1 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2 }, at: [34, 44], order: 'angriff', to: [0, 32] },
      ] },
      { id: 'verpasst', when: { type: 'runden', id: '13', count: 1 }, actions: [
        { type: 'spawn', side: 0, units: { geleit: 3, panzer: 2 }, at: [-50, -34] },
        funk('kolb', 'Durch! Er dreht um und kommt gleich von der anderen Seite. Also die andere Weiche. Ich habe den Rest vom Werkschutz geweckt, fünf Wagen.'),
      ] },
      { id: 'verpasst2', when: { type: 'runden', id: '13', count: 3 }, actions: [
        funk('kolb', 'Schon wieder. Lange macht er das nicht mehr mit, dann ist er über die Grenze.'),
      ] },
      { id: 'sitzt', when: { type: 'objective', id: 'fang', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'kessel' }, { type: 'scout', at: [0, 0], r: 16 },
        { type: 'spawn', side: 1, units: { soeldner: 2, schuetzen: 1 }, at: [4, 2], order: 'posten' },
        { type: 'spawn', side: 1, units: { geleit: 2, panzer: 2 }, at: [40, 44], order: 'angriff', to: [2, 4] },
        funk('kolb', 'Er ist drauf! Totes Gleis, Prellbock, Ende. Rundherum aufstellen und niemanden mehr hinauslassen.'),
      ] },
      { id: 'entsatz', when: { type: 'after', trigger: 'sitzt', seconds: 16 }, actions: [
        funk('losch', 'Mein Zug ist Betriebseigentum, Herr Kolb. Ich lasse ihn abholen.'),
        { type: 'spawn', side: 1, units: { panzer: 2, soeldner: 2 }, at: [42, -40], order: 'angriff', to: [2, -2] },
      ] },
    ],
  },
  // Verteidigung bis Mitternacht mit Truppen aller drei Völker
  {
    id: 'viadukt', title: 'Das Viadukt', region: 'Viadukt Quarn', mapPos: { x: 58, y: 62 },
    teaser: 'Halte die Brücke bis Mitternacht. Dann kommt ein Zug, der nicht bremsen kann.',
    briefing: [
      { speaker: 'arn', text: 'Tag 30, kurz vor elf. Fällt das Viadukt Quarn vor Mitternacht, bekommt Losch sein Geld. Generalin Marreks Brigade ist unterwegs, und die Drohnen der Revision auch.' },
      { speaker: 'brandt', text: 'Hier Brandt, Halmark. Ohne Glocke. Zwei meiner Bunker stehen schon unter der Brücke. Mehr habe ich nicht mehr zu befehlen.' },
      { speaker: 'hedda', text: 'Und hier Rusk, Varnholt. Unsere Panzer sind da. Haltet sie bis eine Minute vor zwölf frei, dann kommt mein Bruder. Er kann nicht anhalten.' },
    ],
    tips: [
      'Gegner ohne Ziel beschießen die Brücke. Stell deine Truppe davor, nicht daneben.',
      'Flakpanzer und Geleitwagen schießen Drohnen ab. Halte zwei oder drei unter der Brücke.',
      'Pioniere können die Leitstation im Nordosten erobern. Danach kommen keine Drohnen mehr.',
    ],
    debriefing: [
      { speaker: 'hedda', text: 'Zug 904, Meldung vom Führerstand. Acht Lüfter, dreihundert Leute, dreißig Tage Verspätung. Ein bisschen bergauf, dann stehen wir von selbst.' },
      { speaker: 'arn', text: 'Tragen Sie es bitte in den Fahrplan ein, Kolb.' },
      { speaker: 'kolb', text: 'Als was?' },
      { speaker: 'arn', text: 'Als angekommen.' },
    ],
    par: 640, seed: 48, player: 'thalvor', enemy: 'halmark', tageszeit: 'nacht', jahreszeit: 'herbst', start: { player: 'basis', enemy: 'keine' }, salt: 4200, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm', 'mast'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'saboteure', 'soeldner', 'geleit', 'panzer', 'flak', 'stoerer', 'werkstatt', 'lkw'] },
    viadukt: { von: 0.41, bis: 0.59, tief: 7, hp: 16000 },
    anfang: 'quarn', schluss: 'rot',
    szenen: [
      {
        id: 'quarn',
        bilder: [
          { dauer: 6.4, blick: [-2, 0], dist: [52, 40], neigung: [14, 14], drehung: [70, 40] },
          { dauer: 6.8, blick: { tag: 'freunde' }, dist: [26, 34], neigung: [20, 26], drehung: [-40, -10] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'kolb', text: 'Viadukt Quarn. Hundert Jahre alt, und heute Nacht wollen es alle auf einmal.' },
          { ab: 6.2, speaker: 'kolb', text: 'Bunker aus Halmark, Panzer aus Varnholt, Wagen von uns. Das hätte vor dreißig Tagen auch gereicht.' },
        ],
      },
      {
        id: 'rot',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'zugweg', id: '904' }, { type: 'zug', id: 'finale', wagen: ['lok', 'fracht', 'person', 'person', 'person', 'luefter', 'luefter'], ab: 0.42, tempo: 17 }, { type: 'zug', id: 'privat', wagen: ['lok', 'person', 'person'], ab: 0.2, richtung: 1 }],
        bilder: [
          { dauer: 5, blick: [-2, -4], nach: [-3, 6], dist: [46, 40], neigung: [14, 13], drehung: [65, 40] },
          { dauer: 6, blick: { zug: 'privat', versatz: 4 }, dist: [26, 19], neigung: [16, 14], drehung: [140, 160] },
          { dauer: 11.1, blick: { zug: 'privat', versatz: 2 }, dist: [15, 11], neigung: [13, 11], drehung: [160, 190] },
        ],
        zeilen: [
          { ab: 0.4, speaker: 'jaro', text: 'Festhalten! Wir sind drüber! Wir sind drüben!' },
          { ab: 5, speaker: 'losch', text: 'Hier Losch. Mein Zug steht vor einem roten Signal. Direktorin Arn, stellen Sie das sofort zurück.' },
          { ab: 11.1, speaker: 'arn', text: 'Das geht leider nicht.' },
          { ab: 14.1, speaker: 'arn', text: 'Dafür gibt es kein Formular.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kaserne', at: [-54, -16] },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 0, kind: 'kraftwerk', at: [-76, -10] },
      { side: 0, kind: 'bunker', at: [8, -16], tracht: 'halmark' },
      { side: 0, kind: 'bunker', at: [8, 14], tracht: 'halmark' },
      { side: 0, kind: 'panzer', at: [4, -4], count: 3, tag: 'freunde', tracht: 'varnholt' },
      { side: 0, kind: 'bastion', at: [6, 4], count: 1, tag: 'freunde', tracht: 'varnholt' },
      { side: 0, kind: 'geleit', at: [-10, 4], count: 3 },
      { side: 0, kind: 'flak', at: [-8, -4], count: 1 },
      { side: 0, kind: 'pioniere', at: [-14, 0], count: 2 },
      { side: 1, kind: 'lage', at: [58, -26], tag: 'leit', schutz: true, tracht: 'thalvor' },
      { side: 1, kind: 'schuetzen', at: [50, -28], count: 2, order: 'posten', tracht: 'thalvor' },
      { side: 1, kind: 'panzer', at: [52, -22], count: 1, order: 'posten', tracht: 'thalvor' },
      { side: 1, kind: 'turm', at: [48, -32], tracht: 'thalvor' },
      { side: 1, kind: 'kraftwerk', at: [66, -34], tracht: 'thalvor' },
    ],
    objectives: [
      { id: 'halten', text: 'Halte das Viadukt, bis Zug 904 darüber ist', done: { type: 'zugbei', id: '904', ab: 0.8 }, fail: { type: 'viadukt', unter: 0 }, clock: 600, marker: { at: [-2, 0], r: 18 } },
      { id: 'ladung', text: 'Entschärfe mit Pionieren die zweite Ladung am Nordpfeiler', hidden: true, done: { type: 'arbeit', kind: 'pioniere', at: [-2, -18], r: 8, seconds: 45 }, frist: 100, marker: { at: [-2, -18], r: 8 } },
      { id: 'leit', text: 'Erobere die Leitstation der Drohnen', optional: true, done: { type: 'erobert', tag: 'leit' }, marker: { at: [58, -26], r: 10 } },
      { id: 'heil', text: 'Das Viadukt bleibt über der Hälfte', optional: true, done: { type: 'objective', id: 'halten', status: 'erfuellt' }, fail: { type: 'viadukt', unter: 0.5 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 2 }, actions: [
        { type: 'scout', at: [-2, 0], r: 20 }, { type: 'scout', at: [58, -26], r: 9 },
        funk('kolb', 'Sie kommen aus dem Osten, mal nördlich, mal südlich um den Felsen. Dazwischen haben wir ein bisschen Zeit zum Bauen.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 45 }, actions: [
        { type: 'spawn', side: 1, units: { spaeher: 2, schuetzen: 2 }, at: [64, -40], order: 'angriff', to: [4, -8] },
        funk('marrek', 'Hier Generalin Marrek. Ein Pass ohne Brücke muss nicht bewacht werden. Treten Sie zurück.'),
      ] },
      { id: 'w2', when: { type: 'time', at: 100 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 2 }, at: [62, 60], order: 'angriff', to: [2, 12] },
      ] },
      { id: 's1', when: { type: 'all', of: [{ type: 'time', at: 145 }, { type: 'not', of: { type: 'erobert', tag: 'leit' } }] }, actions: [
        { type: 'schlag', power: 'frachtschwarm', side: 1, von: [58, -26], at: [-2, 0] },
        funk('losch', 'Hier Losch. Ich lasse liefern. Vierzig Pakete, frei Haus.'),
        funk('kolb', 'Drohnen! Alles, was nach oben schießen kann, unter die Brücke! Und jemand sollte diese Leitstation im Nordosten besuchen.'),
      ] },
      { id: 'leer', when: { type: 'erobert', tag: 'leit' }, actions: [
        funk('kolb', 'Die Leitstation gehört uns. Es stehen noch hundert Drohnen im Regal, und dort bleiben sie.'),
      ] },
      { id: 'w3', when: { type: 'time', at: 185 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, raketen: 2 }, at: [64, -44], order: 'angriff', to: [4, -10] },
        { type: 'spawn', side: 1, units: { spaeher: 2 }, at: [62, 58], order: 'angriff', to: [2, 14] },
      ] },
      { id: 'w4', when: { type: 'time', at: 250 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, schuetzen: 3 }, at: [62, 58], order: 'angriff', to: [2, 12] },
        { type: 'spawn', side: 1, units: { haubitze: 1 }, at: [66, 50], order: 'angriff', to: [18, 46] },
      ] },
      { id: 's2', when: { type: 'all', of: [{ type: 'time', at: 300 }, { type: 'not', of: { type: 'erobert', tag: 'leit' } }] }, actions: [
        { type: 'schlag', power: 'frachtschwarm', side: 1, von: [58, -26], at: [-2, 0] },
        funk('losch', 'Zweite Lieferung. Bitte jemand quittieren.'),
      ] },
      { id: 'grat', when: { type: 'time', at: 340 }, actions: [
        funk('grat', 'Hier Grat. An alle am Viadukt. Es gibt eine zweite Ladung, am Nordpfeiler, unter Schutt. Ich habe gesehen, wie sie sie gelegt haben.'),
        funk('kolb', 'Grat ist tot. Das weiß jeder. Und Losch hat ein ganzes Regal voll von seiner Stimme.'),
        { type: 'frage', id: 'grat', text: 'Major Grat gilt als tot. Seine Stimme warnt vor einer zweiten Ladung am Nordpfeiler. Hast du eine Glocke gehört?', optionen: ['Ja, das ist gefälscht', 'Nein, wir glauben ihm'], zeit: 22, sonst: 0 },
      ] },
      { id: 'glauben', when: { type: 'wahl', frage: 'grat', wahl: 1 }, actions: [
        { type: 'reveal', objective: 'ladung' },
        funk('kolb', 'Keine Glocke. Kein einziges Läuten. Pioniere zum Nordpfeiler, solange es ruhig ist!'),
      ] },
      { id: 'zweifeln', when: { type: 'wahl', frage: 'grat', wahl: 0 }, actions: [
        funk('kolb', 'Darauf fallen wir nicht herein. Alle bleiben auf ihren Plätzen.'),
      ] },
      { id: 'doch', when: { type: 'after', trigger: 'zweifeln', seconds: 95 }, actions: [
        { type: 'reveal', objective: 'ladung' },
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 3 }, at: [40, -44], order: 'angriff', to: [0, -20] },
        funk('kolb', 'Am Nordpfeiler blinkt etwas unter dem Schutt. Er hat die Wahrheit gesagt! Pioniere hin, hundert Sekunden!'),
      ] },
      { id: 'heilt', when: { type: 'objective', id: 'ladung', status: 'erfuellt' }, actions: [
        funk('kolb', 'Ladung entschärft. Major Grat, falls Sie leben: Hedda Rusk hat noch einen Haken zu setzen.'),
      ] },
      { id: 'w5', when: { type: 'time', at: 425 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, raketen: 2, spaeher: 2 }, at: [64, -42], order: 'angriff', to: [4, -10] },
      ] },
      { id: 's3', when: { type: 'all', of: [{ type: 'time', at: 480 }, { type: 'not', of: { type: 'erobert', tag: 'leit' } }] }, actions: [
        { type: 'schlag', power: 'frachtschwarm', side: 1, von: [58, -26], at: [-2, 0] },
        funk('losch', 'Dritte Lieferung. Danach möchte ich dieses Bauwerk nicht mehr sehen.'),
      ] },
      { id: 'w6', when: { type: 'time', at: 520 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, schuetzen: 3 }, at: [62, 58], order: 'angriff', to: [2, 12] },
        { type: 'spawn', side: 1, units: { panzer: 2, haubitze: 1 }, at: [64, -42], order: 'angriff', to: [6, -10] },
        funk('jaro', 'Hier 904. Ich sehe euch schon. Das ist kein gutes Zeichen, ich sollte euch erst in einer Minute sehen.'),
      ] },
      { id: 'zug', when: { type: 'time', at: 590 }, actions: [
        { type: 'zug', id: '904', wagen: ['lok', 'fracht', 'person', 'person', 'person', 'luefter', 'luefter'], ab: 0, tempo: 21 },
        funk('jaro', 'Dreiundzwanzig Uhr neunundfünfzig! Weg vom Gleis, ich kann nicht bremsen!'),
      ] },
    ],
  },
];
