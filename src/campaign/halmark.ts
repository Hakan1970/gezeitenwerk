import { funk } from './funk';
import type { MissionDef } from './types';

/** Halmark: Oberst Brandt hält die Pässe und erfährt, wen er dort aufgehalten hat */
export const HALMARK: MissionDef[] = [
  // Basisaufbau, Einführung des Baufahrzeugs
  {
    id: 'weisse-pfanne', title: 'Der Zug ohne Fahrplan', region: 'Weiße Pfanne', mapPos: { x: 28, y: 60 },
    teaser: 'Errichte einen Posten an der Bahnlinie und nimm den Haltepunkt 47 zurück.',
    briefing: [
      { speaker: 'brandt', text: 'Seit gestern Abend steht Zug 904 mitten auf der Weißen Pfanne. Kein Bahnhof, kein Funk, kein Lokführer. Heute Nacht wurde dort geschossen.' },
      { speaker: 'veit', text: 'Varnholts Grenztruppen sitzen am Haltepunkt 47 und räumen die Wagen aus. Wir haben zwei Spähwagen und zwei Baufahrzeuge.' },
      { speaker: 'brandt', text: 'Das genügt für den Anfang. Baue eine Kaserne, stelle Trupps auf und hole den Haltepunkt zurück. Danach sehen wir nach, was in den Wagen liegt.' },
    ],
    tips: [
      'Wähle das Baufahrzeug aus, dann ein Gebäude und dann den Bauplatz. Es fährt selbst hin und baut.',
      'Förderlaster holen von allein Salz und bringen es zum Salzwerk.',
      'Schicke deine Trupps gemeinsam los. Einzeln verlieren sie jedes Gefecht.',
    ],
    debriefing: [
      { speaker: 'veit', text: 'Ich habe die Wagen geöffnet. Gemeldet waren Waffen. Darin liegen Lüfter, zwei Meter hoch, für einen Bergwerksschacht.' },
      { speaker: 'brandt', text: 'Wer schießt für Lüfter?' },
      { speaker: 'veit', text: 'Jemand, der keine Luft mehr bekommt, Herr Oberst.' },
      { speaker: 'brandt', text: 'Schreiben Sie das nicht in den Bericht. Aber merken Sie es sich.' },
    ],
    par: 420, seed: 3, player: 'halmark', enemy: 'varnholt', start: { player: 'basis', enemy: 'keine' }, salt: 900, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne'], units: ['bauwagen', 'laster', 'schuetzen'] },
    place: [
      { side: 1, kind: 'kaserne', at: [11, 26], tag: 'lager' },
      { side: 1, kind: 'schuetzen', at: [-2, 22], count: 2, tag: 'wache', order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [8, 36], count: 2, tag: 'wache', order: 'posten' },
    ],
    objectives: [
      { id: 'kaserne', text: 'Baue mit dem Baufahrzeug eine Kaserne', done: { type: 'have', kind: 'kaserne', count: 1 } },
      { id: 'trupps', text: 'Stelle vier Schützentrupps auf', hidden: true, done: { type: 'have', kind: 'schuetzen', count: 4 } },
      { id: 'lager', text: 'Zerstöre das Lager der Grenztruppen am Haltepunkt 47', hidden: true, done: { type: 'dead', tag: 'lager' }, marker: { at: [6, 28], r: 14 } },
      { id: 'strom', text: 'Schicke ein Baufahrzeug zum Haltepunkt und baue dort ein Kraftwerk', hidden: true, done: { type: 'have', kind: 'kraftwerk', count: 1, at: [6, 28], r: 18 }, marker: { at: [6, 28], r: 18 } },
      { id: 'vorrat', text: 'Liefere 1.500 Salz ab', optional: true, done: { type: 'mined', amount: 1500 } },
    ],
    triggers: [
      { id: 'hallo', when: { type: 'time', at: 3 }, actions: [
        funk('veit', 'Deine zwei Baufahrzeuge stehen neben der Kommandozentrale. Wähle eines aus und lass es eine Kaserne bauen.'),
      ] },
      { id: 'erinnerung', when: { type: 'time', at: 60 }, actions: [
        funk('brandt', 'Ein Bau geht nur voran, solange das Baufahrzeug daran arbeitet. Zieh es nicht ab, bevor es fertig ist.'),
      ] },
      { id: 'kaserne-steht', when: { type: 'objective', id: 'kaserne', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'trupps' },
        funk('veit', 'Die Kaserne steht. Bilde vier Schützentrupps aus. Ein Baufahrzeug kann in der Zeit ein weiteres Salzwerk bauen.'),
      ] },
      { id: 'abmarsch', when: { type: 'objective', id: 'trupps', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'lager' }, { type: 'scout', at: [6, 28], r: 12 },
        funk('brandt', 'Das reicht für ein ernstes Gespräch. Der Haltepunkt liegt hinter dem Pass, direkt an der Bahnlinie. Ihr geht zusammen.'),
      ] },
      { id: 'besuch', when: { type: 'time', at: 210 }, actions: [
        funk('veit', 'Zwei Trupps aus Varnholt kommen auf deinen Posten zu. Lass sie an die Kaserne herankommen.'),
        { type: 'spawn', side: 1, units: { schuetzen: 2 }, at: [40, -13], order: 'angriff' },
      ] },
      { id: 'grat-meldet', when: { type: 'objective', id: 'lager', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'strom' },
        funk('grat', 'Hier Major Grat, Varnholt. Ihr habt gerade meine Leute von einer Ladung vertrieben, die uns gehört.'),
        funk('brandt', 'Der Haltepunkt gehört uns. Schick ein Baufahrzeug hin und stell ein Kraftwerk auf. Das Signal dort soll wieder leuchten.'),
      ] },
      { id: 'gegenstoss', when: { type: 'after', trigger: 'grat-meldet', seconds: 15 }, actions: [
        funk('veit', 'Drei Trupps kommen zurück, von Osten. Stell deine Leute vor das Baufahrzeug.'),
        { type: 'spawn', side: 1, units: { schuetzen: 3 }, at: [56, -12], order: 'angriff', to: [6, 28] },
      ] },
    ],
  },
  // Pass halten
  {
    id: 'kaltjoch', title: 'Kaltjoch', region: 'Kaltjoch', mapPos: { x: 36, y: 32 },
    teaser: 'Halte den Pass gegen Varnholts schwere Brigade.',
    briefing: [
      { speaker: 'brandt', text: 'Neunter Tag. Varnholt will das Kaltjoch, weil unten im Tal die Bahn verläuft. Wer oben steht, bestimmt, was unten fährt.' },
      { speaker: 'veit', text: 'Grats Brigade rückt mit schweren Fahrzeugen an. Er hat keine Zeit und zeigt es auch.' },
      { speaker: 'brandt', text: 'Zwei Umspannwerke versorgen die Passstellung, eines auf jeder Schulter. Eines muss stehen bleiben, bis die Ablösung kommt. Neun Minuten.' },
    ],
    tips: [
      'Geschütztürme aus Halmark schießen weiter als andere. Baue sie dort, wo der Gegner durchmuss.',
      'Zwei Baufahrzeuge am selben Bau sind schneller als eines.',
      'Raketentrupps halten Kampfpanzer auf. Pioniere flicken die Türme.',
    ],
    debriefing: [
      { speaker: 'brandt', text: 'Der Pass ist gehalten. Der Minister hat angerufen und das Wort Heldenmut benutzt. Zweimal.' },
      { speaker: 'veit', text: 'Unser Funk war vierzig Minuten tot, Herr Oberst. Und die Zweite Brigade hat auf die Wagen mit den weißen Lampen geschossen.' },
      { speaker: 'brandt', text: 'Auf wessen Befehl?' },
      { speaker: 'veit', text: 'Auf keinen. Es war ja kein Funk da. Ich möchte wissen, wer ihn abgeschaltet hat.' },
    ],
    par: 560, seed: 22, player: 'halmark', enemy: 'varnholt', start: { player: 'basis', enemy: 'keine' }, salt: 2000, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'turm'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'spaeher', 'panzer'] },
    place: [
      { side: 0, kind: 'kaserne', at: [-54, -16] },
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kraftwerk', at: [-44, -40], tag: 'werk' },
      { side: 0, kind: 'kraftwerk', at: [-44, 38], tag: 'werk' },
      { side: 0, kind: 'turm', at: [-34, -38] },
      { side: 0, kind: 'turm', at: [-34, 36] },
      { side: 0, kind: 'schuetzen', at: [-38, -34], count: 2 },
      { side: 0, kind: 'raketen', at: [-38, 32], count: 2 },
      { side: 0, kind: 'panzer', at: [-44, 0], count: 2 },
    ],
    objectives: [
      { id: 'halten', text: 'Halte eines der beiden Umspannwerke, bis die Ablösung eintrifft', done: { type: 'time', at: 540 }, fail: { type: 'dead', tag: 'werk' }, clock: 540 },
      { id: 'beide', text: 'Verliere kein Umspannwerk', optional: true, done: { type: 'objective', id: 'halten', status: 'erfuellt' }, fail: { type: 'dead', tag: 'werk', count: 1 } },
      { id: 'lampen', text: 'Lass die Wagen mit den weißen Lampen in Ruhe, bis sie abfahren', optional: true, hidden: true, done: { type: 'after', trigger: 'lampen-weg', seconds: 12 }, fail: { type: 'dead', tag: 'lampen', count: 2 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 4 }, actions: [
        funk('veit', 'Sie sammeln sich noch im Tal. Du hast gut anderthalb Minuten. Schick auf jede Schulter ein Baufahrzeug und stell Türme auf.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 95 }, actions: [
        funk('veit', 'Erste Welle auf der linken Schulter. Trupps und ein paar Fahrzeuge.'),
        { type: 'spawn', side: 1, units: { schuetzen: 3, panzer: 1 }, at: [36, -36], order: 'angriff', to: [-42, -40] },
      ] },
      { id: 'w2', when: { type: 'time', at: 175 }, actions: [
        funk('grat', 'Hier Grat. Gebt die Strecke frei, dann drehe ich um. Ich frage nur einmal.'),
        funk('brandt', 'Die Strecke bleibt zu, Major. Drehen Sie trotzdem um.'),
        { type: 'spawn', side: 1, units: { panzer: 2, moerser: 1, schuetzen: 2 }, at: [36, 39], order: 'angriff', to: [-42, 38] },
      ] },
      { id: 'w3', when: { type: 'time', at: 255 }, actions: [
        { type: 'spawn', side: 1, units: { sturm: 2, panzer: 2 }, at: [40, 38], order: 'angriff', to: [-42, -40] },
      ] },
      { id: 'stille', when: { type: 'time', at: 325 }, actions: [
        funk('veit', 'Hier Veit, ich rufe über Feldtelefon. Der Funk rauscht nur noch, auf jeder Frequenz. Und unten hat Varnholt angehalten.'),
        { type: 'spawn', side: 1, units: { laster: 3 }, at: [0, 0], tag: 'lampen', order: 'posten' }, { type: 'scout', at: [0, 0], r: 9 },
        { type: 'reveal', objective: 'lampen' },
      ] },
      { id: 'lampen-da', when: { type: 'after', trigger: 'stille', seconds: 14 }, actions: [
        funk('veit', 'Da stehen Lastwagen mit weißen Lampen in der Senke. Vielleicht wollen sie Verwundete holen. Vielleicht auch nicht.'),
        funk('brandt', 'Wir lassen sie stehen, solange sie nicht näher kommen. Niemand schießt auf eine weiße Lampe.'),
      ] },
      { id: 'schuesse', when: { type: 'after', trigger: 'stille', seconds: 55 }, actions: [
        funk('veit', 'Artillerie von oben! Das sind nicht wir, das ist die Zweite Brigade. Sie schießt in die Senke!'),
        funk('brandt', 'Feuer einstellen! Hört mich dort oben jemand? Feuer einstellen!'),
      ] },
      { id: 'lampen-weg', when: { type: 'after', trigger: 'stille', seconds: 66 }, actions: [
        { type: 'send', tag: 'lampen', to: [60, 6] },
        funk('veit', 'Die Wagen fahren ab. Einer hat keine Lampe mehr.'),
      ] },
      { id: 'w4', when: { type: 'after', trigger: 'stille', seconds: 90 }, actions: [
        funk('veit', 'Jetzt kommen sie wieder. Alle auf einmal, und diesmal sind sie wütend.'),
        { type: 'spawn', side: 1, units: { panzer: 3, schuetzen: 2 }, at: [36, -36], order: 'angriff', to: [-42, -40] },
        { type: 'spawn', side: 1, units: { panzer: 2, sturm: 2, moerser: 1 }, at: [36, 39], order: 'angriff', to: [-42, 38] },
      ] },
      { id: 'w5', when: { type: 'time', at: 475 }, actions: [
        funk('brandt', 'Noch eine Minute. Die Ablösung ist schon auf der Straße.'),
        { type: 'spawn', side: 1, units: { panzer: 3, raketen: 2 }, at: [40, 38], order: 'angriff' },
      ] },
    ],
  },
  // Störfeld ausschalten, Lagezentrum und Fähigkeiten
  {
    id: 'stumme-nacht', title: 'Die stumme Nacht', region: 'Krähenfels', mapPos: { x: 57, y: 18 },
    teaser: 'Finde den Sender, der den Funk über dem Gebirge erstickt.',
    briefing: [
      { speaker: 'veit', text: 'Ich habe das Rauschen vom Kaltjoch angepeilt. Es kommt vom Krähenfels. Dort steht ein Relais der Thalvor-Gruppe.' },
      { speaker: 'brandt', text: 'Der Konzern fährt Züge. Seit wann stört er den Funk zweier Armeen?' },
      { speaker: 'veit', text: 'Zwei Störwagen stehen schon vor unserem Lager. In ihrer Nähe arbeitet kein Gebäude. Danach brauchst du ein Lagezentrum, dann fliegt die Aufklärung wieder.' },
    ],
    tips: [
      'Im Störfeld stehen Fabriken und Türme still. Zerstöre die Störwagen zuerst.',
      'Das Lagezentrum schaltet den Aufklärungsflug und das Trommelfeuer frei.',
      'Scharfschützen sind im Stand getarnt und sehen weit. Sie schalten Wachen aus der Ferne aus.',
    ],
    debriefing: [
      { speaker: 'veit', text: 'Das Relais hat alles mitgeschnitten, was es übertönt hat. Hören Sie bitte selbst, Herr Oberst.' },
      { speaker: 'grat', text: 'Aufzeichnung, neunter Tag. Hier Grat. Ich bitte um eine Stunde Feuerpause. Ich habe Verwundete in der Senke. Bitte kommen.' },
      { speaker: 'brandt', text: 'Er hat gefragt.' },
      { speaker: 'veit', text: 'Elf Mal. Was soll ich in den Bericht schreiben?' },
      { speaker: 'brandt', text: 'Dass wir es gehört haben. Und wann.' },
    ],
    par: 720, seed: 14, player: 'halmark', enemy: 'thalvor', start: { player: 'basis', enemy: 'keine' }, salt: 2600, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'scharf', 'spaeher', 'panzer'] },
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kaserne', at: [-54, -16] },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 0, kind: 'panzer', at: [-66, -12], count: 3 },
      { side: 0, kind: 'schuetzen', at: [-70, -14], count: 3 },
      { side: 1, kind: 'stoerer', at: [-34, 5], tag: 'stoer', order: 'posten' },
      { side: 1, kind: 'stoerer', at: [-40, -20], tag: 'stoer', order: 'posten' },
      { side: 1, kind: 'geleit', at: [-33, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [-36, -22], count: 2, order: 'posten' },
      { side: 1, kind: 'lage', at: [48, 0], tag: 'relais' },
      { side: 1, kind: 'kraftwerk', at: [58, 10], tag: 'relais' },
      { side: 1, kind: 'turm', at: [40, 10] },
      { side: 1, kind: 'turm', at: [40, -10] },
      { side: 1, kind: 'raketen', at: [42, 2], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [38, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [46, -8], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'stoer', text: 'Zerstöre die zwei Störwagen vor deinem Lager', done: { type: 'dead', tag: 'stoer' }, marker: { at: [-36, -5], r: 18 } },
      { id: 'lage', text: 'Baue ein Lagezentrum', hidden: true, done: { type: 'have', kind: 'lage', count: 1 } },
      { id: 'relais', text: 'Zerstöre das Relais auf dem Krähenfels', hidden: true, done: { type: 'dead', tag: 'relais' }, marker: { at: [50, 4], r: 14 } },
      { id: 'baender', text: 'Sichere die Bänder und halte den Krähenfels', hidden: true, done: { type: 'hold', at: [50, 4], r: 14, seconds: 30 }, marker: { at: [50, 4], r: 14 } },
      { id: 'scharf', text: 'Bilde zwei Trupps Scharfschützen aus', optional: true, hidden: true, done: { type: 'have', kind: 'scharf', count: 2 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 3 }, actions: [
        { type: 'scout', at: [-36, -5], r: 16 },
        funk('veit', 'Das Fahrzeugwerk steht still, und die Kaserne auch. Die Störwagen sind gleich östlich von dir. Nimm alles, was du hast.'),
      ] },
      { id: 'frei', when: { type: 'objective', id: 'stoer', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'lage' }, { type: 'reveal', objective: 'scharf' },
        funk('brandt', 'Endlich hört man wieder das eigene Wort. Schick das Baufahrzeug los und bau ein Lagezentrum.'),
      ] },
      { id: 'trupp1', when: { type: 'after', trigger: 'frei', seconds: 110 }, actions: [
        funk('kolb', 'Hier Kolb, Werkschutz Thalvor. Sie stehen auf Betriebsgelände. Das sage ich nur, damit es gesagt ist.'),
        { type: 'spawn', side: 1, units: { geleit: 3, schuetzen: 2 }, at: [40, 0], order: 'angriff' },
      ] },
      { id: 'geortet', when: { type: 'objective', id: 'lage', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'relais' }, { type: 'scout', at: [48, 2], r: 15 },
        funk('veit', 'Der Mast steht im Osten auf dem Krähenfels, hinter zwei Geschütztürmen. Schick einen Aufklärungsflug voraus.'),
      ] },
      { id: 'trupp2', when: { type: 'after', trigger: 'geortet', seconds: 170 }, actions: [
        funk('veit', 'Der Werkschutz umgeht uns über die Flanke. Schau nach Norden.'),
        { type: 'spawn', side: 1, units: { geleit: 3, panzer: 2 }, at: [0, -60], order: 'angriff' },
      ] },
      { id: 'mast', when: { type: 'objective', id: 'relais', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'baender' },
        funk('veit', 'Der Funk ist wieder da! Und hier unten steht ein Archiv, voller Tonbänder. Gib mir eine halbe Minute.'),
        funk('arn', 'Oberst Brandt, diese Bänder sind Eigentum der Thalvor-Gruppe. Ich rate Ihnen, sie nicht anzuhören. Es hilft niemandem mehr.'),
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 2, schuetzen: 2 }, at: [70, 14], order: 'angriff', to: [50, 4] },
      ] },
    ],
  },
  // Großangriff
  {
    id: 'dreital', title: 'Dreital', region: 'Stellwerk Dreital', mapPos: { x: 72, y: 44 },
    teaser: 'Nimm das Stellwerk, an dem alle drei Strecken zusammenlaufen.',
    briefing: [
      { speaker: 'veit', text: 'Einunddreißigster Tag. In Dreital treffen sich die Strecken aller drei Länder. Thalvors Vorstand hat Direktorin Arn abgesetzt und eine Sondertruppe geschickt. Sie nennt sich Revision.' },
      { speaker: 'brandt', text: 'Die Revision soll die Bahn abschreiben. Das heißt, sie sprengt die Weichen und das Viadukt und kassiert die Versicherung.' },
      { speaker: 'veit', text: 'Unser Minister möchte Dreital nehmen und die Strecke nach Varnholt für immer schließen.' },
      { speaker: 'brandt', text: 'Erst nehmen wir es. Über den Rest rede ich, wenn ich vor dem Hebel stehe.' },
    ],
    tips: [
      'Panzerhaubitzen brauchen ein Lagezentrum. Sie treffen Geschütztürme, ohne selbst getroffen zu werden.',
      'Trommelfeuer auf die Türme und gleich danach die Kampfpanzer hinein, so bricht die Verteidigung.',
      'Ein zweites Baufahrzeug und ein zweites Salzwerk zahlen sich hier aus.',
    ],
    debriefing: [
      { speaker: 'veit', text: 'Der Minister ist am Apparat. Er lässt fragen, ob die Weiche nach Varnholt geschlossen ist.' },
      { speaker: 'brandt', text: 'Sagen Sie ihm, sie klemmt.' },
      { speaker: 'veit', text: 'In welcher Stellung, Herr Oberst?' },
      { speaker: 'brandt', text: 'Offen.' },
    ],
    par: 900, seed: 29, player: 'halmark', enemy: 'thalvor', start: { player: 'basis', enemy: 'basis' }, salt: 3000, ai: { on: true, level: { schwer: 'normal' } },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'scharf', 'spaeher', 'panzer', 'haubitze'] },
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kaserne', at: [-54, -16] },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 0, kind: 'panzer', at: [-44, 0], count: 2 },
      { side: 0, kind: 'raketen', at: [-46, -6], count: 2 },
      { side: 1, kind: 'turm', at: [6, 12], tag: 'riegel' },
      { side: 1, kind: 'kraftwerk', at: [10, 24], tag: 'riegel' },
      { side: 1, kind: 'schuetzen', at: [-4, 10], count: 3, order: 'posten' },
      { side: 1, kind: 'raketen', at: [2, 20], count: 2, order: 'posten' },
      { side: 1, kind: 'turm', at: [46, 10] },
      { side: 1, kind: 'turm', at: [46, -10] },
      { side: 1, kind: 'turm', at: [56, 22] },
      { side: 1, kind: 'turm', at: [56, -22] },
      { side: 1, kind: 'kraftwerk', at: [80, 8], count: 2 },
      { side: 1, kind: 'raketen', at: [54, 6], count: 3, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [54, -6], count: 3, order: 'posten' },
      { side: 1, kind: 'geleit', at: [60, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [50, 0], count: 3, order: 'posten' },
    ],
    objectives: [
      { id: 'riegel', text: 'Zerstöre den Vorposten der Revision an der Strecke', done: { type: 'dead', tag: 'riegel' }, marker: { at: [6, 16], r: 12 } },
      { id: 'zentrale', text: 'Zerstöre die Kommandozentrale der Revision', done: { type: 'dead', tag: 'herz' }, marker: { at: [69, 0], r: 10 } },
      { id: 'hebel', text: 'Halte das Stellwerk, bis Veit die Weichen gestellt hat', hidden: true, done: { type: 'hold', at: [69, 0], r: 13, seconds: 30 }, marker: { at: [69, 0], r: 13 } },
      { id: 'haubitzen', text: 'Führe zwei Panzerhaubitzen zugleich ins Feld', optional: true, done: { type: 'have', kind: 'haubitze', count: 2 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 4 }, actions: [
        { type: 'scout', at: [6, 16], r: 8 },
        funk('veit', 'Die Revision hat einen Vorposten an die Strecke gesetzt. Solange er steht, sieht sie jeden unserer Schritte.'),
      ] },
      { id: 'viadukt', when: { type: 'time', at: 200 }, actions: [
        funk('veit', 'Am Viadukt Quarn wird auch gekämpft. Das ist die Zweite Brigade. Aber gegen wen?'),
        funk('brandt', 'Gegen einen Konvoiführer, der dort nichts zu suchen hat. Ich habe ihm unsere Karte geschickt.'),
      ] },
      { id: 'grat', when: { type: 'any', of: [{ type: 'objective', id: 'riegel', status: 'erfuellt' }, { type: 'time', at: 420 }] }, actions: [
        funk('grat', 'Hier Grat. Ich stehe am Betriebshof, eine Meile südlich von Ihnen. Diesmal hören Sie mich hoffentlich.'),
        funk('brandt', 'Laut und deutlich, Major. Es tut mir leid, dass es so lange gedauert hat.'),
        funk('grat', 'Drei Kampfpanzer kann ich entbehren. Ich möchte sie zurück.'),
        { type: 'spawn', side: 0, units: { panzer: 3 }, at: [-44, 40] },
      ] },
      { id: 'reserve', when: { type: 'objective', id: 'riegel', status: 'erfuellt' }, actions: [
        funk('arn', 'Hier Arn. Ich habe dort nichts mehr zu befehlen, aber ich kenne den Dienstplan. Die Reserve steht im Pass vor dem Stellwerk. Seien Sie vorsichtig.'),
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 2, raketen: 1 }, at: [38, -8], order: 'posten' },
      ] },
      { id: 'ausfall', when: { type: 'time', at: 540 }, actions: [
        funk('veit', 'Ausfall aus Dreital! Sie kommen über beide Flanken.'),
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 2 }, at: [6, -56], order: 'angriff' },
        { type: 'spawn', side: 1, units: { panzer: 2, raketen: 1 }, at: [6, 56], order: 'angriff' },
      ] },
      { id: 'gefallen', when: { type: 'objective', id: 'zentrale', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'hebel' },
        funk('veit', 'Ich bin im Stellwerk! Es gibt vierzig Hebel, und keiner ist beschriftet. Gib mir eine halbe Minute.'),
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 3 }, at: [72, 22], order: 'angriff', to: [69, 0] },
      ] },
    ],
  },
];
