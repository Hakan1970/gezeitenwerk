import { falsch, funk } from './funk';
import type { MissionDef } from './types';

/** Iva Lindqvist, Thalvor: hört alles mit und findet einen Funkspruch, der noch gar nicht gesendet wurde */
export const LINDQVIST: MissionDef[] = [
  // Suchen nach Gehör: Der Störsender rauscht lauter, je näher man ihm kommt
  {
    id: 'grundrauschen', title: 'Grundrauschen', region: 'Hochmoor bei Sendlach', mapPos: { x: 64, y: 90 },
    teaser: 'Drei Störsender, keine Karte. Geh dorthin, wo es lauter rauscht.',
    erzaehler: 'Iva Lindqvist hört seit neunzehn Jahren fremden Leuten beim Reden zu. Am liebsten sind ihr die Pausen. In den Pausen, sagt sie, sagen die Leute am meisten.',
    briefing: [
      { speaker: 'lindqvist', text: 'Siebter Tag. Auf vier Frequenzen höre ich nichts mehr, nur Rauschen. Gleichmäßiges Rauschen. In der Natur gibt es das nicht.' },
      { speaker: 'arn', text: 'Störsender? Von Varnholt?' },
      { speaker: 'lindqvist', text: 'Varnholt bewacht sie. Ob sie wissen, was sie bewachen, ist eine andere Frage. Ich gehe hin. Mit Kopfhörern.' },
    ],
    tips: [
      'Das Rauschen wird lauter, je näher du einem Sender kommst. Die großen Kreise zeigen nur die Gegend.',
      'Spähdrohnen sehen weit und markieren Gegner, die dann mehr Schaden nehmen.',
      'Störmasten schwächen deine Truppe in ihrem Umkreis. Der Störwagen legt sie lahm.',
    ],
    debriefing: [
      { speaker: 'lindqvist', text: 'Drei Sender, alle abgebaut. Es ist wieder still. Und jetzt höre ich, was darunter lag.' },
      { speaker: 'arn', text: 'Was denn?' },
      { speaker: 'lindqvist', text: 'Sie, Frau Direktorin. Sie geben einen Befehl. Jemand hat Ihre Stimme geübt. Elfmal hintereinander, mit Räuspern.' },
    ],
    par: 260, seed: 15, player: 'thalvor', chef: 'lindqvist', enemy: 'varnholt', tageszeit: 'nacht', jahreszeit: 'herbst', wetter: 'nebel', start: { player: 'keine', enemy: 'keine' }, salt: 0, zuschlag: { schwer: 0.46 }, ai: { on: false },
    allowed: { buildings: [], units: [] },
    sender: 'sender', anfang: 'kopfhoerer', schluss: 'elfmal',
    szenen: [
      {
        id: 'kopfhoerer',
        bilder: [
          { dauer: 6.6, blick: { tag: 'ohr' }, dist: [26, 18], neigung: [20, 16], drehung: [-30, -5] },
          { dauer: 6.4, blick: [-40, 0], nach: [-6, 0], dist: [34, 50], neigung: [26, 30], drehung: [30, 50] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'lindqvist', text: 'Bitte nicht reden. Sie, der Große da hinten, bitte auch nicht atmen. Danke.' },
          { ab: 6.2, speaker: 'lindqvist', text: 'Drei Quellen. Eine im Norden, eine geradeaus, eine weit im Südosten. Die im Norden summt in h-Moll.' },
        ],
      },
      {
        id: 'elfmal',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [{ dauer: 9.6, blick: { tag: 'ohr' }, dist: [22, 14], neigung: [18, 14], drehung: [20, -10] }],
        zeilen: [
          { ab: 0.5, speaker: 'lindqvist', text: 'Still. Da übt jemand. Immer derselbe Satz, und jedes Mal klingt er ein bisschen mehr nach unserer Direktorin.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'stoerer', at: [-62, 0], count: 1, tag: 'ohr' },
      { side: 0, kind: 'drohne', at: [-60, 6], count: 2 },
      { side: 0, kind: 'geleit', at: [-56, 4], count: 3, tag: 'trupp' },
      { side: 0, kind: 'panzer', at: [-54, 0], count: 3, tag: 'trupp' },
      { side: 0, kind: 'raketen', at: [-58, -6], count: 2, tag: 'trupp' },
      { side: 0, kind: 'schuetzen', at: [-54, -4], count: 3, tag: 'trupp' },
      { side: 1, kind: 'mast', at: [-10, -48], tag: 's1' },
      { side: 1, kind: 'mast', at: [14, 6], tag: 's2' },
      { side: 1, kind: 'mast', at: [48, 34], tag: 's3' },
      { side: 1, kind: 'kraftwerk', at: [64, 6] },
      { side: 1, kind: 'kraftwerk', at: [66, -10] },
      { side: 1, kind: 'schuetzen', at: [-14, -44], count: 1, order: 'posten' },
      { side: 1, kind: 'panzer', at: [8, 2], count: 1, order: 'posten' },
      { side: 1, kind: 'sturm', at: [10, 10], count: 1, order: 'posten' },
      { side: 1, kind: 'panzer', at: [42, 32], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [46, 28], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'nord', text: 'Finde und zerstöre den Sender im Norden', done: { type: 'dead', tag: 's1' }, fail: { type: 'dead', tag: 'trupp' }, marker: { at: [-8, -44], r: 22 } },
      { id: 'mitte', text: 'Finde und zerstöre den Sender geradeaus', done: { type: 'dead', tag: 's2' }, fail: { type: 'dead', tag: 'trupp' }, marker: { at: [10, 0], r: 22 } },
      { id: 'sued', text: 'Finde und zerstöre den Sender im Südosten', done: { type: 'dead', tag: 's3' }, fail: { type: 'dead', tag: 'trupp' }, marker: { at: [44, 36], r: 22 } },
      { id: 'ohr', text: 'Der Störwagen übersteht den Einsatz', optional: true, done: { type: 'all', of: [{ type: 'objective', id: 'nord', status: 'erfuellt' }, { type: 'objective', id: 'mitte', status: 'erfuellt' }, { type: 'objective', id: 'sued', status: 'erfuellt' }] }, fail: { type: 'dead', tag: 'ohr' } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 1 }, actions: [
        funk('lindqvist', 'Drohnen voraus, Motoren leise. Wenn es in den Ohren weh tut, sind wir richtig.'),
      ] },
      { id: 'einer', when: { type: 'any', of: [{ type: 'objective', id: 'nord', status: 'erfuellt' }, { type: 'objective', id: 'mitte', status: 'erfuellt' }, { type: 'objective', id: 'sued', status: 'erfuellt' }] }, actions: [
        funk('lindqvist', 'Eine Stimme weniger im Chor. Ich höre jetzt etwas darunter. Eine kleine Glocke.'),
        { type: 'spawn', side: 1, units: { panzer: 1, schuetzen: 2 }, at: [40, -36], order: 'angriff' },
      ] },
      { id: 'zwei', when: { type: 'after', trigger: 'einer', seconds: 45 }, actions: [
        falsch('arn', 'Hier Arn. Lindqvist, schalten Sie Ihr Gerät ab. Sie hören Gespenster.'),
        funk('lindqvist', 'Die echte Direktorin holt vor „Lindqvist“ immer kurz Luft. Diese hier holt keine.'),
        { type: 'spawn', side: 1, units: { schuetzen: 1, moerser: 1 }, at: [36, 52], order: 'angriff' },
      ] },
    ],
  },
  // Verteidigung nach Funk: zweimal sagen zwei Stimmen Verschiedenes, und nur eine stimmt
  {
    id: 'stille-post', title: 'Stille Post', region: 'Funkzentrale Sendlach', mapPos: { x: 56, y: 92 },
    teaser: 'Halte die Funkzentrale. Wer dir hilft und wer lügt, musst du heraushören.',
    erzaehler: 'Bei der stillen Post kommt am Ende etwas anderes heraus, als am Anfang gesagt wurde. Kinder lachen darüber. In Sendlach lacht seit neunzehn Tagen niemand mehr.',
    briefing: [
      { speaker: 'lindqvist', text: 'Neunzehnter Tag. Halmark greift die Funkzentrale an. Vermutlich hat man ihnen mit meiner Stimme gesagt, dass sie leer ist.' },
      { speaker: 'kolb', text: 'Hier Kolb. Ich kann Ihnen melden, von wo sie kommen. Wenn Sie mir glauben.' },
      { speaker: 'lindqvist', text: 'Ich glaube niemandem, Herr Kolb. Ich höre nur zu. Meistens reicht das.' },
    ],
    tips: [
      'Lindqvists Fähigkeiten sind schneller bereit. Bau früh ein Lagezentrum und nutze sie oft.',
      'Störmasten schwächen jeden Angreifer in ihrem weiten Umkreis. Sie brauchen Strom.',
      'Achte bei jedem Funkspruch darauf, was im Hintergrund zu hören ist.',
    ],
    debriefing: [
      { speaker: 'lindqvist', text: 'Die Zentrale steht. Ich habe die ganze Nacht mitgeschnitten. Wagen 13 hat um drei Uhr gesendet, auf Kanal sechs.' },
      { speaker: 'kolb', text: 'Das wissen wir doch.' },
      { speaker: 'lindqvist', text: 'Um drei Uhr und eine Sekunde hat jemand geantwortet. Auf Kanal sieben. Mit einer Glocke, die tiefer klingt. Wagen 13 führt keine Selbstgespräche, Herr Kolb.' },
    ],
    par: 460, seed: 3, karte: 'hochgebirge', player: 'thalvor', chef: 'lindqvist', enemy: 'halmark', tageszeit: 'nacht', jahreszeit: 'herbst', start: { player: 'basis', enemy: 'keine' }, salt: 2800, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm', 'mast'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'soeldner', 'geleit', 'panzer', 'stoerer', 'drohne', 'flak', 'werkstatt'] },
    anfang: 'zentrale', schluss: 'antwort',
    szenen: [
      {
        id: 'zentrale',
        bilder: [
          { dauer: 6.4, blick: { tag: 'zentrale' }, dist: [32, 22], neigung: [22, 17], drehung: [-30, 0] },
          { dauer: 6.4, blick: [-30, 0], nach: [10, 0], dist: [40, 52], neigung: [28, 30], drehung: [20, 45] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'lindqvist', text: 'Achtzehn Empfänger, neun Tonbänder, eine Teekanne. Bitte nichts davon zerstören.' },
          { ab: 6.2, speaker: 'lindqvist', text: 'Sie kommen von zwei Seiten. Und zwei Leute werden uns sagen, von welcher zuerst.' },
        ],
      },
      {
        id: 'antwort',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [{ dauer: 9.6, blick: { tag: 'zentrale' }, dist: [24, 48], neigung: [17, 30], drehung: [-10, 20] }],
        zeilen: [
          { ab: 0.5, speaker: 'lindqvist', text: 'Band zurückspulen. Da. Nein, noch einmal. Hören Sie es auch? Es sind zwei. Es waren immer zwei.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'lage', at: [-42, 0], tag: 'zentrale' },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 0, kind: 'geleit', at: [-40, 6], count: 2 },
      { side: 0, kind: 'panzer', at: [-38, -4], count: 2 },
      { side: 0, kind: 'raketen', at: [-38, 2], count: 1 },
    ],
    objectives: [
      { id: 'masten', text: 'Baue zwei Störmasten', done: { type: 'have', kind: 'mast', count: 2 } },
      { id: 'halten', text: 'Halte die Funkzentrale bis zum Morgen', done: { type: 'time', at: 450 }, fail: { type: 'dead', tag: 'zentrale' }, clock: 450, marker: { at: [-42, 0], r: 9 } },
      { id: 'drohnen', text: 'Halte drei Spähdrohnen in der Luft', optional: true, done: { type: 'have', kind: 'drohne', count: 3 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        funk('lindqvist', 'Zwei Masten links und rechts der Zentrale. Und Strom, bitte. Ein Mast ohne Strom ist nur ein sehr hoher Stock.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 80 }, actions: [
        { type: 'spawn', side: 1, units: { spaeher: 2, schuetzen: 2 }, at: [40, 0], order: 'angriff', to: [-42, 0] },
      ] },
      { id: 'ruf1', when: { type: 'time', at: 140 }, actions: [
        falsch('kolb', 'Hier Kolb. Sie kommen von Norden, alle! Schicken Sie alles nach Norden.'),
        funk('kolb', 'Hier Kolb. Bei mir im Süden fahren sechs Panzer vorbei. Der im Norden bin ich nicht.'),
        { type: 'frage', id: 'erste', text: 'Zweimal Kolb, zweimal etwas anderes. Hinter einem läutet es. Wohin schickst du die Verstärkung?', optionen: ['Nach Norden', 'Nach Süden'], zeit: 20, sonst: 0 },
      ] },
      { id: 'falsch1', when: { type: 'wahl', frage: 'erste', wahl: 0 }, actions: [
        { type: 'spawn', side: 0, units: { geleit: 1 }, at: [-36, -34] },
        funk('lindqvist', 'Im Norden ist niemand. Das war die Glocke, ich hätte es hören müssen.'),
      ] },
      { id: 'richtig1', when: { type: 'wahl', frage: 'erste', wahl: 1 }, actions: [
        { type: 'spawn', side: 0, units: { panzer: 1, raketen: 1 }, at: [-36, 20] },
        funk('lindqvist', 'Süden. Der echte Kolb klingt immer, als hätte er gerade gegessen.'),
      ] },
      { id: 'w2', when: { type: 'time', at: 175 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, raketen: 2 }, at: [36, 36], order: 'angriff', to: [-42, 0] },
      ] },
      { id: 'w3', when: { type: 'time', at: 255 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 3 }, at: [38, -34], order: 'angriff', to: [-42, 0] },
      ] },
      { id: 'ruf2', when: { type: 'time', at: 300 }, actions: [
        funk('veit', 'Hier Leutnant Veit, Halmark. Ich dürfte Ihnen das nicht sagen. Der nächste Angriff kommt von Norden. Unser Befehl dazu hat geläutet.'),
        { type: 'frage', id: 'zweite', text: 'Ein Leutnant des Gegners warnt dich, ganz ohne Glocke. Glaubst du ihm?', optionen: ['Nein, das ist eine Falle', 'Ja, es ist nichts zu hören'], zeit: 20, sonst: 0 },
      ] },
      { id: 'falsch2', when: { type: 'wahl', frage: 'zweite', wahl: 0 }, actions: [
        funk('lindqvist', 'Schade. Ich glaube, er hat es ehrlich gemeint. Dann eben so.'),
      ] },
      { id: 'richtig2', when: { type: 'wahl', frage: 'zweite', wahl: 1 }, actions: [
        { type: 'spawn', side: 0, units: { panzer: 2, raketen: 1 }, at: [-36, -20] },
        funk('lindqvist', 'Danke, Leutnant. Das Band mit Ihrer Stimme geht heute Nacht verloren. Alles nach Norden.'),
      ] },
      { id: 'w4', when: { type: 'time', at: 335 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 4, jaeger: 2, raketen: 2 }, at: [36, -38], order: 'angriff', to: [-42, 0] },
      ] },
      { id: 'w5', when: { type: 'time', at: 395 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 4, schuetzen: 2 }, at: [38, 34], order: 'angriff', to: [-42, 0] },
      ] },
    ],
  },
  // Anpeilen: zwei eigene Masten im Gelände, dann das Tonlager stürmen
  {
    id: 'sendeschluss', title: 'Sendeschluss', region: 'Tonlager der Revision', mapPos: { x: 72, y: 82 },
    teaser: 'Peil den zweiten Sender an und hol das Band, das morgen gesendet werden soll.',
    erzaehler: 'Der Krieg ist vorbei, die Sender schweigen. Nur auf Kanal sieben ist jede Nacht um drei Uhr ein leises Klicken zu hören. Jemand prüft, ob das Mikrofon noch geht.',
    briefing: [
      { speaker: 'lindqvist', text: 'Vierzigster Tag. Losch schweigt, Wagen 13 ist beschlagnahmt, und Kanal sieben klickt. Jede Nacht um drei.' },
      { speaker: 'arn', text: 'Übermorgen wird am Haltepunkt 47 der Friede unterschrieben. Ich brauche keine Gespenster mehr, Lindqvist.' },
      { speaker: 'lindqvist', text: 'Ich auch nicht. Deshalb baue ich zwei Peilmasten auf und sehe nach, wo es wohnt.' },
    ],
    tips: [
      'Die zwei Masten müssen in den markierten Kreisen stehen. Räum zuerst den Bauplatz frei.',
      'Die Funkstörung legt Türme fünfzehn Sekunden lang lahm. Setz sie kurz vor dem Angriff ein.',
      'Spähdrohnen markieren Gegner. Lass immer eine über deiner Truppe kreisen.',
    ],
    debriefing: [
      { speaker: 'lindqvist', text: 'Ein Band. Beschriftet mit dem Datum von übermorgen. Oberst Brandts Stimme: „Der Vertrag ist ein Betrug. Alle Geschütze auf den Haltepunkt. Feuer.“' },
      { speaker: 'arn', text: 'Übermorgen stehen dort drei Regierungen.' },
      { speaker: 'lindqvist', text: 'Und unter ihnen, wenn ich richtig höre, ein Eisenbahnwagen.' },
    ],
    par: 780, seed: 8, karte: 'stadt', player: 'thalvor', chef: 'lindqvist', enemy: 'thalvor', tageszeit: 'nacht', jahreszeit: 'winter', start: { player: 'basis', enemy: 'keine' }, salt: 3600, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'flugplatz', 'turm', 'mast'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'saboteure', 'soeldner', 'geleit', 'panzer', 'stoerer', 'drohne', 'flak', 'werkstatt', 'heli', 'jet', 'lkw'] },
    anfang: 'klicken', schluss: 'band',
    szenen: [
      {
        id: 'klicken',
        bilder: [
          { dauer: 6.4, blick: [-66, 0], nach: [-54, 0], dist: [48, 36], neigung: [30, 24], drehung: [-15, 10] },
          { dauer: 6.6, blick: [0, 0], nach: [50, 0], dist: [50, 56], neigung: [30, 28], drehung: [25, 45] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'lindqvist', text: 'Drei Uhr. Klick. Haben Sie es gehört? Nein, natürlich nicht. Niemand hört es.' },
          { ab: 6.2, speaker: 'lindqvist', text: 'Ein Mast im Norden, einer im Süden. Wo sich die Linien kreuzen, sitzt jemand und wartet auf übermorgen.' },
        ],
      },
      {
        id: 'band',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { pioniere: 1 }, at: [50, 8], tag: 'ohr' }],
        bilder: [
          { dauer: 6.8, blick: { tag: 'ohr' }, dist: [28, 18], neigung: [22, 16], drehung: [25, 5] },
          { dauer: 9.6, blick: { tag: 'ohr' }, dist: [14, 12], neigung: [15, 13], drehung: [5, -15] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'lindqvist', text: 'Bänder, bis unter die Decke. Und auf dem Tisch liegt eines ganz allein. Einlegen.' },
          { ab: 6.6, speaker: 'brandt', text: 'Hier Brandt. Der Vertrag ist ein Betrug. Alle Geschütze auf den Haltepunkt. Feuer.', falsch: true },
          { ab: 13, speaker: 'lindqvist', text: 'Das ist erst übermorgen datiert.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'pioniere', at: [-56, 6], count: 1 },
      { side: 0, kind: 'drohne', at: [-54, -4], count: 1 },
      { side: 1, kind: 'lage', at: [56, 2], tag: 'lager', schutz: true },
      { side: 1, kind: 'kraftwerk', at: [66, 18] },
      { side: 1, kind: 'kraftwerk', at: [66, -16] },
      { side: 1, kind: 'turm', at: [44, 10] },
      { side: 1, kind: 'turm', at: [44, -10] },
      { side: 1, kind: 'mast', at: [48, 0] },
      { side: 1, kind: 'schuetzen', at: [-4, -40], count: 2, order: 'posten' },
      { side: 1, kind: 'geleit', at: [2, -44], count: 1, order: 'posten' },
      { side: 1, kind: 'soeldner', at: [-4, 42], count: 1, order: 'posten' },
      { side: 1, kind: 'panzer', at: [0, 40], count: 1, order: 'posten' },
      { side: 1, kind: 'panzer', at: [46, 4], count: 2, order: 'posten' },
      { side: 1, kind: 'soeldner', at: [50, -4], count: 1, order: 'posten' },
      { side: 1, kind: 'raketen', at: [50, 8], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'nord', text: 'Baue einen Störmast im Norden', done: { type: 'have', kind: 'mast', count: 1, at: [-4, -42], r: 14 }, marker: { at: [-4, -42], r: 14 } },
      { id: 'sued', text: 'Baue einen Störmast im Süden', done: { type: 'have', kind: 'mast', count: 1, at: [-4, 42], r: 14 }, marker: { at: [-4, 42], r: 14 } },
      { id: 'lager', text: 'Nimm das Tonlager mit Pionieren ein', hidden: true, done: { type: 'erobert', tag: 'lager' }, marker: { at: [56, 2], r: 10 } },
      { id: 'funk', text: 'Halte drei Spähdrohnen in der Luft', optional: true, done: { type: 'have', kind: 'drohne', count: 3 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        { type: 'scout', at: [-4, -42], r: 12 }, { type: 'scout', at: [-4, 42], r: 12 },
        funk('lindqvist', 'Kaserne, Fahrzeugwerk, Lagezentrum, dann die Masten. Leise ist es hier ohnehin nicht mehr.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 160 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2, schuetzen: 2 }, at: [38, -36], order: 'angriff' },
      ] },
      { id: 'w2', when: { type: 'time', at: 330 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, soeldner: 1 }, at: [40, 36], order: 'angriff' },
        falsch('lindqvist', 'Hier Lindqvist. Alles abbrechen. Ich habe mich verhört.'),
        funk('lindqvist', 'Ich verhöre mich nie. Aber die Aufnahme ist gut. Ich klinge ausgeschlafen.'),
      ] },
      { id: 'w3', when: { type: 'time', at: 520 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, heli: 1, geleit: 1 }, at: [40, -34], order: 'angriff' },
      ] },
      { id: 'kreuz', when: { type: 'all', of: [{ type: 'objective', id: 'nord', status: 'erfuellt' }, { type: 'objective', id: 'sued', status: 'erfuellt' }] }, actions: [
        { type: 'reveal', objective: 'lager' }, { type: 'scout', at: [54, 2], r: 12 },
        funk('lindqvist', 'Beide Linien kreuzen sich im Osten. Ein Tonlager. Zwei Türme, ein Mast, und jemand hustet.'),
      ] },
    ],
  },
];
