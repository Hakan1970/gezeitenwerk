import { falsch, funk } from './funk';
import type { MissionDef } from './types';

/** Ragna Thoma, Halmark: hält Mauern, verliert ihre eigene und holt sie sich zurück */
export const THOMA: MissionDef[] = [
  // Halten mit Basis: Der Pass bleibt zu, bis der Schneesturm ihn schließt
  {
    id: 'eisentor', title: 'Der elfte Winter', region: 'Eisentor, oberer Pass', mapPos: { x: 24, y: 24 },
    teaser: 'Halte das Eisentor, bis der Schnee den Pass schließt.',
    erzaehler: 'Am Eisentor gibt es ein Tor, einen Ofen und ein Wachbuch. Seit elf Wintern schreibt Ragna Thoma hinein, wer kommt und wer geht. Meistens schreibt sie: niemand.',
    briefing: [
      { speaker: 'brandt', text: 'Dritter Tag. Varnholt will über den oberen Pass, Kommandantin. Ich kann Ihnen niemanden schicken.' },
      { speaker: 'thoma', text: 'Sie haben mir in elf Jahren niemanden geschickt, Herr Oberst. Wir kommen zurecht.' },
      { speaker: 'brandt', text: 'In acht Minuten ist der Sturm da. Danach kommt dort oben niemand mehr durch.' },
    ],
    tips: [
      'Thomas Türme halten mehr aus und treffen härter. Bau sie dicht zusammen und denk an den Strom.',
      'In einen Felsbunker passen drei Trupps. Drinnen sind sie fast unverwundbar.',
      'Das Torhaus steht vor der Basis. Fällt es, ist der Pass offen.',
    ],
    debriefing: [
      { speaker: 'thoma', text: 'Eintrag, dritter Tag: Varnholt, etwa vierzig Fahrzeuge. Nicht durchgelassen.' },
      { speaker: 'veit', text: 'Und die Zeile darüber? Drei Uhr nachts, „ein Wagen auf Schienen, schwarz, ohne Nummer“?' },
      { speaker: 'thoma', text: 'Der ist unten abgebogen, zur Winterstrecke. Die ist seit neun Jahren gesperrt. Ich schreibe nur auf, was ich sehe.' },
    ],
    par: 500, seed: 6, karte: 'hochgebirge', player: 'halmark', chef: 'thoma', enemy: 'varnholt', tageszeit: 'abend', jahreszeit: 'winter', wetter: 'schneesturm', start: { player: 'basis', enemy: 'keine' }, salt: 2200, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'turm', 'bunker', 'minen'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'spaeher', 'panzer', 'werkstatt'] },
    anfang: 'tor', schluss: 'schnee',
    szenen: [
      {
        id: 'tor',
        bilder: [
          { dauer: 6.4, blick: { tag: 'tor' }, dist: [34, 24], neigung: [22, 18], drehung: [35, 10] },
          { dauer: 6.6, blick: [-30, 0], nach: [-10, 0], dist: [30, 46], neigung: [20, 24], drehung: [80, 60] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'thoma', text: 'Ein Tor, zwei Lampen, ein Ofen, der nur auf einer Seite warm wird.' },
          { ab: 6.2, speaker: 'thoma', text: 'Und da unten vierzig Fahrzeuge, die meinen, das sei nicht viel. Holz nachlegen.' },
        ],
      },
      {
        id: 'schnee',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [
          { dauer: 6, blick: { tag: 'tor' }, dist: [26, 20], neigung: [20, 16], drehung: [-20, 0] },
          { dauer: 6.6, blick: { tag: 'tor' }, dist: [20, 60], neigung: [16, 34], drehung: [0, 25] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'thoma', text: 'Jetzt schneit es richtig. Tor zu, Riegel vor.' },
          { ab: 5.6, speaker: 'thoma', text: 'Wer jetzt noch durchwill, muss bis April warten. Oder höflich fragen.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'lage', at: [-34, 0], tag: 'tor' },
      { side: 0, kind: 'bunker', at: [-26, -12] },
      { side: 0, kind: 'bunker', at: [-26, 12] },
      { side: 0, kind: 'kraftwerk', at: [-56, -14] },
      { side: 0, kind: 'schuetzen', at: [-30, 4], count: 3 },
      { side: 0, kind: 'raketen', at: [-30, -4], count: 2 },
    ],
    objectives: [
      { id: 'tuerme', text: 'Baue drei Geschütztürme', done: { type: 'have', kind: 'turm', count: 3 } },
      { id: 'halten', text: 'Halte das Torhaus, bis der Schnee den Pass schließt', done: { type: 'time', at: 480 }, fail: { type: 'dead', tag: 'tor' }, clock: 480, marker: { at: [-34, 0], r: 9 } },
      { id: 'bunker', text: 'Baue zwei weitere Felsbunker', optional: true, done: { type: 'have', kind: 'bunker', count: 4 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        funk('thoma', 'Die Leute in die Bunker, die Baufahrzeuge nach vorn. Drei Türme, und keiner steht allein.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 85 }, actions: [
        { type: 'spawn', side: 1, units: { schuetzen: 3, panzer: 1 }, at: [40, -20], order: 'angriff', to: [-34, 0] },
      ] },
      { id: 'w2', when: { type: 'time', at: 170 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, raketen: 2 }, at: [42, 24], order: 'angriff', to: [-34, 0] },
        funk('grat', 'Hier Grat, Varnholt. Kommandantin, ich habe Lampen für eine Grube dabei. Lassen Sie uns durch.'),
        funk('thoma', 'Mit Lampen kommt man bei mir durch, Herr Major. Mit Panzern nicht.'),
      ] },
      { id: 'w3', when: { type: 'time', at: 260 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, sturm: 2, moerser: 2 }, at: [42, -24], order: 'angriff', to: [-34, 0] },
      ] },
      { id: 'befehl', when: { type: 'time', at: 320 }, actions: [
        falsch('brandt', 'Hier Brandt. Öffnen Sie das Tor, Kommandantin. Der Pass wird aufgegeben.'),
        funk('thoma', 'Schriftlich, Herr Oberst. Und läuten Sie nicht dabei.'),
      ] },
      { id: 'w4', when: { type: 'time', at: 350 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 4, raketen: 3 }, at: [42, 20], order: 'angriff', to: [-34, 0] },
        { type: 'spawn', side: 1, units: { schuetzen: 2, moerser: 1 }, at: [40, -24], order: 'angriff', to: [-34, 0] },
      ] },
      { id: 'sturm', when: { type: 'time', at: 420 }, actions: [
        funk('thoma', 'Ich sehe die eigene Hand nicht mehr. Noch eine Minute, dann hält der Pass sich selbst.'),
      ] },
    ],
  },
  // Rückzug ohne Basis: drei Stellungen nacheinander, dazwischen fahren die Wagen
  {
    id: 'drei-mauern', title: 'Drei Mauern', region: 'Straße nach Sankt Orla', mapPos: { x: 32, y: 46 },
    teaser: 'Bring ein ganzes Dorf ins Tal und gib dabei keine Mauer zu früh auf.',
    erzaehler: 'Eine Mauer ist gut, sagt Thoma. Drei sind besser, denn dann kann man zwei davon verlieren. In Sankt Orla stehen fünf Wagen mit Menschen, die das gern glauben möchten.',
    briefing: [
      { speaker: 'thoma', text: 'Vierzehnter Tag. Sankt Orla liegt zwischen den Fronten, und Halmark hat mich vom Eisentor hierher befohlen. Schriftlich. Mit Stempel.' },
      { speaker: 'veit', text: 'Den Befehl kennt bei uns niemand, Kommandantin.' },
      { speaker: 'thoma', text: 'Dann klären wir das später. Hier stehen fünf Wagen voller Leute. Wir gehen rückwärts, von Mauer zu Mauer, und zwar langsam.' },
    ],
    tips: [
      'Halte die erste Mauer, bis die Wagen losfahren. Danach zieh dich mit ihnen zur nächsten zurück.',
      'An der zweiten und dritten Mauer stehen Türme und Bunker bereit. Trupps im Bunker halten viel aus.',
      'Schick die Wagen nicht ohne Begleitung voraus. Vom Hang kommen Angreifer von der Seite.',
    ],
    debriefing: [
      { speaker: 'thoma', text: 'Hundertsechzig Leute, vier Hunde, eine Standuhr. Alle durch.' },
      { speaker: 'veit', text: 'Kommandantin, am Eisentor antwortet niemand. Seit Sie weg sind, hängt dort eine andere Fahne.' },
      { speaker: 'thoma', text: 'Elf Winter. Und dann nehmen sie es mit einem Stempel.' },
    ],
    par: 300, seed: 11, player: 'halmark', chef: 'thoma', enemy: 'varnholt', tageszeit: 'morgen', jahreszeit: 'winter', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    allowed: { buildings: [], units: [] },
    anfang: 'dorf', schluss: 'uhr',
    szenen: [
      {
        id: 'dorf',
        bilder: [
          { dauer: 6.6, blick: { tag: 'wagen' }, dist: [32, 22], neigung: [22, 18], drehung: [-35, -10] },
          { dauer: 6.6, blick: [30, 0], nach: [44, 0], dist: [34, 48], neigung: [22, 26], drehung: [70, 90] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'thoma', text: 'Die Standuhr kommt mit. Ich diskutiere nicht mit einer Neunzigjährigen.' },
          { ab: 6.4, speaker: 'thoma', text: 'Varnholt ist in einer Minute da. Erste Mauer, das ist die Reihe Schlitten dort vorn.' },
        ],
      },
      {
        id: 'uhr',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [{ dauer: 8.4, blick: [-46, 0], dist: [26, 50], neigung: [18, 30], drehung: [-15, 20] }],
        zeilen: [
          { ab: 0.5, speaker: 'thoma', text: 'Alle da? Dann stellt die Uhr auf. Sie geht elf Minuten vor, das war schon immer so.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'laster', at: [14, 0], count: 5, tag: 'wagen', last: 'verwundete' },
      { side: 0, kind: 'panzer', at: [26, 4], count: 2 },
      { side: 0, kind: 'jaeger', at: [24, -6], count: 2 },
      { side: 0, kind: 'schuetzen', at: [26, 0], count: 3 },
      { side: 0, kind: 'raketen', at: [22, 2], count: 2 },
      { side: 0, kind: 'pioniere', at: [16, 6], count: 2 },
      { side: 0, kind: 'bunker', at: [-10, -12] },
      { side: 0, kind: 'turm', at: [-8, 12] },
      { side: 0, kind: 'kraftwerk', at: [-26, 16] },
      { side: 0, kind: 'bunker', at: [-44, -10] },
      { side: 0, kind: 'turm', at: [-42, 8] },
      { side: 0, kind: 'kraftwerk', at: [-60, 12] },
    ],
    // die „Reihe Schlitten“ aus der Anfangsszene; Wracks sperren keinen Weg, ohne Salz gibt es nichts zu bergen
    wracks: [-13, -8.5, -4, 4, 8.5, 13].map((z) => ({ kind: 'lkw' as const, side: 0 as const, at: [34, z] as [number, number], salz: 0 })),
    objectives: [
      { id: 'eins', text: 'Halte die erste Mauer, bis alle eingestiegen sind', done: { type: 'time', at: 70 }, fail: { type: 'dead', tag: 'wagen', count: 3 }, clock: 70, marker: { at: [24, 0], r: 13 } },
      { id: 'zwei', text: 'Bring drei Wagen hinter die zweite Mauer', hidden: true, done: { type: 'inZone', at: [-20, 0], r: 12, count: 3, tag: 'wagen' }, fail: { type: 'dead', tag: 'wagen', count: 3 }, marker: { at: [-20, 0], r: 12 } },
      { id: 'halt', text: 'Halte die zweite Mauer, bis die Straße geräumt ist', hidden: true, done: { type: 'after', trigger: 'mauer2', seconds: 60 }, fail: { type: 'dead', tag: 'wagen', count: 3 }, marker: { at: [-12, 0], r: 13 } },
      { id: 'heim', text: 'Bring die Wagen durch die dritte Mauer ins Tal', hidden: true, done: { type: 'angekommen', tag: 'wagen', count: 3 }, fail: { type: 'dead', tag: 'wagen', count: 3 }, marker: { at: [-64, 0], r: 9 } },
      { id: 'alle', text: 'Alle fünf Wagen kommen an', optional: true, done: { type: 'angekommen', tag: 'wagen', count: 5 }, fail: { type: 'dead', tag: 'wagen', count: 1 } },
    ],
    triggers: [
      { id: 'w1', when: { type: 'time', at: 12 }, actions: [
        funk('thoma', 'Da sind sie. Die Wagen bleiben hinten. Wir stehen hier, bis der letzte Hund eingestiegen ist.'),
        { type: 'spawn', side: 1, units: { schuetzen: 2, panzer: 1 }, at: [58, -6], order: 'angriff', to: [22, 0] },
      ] },
      { id: 'w2', when: { type: 'time', at: 44 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 1, schuetzen: 2 }, at: [58, 8], order: 'angriff', to: [22, 0] },
      ] },
      { id: 'ab1', when: { type: 'objective', id: 'eins', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'zwei' }, { type: 'scout', at: [-14, 0], r: 16 },
        funk('thoma', 'Alle drin. Erste Mauer aufgeben, zurück zur zweiten! Und niemand rennt.'),
        { type: 'spawn', side: 1, units: { panzer: 1, raketen: 1 }, at: [60, 0], order: 'angriff' },
      ] },
      { id: 'mauer2', when: { type: 'objective', id: 'zwei', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'halt' },
        funk('veit', 'Hier Veit. Auf der Straße hinter euch liegt ein Baum. Eine Minute, dann ist er weg.'),
        { type: 'spawn', side: 1, units: { panzer: 2, sturm: 1 }, at: [40, 30], order: 'angriff', to: [-10, 4] },
      ] },
      { id: 'seite', when: { type: 'after', trigger: 'mauer2', seconds: 28 }, actions: [
        funk('thoma', 'Von der Seite auch noch. Der Turm bleibt auf der Straße, der Rest dreht sich um.'),
        { type: 'spawn', side: 1, units: { schuetzen: 2, moerser: 1 }, at: [36, -36], order: 'angriff', to: [-12, -4] },
      ] },
      { id: 'ab2', when: { type: 'objective', id: 'halt', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'heim' }, { type: 'ausgang', tag: 'wagen', at: [-64, 0], r: 9 },
        falsch('brandt', 'Hier Brandt. Kommandantin Thoma, halten Sie an. Die Wagen fahren zurück ins Dorf.'),
        funk('thoma', 'Ein Oberst, der Leute zurück unter Beschuss schickt, und dahinter eine Glocke. Weiterfahren.'),
        { type: 'spawn', side: 1, units: { panzer: 3, raketen: 1 }, at: [44, 0], order: 'angriff' },
      ] },
    ],
  },
  // Belagerung der eigenen Festung: Sie kennt jeden Stein und die Stelle, an der es zieht
  {
    id: 'eigene-mauer', title: 'Die eigene Mauer', region: 'Eisentor, oberer Pass', mapPos: { x: 20, y: 30 },
    teaser: 'Die Revision sitzt im Eisentor. Niemand weiß besser, wie man dort hineinkommt.',
    erzaehler: 'Wer elf Jahre lang eine Mauer repariert, der weiß, wo sie dünn ist. Thoma hat es nie gemeldet. Sie hat nur jeden Herbst ein Brett davorgestellt.',
    briefing: [
      { speaker: 'thoma', text: 'Achtundzwanzigster Tag. In meinem Torhaus sitzt die Revision von Thalvor, verbrennt mein Holz und liest mein Wachbuch.' },
      { speaker: 'brandt', text: 'Warum ausgerechnet ein Wachbuch, Kommandantin?' },
      { speaker: 'thoma', text: 'Weil darin steht, wer vorbeigefahren ist. Offenbar soll das niemand wissen. Ich möchte es wiederhaben, bevor es im Ofen landet.' },
    ],
    tips: [
      'Hinter der Festung stehen zwei Kraftwerke. Ohne sie schweigen alle Türme.',
      'Panzerhaubitzen und Belagerungsgeschütze schießen weiter als jeder Turm.',
      'Das Torhaus lässt sich nicht zerstören. Pioniere nehmen es ein, wenn die Wachen fort sind.',
    ],
    debriefing: [
      { speaker: 'thoma', text: 'Drei Seiten sind herausgerissen, aber ich drücke fest auf. Dreimal derselbe schwarze Wagen, dreimal nachts, dreimal zur Winterstrecke. Und nie zurück.' },
      { speaker: 'brandt', text: 'Am neunten Tag um drei Uhr? Da stand Wagen 13 sechzig Kilometer weiter südlich. Das wissen wir sicher.' },
      { speaker: 'thoma', text: 'Dann war es nicht Wagen 13. Bei mir steht nur, was wahr ist, Herr Oberst.' },
    ],
    par: 700, seed: 8, karte: 'hochgebirge', player: 'halmark', chef: 'thoma', enemy: 'thalvor', tageszeit: 'morgen', jahreszeit: 'winter', start: { player: 'basis', enemy: 'keine' }, salt: 3400, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'geschuetz', 'turm', 'bunker', 'minen'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'scharf', 'spaeher', 'panzer', 'jaeger', 'haubitze', 'flak', 'werkstatt', 'belagerer', 'werfer', 'lkw'] },
    anfang: 'rauch', schluss: 'buch',
    szenen: [
      {
        id: 'rauch',
        bilder: [
          { dauer: 6.8, blick: { tag: 'haus' }, dist: [52, 38], neigung: [26, 20], drehung: [40, 15] },
          { dauer: 6, blick: [-66, 0], nach: [-56, 0], dist: [50, 38], neigung: [32, 26], drehung: [-15, 5] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'thoma', text: 'Sie haben Türme davorgestellt. Dabei zieht es dort vorn gar nicht. Hinten zieht es.' },
          { ab: 6.6, speaker: 'thoma', text: 'Erst der Strom, dann die Türme, dann der Ofen. In dieser Reihenfolge.' },
        ],
      },
      {
        id: 'buch',
        aktionen: [{ type: 'ruhe', an: true }, { type: 'spawn', side: 0, units: { pioniere: 1 }, at: [46, 8], tag: 'wache' }],
        bilder: [
          { dauer: 6.4, blick: { tag: 'wache' }, dist: [28, 18], neigung: [22, 17], drehung: [30, 10] },
          { dauer: 8, blick: { tag: 'wache' }, dist: [15, 40], neigung: [15, 28], drehung: [10, -15] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'thoma', text: 'Da liegt es. Angekohlt, aber der Einband ist aus Leder. Ein Geschenk von mir an mich.' },
          { ab: 6.6, speaker: 'thoma', text: 'Neuer Eintrag. Achtundzwanzigster Tag: Eisentor zurück. Holz ist alle. Sonst nichts Besonderes.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'pioniere', at: [-56, 6], count: 1 },
      { side: 1, kind: 'lage', at: [52, 2], tag: 'haus', schutz: true },
      { side: 1, kind: 'kraftwerk', at: [64, -18], tag: 'strom' },
      { side: 1, kind: 'kraftwerk', at: [64, 20], tag: 'strom' },
      { side: 1, kind: 'turm', at: [36, -10] },
      { side: 1, kind: 'turm', at: [36, 10] },
      { side: 1, kind: 'turm', at: [44, -22] },
      { side: 1, kind: 'panzer', at: [40, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [42, 6], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [46, -6], count: 2, order: 'posten' },
      { side: 1, kind: 'geleit', at: [58, 14], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'strom', text: 'Zerstöre die zwei Kraftwerke hinter der Festung', done: { type: 'dead', tag: 'strom' }, marker: { at: [64, 0], r: 22 } },
      { id: 'haus', text: 'Nimm das Torhaus mit Pionieren ein', done: { type: 'erobert', tag: 'haus' }, marker: { at: [52, 2], r: 10 } },
      { id: 'bleiben', text: 'Halte das Torhaus gegen den Gegenangriff', hidden: true, done: { type: 'after', trigger: 'drin', seconds: 75 }, fail: { type: 'not', of: { type: 'erobert', tag: 'haus' } }, marker: { at: [52, 2], r: 10 } },
      { id: 'schnell', text: 'Rette das Buch in den ersten zwölf Minuten', optional: true, done: { type: 'objective', id: 'haus', status: 'erfuellt' }, fail: { type: 'time', at: 720 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        { type: 'scout', at: [64, -18], r: 7 }, { type: 'scout', at: [64, 20], r: 7 }, { type: 'scout', at: [52, 2], r: 10 },
        funk('thoma', 'Beide Kraftwerke stehen hinten, wo es zieht. Baut die Geschützwerkstatt, dann müssen wir gar nicht erst anklopfen.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 160 }, actions: [
        { type: 'spawn', side: 1, units: { geleit: 2, schuetzen: 2 }, at: [38, -40], order: 'angriff' },
        funk('losch', 'Hier Losch, Revision. Kommandantin, Ihr Posten wurde aufgelöst. Die Unterschrift stammt von Ihnen.'),
      ] },
      { id: 'w2', when: { type: 'time', at: 330 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 2 }, at: [38, 40], order: 'angriff' },
      ] },
      { id: 'w3', when: { type: 'all', of: [{ type: 'time', at: 520 }, { type: 'not', of: { type: 'dead', tag: 'strom' } }] }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 3, raketen: 1 }, at: [40, -34], order: 'angriff' },
      ] },
      { id: 'dunkel', when: { type: 'objective', id: 'strom', status: 'erfuellt' }, actions: [
        funk('thoma', 'Licht aus. Die Türme sind jetzt nur noch Steine, und mit Steinen kenne ich mich aus.'),
      ] },
      { id: 'drin', when: { type: 'objective', id: 'haus', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'bleiben' },
        falsch('brandt', 'Hier Brandt. Thoma, verbrennen Sie das Buch. Das ist ein Befehl.'),
        funk('brandt', 'Hier Brandt. Das war ich nicht. Lesen Sie mir daraus vor, Kommandantin.'),
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 1 }, at: [40, 44], order: 'angriff', to: [48, 4] },
      ] },
      { id: 'gegen', when: { type: 'after', trigger: 'drin', seconds: 30 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 1, soeldner: 1, schuetzen: 1 }, at: [40, -46], order: 'angriff', to: [48, 0] },
      ] },
    ],
  },
];
