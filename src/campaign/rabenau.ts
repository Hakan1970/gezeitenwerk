import { falsch, funk } from './funk';
import type { MissionDef } from './types';

/** Till Rabenau, Halmark: liest Spuren, legt Hinterhalte und findet ein Tor, wo nur Fels sein sollte */
export const RABENAU: MissionDef[] = [
  // Spurensuche ohne Basis: von Zeichen zu Zeichen, an der Gabelung entscheidet der Mensch
  {
    id: 'faehrte', title: 'Fährte', region: 'Hochwald am Rabenkar', mapPos: { x: 14, y: 40 },
    teaser: 'Eine Streife ist verschwunden. Lies die Spuren und finde sie, bevor es taut.',
    erzaehler: 'Till Rabenau hat als Kind gelernt, dass Schnee nicht lügt. Er vergisst nur schnell. Wer wissen will, was in der Nacht geschehen ist, muss vor der Sonne aufstehen.',
    briefing: [
      { speaker: 'veit', text: 'Sechster Tag. Eine Streife von uns meldet sich seit gestern Abend nicht mehr. Vier Leute, Hauptgefreiter Jost führt sie.' },
      { speaker: 'rabenau', text: 'Jost geht nicht verloren. Den verliert man. Ich nehme den offenen Hubschrauber, da hört man wenigstens etwas.' },
      { speaker: 'veit', text: 'Gegen Mittag taut es, Rabenau. Dann ist jede Spur weg.' },
    ],
    tips: [
      'Der Aufklärungshubschrauber sieht am weitesten, ist aber unbewaffnet. Lass die Kampfhubschrauber vorausfliegen.',
      'Raketentrupps holen Hubschrauber herunter. Schick zuerst die Jäger am Boden vor.',
      'Wo die Spur sich teilt, sieh dir an, wie tief die Abdrücke sind.',
    ],
    debriefing: [
      { speaker: 'rabenau', text: 'Alle vier, halb erfroren und sehr wütend. Man hat sie festgehalten, weil sie etwas gesehen haben.' },
      { speaker: 'veit', text: 'Was denn?' },
      { speaker: 'rabenau', text: 'Einen Eisenbahnwagen, der in eine Felswand gefahren ist. Und nicht wieder heraus. Jost trinkt nicht, Leutnant.' },
    ],
    par: 260, seed: 17, player: 'halmark', chef: 'rabenau', enemy: 'thalvor', tageszeit: 'morgen', jahreszeit: 'winter', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    allowed: { buildings: [], units: [] },
    anfang: 'schnee', schluss: 'jost',
    szenen: [
      {
        id: 'schnee',
        bilder: [
          { dauer: 6.6, blick: { tag: 'auge' }, dist: [34, 24], neigung: [24, 18], drehung: [-40, -10] },
          { dauer: 6.4, blick: [-46, -14], nach: [-34, -26], dist: [26, 34], neigung: [34, 28], drehung: [10, 30] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'rabenau', text: 'Vier Paar Stiefel, bergauf. Einer hinkt links. Guten Morgen, Jost.' },
          { ab: 6.2, speaker: 'rabenau', text: 'Und eine Stunde später Reifen. Zwei Wagen, schwer beladen. Die haben sie nicht mitgenommen, um zu plaudern.' },
        ],
      },
      {
        id: 'jost',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [
          { dauer: 6.6, blick: { tag: 'streife' }, dist: [26, 17], neigung: [20, 16], drehung: [25, 5] },
          { dauer: 6, blick: { tag: 'streife' }, dist: [16, 40], neigung: [16, 28], drehung: [5, -20] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'rabenau', text: 'Jost, du siehst furchtbar aus. Setz dich, es gibt Tee und Rückenwind.' },
          { ab: 6.2, speaker: 'rabenau', text: 'In die Felswand gefahren, sagst du. Zeig mir auf der Karte, wo.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'kundschafter', at: [-60, -4], count: 1, tag: 'auge' },
      { side: 0, kind: 'heli', at: [-62, 4], count: 2, tag: 'trupp' },
      { side: 0, kind: 'schuetzen', at: [-56, 0], count: 3, tag: 'trupp' },
      { side: 0, kind: 'scharf', at: [-58, -8], count: 1, tag: 'trupp' },
      { side: 0, kind: 'raketen', at: [-58, 6], count: 2, tag: 'trupp' },
      { side: 0, kind: 'spaeher', at: [-54, 4], count: 2, tag: 'trupp' },
      { side: 1, kind: 'schuetzen', at: [-26, -40], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [2, -48], count: 1, order: 'posten' },
      { side: 1, kind: 'geleit', at: [0, -40], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [6, -44], count: 2, order: 'posten' },
    ],
    objectives: [
      { id: 'lager', text: 'Untersuche den verlassenen Lagerplatz', done: { type: 'hold', at: [-32, -36], r: 9, seconds: 5 }, fail: { type: 'dead', tag: 'trupp' }, marker: { at: [-32, -36], r: 9 } },
      { id: 'gabel', text: 'Folge der Spur bis zur Gabelung', hidden: true, done: { type: 'hold', at: [0, -44], r: 9, seconds: 5 }, fail: { type: 'dead', tag: 'trupp' }, marker: { at: [0, -44], r: 9 } },
      { id: 'huette', text: 'Befreie die Streife aus der Jagdhütte', hidden: true, done: { type: 'hold', at: [44, 24], r: 11, seconds: 8 }, fail: { type: 'dead', tag: 'trupp' }, marker: { at: [44, 24], r: 11 } },
      { id: 'tau', text: 'Finde die Streife, bevor es taut', optional: true, done: { type: 'objective', id: 'huette', status: 'erfuellt' }, fail: { type: 'time', at: 300 }, clock: 300 },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 1 }, actions: [
        { type: 'scout', at: [-32, -36], r: 8 },
        funk('rabenau', 'Das Lager liegt im Norden, da steht noch Rauch. Und da stehen Leute, die nicht von uns sind.'),
      ] },
      { id: 'feuer', when: { type: 'objective', id: 'lager', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'gabel' }, { type: 'scout', at: [0, -44], r: 8 },
        funk('rabenau', 'Asche noch warm, vier Becher, einer davon voll. Sie sind mitten im Frühstück weg. Weiter nach Osten.'),
      ] },
      { id: 'teilt', when: { type: 'objective', id: 'gabel', status: 'erfuellt' }, actions: [
        falsch('veit', 'Hier Veit. Rabenau, die Streife ist wieder da. Kehren Sie um.'),
        funk('rabenau', 'Veit sagt nie „kehren Sie um“. Und seit wann hat Veit eine Glocke?'),
        { type: 'frage', id: 'spur', text: 'Die Spur teilt sich. Rechts sind die Abdrücke tief und schwer, links flach und frisch gefegt. Wohin?', optionen: ['Der flachen Spur nach', 'Der tiefen Spur nach'], zeit: 20, sonst: 0 },
      ] },
      { id: 'flach', when: { type: 'wahl', frage: 'spur', wahl: 0 }, actions: [
        funk('rabenau', 'Gefegt. Mit einem Tannenzweig. Das ist keine Spur, das ist eine Einladung. Deckung!'),
        { type: 'spawn', side: 1, units: { geleit: 2, schuetzen: 3 }, at: [28, -48], order: 'angriff', to: [2, -44] },
      ] },
      { id: 'tief', when: { type: 'wahl', frage: 'spur', wahl: 1 }, actions: [
        funk('rabenau', 'Tief heißt schwer, und schwer heißt vier Mann mehr an Bord. Nach Südosten.'),
      ] },
      { id: 'finden', when: { type: 'any', of: [{ type: 'after', trigger: 'flach', seconds: 14 }, { type: 'after', trigger: 'tief', seconds: 2 }] }, actions: [
        { type: 'reveal', objective: 'huette' }, { type: 'scout', at: [44, 24], r: 11 },
        { type: 'spawn', side: 0, units: { schuetzen: 1 }, at: [47, 27], tag: 'streife', schutz: true, order: 'posten' },
        { type: 'spawn', side: 1, units: { schuetzen: 2, raketen: 1, geleit: 1, panzer: 1 }, at: [42, 20], order: 'posten' },
        funk('rabenau', 'Dort unten, die Jagdhütte. Aus dem Schornstein kommt Rauch, und vor der Tür steht jemand mit Raketen.'),
      ] },
      { id: 'nachhut', when: { type: 'after', trigger: 'finden', seconds: 25 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 1, schuetzen: 2 }, at: [56, -20], order: 'angriff' },
      ] },
    ],
  },
  // Hinterhalt: Laster fahren zum Ausgang, wer durchkommt, ist verloren
  {
    id: 'treibjagd', title: 'Treibjagd', region: 'Hohlweg unter dem Rabenkar', mapPos: { x: 22, y: 60 },
    teaser: 'Drei Konvois fahren durch den Hohlweg. Lass höchstens drei Laster entkommen.',
    erzaehler: 'Bei einer Treibjagd läuft nur das Wild, sagt man in Halmark. Der Jäger sitzt still und friert. Rabenau sitzt seit vier Stunden still, und er friert gern.',
    briefing: [
      { speaker: 'rabenau', text: 'Dreizehnter Tag. Durch den Hohlweg fahren nachts Laster der Revision. Beladen hinauf, leer hinunter. Dort oben ist auf der Karte aber nichts.' },
      { speaker: 'veit', text: 'Sie wollen wissen, was sie geladen haben?' },
      { speaker: 'rabenau', text: 'Ich will neun Laster anhalten. Dann schaue ich nach. Ein Jäger schießt nicht auf alles, aber auf das, was wegläuft.' },
    ],
    tips: [
      'Die Laster kommen von Osten und wollen zum Ausgang im Westen. Sie halten nicht an.',
      'Jagdpanzer sind im Stand getarnt. Bring sie vom Waldrand an die Straße und lass sie dort stehen.',
      'Spähwagen und Hubschrauber holen Laster ein, die durchgeschlüpft sind.',
    ],
    debriefing: [
      { speaker: 'rabenau', text: 'Batterien, Dachpappe, Tarnnetze in Felsgrau. Dreihundert Quadratmeter davon.' },
      { speaker: 'veit', text: 'Wer braucht so viel Netz?' },
      { speaker: 'rabenau', text: 'Jemand, der ein Tor anmalen will, damit es aussieht wie ein Berg.' },
    ],
    par: 260, seed: 5, player: 'halmark', chef: 'rabenau', enemy: 'thalvor', tageszeit: 'nacht', jahreszeit: 'winter', wetter: 'nebel', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    allowed: { buildings: [], units: [] },
    anfang: 'warten', schluss: 'netz',
    szenen: [
      {
        id: 'warten',
        bilder: [
          { dauer: 6.2, blick: { tag: 'lauer' }, dist: [28, 20], neigung: [18, 15], drehung: [40, 20] },
          { dauer: 6.4, blick: [10, 0], nach: [40, 0], dist: [30, 40], neigung: [20, 24], drehung: [80, 90] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'rabenau', text: 'Motoren aus. Licht aus. Wer niesen muss, niest nach innen.' },
          { ab: 6, speaker: 'rabenau', text: 'Hört ihr? Schwere Laster, untertourig. Die Fahrer sind müde und haben keine Angst. Noch nicht.' },
        ],
      },
      {
        id: 'netz',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [{ dauer: 9.2, blick: [-10, 0], nach: { tag: 'lauer' }, dist: [40, 24], neigung: [26, 18], drehung: [-20, 10] }],
        zeilen: [
          { ab: 0.5, speaker: 'rabenau', text: 'Tarnnetz, grau, mit aufgenähtem Moos. Handarbeit. Da hat sich jemand wirklich Mühe gegeben.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'jaeger', at: [-34, -34], count: 2, tag: 'lauer' },
      { side: 0, kind: 'jaeger', at: [-30, -38], count: 1 },
      { side: 0, kind: 'raketen', at: [-38, -32], count: 2 },
      { side: 0, kind: 'schuetzen', at: [-32, -30], count: 3 },
      { side: 0, kind: 'spaeher', at: [-40, -36], count: 2 },
      { side: 0, kind: 'heli', at: [-44, -32], count: 2 },
      { side: 0, kind: 'panzer', at: [-36, -38], count: 2 },
    ],
    objectives: [
      { id: 'stellung', text: 'Bezieh Stellung am Hohlweg', done: { type: 'hold', at: [-22, 0], r: 13, seconds: 3 }, marker: { at: [-22, 0], r: 13 } },
      { id: 'jagd', text: 'Halte sechs der neun Laster auf', done: { type: 'all', of: [{ type: 'after', trigger: 'k3', seconds: 70 }, { type: 'not', of: { type: 'angekommen', tag: 'beute', count: 4 } }] }, fail: { type: 'angekommen', tag: 'beute', count: 4 }, marker: { at: [-62, 0], r: 9 } },
      { id: 'keiner', text: 'Kein einziger Laster entkommt', optional: true, done: { type: 'objective', id: 'jagd', status: 'erfuellt' }, fail: { type: 'angekommen', tag: 'beute', count: 1 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 1 }, actions: [
        { type: 'ausgang', tag: 'beute', at: [-62, 0], r: 9 },
        funk('rabenau', 'Drei Konvois. Auf die Laster zielen, nicht auf das Geleit. Das Geleit kommt von allein.'),
      ] },
      { id: 'k1', when: { type: 'time', at: 40 }, actions: [
        { type: 'spawn', side: 1, units: { laster: 1 }, at: [56, -3], tag: 'beute' }, { type: 'spawn', side: 1, units: { laster: 1 }, at: [60, 0], tag: 'beute' }, { type: 'spawn', side: 1, units: { laster: 1 }, at: [64, 3], tag: 'beute' },
        { type: 'send', tag: 'beute', to: [-64, 0] },
        { type: 'spawn', side: 1, units: { geleit: 2 }, at: [50, 0], order: 'angriff', to: [-10, 0] },
      ] },
      { id: 'k2', when: { type: 'time', at: 90 }, actions: [
        { type: 'spawn', side: 1, units: { laster: 1 }, at: [44, -34], tag: 'beute' }, { type: 'spawn', side: 1, units: { laster: 1 }, at: [48, -36], tag: 'beute' }, { type: 'spawn', side: 1, units: { laster: 1 }, at: [52, -34], tag: 'beute' },
        { type: 'send', tag: 'beute', to: [-64, 0] },
        { type: 'spawn', side: 1, units: { geleit: 2, panzer: 1 }, at: [40, -34], order: 'angriff', to: [-10, 0] },
        funk('rabenau', 'Zweiter Konvoi, diesmal aus dem Nordosten. Sie haben dazugelernt. Ein wenig.'),
      ] },
      { id: 'luege', when: { type: 'time', at: 130 }, actions: [
        falsch('veit', 'Hier Veit. Nicht schießen! In den Lastern sitzen Verwundete.'),
        funk('veit', 'Hier Veit. Ich sitze seit einer Stunde still und sage nichts. Das war ich nicht!'),
      ] },
      { id: 'k3', when: { type: 'time', at: 158 }, actions: [
        { type: 'spawn', side: 1, units: { laster: 1 }, at: [44, 36], tag: 'beute' }, { type: 'spawn', side: 1, units: { laster: 1 }, at: [50, 38], tag: 'beute' }, { type: 'spawn', side: 1, units: { laster: 1 }, at: [60, 0], tag: 'beute' },
        { type: 'send', tag: 'beute', to: [-64, 0] },
        { type: 'spawn', side: 1, units: { geleit: 3, panzer: 2 }, at: [42, 34], order: 'angriff', to: [-10, 0] },
        funk('losch', 'Hier Losch, Revision. Wer meine Laster anhält, haftet für verspätete Ware.'),
      ] },
    ],
  },
  // Volle Basis: Aufklärer fotografieren, dafür muss die Flugabwehr weg
  {
    id: 'tor-im-fels', title: 'Das Tor im Fels', region: 'Rabenkar, Ende der Winterstrecke', mapPos: { x: 10, y: 52 },
    teaser: 'Mach zwei Luftbilder von einer Felswand, die sehr gut bewacht wird.',
    erzaehler: 'Über dem Rabenkar kreisen keine Vögel mehr. Rabenau fällt so etwas auf. Vögel meiden Orte, an denen nachts gearbeitet wird.',
    briefing: [
      { speaker: 'rabenau', text: 'Siebenundzwanzigster Tag. Im Rabenkar steht eine Felswand, und davor steht Flugabwehr. Ich habe noch nie einen Berg gesehen, der Flugabwehr braucht.' },
      { speaker: 'thoma', text: 'Hier Thoma. Wagen, die bei mir zur Winterstrecke abbiegen, müssten genau dort ankommen.' },
      { speaker: 'rabenau', text: 'Dann mache ich zwei Bilder. Eins von vorn, eins von oben. Bitte lächeln.' },
    ],
    tips: [
      'Den Aufklärungshubschrauber baust du am Hubschrauberplatz. Geht er verloren, baust du einen neuen.',
      'Flakpanzer sind schwach gegen Bodentruppen. Räum sie mit Panzern weg, bevor der Aufklärer kommt.',
      'Für ein Bild muss der Aufklärer eine Weile ruhig im markierten Kreis stehen.',
    ],
    debriefing: [
      { speaker: 'rabenau', text: 'Bild eins: eine Felswand. Bild zwei, zwanzig Minuten später: dieselbe Wand, und der Schatten ist gewandert. In die falsche Richtung.' },
      { speaker: 'veit', text: 'Der Schatten ist aufgemalt?' },
      { speaker: 'rabenau', text: 'Auf ein Tor. Sechs Meter hoch, und unten verschwinden zwei Schienen darin. Hinter diesem Berg wohnt jemand, Leutnant.' },
    ],
    par: 660, seed: 12, karte: 'hochgebirge', player: 'halmark', chef: 'rabenau', enemy: 'thalvor', tageszeit: 'mittag', jahreszeit: 'winter', start: { player: 'basis', enemy: 'keine' }, salt: 3400, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'hubplatz', 'turm', 'bunker'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'scharf', 'spaeher', 'panzer', 'jaeger', 'haubitze', 'flak', 'werkstatt', 'heli', 'transport', 'kundschafter', 'lkw'] },
    anfang: 'kar', schluss: 'schatten',
    szenen: [
      {
        id: 'kar',
        bilder: [
          { dauer: 6.8, blick: [56, 0], dist: [56, 42], neigung: [28, 22], drehung: [35, 15] },
          { dauer: 6.2, blick: [-66, 0], nach: [-56, 0], dist: [50, 38], neigung: [32, 26], drehung: [-15, 5] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'rabenau', text: 'Kein Vogel, keine Gämse, nicht einmal ein Fuchs. Aber sechs Rohre, die in den Himmel zeigen.' },
          { ab: 6.6, speaker: 'rabenau', text: 'Wir bauen einen Hubschrauberplatz. Und dann räumen wir den Rahmen für ein schönes Bild frei.' },
        ],
      },
      {
        id: 'schatten',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [
          { dauer: 6, blick: [56, 0], dist: [44, 30], neigung: [40, 60], drehung: [0, 10] },
          { dauer: 6.6, blick: [56, 0], dist: [24, 54], neigung: [20, 34], drehung: [-10, 20] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'rabenau', text: 'Halt sie ruhig. Noch ruhiger. Und jetzt. Danke, das war sehr hübsch.' },
          { ab: 5.8, speaker: 'rabenau', text: 'Guter Berg. Nur wirft ein Berg seinen Schatten nicht nach Süden.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'pioniere', at: [-56, 6], count: 1 },
      { side: 1, kind: 'kraftwerk', at: [66, 18] },
      { side: 1, kind: 'turm', at: [46, 10] },
      { side: 1, kind: 'turm', at: [46, -10] },
      { side: 1, kind: 'flak', at: [20, -40], count: 1, order: 'posten' },
      { side: 1, kind: 'raketen', at: [16, -36], count: 1, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [22, -34], count: 2, order: 'posten' },
      { side: 1, kind: 'flak', at: [50, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [48, 6], count: 2, order: 'posten' },
      { side: 1, kind: 'panzer', at: [42, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'soeldner', at: [54, -8], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'auge', text: 'Baue einen Aufklärungshubschrauber', done: { type: 'have', kind: 'kundschafter', count: 1 } },
      { id: 'bild1', text: 'Mach mit dem Aufklärer ein Bild vom Nordgrat', hidden: true, done: { type: 'arbeit', kind: 'kundschafter', at: [20, -40], r: 9, seconds: 15 }, marker: { at: [20, -40], r: 9 } },
      { id: 'bild2', text: 'Mach mit dem Aufklärer ein Bild von der Felswand', hidden: true, done: { type: 'arbeit', kind: 'kundschafter', at: [56, 0], r: 9, seconds: 30 }, marker: { at: [56, 0], r: 9 } },
      { id: 'heli', text: 'Baue drei Kampfhubschrauber', optional: true, done: { type: 'have', kind: 'heli', count: 3 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        { type: 'scout', at: [20, -40], r: 8 },
        funk('rabenau', 'Kaserne, Fahrzeugwerk, Hubschrauberplatz. Und stellt etwas gegen Panzer hin, die haben uns landen sehen.'),
      ] },
      { id: 'oben', when: { type: 'objective', id: 'auge', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'bild1' }, { type: 'reveal', objective: 'bild2' }, { type: 'scout', at: [52, 0], r: 13 },
        funk('rabenau', 'Aufklärer steht bereit. Er fliegt erst, wenn die Flugabwehr schläft. Und zwar für immer.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 160 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2, schuetzen: 2 }, at: [40, 36], order: 'angriff' },
      ] },
      { id: 'w2', when: { type: 'time', at: 320 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 1 }, at: [40, -20], order: 'angriff' },
        funk('losch', 'Hier Losch. Dieses Gebirge ist Privatbesitz. Fotografieren verboten.'),
      ] },
      { id: 'w3', when: { type: 'time', at: 500 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, heli: 2 }, at: [42, 34], order: 'angriff' },
      ] },
      { id: 'erstes', when: { type: 'objective', id: 'bild1', status: 'erfuellt' }, actions: [
        funk('rabenau', 'Das war das Panorama. Jetzt das Porträt.'),
      ] },
      { id: 'zweites', when: { type: 'objective', id: 'bild2', status: 'erfuellt' }, actions: [
        falsch('thoma', 'Hier Thoma. Rabenau, löschen Sie die Bilder. Da ist nur Fels.'),
        funk('rabenau', 'Thoma würde sagen: Schreib es auf. Die Glocke kenne ich inzwischen.'),
      ] },
    ],
  },
];
