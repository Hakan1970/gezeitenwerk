import { falsch, funk } from './funk';
import type { MissionDef } from './types';

/** Geheime letzte Mission: Alle neun Kommandanten zusammen gegen Wagen 14, in der Nacht vor dem Frieden */
export const FINALE_MISSION: MissionDef = {
  id: 'wagen-vierzehn', title: 'Wagen 14', region: 'Haltepunkt 47, vor Sonnenaufgang', mapPos: { x: 44, y: 68 },
  teaser: 'Neun Kommandanten, eine Nacht. Fang den zweiten Wagen, bevor er den Krieg neu beginnt.',
  erzaehler: 'Oben auf der Weißen Pfanne stehen ein Tisch, drei Stühle und drei Fahnen. Der Friede ist für elf Uhr bestellt. Sechzig Meter darunter macht jemand Licht in einem Eisenbahnwagen und stellt ein Mikrofon auf.',
  briefing: [
    { speaker: 'lindqvist', text: 'Zweiundvierzigster Tag, vier Uhr früh. Um sechs soll Oberst Brandts Stimme den Beschuss befehlen. Der Wagen steht unter uns und heizt an.' },
    { speaker: 'flinz', text: 'Der Tunnel hat ein Tor, gleich neben dem nördlichen Gleis. Ich habe es eingezeichnet. Drei Trupps mit Hebeln, dann ist es offen.' },
    { speaker: 'thoma', text: 'Und wenn er herauskommt, muss er über eine von zwei Weichen. An beiden stelle ich mich hin.' },
    { speaker: 'brandt', text: 'Ich möchte nur einmal an einem Morgen aufwachen, ohne dass ich etwas befohlen habe.' },
  ],
  tips: [
    'Halte die Weiche, zu der der Wagen fährt, frei von Gegnern. Dann biegt er auf das tote Gleis ab.',
    'Hinter jeder Hilfe steckt ein anderer Kommandant. Lass die Geschütze hinten und die Bastion vorn.',
    'Kommt der Wagen durch, dreht er um und fährt zur anderen Weiche. Nach dem fünften Mal ist er fort.',
  ],
  debriefing: [
    { speaker: 'aydar', text: 'Kommissar Weller ist festgenommen. Er hat sich bedankt und gefragt, ob es Frühstück gibt.' },
    { speaker: 'krahl', text: 'Zwei Wagen, zwei Glocken, und keiner fährt mehr. Darf ich die Achsen haben?' },
    { speaker: 'vessin', text: 'Alle Geschütze zeigen nach Süden, auf eine leere Wiese. Ich habe es dreimal nachgerechnet.' },
    { speaker: 'serrano', text: 'Lieferung vollständig. Zweimal bestellt, zweimal zugestellt.' },
    { speaker: 'thoma', text: 'Eintrag, zweiundvierzigster Tag: Alles ruhig. Diesmal stimmt es.' },
  ],
  par: 400, seed: 5, player: 'halmark', enemy: 'thalvor', tageszeit: 'nacht', jahreszeit: 'winter', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
  allowed: { buildings: [], units: [] },
  gleise: [{ id: 'nord', ab: 0.36, seite: 1, laenge: 36 }, { id: 'sued', ab: 0.36, richtung: -1, seite: 1, laenge: 36 }],
  weichen: [{ gleis: 'nord', at: [2, -30], r: 9 }, { gleis: 'sued', at: [-1, 30], r: 9 }],
  anfang: 'neun', schluss: 'stille',
  szenen: [
    {
      id: 'neun',
      bilder: [
        { dauer: 6.6, blick: { tag: 'amboss' }, dist: [30, 22], neigung: [18, 15], drehung: [-40, -10] },
        { dauer: 6.6, blick: [-50, -6], nach: [-50, 10], dist: [26, 34], neigung: [20, 24], drehung: [10, 35] },
        { dauer: 6.6, blick: [-30, -20], nach: [0, -30], dist: [38, 30], neigung: [28, 22], drehung: [30, 50] },
      ],
      zeilen: [
        { ab: 0.5, speaker: 'stahr', text: 'Neun Kommandanten, ein Feldtelefon und eine Kanne Kaffee. So hätte man anfangen sollen.' },
        { ab: 6.6, speaker: 'rabenau', text: 'Spuren überall, und alle führen nach unten. Er hat hundert Mann oben gelassen.' },
        { ab: 12.6, speaker: 'flinz', text: 'Das Tor ist im Norden. Leise hin, laut auf.' },
      ],
    },
    {
      id: 'stille',
      aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { schuetzen: 1 }, at: [0, 2], tag: 'finder' }],
      bilder: [
        { dauer: 7, blick: { tag: 'finder' }, dist: [26, 18], neigung: [20, 16], drehung: [-30, -10] },
        { dauer: 7.4, blick: { tag: 'finder' }, dist: [15, 12], neigung: [16, 14], drehung: [-10, 15] },
        { dauer: 9.6, blick: { tag: 'finder' }, dist: [13, 60], neigung: [15, 34], drehung: [15, 45] },
      ],
      zeilen: [
        { ab: 0.5, speaker: 'weller', text: 'Guten Morgen, die Herrschaften. Ich nehme an, die Sendung entfällt?' },
        { ab: 5.8, speaker: 'aydar', text: 'Sie auch, Herr Kommissar. Fristlos.' },
        { ab: 9.6, speaker: 'lindqvist', text: 'Sechs Uhr. Kanal sieben. Kein Klicken.' },
        { ab: 14.6, speaker: 'lindqvist', text: 'Hören Sie das? Nein? Genau so klingt es, wenn niemand lügt.' },
      ],
    },
  ],
  place: [
    { side: 0, kind: 'bastion', at: [-50, 0], count: 1, tag: 'amboss', tracht: 'varnholt' },
    { side: 0, kind: 'haubitze', at: [-62, -4], count: 2, tag: 'trupp' },
    { side: 0, kind: 'panzer', at: [-52, -8], count: 3, tag: 'trupp' },
    { side: 0, kind: 'schuetzen', at: [-52, 8], count: 3, tag: 'trupp' },
    { side: 0, kind: 'soeldner', at: [-54, 14], count: 2, tag: 'trupp', tracht: 'thalvor' },
    { side: 0, kind: 'raketen', at: [-56, -12], count: 2, tag: 'trupp', tracht: 'varnholt' },
    { side: 0, kind: 'pioniere', at: [-60, 6], count: 3, tag: 'hebel', tracht: 'varnholt' },
    { side: 0, kind: 'werkstatt', at: [-64, 2], count: 1 },
    { side: 0, kind: 'kaserne', at: [-14, 0], tag: 'haus', schutz: true },
    { side: 1, kind: 'schuetzen', at: [-4, -34], count: 3, order: 'posten' },
    { side: 1, kind: 'soeldner', at: [6, -28], count: 2, order: 'posten' },
    { side: 1, kind: 'geleit', at: [-24, 36], count: 2, order: 'posten' },
    { side: 1, kind: 'schuetzen', at: [-4, 32], count: 2, order: 'posten' },
    { side: 1, kind: 'panzer', at: [4, 34], count: 2, order: 'posten' },
    { side: 1, kind: 'turm', at: [8, 32] },
    { side: 1, kind: 'kraftwerk', at: [16, 38] },
  ],
  objectives: [
    { id: 'tor', text: 'Öffnet mit Pionieren das verborgene Tunneltor', done: { type: 'arbeit', kind: 'pioniere', at: [-2, -36], r: 9, seconds: 60 }, fail: { type: 'dead', tag: 'ersatz' }, marker: { at: [-2, -36], r: 9 }, eingang: { dx: -4, dz: -3, grad: 20 } },
    { id: 'sued', text: 'Räume die südliche Weiche', done: { type: 'hold', at: [-1, 30], r: 9, seconds: 6 }, fail: { type: 'all', of: [{ type: 'dead', tag: 'trupp' }, { type: 'dead', tag: 'amboss' }] }, marker: { at: [-1, 30], r: 9 } },
    { id: 'fang', text: 'Halte die richtige Weiche, wenn Wagen 14 kommt', hidden: true, done: { type: 'zug', id: '14', ist: 'neben' }, fail: { type: 'runden', id: '14', count: 5 } },
    { id: 'kessel', text: 'Umstelle den Wagen, bevor er senden kann', hidden: true, done: { type: 'hold', at: [0, 0], r: 15, seconds: 25 }, frist: 240, marker: { at: [0, 0], r: 15 } },
    { id: 'sechs', text: 'Halte das Bahnhofshaus, bis die Delegationen da sind', hidden: true, done: { type: 'after', trigger: 'stumm', seconds: 120 }, fail: { type: 'dead', tag: 'haus' }, marker: { at: [-14, 0], r: 10 } },
    { id: 'sofort', text: 'Fang Wagen 14 beim ersten Versuch', optional: true, done: { type: 'zug', id: '14', ist: 'neben' }, fail: { type: 'runden', id: '14', count: 1 } },
  ],
  triggers: [
    { id: 'los', when: { type: 'time', at: 1 }, actions: [
      { type: 'scout', at: [-2, -34], r: 10 }, { type: 'scout', at: [-1, 30], r: 9 },
      funk('vessin', 'Hier Vessin. Meine Haubitzen stehen. Sagen Sie mir, wohin, und sagen Sie es mir persönlich. Über Funk glaube ich nichts mehr.'),
    ] },
    { id: 'jaeger', when: { type: 'time', at: 40 }, actions: [
      { type: 'spawn', side: 0, units: { heli: 2 }, at: [-60, -16], tracht: 'halmark' },
      funk('rabenau', 'Rabenau, von links. Zwei Hubschrauber, einer davon geflickt. Danke, Krahl.'),
      { type: 'spawn', side: 1, units: { geleit: 2, schuetzen: 2 }, at: [44, -40], order: 'angriff', to: [-2, -34] },
    ] },
    { id: 'ersatz', when: { type: 'all', of: [{ type: 'dead', tag: 'hebel' }, { type: 'not', of: { type: 'objective', id: 'tor', status: 'erfuellt' } }] }, actions: [
      { type: 'spawn', side: 0, units: { pioniere: 2 }, at: [-58, 0], tag: 'ersatz', tracht: 'varnholt' },
      funk('flinz', 'Meine Leute sind raus. Ich komme selbst, mit dem letzten Trupp. Passt bitte auf uns auf.'),
    ] },
    { id: 'offen', when: { type: 'objective', id: 'tor', status: 'erfuellt' }, actions: [
      { type: 'beschuss', at: [-2, -36], r: 4, n: 5, sekunden: 1.5 },
      funk('weller', 'Hier Weller. Guten Morgen! So viele Gäste. Ich mache Ihnen ein Angebot: Sie lassen mich fahren, und ich nenne Ihnen alle, die an diesem Krieg verdient haben.'),
      { type: 'frage', id: 'angebot', text: 'Weller bietet dir Namen an, wenn du die Söldner an der Strecke abziehen lässt. Nimmst du das Angebot an?', optionen: ['Annehmen', 'Ablehnen'], zeit: 24, sonst: 1 },
    ] },
    { id: 'ja', when: { type: 'wahl', frage: 'angebot', wahl: 0 }, actions: [
      funk('weller', 'Sehr vernünftig. Hier sind die Namen: Losch. Und jetzt entschuldigen Sie mich.'),
      funk('aydar', 'Ein Name, und den hatten wir schon. Seine Söldner ziehen übrigens nicht ab. Sie ziehen auf.'),
      { type: 'spawn', side: 1, units: { soeldner: 2, geleit: 2 }, at: [40, 40], order: 'angriff', to: [0, 28] },
    ] },
    { id: 'nein', when: { type: 'wahl', frage: 'angebot', wahl: 1 }, actions: [
      funk('aydar', 'Die Namen stehen auf meiner Lohnliste, Herr Kommissar. Ihrer steht ganz unten.'),
      { type: 'spawn', side: 0, units: { soeldner: 1, geleit: 2 }, at: [-40, 30], tracht: 'thalvor' },
    ] },
    { id: 'bereit', when: { type: 'all', of: [{ type: 'objective', id: 'tor', status: 'erfuellt' }, { type: 'objective', id: 'sued', status: 'erfuellt' }, { type: 'any', of: [{ type: 'after', trigger: 'ja', seconds: 10 }, { type: 'after', trigger: 'nein', seconds: 10 }] }] }, actions: [
      { type: 'reveal', objective: 'fang' },
      falsch('lindqvist', 'Hier Lindqvist. Der Wagen kommt von Norden. Alle zur nördlichen Weiche.'),
      funk('stahr', 'Hört ihr das Läuten? Einen halben Ton tiefer. Das ist sie, das ist die dunkle!'),
      funk('lindqvist', 'Und ich habe nichts gesagt. Also Süden. Er kommt von Süden!'),
      { type: 'spawn', side: 0, units: { jaeger: 1, panzer: 1 }, at: [-34, 34] },
    ] },
    { id: 'kommt', when: { type: 'after', trigger: 'bereit', seconds: 18 }, actions: [
      { type: 'zug', id: '14', wagen: ['lok', 'person', 'panzer'], ab: 0, richtung: -1, tempo: 9, runde: 24 },
      { type: 'spawn', side: 1, units: { geleit: 2, panzer: 1 }, at: [36, 46], order: 'angriff', to: [0, 32] },
      funk('thoma', 'Lichter im Süden. Die Weiche bleibt unser, und wenn ich mich selbst darauf stelle.'),
    ] },
    { id: 'verpasst', when: { type: 'runden', id: '14', count: 1 }, actions: [
      { type: 'spawn', side: 0, units: { geleit: 2, panzer: 2 }, at: [-46, -30], tracht: 'thalvor' },
      funk('serrano', 'Hier Serrano. Er dreht um und kommt von der anderen Seite. Ich setze euch vier Wagen ab, Eilzustellung.'),
    ] },
    { id: 'verpasst2', when: { type: 'runden', id: '14', count: 3 }, actions: [
      funk('rabenau', 'Er fährt hin und her wie ein Fuchs im Zwinger. Lange bleibt er nicht mehr oben.'),
    ] },
    { id: 'sitzt', when: { type: 'objective', id: 'fang', status: 'erfuellt' }, actions: [
      { type: 'reveal', objective: 'kessel' }, { type: 'scout', at: [0, 0], r: 16 },
      { type: 'spawn', side: 1, units: { soeldner: 2, schuetzen: 1 }, at: [4, 2], order: 'posten' },
      { type: 'spawn', side: 1, units: { panzer: 2, geleit: 2 }, at: [42, -36], order: 'angriff', to: [2, -2] },
      funk('krahl', 'Er steht! Mein Prellbock, aus drei alten Bastionen. Den schiebt keiner mehr weg.'),
      funk('lindqvist', 'Er schaltet das Mikrofon ein. Vier Minuten, dann ist er auf Sendung. Umstellen, sofort!'),
    ] },
    { id: 'letzte', when: { type: 'after', trigger: 'sitzt', seconds: 20 }, actions: [
      falsch('brandt', 'Hier Brandt. Alle Geschütze auf den Haltepunkt. Fünf, vier'),
      funk('brandt', 'Hier Brandt. Der echte. An alle Geschütze aller Seiten: Hört nicht auf mich. Nie wieder ohne Nachfrage.'),
      funk('vessin', 'Verstanden, Herr Oberst. Ich frage nach: Feuer?'),
      funk('brandt', 'Nein, Frau Vessin. Kein Feuer.'),
      { type: 'spawn', side: 1, units: { panzer: 2, soeldner: 1 }, at: [42, 42], order: 'angriff', to: [2, 2] },
    ] },
    { id: 'stumm', when: { type: 'objective', id: 'kessel', status: 'erfuellt' }, actions: [
      { type: 'reveal', objective: 'sechs' }, { type: 'schutz', tag: 'haus', an: false },
      funk('lindqvist', 'Mikrofon ist aus. Aber oben am Hang starten hundert Motoren. Er hat sie bis Monatsende bezahlt.'),
      funk('thoma', 'Dann eben noch eine Mauer. Alle vor das Bahnhofshaus. In zwei Minuten sind die Delegationen da, und bis dahin ist hier aufgeräumt.'),
      { type: 'spawn', side: 0, units: { panzer: 2, flak: 1, raketen: 2 }, at: [-40, 0] },
      { type: 'spawn', side: 1, units: { panzer: 3, geleit: 2 }, at: [46, -34], order: 'angriff', to: [-14, 0] },
    ] },
    { id: 's2', when: { type: 'after', trigger: 'stumm', seconds: 35 }, actions: [
      { type: 'spawn', side: 1, units: { panzer: 3, soeldner: 2, raketen: 2 }, at: [46, 34], order: 'angriff', to: [-14, 0] },
      funk('stahr', 'Der Amboss steht vor der Tür. Wer hinein will, muss klopfen.'),
    ] },
    { id: 's3', when: { type: 'after', trigger: 'stumm', seconds: 70 }, actions: [
      { type: 'spawn', side: 1, units: { panzer: 4, heli: 2, geleit: 2 }, at: [46, -30], order: 'angriff', to: [-14, 0] },
      funk('serrano', 'Letzte Welle, der Rest hat gerade gekündigt. Per Funk, einzeln, bei Aydar.'),
    ] },
  ],
};
