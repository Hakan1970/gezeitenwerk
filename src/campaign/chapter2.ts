import type { MissionDef } from './types';

export const CHAPTER2: MissionDef[] = [
  {
    id: 'pumpwerke', title: 'Zwei Feuer', region: 'Die Lange Rinne', mapPos: { x: 76, y: 66 },
    teaser: 'Zerstöre mit dem Rostbund die Pumpwerke des Tiefenchors.',
    briefing: [
      { speaker: 'grat', text: 'In der Langen Rinne stehen drei Pumpwerke. Solange sie laufen, drückt der Chor uns das Meer unter die Füße.' },
      { speaker: 'brandt', text: 'Grat stellt dir die Baupläne seines Kolosses zur Verfügung. Ich hätte nie gedacht, dass ich diesen Satz einmal sage.' },
      { speaker: 'veit', text: 'Der Chor ist im Wasser so schnell wie an Land. Bei Flut gehört das Watt ihm, bei Ebbe uns.' },
    ],
    tips: ['Greife bei Ebbe an und verteidige bei Flut.', 'Ein Koloss mit zwei Flickern hält sehr lange.'],
    debriefing: [
      { speaker: 'grat', text: 'Drei Pumpwerke weniger. Und trotzdem steht das Wasser höher als heute Morgen.' },
      { speaker: 'arn', text: 'Die Pumpen waren nur der Atem. Das Herz schlägt hinter der Schleuse.' },
    ],
    par: 1080, seed: 68, enemy: 'thalvor', start: { player: 'basis', enemy: 'basis' }, salt: 1800, ai: { on: true, level: { schwer: 'normal' } },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'fabrik', 'turm'], units: ['laster', 'spaeher', 'panzer', 'haubitze', 'pioniere', 'bastion'] },
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 1, kind: 'salzwerk', at: [6, 86], tag: 'pumpwerk' },
      { side: 1, kind: 'salzwerk', at: [6, -86], tag: 'pumpwerk' },
      { side: 1, kind: 'salzwerk', at: [54, 14], tag: 'pumpwerk' },
      { side: 1, kind: 'panzer', at: [0, 74], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [0, -74], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'pumpen', text: 'Zerstöre die drei Pumpwerke', done: { type: 'dead', tag: 'pumpwerk' } },
      { id: 'bastion', text: 'Baue einen Koloss', optional: true, done: { type: 'have', kind: 'bastion', count: 1 } },
      { id: 'grat', text: 'Befreie Grats Trupp aus der Mitte', optional: true, hidden: true, done: { type: 'dead', tag: 'belagerer' }, marker: { at: [0, 26], r: 12 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 4 }, actions: [
        { type: 'radio', speaker: 'veit', text: 'Zwei Pumpwerke stehen weit außen an den Flanken, eines direkt an ihrer Basis.' },
        { type: 'scout', at: [6, 86], r: 10 }, { type: 'scout', at: [6, -86], r: 10 },
      ] },
      { id: 'notruf', when: { type: 'time', at: 180 }, actions: [
        { type: 'spawn', side: 1, units: { spaeher: 3, panzer: 1 }, at: [0, 26], tag: 'belagerer', order: 'posten' },
        { type: 'reveal', objective: 'grat' }, { type: 'scout', at: [0, 26], r: 12 },
        { type: 'radio', speaker: 'grat', text: 'Mein Trupp sitzt in der Mitte fest. Hol ihn da raus, dann gehört er dir.' },
      ] },
      { id: 'befreit', when: { type: 'dead', tag: 'belagerer' }, actions: [
        { type: 'spawn', side: 0, units: { panzer: 2, haubitze: 1, pioniere: 1 }, at: [-6, 26] },
        { type: 'radio', speaker: 'grat', text: 'Gut gemacht. Die Leute hören jetzt auf dich. Verheiz sie nicht.' },
      ] },
      { id: 'erstes', when: { type: 'dead', tag: 'pumpwerk', count: 1 }, actions: [
        { type: 'radio', speaker: 'arn', text: 'Ein Atemzug weniger. Wir holen tiefer Luft.' },
        { type: 'spawn', side: 1, units: { spaeher: 4, panzer: 2 }, at: [40, 0], order: 'angriff' },
      ] },
    ],
  },
];
