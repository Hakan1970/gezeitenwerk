import { falsch, funk } from './funk';
import type { MissionDef } from './types';

/** Cem Aydar, Thalvor: zahlt seine Leute pünktlich und merkt, dass jemand anderes es auch tut */
export const AYDAR: MissionDef[] = [
  // Der Geldtransporter fährt von Posten zu Posten, jeder bezahlte Posten schließt sich an
  {
    id: 'zahltag', title: 'Zahltag', region: 'Postenkette Lohe', mapPos: { x: 46, y: 84 },
    teaser: 'Bring den Lohn zu drei Posten. Wer bezahlt ist, kommt mit.',
    erzaehler: 'Cem Aydar hat in zwölf Jahren keinen Zahltag verpasst. Er sagt, das sei keine Tugend, das sei Rechnen. Wer pünktlich bezahlt, wird seltener von hinten erschossen.',
    briefing: [
      { speaker: 'aydar', text: 'Fünfter Tag. Drei Posten an der Strecke haben seit Kriegsbeginn kein Geld gesehen. Sie stehen noch dort. Das ist anständig von ihnen.' },
      { speaker: 'arn', text: 'Die Straße ist unsicher, Hauptmann. Halmark fängt dort alles ab, was Räder hat.' },
      { speaker: 'aydar', text: 'Dann fahre ich selbst. Bei Löhnen verlasse ich mich nur auf Leute, die auch einen bekommen.' },
    ],
    tips: [
      'Lass die zwei Geldwagen in der Mitte fahren und räum die Straße vorher frei.',
      'Jeder bezahlte Posten schließt sich dir an. Der dritte ist ohne die ersten zwei kaum zu erreichen.',
      'Verlierst du beide Geldwagen, ist die Mission vorbei.',
    ],
    debriefing: [
      { speaker: 'aydar', text: 'Achtundfünfzig Löhne ausgezahlt, achtundfünfzig Unterschriften. Vier Mann wollten nichts.' },
      { speaker: 'arn', text: 'Niemand will nichts, Aydar.' },
      { speaker: 'aydar', text: 'Sie sagten, sie hätten schon. In bar, das Doppelte. Von einer Kasse, die ich nicht kenne. Und ich kenne alle Kassen.' },
    ],
    par: 260, seed: 21, player: 'thalvor', chef: 'aydar', enemy: 'halmark', tageszeit: 'morgen', jahreszeit: 'herbst', start: { player: 'keine', enemy: 'keine' }, salt: 0, zuschlag: { schwer: 0.32 }, ai: { on: false },
    allowed: { buildings: [], units: [] },
    anfang: 'kasse', schluss: 'doppelt',
    szenen: [
      {
        id: 'kasse',
        bilder: [
          { dauer: 6.6, blick: { tag: 'geld' }, dist: [28, 19], neigung: [20, 16], drehung: [-35, -5] },
          { dauer: 6.2, blick: { tag: 'geld' }, nach: [-34, 0], dist: [22, 44], neigung: [18, 28], drehung: [-5, 25] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'aydar', text: 'Zwei Kisten, zwei Wagen. Wer eine Kiste fallen lässt, hebt sie auf und zählt nach.' },
          { ab: 6.2, speaker: 'aydar', text: 'Erster Posten, drei Kilometer. Die haben Hunger und schlechte Laune. Beides ist heilbar.' },
        ],
      },
      {
        id: 'doppelt',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [{ dauer: 9.4, blick: { tag: 'geld' }, dist: [24, 15], neigung: [18, 14], drehung: [25, -5] }],
        zeilen: [
          { ab: 0.5, speaker: 'aydar', text: 'Vier Namen fehlen auf meiner Liste. Vier Leute, die zufrieden sind. Das gefällt mir überhaupt nicht.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'laster', at: [-62, 0], count: 2, tag: 'geld' },
      { side: 0, kind: 'geleit', at: [-56, 4], count: 2 },
      { side: 0, kind: 'panzer', at: [-54, 0], count: 1 },
      { side: 0, kind: 'soeldner', at: [-56, -4], count: 2 },
      { side: 0, kind: 'schuetzen', at: [-58, 6], count: 1 },
      { side: 1, kind: 'schuetzen', at: [-38, 30], count: 2, order: 'posten' },
      { side: 1, kind: 'spaeher', at: [-34, 26], count: 1, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [0, 2], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [4, -4], count: 1, order: 'posten' },
      { side: 1, kind: 'panzer', at: [32, -20], count: 2, order: 'posten' },
      { side: 1, kind: 'jaeger', at: [40, -26], count: 1, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [36, -30], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'p1', text: 'Bring einen Geldwagen zum Westposten', done: { type: 'inZone', at: [-36, 40], r: 9, count: 1, tag: 'geld' }, fail: { type: 'dead', tag: 'geld' }, marker: { at: [-36, 40], r: 9 } },
      { id: 'p2', text: 'Bring einen Geldwagen zum Mittelposten', hidden: true, done: { type: 'inZone', at: [8, 6], r: 9, count: 1, tag: 'geld' }, fail: { type: 'dead', tag: 'geld' }, marker: { at: [8, 6], r: 9 } },
      { id: 'p3', text: 'Bring einen Geldwagen zum Ostposten', hidden: true, done: { type: 'inZone', at: [46, -34], r: 9, count: 1, tag: 'geld' }, fail: { type: 'dead', tag: 'geld' }, marker: { at: [46, -34], r: 9 } },
      { id: 'beide', text: 'Beide Geldwagen kommen durch', optional: true, done: { type: 'objective', id: 'p3', status: 'erfuellt' }, fail: { type: 'dead', tag: 'geld', count: 1 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 1 }, actions: [
        { type: 'scout', at: [-36, 40], r: 8 },
        funk('aydar', 'Söldner nach vorn, die kosten am meisten, also sollen sie auch etwas dafür tun. Geldwagen dahinter.'),
      ] },
      { id: 'eins', when: { type: 'objective', id: 'p1', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'p2' }, { type: 'scout', at: [4, 2], r: 10 },
        { type: 'spawn', side: 0, units: { schuetzen: 2, raketen: 1 }, at: [-34, 42] },
        funk('aydar', 'Unterschreiben, abzählen, danke. Der Westposten kommt mit. Weiter zur Mitte.'),
      ] },
      { id: 'raub', when: { type: 'after', trigger: 'eins', seconds: 18 }, actions: [
        { type: 'spawn', side: 1, units: { spaeher: 2, schuetzen: 1 }, at: [-10, 52], order: 'angriff' },
      ] },
      { id: 'zwei', when: { type: 'objective', id: 'p2', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'p3' }, { type: 'scout', at: [36, -26], r: 10 },
        { type: 'spawn', side: 0, units: { geleit: 2, panzer: 1 }, at: [10, 10] },
        falsch('arn', 'Hier Arn. Hauptmann, der Lohn wird gestrichen. Bringen Sie das Geld zurück.'),
        funk('aydar', 'Frau Direktorin streicht vieles, aber nie am Zahltag. Und sie läutet nicht dazu. Weiter.'),
      ] },
      { id: 'raub2', when: { type: 'after', trigger: 'zwei', seconds: 20 }, actions: [
        { type: 'spawn', side: 1, units: { spaeher: 2, panzer: 1 }, at: [50, 30], order: 'angriff' },
      ] },
    ],
  },
  // Lager für Lager die eigenen Leute zurückholen und dann gemeinsam gegen die Befehlsstelle
  {
    id: 'kuendigung', title: 'Fristlose Kündigung', region: 'Lagerring vor Tiefenrod', mapPos: { x: 84, y: 84 },
    teaser: 'Hol dir deine Leute zurück, Lager für Lager, und kündige der Revision.',
    erzaehler: 'Vor Tiefenrod stehen dreihundert Mann vom Werkschutz und pfänden Lüfter. Es sind Aydars Leute. Man hat sie ihm gestern weggenommen, mit einem Rundschreiben.',
    briefing: [
      { speaker: 'aydar', text: 'Sechzehnter Tag. Die Revision hat mir meine Leute entzogen und Söldner davorgestellt, damit sie nicht nach Hause gehen.' },
      { speaker: 'kolb', text: 'Hier Kolb. Hauptmann, meine Fahrer haben heute Morgen gefragt, ob in der Grube noch jemand ist. Es hat ihnen keiner geantwortet.' },
      { speaker: 'aydar', text: 'Dann antworte ich. Ich habe zwölf Mann, die noch auf mich hören. Bis heute Abend sollen es mehr sein.' },
    ],
    tips: [
      'In jedem Lager bewachen Söldner deine alten Leute. Sind die Söldner weg, gehört das Lager dir.',
      'Fang mit dem Lager im Norden an, dort stehen die wenigsten Wachen.',
      'Für die Befehlsstelle brauchst du alle drei Lager. Türme verlieren ohne Kraftwerk den Strom.',
    ],
    debriefing: [
      { speaker: 'aydar', text: 'Alle drei Lager. Keiner von meinen Leuten hat einen Schuss abgegeben, bis ich gefragt habe.' },
      { speaker: 'kolb', text: 'Und die Söldner der Revision?' },
      { speaker: 'aydar', text: 'Verträge über sechzig Tage. Der Krieg soll aber nur dreißig dauern, das weiß bei der Revision jeder. Wozu bezahlt man jemanden für die Zeit danach?' },
    ],
    par: 300, seed: 5, player: 'thalvor', chef: 'aydar', enemy: 'thalvor', tageszeit: 'abend', jahreszeit: 'herbst', start: { player: 'keine', enemy: 'keine' }, salt: 0, zuschlag: { schwer: 0.38 }, ai: { on: false },
    allowed: { buildings: [], units: [] },
    anfang: 'zwoelf', schluss: 'vertrag',
    szenen: [
      {
        id: 'zwoelf',
        bilder: [
          { dauer: 6.2, blick: { tag: 'treu' }, dist: [26, 18], neigung: [20, 16], drehung: [-30, 0] },
          { dauer: 6.6, blick: [-10, -34], nach: [24, 0], dist: [40, 56], neigung: [28, 30], drehung: [20, 40] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'aydar', text: 'Zwölf Mann, ein Rundschreiben und schlechtes Wetter. Ich habe schon mit weniger verhandelt.' },
          { ab: 6.2, speaker: 'aydar', text: 'Drei Lager. In jedem sitzen Leute, deren Kinder ich beim Namen kenne. Auf die wird nicht geschossen.' },
        ],
      },
      {
        id: 'vertrag',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [{ dauer: 9.6, blick: [40, 0], dist: [44, 26], neigung: [26, 18], drehung: [30, 0] }],
        zeilen: [
          { ab: 0.5, speaker: 'aydar', text: 'Ihr könnt nach Hause gehen. Oder ihr bleibt und passt auf eine Grube auf, in der Menschen sind. Bezahlt wird beides.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'soeldner', at: [-58, -4], count: 2, tag: 'treu' },
      { side: 0, kind: 'geleit', at: [-60, 4], count: 2, tag: 'treu' },
      { side: 0, kind: 'panzer', at: [-62, 0], count: 2, tag: 'treu' },
      { side: 0, kind: 'raketen', at: [-60, -8], count: 1, tag: 'treu' },
      { side: 1, kind: 'soeldner', at: [-14, -42], count: 1, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [-10, -38], count: 1, order: 'posten' },
      { side: 1, kind: 'soeldner', at: [2, 0], count: 1, order: 'posten' },
      { side: 1, kind: 'geleit', at: [6, 4], count: 1, order: 'posten' },
      { side: 1, kind: 'soeldner', at: [8, 42], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [12, 38], count: 2, order: 'posten' },
      { side: 1, kind: 'lage', at: [54, 0], tag: 'stelle' },
      { side: 1, kind: 'kraftwerk', at: [64, 16] },
      { side: 1, kind: 'kraftwerk', at: [66, -14] },
      { side: 1, kind: 'turm', at: [44, -10] },
      { side: 1, kind: 'turm', at: [44, 12] },
      { side: 1, kind: 'panzer', at: [46, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'soeldner', at: [50, 6], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'nord', text: 'Befreie das Nordlager', done: { type: 'hold', at: [-12, -40], r: 10, seconds: 4 }, marker: { at: [-12, -40], r: 10 } },
      { id: 'mitte', text: 'Befreie das Mittellager', done: { type: 'hold', at: [4, 2], r: 10, seconds: 4 }, marker: { at: [4, 2], r: 10 } },
      { id: 'sued', text: 'Befreie das Südlager', done: { type: 'hold', at: [10, 40], r: 10, seconds: 4 }, marker: { at: [10, 40], r: 10 } },
      { id: 'stelle', text: 'Zerstöre die Befehlsstelle der Revision', done: { type: 'dead', tag: 'stelle' }, marker: { at: [54, 0], r: 10 } },
      { id: 'treue', text: 'Verliere höchstens zwei deiner ersten Trupps und Wagen', optional: true, done: { type: 'objective', id: 'stelle', status: 'erfuellt' }, fail: { type: 'dead', tag: 'treu', count: 3 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 1 }, actions: [
        { type: 'scout', at: [-12, -40], r: 9 }, { type: 'scout', at: [4, 2], r: 9 }, { type: 'scout', at: [10, 40], r: 9 },
        funk('aydar', 'Das Nordlager zuerst. Söldner erkennt man daran, dass sie besser schlafen als alle anderen.'),
      ] },
      { id: 'n', when: { type: 'objective', id: 'nord', status: 'erfuellt' }, actions: [
        { type: 'spawn', side: 0, units: { geleit: 2, schuetzen: 2 }, at: [-14, -44] },
        { type: 'frage', id: 'wort', text: 'Die Leute im Nordlager wollen wissen, warum sie hier stehen. Was sagst du ihnen?', optionen: ['Doppelter Lohn für alle', 'Die Wahrheit über die Grube'], zeit: 22, sonst: 1 },
      ] },
      { id: 'lohn', when: { type: 'wahl', frage: 'wort', wahl: 0 }, actions: [
        { type: 'spawn', side: 0, units: { soeldner: 2 }, at: [-20, -40] },
        funk('aydar', 'Zwei Söldner haben gerade den Arbeitgeber gewechselt. Mit denen konnte man schon immer reden.'),
      ] },
      { id: 'wahrheit', when: { type: 'wahl', frage: 'wort', wahl: 1 }, actions: [
        { type: 'spawn', side: 0, units: { schuetzen: 2, panzer: 1 }, at: [-20, -40] },
        funk('aydar', 'Da unten sind achthundert Leute ohne Luft. Mehr musste ich nicht sagen. Sie kommen alle mit.'),
      ] },
      { id: 'm', when: { type: 'objective', id: 'mitte', status: 'erfuellt' }, actions: [
        { type: 'spawn', side: 0, units: { panzer: 2, raketen: 1 }, at: [0, 6] },
        funk('losch', 'Hier Losch, Revision. Hauptmann Aydar, Sie sind entlassen. Bitte geben Sie Ihren Ausweis ab.'),
        funk('aydar', 'Den habe ich verliehen, Herr Losch. An dreihundert Leute.'),
      ] },
      { id: 's', when: { type: 'objective', id: 'sued', status: 'erfuellt' }, actions: [
        { type: 'spawn', side: 0, units: { panzer: 1, geleit: 2, pioniere: 1 }, at: [6, 44] },
      ] },
      { id: 'gegen', when: { type: 'time', at: 100 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2 }, at: [40, -34], order: 'angriff' },
      ] },
    ],
  },
  // Stadt: drei Filialen in beliebiger Reihenfolge einnehmen, erst dann ist klar, wo die Hauptkasse steht
  {
    id: 'lohnliste', title: 'Die Lohnliste', region: 'Bankviertel Neu-Thalvor', mapPos: { x: 24, y: 88 },
    teaser: 'Irgendwer bezahlt noch immer Söldner. Nimm drei Filialen ein und finde die Kasse.',
    erzaehler: 'Losch sitzt in Untersuchungshaft, der Krieg ist seit sechs Tagen aus. Und am Morgen des sechsunddreißigsten Tages haben hundertvierzig Söldner pünktlich ihren Lohn bekommen.',
    briefing: [
      { speaker: 'aydar', text: 'Sechsunddreißigster Tag. Losch ist verhaftet, seine Konten sind gesperrt. Trotzdem ist heute Zahltag, und zwar nicht bei uns.' },
      { speaker: 'arn', text: 'Wer soll das bezahlen, Hauptmann? Die Revision hat keinen Pfennig mehr.' },
      { speaker: 'aydar', text: 'Das steht auf einer Lohnliste. Sie liegt in einer von drei Filialen, und davor stehen Leute, die heute gut gelaunt sind.' },
    ],
    tips: [
      'Die drei Filialen kannst du in beliebiger Reihenfolge einnehmen. Pioniere brauchen dafür freie Bahn.',
      'Schick mehr als einen Pioniertrupp. Söldner sind bei Aydar 20 % billiger und gut gegen alles.',
      'In der Stadt sind die Straßen eng. Trupps in Häusern halten viel länger durch.',
    ],
    debriefing: [
      { speaker: 'aydar', text: 'Hundertvierzig Namen, bezahlt bis Ende nächsten Monats. Verwendungszweck: Begleitung Wagen 14.' },
      { speaker: 'arn', text: 'Und wer hat unterschrieben?' },
      { speaker: 'aydar', text: 'Ein Kommissar der Grubenaufsicht von Varnholt. Der Mann, der Tiefenrod verkauft hat und seitdem verschwunden ist. Weller.' },
    ],
    par: 780, seed: 9, karte: 'stadt', player: 'thalvor', chef: 'aydar', enemy: 'thalvor', tageszeit: 'mittag', jahreszeit: 'herbst', start: { player: 'basis', enemy: 'keine' }, salt: 3600, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm', 'mast'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'sanitaeter', 'saboteure', 'soeldner', 'elite', 'geleit', 'panzer', 'stoerer', 'drohne', 'flak', 'werkstatt', 'lkw'] },
    anfang: 'viertel', schluss: 'name',
    szenen: [
      {
        id: 'viertel',
        bilder: [
          { dauer: 6.4, blick: [-66, 0], nach: [-52, 0], dist: [48, 36], neigung: [30, 24], drehung: [-15, 10] },
          { dauer: 6.4, blick: { tag: 'filiale' }, dist: [70, 54], neigung: [34, 28], drehung: [30, 10] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'aydar', text: 'Drei Filialen, drei Tresore. Und niemand steckt etwas ein. Das wird alles quittiert.' },
          { ab: 6.2, speaker: 'aydar', text: 'Wer in einem Haus sitzt, schießt besser. Das gilt leider auch für die anderen.' },
        ],
      },
      {
        id: 'name',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { soeldner: 1 }, at: [52, 8], tag: 'hauptmann' }],
        bilder: [
          { dauer: 6.6, blick: { tag: 'hauptmann' }, dist: [28, 18], neigung: [22, 16], drehung: [25, 5] },
          { dauer: 6.2, blick: { tag: 'hauptmann' }, dist: [15, 36], neigung: [15, 26], drehung: [5, -20] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'aydar', text: 'Da ist sie. Sauber geführt, das muss man ihm lassen. Jeder Name, jeder Betrag.' },
          { ab: 6.2, speaker: 'aydar', text: 'Und unten die Unterschrift. Den Mann habe ich einmal gesehen. Er hat sehr freundlich gegrüßt.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'pioniere', at: [-56, 6], count: 1 },
      { side: 0, kind: 'soeldner', at: [-54, -4], count: 1 },
      { side: 1, kind: 'kaserne', at: [-4, -44], tag: 'filiale', schutz: true },
      { side: 1, kind: 'kaserne', at: [6, 4], tag: 'filiale', schutz: true },
      { side: 1, kind: 'kaserne', at: [-4, 46], tag: 'filiale', schutz: true },
      { side: 1, kind: 'lage', at: [56, 2], tag: 'kasse', schutz: true },
      { side: 1, kind: 'kraftwerk', at: [66, 18] },
      { side: 1, kind: 'kraftwerk', at: [66, -14] },
      { side: 1, kind: 'turm', at: [44, 12] },
      { side: 1, kind: 'turm', at: [44, -10] },
      { side: 1, kind: 'schuetzen', at: [-8, -38], count: 2, order: 'posten' },
      { side: 1, kind: 'geleit', at: [-2, -38], count: 1, order: 'posten' },
      { side: 1, kind: 'soeldner', at: [0, 2], count: 1, order: 'posten' },
      { side: 1, kind: 'panzer', at: [0, 8], count: 1, order: 'posten' },
      { side: 1, kind: 'soeldner', at: [-8, 40], count: 1, order: 'posten' },
      { side: 1, kind: 'raketen', at: [-2, 40], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [48, 0], count: 1, order: 'posten' },
      { side: 1, kind: 'soeldner', at: [50, 6], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'filialen', text: 'Nimm die drei Filialen mit Pionieren ein', done: { type: 'erobert', tag: 'filiale' }, marker: { at: [6, 4], r: 10 } },
      { id: 'kasse', text: 'Nimm die Hauptkasse ein', hidden: true, done: { type: 'erobert', tag: 'kasse' }, marker: { at: [56, 2], r: 10 } },
      { id: 'liste', text: 'Durchsucht die Hauptkasse mit Pionieren', hidden: true, done: { type: 'arbeit', kind: 'pioniere', at: [50, 2], r: 11, seconds: 45 }, marker: { at: [50, 2], r: 11 } },
      { id: 'elite', text: 'Stelle vier Söldnertrupps auf', optional: true, done: { type: 'have', kind: 'soeldner', count: 4 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        { type: 'scout', at: [-4, -42], r: 10 }, { type: 'scout', at: [4, 4], r: 10 }, { type: 'scout', at: [-4, 44], r: 10 },
        funk('aydar', 'Kaserne und Lagezentrum. Sobald das steht, kommen meine Söldner. Die arbeiten lieber für jemanden, der unterschreibt.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 150 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2, schuetzen: 2 }, at: [38, -36], order: 'angriff' },
      ] },
      { id: 'w2', when: { type: 'time', at: 310 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, soeldner: 1 }, at: [40, 36], order: 'angriff' },
        falsch('losch', 'Hier Losch. Ich bin wieder im Dienst. Stellen Sie die Durchsuchung ein.'),
        funk('aydar', 'Losch sitzt in Zelle vier und bekommt um zwölf Suppe. Wagen 13 ist beschlagnahmt. Also woher kommt diese Glocke?'),
      ] },
      { id: 'w3', when: { type: 'time', at: 500 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 2 }, at: [40, -34], order: 'angriff' },
      ] },
      { id: 'erste', when: { type: 'erobert', tag: 'filiale', count: 1 }, actions: [
        funk('aydar', 'Filiale eins ist offen. Leere Mappen, aber der Staub ist frisch verwischt. Weiter.'),
      ] },
      { id: 'alle', when: { type: 'objective', id: 'filialen', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'kasse' }, { type: 'scout', at: [52, 2], r: 12 },
        funk('aydar', 'Alle Überweisungen gehen an dieselbe Adresse. Hauptkasse, Ostseite. Zwei Türme davor, das ist fast ein Geständnis.'),
      ] },
      { id: 'drin', when: { type: 'objective', id: 'kasse', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'liste' },
        funk('aydar', 'Schränke auf, Schubladen raus. Sucht nach einer Liste, auf der zu viele Leute stehen.'),
        { type: 'spawn', side: 1, units: { panzer: 2, soeldner: 1 }, at: [40, -42], order: 'angriff', to: [50, 0] },
      ] },
    ],
  },
];
