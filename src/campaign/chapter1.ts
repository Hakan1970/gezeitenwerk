import { funk } from './funk';
import type { MissionDef } from './types';

/** Kapitel 1: Halmark gegen Varnholt, am Ende die Entdeckung von Thalvor */
export const CHAPTER1: MissionDef[] = [
  // Basisaufbau
  {
    id: 'erste-ebbe', title: 'Erste Ebbe', region: 'Harksand', mapPos: { x: 10, y: 70 },
    teaser: 'Bring den Außenposten in Gang und vertreibe die Grenztruppen vom Watt.',
    briefing: [
      { speaker: 'brandt', text: 'Willkommen auf Harksand. Das Gelände ist flach, der Kaffee dünn und die Kasse leer. Letzteres ändern wir heute.' },
      { speaker: 'veit', text: 'Varnholt hat über Nacht eine Kaserne in unser Watt gestellt. Ohne Bauantrag. Ich habe nachgesehen.' },
      { speaker: 'brandt', text: 'Erst Salz, dann eine eigene Kaserne, dann ein Besuch bei den Nachbarn. In dieser Reihenfolge.' },
    ],
    tips: [
      'Förderlaster holen von selbst Salz, solange sie ein Feld kennen.',
      'Schick deine Truppe geschlossen los. Einzeln verliert sie jedes Gefecht.',
      'Bei Flut werden alle außer den Spähwagen langsam.',
    ],
    debriefing: [
      { speaker: 'veit', text: 'Der Posten ist geräumt. Eins noch: Die Wassermarke am Pfahl liegt eine Handbreit höher als im Vorjahr.' },
      { speaker: 'brandt', text: 'Eine Handbreit in einem Jahr. Das Meer hat es sonst nie so eilig. Behalt das im Auge, Veit.' },
    ],
    par: 540, seed: 11, enemy: 'varnholt', start: { player: 'basis', enemy: 'keine' }, salt: 700, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik'], units: ['laster', 'schuetzen', 'spaeher'] },
    place: [
      { side: 1, kind: 'kaserne', at: [36, 2], tag: 'vorposten' },
      { side: 1, kind: 'kraftwerk', at: [46, 10], tag: 'vorposten' },
      { side: 1, kind: 'schuetzen', at: [29, 0], count: 3, order: 'posten' },
      { side: 1, kind: 'spaeher', at: [38, -8], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [46, 2], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'salz', text: 'Liefere 600 Salz ab', done: { type: 'mined', amount: 600 } },
      { id: 'trupp', text: 'Baue eine Kaserne und stelle fünf Schützentrupps auf', done: { type: 'have', kind: 'schuetzen', count: 5 } },
      { id: 'vorposten', text: 'Zerstöre den Vorposten der Grenztruppen', hidden: true, done: { type: 'dead', tag: 'vorposten' }, marker: { at: [41, 5], r: 14 } },
      { id: 'vorrat', text: 'Liefere insgesamt 3.000 Salz ab', optional: true, done: { type: 'mined', amount: 3000 } },
      { id: 'werk', text: 'Baue ein Fahrzeugwerk', optional: true, done: { type: 'have', kind: 'fabrik', count: 1 } },
    ],
    triggers: [
      { id: 'hallo', when: { type: 'time', at: 3 }, actions: [funk('brandt', 'Die Förderlaster sind schon unterwegs. Vom ersten Salz baust du eine Kaserne.')] },
      { id: 'kaserne-steht', when: { type: 'have', kind: 'kaserne', count: 1 }, actions: [
        funk('veit', 'Schöne Kaserne. Mit fünf Schützentrupps und den Spähwagen traue ich mich auch zu den Nachbarn.'),
        { type: 'reveal', objective: 'vorposten' }, { type: 'scout', at: [41, 5], r: 12 },
      ] },
      { id: 'erste-flut', when: { type: 'tide', phase: 'steigt' }, actions: [funk('brandt', 'Das Wasser kommt. Wer jetzt im Watt steht, watet. Warte die Flut lieber auf hohem Grund ab.')] },
      { id: 'besuch', when: { type: 'time', at: 190 }, actions: [
        funk('veit', 'Drei Trupps aus Varnholt auf dem Weg zu dir. Die bringen bestimmt keinen Kuchen.'),
        { type: 'spawn', side: 1, units: { schuetzen: 2, spaeher: 1 }, at: [38, 0], order: 'angriff' },
      ] },
      { id: 'wendung', when: { type: 'dead', tag: 'vorposten', count: 1 }, actions: [
        funk('grat', 'Hier Major Grat, Varnholt. Das war mein Nachtlager. Jetzt werde ich ungemütlich.'),
        { type: 'spawn', side: 1, units: { schuetzen: 3, spaeher: 2 }, at: [74, -8], order: 'angriff', to: [41, 5] },
        funk('veit', 'Gegenstoß von Nordosten! Bleibt zusammen und lasst sie kommen.'),
      ] },
    ],
  },
  // Geleitschutz
  {
    id: 'der-lange-zug', title: 'Der lange Zug', region: 'Kranichbank', mapPos: { x: 22, y: 45 },
    teaser: 'Bring vier Förderlaster durch besetztes Watt zur Küste.',
    briefing: [
      { speaker: 'brandt', text: 'Auf der Kranichbank sitzen vier Förderlaster fest. Voll beladen. Varnholt weiß das leider auch.' },
      { speaker: 'veit', text: 'Der gerade Weg ist gesperrt. Es geht außen herum, erst zum Tanken an die alte Vogelwarte, dann weiter zum Sammelplatz.' },
      { speaker: 'brandt', text: 'Drei Förderlaster müssen ankommen. Nachschub gibt es nicht, also bring auch die Leute wieder mit.' },
    ],
    tips: [
      'Schick zuerst die Kampftruppe vor und hole die Förderlaster in Etappen nach.',
      'Raketentrupps knacken Fahrzeuge. Schützentrupps halten ihnen andere Trupps vom Leib.',
      'Auf der Vogelwarte ist es auch bei Flut trocken.',
    ],
    debriefing: [
      { speaker: 'veit', text: 'Der Zug ist an Bord. Die Fahrer sagen, ihr Lager wurde gar nicht überfallen. Es ist bei Flut vollgelaufen.' },
      { speaker: 'brandt', text: 'Das Lager stand auf dem höchsten Punkt der Bank. Da lief noch nie etwas voll.' },
    ],
    par: 480, seed: 23, enemy: 'varnholt', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    allowed: { buildings: [], units: [] },
    place: [
      { side: 0, kind: 'laster', at: [-68, 0], count: 4, tag: 'zug' },
      { side: 0, kind: 'panzer', at: [-58, 0], count: 3 },
      { side: 0, kind: 'schuetzen', at: [-56, 6], count: 3 },
      { side: 0, kind: 'raketen', at: [-60, -6], count: 2 },
      { side: 0, kind: 'pioniere', at: [-66, 6], count: 1 },
      { side: 0, kind: 'spaeher', at: [-52, 0], count: 2 },
      { side: 1, kind: 'schuetzen', at: [-30, 46], count: 2, order: 'posten' },
      { side: 1, kind: 'spaeher', at: [-30, 50], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [-14, 72], count: 1, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [-4, 84], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [-22, 0], count: 3, order: 'posten' },
      { side: 1, kind: 'raketen', at: [-22, 4], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [40, 44], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [36, 48], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [60, 6], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [58, 0], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'warte', text: 'Bring drei Förderlaster zur Vogelwarte und tanke sie auf', done: { type: 'all', of: [{ type: 'inZone', at: [4, 86], r: 13, count: 3, tag: 'zug' }, { type: 'after', trigger: 'rast', seconds: 75 }] }, fail: { type: 'dead', tag: 'zug', count: 2 }, marker: { at: [4, 86], r: 13 } },
      { id: 'platz', text: 'Bring drei Förderlaster zum Sammelplatz', hidden: true, done: { type: 'inZone', at: [68, 0], r: 13, count: 3, tag: 'zug' }, fail: { type: 'dead', tag: 'zug', count: 2 }, marker: { at: [68, 0], r: 13 } },
      { id: 'zug', text: 'Bring drei Förderlaster zur Fähre im Nordwesten', hidden: true, done: { type: 'inZone', at: [-2, -88], r: 13, count: 3, tag: 'zug' }, fail: { type: 'dead', tag: 'zug', count: 2 }, marker: { at: [-2, -88], r: 13 } },
      { id: 'alle', text: 'Verliere keinen Förderlaster', optional: true, done: { type: 'objective', id: 'zug', status: 'erfuellt' }, fail: { type: 'dead', tag: 'zug', count: 1 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 3 }, actions: [funk('veit', 'Frische Reifenspuren Richtung Vogelwarte. Und nicht von uns. Förderlaster schön hinten lassen.')] },
      { id: 'rast', when: { type: 'inZone', at: [4, 86], r: 13, count: 3, tag: 'zug' }, actions: [
        funk('brandt', 'Tanken dauert gut eine Minute. Stell die Kampfpanzer nach außen und die Förderlaster in die Mitte.'),
        { type: 'spawn', side: 1, units: { spaeher: 2, schuetzen: 2 }, at: [-34, 60], order: 'angriff', to: [4, 86] },
      ] },
      { id: 'ueberfall', when: { type: 'after', trigger: 'rast', seconds: 28 }, actions: [
        funk('grat', 'Hier Major Grat. Lasst das Salz stehen, dann dürft ihr nach Hause laufen.'),
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 2 }, at: [40, 56], order: 'angriff', to: [4, 86] },
      ] },
      { id: 'weiter', when: { type: 'objective', id: 'warte', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'platz' }, funk('veit', 'Tanks voll, Fahrer wach. Weiter nach Norden zum Sammelplatz. Der Weg dorthin ist nicht leer.'),
      ] },
      { id: 'umweg', when: { type: 'objective', id: 'platz', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'zug' },
        funk('brandt', 'Schlechte Nachricht. Die Zufahrt steht unter Wasser, und zwar bei Ebbe. Eine Fähre holt euch im Nordwesten ab.'),
        { type: 'spawn', side: 1, units: { spaeher: 3, raketen: 2 }, at: [40, -60], order: 'posten' },
        { type: 'spawn', side: 1, units: { panzer: 1, schuetzen: 2 }, at: [96, 0], order: 'angriff', to: [68, 0] },
      ] },
      { id: 'hilfe', when: { type: 'after', trigger: 'rast', seconds: 36 }, actions: [
        funk('brandt', 'Ich habe zusammengekratzt, was noch fährt. Verstärkung stößt von Süden zu dir.'),
        { type: 'spawn', side: 0, units: { panzer: 1, schuetzen: 2 }, at: [16, 80] },
      ] },
    ],
  },
  // Verteidigung auf Zeit
  {
    id: 'sturmhoern', title: 'Sturmhörn', region: 'Sturmhörn', mapPos: { x: 38, y: 24 },
    teaser: 'Halte die Funkstation, bis die Ablösung eintrifft.',
    briefing: [
      { speaker: 'brandt', text: 'Sturmhörn trägt unseren höchsten Funkmast. Fällt er, sind drei Küstenabschnitte taub. Grat weiß das.' },
      { speaker: 'veit', text: 'Dort drüben zieht alles zusammen, was Räder, Ketten oder Stiefel hat. Unsere Ablösung braucht zehn Minuten.' },
      { speaker: 'brandt', text: 'Du bekommst Pioniere und Geschütztürme. Und denk an Strom. Ohne Strom ist ein Turm nur ein Denkmal.' },
    ],
    tips: [
      'Setz Geschütztürme dorthin, wo sich die Wege treffen.',
      'Pioniere reparieren Türme und Fahrzeuge in ihrer Nähe von selbst.',
      'Ein Gefecht verloren ist kein Weltuntergang. Bilde in den Pausen sofort neue Trupps aus.',
    ],
    debriefing: [
      { speaker: 'grat', text: 'Genug für heute. Glaubst du, ich mache das zum Spaß? Meine Gruben laufen voll. Jede Flut nimmt mir eine.' },
      { speaker: 'brandt', text: 'Unsere Lager laufen auch voll, Major. Vielleicht schießen wir seit Monaten auf die Falschen.' },
    ],
    par: 630, seed: 37, enemy: 'varnholt', start: { player: 'basis', enemy: 'keine' }, salt: 1600, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'turm'], units: ['laster', 'schuetzen', 'raketen', 'pioniere', 'spaeher', 'panzer'] },
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kaserne', at: [-56, -14] },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 0, kind: 'turm', at: [-46, -4] },
      { side: 0, kind: 'panzer', at: [-42, 2], count: 1 },
      { side: 0, kind: 'schuetzen', at: [-42, -6], count: 2 },
      { side: 0, kind: 'pioniere', at: [-54, -4], count: 1 },
    ],
    objectives: [
      { id: 'halten', text: 'Halte zehn Minuten durch', done: { type: 'time', at: 600 }, clock: 600 },
      { id: 'tuerme', text: 'Besitze vier Geschütztürme', optional: true, done: { type: 'have', kind: 'turm', count: 4 } },
      { id: 'lager', text: 'Zerschlage Grats Reserve in der Senke', optional: true, hidden: true, done: { type: 'dead', tag: 'lager' }, fail: { type: 'after', trigger: 'lager', seconds: 200 }, marker: { at: [26, -30], r: 10 } },
    ],
    triggers: [
      { id: 'w0', when: { type: 'time', at: 4 }, actions: [funk('veit', 'Die ersten sind in gut einer Minute hier. Reicht für einen zweiten Turm. Oder für ein halbes Brötchen.')] },
      { id: 'w1', when: { type: 'time', at: 80 }, actions: [{ type: 'spawn', side: 1, units: { schuetzen: 4, spaeher: 2 }, at: [50, 0], order: 'angriff' }] },
      { id: 'w2', when: { type: 'time', at: 160 }, actions: [
        funk('veit', 'Diesmal kommen sie über die Flanke. Mit Kampfpanzern. Raketentrupps wären jetzt schön.'),
        { type: 'spawn', side: 1, units: { panzer: 3, schuetzen: 3 }, at: [30, 50], order: 'angriff' },
      ] },
      { id: 'lager', when: { type: 'time', at: 220 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 2, raketen: 1 }, at: [26, -30], tag: 'lager', order: 'posten' },
        { type: 'scout', at: [26, -30], r: 10 }, { type: 'reveal', objective: 'lager' },
        funk('veit', 'Grat sammelt in der Senke eine Reserve. Triffst du sie jetzt, fehlt sie nachher.'),
      ] },
      { id: 'w3', when: { type: 'time', at: 260 }, actions: [{ type: 'spawn', side: 1, units: { panzer: 3, schuetzen: 4, raketen: 2 }, at: [50, 0], order: 'angriff' }] },
      { id: 'w4', when: { type: 'time', at: 350 }, actions: [
        funk('grat', 'Panzerhaubitzen nach vorn. Schießt mir diese Türme klein.'),
        { type: 'spawn', side: 1, units: { haubitze: 2, panzer: 3, schuetzen: 3 }, at: [30, -50], order: 'angriff' },
      ] },
      { id: 'reserve', when: { type: 'objective', id: 'lager', status: 'gescheitert' }, actions: [
        funk('veit', 'Grats Reserve rollt an. Die hätten wir gern vorher getroffen.'),
        { type: 'spawn', side: 1, units: { panzer: 2, raketen: 2 }, at: [30, -40], order: 'angriff' },
      ] },
      { id: 'w5', when: { type: 'time', at: 440 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 4, raketen: 3 }, at: [50, 0], order: 'angriff' },
        { type: 'spawn', side: 1, units: { schuetzen: 5, spaeher: 3 }, at: [30, 50], order: 'angriff' },
      ] },
      { id: 'w6', when: { type: 'time', at: 520 }, actions: [
        funk('brandt', 'Letzter Ansturm. Die Ablösung ist schon in Sicht. Halte noch achtzig Sekunden.'),
        { type: 'spawn', side: 1, units: { panzer: 5, haubitze: 2, schuetzen: 5 }, at: [50, 0], order: 'angriff' },
      ] },
    ],
  },
  // Einsatz ohne Basis, drei Punkte, Rückweg
  {
    id: 'glimmerwatt', title: 'Glimmerwatt', region: 'Glimmerwatt', mapPos: { x: 46, y: 50 },
    teaser: 'Lies die alten Pegel aus und finde heraus, wer an der Flut dreht.',
    briefing: [
      { speaker: 'veit', text: 'Weit draußen schreiben alte Pegel jede Flut auf. Den im Norden und den im Osten brauchen wir. Der im Süden wäre ein Bonus.' },
      { speaker: 'brandt', text: 'Waffenruhe mit Varnholt, vorerst bis Freitag. Du gehst mit einem kleinen Trupp, leise und ohne Basis.' },
      { speaker: 'grat', text: 'Ich leihe dir eine Panzerhaubitze. Die will ich heil zurück. Sie hat mehr Dienstjahre als dein Leutnant.' },
    ],
    tips: [
      'Bleib am Pegel, bis er ausgelesen ist. Gegner in der Nähe setzen die Anzeige zurück.',
      'Die Panzerhaubitze schießt sehr weit, braucht aber jemanden, der vor ihr steht.',
      'Lass die Pioniere zwischen den Pegeln in Ruhe arbeiten. Ersatz gibt es nicht.',
    ],
    debriefing: [
      { speaker: 'arn', text: 'Direktorin Arn, Thalvor-Gruppe. Ein Missverständnis unter Nachbarn. Unser Sperrwerk schützt Sie doch nur.' },
      { speaker: 'veit', text: 'Die Pegel sagen etwas anderes. Immer wenn das Sperrwerk schaltet, kommt die Flut höher.' },
      { speaker: 'grat', text: 'Dann haben die meine Gruben ersäuft. Brandt, wir müssen reden. Und diesmal bringe ich den Kaffee mit.' },
    ],
    par: 480, seed: 52, enemy: 'thalvor', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    tide: { seconds: { ebbe: 60, flut: 35 } },
    allowed: { buildings: [], units: [] },
    place: [
      { side: 0, kind: 'spaeher', at: [-58, 0], count: 2 },
      { side: 0, kind: 'panzer', at: [-62, 5], count: 3 },
      { side: 0, kind: 'schuetzen', at: [-60, -5], count: 3 },
      { side: 0, kind: 'raketen', at: [-64, -6], count: 1 },
      { side: 0, kind: 'haubitze', at: [-67, 0], count: 1, tag: 'leihgabe' },
      { side: 0, kind: 'pioniere', at: [-68, -5], count: 2 },
      { side: 1, kind: 'spaeher', at: [-14, 40], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [-18, 38], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [8, -72], count: 3, order: 'posten' },
      { side: 1, kind: 'raketen', at: [4, -76], count: 1, order: 'posten' },
      { side: 1, kind: 'panzer', at: [46, 0], count: 3, order: 'posten' },
      { side: 1, kind: 'raketen', at: [50, 4], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [44, 6], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'pegel1', text: 'Lies den Südpegel aus', done: { type: 'hold', at: [-16, 38], r: 10, seconds: 25 }, marker: { at: [-16, 38], r: 10 }, optional: true },
      { id: 'pegel2', text: 'Lies den Nordpegel aus', done: { type: 'hold', at: [4, -76], r: 10, seconds: 35 }, marker: { at: [4, -76], r: 10 } },
      { id: 'pegel3', text: 'Lies den Ostpegel aus', done: { type: 'hold', at: [48, 0], r: 10, seconds: 35 }, marker: { at: [48, 0], r: 10 } },
      { id: 'heim', text: 'Bring die Messdaten zum Ausgangspunkt, eine Einheit genügt', hidden: true, done: { type: 'inZone', at: [-64, 0], r: 13, count: 1 }, marker: { at: [-64, 0], r: 13 } },
      { id: 'leihgabe', text: 'Bring Grats Panzerhaubitze heil zurück', optional: true, done: { type: 'objective', id: 'heim', status: 'erfuellt' }, fail: { type: 'dead', tag: 'leihgabe' } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 3 }, actions: [funk('veit', 'Du siehst die Lichter der Pegel schon von hier. Die Reihenfolge überlasse ich dir.')] },
      { id: 'p1', when: { type: 'objective', id: 'pegel1', status: 'erfuellt' }, actions: [
        funk('veit', 'Südpegel gelesen. Die Flutkurve hat Stufen. Das Meer kann vieles, aber keine Treppen.'),
        { type: 'spawn', side: 1, units: { spaeher: 3, schuetzen: 1 }, at: [10, 60], order: 'angriff', to: [-16, 38] },
      ] },
      { id: 'p2', when: { type: 'objective', id: 'pegel2', status: 'erfuellt' }, actions: [
        funk('veit', 'Nordpegel gelesen. Die Posten hier tragen kein Hoheitszeichen, nur einen lila Streifen.'),
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 1 }, at: [44, -52], order: 'angriff', to: [4, -76] },
      ] },
      { id: 'p3', when: { type: 'objective', id: 'pegel3', status: 'erfuellt' }, actions: [funk('veit', 'Ostpegel gelesen. Im Kasten klebt ein Wartungszettel. Letzte Prüfung vorige Woche. Firma Thalvor.')] },
      { id: 'halbzeit', when: { type: 'any', of: [{ type: 'objective', id: 'pegel2', status: 'erfuellt' }, { type: 'objective', id: 'pegel3', status: 'erfuellt' }] }, actions: [
        { type: 'spawn', side: 0, units: { panzer: 1, raketen: 2 }, at: [-40, -16] },
        funk('grat', 'Ich habe einen Kampfpanzer und zwei Raketentrupps übrig. Sie warten auf halbem Heimweg. Reine Neugier.'),
      ] },
      { id: 'heimweg', when: { type: 'all', of: [{ type: 'objective', id: 'pegel2', status: 'erfuellt' }, { type: 'objective', id: 'pegel3', status: 'erfuellt' }] }, actions: [
        { type: 'reveal', objective: 'heim' },
        funk('arn', 'Sie betreten Betriebsgelände der Thalvor-Gruppe. Bitte bleiben Sie stehen. Mein Werkschutz ist unterwegs.'),
        funk('brandt', 'Nicht stehen bleiben. Bring die Daten nach Hause, sofort.'),
        { type: 'spawn', side: 1, units: { schuetzen: 3, spaeher: 2 }, at: [-34, 8], order: 'posten' },
      ] },
      { id: 'verfolger', when: { type: 'after', trigger: 'heimweg', seconds: 20 }, actions: [
        funk('veit', 'Verfolger aus Nordosten. Schnelle Fahrzeuge, schlechte Manieren.'),
        { type: 'spawn', side: 1, units: { spaeher: 4, panzer: 1 }, at: [84, 0], order: 'angriff' },
      ] },
    ],
  },
];
