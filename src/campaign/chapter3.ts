import type { MissionDef } from './types';

export const CHAPTER3: MissionDef[] = [
  {
    id: 'grosse-schleuse', title: 'Die Große Schleuse', region: 'Schleusengrund', mapPos: { x: 90, y: 30 },
    teaser: 'Lösche das Herz des Tiefenchors, bevor die letzte Flut kommt.',
    briefing: [
      { speaker: 'brandt', text: 'Hinter der Großen Schleuse steht das Herz des Chors. Von dort aus schickt er die Fluten.' },
      { speaker: 'grat', text: 'Jede wird höher als die vorige. In fünfundzwanzig Minuten steht hier kein Stein mehr trocken.' },
      { speaker: 'veit', text: 'Kein Druck also. Ich laufe vor, wie immer.' },
    ],
    tips: ['Das Wasser steigt mit jeder Flut. Warte nicht zu lange.', 'Reiher und Kolosse brechen die Verteidigung am Herz.'],
    debriefing: [
      { speaker: 'arn', text: 'Es wird still. Wir hatten vergessen, wie sich das anhört.' },
      { speaker: 'veit', text: 'Das Wasser fällt! Schau dir das an, es fällt wirklich!' },
      { speaker: 'grat', text: 'Dann teilen wir uns ab heute das Salz. Halbe-halbe. Aber ich wiege.' },
    ],
    par: 1200, seed: 85, enemy: 'thalvor', start: { player: 'basis', enemy: 'basis' }, salt: 2500, ai: { on: true },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'fabrik', 'turm'], units: ['laster', 'spaeher', 'panzer', 'haubitze', 'pioniere', 'bastion'] },
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 0, kind: 'panzer', at: [-44, 0], count: 2 },
      { side: 1, kind: 'turm', at: [46, 8] },
      { side: 1, kind: 'turm', at: [46, -8] },
      { side: 1, kind: 'kraftwerk', at: [78, -10] },
      { side: 1, kind: 'bastion', at: [56, 0], tag: 'waechter', order: 'posten' },
    ],
    objectives: [
      { id: 'herz', text: 'Zerstöre das Herz des Tiefenchors', done: { type: 'dead', tag: 'herz' }, fail: { type: 'time', at: 1500 }, clock: 1500, marker: { at: [69, 0], r: 10 } },
      { id: 'waechter', text: 'Besiege den Wächter', optional: true, done: { type: 'dead', tag: 'waechter' } },
      { id: 'kolosse', text: 'Führe zwei Kolosse zugleich ins Feld', optional: true, done: { type: 'have', kind: 'bastion', count: 2 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 4 }, actions: [{ type: 'radio', speaker: 'arn', text: 'Kommt nur. Die Tiefe hat Platz für alle.' }] },
      { id: 'grat', when: { type: 'time', at: 240 }, actions: [
        { type: 'spawn', side: 0, units: { bastion: 1, panzer: 2 }, at: [-66, 20] },
        { type: 'radio', speaker: 'grat', text: 'Mein bester Koloss ist gerade bei dir eingetroffen. Er hört auf den Namen Oma.' },
      ] },
      { id: 'f1', when: { type: 'tide', phase: 'faellt', nth: 1 }, actions: [{ type: 'tideHigh', level: 1.35 }, { type: 'radio', speaker: 'brandt', text: 'Die nächste Flut wird höher. Meide die Senken.' }] },
      { id: 'f3', when: { type: 'tide', phase: 'faellt', nth: 3 }, actions: [{ type: 'tideHigh', level: 1.55 }, { type: 'spawn', side: 1, units: { spaeher: 4, panzer: 2 }, at: [10, 70], order: 'angriff' }] },
      { id: 'f5', when: { type: 'tide', phase: 'faellt', nth: 5 }, actions: [{ type: 'tideHigh', level: 1.75 }, { type: 'radio', speaker: 'veit', text: 'Das Wasser leckt schon an unserem Plateau!' }] },
      { id: 'warnung', when: { type: 'time', at: 1200 }, actions: [{ type: 'radio', speaker: 'brandt', text: 'Noch fünf Minuten. Jetzt oder nie.' }] },
    ],
  },
];
