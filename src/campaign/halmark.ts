import { falsch, funk } from './funk';
import type { MissionDef } from './types';

/** Halmark: Oberst Brandt hält die Pässe und findet heraus, wer mit seiner Stimme Befehle gibt */
export const HALMARK: MissionDef[] = [
  // Basisaufbau, dann einen führerlosen Zug auf das Abstellgleis lenken
  {
    id: 'weisse-pfanne', title: 'Dreizehn Wagen', region: 'Weiße Pfanne', mapPos: { x: 28, y: 60 },
    teaser: 'Hol den Haltepunkt 47 zurück und bring einen Zug zum Stehen, in dem niemand sitzt.',
    briefing: [
      { speaker: 'brandt', text: 'Tag 1. Seit gestern Abend steht Zug 904 mitten auf der Weißen Pfanne. Kein Funk, kein Lokführer. Heute Nacht wurde dort geschossen.' },
      { speaker: 'veit', text: 'Varnholts Grenztruppen sitzen am Haltepunkt 47 und räumen die Wagen aus. Wir haben zwei Spähwagen und zwei Baufahrzeuge.' },
      { speaker: 'brandt', text: 'Das genügt für den Anfang. Stell einen Posten auf, hol den Haltepunkt zurück und bring dort den Strom wieder in Gang.' },
    ],
    tips: [
      'Wähle das Baufahrzeug aus, dann ein Gebäude und dann den Bauplatz. Es fährt selbst hin und baut.',
      'Schicke deine Trupps gemeinsam los. Einzeln verlieren sie jedes Gefecht.',
      'Die Weiche liegt südlich vom Haltepunkt am Gleis. Sie gehört dir, sobald dort acht Sekunden lang kein Gegner mehr steht.',
    ],
    debriefing: [
      { speaker: 'brandt', text: 'Zwölf Wagen im Gleis, dreizehn auf dem Papier. Und Varnholt behauptet, wir hätten ihn gestohlen.' },
      { speaker: 'veit', text: 'Dasselbe behaupten wir von denen, Herr Oberst. Seit heute Morgen, sechs Uhr.' },
      { speaker: 'brandt', text: 'Merken Sie sich die Uhrzeit. Ich habe diese Meldung nicht geschrieben.' },
    ],
    par: 600, seed: 3, player: 'halmark', enemy: 'varnholt', tageszeit: 'morgen', start: { player: 'basis', enemy: 'keine' }, salt: 1000, ai: { on: false },
    gleise: [{ id: 'abstell', ab: 0.72, seite: -1, laenge: 54 }],
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne'], units: ['bauwagen', 'laster', 'schuetzen'] },
    anfang: 'stille', schluss: 'zaehlen',
    szenen: [
      {
        id: 'stille',
        aktionen: [
          { type: 'zug', id: '904', wagen: ['lok', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter', 'luefter'], ab: 0.6 },
          { type: 'zug', id: 'rest', wagen: ['leer', 'leer', 'leer', 'leer'], ab: 0.26, licht: false },
        ],
        bilder: [
          { dauer: 6, blick: { zug: '904', versatz: 46 }, nach: { zug: '904', versatz: 6 }, dist: [30, 22], neigung: [20, 18], drehung: [70, 55] },
          { dauer: 5, blick: [10, 26], dist: [44, 38], neigung: [36, 34], drehung: [20, 10] },
          { dauer: 5, blick: [-66, 0], dist: [52, 46], neigung: [40, 44], drehung: [-15, 0] },
        ],
        zeilen: [
          { ab: 0.6, speaker: 'veit', text: 'Zug 904. Die Lampen brennen noch, aber im Führerstand sitzt niemand.' },
          { ab: 6, speaker: 'veit', text: 'Am Haltepunkt 47 lädt Varnholt aus. Eine Kompanie, vielleicht etwas weniger.' },
          { ab: 11, speaker: 'brandt', text: 'Dann fangen wir hier an. Zuerst eine Kaserne.' },
        ],
      },
      {
        id: 'gruen',
        aktionen: [{ type: 'fahr', id: '904', tempo: 0.12, hp: 900 }],
        bilder: [
          { dauer: 4, blick: { zug: '904', versatz: -2 }, dist: [17, 14], neigung: [18, 20], drehung: [150, 135] },
          { dauer: 5.7, blick: { zug: '904', versatz: 0 }, nach: [2, 46], dist: [30, 40], neigung: [34, 40], drehung: [30, 15] },
        ],
        zeilen: [
          { ab: 0.4, speaker: 'veit', text: 'Der Strom ist da, das Signal springt auf Grün. Herr Oberst, der Zug bewegt sich!' },
          { ab: 4.8, speaker: 'brandt', text: 'Ohne Lokführer, bergab, ins Tal? Die Bremsen halten höchstens zwei Minuten. Nehmt die Weiche!' },
        ],
      },
      {
        id: 'zaehlen',
        aktionen: [{ type: 'spawn', side: 0, units: { schuetzen: 1 }, at: [6, 88], tag: 'streife' }, { type: 'send', tag: 'streife', to: [6, 62] }],
        bilder: [
          { dauer: 9, blick: { zug: '904', versatz: 2 }, nach: { zug: '904', versatz: 46 }, dist: [18, 16], neigung: [20, 18], drehung: [60, 75] },
          { dauer: 8, blick: { zug: 'rest', versatz: 0 }, nach: { zug: 'rest', versatz: 34 }, dist: [22, 34], neigung: [22, 28], drehung: [60, 40] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'veit', text: 'Zwölf Wagen. Vier sind leer, in acht liegen Lüfter für ein Bergwerk.' },
          { ab: 6, speaker: 'brandt', text: 'Auf dem Frachtbrief stehen dreizehn.' },
          { ab: 10.5, speaker: 'veit', text: 'Dann hat jemand einen mitgenommen, während wir geschossen haben.' },
        ],
      },
    ],
    place: [
      { side: 1, kind: 'kaserne', at: [13, 26], tag: 'lager' },
      { side: 1, kind: 'schuetzen', at: [6, 20], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [10, 36], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [4, 47], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [8, 50], order: 'posten' },
    ],
    objectives: [
      { id: 'kaserne', text: 'Baue mit dem Baufahrzeug eine Kaserne', done: { type: 'have', kind: 'kaserne', count: 1 } },
      { id: 'trupps', text: 'Stelle vier Schützentrupps auf', hidden: true, done: { type: 'have', kind: 'schuetzen', count: 4 } },
      { id: 'lager', text: 'Zerstöre das Lager am Haltepunkt 47', hidden: true, done: { type: 'dead', tag: 'lager' }, marker: { at: [10, 27], r: 13 } },
      { id: 'strom', text: 'Baue am Haltepunkt ein Kraftwerk', hidden: true, done: { type: 'have', kind: 'kraftwerk', count: 1, at: [8, 27], r: 18 }, marker: { at: [8, 27], r: 18 } },
      { id: 'weiche', text: 'Nimm die Weiche ein, bevor die Bremsen versagen', hidden: true, frist: 130, done: { type: 'hold', at: [2, 46], r: 10, seconds: 8 }, marker: { at: [2, 46], r: 10 } },
      { id: 'abstell', text: 'Der Zug kommt auf dem Abstellgleis zum Stehen', hidden: true, done: { type: 'all', of: [{ type: 'zug', id: '904', ist: 'neben' }, { type: 'zug', id: '904', ist: 'steht' }] }, fail: { type: 'zug', id: '904', ist: 'kaputt' } },
      { id: 'heil', text: 'Der Zug bleibt unbeschädigt', optional: true, hidden: true, done: { type: 'objective', id: 'abstell', status: 'erfuellt' }, fail: { type: 'zugschaden', id: '904', unter: 0.999 } },
    ],
    triggers: [
      { id: 'hallo', when: { type: 'time', at: 2 }, actions: [
        funk('veit', 'Deine zwei Baufahrzeuge stehen neben der Kommandozentrale. Wähle eines aus und lass es eine Kaserne bauen.'),
      ] },
      { id: 'kaserne-steht', when: { type: 'objective', id: 'kaserne', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'trupps' },
        funk('veit', 'Die Kaserne steht. Bilde vier Schützentrupps aus. Die Förderlaster holen in der Zeit von allein Salz.'),
      ] },
      { id: 'abmarsch', when: { type: 'objective', id: 'trupps', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'lager' }, { type: 'scout', at: [10, 27], r: 13 },
        funk('brandt', 'Das reicht für ein ernstes Gespräch. Der Haltepunkt liegt hinter dem Pass, direkt am Gleis. Ihr geht zusammen.'),
      ] },
      { id: 'grat-meldet', when: { type: 'objective', id: 'lager', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'strom' },
        funk('grat', 'Hier Major Grat, Varnholt. Diese Ladung gehört in meine Grube. Da unten geht Leuten die Luft aus.'),
        funk('brandt', 'Dann hätten Sie fragen können, Major. Schick ein Baufahrzeug hin und stell ein Kraftwerk auf.'),
      ] },
      { id: 'rollt', when: { type: 'objective', id: 'strom', status: 'erfuellt' }, actions: [
        { type: 'szene', id: 'gruen' },
        { type: 'reveal', objective: 'weiche' }, { type: 'reveal', objective: 'heil' }, { type: 'scout', at: [2, 46], r: 12 },
      ] },
      { id: 'knirscht', when: { type: 'after', trigger: 'rollt', seconds: 70 }, actions: [
        funk('veit', 'Die Bremsen glühen schon. Noch eine Minute!'),
      ] },
      { id: 'umstellen', when: { type: 'objective', id: 'weiche', status: 'erfuellt' }, actions: [
        { type: 'weiche', gleis: 'abstell', an: true }, { type: 'fahr', id: '904', tempo: 9 }, { type: 'reveal', objective: 'abstell' },
        funk('veit', 'Die Weiche liegt! Und jetzt geben die Bremsen nach. Weg vom Gleis!'),
      ] },
      { id: 'nachzuegler', when: { type: 'after', trigger: 'rollt', seconds: 45 }, actions: [
        funk('veit', 'Zwei Trupps kommen von Osten zurück. Sie wollen zum Zug.'),
        { type: 'spawn', side: 1, units: { schuetzen: 2 }, at: [56, 40], order: 'angriff', to: [4, 40] },
      ] },
    ],
  },
  // Pass halten, eine Entscheidung treffen, Verschüttete ausgraben
  {
    id: 'kaltjoch', title: 'Kaltjoch', region: 'Kaltjoch', mapPos: { x: 36, y: 32 },
    teaser: 'Halte den Pass gegen Varnholts schwere Brigade, bis der Berg sich einmischt.',
    briefing: [
      { speaker: 'brandt', text: 'Neunte Nacht. Varnholt will das Kaltjoch, weil unten im Tal die Bahn verläuft. Wer oben steht, bestimmt, was unten fährt.' },
      { speaker: 'veit', text: 'Grats Brigade rückt mit schweren Fahrzeugen an. Sie haben die Stellungen hier damals zusammen gebaut, Herr Oberst. Er kennt jeden Stein.' },
      { speaker: 'brandt', text: 'Ich auch. Zwei Umspannwerke versorgen den Pass, eines auf jeder Schulter. Eines davon muss stehen bleiben.' },
    ],
    tips: [
      'Bunker halten am besten, wenn ein Trupp darin sitzt. Minen gehören dorthin, wo der Gegner durchmuss.',
      'Raketentrupps halten Kampfpanzer auf. Zwei Baufahrzeuge am selben Bau sind schneller als eines.',
      'Wenn gegraben wird, zählen nur Pioniere, und nur, wenn sie stehen. Bis zu drei Trupps arbeiten zugleich an einer Stelle.',
    ],
    debriefing: [
      { speaker: 'veit', text: 'Einundvierzig Verschüttete, alle ausgegraben. Die Hälfte davon von Varnholt, mit unseren Schaufeln.' },
      { speaker: 'brandt', text: 'Und die andere Hälfte mit deren Schaufeln. Schreiben Sie das genau so auf.' },
      { speaker: 'veit', text: 'Ich habe den Funkspruch mitgeschrieben. Ihre Stimme, Ihr Tonfall. Nur im Hintergrund war etwas. Eine Glocke, glaube ich.' },
      { speaker: 'brandt', text: 'Hier oben gibt es keine Glocke, Veit.' },
    ],
    par: 560, seed: 22, player: 'halmark', enemy: 'varnholt', tageszeit: 'nacht', jahreszeit: 'winter', start: { player: 'basis', enemy: 'keine' }, salt: 2200, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'turm', 'bunker', 'minen'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'spaeher', 'panzer', 'lkw'] },
    anfang: 'pass', schluss: 'schaufel',
    szenen: [
      {
        id: 'pass',
        bilder: [
          { dauer: 6, blick: [4, -10], nach: [4, 14], dist: [60, 52], neigung: [24, 28], drehung: [40, 25] },
          { dauer: 6, blick: [-42, -38], nach: [-42, 36], dist: [40, 40], neigung: [34, 34], drehung: [0, 10] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'brandt', text: 'Das Kaltjoch. Drei Jahre lang haben Grat und ich hier Beton gegossen. Für denselben Staat.' },
          { ab: 6.2, speaker: 'veit', text: 'Zwei Schultern, zwei Umspannwerke. Er wird es auf beiden versuchen.' },
        ],
      },
      {
        id: 'lawine',
        aktionen: [
          { type: 'ruhe', an: true }, { type: 'schutz', tag: 'lampen', an: false },
          { type: 'beschuss', at: [-24, 0], r: 9, n: 12, sekunden: 3 },
        ],
        bilder: [
          { dauer: 3.4, blick: [-24, 0], nach: [-20, 0], dist: [42, 38], neigung: [22, 22], drehung: [60, 50] },
          { dauer: 6.6, blick: [-14, 0], nach: [0, 0], dist: [46, 58], neigung: [26, 34], drehung: [50, 35] },
          { dauer: 7.2, blick: [2, 0], dist: [34, 30], neigung: [24, 22], drehung: [35, 30] },
        ],
        zeilen: [
          { ab: 0.3, speaker: 'veit', text: 'Artillerie von oben! Das sind nicht wir, das ist die Zweite Brigade!' },
          { ab: 4.3, speaker: 'brandt', text: 'Feuer einstellen! Der Hang! Alle weg vom Hang!' },
          { ab: 10.2, speaker: 'grat', text: 'Hier Grat. Meine Verwundeten waren in diesen Wagen. Und jetzt liegt alles unter dem Berg, eure und meine.' },
        ],
      },
      {
        id: 'schaufel',
        aktionen: [{ type: 'spawn', side: 0, units: { sanitaeter: 1 }, at: [-2, 15], tag: 'helfer' }],
        bilder: [
          { dauer: 8, blick: [-3, 14], dist: [20, 15], neigung: [20, 18], drehung: [30, 5] },
          { dauer: 9, blick: [-4, 8], nach: [0, -6], dist: [30, 56], neigung: [24, 40], drehung: [10, 25] },
        ],
        zeilen: [
          { ab: 0.6, speaker: 'veit', text: 'Der Schneestaub legt sich. Da reicht einer aus Varnholt einem von uns die Schaufel.' },
          { ab: 6.5, speaker: 'veit', text: 'Warum haben Sie den Befehl gegeben, Herr Oberst?' },
          { ab: 11.5, speaker: 'brandt', text: 'Welchen Befehl?' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'kaserne', at: [-54, -16] },
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kraftwerk', at: [-44, -40], tag: 'werk' },
      { side: 0, kind: 'kraftwerk', at: [-44, 38], tag: 'werk' },
      { side: 0, kind: 'turm', at: [-34, -38] },
      { side: 0, kind: 'turm', at: [-34, 36] },
      { side: 0, kind: 'bunker', at: [-32, -32] },
      { side: 0, kind: 'schuetzen', at: [-38, -34], count: 2 },
      { side: 0, kind: 'raketen', at: [-38, 32], count: 2 },
      { side: 0, kind: 'panzer', at: [-44, 0], count: 2 },
    ],
    objectives: [
      { id: 'halten', text: 'Halte mindestens ein Umspannwerk', done: { type: 'szene', id: 'lawine' }, fail: { type: 'dead', tag: 'werk' } },
      { id: 'nord', text: 'Grabe an der Bergseite: Klopfzeichen unter dem Schnee', hidden: true, frist: 190, done: { type: 'arbeit', kind: 'pioniere', at: [-12, -15], r: 7, seconds: 30 }, marker: { at: [-12, -15], r: 7 } },
      { id: 'sued', text: 'Grabe an der Talseite: Dort lag ein Wagen mit weißer Lampe', hidden: true, frist: 190, done: { type: 'arbeit', kind: 'pioniere', at: [-4, 15], r: 7, seconds: 30 }, marker: { at: [-4, 15], r: 7 } },
      { id: 'beide', text: 'Verliere kein Umspannwerk', optional: true, done: { type: 'szene', id: 'lawine' }, fail: { type: 'dead', tag: 'werk', count: 1 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 2 }, actions: [
        funk('veit', 'Sie sammeln sich noch im Tal. Du hast gut eine Minute. Setz einen Trupp in den Bunker und stell auf die andere Schulter auch einen.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 80 }, actions: [
        funk('veit', 'Erste Welle auf der linken Schulter. Trupps und ein paar Fahrzeuge.'),
        { type: 'spawn', side: 1, units: { schuetzen: 3, panzer: 2 }, at: [36, -36], order: 'angriff', to: [-42, -40] },
      ] },
      { id: 'w2', when: { type: 'time', at: 155 }, actions: [
        funk('grat', 'Hier Grat. Gebt die Strecke frei, dann drehe ich um. Ich frage nur einmal.'),
        funk('brandt', 'Die Strecke bleibt zu, Major. Drehen Sie trotzdem um.'),
        { type: 'spawn', side: 1, units: { panzer: 3, moerser: 2, schuetzen: 2 }, at: [36, 39], order: 'angriff', to: [-42, 38] },
      ] },
      { id: 'w3', when: { type: 'time', at: 225 }, actions: [
        { type: 'spawn', side: 1, units: { sturm: 2, panzer: 3 }, at: [40, 38], order: 'angriff', to: [-42, -40] },
        { type: 'spawn', side: 1, units: { brand: 2, panzer: 2, schuetzen: 2 }, at: [36, -36], order: 'angriff', to: [-42, -40] },
      ] },
      { id: 'lampen', when: { type: 'time', at: 300 }, actions: [
        { type: 'spawn', side: 1, units: { laster: 3 }, at: [10, 34], tag: 'lampen', order: 'posten', schutz: true }, { type: 'send', tag: 'lampen', to: [-7, 0] },
        { type: 'scout', at: [2, 14], r: 12 }, { type: 'scout', at: [-6, 0], r: 12 }, { type: 'focus', at: [2, 14] },
        funk('veit', 'Da kommen Lastwagen das Tal herauf, mit weißen Lampen. Vielleicht holen sie Verwundete. Vielleicht auch nicht.'),
      ] },
      { id: 'befehl', when: { type: 'after', trigger: 'lampen', seconds: 11 }, actions: [
        falsch('brandt', 'Hier Brandt. Das ist eine Falle. Feuer frei auf die Wagen.'),
        { type: 'frage', id: 'lampen', text: 'Der Oberst befiehlt, auf die Wagen mit den weißen Lampen zu schießen. Was tust du?', optionen: ['Feuer frei', 'Wir warten'], zeit: 18, sonst: 1 },
      ] },
      { id: 'gefeuert', when: { type: 'wahl', frage: 'lampen', wahl: 0 }, actions: [
        { type: 'merke', id: 'gefeuert' }, { type: 'beschuss', at: [-7, 0], r: 6, n: 7, sekunden: 3 },
        funk('veit', 'Treffer im ersten Wagen. Da springen Leute heraus, Herr Oberst. Sie haben keine Waffen. Sie haben Tragen.'),
      ] },
      { id: 'gewartet', when: { type: 'wahl', frage: 'lampen', wahl: 1 }, actions: [
        { type: 'merke', id: 'gewartet' },
        funk('veit', 'Wir schießen nicht. Sie halten an. Einer winkt mit der Lampe, ich glaube, er bedankt sich.'),
      ] },
      { id: 'hang', when: { type: 'any', of: [{ type: 'after', trigger: 'gefeuert', seconds: 7 }, { type: 'after', trigger: 'gewartet', seconds: 7 }] }, actions: [
        { type: 'lawine', von: [-22, 0], nach: [6, 0], r: 9 },
        { type: 'szene', id: 'lawine' },
        { type: 'spawn', side: 0, units: { pioniere: 3 }, at: [-30, -34] },
        { type: 'spawn', side: 1, units: { pioniere: 2 }, at: [14, 8], order: 'posten', schutz: true },
        { type: 'reveal', objective: 'nord' }, { type: 'reveal', objective: 'sued' }, { type: 'scout', at: [-6, 0], r: 26 },
      ] },
      { id: 'graben', when: { type: 'after', trigger: 'hang', seconds: 1 }, actions: [
        funk('brandt', 'Das Gefecht ist vorbei. Alle Pioniere zu den Klopfzeichen, auf beiden Seiten der Lawine. Sie haben Luft für drei Minuten.'),
        funk('grat', 'Meine Leute graben mit. Wir reden später.'),
      ] },
      { id: 'erster', when: { type: 'any', of: [{ type: 'objective', id: 'nord', status: 'erfuellt' }, { type: 'objective', id: 'sued', status: 'erfuellt' }] }, actions: [
        funk('veit', 'Sie sind draußen! Alle am Leben. Jetzt zur anderen Seite, dort klopft es noch.'),
      ] },
    ],
  },
  // Schleichen ohne Basis, dann an den eigenen Leuten vorbei zurück
  {
    id: 'stumme-nacht', title: 'Die stumme Nacht', region: 'Krähenfels', mapPos: { x: 57, y: 18 },
    teaser: 'Bring Veit ungesehen zum Sender auf dem Krähenfels. Und ungesehen wieder zurück.',
    briefing: [
      { speaker: 'veit', text: 'Tag 12. Ich habe das Rauschen vom Kaltjoch angepeilt. Es kommt vom Krähenfels. Dort steht ein Relais der Thalvor-Gruppe.' },
      { speaker: 'brandt', text: 'Ein Konzern, der den Funk zweier Armeen stört. Ich kann dort offiziell niemanden hinschicken.' },
      { speaker: 'veit', text: 'Dann schicken Sie mich inoffiziell. Drei kleine Trupps, keine Karte, kein Nachschub. Wir folgen dem Rauschen.' },
    ],
    tips: [
      'Die Ringe am Boden zeigen, wie weit die Wachen sehen. Steht Veit still, ist er getarnt, solange ihm niemand zu nahe kommt.',
      'Deine Leute schießen nur auf Befehl. Eine einzelne Wache lässt sich lautlos ausschalten. Steht eine zweite in der Nähe, gibt es Alarm.',
      'Je lauter das Rauschen, desto näher ist der Sender. Veit muss das Ziel selbst erreichen.',
    ],
    debriefing: [
      { speaker: 'veit', text: 'Hunderte Bänder. Ihre Reden, Ihre Befehle, Ihr Husten. Jemand schneidet daraus Sätze, die Sie nie gesagt haben.' },
      { speaker: 'brandt', text: 'Und die Glocke?' },
      { speaker: 'veit', text: 'Das Studio steht an einem Gleis. Immer. Wenn es läutet, spricht der Falsche.' },
      { speaker: 'brandt', text: 'Dann hören wir ab jetzt genauer hin, Leutnant.' },
    ],
    par: 360, seed: 14, player: 'halmark', enemy: 'thalvor', tageszeit: 'nacht', jahreszeit: 'herbst', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    ohneKarte: true, schleichen: { r: 10, sekunden: 2 }, sender: 'relais',
    allowed: { buildings: [], units: [] },
    anfang: 'aufbruch', schluss: 'band',
    szenen: [
      {
        id: 'aufbruch',
        bilder: [
          { dauer: 5, blick: { tag: 'trupp' }, dist: [18, 15], neigung: [22, 20], drehung: [40, 20] },
          { dauer: 5, blick: [-22, -38], nach: [2, -34], dist: [46, 42], neigung: [34, 34], drehung: [10, 0] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'veit', text: 'Ab hier wird geflüstert. Keiner schießt, bevor ich es sage.' },
          { ab: 5.2, speaker: 'veit', text: 'Werkschutz auf Streife. Wir gehen, wenn sie uns den Rücken zeigen.' },
        ],
      },
      {
        id: 'studio',
        aktionen: [{ type: 'weg', tag: 'wache' }],
        bilder: [
          { dauer: 6, blick: { tag: 'relais' }, dist: [26, 20], neigung: [24, 20], drehung: [-30, -10] },
          { dauer: 6, blick: { tag: 'veit' }, dist: [15, 12], neigung: [20, 18], drehung: [30, 40] },
          { dauer: 7.5, blick: { tag: 'relais' }, dist: [22, 34], neigung: [20, 30], drehung: [40, 60] },
        ],
        zeilen: [
          { ab: 0.4, speaker: 'veit', text: 'Tonbänder, vom Boden bis zur Decke. Und eines läuft noch.' },
          { ab: 4, speaker: 'brandt', text: 'Hier Brandt. An alle Posten: Leutnant Veit ist übergelaufen. Auf Sicht festnehmen.', falsch: true },
          { ab: 9.5, speaker: 'veit', text: 'Herr Oberst? Sind Sie noch am Feldtelefon?' },
          { ab: 12.5, speaker: 'brandt', text: 'Ich sitze hier und halte den Hörer. Wer redet da?' },
          { ab: 15.7, speaker: 'veit', text: 'Sie. Hören Sie die Glocke dahinter? Das war am Kaltjoch genauso.' },
        ],
      },
      {
        id: 'band',
        bilder: [
          { dauer: 8, blick: { tag: 'veit' }, dist: [16, 12], neigung: [20, 18], drehung: [20, 45] },
          { dauer: 9, blick: { tag: 'veit' }, dist: [24, 48], neigung: [24, 40], drehung: [45, 30] },
        ],
        zeilen: [
          { ab: 0.6, speaker: 'grat', text: 'Aufzeichnung, neunter Tag. Ich bitte um eine Stunde Feuerpause. Ich habe Verwundete.' },
          { ab: 6, speaker: 'veit', text: 'Elf Mal hat er gefragt.' },
          { ab: 9.5, speaker: 'veit', text: 'Und dann hat ihm jemand mit Ihrer Stimme geantwortet.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'scharf', at: [-64, -34], tag: 'veit' },
      { side: 0, kind: 'schuetzen', at: [-68, -32], tag: 'trupp' },
      { side: 0, kind: 'pioniere', at: [-66, -38], tag: 'trupp' },
      { side: 0, kind: 'raketen', at: [-70, -36], tag: 'trupp' },
      { side: 1, kind: 'lage', at: [50, 2], tag: 'relais', schutz: true },
      { side: 1, kind: 'kraftwerk', at: [60, 10], schutz: true },
      { side: 1, kind: 'schuetzen', at: [-30, -46], tag: 'wache', order: 'streife', route: [[-28, -30], [-12, -52]] },
      { side: 1, kind: 'schuetzen', at: [-26, 32], tag: 'wache', order: 'streife', route: [[-26, 44], [-26, 30]] },
      { side: 1, kind: 'schuetzen', at: [-4, -44], tag: 'wache', order: 'streife', route: [[-2, -12], [-4, -44]] },
      { side: 1, kind: 'schuetzen', at: [-6, 14], tag: 'wache', order: 'streife', route: [[2, 44], [-6, 14]] },
      { side: 1, kind: 'schuetzen', at: [22, -44], tag: 'wache', order: 'streife', route: [[34, -30], [20, -46]] },
      { side: 1, kind: 'schuetzen', at: [26, 40], tag: 'wache', order: 'streife', route: [[40, 28], [24, 42]] },
      { side: 1, kind: 'schuetzen', at: [56, -22], tag: 'wache', order: 'streife', route: [[62, 0], [54, -24]] },
      { side: 1, kind: 'schuetzen', at: [42, 16], tag: 'wache', order: 'posten' },
    ],
    objectives: [
      { id: 'relais', text: 'Bring Veit zum Störsender auf dem Krähenfels', done: { type: 'inZone', at: [48, -6], r: 7, count: 1, tag: 'veit' }, fail: { type: 'dead', tag: 'veit' }, marker: { at: [48, -6], r: 7 } },
      { id: 'heim', text: 'Bring Veit zurück, ohne dass die eigenen Leute ihn entdecken', hidden: true, done: { type: 'inZone', at: [-62, -34], r: 9, count: 1, tag: 'veit' }, fail: { type: 'any', of: [{ type: 'dead', tag: 'veit' }, { type: 'alarm' }] }, marker: { at: [-62, -34], r: 9 } },
      { id: 'leise', text: 'Kein Alarm bis zum Sender', optional: true, done: { type: 'objective', id: 'relais', status: 'erfuellt' }, fail: { type: 'alarm' } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 1 }, actions: [
        funk('veit', 'Durch die Lücke im Norden oder die im Süden, beides geht. Bleib außerhalb der Ringe.'),
      ] },
      { id: 'mitte', when: { type: 'inZone', at: [0, -30], r: 30, count: 1, tag: 'veit' }, actions: [
        funk('veit', 'Das Rauschen wird lauter. Wir sind richtig.'),
      ] },
      { id: 'entdeckt', when: { type: 'all', of: [{ type: 'alarm' }, { type: 'objective', id: 'leise', status: 'gescheitert' }] }, actions: [
        funk('kolb', 'Hier Kolb, Werkschutz. Da schleicht jemand auf Betriebsgelände. Zwei Wagen, hinterher.'),
        { type: 'spawn', side: 1, units: { geleit: 1, schuetzen: 1 }, at: [60, -30], tag: 'wache', order: 'angriff' },
      ] },
      { id: 'gefunden', when: { type: 'objective', id: 'relais', status: 'erfuellt' }, actions: [
        { type: 'szene', id: 'studio' }, { type: 'wache', modus: 'neu' }, { type: 'reveal', objective: 'heim' },
        { type: 'spawn', side: 1, units: { schuetzen: 1 }, at: [22, -34], order: 'streife', route: [[34, -40], [22, -32]], schutz: true, look: 0 },
        { type: 'spawn', side: 1, units: { schuetzen: 1 }, at: [36, 34], order: 'streife', route: [[24, 30], [38, 42]], schutz: true, look: 0 },
        { type: 'spawn', side: 1, units: { schuetzen: 1 }, at: [4, -20], order: 'streife', route: [[2, -46], [4, -18]], schutz: true, look: 0 },
        { type: 'spawn', side: 1, units: { schuetzen: 1 }, at: [4, 20], order: 'streife', route: [[0, 46], [4, 18]], schutz: true, look: 0 },
        { type: 'spawn', side: 1, units: { schuetzen: 1 }, at: [-34, -30], order: 'streife', route: [[-32, -48], [-34, -30]], schutz: true, look: 0 },
        { type: 'spawn', side: 1, units: { schuetzen: 1 }, at: [-36, 32], order: 'streife', route: [[-36, 44], [-36, 30]], schutz: true, look: 0 },
      ] },
      { id: 'heimweg', when: { type: 'after', trigger: 'gefunden', seconds: 1 }, actions: [
        funk('veit', 'Der Werkschutz ist fort, dafür sucht uns jetzt unsere eigene Armee. Auf die schießt niemand. Wir schleichen heim.'),
      ] },
    ],
  },
  // Erobern statt zerstören, gegen die eigene Armee
  {
    id: 'dreital', title: 'Befehl verweigert', region: 'Bahnstadt Dreital', mapPos: { x: 72, y: 44 },
    teaser: 'Nimm drei Blockwerke deiner eigenen Armee ein, bevor sie die Stadt treffen.',
    briefing: [
      { speaker: 'veit', text: 'Tag 30, achtzehn Uhr. In Dreital leben viertausend Menschen. Generalin Marrek hat drei Blockwerke auf die Stadt gerichtet.' },
      { speaker: 'marrek', text: 'Oberst Brandt, Sie haben Ihre Befehle. Die Stadt ist geräumt. Bleiben Sie, wo Sie sind.' },
      { speaker: 'brandt', text: 'Ich habe bei dieser Frau das Schießen gelernt und noch nie einen Befehl verweigert. Heute fange ich an.' },
      { speaker: 'veit', text: 'Dort oben stehen unsere eigenen Leute. Wir brauchen die Blockwerke heil. Das ist Arbeit für Pioniere.' },
    ],
    tips: [
      'Zerstören lassen sich die Blockwerke nicht. Räume die Wachen weg und schick drei Trupps Pioniere hinein.',
      'Halte Pioniere im Transporter oder hinter den Panzern. Sie entscheiden diese Mission.',
      'Wenn eigene Leute überlaufen, hol sie über ihren Funkmast zurück. Tote kommen nicht wieder.',
    ],
    debriefing: [
      { speaker: 'veit', text: 'Viertausend Menschen, und keiner von ihnen weiß, wie knapp es war.' },
      { speaker: 'brandt', text: 'Gut. Dann schlafen sie heute Nacht.' },
      { speaker: 'veit', text: 'Sie werden vor ein Gericht müssen, Herr Oberst.' },
      { speaker: 'brandt', text: 'Ich weiß. Bringen Sie die Bänder mit. Und eine Glocke.' },
    ],
    par: 900, seed: 4, karte: 'stadt', player: 'halmark', enemy: 'halmark', tageszeit: 'abend', jahreszeit: 'herbst', start: { player: 'basis', enemy: 'keine' }, salt: 3200, ai: { on: false },
    allowed: {
      buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm', 'bunker', 'minen'],
      units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'scharf', 'sanitaeter', 'spaeher', 'panzer', 'haubitze', 'lkw'],
    },
    anfang: 'stadt', schluss: 'marrek',
    szenen: [
      {
        id: 'stadt',
        bilder: [
          { dauer: 6, blick: [-6, 4], nach: [6, -4], dist: [40, 34], neigung: [26, 26], drehung: [30, 5] },
          { dauer: 6, blick: [10, -60], dist: [40, 32], neigung: [30, 28], drehung: [-20, 0] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'veit', text: 'Dreital. In den Fenstern brennt Licht. Geräumt sieht das nicht aus.' },
          { ab: 6.2, speaker: 'marrek', text: 'Alle Blockwerke laden. In fünfundzwanzig Minuten ist die Strecke Geschichte.' },
        ],
      },
      {
        id: 'verrat',
        aktionen: [{ type: 'schutz', tag: 'kompanie', an: true }, { type: 'seite', tag: 'kompanie', side: 1 }, { type: 'send', tag: 'kompanie', to: [14, 12] }],
        bilder: [{ dauer: 9.7, blick: { tag: 'kompanie' }, dist: [30, 24], neigung: [26, 24], drehung: [20, 0] }],
        zeilen: [
          { ab: 0.4, speaker: 'brandt', text: 'Hier Brandt. Dreital ist geräumt. Wer die Blockwerke angreift, ist ein Verräter. Feuer frei.', falsch: true },
          { ab: 6.1, speaker: 'veit', text: 'Die Dritte Kompanie glaubt ihm. Sie dreht um!' },
        ],
      },
      {
        id: 'marrek',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'schlag', power: 'steinschlag', side: 1, von: [84, 0], at: [40, 0] }],
        bilder: [
          { dauer: 5, blick: [44, 0], dist: [46, 40], neigung: [24, 22], drehung: [-40, -30] },
          { dauer: 6, blick: [38, 0], nach: [34, 0], dist: [36, 40], neigung: [22, 28], drehung: [-30, -10] },
          { dauer: 9, blick: [0, 4], dist: [34, 60], neigung: [24, 42], drehung: [10, 30] },
        ],
        zeilen: [
          { ab: 0.4, speaker: 'veit', text: 'Sie hat gezündet! Alles in Deckung!' },
          { ab: 7, speaker: 'veit', text: 'Der Bunker hält. Kein Stein ist bis zur Stadt gekommen.' },
          { ab: 11.4, speaker: 'marrek', text: 'Sie haben gerade einen Krieg verloren, Brandt.' },
          { ab: 15.8, speaker: 'brandt', text: 'Ja. Endlich.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kaserne', at: [-54, -16] },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 0, kind: 'panzer', at: [-46, 2] },
      { side: 0, kind: 'pioniere', at: [-50, -6] },
      { side: 0, kind: 'panzer', at: [-44, -10], count: 2, tag: 'kompanie' },
      { side: 0, kind: 'schuetzen', at: [-42, -14], count: 2, tag: 'kompanie' },
      { side: 1, kind: 'blockwerk', at: [6, -62], tag: 'werk', schutz: true },
      { side: 1, kind: 'turm', at: [-8, -58] },
      { side: 1, kind: 'turm', at: [4, -50] },
      { side: 1, kind: 'schuetzen', at: [-4, -50], count: 3, order: 'posten' },
      { side: 1, kind: 'raketen', at: [2, -54], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [-2, -46], count: 3, order: 'posten' },
      { side: 1, kind: 'bunker', at: [-10, -50] },
      { side: 1, kind: 'blockwerk', at: [-2, 62], tag: 'werk', schutz: true },
      { side: 1, kind: 'turm', at: [-14, 58] },
      { side: 1, kind: 'turm', at: [-4, 50] },
      { side: 1, kind: 'schuetzen', at: [-10, 50], count: 3, order: 'posten' },
      { side: 1, kind: 'raketen', at: [-6, 54], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [2, 48], count: 3, order: 'posten' },
      { side: 1, kind: 'blockwerk', at: [62, 0], tag: 'werk', schutz: true },
      { side: 1, kind: 'turm', at: [50, 8] },
      { side: 1, kind: 'turm', at: [50, -10] },
      { side: 1, kind: 'schuetzen', at: [46, 2], count: 3, order: 'posten' },
      { side: 1, kind: 'raketen', at: [50, 14], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [46, -4], count: 3, order: 'posten' },
      { side: 1, kind: 'bunker', at: [46, -2] },
      { side: 1, kind: 'haubitze', at: [68, -10], order: 'posten' },
    ],
    objectives: [
      { id: 'werke', text: 'Nimm die drei Blockwerke mit Pionieren ein', frist: 1500, done: { type: 'erobert', tag: 'werk' }, marker: { at: [6, -62], r: 10 } },
      { id: 'mast', text: 'Erobere den Funkmast und hol die Dritte Kompanie zurück', hidden: true, done: { type: 'erobert', tag: 'mast' }, marker: { at: [-26, 34], r: 9 } },
      { id: 'bunker', text: 'Baue östlich der Stadt einen Bunker, bevor Marrek von Hand zündet', hidden: true, frist: 150, done: { type: 'have', kind: 'bunker', count: 1, at: [40, 0], r: 14 }, marker: { at: [40, 0], r: 14 } },
      { id: 'alle', text: 'Bring mindestens zwei der getäuschten Trupps lebend zurück', optional: true, hidden: true, done: { type: 'after', trigger: 'zurueck', seconds: 1 }, fail: { type: 'dead', tag: 'kompanie', count: 3 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 1 }, actions: [
        { type: 'scout', at: [6, -62], r: 12 }, { type: 'scout', at: [-2, 62], r: 12 }, { type: 'scout', at: [62, 0], r: 12 },
        funk('veit', 'Drei Blockwerke: eines im Norden, eines im Süden, das stärkste im Osten hinter der Stadt. Fang mit einem der beiden äußeren an.'),
      ] },
      { id: 'grat', when: { type: 'all', of: [{ type: 'folge', id: 'gewartet' }, { type: 'time', at: 150 }] }, actions: [
        funk('grat', 'Hier Grat. Sie haben am Kaltjoch nicht auf meine Lampen geschossen, obwohl man es Ihnen befohlen hat. Ich vergesse so etwas nicht.'),
        { type: 'spawn', side: 0, units: { panzer: 3 }, at: [-60, 32] },
        funk('grat', 'Drei Kampfpanzer. Ich möchte sie zurück.'),
      ] },
      { id: 'stoss1', when: { type: 'time', at: 130 }, actions: [
        funk('marrek', 'Der Oberst ist verwirrt. Bringt ihn zur Vernunft.'),
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 3 }, at: [40, -40], order: 'angriff' },
      ] },
      { id: 'stoss1b', when: { type: 'time', at: 260 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, raketen: 2 }, at: [30, 50], order: 'angriff' },
      ] },
      { id: 'stoss1c', when: { type: 'time', at: 480 }, actions: [
        funk('veit', 'Die Zweite Brigade kommt über beide Flanken. Sie hat es eilig.'),
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 3 }, at: [40, -40], order: 'angriff' },
        { type: 'spawn', side: 1, units: { panzer: 2, spaeher: 2 }, at: [40, 44], order: 'angriff' },
      ] },
      { id: 'luege', when: { type: 'erobert', tag: 'werk', count: 1 }, actions: [
        { type: 'szene', id: 'verrat' }, { type: 'baue', side: 1, kind: 'lage', at: [-26, 34], tag: 'mast', schutz: true }, { type: 'scout', at: [-26, 34], r: 10 },
        { type: 'spawn', side: 1, units: { schuetzen: 2, panzer: 1 }, at: [-20, 38], order: 'posten' },
        { type: 'reveal', objective: 'mast' }, { type: 'reveal', objective: 'alle' },
      ] },
      { id: 'luege-danach', when: { type: 'after', trigger: 'luege', seconds: 1 }, actions: [
        funk('brandt', 'Hier Brandt, der echte. Ihr Funk läuft über einen Mast südwestlich der Stadt. Nehmt den Mast, dann hören sie mich wieder. Und schießt so wenig wie möglich.'),
      ] },
      { id: 'verwundbar', when: { type: 'after', trigger: 'luege', seconds: 25 }, actions: [{ type: 'schutz', tag: 'kompanie', an: false }] },
      { id: 'zurueck', when: { type: 'objective', id: 'mast', status: 'erfuellt' }, actions: [
        { type: 'seite', tag: 'kompanie', side: 0 },
        funk('brandt', 'Hier Brandt. Hört ihr eine Glocke? Nein? Dann bin ich es wirklich. Kommt zurück.'),
      ] },
      { id: 'stoss2', when: { type: 'erobert', tag: 'werk', count: 2 }, actions: [
        funk('marrek', 'Halmark bekommt alle Pässe, wenn diese Bahn fällt. Alle! Was haben Sie dagegen, Brandt?'),
        funk('brandt', 'Viertausend Gründe, Frau Generalin.'),
        { type: 'spawn', side: 1, units: { panzer: 3, raketen: 2 }, at: [70, 30], order: 'angriff' },
      ] },
      { id: 'hand', when: { type: 'all', of: [{ type: 'objective', id: 'werke', status: 'erfuellt' }, { type: 'objective', id: 'mast', status: 'erfuellt' }] }, actions: [
        { type: 'reveal', objective: 'bunker' }, { type: 'scout', at: [40, 0], r: 14 }, { type: 'focus', at: [40, 0] },
        funk('marrek', 'Ich brauche weder Ihre Befehle noch Ihre Stimme. Am Hang steht noch ein viertes Werk, und das zünde ich von Hand.'),
        funk('veit', 'Die Blöcke rollen von Osten auf die Stadt zu. Ein Bunker am Stadtrand könnte sie brechen. Baufahrzeug, sofort!'),
      ] },
    ],
  },
];
