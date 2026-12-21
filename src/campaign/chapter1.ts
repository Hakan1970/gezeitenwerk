import type { MissionDef } from './types';

export const CHAPTER1: MissionDef[] = [
  {
    id: 'erste-ebbe', title: 'Erste Ebbe', region: 'Harksand', mapPos: { x: 14, y: 70 },
    teaser: 'Baue den Außenposten auf und vertreibe die Späher des Rostbunds.',
    briefing: [
      { speaker: 'brandt', text: 'Willkommen auf Harksand. Dein Leuchtfeuer brennt, aber die Lager sind leer. Ohne Salz läuft hier bald nichts mehr.' },
      { speaker: 'veit', text: 'Im Nordosten steht ein Harpunenturm vom Rostbund. Gestern war der noch nicht da.' },
      { speaker: 'brandt', text: 'Dann ernte zuerst, baue eine Werft und kümmere dich danach um den Turm. Und behalte die Flut im Auge.' },
    ],
    tips: ['Sammler ernten von selbst, sobald sie Salz kennen.', 'Bei Flut werden alle außer den Strandläufern langsam.'],
    debriefing: [
      { speaker: 'veit', text: 'Der Turm ist Schrott. Aber schau dir die Wassermarke an: eine Handbreit höher als letztes Jahr.' },
      { speaker: 'brandt', text: 'Eine Handbreit in einem Jahr. Das ist kein Wetter. Das ist etwas anderes.' },
    ],
    par: 600, seed: 11, enemy: 'varnholt', start: { player: 'basis', enemy: 'keine' }, salt: 700, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'fabrik'], units: ['laster', 'spaeher', 'panzer'] },
    place: [
      { side: 1, kind: 'turm', at: [30, 0], tag: 'vorposten' },
      { side: 1, kind: 'kraftwerk', at: [42, 4], tag: 'vorposten' },
      { side: 1, kind: 'spaeher', at: [28, 6], count: 3, order: 'posten' },
      { side: 1, kind: 'panzer', at: [36, -4], order: 'posten' },
    ],
    objectives: [
      { id: 'salz', text: 'Liefere 400 Salz ab', done: { type: 'mined', amount: 400 } },
      { id: 'fabrik', text: 'Baue eine Werft', done: { type: 'have', kind: 'fabrik', count: 1 } },
      { id: 'trupp', text: 'Stelle zwei Panzerkrabben auf', hidden: true, done: { type: 'have', kind: 'panzer', count: 2 } },
      { id: 'vorposten', text: 'Zerstöre den Vorposten des Rostbunds', hidden: true, done: { type: 'dead', tag: 'vorposten' }, marker: { at: [34, 1], r: 14 } },
      { id: 'vorrat', text: 'Liefere insgesamt 1.500 Salz ab', optional: true, done: { type: 'mined', amount: 1500 } },
    ],
    triggers: [
      { id: 'hallo', when: { type: 'time', at: 3 }, actions: [{ type: 'radio', speaker: 'brandt', text: 'Deine Sammler sind schon unterwegs. Mit dem ersten Salz baust du eine Werft.' }] },
      { id: 'fabrik-steht', when: { type: 'have', kind: 'fabrik', count: 1 }, actions: [
        { type: 'radio', speaker: 'veit', text: 'Schöne Werft! Mit zwei Panzerkrabben vorneweg traue ich mich auch an den Turm heran.' },
        { type: 'reveal', objective: 'trupp' }, { type: 'reveal', objective: 'vorposten' }, { type: 'scout', at: [34, 1], r: 12 },
      ] },
      { id: 'erste-flut', when: { type: 'tide', phase: 'steigt' }, actions: [{ type: 'radio', speaker: 'brandt', text: 'Das Wasser kommt. Warte die Flut auf hohem Grund ab, dann marschierst du trocken.' }] },
      { id: 'besuch', when: { type: 'time', at: 210 }, actions: [
        { type: 'radio', speaker: 'veit', text: 'Zwei fremde Läufer auf dem Weg zu dir!' },
        { type: 'spawn', side: 1, units: { spaeher: 2 }, at: [38, 0], order: 'angriff' },
      ] },
    ],
  },
  {
    id: 'der-lange-zug', title: 'Der lange Zug', region: 'Kranichbank', mapPos: { x: 31, y: 48 },
    teaser: 'Bringe vier Sammler durch besetztes Watt.',
    briefing: [
      { speaker: 'brandt', text: 'Auf der Kranichbank sitzen vier Sammler fest. Das Leuchtfeuer dort ist erloschen, sie finden allein nicht heim.' },
      { speaker: 'veit', text: 'Der Rostbund lauert zwischen den Felsen. Ich laufe voraus und schaue, wo.' },
      { speaker: 'brandt', text: 'Mindestens zwei Sammler müssen ankommen. Eine Basis hast du dort nicht, also geh sparsam mit deinen Maschinen um.' },
    ],
    tips: ['Schicke erst die Kampfmaschinen vor und hole die Sammler nach.', 'Strandläufer sehen am weitesten.'],
    debriefing: [
      { speaker: 'veit', text: 'Geschafft! Die Sammler erzählen Seltsames: Ihr Feuer wurde nicht zerstört. Es ist bei Flut einfach ertrunken.' },
      { speaker: 'brandt', text: 'Ein Leuchtfeuer auf hohem Fels, ertrunken. Der Rostbund ist nicht unser größtes Problem.' },
    ],
    par: 420, seed: 23, enemy: 'varnholt', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    allowed: { buildings: [], units: [] },
    place: [
      { side: 0, kind: 'laster', at: [-66, 0], count: 4, tag: 'zug' },
      { side: 0, kind: 'panzer', at: [-58, 0], count: 4 },
      { side: 0, kind: 'spaeher', at: [-54, 4], count: 5 },
      { side: 0, kind: 'haubitze', at: [-62, -4], count: 1 },
      { side: 1, kind: 'spaeher', at: [-22, 4], count: 3, order: 'posten' },
      { side: 1, kind: 'panzer', at: [8, 14], count: 2, order: 'posten' },
      { side: 1, kind: 'spaeher', at: [8, -20], count: 3, order: 'posten' },
      { side: 1, kind: 'panzer', at: [38, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'haubitze', at: [44, 6], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'zug', text: 'Bringe zwei Sammler zum Sammelplatz', done: { type: 'inZone', at: [66, 0], r: 13, count: 2, tag: 'zug' }, fail: { type: 'dead', tag: 'zug', count: 3 }, marker: { at: [66, 0], r: 13 } },
      { id: 'alle', text: 'Verliere keinen Sammler', optional: true, done: { type: 'inZone', at: [66, 0], r: 13, count: 4, tag: 'zug' }, fail: { type: 'dead', tag: 'zug', count: 1 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 3 }, actions: [{ type: 'radio', speaker: 'veit', text: 'Ich sehe Spuren im Schlick. Langsam vorrücken, die Sammler bleiben hinten.' }] },
      { id: 'falle', when: { type: 'inZone', at: [0, 0], r: 34, count: 1, tag: 'zug' }, actions: [
        { type: 'radio', speaker: 'grat', text: 'Hier spricht Vormann Grat. Lasst das Salz fallen, dann lassen wir euch laufen.' },
        { type: 'spawn', side: 1, units: { spaeher: 3, panzer: 1 }, at: [-44, 26], order: 'angriff' },
        { type: 'radio', speaker: 'veit', text: 'Sie kommen von hinten! Dreh ein paar Krabben um!' },
      ] },
      { id: 'hilfe', when: { type: 'inZone', at: [30, 0], r: 26, count: 1 }, actions: [
        { type: 'radio', speaker: 'brandt', text: 'Ich habe Verstärkung geschickt. Sie wartet kurz vor dem Sammelplatz.' },
        { type: 'spawn', side: 0, units: { spaeher: 2, panzer: 1 }, at: [64, 4] },
      ] },
    ],
  },
  {
    id: 'sturmhoern', title: 'Sturmhörn', region: 'Sturmhörn', mapPos: { x: 44, y: 24 },
    teaser: 'Halte das Leuchtfeuer, bis die Nacht vorbei ist.',
    briefing: [
      { speaker: 'brandt', text: 'Sturmhörn ist unser höchstes Feuer. Fällt es, sind drei Küsten blind. Grat weiß das.' },
      { speaker: 'veit', text: 'Er zieht alles zusammen, was laufen kann. Zehn Minuten, dann kommt unsere Ablösung.' },
      { speaker: 'brandt', text: 'Du bekommst Harpunentürme und Flicker. Baue klug: Ein Turm ohne Strom ist nur ein Denkmal.' },
    ],
    tips: ['Flicker reparieren Türme und Maschinen in ihrer Nähe.', 'Baue Türme dort, wo sich die Wege treffen.'],
    debriefing: [
      { speaker: 'grat', text: 'Genug. Glaubst du, ich mache das zum Spaß? Meine Gruben laufen voll. Jede Flut nimmt mir eine.' },
      { speaker: 'brandt', text: 'Dir also auch. Dann sollten wir nachsehen, woher das Wasser kommt.' },
    ],
    par: 640, seed: 37, enemy: 'varnholt', start: { player: 'basis', enemy: 'keine' }, salt: 2000, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'fabrik', 'turm'], units: ['laster', 'spaeher', 'panzer', 'haubitze', 'pioniere'] },
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 0, kind: 'turm', at: [-46, -4] },
      { side: 0, kind: 'panzer', at: [-42, 2], count: 2 },
      { side: 0, kind: 'pioniere', at: [-54, -4], tag: 'pioniere' },
    ],
    objectives: [
      { id: 'halten', text: 'Halte zehn Minuten durch', done: { type: 'time', at: 600 }, clock: 600 },
      { id: 'tuerme', text: 'Besitze vier Harpunentürme', optional: true, done: { type: 'have', kind: 'turm', count: 4 } },
      { id: 'lager', text: 'Zerstöre Grats Nachschublager', optional: true, hidden: true, done: { type: 'dead', tag: 'lager' }, marker: { at: [26, -30], r: 10 } },
    ],
    triggers: [
      { id: 'w0', when: { type: 'time', at: 4 }, actions: [{ type: 'radio', speaker: 'veit', text: 'Die ersten sind in etwa anderthalb Minuten hier. Zeit für einen zweiten Turm.' }] },
      { id: 'w1', when: { type: 'time', at: 90 }, actions: [{ type: 'spawn', side: 1, units: { spaeher: 4 }, at: [50, 0], order: 'angriff' }] },
      { id: 'w2', when: { type: 'time', at: 170 }, actions: [{ type: 'spawn', side: 1, units: { spaeher: 3, panzer: 2 }, at: [30, 50], order: 'angriff' }] },
      { id: 'lager', when: { type: 'time', at: 230 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 1, spaeher: 2 }, at: [26, -30], tag: 'lager', order: 'posten' },
        { type: 'scout', at: [26, -30], r: 10 }, { type: 'reveal', objective: 'lager' },
        { type: 'radio', speaker: 'veit', text: 'Grat sammelt Nachschub in der Senke. Schlag zu, dann fällt die nächste Welle kleiner aus.' },
      ] },
      { id: 'w3', when: { type: 'time', at: 270 }, actions: [{ type: 'spawn', side: 1, units: { panzer: 3, spaeher: 3 }, at: [50, 0], order: 'angriff' }] },
      { id: 'w4', when: { type: 'time', at: 370 }, actions: [
        { type: 'radio', speaker: 'grat', text: 'Reiher nach vorn. Schießt mir diese Türme klein.' },
        { type: 'spawn', side: 1, units: { haubitze: 2, panzer: 3 }, at: [30, -50], order: 'angriff' },
      ] },
      { id: 'w5', when: { type: 'time', at: 460 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, spaeher: 4 }, at: [50, 0], order: 'angriff' },
        { type: 'spawn', side: 1, units: { spaeher: 4 }, at: [30, 50], order: 'angriff' },
      ] },
      { id: 'w6', when: { type: 'time', at: 535 }, actions: [
        { type: 'radio', speaker: 'brandt', text: 'Ein letzter Ansturm. Halte aus, die Ablösung ist in Sicht!' },
        { type: 'spawn', side: 1, units: { panzer: 4, haubitze: 1, spaeher: 4 }, at: [50, 0], order: 'angriff' },
      ] },
    ],
  },
  {
    id: 'glimmerwatt', title: 'Glimmerwatt', region: 'Glimmerwatt', mapPos: { x: 62, y: 42 },
    teaser: 'Untersuche drei alte Pegel und finde heraus, was das Wasser hebt.',
    briefing: [
      { speaker: 'veit', text: 'Weit draußen stehen drei Pegel aus der Zeit vor uns. Wenn jemand weiß, was mit der Flut los ist, dann die.' },
      { speaker: 'brandt', text: 'Das Watt dort leuchtet nachts. Niemand hat je gesagt, warum. Du gehst mit einem kleinen Trupp, leise und schnell.' },
      { speaker: 'grat', text: 'Ich gebe dir einen meiner Reiher mit. Bring ihn heil zurück. Den anderen Grund behalte ich für mich.' },
    ],
    tips: ['Bleibe am Pegel stehen, bis er ausgelesen ist.', 'Dein Flicker ist hier wichtiger als jede Kanone.'],
    debriefing: [
      { speaker: 'arn', text: 'Ihr nahmt das Salz. Das Salz war das Siegel. Nun steigt, was unten schlief.' },
      { speaker: 'brandt', text: 'Der Tiefenchor. Ich hielt ihn für ein Märchen, das man jungen Bojen erzählt.' },
      { speaker: 'grat', text: 'Märchen schießen nicht zurück. Ich glaube, wir stehen ab heute auf derselben Seite.' },
    ],
    par: 540, seed: 52, enemy: 'thalvor', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    tide: { seconds: { ebbe: 60, flut: 35 } },
    allowed: { buildings: [], units: [] },
    place: [
      { side: 0, kind: 'spaeher', at: [-60, 0], count: 4 },
      { side: 0, kind: 'panzer', at: [-62, 5], count: 4 },
      { side: 0, kind: 'haubitze', at: [-66, 0], count: 1, tag: 'leihgabe' },
      { side: 0, kind: 'pioniere', at: [-66, -5], count: 2 },
      { side: 1, kind: 'spaeher', at: [-14, 44], count: 2, order: 'posten' },
      { side: 1, kind: 'spaeher', at: [8, -48], count: 3, order: 'posten' },
      { side: 1, kind: 'panzer', at: [44, 0], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'pegel1', text: 'Lies den Westpegel aus', done: { type: 'hold', at: [-16, 40], r: 9, seconds: 12 }, marker: { at: [-16, 40], r: 9 } },
      { id: 'pegel2', text: 'Lies den Südpegel aus', done: { type: 'hold', at: [6, -44], r: 9, seconds: 12 }, marker: { at: [6, -44], r: 9 } },
      { id: 'pegel3', text: 'Lies den Ostpegel aus', done: { type: 'hold', at: [48, 0], r: 9, seconds: 15 }, marker: { at: [48, 0], r: 9 } },
      { id: 'heim', text: 'Kehre mit drei Maschinen zum Ausgangspunkt zurück', hidden: true, done: { type: 'inZone', at: [-64, 0], r: 13, count: 3 }, marker: { at: [-64, 0], r: 13 } },
      { id: 'leihgabe', text: 'Bring Grats Reiher heil zurück', optional: true, done: { type: 'all', of: [{ type: 'objective', id: 'heim', status: 'erfuellt' }] }, fail: { type: 'dead', tag: 'leihgabe' } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 3 }, actions: [{ type: 'radio', speaker: 'veit', text: 'Drei Pegel, drei Lichter. Die Reihenfolge überlasse ich dir.' }] },
      { id: 'p1', when: { type: 'objective', id: 'pegel1', status: 'erfuellt' }, actions: [
        { type: 'radio', speaker: 'veit', text: 'Der Pegel zählt nicht nur das Wasser. Er zählt auch Schritte. Unter uns.' },
        { type: 'spawn', side: 1, units: { spaeher: 3 }, at: [10, 60], order: 'angriff', to: [-16, 40] },
      ] },
      { id: 'p2', when: { type: 'objective', id: 'pegel2', status: 'erfuellt' }, actions: [
        { type: 'radio', speaker: 'arn', text: 'Wer liest, der weckt.' },
        { type: 'spawn', side: 1, units: { panzer: 2 }, at: [30, -50], order: 'angriff', to: [6, -44] },
      ] },
      { id: 'heimweg', when: { type: 'all', of: [{ type: 'objective', id: 'pegel1', status: 'erfuellt' }, { type: 'objective', id: 'pegel2', status: 'erfuellt' }, { type: 'objective', id: 'pegel3', status: 'erfuellt' }] }, actions: [
        { type: 'reveal', objective: 'heim' },
        { type: 'radio', speaker: 'brandt', text: 'Ich habe genug gehört. Komm sofort zurück, und zwar bevor die Flut da ist.' },
        { type: 'spawn', side: 1, units: { spaeher: 4, panzer: 2 }, at: [66, 0], order: 'angriff' },
        { type: 'spawn', side: 1, units: { spaeher: 2 }, at: [-30, 0], order: 'posten' },
      ] },
    ],
  },
];
