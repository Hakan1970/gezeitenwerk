import { funk } from './funk';
import type { MissionDef } from './types';

/** Thalvor: Direktorin Arn hält den Fahrplan ein, bis Kolb fragt, was er kostet */
export const THALVOR: MissionDef[] = [
  // Basisaufbau, Einführung des Baufahrzeugs
  {
    id: 'strecke-frei', title: 'Strecke frei', region: 'Umladebahnhof Lohe', mapPos: { x: 20, y: 80 },
    teaser: 'Errichte ein Depot und räume die Sperren von der Bahnlinie.',
    briefing: [
      { speaker: 'arn', text: 'Der Vorabend. Varnholts Grenztruppen haben zwei unserer Züge festgesetzt, bis wir ihre Lüfter liefern. Die Lüfter sind auf Zug 904. Der kommt hier aber nicht durch, weil sie das Gleis blockieren.' },
      { speaker: 'kolb', text: 'Sie halten die Züge fest, bis der Zug kommt, den sie nicht durchlassen. Ich wollte es nur einmal laut sagen.' },
      { speaker: 'arn', text: 'Bauen Sie ein Depot auf, Kolb. Dann räumen Sie die Sperren weg. Ich habe einen Fahrplan einzuhalten.' },
    ],
    tips: [
      'Wähle das Baufahrzeug aus, dann ein Gebäude und dann den Bauplatz. Es fährt selbst hin und baut.',
      'Geleitwagen sind schnell und stark gegen Trupps, halten aber wenig aus. Fahr mit mehreren.',
      'Das Fahrzeugwerk braucht viel Strom. Baue ein zweites Kraftwerk dazu.',
    ],
    debriefing: [
      { speaker: 'kolb', text: 'Die Strecke ist frei. Zug 904 ist durch, zwölf Lüfter, planmäßig. In zwei Stunden ist er in Varnholt.' },
      { speaker: 'arn', text: 'Nein. Varnholt hat drei Jahre lang keine Fracht bezahlt. Ich habe das Signal am Haltepunkt 47 auf Rot stellen lassen.' },
      { speaker: 'kolb', text: 'Das ist kein Bahnhof, Frau Direktorin. Das ist eine Salzpfanne zwischen zwei Armeen.' },
      { speaker: 'arn', text: 'Es ist ein Signal, Kolb. Sobald das Geld da ist, wird es grün.' },
    ],
    par: 480, seed: 12, player: 'thalvor', enemy: 'varnholt', start: { player: 'basis', enemy: 'keine' }, salt: 1200, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik'], units: ['bauwagen', 'laster', 'schuetzen', 'geleit'] },
    place: [
      { side: 1, kind: 'schuetzen', at: [-2, 16], count: 2, tag: 'sperre1', order: 'posten' },
      { side: 1, kind: 'pioniere', at: [4, 22], count: 1, tag: 'sperre1', order: 'posten' },
      { side: 1, kind: 'kaserne', at: [8, -40], tag: 'sperre2' },
      { side: 1, kind: 'schuetzen', at: [-2, -34], count: 3, tag: 'sperre2', order: 'posten' },
      { side: 1, kind: 'raketen', at: [4, -46], count: 1, tag: 'sperre2', order: 'posten' },
    ],
    objectives: [
      { id: 'kaserne', text: 'Baue mit dem Baufahrzeug eine Kaserne', done: { type: 'have', kind: 'kaserne', count: 1 } },
      { id: 'fabrik', text: 'Baue ein Fahrzeugwerk', hidden: true, done: { type: 'have', kind: 'fabrik', count: 1 } },
      { id: 'geleit', text: 'Stelle vier Geleitwagen in Dienst', hidden: true, done: { type: 'have', kind: 'geleit', count: 4 } },
      { id: 'sperre1', text: 'Räume die erste Sperre am Gleis', hidden: true, done: { type: 'dead', tag: 'sperre1' }, marker: { at: [0, 18], r: 11 } },
      { id: 'sperre2', text: 'Räume die Hauptsperre samt Kaserne', hidden: true, done: { type: 'dead', tag: 'sperre2' }, marker: { at: [4, -40], r: 13 } },
      { id: 'puenktlich', text: 'Räume die erste Sperre in sechs Minuten', optional: true, hidden: true, done: { type: 'objective', id: 'sperre1', status: 'erfuellt' }, fail: { type: 'time', at: 360 }, clock: 360 },
      { id: 'vorrat', text: 'Liefere 1.800 Salz ab', optional: true, done: { type: 'mined', amount: 1800 } },
    ],
    triggers: [
      { id: 'hallo', when: { type: 'time', at: 3 }, actions: [
        funk('kolb', 'Neben der Zentrale stehen zwei Baufahrzeuge. Eines auswählen, Kaserne auswählen, Platz zeigen. Den Rest kann der Fahrer allein.'),
      ] },
      { id: 'erinnerung', when: { type: 'time', at: 60 }, actions: [
        funk('kolb', 'Gebaut wird nur, solange das Fahrzeug daneben steht. Schickst du es weg, wartet der Rohbau. Fortsetzen geht jederzeit.'),
      ] },
      { id: 'weiter', when: { type: 'objective', id: 'kaserne', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'fabrik' },
        funk('kolb', 'Nun ein Fahrzeugwerk. Achte auf den Strom, sonst wird alles langsam. Ein zweites Kraftwerk schadet nie.'),
      ] },
      { id: 'werk', when: { type: 'objective', id: 'fabrik', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'geleit' },
        funk('kolb', 'Zwei Geleitwagen haben wir, vier brauchen wir. Die fahren fast doppelt so schnell wie ein Kampfpanzer und sind genauso stolz darauf.'),
      ] },
      { id: 'raus', when: { type: 'objective', id: 'geleit', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'sperre1' }, { type: 'reveal', objective: 'puenktlich' }, { type: 'scout', at: [0, 18], r: 10 },
        funk('arn', 'Die erste Sperre liegt hinter dem Pass auf dem Gleis. Zug 904 wartet bereits, und ich warte ungern.'),
      ] },
      { id: 'tausch', when: { type: 'objective', id: 'sperre1', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'sperre2' }, { type: 'scout', at: [4, -40], r: 11 },
        funk('hedda', 'Hier Rusk, Grube Tiefenrod. Wer schießt da auf meine Pioniere? Die sollten das Gleis gerade freiräumen.'),
        funk('kolb', 'Das hätte ich gern vor fünf Minuten gewusst.'),
        funk('arn', 'Die Hauptsperre steht noch, weiter nördlich am Gleis. Weiter, Kolb.'),
      ] },
      { id: 'gegenzug', when: { type: 'after', trigger: 'tausch', seconds: 25 }, actions: [
        { type: 'spawn', side: 1, units: { schuetzen: 2, panzer: 1 }, at: [42, -13], order: 'angriff' },
        funk('kolb', 'Ein Kampfpanzer mit Begleitung fährt auf das Depot zu. Holt die Geleitwagen zurück oder stellt Trupps davor.'),
      ] },
    ],
  },
  // Konvoi
  {
    id: 'unter-dem-joch', title: 'Unter dem Joch', region: 'Talstraße am Kaltjoch', mapPos: { x: 43, y: 50 },
    teaser: 'Führe einen Konvoi unbemerkt zwischen zwei Armeen hindurch.',
    briefing: [
      { speaker: 'arn', text: 'Neunter Tag. Halmark und Varnholt schlagen sich um das Kaltjoch. Darunter liegt unsere Talstraße, und auf ihr stehen vier Laster mit den Lohngeldern der ganzen Strecke.' },
      { speaker: 'kolb', text: 'Zweitausend Eisenbahner ohne Lohn sind schlimmer als zwei Armeen. Wir fahren also heute Nacht.' },
      { speaker: 'arn', text: 'Das Relais am Krähenfels stört für vierzig Minuten jeden Funk im Gebirge. Niemand wird Sie melden. Ihr Störwagen macht die Geschütztürme an der Straße blind.' },
    ],
    tips: [
      'Der Störwagen legt Geschütztürme in seiner Nähe lahm. Fahr ihn mit der Spitze, aber nie allein.',
      'Halte die Laster hinter der Truppe und hole sie in Etappen nach.',
      'Während der Rast kannst du deine Fahrzeuge reparieren. Nutze die Zeit.',
    ],
    debriefing: [
      { speaker: 'arn', text: 'Drei Laster hätten genügt. Der Vorstand ist sehr zufrieden mit Ihnen, Kolb.' },
      { speaker: 'kolb', text: 'Mein Funker hat mitgehört, was wir übertönt haben. Da oben hat einer um eine Feuerpause gebeten. Für Verwundete. Elf Mal.' },
      { speaker: 'arn', text: 'Das konnte niemand wissen.' },
      { speaker: 'kolb', text: 'Doch, Frau Direktorin. Wir. Als Einzige.' },
    ],
    par: 330, seed: 22, player: 'thalvor', enemy: 'varnholt', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    allowed: { buildings: [], units: [] },
    place: [
      { side: 0, kind: 'laster', at: [0, -94], count: 4, tag: 'lohn' },
      { side: 0, kind: 'stoerer', at: [0, -86], count: 1 },
      { side: 0, kind: 'geleit', at: [0, -74], count: 4 },
      { side: 0, kind: 'panzer', at: [4, -80], count: 3 },
      { side: 0, kind: 'raketen', at: [-4, -80], count: 2 },
      { side: 0, kind: 'schuetzen', at: [-4, -74], count: 3 },
      { side: 0, kind: 'pioniere', at: [4, -88], count: 2 },
      { side: 1, kind: 'schuetzen', at: [2, -42], count: 2, order: 'posten' },
      { side: 1, kind: 'moerser', at: [8, -34], count: 1, order: 'posten' },
      { side: 1, kind: 'turm', at: [6, 40] },
      { side: 1, kind: 'turm', at: [-6, 50] },
      { side: 1, kind: 'kraftwerk', at: [16, 56] },
      { side: 1, kind: 'kraftwerk', at: [16, 46] },
      { side: 1, kind: 'schuetzen', at: [2, 46], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [8, 52], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'rast', text: 'Bringe drei Laster zur Ausweiche und lass die Kolonnen vorbei', done: { type: 'all', of: [{ type: 'inZone', at: [0, 0], r: 13, count: 3, tag: 'lohn' }, { type: 'after', trigger: 'angekommen', seconds: 60 }] }, fail: { type: 'dead', tag: 'lohn', count: 2 }, marker: { at: [0, 0], r: 13 } },
      { id: 'ziel', text: 'Bringe drei Laster zum Tunnelbahnhof', hidden: true, done: { type: 'inZone', at: [0, 90], r: 13, count: 3, tag: 'lohn' }, fail: { type: 'dead', tag: 'lohn', count: 2 }, marker: { at: [0, 90], r: 13 } },
      { id: 'alle', text: 'Verliere keinen Laster', optional: true, done: { type: 'objective', id: 'ziel', status: 'erfuellt' }, fail: { type: 'dead', tag: 'lohn', count: 1 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 3 }, actions: [
        funk('kolb', 'Licht aus, Störmast an. Die Geleitwagen fahren vor, die Laster bleiben hinten. Erster Halt ist die Ausweiche in der Mitte des Tals.'),
      ] },
      { id: 'angekommen', when: { type: 'inZone', at: [0, 0], r: 13, count: 3, tag: 'lohn' }, actions: [
        funk('kolb', 'Motoren aus. Über uns zieht Varnholt gerade vom Pass ab, da will ich nicht dazwischen. Eine Minute warten wir.'),
      ] },
      { id: 'entdeckt', when: { type: 'after', trigger: 'angekommen', seconds: 18 }, actions: [
        funk('kolb', 'Eine Nachhut hat uns gesehen. Die halten uns für Halmark. Laster in die Mitte!'),
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 2 }, at: [34, -36], order: 'angriff', to: [0, 0] },
      ] },
      { id: 'lampen', when: { type: 'after', trigger: 'angekommen', seconds: 44 }, actions: [
        funk('kolb', 'Oben am Hang fahren Wagen mit weißen Lampen. Mein Funker sagt, da ruft jemand auf der offenen Frequenz. Er versteht nur kein Wort.'),
        funk('arn', 'Das Relais bleibt an, bis Sie durch sind. So ist es vereinbart.'),
      ] },
      { id: 'weiter', when: { type: 'objective', id: 'rast', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'ziel' }, { type: 'scout', at: [2, 46], r: 9 },
        { type: 'spawn', side: 1, units: { panzer: 1, schuetzen: 2 }, at: [0, -92], order: 'angriff' },
        funk('kolb', 'Weiter. Vor dem Tunnel stehen zwei Geschütztürme. Bringt den Störwagen heran, dann schlafen sie.'),
      ] },
      { id: 'umweg', when: { type: 'after', trigger: 'weiter', seconds: 50 }, actions: [
        funk('kolb', 'Noch eine Kolonne, von Osten. Heute Nacht ist wirklich jeder unterwegs.'),
        { type: 'spawn', side: 1, units: { panzer: 2, raketen: 1 }, at: [34, 39], order: 'angriff' },
      ] },
    ],
  },
  // Nachtangriff ohne Basis, Fähigkeiten aus einem Feld-Lagezentrum
  {
    id: 'kraehenfels', title: 'Das Archiv', region: 'Archiv am Krähenfels', mapPos: { x: 66, y: 28 },
    teaser: 'Dringe nachts mit einem kleinen Trupp in das verlorene Relais ein.',
    briefing: [
      { speaker: 'arn', text: 'Halmark hat das Relais am Krähenfels genommen. Dort lagern unsere Bänder und die Frachtpapiere von Zug 904. Beides darf es morgen nicht mehr geben.' },
      { speaker: 'kolb', text: 'In Tiefenrod habe ich vor einer Grube gestanden, die angeblich geräumt war. Darum frage ich jetzt vorher. Was steht in den Papieren?' },
      { speaker: 'arn', text: 'Dass Varnholt bezahlt hat. Um sechs Uhr zehn. Das Signal stand seit sechs Uhr auf Rot, und für eine Rücknahme gab es kein Formular.' },
      { speaker: 'kolb', text: 'Ich nehme Saboteure mit. Unser Lagezentrum steht dort, wo vorher Halmarks Lager war. Da sucht uns niemand.' },
    ],
    tips: [
      'Es gibt keine Basis und keine Verstärkung aus der Kaserne. Gib auf jeden Trupp acht.',
      'Ohne Strom schweigen die Geschütztürme. Musst du sie früher ausschalten, hilft die Funkstörung für fünfzehn Sekunden.',
      'Der Nachschubkonvoi bringt zwei Geleitwagen zu deinem Lagezentrum.',
    ],
    debriefing: [
      { speaker: 'arn', text: 'Sie melden, das Archiv sei vernichtet.' },
      { speaker: 'kolb', text: 'Das Gebäude, ja. Die Bänder hatte Halmark schon. Und der Frachtbrief ist mir in einen Umschlag gefallen und mit der Post gegangen. Nach Tiefenrod.' },
      { speaker: 'arn', text: 'Wissen Sie, was der Vorstand jetzt tun wird?' },
      { speaker: 'kolb', text: 'Ja. Und Sie wissen es auch. Die Frage ist, auf welcher Seite des Signals wir dann stehen.' },
    ],
    par: 360, seed: 14, player: 'thalvor', enemy: 'halmark', start: { player: 'keine', enemy: 'keine' }, salt: 1000, ai: { on: false },
    allowed: { buildings: ['lage'], units: [] },
    place: [
      { side: 0, kind: 'lage', at: [-68, 0], tag: 'zelt' },
      { side: 0, kind: 'kraftwerk', at: [-76, 6] },
      { side: 0, kind: 'saboteure', at: [-56, 0], count: 4, tag: 'trupp' },
      { side: 0, kind: 'geleit', at: [-54, 6], count: 3, tag: 'trupp' },
      { side: 0, kind: 'raketen', at: [-58, -6], count: 2, tag: 'trupp' },
      { side: 0, kind: 'stoerer', at: [-62, 4], count: 1 },
      { side: 0, kind: 'pioniere', at: [-62, -4], count: 1 },
      { side: 1, kind: 'schuetzen', at: [-16, 34], count: 2, order: 'posten' },
      { side: 1, kind: 'spaeher', at: [-12, -34], count: 2, order: 'posten' },
      { side: 1, kind: 'kraftwerk', at: [6, 44], tag: 'licht' },
      { side: 1, kind: 'schuetzen', at: [0, 40], count: 3, order: 'posten' },
      { side: 1, kind: 'turm', at: [42, 10] },
      { side: 1, kind: 'turm', at: [42, -10] },
      { side: 1, kind: 'lage', at: [58, 0], tag: 'archiv' },
      { side: 1, kind: 'kaserne', at: [58, -14], tag: 'archiv' },
      { side: 1, kind: 'panzer', at: [38, 24], count: 1, order: 'posten' },
      { side: 1, kind: 'spaeher', at: [38, -26], count: 1, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [48, 0], count: 3, order: 'posten' },
      { side: 1, kind: 'scharf', at: [50, 8], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'licht', text: 'Zerstöre das Kraftwerk der Scheinwerfer', done: { type: 'dead', tag: 'licht' }, marker: { at: [6, 44], r: 10 } },
      { id: 'archiv', text: 'Zerstöre das Archiv und die Wache im Relais', hidden: true, done: { type: 'dead', tag: 'archiv' }, marker: { at: [58, -4], r: 13 } },
      { id: 'zurueck', text: 'Bringe den Frachtbrief zum Treffpunkt am nördlichen Ende der Strecke', hidden: true, done: { type: 'inZone', at: [0, -88], r: 13, count: 1 }, marker: { at: [0, -88], r: 13 } },
      { id: 'leise', text: 'Verliere höchstens drei Trupps', optional: true, done: { type: 'objective', id: 'zurueck', status: 'erfuellt' }, fail: { type: 'dead', tag: 'trupp', count: 4 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 3 }, actions: [
        { type: 'scout', at: [6, 44], r: 8 },
        funk('kolb', 'Zuerst das Licht. Das Kraftwerk steht unten am Gleis, hinter dem südlichen Pass. Ohne Strom sind auch die Geschütztürme nur Möbel.'),
      ] },
      { id: 'dunkel', when: { type: 'objective', id: 'licht', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'archiv' }, { type: 'scout', at: [58, -4], r: 9 },
        { type: 'spawn', side: 0, units: { saboteure: 2 }, at: [2, 54], tag: 'trupp' },
        funk('kolb', 'Dunkel. Der zweite Trupp hat am Gleis gewartet und kommt mit. Jetzt zum Relais. Wer stehen bleibt, wird nicht gesehen. Wer rennt, schon.'),
      ] },
      { id: 'alarm', when: { type: 'after', trigger: 'dunkel', seconds: 40 }, actions: [
        funk('veit', 'Hier Krähenfels. Der Strom ist weg, und niemand hat ihn bestellt. Streife raus!'),
        { type: 'spawn', side: 1, units: { spaeher: 2, schuetzen: 1 }, at: [62, 14], order: 'angriff', to: [6, 40] },
      ] },
      { id: 'papiere', when: { type: 'objective', id: 'archiv', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'zurueck' },
        funk('kolb', 'Das Archiv brennt. Ich habe vorher einen Umschlag herausgeholt. Fragt nicht, das steht dann nämlich nicht im Protokoll.'),
        funk('veit', 'Sie sind im Relais! Alle Straßen nach Westen dichtmachen!'),
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 2 }, at: [-18, 36], order: 'posten' },
        funk('kolb', 'Der Rückweg ist zu. Neuer Treffpunkt ist das nördliche Ende der Strecke. Den Weg kennen nur Eisenbahner und Ziegen.'),
      ] },
      { id: 'jagd', when: { type: 'after', trigger: 'papiere', seconds: 15 }, actions: [
        { type: 'spawn', side: 1, units: { spaeher: 3, schuetzen: 1 }, at: [72, 12], order: 'angriff' },
      ] },
    ],
  },
  // Großangriff mit Uhr
  {
    id: 'viadukt', title: 'Das Viadukt', region: 'Viadukt Quarn', mapPos: { x: 58, y: 62 },
    teaser: 'Rette das Viadukt, damit Zug 904 ans Ziel kommt.',
    briefing: [
      { speaker: 'arn', text: 'Einunddreißigster Tag. Der Vorstand hat mich entlassen und will die Bahn sprengen lassen. In Dreital kümmern sich Brandt und Grat darum. Uns bleibt das Viadukt Quarn.' },
      { speaker: 'kolb', text: 'Dort wartet nicht die Revision, sondern Halmarks Zweite Brigade. Ihr Minister meint, ein Pass ohne Brücke muss nicht bewacht werden.' },
      { speaker: 'arn', text: 'Ihre Sprengtrupps sind schon an der Arbeit. In zehn Minuten sind die Ladungen scharf. Ich habe den Zug damals angehalten, Kolb. Heute lassen wir ihn durch.' },
    ],
    tips: [
      'Kümmere dich zuerst um die Sprengtrupps. Die Zeit läuft sofort.',
      'Funkstörung legt die weitreichenden Geschütztürme aus Halmark still. Störwagen tun das dauerhaft.',
      'Baue Geschütztürme am Viadukt, bevor der Zug kommt.',
    ],
    debriefing: [
      { speaker: 'kolb', text: 'Zug 904, Meldung vom Führerstand. Acht Lüfter, dreißig Tage Verspätung. Auf der anderen Seite stehen Leute am Gleis und winken.' },
      { speaker: 'arn', text: 'Tragen Sie es bitte in den Fahrplan ein.' },
      { speaker: 'kolb', text: 'Als was?' },
      { speaker: 'arn', text: 'Als angekommen.' },
    ],
    par: 1080, seed: 48, player: 'thalvor', enemy: 'halmark', start: { player: 'basis', enemy: 'basis' }, salt: 3000, ai: { on: true, level: { schwer: 'normal' } },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'saboteure', 'geleit', 'panzer', 'stoerer'] },
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kaserne', at: [-54, -16] },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 0, kind: 'panzer', at: [-44, 0], count: 3 },
      { side: 0, kind: 'geleit', at: [-42, 6], count: 2 },
      { side: 0, kind: 'raketen', at: [-46, -6], count: 2 },
      { side: 1, kind: 'pioniere', at: [2, 32], count: 2, tag: 'spreng2', order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [-4, 28], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [4, 38], count: 1, order: 'posten' },
      { side: 1, kind: 'pioniere', at: [0, -34], count: 2, tag: 'spreng1', order: 'posten' },
      { side: 1, kind: 'panzer', at: [0, -28], count: 2, order: 'posten' },
      { side: 1, kind: 'turm', at: [46, 10] },
      { side: 1, kind: 'turm', at: [46, -10] },
      { side: 1, kind: 'kraftwerk', at: [80, 8], count: 2 },
      { side: 1, kind: 'turm', at: [58, -20] },
      { side: 1, kind: 'turm', at: [58, 20] },
      { side: 1, kind: 'schuetzen', at: [48, 0], count: 3, order: 'posten' },
      { side: 1, kind: 'haubitze', at: [60, -6], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [52, 4], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'spreng1', text: 'Schalte die zwei Sprengtrupps am nördlichen Pfeiler aus', done: { type: 'dead', tag: 'spreng1' }, fail: { type: 'time', at: 600 }, clock: 600, marker: { at: [0, -34], r: 11 } },
      { id: 'spreng2', text: 'Schalte die zwei Sprengtrupps am südlichen Pfeiler aus', done: { type: 'dead', tag: 'spreng2' }, fail: { type: 'time', at: 600 }, clock: 600, marker: { at: [2, 32], r: 11 } },
      { id: 'zug', text: 'Halte das Viadukt frei, bis Zug 904 darüber ist', hidden: true, done: { type: 'hold', at: [0, 0], r: 14, seconds: 45 }, marker: { at: [0, 0], r: 14 } },
      { id: 'brigade', text: 'Zerstöre die Kommandozentrale der Zweiten Brigade', hidden: true, done: { type: 'dead', tag: 'herz' }, marker: { at: [69, 0], r: 10 } },
      { id: 'stoerer', text: 'Setze zwei Störwagen zugleich ein', optional: true, done: { type: 'have', kind: 'stoerer', count: 2 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 4 }, actions: [
        { type: 'scout', at: [2, 32], r: 9 }, { type: 'scout', at: [0, -34], r: 9 },
        funk('kolb', 'Je zwei Sprengtrupps arbeiten nördlich und südlich an den Pfeilern. Vier insgesamt. Danach darf es gern ruhiger werden.'),
      ] },
      { id: 'karte', when: { type: 'time', at: 210 }, actions: [
        funk('brandt', 'Hier Brandt, Halmark. Die Zweite Brigade untersteht mir nicht, sonst stünde sie nicht dort. Ich schicke Ihnen eine Karte.'),
        { type: 'scout', at: [69, 0], r: 10 }, { type: 'scout', at: [46, 0], r: 12 },
        funk('kolb', 'Ein Oberst aus Halmark verrät uns die eigene Stellung. Jetzt glaube ich, dass der Krieg aufhört.'),
      ] },
      { id: 'warnung', when: { type: 'time', at: 480 }, actions: [
        funk('arn', 'Noch zwei Minuten bis zur Zündung, falls dort noch jemand arbeitet.'),
      ] },
      { id: 'zug-kommt', when: { type: 'all', of: [{ type: 'objective', id: 'spreng1', status: 'erfuellt' }, { type: 'objective', id: 'spreng2', status: 'erfuellt' }] }, actions: [
        { type: 'reveal', objective: 'zug' },
        funk('hedda', 'Hier Rusk auf Lok 904. Ich habe acht Lüfter und keine Bremsen, die den Namen verdienen. Ist die Brücke frei?'),
        funk('kolb', 'Sie ist frei, wenn Sie da sind. Alle Mann an das Viadukt!'),
        { type: 'spawn', side: 1, units: { panzer: 2, spaeher: 2, schuetzen: 2 }, at: [40, -12], order: 'angriff', to: [0, 0] },
      ] },
      { id: 'durch', when: { type: 'objective', id: 'zug', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'brigade' },
        funk('hedda', 'Drüben! Wir sind drüben! Grüßen Sie Ihre Direktorin.'),
        funk('arn', 'Danke. Kolb, die Brigade wird es wieder versuchen, solange ihr Stab dort steht. Beenden Sie das bitte.'),
        { type: 'spawn', side: 0, units: { panzer: 2, saboteure: 2 }, at: [-50, 20] },
      ] },
    ],
  },
];
