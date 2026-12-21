import { funk } from './funk';
import type { MissionDef } from './types';

/** Kapitel 2: das brüchige Bündnis mit Varnholt gegen Thalvor */
export const CHAPTER2: MissionDef[] = [
  // Eroberung mehrerer Punkte
  {
    id: 'relaiskette', title: 'Falsch verbunden', region: 'Möwengrund', mapPos: { x: 60, y: 74 },
    teaser: 'Übernimm drei Funkrelais, bevor Thalvor die Frequenzen wechselt.',
    briefing: [
      { speaker: 'veit', text: 'Drei Relais verbinden Thalvors Posten mit dem Sperrwerk. Wer sie hat, hört jedes Wort mit.' },
      { speaker: 'grat', text: 'Meine Leute sichern deinen Rücken. Erwarte keine Umarmung. Vor einer Woche haben wir noch auf euch geschossen.' },
      { speaker: 'brandt', text: 'Ab heute rollt bei uns die Panzerhaubitze vom Band. Major Grat war so frei, die Pläne liegen zu lassen.' },
    ],
    tips: [
      'Ein Relais gehört dir, wenn du 25 Sekunden ungestört danebenstehst.',
      'Alle Geschütztürme hängen an zwei Gezeitenkraftwerken hinter dem Ostrelais. Ohne Strom schweigen sie.',
      'Panzerhaubitzen treffen Geschütztürme, ohne selbst getroffen zu werden.',
    ],
    debriefing: [
      { speaker: 'veit', text: 'Wir hören mit. Die reden dort von Restlaufzeiten. Gemeint sind Halmark und Varnholt.' },
      { speaker: 'arn', text: 'Wer an fremden Türen lauscht, hört selten etwas Schönes. Guten Abend, Leutnant.' },
    ],
    par: 720, seed: 41, enemy: 'thalvor', start: { player: 'basis', enemy: 'keine' }, salt: 1500, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'turm'], units: ['laster', 'schuetzen', 'raketen', 'pioniere', 'spaeher', 'panzer', 'haubitze'] },
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 0, kind: 'panzer', at: [-44, 0], count: 2 },
      { side: 0, kind: 'schuetzen', at: [-46, -6], count: 2 },
      { side: 1, kind: 'kraftwerk', at: [68, 8], tag: 'strom' },
      { side: 1, kind: 'kraftwerk', at: [68, -8], tag: 'strom' },
      { side: 1, kind: 'turm', at: [6, -88] },
      { side: 1, kind: 'schuetzen', at: [-6, -86], count: 3, order: 'posten' },
      { side: 1, kind: 'raketen', at: [0, -80], count: 1, order: 'posten' },
      { side: 1, kind: 'turm', at: [6, 88] },
      { side: 1, kind: 'schuetzen', at: [-6, 84], count: 2, order: 'posten' },
      { side: 1, kind: 'spaeher', at: [-10, 80], count: 2, order: 'posten' },
      { side: 1, kind: 'turm', at: [50, 8] },
      { side: 1, kind: 'turm', at: [50, -8] },
      { side: 1, kind: 'panzer', at: [44, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [54, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [48, 0], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'relais1', text: 'Übernimm das Nordrelais', done: { type: 'hold', at: [-2, -86], r: 11, seconds: 25 }, marker: { at: [-2, -86], r: 11 } },
      { id: 'relais2', text: 'Übernimm das Südrelais', done: { type: 'hold', at: [-2, 86], r: 11, seconds: 25 }, marker: { at: [-2, 86], r: 11 } },
      { id: 'relais3', text: 'Übernimm das Ostrelais', done: { type: 'hold', at: [50, 0], r: 11, seconds: 25 }, marker: { at: [50, 0], r: 11 } },
      { id: 'kolonne', text: 'Zerschlage die Kolonne vor deiner Basis', optional: true, hidden: true, done: { type: 'dead', tag: 'kolonne' } },
      { id: 'strom', text: 'Zerstöre die beiden Gezeitenkraftwerke im Osten', optional: true, done: { type: 'dead', tag: 'strom' }, marker: { at: [68, 0], r: 14 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 4 }, actions: [
        funk('veit', 'Zwei Relais stehen außen auf den Inseln, eines im Osten vor Thalvors Lager. Fang außen an.'),
        { type: 'scout', at: [-2, -86], r: 8 }, { type: 'scout', at: [-2, 86], r: 8 },
      ] },
      { id: 'streife', when: { type: 'time', at: 150 }, actions: [
        funk('veit', 'Eine Streife kommt durchs Wasser. Deren Fahrzeuge schwimmen, ich bin ein bisschen neidisch.'),
        { type: 'spawn', side: 1, units: { spaeher: 2, panzer: 2 }, at: [40, 0], order: 'angriff' },
      ] },
      { id: 'erstes', when: { type: 'any', of: [{ type: 'objective', id: 'relais1', status: 'erfuellt' }, { type: 'objective', id: 'relais2', status: 'erfuellt' }] }, actions: [
        funk('arn', 'Eines unserer Relais meldet einen neuen Besitzer. Ich lasse das korrigieren.'),
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 3 }, at: [66, 0], order: 'angriff' },
      ] },
      { id: 'zweites', when: { type: 'any', of: [{ type: 'all', of: [{ type: 'objective', id: 'relais1', status: 'erfuellt' }, { type: 'objective', id: 'relais2', status: 'erfuellt' }] }, { type: 'all', of: [{ type: 'objective', id: 'relais1', status: 'erfuellt' }, { type: 'objective', id: 'relais3', status: 'erfuellt' }] }, { type: 'all', of: [{ type: 'objective', id: 'relais2', status: 'erfuellt' }, { type: 'objective', id: 'relais3', status: 'erfuellt' }] }] }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 4, raketen: 2, spaeher: 3 }, at: [0, 26], tag: 'kolonne', order: 'angriff' },
        { type: 'reveal', objective: 'kolonne' },
        funk('veit', 'Erster Mitschnitt, und er handelt von uns! Eine Kolonne fährt auf deine Basis zu.'),
        funk('grat', 'Den Rücken wollten wir sichern, ich weiß. Meine Leute stecken im Schlick. Halte durch.'),
      ] },
    ],
  },
  // Rettung eingeschlossener Truppen
  {
    id: 'grube-sieben', title: 'Grube Sieben', region: 'Tiefer Koog', mapPos: { x: 76, y: 86 },
    teaser: 'Hol Grats eingeschlossenen Trupp aus einer absaufenden Grube.',
    briefing: [
      { speaker: 'grat', text: 'Sieben Trupps halten Grube Sieben. Thalvor steht davor, das Wasser dahinter. Ich komme nicht durch. Du schon.' },
      { speaker: 'brandt', text: 'Es gibt keine Basis und keinen Nachschub. Nimm die schnelle Kolonne, brich den Ring auf und bring sie heraus.' },
      { speaker: 'veit', text: 'Und bitte zügig. Thalvor rückt mit jeder Minute näher an den Schacht.' },
    ],
    tips: [
      'Du führst von Anfang an beide Gruppen. Lass die Eingeschlossenen zusammen und auf der Stelle.',
      'Pioniere versorgen auch verwundete Trupps.',
      'Such den Ring dort zu brechen, wo wenig Fahrzeuge stehen.',
    ],
    debriefing: [
      { speaker: 'grat', text: 'Sie sind zurück. Die Messbücher auch. Einer hat sogar die Grubenlampe mitgebracht. Ich schulde dir etwas. Sag es nicht weiter.' },
      { speaker: 'brandt', text: 'Zum ersten Mal haben beide Seiten auf derselben Frequenz gelacht. Das steht nicht im Bericht, aber es war so.' },
    ],
    par: 420, seed: 47, enemy: 'thalvor', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    allowed: { buildings: [], units: [] },
    place: [
      { side: 0, kind: 'panzer', at: [-60, 0], count: 4, tag: 'entsatz' },
      { side: 0, kind: 'spaeher', at: [-54, 4], count: 3, tag: 'entsatz' },
      { side: 0, kind: 'schuetzen', at: [-58, -6], count: 3, tag: 'entsatz' },
      { side: 0, kind: 'raketen', at: [-62, -4], count: 2, tag: 'entsatz' },
      { side: 0, kind: 'pioniere', at: [-66, 0], count: 2 },
      { side: 0, kind: 'schuetzen', at: [6, 88], count: 5, tag: 'grube', order: 'posten' },
      { side: 0, kind: 'raketen', at: [8, 92], count: 2, tag: 'grube', order: 'posten' },
      { side: 1, kind: 'spaeher', at: [-36, 40], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [-32, 44], count: 3, order: 'posten' },
      { side: 1, kind: 'panzer', at: [-32, 62], count: 3, order: 'posten' },
      { side: 1, kind: 'raketen', at: [-28, 60], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [40, 56], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'ring', text: 'Schlag dich mit drei Einheiten zur Grube durch', done: { type: 'inZone', at: [6, 88], r: 14, count: 3, tag: 'entsatz' }, fail: { type: 'any', of: [{ type: 'dead', tag: 'grube', count: 5 }, { type: 'dead', tag: 'entsatz', count: 10 }] }, marker: { at: [6, 88], r: 14 } },
      { id: 'aufzug', text: 'Halte den Schacht, bis der Aufzug die Papiere oben hat', hidden: true, done: { type: 'after', trigger: 'da', seconds: 90 }, fail: { type: 'dead', tag: 'grube', count: 5 }, marker: { at: [6, 88], r: 14 } },
      { id: 'heraus', text: 'Bring drei Trupps aus der Grube zum Hubwerk', hidden: true, done: { type: 'inZone', at: [66, 0], r: 13, count: 3, tag: 'grube' }, fail: { type: 'dead', tag: 'grube', count: 5 }, marker: { at: [66, 0], r: 13 } },
      { id: 'alle', text: 'Verliere höchstens einen Trupp aus der Grube', optional: true, done: { type: 'objective', id: 'heraus', status: 'erfuellt' }, fail: { type: 'dead', tag: 'grube', count: 2 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 3 }, actions: [funk('grat', 'Grube Sieben, hier Grat. Hilfe ist unterwegs. Ja, Halmark. Nein, das ist kein Witz.')] },
      { id: 'd1', when: { type: 'time', at: 70 }, actions: [{ type: 'spawn', side: 1, units: { schuetzen: 2 }, at: [34, 66], order: 'angriff', to: [6, 88] }] },
      { id: 'd2', when: { type: 'time', at: 150 }, actions: [
        funk('veit', 'Thalvor drückt auf den Schacht. Die da unten halten nicht ewig durch.'),
        { type: 'spawn', side: 1, units: { schuetzen: 2, spaeher: 2 }, at: [34, 66], order: 'angriff', to: [6, 88] },
      ] },
      { id: 'd3', when: { type: 'time', at: 240 }, actions: [{ type: 'spawn', side: 1, units: { panzer: 3, schuetzen: 3 }, at: [34, 66], order: 'angriff', to: [6, 88] }] },
      { id: 'd4', when: { type: 'time', at: 330 }, actions: [{ type: 'spawn', side: 1, units: { panzer: 5, schuetzen: 5 }, at: [34, 66], order: 'angriff', to: [6, 88] }] },
      { id: 'da', when: { type: 'objective', id: 'ring', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'aufzug' },
        funk('grat', 'Noch nicht losfahren. Der Aufzug holt die Messbücher hoch. Darin steht, wann Thalvor uns geflutet hat.'),
        funk('veit', 'Wie lange braucht der Aufzug?'),
        funk('grat', 'Anderthalb Minuten. Er ist älter als ich.'),
        { type: 'spawn', side: 1, units: { schuetzen: 3, spaeher: 2 }, at: [40, 60], order: 'angriff', to: [6, 88] },
      ] },
      { id: 'druck', when: { type: 'after', trigger: 'da', seconds: 40 }, actions: [
        funk('veit', 'Kampfpanzer von Südwesten. Raketentrupps in die erste Reihe.'),
        { type: 'spawn', side: 1, units: { panzer: 3, raketen: 1 }, at: [-34, 66], order: 'angriff', to: [6, 88] },
      ] },
      { id: 'druck2', when: { type: 'after', trigger: 'da', seconds: 66 }, actions: [{ type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 3 }, at: [40, 60], order: 'angriff', to: [6, 88] }] },
      { id: 'wendung', when: { type: 'objective', id: 'aufzug', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'heraus' },
        funk('veit', 'Der Rückweg ist dicht, hinter dir landen Amphibienfahrzeuge. Neuer Plan: nach Norden, zum alten Hubwerk.'),
        { type: 'spawn', side: 1, units: { spaeher: 3, panzer: 1 }, at: [-34, 70], order: 'angriff', to: [6, 88] },
        { type: 'spawn', side: 1, units: { panzer: 3, schuetzen: 3 }, at: [56, 8], order: 'posten' },
        funk('grat', 'Das Hubwerk kenne ich. Es quietscht, aber es hebt. Ich warte oben.'),
      ] },
    ],
  },
  // Kampf gegen das steigende Wasser
  {
    id: 'springflut', title: 'Springflut', region: 'Alter Deich', mapPos: { x: 78, y: 62 },
    teaser: 'Halte die Deichpumpen am Laufen, während das Wasser steigt.',
    briefing: [
      { speaker: 'veit', text: 'Thalvor hat drei Fluten bestellt, jede höher als die vorige. Hinter dem Alten Deich wohnen achttausend Leute.' },
      { speaker: 'brandt', text: 'Drei Gezeitenkraftwerke treiben die Deichpumpen an. Zwei müssen laufen, bis die dritte Flut abzieht.' },
      { speaker: 'grat', text: 'Thalvors Fahrzeuge schwimmen. Die kommen mit dem Wasser, nicht davor. Nutz die Ebbe zum Bauen.' },
    ],
    tips: [
      'Auch neben den Pumpen darfst du bauen. Setz dort Geschütztürme und schick Pioniere mit.',
      'Mit jeder Flut verschwindet Bauland. Bau früh und bau hoch.',
      'Schütz lieber zwei Pumpen richtig als drei halb.',
    ],
    debriefing: [
      { speaker: 'brandt', text: 'Der Deich hält. Im Ort haben sie die Glocken geläutet. Ein bisschen schief, aber laut.' },
      { speaker: 'grat', text: 'Achttausend Leute. Und Arn nennt das eine Betriebsstörung. Jetzt will ich dieses Sperrwerk sehen.' },
    ],
    par: 510, seed: 59, enemy: 'thalvor', start: { player: 'basis', enemy: 'keine' }, salt: 2000, ai: { on: false },
    tide: { seconds: { ebbe: 90, steigt: 15, flut: 45, faellt: 15 } },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'turm'], units: ['laster', 'schuetzen', 'raketen', 'pioniere', 'spaeher', 'panzer', 'haubitze'] },
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kaserne', at: [-54, -16] },
      { side: 0, kind: 'kraftwerk', at: [0, -86], tag: 'pumpe' },
      { side: 0, kind: 'kraftwerk', at: [0, 86], tag: 'pumpe' },
      { side: 0, kind: 'kraftwerk', at: [-40, 2], tag: 'pumpe' },
      { side: 0, kind: 'schuetzen', at: [2, -80], count: 2, order: 'posten' },
      { side: 0, kind: 'schuetzen', at: [2, 80], count: 2, order: 'posten' },
      { side: 0, kind: 'panzer', at: [-40, -8], count: 2 },
      { side: 0, kind: 'pioniere', at: [-54, -4], count: 1 },
    ],
    objectives: [
      { id: 'pumpen', text: 'Halte zwei Gezeitenkraftwerke, bis die dritte Flut abzieht', done: { type: 'time', at: 480 }, fail: { type: 'dead', tag: 'pumpe', count: 2 }, clock: 480 },
      { id: 'alle', text: 'Verliere kein Gezeitenkraftwerk der Deichpumpen', optional: true, done: { type: 'objective', id: 'pumpen', status: 'erfuellt' }, fail: { type: 'dead', tag: 'pumpe', count: 1 } },
      { id: 'saecke', text: 'Liefere 2.500 Salz für den Deichbau ab', optional: true, done: { type: 'mined', amount: 2500 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 4 }, actions: [
        funk('veit', 'Zwei Pumpen stehen draußen auf den Inseln, eine direkt vor deiner Basis. Noch ist Ebbe. Los.'),
        { type: 'scout', at: [0, -86], r: 14 }, { type: 'scout', at: [0, 86], r: 14 },
      ] },
      { id: 'f1', when: { type: 'tide', phase: 'steigt', nth: 1 }, actions: [
        funk('veit', 'Erste Flut. Und da kommen sie, wie die Enten. Nur schlechter gelaunt.'),
        { type: 'spawn', side: 1, units: { spaeher: 3, schuetzen: 2 }, at: [44, -52], order: 'angriff', to: [0, -84] },
      ] },
      { id: 'h2', when: { type: 'tide', phase: 'faellt', nth: 1 }, actions: [
        { type: 'tideHigh', level: 1.4 }, funk('brandt', 'Die nächste Flut wird höher. Prüf, was dann noch im Trockenen steht.'),
      ] },
      { id: 'f2', when: { type: 'tide', phase: 'steigt', nth: 2 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, spaeher: 2 }, at: [44, 56], order: 'angriff', to: [0, 84] },
        { type: 'spawn', side: 1, units: { panzer: 2, schuetzen: 2 }, at: [46, 0], order: 'angriff', to: [-38, 2] },
      ] },
      { id: 'angebot', when: { type: 'time', at: 200 }, actions: [
        funk('arn', 'Ich biete Ihnen trockene Büros in unserer Zentrale. Sie müssten nur aufhören zu pumpen.'),
        funk('brandt', 'Sag Direktorin Arn, wir sitzen gern feucht.'),
      ] },
      { id: 'h3', when: { type: 'tide', phase: 'faellt', nth: 2 }, actions: [{ type: 'tideHigh', level: 1.6 }] },
      { id: 'f3', when: { type: 'tide', phase: 'steigt', nth: 3 }, actions: [
        funk('grat', 'Die dritte. Sie werfen alles hinein. Ich schicke dir, was ich habe.'),
        { type: 'spawn', side: 0, units: { panzer: 2, raketen: 2 }, at: [-62, 20] },
        { type: 'spawn', side: 1, units: { panzer: 3, schuetzen: 3 }, at: [44, -52], order: 'angriff', to: [0, -84] },
        { type: 'spawn', side: 1, units: { panzer: 3, raketen: 2 }, at: [44, 56], order: 'angriff', to: [0, 84] },
        { type: 'spawn', side: 1, units: { panzer: 4, haubitze: 1, spaeher: 3 }, at: [46, 0], order: 'angriff' },
      ] },
    ],
  },
  // Mehrere Ziele gegen einen bauenden Gegner
  {
    id: 'pumpwerke', title: 'Die Lange Rinne', region: 'Lange Rinne', mapPos: { x: 62, y: 40 },
    teaser: 'Lege die geheimen Pumpen unter Thalvors Salzwerken still.',
    briefing: [
      { speaker: 'veit', text: 'Von außen sind es drei Salzwerke. Darunter laufen Pumpen, die das Wasser in die Lange Rinne drücken.' },
      { speaker: 'brandt', text: 'Alle drei müssen weg. Thalvor hat hier eine richtige Basis und wird nicht höflich zusehen.' },
      { speaker: 'grat', text: 'Meine Regierung hat Post von Arn bekommen. Ein großzügiges Angebot. Ich sage dir Bescheid, wenn es brennt.' },
    ],
    tips: [
      'Greif bei Ebbe an und verteidige bei Flut. Thalvor ist im Wasser so schnell wie an Land.',
      'Zwei der Salzwerke liegen weit außen und sind schwächer bewacht.',
      'Baue ein zweites Salzwerk, bevor du die große Truppe planst.',
    ],
    debriefing: [
      { speaker: 'grat', text: 'Daheim bin ich jetzt offiziell ungehorsam. Fühlt sich gut an. Hätte ich früher anfangen sollen.' },
      { speaker: 'arn', text: 'Drei Pumpen, sehr eindrucksvoll. Das Sperrwerk hat vierzig. Wir sehen uns bei Hochwasser.' },
    ],
    par: 960, seed: 68, enemy: 'thalvor', start: { player: 'basis', enemy: 'basis' }, salt: 1800, ai: { on: true, level: { schwer: 'normal' } },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'turm'], units: ['laster', 'schuetzen', 'raketen', 'pioniere', 'spaeher', 'panzer', 'haubitze'] },
    place: [
      { side: 0, kind: 'fabrik', at: [-52, 6] },
      { side: 0, kind: 'kraftwerk', at: [-74, 12] },
      { side: 1, kind: 'salzwerk', at: [6, 86], tag: 'pumpwerk' },
      { side: 1, kind: 'salzwerk', at: [6, -86], tag: 'pumpwerk' },
      { side: 1, kind: 'salzwerk', at: [54, 14], tag: 'pumpwerk' },
      { side: 1, kind: 'panzer', at: [0, 76], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [-4, 80], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [0, -76], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [-4, -80], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'pumpen', text: 'Zerstöre die drei Salzwerke mit den Pumpen', done: { type: 'dead', tag: 'pumpwerk' } },
      { id: 'streife', text: 'Besiege Thalvors Begleitschutz in der Mitte', optional: true, hidden: true, done: { type: 'dead', tag: 'begleit' }, marker: { at: [0, 26], r: 12 } },
      { id: 'bastion', text: 'Führe zwei Bastionen zugleich ins Feld', optional: true, hidden: true, done: { type: 'have', kind: 'bastion', count: 2 } },
    ],
    triggers: [
      { id: 'start', when: { type: 'time', at: 4 }, actions: [
        funk('veit', 'Zwei Salzwerke liegen weit außen an den Flanken, eines direkt an ihrer Basis.'),
        { type: 'scout', at: [6, 86], r: 10 }, { type: 'scout', at: [6, -86], r: 10 },
      ] },
      { id: 'abzug', when: { type: 'time', at: 170 }, actions: [
        funk('grat', 'Befehl aus Varnholt: Ich soll abziehen. Arn hat uns trockene Gruben versprochen. Alle nicken.'),
        funk('brandt', 'Und Sie, Major?'),
      ] },
      { id: 'geleit', when: { type: 'time', at: 185 }, actions: [
        { type: 'spawn', side: 1, units: { schuetzen: 3, panzer: 1 }, at: [0, 26], tag: 'begleit', order: 'posten' },
        { type: 'reveal', objective: 'streife' }, { type: 'scout', at: [0, 26], r: 12 },
        funk('grat', 'Ich nicke nicht. Aber in der Mitte steht Thalvors Begleitschutz für meinen Heimweg. Räum ihn weg.'),
      ] },
      { id: 'grat-kommt', when: { type: 'any', of: [{ type: 'dead', tag: 'begleit' }, { type: 'time', at: 420 }] }, actions: [
        { type: 'spawn', side: 0, units: { bastion: 1, raketen: 2 }, at: [-40, 14] },
        { type: 'unlock', kinds: ['bastion'] }, { type: 'reveal', objective: 'bastion' },
        funk('grat', 'Hier bin ich. Und das ist unsere erste Bastion. Die Mannschaft nennt sie Oma. Sei nett zu ihr.'),
      ] },
      { id: 'erstes', when: { type: 'dead', tag: 'pumpwerk', count: 1 }, actions: [
        funk('arn', 'Das wird Ihrer Versicherung nicht gefallen.'),
        { type: 'spawn', side: 1, units: { spaeher: 3, panzer: 2, raketen: 1 }, at: [40, 0], order: 'angriff' },
      ] },
    ],
  },
];
