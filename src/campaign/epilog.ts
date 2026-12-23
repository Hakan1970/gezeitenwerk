import type { MissionDef } from './types';

/** Gemeinsame Schlussszene, sobald alle zwölf Missionen geschafft sind. Sie gehört zu keiner Kampagne, und es gibt nichts zu gewinnen. */
export const EPILOG: MissionDef = {
  id: 'haltepunkt-47', title: 'Haltepunkt 47', region: 'Weiße Pfanne', mapPos: { x: 41, y: 70 },
  teaser: 'Einige Wochen später, auf der Weißen Pfanne.',
  briefing: [], tips: [],
  debriefing: [],
  par: 60, seed: 3, player: 'halmark', enemy: 'varnholt', tageszeit: 'morgen', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
  allowed: { buildings: [], units: [] },
  schluss: 'morgen',
  szenen: [{
    id: 'morgen',
    aktionen: [{ type: 'ruhe', an: true }, { type: 'zug', id: '904', wagen: ['lok', 'person', 'person', 'person', 'fracht', 'luefter', 'luefter'], ab: 0.08, tempo: 4.6 }],
    bilder: [
      { dauer: 6.5, blick: [-9, 0], dist: [62, 40], neigung: [30, 20], drehung: [-60, -35] },
      { dauer: 9.5, blick: { tag: 'zwei' }, dist: [16, 12], neigung: [15, 12], drehung: [-35, -10] },
      { dauer: 8, blick: { tag: 'zwei' }, nach: [-4, 0], dist: [14, 40], neigung: [13, 22], drehung: [-10, 25] },
    ],
    zeilen: [
      { ab: 0.8, speaker: 'grat', text: 'Zwei Jahre im selben Zelt, Brandt. Meine Stimme hättest du kennen müssen.' },
      { ab: 5.4, speaker: 'brandt', text: 'Ich habe sie gekannt. Ich habe sie nur nie gehört. Was macht der Arm?' },
      { ab: 10, speaker: 'grat', text: 'Er hängt in einer Schlinge und beschwert sich nicht. Still jetzt. Hörst du das?' },
      { ab: 14.6, speaker: 'jaro', text: 'Hier Zug 904. Haltepunkt 47, planmäßig.', falsch: true },
      { ab: 18.4, speaker: 'brandt', text: 'Steck das Funkgerät weg, Grat. Es ist nur ein Zug.' },
    ],
  }],
  place: [
    { side: 0, kind: 'schuetzen', at: [-11, 0], tag: 'zwei' },
    { side: 0, kind: 'sanitaeter', at: [-10, 3], tag: 'zwei', tracht: 'varnholt' },
  ],
  objectives: [{ id: 'ende', text: 'Zuhören', done: { type: 'time', at: 0 } }],
  triggers: [],
};
