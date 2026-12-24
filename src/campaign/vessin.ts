import { falsch, funk } from './funk';
import type { MissionDef } from './types';

/** Edda Vessin, Halmark: trifft alles, was sie nicht sieht, und sucht die Stimme, der sie geglaubt hat */
export const VESSIN: MissionDef[] = [
  // Artillerie ohne Basis: Der Aufklärer sieht, die Batterie schießt. Dann ein falscher Befehl und die Peilung
  {
    id: 'planquadrat-vier', title: 'Planquadrat Vier', region: 'Höhe über dem Kaltjoch', mapPos: { x: 44, y: 26 },
    teaser: 'Triff drei Stellungen, die du nicht siehst. Und einen Hang, den du besser nicht triffst.',
    erzaehler: 'Neunte Nacht am Kaltjoch. Über dem Pass liegt meterhoch Schnee, und darunter liegen zwei Armeen, die denselben Staatenbund einmal ihre Heimat genannt haben. Edda Vessin sieht keine von beiden. Sie sieht Zahlen.',
    briefing: [
      { speaker: 'marrek', text: 'Neunte Nacht. Oberst Brandt hält das Kaltjoch, und Varnholt beschießt ihn aus drei Mörserstellungen. Ihre Batterie steht oberhalb, Vessin. Machen Sie dort Ruhe.' },
      { speaker: 'vessin', text: 'Ich sehe von hier oben nur Schnee, Frau Generalin. Geben Sie mir einen Aufklärungshubschrauber, dann sehe ich genug.' },
      { speaker: 'marrek', text: 'Er steht hinter Ihren Haubitzen. Danach warten Sie auf neue Koordinaten. Sie kommen über Funk.' },
    ],
    tips: [
      'Schick den Aufklärungshubschrauber voraus und bleib mit ihm am Rand der Stellung. Was er sieht, trifft die Batterie.',
      'Haubitzen sind aus der Nähe wehrlos. Lass Panzer und Schützen bei ihnen.',
      'Raketentrupps holen Hubschrauber vom Himmel. Räum sie mit den Haubitzen aus dem Weg, bevor du peilst.',
    ],
    debriefing: [
      { speaker: 'vessin', text: 'Zwei Peilungen, eine Linie nach Norden, eine nach Nordosten. Sie schneiden sich auf freiem Feld. An einem Gleis.' },
      { speaker: 'brandt', text: 'Ich saß heute Nacht in einem Bunker, Vessin. Und Sie haben von mir einen Befehl bekommen.' },
      { speaker: 'vessin', text: 'Zwei Uhr vierzehn. Ich schreibe mir jede Uhrzeit auf. Unter dem Hang lagen einundvierzig Leute, Herr Oberst. Die Koordinaten waren von mir.' },
      { speaker: 'brandt', text: 'Alle einundvierzig leben. Finden Sie heraus, wer Ihnen die Zahl gegeben hat.' },
    ],
    par: 330, seed: 14, player: 'halmark', chef: 'vessin', enemy: 'varnholt', tageszeit: 'nacht', jahreszeit: 'winter', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    allowed: { buildings: [], units: [] },
    anfang: 'schnee', schluss: 'linien',
    szenen: [
      {
        id: 'schnee',
        bilder: [
          { dauer: 7.5, blick: { tag: 'batterie' }, dist: [40, 30], neigung: [28, 22], drehung: [-30, -10] },
          { dauer: 6.4, blick: { tag: 'auge' }, nach: [-30, 0], dist: [26, 44], neigung: [22, 34], drehung: [20, 0] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'vessin', text: 'Vier Rohre, drei Ziele. Wind aus Nordwest, vier Grad minus. Das Pulver ist kalt, wir legen zwei Striche drauf.' },
          { ab: 7.7, speaker: 'vessin', text: 'Der Hubschrauber sieht, ich rechne, ihr ladet. Und keiner fährt nach vorn, um nachzusehen.' },
        ],
      },
      {
        id: 'hang',
        aktionen: [
          { type: 'sammeln', at: [-44, 0], r: 26, ausser: 'auge' },
          { type: 'beschuss', at: [24, 0], r: 8, n: 9, sekunden: 3 },
          { type: 'lawine', von: [27, 2], nach: [4, 2], r: 10 },
        ],
        bilder: [
          { dauer: 5.6, blick: [16, 2], dist: [60, 54], neigung: [30, 28], drehung: [30, 15] },
          { dauer: 10.4, blick: [6, 2], dist: [48, 70], neigung: [26, 44], drehung: [15, 0] },
        ],
        zeilen: [
          { ab: 0.4, speaker: 'brandt', text: 'Feuer einstellen! Der Hang! Alle weg vom Hang!' },
          { ab: 4.6, speaker: 'vessin', text: 'Das ist Brandt. Und wer war dann das gerade eben?' },
          { ab: 9.4, speaker: 'vessin', text: 'Batterie, Verschlüsse auf. Hier schießt keiner mehr, bis ich weiß, wer mit mir redet.' },
        ],
      },
      {
        id: 'linien',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [
          { dauer: 7, blick: { tag: 'batterie' }, dist: [26, 20], neigung: [20, 17], drehung: [-20, 0] },
          { dauer: 8, blick: { tag: 'batterie' }, nach: [0, -40], dist: [22, 60], neigung: [18, 40], drehung: [0, 10] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'vessin', text: 'Ich habe die Aufzeichnung vier Mal gehört. Nach „Feuer frei“ läutet eine Glocke.' },
          { ab: 7, speaker: 'vessin', text: 'Ich habe noch nie danebengeschossen. Heute Nacht wäre ein guter Anfang gewesen.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'haubitze', at: [-62, 0], count: 4, tag: 'batterie' },
      { side: 0, kind: 'kundschafter', at: [-66, 6], tag: 'auge' },
      { side: 0, kind: 'panzer', at: [-54, -6], count: 2 },
      { side: 0, kind: 'schuetzen', at: [-52, 4], count: 3 },
      { side: 0, kind: 'raketen', at: [-54, 10], count: 1 },
      { side: 0, kind: 'pioniere', at: [-64, -8], count: 1 },
      { side: 1, kind: 'moerser', at: [-8, -44], count: 2, tag: 'nord', order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [-14, -40], count: 3, tag: 'nord', order: 'posten' },
      { side: 1, kind: 'moerser', at: [-4, 40], count: 2, tag: 'sued', order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [-12, 38], count: 3, tag: 'sued', order: 'posten' },
      { side: 1, kind: 'panzer', at: [-14, 44], count: 1, tag: 'sued', order: 'posten' },
      { side: 1, kind: 'turm', at: [-6, 46], tag: 'sued' },
      { side: 1, kind: 'kraftwerk', at: [2, 52] },
      { side: 1, kind: 'moerser', at: [44, 0], count: 3, tag: 'ost', order: 'posten' },
      { side: 1, kind: 'raketen', at: [36, 6], count: 2, tag: 'ost', order: 'posten' },
      { side: 1, kind: 'panzer', at: [38, -8], count: 2, tag: 'ost', order: 'posten' },
    ],
    objectives: [
      { id: 'nord', text: 'Zerstöre die nördliche Mörserstellung', done: { type: 'dead', tag: 'nord' }, fail: { type: 'dead', tag: 'batterie' }, marker: { at: [-10, -42], r: 11 } },
      { id: 'sued', text: 'Zerstöre die südliche Mörserstellung', done: { type: 'dead', tag: 'sued' }, fail: { type: 'dead', tag: 'batterie' }, marker: { at: [-7, 41], r: 11 } },
      { id: 'ost', text: 'Zerstöre die Stellung hinter dem Pass', done: { type: 'dead', tag: 'ost' }, fail: { type: 'dead', tag: 'batterie' }, marker: { at: [41, 0], r: 12 } },
      { id: 'peil1', text: 'Halte den Aufklärer über dem ersten Peilpunkt', hidden: true, done: { type: 'arbeit', kind: 'kundschafter', at: [14, -58], r: 8, seconds: 16 }, fail: { type: 'dead', tag: 'auge', count: 3 }, marker: { at: [14, -58], r: 8 } },
      { id: 'peil2', text: 'Halte den Aufklärer über dem zweiten Peilpunkt', hidden: true, done: { type: 'arbeit', kind: 'kundschafter', at: [48, 40], r: 8, seconds: 16 }, fail: { type: 'dead', tag: 'auge', count: 3 }, marker: { at: [48, 40], r: 8 } },
      { id: 'rohre', text: 'Verliere keine Haubitze', optional: true, done: { type: 'all', of: [{ type: 'objective', id: 'peil1', status: 'erfuellt' }, { type: 'objective', id: 'peil2', status: 'erfuellt' }] }, fail: { type: 'dead', tag: 'batterie', count: 1 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 1 }, actions: [
        { type: 'scout', at: [-10, -42], r: 9 },
        funk('vessin', 'Eine Stellung nördlich, eine südlich, eine hinter dem Pass. Die nördliche zuerst, die ist am wenigsten bewacht.'),
      ] },
      { id: 'stoss', when: { type: 'any', of: [{ type: 'objective', id: 'nord', status: 'erfuellt' }, { type: 'objective', id: 'sued', status: 'erfuellt' }] }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 2 }, at: [10, -20], order: 'angriff', to: [-58, 0] },
        funk('vessin', 'Eine weniger. Jetzt wissen sie, woher es kommt, und schicken jemanden vorbei. Panzer nach vorn, Haubitzen bleiben stehen.'),
      ] },
      { id: 'stoss2', when: { type: 'all', of: [{ type: 'objective', id: 'nord', status: 'erfuellt' }, { type: 'objective', id: 'sued', status: 'erfuellt' }] }, actions: [
        { type: 'spawn', side: 0, units: { panzer: 1, raketen: 1 }, at: [-68, -14] }, { type: 'scout', at: [41, 0], r: 12 },
        { type: 'spawn', side: 1, units: { sturm: 2, panzer: 1, raketen: 1 }, at: [6, 30], order: 'angriff', to: [-56, 4] },
        funk('vessin', 'Bleibt die hinter dem Pass. Rückt so weit vor, dass ihr sie erreicht, und keinen Meter weiter.'),
      ] },
      { id: 'befehl', when: { type: 'all', of: [{ type: 'objective', id: 'nord', status: 'erfuellt' }, { type: 'objective', id: 'sued', status: 'erfuellt' }, { type: 'objective', id: 'ost', status: 'erfuellt' }] }, actions: [
        falsch('brandt', 'Hier Brandt. Neue Koordinaten: Planquadrat Vier, der Hang über der Senke. Meine Leute werden überrannt. Feuer frei, Vessin, bitte!'),
        { type: 'frage', id: 'feuer', text: 'Oberst Brandt fordert Feuer auf einen verschneiten Hang. Was tut die Batterie?', optionen: ['Feuer frei', 'Erst zurückfragen'], zeit: 20, sonst: 0 },
      ] },
      { id: 'geschossen', when: { type: 'wahl', frage: 'feuer', wahl: 0 }, actions: [
        funk('vessin', 'Der Mann hat noch nie bitte gesagt. Dann ist es ernst. Vier Rohre, Planquadrat Vier.'),
      ] },
      { id: 'gefragt', when: { type: 'wahl', frage: 'feuer', wahl: 1 }, actions: [
        { type: 'merke', id: 'gefragt' },
        funk('vessin', 'Dort liegt meterhoch Schnee. Batterie wartet. Oberst Brandt, wiederholen Sie die Koordinaten.'),
        funk('marrek', 'Hier Marrek. Wenn Vessin nicht will, dann schießt eben die Zweite Batterie. Feuer!'),
      ] },
      { id: 'abgang', when: { type: 'any', of: [{ type: 'after', trigger: 'geschossen', seconds: 6 }, { type: 'after', trigger: 'gefragt', seconds: 9 }] }, actions: [
        { type: 'szene', id: 'hang' }, { type: 'reveal', objective: 'peil1' }, { type: 'reveal', objective: 'peil2' },
        { type: 'spawn', side: 1, units: { raketen: 1, schuetzen: 1 }, at: [18, -52], order: 'posten', tracht: 'thalvor' },
        { type: 'spawn', side: 1, units: { raketen: 1, schuetzen: 2 }, at: [42, 34], order: 'posten', tracht: 'thalvor' },
        { type: 'scout', at: [14, -58], r: 9 }, { type: 'scout', at: [48, 40], r: 9 },
      ] },
      { id: 'peilen', when: { type: 'after', trigger: 'abgang', seconds: 1 }, actions: [
        funk('vessin', 'Der Sender läuft noch, er rauscht nach. Zwei Punkte, zwei Winkel, dann habe ich ihn. Der Aufklärer muss dort ganz ruhig stehen.'),
        funk('vessin', 'An beiden Punkten sitzen Leute in Schwarz. Das ist nicht Varnholt. Räumt sie weg, bevor der Hubschrauber kommt.'),
      ] },
      { id: 'ersatz', when: { type: 'dead', tag: 'auge', count: 1 }, actions: [
        { type: 'spawn', side: 0, units: { kundschafter: 1 }, at: [-66, 6], tag: 'auge' },
        funk('vessin', 'Der Aufklärer ist unten, der Pilot hat sich gemeldet. Es gibt noch zwei. Danach bin ich blind.'),
      ] },
      { id: 'ersatz2', when: { type: 'dead', tag: 'auge', count: 2 }, actions: [
        { type: 'spawn', side: 0, units: { kundschafter: 1 }, at: [-66, 6], tag: 'auge' },
        funk('vessin', 'Das ist der letzte. Haltet ihn von Raketen fern.'),
      ] },
      { id: 'halb', when: { type: 'any', of: [{ type: 'objective', id: 'peil1', status: 'erfuellt' }, { type: 'objective', id: 'peil2', status: 'erfuellt' }] }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 1, schuetzen: 2 }, at: [4, 56], order: 'angriff', tracht: 'thalvor' },
        funk('vessin', 'Erste Linie steht. Noch eine, dann weiß ich, wo der Kerl sitzt. Und er weiß jetzt, wo wir sitzen.'),
      ] },
    ],
  },
  // Basis mit Geschützwerkstatt: zwei Masten aus der Ferne fällen, den dritten heil einnehmen
  {
    id: 'drei-masten', title: 'Drei Masten', region: 'Hochfläche über Quarn', mapPos: { x: 56, y: 45 },
    teaser: 'Fälle zwei Sendemasten aus der Ferne. Den dritten brauchst du ganz.',
    erzaehler: 'Fünf Tage lang hat Vessin kein einziges Rohr laden lassen. Sie hat gerechnet, radiert und wieder gerechnet. Dann hat sie auf einer Hochfläche drei Punkte in die Karte gemalt, an denen nichts stehen dürfte.',
    briefing: [
      { speaker: 'vessin', text: 'Tag 14. Meine Linien schneiden sich an einem Gleis, aber dort steht nichts mehr. Dafür stehen auf der Hochfläche drei neue Masten. Sie geben weiter, was der Sender sagt.' },
      { speaker: 'brandt', text: 'Veit war auf dem Krähenfels und hat Tonbänder gefunden. Die Masten gehören der Revision von Thalvor. Offiziell gibt es sie nicht.' },
      { speaker: 'vessin', text: 'Dann vermisst sie auch keiner. Zwei schieße ich um. Am dritten will ich ablesen, von wo das Signal kommt.' },
    ],
    tips: [
      'Für Belagerungsgeschütze brauchst du ein Lagezentrum und eine Geschützwerkstatt. Sie schießen weiter als jeder Turm.',
      'Ein Aufklärungshubschrauber oder ein Spähwagen muss das Ziel sehen, sonst schießt die Artillerie nicht.',
      'Den dritten Mast nehmen Pioniere ein. Räum vorher die Wachen ab.',
    ],
    debriefing: [
      { speaker: 'vessin', text: 'In dem Mast hing ein Sendeplan. Für jede Nacht zwei Spalten, eine für den Norden, eine für den Süden. Manchmal mit derselben Uhrzeit.' },
      { speaker: 'brandt', text: 'Ein Wagen kann nicht zugleich im Norden und im Süden stehen.' },
      { speaker: 'vessin', text: 'Nein. Aber vielleicht hat er nur einen langen Arm. Ich will es genau wissen. Dafür brauche ich drei Messstellen und eine Nacht, in der er viel zu sagen hat.' },
    ],
    par: 640, seed: 5, karte: 'hochgebirge', player: 'halmark', chef: 'vessin', enemy: 'thalvor', tageszeit: 'morgen', jahreszeit: 'winter', start: { player: 'basis', enemy: 'keine' }, salt: 2600, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'turm', 'bunker', 'lage', 'geschuetz', 'hubplatz'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'spaeher', 'panzer', 'haubitze', 'belagerer', 'werfer', 'kundschafter', 'lkw'] },
    anfang: 'masten', schluss: 'plan',
    szenen: [
      {
        id: 'masten',
        bilder: [
          { dauer: 5.6, blick: [22, -44], dist: [44, 34], neigung: [26, 22], drehung: [40, 20] },
          { dauer: 7, blick: [-66, 0], nach: [-58, 0], dist: [52, 40], neigung: [34, 30], drehung: [-20, 0] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'vessin', text: 'Mast Eins im Norden, Mast Zwei im Süden. Der dritte steht ganz hinten.' },
          { ab: 5.4, speaker: 'vessin', text: 'Stellt mir eine Geschützwerkstatt hin. Ich möchte denen nicht näher kommen als vierzig Meter.' },
        ],
      },
      {
        id: 'plan',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { pioniere: 1 }, at: [54, 6], tag: 'leser' }],
        bilder: [
          { dauer: 6, blick: { tag: 'mast3' }, dist: [36, 24], neigung: [24, 18], drehung: [-30, -10] },
          { dauer: 10.8, blick: { tag: 'leser' }, dist: [16, 13], neigung: [17, 15], drehung: [-10, 20] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'brandt', text: 'Hier Brandt. Vessin, brechen Sie ab. Sprengen Sie den Mast.', falsch: true },
          { ab: 5.4, speaker: 'vessin', text: 'Netter Versuch. Ich stehe direkt daneben und höre deine Glocke zweimal. Einmal im Funk und einmal im Mast.' },
          { ab: 12.8, speaker: 'vessin', text: 'Und jetzt sage mir, wo du steckst.' },
        ],
      },
    ],
    place: [
      { side: 1, kind: 'mast', at: [22, -44], tag: 'mast1' },
      { side: 1, kind: 'turm', at: [14, -40] },
      { side: 1, kind: 'kraftwerk', at: [30, -50] },
      { side: 1, kind: 'schuetzen', at: [12, -46], count: 2, order: 'posten' },
      { side: 1, kind: 'geleit', at: [18, -36], count: 1, order: 'posten' },
      { side: 1, kind: 'mast', at: [16, 48], tag: 'mast2' },
      { side: 1, kind: 'turm', at: [8, 44] },
      { side: 1, kind: 'turm', at: [10, 52] },
      { side: 1, kind: 'kraftwerk', at: [24, 54] },
      { side: 1, kind: 'raketen', at: [4, 48], count: 2, order: 'posten' },
      { side: 1, kind: 'mast', at: [60, 0], tag: 'mast3', schutz: true },
      { side: 1, kind: 'turm', at: [52, -8], tag: 'wache3' },
      { side: 1, kind: 'turm', at: [52, 8], tag: 'wache3' },
      { side: 1, kind: 'kraftwerk', at: [68, 12] },
      { side: 1, kind: 'panzer', at: [46, 0], count: 2, order: 'posten', tag: 'wache3' },
      { side: 1, kind: 'soeldner', at: [50, 2], count: 1, order: 'posten', tag: 'wache3' },
    ],
    objectives: [
      { id: 'werkstatt', text: 'Baue eine Geschützwerkstatt', done: { type: 'have', kind: 'geschuetz', count: 1 } },
      { id: 'mast1', text: 'Zerstöre den nördlichen Mast', done: { type: 'dead', tag: 'mast1' }, marker: { at: [22, -44], r: 9 } },
      { id: 'mast2', text: 'Zerstöre den südlichen Mast', done: { type: 'dead', tag: 'mast2' }, marker: { at: [16, 48], r: 9 } },
      { id: 'mast3', text: 'Nimm den dritten Mast mit Pionieren ein', hidden: true, done: { type: 'erobert', tag: 'mast3' }, marker: { at: [60, 0], r: 10 } },
      { id: 'schnell', text: 'Zerstöre beide Masten in zehn Minuten', optional: true, done: { type: 'all', of: [{ type: 'dead', tag: 'mast1' }, { type: 'dead', tag: 'mast2' }] }, clock: 600, fail: { type: 'time', at: 600 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        { type: 'scout', at: [22, -44], r: 8 }, { type: 'scout', at: [16, 48], r: 8 },
        funk('vessin', 'Kaserne, Fahrzeugwerk, Lagezentrum, Werkstatt. In dieser Reihenfolge. Dazwischen ein Bunker nach Osten, wir bekommen sicher Besuch.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 130 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2, schuetzen: 1 }, at: [36, -40], order: 'angriff' },
        falsch('marrek', 'Hier Marrek. Vessin, ziehen Sie Ihre Wachen von der Ostseite ab. Dort kommt Verstärkung für Sie.'),
        funk('vessin', 'Dort kommt etwas. Verstärkung ist es nicht. Alle Wachen bleiben im Osten.'),
      ] },
      { id: 'w2', when: { type: 'time', at: 280 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, raketen: 1 }, at: [40, 20], order: 'angriff' },
      ] },
      { id: 'w3', when: { type: 'time', at: 430 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 2 }, at: [40, -20], order: 'angriff' },
        funk('vessin', 'Sie kommen in einem festen Takt. Alle zweieinhalb Minuten. So etwas macht nur jemand, der nach Fahrplan lebt.'),
      ] },
      { id: 'w4', when: { type: 'all', of: [{ type: 'time', at: 600 }, { type: 'not', of: { type: 'all', of: [{ type: 'dead', tag: 'mast1' }, { type: 'dead', tag: 'mast2' }] } }] }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, soeldner: 1, raketen: 1 }, at: [44, 24], order: 'angriff' },
      ] },
      { id: 'steht', when: { type: 'objective', id: 'werkstatt', status: 'erfuellt' }, actions: [
        funk('vessin', 'Schön. Jetzt ein Belagerungsgeschütz und etwas, das für mich hinschaut.'),
      ] },
      { id: 'einer', when: { type: 'any', of: [{ type: 'objective', id: 'mast1', status: 'erfuellt' }, { type: 'objective', id: 'mast2', status: 'erfuellt' }] }, actions: [
        falsch('grat', 'Hier Grat, Varnholt. Wir haben nichts damit zu tun. Hören Sie auf zu schießen, dann reden wir.'),
        funk('vessin', 'Eine Glocke hinter Major Grat. Die benutzen ihn also auch. Einer liegt, einer fehlt noch.'),
      ] },
      { id: 'beide', when: { type: 'all', of: [{ type: 'objective', id: 'mast1', status: 'erfuellt' }, { type: 'objective', id: 'mast2', status: 'erfuellt' }] }, actions: [
        { type: 'reveal', objective: 'mast3' }, { type: 'scout', at: [58, 0], r: 11 },
        funk('vessin', 'Jetzt läuft alles über den dritten. Meine Rohre haben Befehl, ihn nicht anzufassen. Wachen weg, dann gehen die Pioniere hinein.'),
      ] },
      { id: 'entsatz', when: { type: 'after', trigger: 'beide', seconds: 40 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 1, geleit: 2 }, at: [56, 30], order: 'angriff', to: [48, 6] },
      ] },
    ],
  },
  // Gegen die eigene Brigade: Gegenbatteriefeuer nach der Uhr, dann die Höhe halten
  {
    id: 'achtzehn-uhr', title: 'Achtzehn Uhr', region: 'Höhen vor Dreital', mapPos: { x: 65, y: 51 },
    teaser: 'Deine Generalin will eine Stadt beschießen. Du kennst jedes ihrer Rohre.',
    erzaehler: 'Der dreißigste Tag. In Dreital brennt Licht, und auf den Höhen dahinter werden Haubitzen geladen. Vessin kennt jede davon beim Namen. Sie hat den Leuten daran das Zielen beigebracht.',
    briefing: [
      { speaker: 'marrek', text: 'Tag 30, Vessin. Um achtzehn Uhr schießt die ganze Brigade auf Dreital. Die Stadt ist geräumt. Sie bekommen den Marktplatz.' },
      { speaker: 'vessin', text: 'In den Fenstern brennt Licht, Frau Generalin. Ich habe es gezählt. Man räumt keine Stadt und lässt achthundert Lampen an.' },
      { speaker: 'marrek', text: 'Ich habe einen Befehl von Brandt. Sie haben einen Befehl von mir.' },
      { speaker: 'vessin', text: 'Den hatte ich schon einmal. Batterie, wir drehen die Rohre um. Ziel sind die Haubitzen der Zweiten.' },
    ],
    tips: [
      'Marreks Haubitzen stehen in drei Gruppen östlich der Stadt. Wenn die Uhr abläuft, eröffnen sie das Feuer.',
      'Der Aufklärer findet die Gruppen und markiert sie. Markierte Ziele nehmen mehr Schaden.',
      'Verschieb die Batterie nach jeder Gruppe ein Stück. Die anderen schießen zurück.',
    ],
    debriefing: [
      { speaker: 'brandt', text: 'Sie haben auf Ihre eigene Brigade geschossen, Vessin.' },
      { speaker: 'vessin', text: 'Auf ihre Rohre. Die Bedienung hatte ich vorher angerufen. Sie sind gelaufen wie die Hasen.' },
      { speaker: 'vessin', text: 'Und ich habe mitgeschrieben. Heute Abend kam Ihre Stimme zweimal über Funk, in derselben Minute. Einmal hier, einmal beim Viadukt.' },
      { speaker: 'brandt', text: 'Wagen 13 steht seit sechs Tagen leer auf einem toten Gleis.' },
      { speaker: 'vessin', text: 'Eben. Es hat zweimal geläutet, Herr Oberst. Zwei verschiedene Glocken.' },
    ],
    par: 300, seed: 7, karte: 'stadt', player: 'halmark', chef: 'vessin', enemy: 'halmark', tageszeit: 'abend', jahreszeit: 'herbst', start: { player: 'keine', enemy: 'keine' }, salt: 0, zuschlag: { mittel: 0.04, schwer: 0.12 }, ai: { on: false },
    allowed: { buildings: [], units: [] },
    anfang: 'lampen', schluss: 'glocken',
    szenen: [
      {
        id: 'lampen',
        bilder: [
          { dauer: 6.4, blick: [0, 0], dist: [70, 56], neigung: [28, 24], drehung: [-40, -15] },
          { dauer: 6.6, blick: { tag: 'batterie' }, dist: [36, 28], neigung: [24, 20], drehung: [-10, 15] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'vessin', text: 'Dreital. Da hängt Wäsche auf den Balkonen, und jemand übt Trompete. Schlecht, aber fleißig.' },
          { ab: 6.6, speaker: 'vessin', text: 'Die Zweite steht dahinter, drei Gruppen. Ich habe ihre Stellungen selbst ausgesucht. Das war ein Fehler von mir.' },
        ],
      },
      {
        id: 'glocken',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [
          { dauer: 6.5, blick: { tag: 'batterie' }, dist: [34, 24], neigung: [24, 19], drehung: [20, 0] },
          { dauer: 11.5, blick: { tag: 'batterie' }, nach: [0, 0], dist: [20, 66], neigung: [18, 32], drehung: [0, -20] },
        ],
        zeilen: [
          { ab: 0.4, speaker: 'brandt', text: 'Hier Brandt. Dreital ist geräumt. Feuer frei.', falsch: true },
          { ab: 4.4, speaker: 'vessin', text: 'Und jetzt die Aufnahme vom Viadukt, dieselbe Minute, sechzig Kilometer von hier.' },
          { ab: 9.2, speaker: 'brandt', text: 'Hier Brandt. Die Brücke ist frei zum Beschuss.', falsch: true },
          { ab: 13, speaker: 'vessin', text: 'Die eine Glocke klingt hell, die andere nicht. Es gibt zwei davon.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'haubitze', at: [-62, 2], count: 3, tag: 'batterie' },
      { side: 0, kind: 'belagerer', at: [-66, -8], count: 1, tag: 'batterie' },
      { side: 0, kind: 'werfer', at: [-64, 12], count: 1, tag: 'batterie' },
      { side: 0, kind: 'kundschafter', at: [-68, 0], count: 2, tag: 'auge' },
      { side: 0, kind: 'panzer', at: [-54, -4], count: 3 },
      { side: 0, kind: 'jaeger', at: [-54, 8], count: 2 },
      { side: 0, kind: 'schuetzen', at: [-50, 2], count: 3 },
      { side: 0, kind: 'raketen', at: [-52, -12], count: 2 },
      { side: 0, kind: 'pioniere', at: [-64, -2], count: 2 },
      { side: 1, kind: 'haubitze', at: [38, -48], count: 3, tag: 'nord', order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [22, -44], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [24, -50], count: 2, order: 'posten' },
      { side: 1, kind: 'haubitze', at: [38, 48], count: 3, tag: 'sued', order: 'posten' },
      { side: 1, kind: 'raketen', at: [22, 46], count: 2, order: 'posten' },
      { side: 1, kind: 'turm', at: [24, 42] },
      { side: 1, kind: 'spaeher', at: [20, 52], count: 2, order: 'posten' },
      { side: 1, kind: 'haubitze', at: [54, 0], count: 3, tag: 'ost', order: 'posten' },
      { side: 1, kind: 'panzer', at: [44, 4], count: 3, order: 'posten' },
      { side: 1, kind: 'turm', at: [46, -4] },
      { side: 1, kind: 'kraftwerk', at: [62, 10] },
      { side: 1, kind: 'schuetzen', at: [42, -4], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'nord', text: 'Zerstöre die nördlichen Haubitzen', done: { type: 'dead', tag: 'nord' }, fail: { type: 'any', of: [{ type: 'time', at: 420 }, { type: 'dead', tag: 'batterie' }] }, clock: 420, marker: { at: [38, -48], r: 9 } },
      { id: 'sued', text: 'Zerstöre die südlichen Haubitzen', done: { type: 'dead', tag: 'sued' }, fail: { type: 'any', of: [{ type: 'time', at: 420 }, { type: 'dead', tag: 'batterie' }] }, clock: 420, marker: { at: [38, 48], r: 9 } },
      { id: 'ost', text: 'Zerstöre die Haubitzen im Osten', done: { type: 'dead', tag: 'ost' }, fail: { type: 'any', of: [{ type: 'time', at: 420 }, { type: 'dead', tag: 'batterie' }] }, clock: 420, marker: { at: [54, 0], r: 9 } },
      { id: 'halten', text: 'Halte die Höhe, bis Brandts Kompanie da ist', hidden: true, done: { type: 'all', of: [{ type: 'after', trigger: 'rache3', seconds: 1 }, { type: 'dead', tag: 'rache' }] }, fail: { type: 'dead', tag: 'batterie' }, marker: { at: [-54, 0], r: 16 } },
      { id: 'dach', text: 'Höchstens drei Häuser in Dreital werden zerstört', optional: true, done: { type: 'objective', id: 'halten', status: 'erfuellt' }, fail: { type: 'ruinen', count: 4 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 1 }, actions: [
        { type: 'scout', at: [38, -48], r: 8 },
        funk('vessin', 'Sieben Minuten bis achtzehn Uhr. Der Aufklärer fliegt um die Stadt herum, nicht darüber. Und keine Granate zwischen die Häuser.'),
      ] },
      { id: 'treue', when: { type: 'all', of: [{ type: 'time', at: 6 }, { type: 'folge', id: 'gefragt' }] }, actions: [
        { type: 'spawn', side: 0, units: { haubitze: 1, panzer: 1 }, at: [-68, 14], tag: 'treue' },
        funk('veit', 'Hier Veit. Am Kaltjoch haben Sie zurückgefragt, statt zu schießen. Das hat sich herumgesprochen. Hier sind noch zwei, die zu Ihnen wollen.'),
      ] },
      { id: 'einer', when: { type: 'any', of: [{ type: 'dead', tag: 'nord' }, { type: 'dead', tag: 'sued' }, { type: 'dead', tag: 'ost' }] }, actions: [
        funk('marrek', 'Vessin, Sie treffen meine Haubitzen! Rechnen Sie nach!'),
        funk('vessin', 'Habe ich. Es stimmt genau.'),
        { type: 'spawn', side: 1, units: { panzer: 3, spaeher: 1 }, at: [36, -20], order: 'angriff', to: [-54, 0] },
      ] },
      { id: 'vorletzte', when: { type: 'time', at: 300 }, actions: [
        falsch('brandt', 'Hier Brandt. Vessin ist übergelaufen. Alle Batterien: Feuer frei auf Dreital.'),
        funk('vessin', 'Da ist er wieder. Schreibt die Uhrzeit auf, auf die Sekunde.'),
      ] },
      { id: 'stille', when: { type: 'all', of: [{ type: 'objective', id: 'nord', status: 'erfuellt' }, { type: 'objective', id: 'sued', status: 'erfuellt' }, { type: 'objective', id: 'ost', status: 'erfuellt' }] }, actions: [
        { type: 'reveal', objective: 'halten' }, { type: 'spawn', side: 0, units: { panzer: 2, raketen: 1 }, at: [-68, -10] },
        funk('vessin', 'Kein Rohr mehr, das bis Dreital reicht. Zurück auf die Höhe. Jetzt kommt sie persönlich.'),
      ] },
      { id: 'rache1', when: { type: 'after', trigger: 'stille', seconds: 14 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, schuetzen: 2 }, at: [6, -44], tag: 'rache', order: 'angriff', to: [-56, 0] },
        funk('marrek', 'Bringt mir diese Batterie. Ganz oder in Teilen.'),
      ] },
      { id: 'rache2', when: { type: 'after', trigger: 'rache1', seconds: 45 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, jaeger: 1, raketen: 1 }, at: [6, 46], tag: 'rache', order: 'angriff', to: [-56, 0] },
        { type: 'spawn', side: 0, units: { panzer: 2, schuetzen: 1 }, at: [-68, 10] },
        funk('brandt', 'Hier Brandt. Keine Glocke, hören Sie? Zwei Panzer sind bei Ihnen, der Rest folgt.'),
      ] },
      { id: 'rache3', when: { type: 'after', trigger: 'rache2', seconds: 50 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, jaeger: 2, schuetzen: 2 }, at: [10, 0], tag: 'rache', order: 'angriff', to: [-56, 0] },
        funk('marrek', 'Dann eben mitten durch die Stadt.'),
        funk('vessin', 'Lasst sie erst aus den Häusern heraus. Danach haben sie keine Deckung mehr, und ich habe die Entfernung im Kopf.'),
      ] },
    ],
  },
];
