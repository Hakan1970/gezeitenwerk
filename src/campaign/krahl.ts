import { falsch, funk } from './funk';
import type { MissionDef } from './types';

/** Odo Krahl, Varnholt: baut aus Resten eine Truppe und findet ein Teil zu viel */
export const KRAHL: MissionDef[] = [
  // Ohne Basis: Pioniere flicken liegen gebliebene Fahrzeuge, und die Revision will eines davon zurück
  {
    id: 'schrottwert', title: 'Schrottwert', region: 'Schlachtfeld am Kaltjoch', mapPos: { x: 53, y: 34 },
    teaser: 'Du hast drei Pioniertrupps und ein Feld voller Wracks. Mach eine Armee daraus.',
    erzaehler: 'Am Morgen nach der Lawine ist es still am Kaltjoch. Die Verwundeten sind fort, die Generäle auch. Geblieben ist das Eisen. Und wo Eisen liegen bleibt, da kommt früher oder später Odo Krahl.',
    briefing: [
      { speaker: 'grat', text: 'Zehnter Tag. Am Kaltjoch liegt alles, was gestern noch gefahren ist, unseres und ihres. Bis heute Abend will ich wissen, was davon noch zu retten ist.' },
      { speaker: 'krahl', text: 'Herr Major, zu retten ist alles. Die Frage ist nur, was es danach wird.' },
      { speaker: 'grat', text: 'Im Tal fährt Werkschutz von Thalvor herum. Sie sagen, sie suchen Eigentum der Firma. Wenn sie Ihnen in die Quere kommen, kommen Sie denen auch in die Quere.' },
    ],
    tips: [
      'Schick Pioniere zu einem beschädigten Fahrzeug. Nach ein paar Sekunden gehört es dir und fährt.',
      'Geflickte Fahrzeuge halten erst die Hälfte aus. Lass die Pioniere neben ihnen stehen, dann werden sie wieder ganz.',
      'Verlierst du alle Pioniere, ist die Mission vorbei. Schick immer etwas Bewaffnetes mit.',
    ],
    debriefing: [
      { speaker: 'krahl', text: 'Der schwarze Wagen ist zerlegt. Innen Filz an den Wänden, außen Achsen von der Eisenbahn. Wer baut denn ein Auto, in dem man nichts hört?' },
      { speaker: 'grat', text: 'Die waren sehr scharf darauf, es wiederzubekommen.' },
      { speaker: 'krahl', text: 'Vierzehn Mann für ein Wrack. Das lohnt sich nicht, wenn es ein Wrack ist. Ich behalte die Teile, Herr Major. Teile reden, man muss sie nur lange genug ansehen.' },
    ],
    par: 300, seed: 22, player: 'varnholt', chef: 'krahl', enemy: 'thalvor', tageszeit: 'morgen', jahreszeit: 'winter', start: { player: 'keine', enemy: 'keine' }, salt: 0, zuschlag: { mittel: 0.05, schwer: 0.1 }, ai: { on: false },
    allowed: { buildings: [], units: [] },
    anfang: 'feld', schluss: 'filz',
    szenen: [
      {
        id: 'feld',
        bilder: [
          { dauer: 6.4, blick: [-40, -10], nach: [-30, 6], dist: [44, 34], neigung: [24, 20], drehung: [-40, -15] },
          { dauer: 6.6, blick: { tag: 'mann' }, dist: [28, 20], neigung: [22, 18], drehung: [15, 35] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'krahl', text: 'Na, ihr Schönen. Da liegt ein halbes Regiment, und keiner räumt auf.' },
          { ab: 6.2, speaker: 'krahl', text: 'Drei Trupps, sechs Schweißgeräte, eine Kanne Kaffee. Wir fangen mit dem Panzer da vorn an.' },
        ],
      },
      {
        id: 'filz',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { pioniere: 1 }, at: [-52, 2], tag: 'meister' }],
        bilder: [
          { dauer: 6.6, blick: { tag: 'meister' }, dist: [24, 17], neigung: [20, 16], drehung: [-25, -5] },
          { dauer: 8.4, blick: { tag: 'meister' }, dist: [14, 18], neigung: [15, 20], drehung: [-5, 25] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'krahl', text: 'Filz. Kupferdraht. Und ein Haken in der Decke, an dem etwas Kleines gehangen hat. Eine Lampe war es nicht.' },
          { ab: 7.2, speaker: 'krahl', text: 'Und hier: ein Zettel aus dem Ausbesserungswerk. „Zubehör, zum zweiten Mal.“ Was war denn dann das erste Mal?' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'pioniere', at: [-62, 0], count: 3, tag: 'mann' },
      { side: 0, kind: 'schuetzen', at: [-58, 4], count: 2 },
      { side: 0, kind: 'raketen', at: [-58, -4], count: 1 },
      { side: 1, kind: 'schuetzen', at: [-10, -42], count: 2, order: 'posten' },
      { side: 1, kind: 'geleit', at: [-8, 44], count: 1, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [4, 36], count: 1, order: 'streife', route: [[-14, 40], [10, 40]] },
      { side: 1, kind: 'geleit', at: [40, -10], count: 2, tag: 'finder', order: 'posten' },
      { side: 1, kind: 'panzer', at: [38, 4], count: 2, tag: 'finder', order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [44, -2], count: 2, tag: 'finder', order: 'posten' },
      { side: 1, kind: 'raketen', at: [46, 6], count: 1, tag: 'finder', order: 'posten' },
    ],
    wracks: [
      { kind: 'panzer', side: 0, at: [-48, 4], flicken: 0.5, tag: 'schrott' },
      { kind: 'moerser', side: 0, at: [-46, -12], flicken: 0.6, tag: 'schrott' },
      { kind: 'panzer', side: 1, at: [-34, -30], flicken: 0.5, tag: 'schrott' },
      { kind: 'spaeher', side: 1, at: [-34, 26], flicken: 0.6, tag: 'schrott' },
      { kind: 'jaeger', side: 1, at: [-16, 42], flicken: 0.5, tag: 'schrott' },
      { kind: 'panzer', side: 0, at: [-12, -48], flicken: 0.5, tag: 'schrott' },
      { kind: 'haubitze', side: 1, at: [12, -44], flicken: 0.6, tag: 'schrott' },
      { kind: 'bastion', side: 0, at: [14, 46], flicken: 0.35, salz: 400, tag: 'schrott' },
      { kind: 'geleit', side: 1, at: [48, 0], salz: 300, tag: 'schwarz' },
    ],
    objectives: [
      { id: 'vier', text: 'Flicke mit Pionieren vier Fahrzeuge', done: { type: 'geborgen', tag: 'schrott', count: 4 }, fail: { type: 'dead', tag: 'mann' } },
      { id: 'schwarz', text: 'Zerlege den schwarzen Wagen hinter dem Pass', hidden: true, done: { type: 'geborgen', tag: 'schwarz', count: 1 }, fail: { type: 'dead', tag: 'mann' }, marker: { at: [48, 0], r: 10 } },
      { id: 'heim', text: 'Bring einen Pioniertrupp mit den Teilen nach Hause', hidden: true, done: { type: 'inZone', at: [-60, 0], r: 11, count: 1, tag: 'mann' }, fail: { type: 'dead', tag: 'mann' }, marker: { at: [-60, 0], r: 11 } },
      { id: 'abholer', text: 'Schlag den Werkschutz zurück', hidden: true, done: { type: 'all', of: [{ type: 'after', trigger: 'welle2', seconds: 1 }, { type: 'dead', tag: 'abholer' }] } },
      { id: 'alles', text: 'Flicke alle acht Fahrzeuge', optional: true, done: { type: 'geborgen', tag: 'schrott', count: 8 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 1 }, actions: [
        { type: 'scout', at: [-40, -4], r: 14 }, { type: 'scout', at: [-34, 26], r: 6 }, { type: 'scout', at: [-34, -30], r: 6 },
        funk('krahl', 'Trupp auswählen, Wrack anklicken, warten. Wenn es qualmt, ist es gut. Wenn es pfeift, geht einen Schritt zurück.'),
      ] },
      { id: 'erster', when: { type: 'geborgen', tag: 'schrott', count: 1 }, actions: [
        funk('krahl', 'Er läuft! Klingt wie ein Sack Schrauben, aber er läuft. Weiter hinten im Tal liegen noch bessere.'),
      ] },
      { id: 'fund', when: { type: 'objective', id: 'vier', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'schwarz' }, { type: 'scout', at: [48, 0], r: 11 },
        funk('grat', 'Krahl, hinter dem Pass steht ein ausgebrannter schwarzer Wagen. Keine Nummer, kein Abzeichen. Und davor stehen Leute, die nicht wollen, dass jemand hinsieht.'),
        funk('krahl', 'Dann sehe ich hin. Den flicken wir nicht, den nehmen wir auseinander.'),
      ] },
      { id: 'streife', when: { type: 'after', trigger: 'fund', seconds: 20 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2 }, at: [30, 44], order: 'angriff' },
      ] },
      { id: 'teile', when: { type: 'objective', id: 'schwarz', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'heim' }, { type: 'reveal', objective: 'abholer' },
        falsch('grat', 'Hier Grat. Krahl, lassen Sie alles liegen und kommen Sie sofort zu mir.'),
        funk('krahl', 'Der Major sagt „alles liegen lassen“? Zu mir? Und im Hintergrund bimmelt es. Aufladen, Leute, aber schnell.'),
      ] },
      { id: 'welle1', when: { type: 'after', trigger: 'teile', seconds: 8 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 3, schuetzen: 2 }, at: [4, -56], tag: 'abholer', order: 'angriff' },
        funk('losch', 'Hier Losch, Revision. Sie haben da etwas gefunden, das uns gehört. Ich zahle den Schrottwert.'),
      ] },
      { id: 'welle2', when: { type: 'after', trigger: 'welle1', seconds: 40 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 2, raketen: 1 }, at: [6, 56], tag: 'abholer', order: 'angriff' },
        funk('krahl', 'Der Schrottwert bin ich, Herr Losch. Nächster!'),
      ] },
    ],
  },
  // Schrottplatz als Basis: Einkommen aus Wracks, geflickte Hubschrauber, ein Zug mit fester Abfahrt
  {
    id: 'kupfer', title: 'Kupfer', region: 'Schrottgleis an der Westrampe', mapPos: { x: 72, y: 62 },
    teaser: 'Mach aus einem Schrottplatz eine Basis und koppel einen Wagen ab, bevor der Zug fährt.',
    erzaehler: 'In Tiefenrod sind alle wieder über Tage. Unten im Tal hat Odo Krahl seinen Schrottplatz, und auf dem Gleis daneben steht ein Zug, der es sehr eilig hat. Schrott hat es sonst nie eilig.',
    briefing: [
      { speaker: 'krahl', text: 'Achtzehnter Tag. Unten in Tiefenrod sind sie wieder an der Luft, alle. Und ich sitze auf dem schönsten Schrottplatz des Landes und habe Besuch.' },
      { speaker: 'hedda', text: 'Auf dem Nebengleis steht ein Schrottzug von Thalvor. In zwölf Minuten fährt er. Mein Bruder schwört, der letzte Wagen hat nie im Fahrplan gestanden.' },
      { speaker: 'krahl', text: 'Dann koppeln wir ihn ab, bevor er weg ist. Ich habe hier Rümpfe von vier Hubschraubern und Propeller für zwei. Das geht auf.' },
    ],
    tips: [
      'Jedes Wrack bringt bei Krahl 40 % mehr Salz. Schick Pioniere los, bevor du Förderlaster kaufst.',
      'In der Grubenschmiede baust du geflickte Kampfhubschrauber. Sie fliegen über die Felsen direkt zum Zug.',
      'Zum Abkoppeln müssen Pioniere ungestört am letzten Wagen stehen. Zwei Trupps sind doppelt so schnell.',
    ],
    debriefing: [
      { speaker: 'krahl', text: 'Kupferdraht, sechs Rollen, und ein Radsatz mit Filzlagern. Damit hört man innen das Fahren nicht mehr. Genau wie bei dem Wagen vom Joch.' },
      { speaker: 'hedda', text: 'Wagen 13 haben sie doch schon gebaut. Wozu schicken sie dann noch einmal alles?' },
      { speaker: 'krahl', text: 'Ersatzteile, sagt der Zettel. Aber wer Ersatz bestellt, bestellt einen Radsatz. Nicht vier. Vier braucht man für einen ganzen Wagen.' },
    ],
    par: 480, seed: 5, karte: 'schlucht', player: 'varnholt', chef: 'krahl', enemy: 'thalvor', tageszeit: 'abend', jahreszeit: 'herbst', start: { player: 'basis', enemy: 'keine' }, salt: 900, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'kaserne', 'fabrik', 'schmiede', 'turm', 'stollen'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'panzer', 'moerser', 'heli', 'flakburg', 'lkw'] },
    gleise: [{ id: 'schrott', ab: 0.24, seite: 1, laenge: 34 }],
    anfang: 'platz', schluss: 'radsatz',
    szenen: [
      {
        id: 'platz',
        aktionen: [{ type: 'zug', id: 'schrott', wagen: ['lok', 'fracht', 'leer', 'fracht', 'panzer'], ab: 0.44, gleis: 'schrott', licht: true }],
        bilder: [
          { dauer: 6.4, blick: [-66, 0], nach: [-54, 6], dist: [50, 38], neigung: [30, 26], drehung: [-20, 10] },
          { dauer: 6.8, blick: { zug: 'schrott', versatz: 40 }, nach: { zug: 'schrott', versatz: 28 }, dist: [34, 26], neigung: [24, 20], drehung: [40, 20] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'krahl', text: 'Mein Reich. Andere Leute haben einen Garten. Ich habe elf Panzer, die nicht mehr fahren.' },
          { ab: 6.4, speaker: 'krahl', text: 'Und da steht der Zug. Letzter Wagen, schwarz, ohne Nummer. Den will ich.' },
        ],
      },
      {
        id: 'radsatz',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { pioniere: 1 }, at: [6, -50], tag: 'meister' }],
        bilder: [
          { dauer: 6.6, blick: { tag: 'meister' }, dist: [26, 18], neigung: [22, 17], drehung: [30, 10] },
          { dauer: 7, blick: { tag: 'meister' }, dist: [15, 19], neigung: [16, 20], drehung: [10, -15] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'krahl', text: 'Vier Radsätze. Filz für die Wände. Und eine Bestellnummer vom Ausbesserungswerk der Revision.' },
          { ab: 7, speaker: 'hedda', text: 'Und wo ist das?' },
          { ab: 9.4, speaker: 'krahl', text: 'Auf keiner Karte. Aber die Achsen sind frisch geschmiert. Weit ist es nicht.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'pioniere', at: [-56, 6], count: 2 },
      { side: 0, kind: 'panzer', at: [-54, -4], count: 1 },
      { side: 1, kind: 'schuetzen', at: [-4, -46], count: 2, tag: 'wache', order: 'posten' },
      { side: 1, kind: 'geleit', at: [-6, -54], count: 2, tag: 'wache', order: 'posten' },
      { side: 1, kind: 'panzer', at: [12, -48], count: 3, tag: 'wache', order: 'posten' },
      { side: 1, kind: 'raketen', at: [8, -44], count: 2, tag: 'wache', order: 'posten' },
      { side: 1, kind: 'soeldner', at: [0, -52], count: 1, tag: 'wache', order: 'posten' },
      { side: 1, kind: 'panzer', at: [-10, -44], count: 1, tag: 'wache', order: 'posten' },
      { side: 1, kind: 'turm', at: [-6, -40], tag: 'wache' },
      { side: 1, kind: 'turm', at: [14, -56], tag: 'wache' },
      { side: 1, kind: 'kraftwerk', at: [26, -50] },
      { side: 1, kind: 'schuetzen', at: [-16, 40], count: 2, order: 'posten' },
    ],
    wracks: [
      { kind: 'panzer', at: [-50, 14], salz: 130, tag: 'platz' }, { kind: 'panzer', at: [-44, 18], salz: 130, tag: 'platz' },
      { kind: 'heli', at: [-46, -16], salz: 160, tag: 'platz' }, { kind: 'panzer', side: 0, at: [-40, -20], salz: 130, tag: 'platz' },
      { kind: 'haubitze', at: [-40, 28], salz: 160, tag: 'platz' }, { kind: 'heli', at: [-34, -36], salz: 160, tag: 'platz' },
      { kind: 'bastion', side: 0, at: [-22, 44], salz: 260, tag: 'platz' }, { kind: 'panzer', side: 0, at: [-30, -8], flicken: 0.5, tag: 'platz' },
      { kind: 'flak', at: [-30, 6], flicken: 0.6, tag: 'platz' }, { kind: 'panzer', at: [10, 34], salz: 160, tag: 'platz' },
      { kind: 'bohrer', side: 0, at: [22, 20], flicken: 0.4, salz: 160, tag: 'platz' },
    ],
    objectives: [
      { id: 'bergen', text: 'Birg sechs Wracks auf dem Schrottplatz', done: { type: 'geborgen', tag: 'platz', count: 6 } },
      { id: 'heli', text: 'Baue in der Grubenschmiede zwei geflickte Kampfhubschrauber', done: { type: 'have', kind: 'heli', count: 2 } },
      { id: 'wagen', text: 'Koppelt den letzten Wagen ab, bevor der Zug fährt', done: { type: 'arbeit', kind: 'pioniere', at: [4, -50], r: 10, seconds: 40 }, fail: { type: 'time', at: 720 }, clock: 720, marker: { at: [4, -50], r: 10 } },
      { id: 'zehn', text: 'Birg zehn Wracks', optional: true, done: { type: 'geborgen', count: 10 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        { type: 'scout', at: [-42, 0], r: 22 }, { type: 'scout', at: [4, -50], r: 10 },
        funk('krahl', 'Pioniere zu den Wracks, Baufahrzeuge an die Arbeit. Kaserne, Fahrzeugwerk, Schmiede. Salz liegt hier genug herum, es hat nur noch Ketten dran.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 150 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2, schuetzen: 1 }, at: [36, 40], order: 'angriff' },
        funk('losch', 'Hier Losch, Revision. Auf Ihrem Gelände lagert Firmeneigentum. Ich schicke jemanden zur Bestandsaufnahme.'),
      ] },
      { id: 'w2', when: { type: 'time', at: 310 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, raketen: 1 }, at: [40, 6], order: 'angriff' },
      ] },
      { id: 'w3', when: { type: 'time', at: 470 }, actions: [
        { type: 'spawn', side: 1, units: { heli: 2, geleit: 2 }, at: [44, -20], order: 'angriff' },
        funk('krahl', 'Hubschrauber! Schöne Stücke, fast neu. Holt sie herunter, aber vorsichtig, ich brauche die Rotoren.'),
      ] },
      { id: 'geborgen', when: { type: 'objective', id: 'bergen', status: 'erfuellt' }, actions: [
        { type: 'salt', amount: 400 },
        funk('hedda', 'Aus sechs Wracks ein kleines Vermögen. Andere brauchen dafür eine Bank.'),
        funk('krahl', 'Eine Bank flickt aber keine Hubschrauber.'),
      ] },
      { id: 'fliegt', when: { type: 'objective', id: 'heli', status: 'erfuellt' }, actions: [
        funk('krahl', 'Zwei Stück, und beide fliegen. Der linke zieht nach rechts, der rechte nach links. Zusammen geradeaus.'),
      ] },
      { id: 'knapp', when: { type: 'time', at: 600 }, actions: [
        funk('hedda', 'Die Lok heizt schon an. Noch zwei Minuten, Odo!'),
      ] },
      { id: 'ab', when: { type: 'objective', id: 'wagen', status: 'erfuellt' }, actions: [
        funk('krahl', 'Kupplung ist auf! Der Rest darf fahren, den brauche ich nicht. Gute Reise!'),
      ] },
    ],
  },
  // Volle Basis gegen eine Festung: mit Bohrpanzern durch die Mauer, dann das Werk heil einnehmen
  {
    id: 'ausbesserungswerk', title: 'Das Ausbesserungswerk', region: 'Alte Erzgrube Halde Neun', mapPos: { x: 88, y: 40 },
    teaser: 'In einer stillgelegten Grube werden Wagen gebaut, die es nicht gibt. Sieh nach, wie viele.',
    erzaehler: 'Halde Neun steht auf jeder Karte, und auf jeder steht dahinter: stillgelegt. Krahl hat sein Leben lang Dinge gefunden, die angeblich nicht mehr laufen. Er hat sein bestes Werkzeug eingepackt.',
    briefing: [
      { speaker: 'krahl', text: 'Sechsundzwanzigster Tag. Konvoiführer Kolb hat vorgestern Wagen 13 gefangen, und er war leer. Ich habe inzwischen das Werk gefunden, aus dem er kommt.' },
      { speaker: 'grat', text: 'Halde Neun. Die Grube ist seit zwanzig Jahren zu. Meine Aufklärer melden dort Flugabwehr, Türme und einen Störmast.' },
      { speaker: 'krahl', text: 'Für eine leere Grube ist das viel. Ich nehme Bohrpanzer. Und das Werk bleibt ganz, Herr Major. Ich will da hinein, nicht hindurch.' },
    ],
    tips: [
      'Bohrpanzer aus der Grubenschmiede zerlegen Türme im Vorbeifahren. Sie müssen nur heil dort ankommen.',
      'In der Mitte liegt Erz. Wer es hält, baut Fahrzeuge günstiger.',
      'Das Werk selbst lässt sich nicht zerstören. Pioniere nehmen es ein, wenn das Tor offen ist.',
    ],
    debriefing: [
      { speaker: 'krahl', text: 'Im Werkbuch steht jeder Wagen, den sie je gebaut haben. Die Seite zu Wagen 13 fehlt. Aber sie haben fest aufgedrückt, und die Seite darunter kann man lesen.' },
      { speaker: 'grat', text: 'Und?' },
      { speaker: 'krahl', text: 'Alles doppelt. Und in der Gussform lag noch ein Achslagerdeckel. Dieselbe Form wie der, den Kolb mir geschickt hat. Nur die Nummer nicht.' },
      { speaker: 'grat', text: 'Welche Nummer, Krahl?' },
      { speaker: 'krahl', text: 'Vierzehn.' },
    ],
    par: 720, seed: 4, karte: 'revier', player: 'varnholt', chef: 'krahl', enemy: 'thalvor', tageszeit: 'mittag', jahreszeit: 'herbst', start: { player: 'basis', enemy: 'keine' }, salt: 2800, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'schmiede', 'turm', 'stollen'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'sturm', 'panzer', 'moerser', 'werkstatt', 'bohrer', 'flakburg', 'schlacke', 'heli', 'sprenger', 'lkw'] },
    anfang: 'halde', schluss: 'nummer',
    szenen: [
      {
        id: 'halde',
        bilder: [
          { dauer: 6.4, blick: { tag: 'werk' }, dist: [60, 46], neigung: [30, 24], drehung: [40, 15] },
          { dauer: 6.6, blick: [-66, 0], nach: [-58, 0], dist: [50, 40], neigung: [32, 28], drehung: [-15, 5] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'krahl', text: 'Stillgelegt, sagen sie. Aber der Schornstein raucht, und es riecht nach frischem Lack.' },
          { ab: 6.2, speaker: 'krahl', text: 'Erst die Schmiede, dann zwei Bohrpanzer. Anklopfen können wir später noch.' },
        ],
      },
      {
        id: 'nummer',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { pioniere: 1 }, at: [48, 8], tag: 'meister' }],
        bilder: [
          { dauer: 6.4, blick: { tag: 'werk' }, nach: { tag: 'meister' }, dist: [40, 22], neigung: [26, 18], drehung: [30, 10] },
          { dauer: 6.6, blick: { tag: 'meister' }, dist: [16, 13], neigung: [16, 14], drehung: [10, -10] },
          { dauer: 6, blick: { tag: 'meister' }, dist: [13, 40], neigung: [14, 32], drehung: [-10, -30] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'krahl', text: 'Zwei Gruben nebeneinander. In der einen hat Wagen 13 gestanden, da liegt noch schwarzer Lack.' },
          { ab: 6.4, speaker: 'grat', text: 'Und in der anderen?' },
          { ab: 8.8, speaker: 'krahl', text: 'In der anderen liegt auch schwarzer Lack.' },
          { ab: 13, speaker: 'krahl', text: 'Der ist noch nicht ganz trocken, Herr Major.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'pioniere', at: [-56, 6], count: 1 },
      { side: 1, kind: 'fabrik', at: [56, 2], tag: 'werk', schutz: true },
      { side: 1, kind: 'kraftwerk', at: [66, -14] },
      { side: 1, kind: 'kraftwerk', at: [66, 16] },
      { side: 1, kind: 'mast', at: [48, -12] },
      { side: 1, kind: 'turm', at: [38, -10], tag: 'tor' },
      { side: 1, kind: 'turm', at: [36, 4], tag: 'tor' },
      { side: 1, kind: 'turm', at: [40, 18], tag: 'tor' },
      { side: 1, kind: 'flak', at: [44, 2], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [36, -4], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [42, 12], count: 2, order: 'posten' },
      { side: 1, kind: 'soeldner', at: [46, -4], count: 1, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [6, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'geleit', at: [10, 6], count: 2, order: 'posten' },
    ],
    wracks: [
      { kind: 'panzer', at: [-30, 22], salz: 250 }, { kind: 'geleit', at: [-26, -30], salz: 200 }, { kind: 'panzer', side: 0, at: [2, 30], flicken: 0.5 },
      { kind: 'bastion', side: 0, at: [4, -44], flicken: 0.4, salz: 400 }, { kind: 'haubitze', at: [16, 40], salz: 300 },
    ],
    objectives: [
      { id: 'bohrer', text: 'Baue zwei Bohrpanzer', done: { type: 'have', kind: 'bohrer', count: 2 } },
      { id: 'tor', text: 'Zerstöre die drei Türme vor dem Werk', done: { type: 'dead', tag: 'tor' }, marker: { at: [38, 4], r: 17 } },
      { id: 'werk', text: 'Nimm das Ausbesserungswerk mit Pionieren ein', hidden: true, done: { type: 'erobert', tag: 'werk' }, marker: { at: [56, 2], r: 11 } },
      { id: 'buch', text: 'Durchsucht das Werk nach dem Werkbuch', hidden: true, done: { type: 'arbeit', kind: 'pioniere', at: [48, 6], r: 11, seconds: 40 }, fail: { type: 'not', of: { type: 'erobert', tag: 'werk' } }, marker: { at: [48, 6], r: 11 } },
      { id: 'reste', text: 'Birg oder flicke zwölf Wracks', optional: true, done: { type: 'geborgen', count: 12 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        { type: 'scout', at: [38, 4], r: 14 },
        funk('krahl', 'Halde Neun liegt genau gegenüber. Baut in Ruhe auf, aber nicht zu ruhig. Die haben uns schon gesehen.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 150 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2, schuetzen: 2 }, at: [40, -40], order: 'angriff' },
      ] },
      { id: 'w2', when: { type: 'time', at: 320 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 2 }, at: [40, 40], order: 'angriff' },
        funk('losch', 'Hier Losch. Dieses Gelände ist wegen Einsturzgefahr gesperrt. Ich sorge gern dafür, dass das stimmt.'),
      ] },
      { id: 'w3', when: { type: 'all', of: [{ type: 'time', at: 500 }, { type: 'not', of: { type: 'dead', tag: 'tor' } }] }, actions: [
        { type: 'spawn', side: 1, units: { heli: 2, panzer: 2 }, at: [44, -30], order: 'angriff' },
      ] },
      { id: 'w4', when: { type: 'all', of: [{ type: 'time', at: 680 }, { type: 'not', of: { type: 'dead', tag: 'tor' } }] }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, raketen: 1 }, at: [44, 30], order: 'angriff' },
      ] },
      { id: 'bohrt', when: { type: 'objective', id: 'bohrer', status: 'erfuellt' }, actions: [
        funk('krahl', 'Hört ihr das? So klingt eine Vortriebsmaschine, die gute Laune hat. Bringt sie ans Tor, und lasst sie dort in Ruhe arbeiten.'),
      ] },
      { id: 'offen', when: { type: 'objective', id: 'tor', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'werk' }, { type: 'scout', at: [56, 2], r: 12 },
        falsch('grat', 'Hier Grat. Krahl, das Werk ist vermint. Alle sofort zurück!'),
        funk('grat', 'Hier Grat. Ich habe gerade gehört, wie ich Ihnen den Rückzug befehle. Gehen Sie da hinein, Krahl, bevor ich noch mehr sage.'),
      ] },
      { id: 'drin', when: { type: 'objective', id: 'werk', status: 'erfuellt' }, actions: [
        { type: 'schutz', tag: 'werk', an: false }, { type: 'reveal', objective: 'buch' },
        funk('krahl', 'Wir sind drin. Hier hängen Pläne für einen Eisenbahnwagen ohne Fenster. Sucht das Werkbuch, irgendwo muss eines liegen!'),
      ] },
      { id: 'zurueck', when: { type: 'after', trigger: 'drin', seconds: 8 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, soeldner: 1, geleit: 1 }, at: [40, -44], order: 'angriff', to: [48, 2] },
        funk('losch', 'Verbrennen Sie das Buch. Oder das Werk. Was schneller geht.'),
      ] },
      { id: 'zurueck2', when: { type: 'after', trigger: 'drin', seconds: 24 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, raketen: 1 }, at: [40, 46], order: 'angriff', to: [48, 8] },
      ] },
    ],
  },
];
