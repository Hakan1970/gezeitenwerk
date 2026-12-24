import { falsch, funk } from './funk';
import type { MissionDef } from './types';

/** Mara Flinz, Varnholt: vermisst alte Stollen und findet einen, den sie nicht gezeichnet hat */
export const FLINZ: MissionDef[] = [
  // Schleichen: ein Trupp, drei Messpunkte, Wachen mit Runden
  {
    id: 'messpunkte', title: 'Drei Messpunkte', region: 'Alter Mann, Grubenfeld Kux', mapPos: { x: 58, y: 48 },
    teaser: 'Schleich dich mit einem Messgerät an drei alte Schächte heran.',
    erzaehler: 'Über Tage verläuft sich Mara Flinz in jeder Kleinstadt. Unter Tage findet sie mit geschlossenen Augen nach Hause. Leider liegen die Eingänge zu unter Tage fast immer über Tage.',
    briefing: [
      { speaker: 'hedda', text: 'Achter Tag. Mara, unter dem alten Grubenfeld wackelt nachts der Boden. Meine Leute sagen, da bohrt jemand.' },
      { speaker: 'flinz', text: 'Da kann niemand bohren. Das Feld ist seit sechzig Jahren leer. Ich habe die Karten, ich habe sogar die Karten von den Karten.' },
      { speaker: 'hedda', text: 'Oben steht seit gestern Werkschutz von Thalvor. Vielleicht fragst du die nicht.' },
      { speaker: 'flinz', text: 'Ich frage nie jemanden, der steht. Ich frage den Boden.' },
    ],
    tips: [
      'Die Kreise zeigen, wie weit die Wachen sehen. Bleib außerhalb, dann schießt niemand.',
      'Du brauchst nur Mara Flinz selbst im markierten Kreis. Der zweite Trupp kann warten.',
      'Schlagen sie Alarm, lauf weg. Nach einer Weile geben die Wachen auf.',
    ],
    debriefing: [
      { speaker: 'flinz', text: 'Drei Messungen, drei gleiche Ergebnisse. Unter dem alten Feld verläuft ein Tunnel. Breit genug für ein Gleis.' },
      { speaker: 'hedda', text: 'Und auf deinen Karten?' },
      { speaker: 'flinz', text: 'Nichts. Das kränkt mich, Hedda. Es kränkt mich wirklich.' },
    ],
    par: 200, seed: 13, player: 'varnholt', chef: 'flinz', enemy: 'thalvor', tageszeit: 'nacht', jahreszeit: 'herbst', start: { player: 'keine', enemy: 'keine' }, salt: 0, ai: { on: false },
    allowed: { buildings: [], units: [] },
    schleichen: { r: 10, sekunden: 1.6, vergessen: 8 },
    anfang: 'feld', schluss: 'tunnel',
    szenen: [
      {
        id: 'feld',
        bilder: [
          { dauer: 6.6, blick: { tag: 'mara' }, dist: [26, 18], neigung: [20, 16], drehung: [-35, -10] },
          { dauer: 6, blick: [-40, 0], nach: [-10, 0], dist: [34, 44], neigung: [30, 26], drehung: [20, 40] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'flinz', text: 'Drei Schächte. Drei Mal Ohr an den Boden, drei Mal mitschreiben. Dann sind wir wieder weg.' },
          { ab: 6.6, speaker: 'flinz', text: 'Und leise. Der Boden hört nämlich zurück.' },
        ],
      },
      {
        id: 'tunnel',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [{ dauer: 9.4, blick: { tag: 'mara' }, dist: [18, 13], neigung: [18, 14], drehung: [20, -10] }],
        zeilen: [
          { ab: 0.5, speaker: 'flinz', text: 'Tock, tock, tock. Das ist kein Bohrer. Das sind Räder auf Schienenstößen. Da unten fährt etwas.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'sturm', at: [-64, -34], tag: 'mara' },
      { side: 0, kind: 'schuetzen', at: [-68, -32], tag: 'hilfe' },
      { side: 1, kind: 'schuetzen', at: [-30, -46], order: 'streife', route: [[-28, -30], [-12, -52]] },
      { side: 1, kind: 'schuetzen', at: [-26, 32], order: 'streife', route: [[-26, 44], [-26, 30]] },
      { side: 1, kind: 'schuetzen', at: [-4, -44], order: 'streife', route: [[-2, -12], [-4, -44]] },
      { side: 1, kind: 'schuetzen', at: [-6, 14], order: 'streife', route: [[2, 44], [-6, 14]] },
      { side: 1, kind: 'schuetzen', at: [22, -44], order: 'streife', route: [[34, -30], [20, -46]] },
      { side: 1, kind: 'schuetzen', at: [26, 40], order: 'streife', route: [[40, 28], [24, 42]] },
      { side: 1, kind: 'schuetzen', at: [56, -22], order: 'streife', route: [[62, 0], [54, -24]] },
    ],
    objectives: [
      { id: 'm1', text: 'Bring Mara Flinz zum ersten Schacht', done: { type: 'inZone', at: [-16, 0], r: 7, count: 1, tag: 'mara' }, fail: { type: 'dead', tag: 'mara' }, marker: { at: [-16, 0], r: 7 } },
      { id: 'm2', text: 'Bring Mara Flinz zum zweiten Schacht', hidden: true, done: { type: 'inZone', at: [8, -36], r: 7, count: 1, tag: 'mara' }, fail: { type: 'dead', tag: 'mara' }, marker: { at: [8, -36], r: 7 } },
      { id: 'm3', text: 'Bring Mara Flinz zum dritten Schacht', hidden: true, done: { type: 'inZone', at: [46, -4], r: 7, count: 1, tag: 'mara' }, fail: { type: 'dead', tag: 'mara' }, marker: { at: [46, -4], r: 7 } },
      { id: 'heim', text: 'Bring Mara Flinz mit den Messungen zurück', hidden: true, done: { type: 'inZone', at: [-60, 30], r: 9, count: 1, tag: 'mara' }, fail: { type: 'dead', tag: 'mara' }, marker: { at: [-60, 30], r: 9 } },
      { id: 'leise', text: 'Kein Alarm', optional: true, done: { type: 'objective', id: 'heim', status: 'erfuellt' }, fail: { type: 'alarm' } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 1 }, actions: [
        funk('flinz', 'Der erste Schacht liegt gleich hinter dem Pass, mitten auf der Wiese. Da wächst eine Birke heraus.'),
      ] },
      { id: 'erste', when: { type: 'objective', id: 'm1', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'm2' },
        funk('flinz', 'Schwingung von unten, gleichmäßig, alle zwölf Meter. Merkwürdig. Weiter nach Osten.'),
      ] },
      { id: 'zweite', when: { type: 'objective', id: 'm2', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'm3' },
        funk('flinz', 'Dieselbe Schwingung, und es ist warm. In einem toten Stollen ist es nie warm.'),
      ] },
      { id: 'dritte', when: { type: 'objective', id: 'm3', status: 'erfuellt' }, actions: [
        { type: 'reveal', objective: 'heim' },
        funk('flinz', 'Das dritte Mal dasselbe. Jetzt nach Hause, unten herum, der Süden ist dunkler.'),
        { type: 'spawn', side: 1, units: { schuetzen: 1 }, at: [6, 30], order: 'streife', route: [[-8, 46], [8, 28]] },
      ] },
      { id: 'entdeckt', when: { type: 'alarm' }, actions: [
        funk('kolb', 'Hier Kolb, Werkschutz. Da läuft jemand mit einem Hörrohr über die Wiese. Bitte einmal nachsehen.'),
      ] },
    ],
  },
  // Luftabwehr ohne Basis: Schachteingang halten, der Gegner kommt fast nur von oben
  {
    id: 'wetterleuchten', title: 'Wetterleuchten', region: 'Förderturm Alt Kuxen', mapPos: { x: 76, y: 74 },
    teaser: 'Vierzig Leute sind noch unten. Halte den Schacht gegen alles, was fliegt.',
    erzaehler: 'Mara Flinz hat eine einfache Regel: Was oben fliegt, kommt irgendwann herunter, und meistens an der falschen Stelle. In dieser Nacht steht sie genau dort und hat acht Rohre dabei.',
    briefing: [
      { speaker: 'flinz', text: 'Zwanzigster Tag. Vierzig meiner Leute graben sich von Alt Kuxen aus an den fremden Tunnel heran. Sie brauchen noch fünf Minuten.' },
      { speaker: 'hedda', text: 'Und der Lärm am Himmel?' },
      { speaker: 'flinz', text: 'Hubschrauber von Thalvor. Die wollen den Schacht zuwerfen. Ich habe zwei Flakburgen und sehr schlechte Laune.' },
    ],
    tips: [
      'Flakburgen beherrschen den Himmel weit im Umkreis. Bring sie als Erstes links und rechts neben den Schacht.',
      'Raketentrupps treffen Hubschrauber und Panzer. Halte sie beim Schacht.',
      'Pioniere reparieren auch den Stolleneingang. Lass sie dort stehen.',
    ],
    debriefing: [
      { speaker: 'flinz', text: 'Alle vierzig oben. Und sie haben etwas mitgebracht: eine Schwelle. Frisch geteert, Stempel vom vorigen Sommer.' },
      { speaker: 'hedda', text: 'Vom vorigen Sommer? Da war noch gar kein Krieg.' },
      { speaker: 'flinz', text: 'Eben. Da hat jemand sehr früh angefangen, sich zu verstecken.' },
    ],
    par: 330, seed: 5, player: 'varnholt', chef: 'flinz', enemy: 'thalvor', tageszeit: 'nacht', jahreszeit: 'herbst', start: { player: 'keine', enemy: 'keine' }, salt: 0, zuschlag: { schwer: 0.18 }, ai: { on: false },
    allowed: { buildings: [], units: [] },
    anfang: 'himmel', schluss: 'schwelle',
    szenen: [
      {
        id: 'himmel',
        bilder: [
          { dauer: 6.4, blick: { tag: 'schacht' }, dist: [36, 24], neigung: [22, 16], drehung: [-30, -5] },
          { dauer: 6.2, blick: { tag: 'schacht' }, nach: [-10, 0], dist: [28, 46], neigung: [18, 26], drehung: [40, 60] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'flinz', text: 'Unten graben sie, oben brummt es. Ich weiß genau, wo ich jetzt lieber wäre.' },
          { ab: 6.4, speaker: 'flinz', text: 'Rohre nach Osten. Und niemand schießt auf Sterne, die bewegen sich nicht.' },
        ],
      },
      {
        id: 'schwelle',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [{ dauer: 9.2, blick: { tag: 'schacht' }, dist: [22, 44], neigung: [16, 28], drehung: [-10, 20] }],
        zeilen: [
          { ab: 0.5, speaker: 'flinz', text: 'Achtunddreißig, neununddreißig, vierzig. Tor zu. Von mir aus darf es jetzt regnen, was es will.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'stollen', at: [-30, 0], tag: 'schacht' },
      { side: 0, kind: 'flakburg', at: [-58, 12], count: 1, tag: 'burg' },
      { side: 0, kind: 'flakburg', at: [-58, -12], count: 1, tag: 'burg' },
      { side: 0, kind: 'flak', at: [-60, 4], count: 1 },
      { side: 0, kind: 'raketen', at: [-56, 4], count: 3 },
      { side: 0, kind: 'schuetzen', at: [-56, -4], count: 3 },
      { side: 0, kind: 'panzer', at: [-54, 0], count: 1 },
      { side: 0, kind: 'pioniere', at: [-34, 4], count: 2 },
    ],
    objectives: [
      { id: 'stellung', text: 'Bring die Truppe zum Schacht', done: { type: 'inZone', at: [-30, 0], r: 13, count: 6 }, marker: { at: [-30, 0], r: 13 } },
      { id: 'halten', text: 'Halte den Schacht, bis alle vierzig oben sind', done: { type: 'time', at: 300 }, fail: { type: 'dead', tag: 'schacht' }, clock: 300, marker: { at: [-30, 0], r: 10 } },
      { id: 'burgen', text: 'Beide Flakburgen überstehen die Nacht', optional: true, done: { type: 'objective', id: 'halten', status: 'erfuellt' }, fail: { type: 'dead', tag: 'burg', count: 1 } },
    ],
    triggers: [
      { id: 'w1', when: { type: 'time', at: 24 }, actions: [
        funk('flinz', 'Zwei Stück, tief, von Osten. Lasst sie nah heran, dann lohnt es sich.'),
        { type: 'spawn', side: 1, units: { heli: 2 }, at: [40, 0], order: 'angriff', to: [-30, 0] },
      ] },
      { id: 'w2', when: { type: 'time', at: 60 }, actions: [
        { type: 'spawn', side: 1, units: { heli: 3, geleit: 3 }, at: [40, -34], order: 'angriff', to: [-30, 0] },
        { type: 'spawn', side: 1, units: { schuetzen: 3 }, at: [10, 36], order: 'angriff', to: [-30, 0] },
      ] },
      { id: 'stimme', when: { type: 'time', at: 100 }, actions: [
        falsch('hedda', 'Hier Hedda. Mara, der Südeingang ist offen, da kommen sie hinein. Schick alle nach Süden.'),
        { type: 'frage', id: 'sued', text: 'Heddas Stimme will die Truppe im Süden haben. Es knistert, und dahinter klingt etwas. Was tust du?', optionen: ['Alle nach Süden', 'Beim Schacht bleiben'], zeit: 18, sonst: 0 },
      ] },
      { id: 'geglaubt', when: { type: 'wahl', frage: 'sued', wahl: 0 }, actions: [
        funk('flinz', 'Moment. Alt Kuxen hat gar keinen Südeingang. Zurück, sofort zurück!'),
        { type: 'spawn', side: 1, units: { heli: 2, soeldner: 1 }, at: [30, -20], order: 'angriff', to: [-30, 0] },
      ] },
      { id: 'erkannt', when: { type: 'wahl', frage: 'sued', wahl: 1 }, actions: [
        funk('flinz', 'Alt Kuxen hat keinen Südeingang. Wer eine Grube fälschen will, sollte vorher eine besuchen.'),
        { type: 'spawn', side: 0, units: { raketen: 1, schuetzen: 1 }, at: [-40, 4] },
      ] },
      { id: 'w3', when: { type: 'time', at: 150 }, actions: [
        { type: 'spawn', side: 1, units: { heli: 3 }, at: [40, 20], order: 'angriff', to: [-30, 0] },
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 1 }, at: [34, 0], order: 'angriff', to: [-30, 0] },
      ] },
      { id: 'w4', when: { type: 'time', at: 205 }, actions: [
        funk('flinz', 'Zwanzig sind oben. Die andere Hälfte klettert noch. Nachladen!'),
        { type: 'spawn', side: 1, units: { heli: 3, panzer: 2, raketen: 1 }, at: [38, -30], order: 'angriff', to: [-30, 0] },
      ] },
      { id: 'w5', when: { type: 'time', at: 250 }, actions: [
        { type: 'spawn', side: 1, units: { heli: 3, panzer: 1, geleit: 1 }, at: [40, 6], order: 'angriff', to: [-30, 0] },
      ] },
    ],
  },
  // Stollennetz quer durch das Gebiet des Gegners, dann der Durchbruch
  {
    id: 'unter-dem-haltepunkt', title: 'Unter dem Haltepunkt', region: 'Unter der Weißen Pfanne', mapPos: { x: 44, y: 64 },
    teaser: 'Grab dir einen Weg unter dem Gegner hindurch bis zu einem Tunnel, den es nicht gibt.',
    erzaehler: 'Es gibt zwei Arten, an einer Armee vorbeizukommen. Die eine ist laut. Mara Flinz hat Spitzhacken verteilen lassen, zweihundert Stück, und Filzschuhe.',
    briefing: [
      { speaker: 'flinz', text: 'Neunundzwanzigster Tag. Der fremde Tunnel kommt aus Westen, vom Rabenkar. Und er hört genau unter dem Haltepunkt 47 auf.' },
      { speaker: 'hedda', text: 'Unter dem Haltepunkt? Da ist nichts. Da ist eine Bank und ein Fahrplan.' },
      { speaker: 'flinz', text: 'Dann schauen wir unter die Bank. Zwei neue Stolleneingänge, und dann brechen wir durch.' },
    ],
    tips: [
      'Stolleneingänge sind unterirdisch verbunden. Trupps gehen am einen hinein und kommen am anderen heraus.',
      'Baufahrzeuge brauchen freie Bahn. Räum erst den Bauplatz, dann schick sie los.',
      'Flakburgen sind bei Flinz billig, und Thalvor schickt gern Hubschrauber.',
    ],
    debriefing: [
      { speaker: 'flinz', text: 'Hinter der letzten Wand lag eine Grubenkarte. Sauber gezeichnet, vom Rabenkar bis zum Haltepunkt 47. Mit Halle, Ofen und Küche.' },
      { speaker: 'hedda', text: 'Wer zeichnet so etwas und unterschreibt nicht?' },
      { speaker: 'flinz', text: 'Unten rechts steht ein Kürzel der Grubenaufsicht. Unserer Grubenaufsicht, Hedda. Den Rest hat jemand abgeschnitten.' },
    ],
    par: 780, seed: 6, karte: 'schlucht', player: 'varnholt', chef: 'flinz', enemy: 'thalvor', tageszeit: 'abend', jahreszeit: 'herbst', start: { player: 'basis', enemy: 'keine' }, salt: 3200, ai: { on: false },
    allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'schmiede', 'turm', 'stollen'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'sturm', 'brand', 'panzer', 'moerser', 'flak', 'werkstatt', 'bohrer', 'flakburg', 'sanitaeter'] },
    anfang: 'bank', schluss: 'karte',
    szenen: [
      {
        id: 'bank',
        bilder: [
          { dauer: 6.2, blick: [-66, 0], nach: [-54, 0], dist: [48, 36], neigung: [30, 24], drehung: [-20, 5] },
          { dauer: 6.8, blick: [0, 0], nach: [44, 0], dist: [46, 52], neigung: [28, 30], drehung: [30, 45] },
        ],
        zeilen: [
          { ab: 0.5, speaker: 'flinz', text: 'Helme auf, Filzschuhe an. Wer singt, singt leise.' },
          { ab: 6, speaker: 'flinz', text: 'Dort drüben stehen sie und bewachen eine leere Wiese. Das ist sehr nett. So weiß ich, wo ich graben muss.' },
        ],
      },
      {
        id: 'karte',
        aktionen: [{ type: 'ruhe', an: true }],
        bilder: [{ dauer: 13, blick: [46, 0], dist: [34, 16], neigung: [26, 16], drehung: [30, -10] }],
        zeilen: [
          { ab: 0.5, speaker: 'flinz', text: 'Schienen, Lampen, eine Kaffeekanne. Noch warm. Der Zug ist vor einer Stunde abgefahren.' },
          { ab: 6.8, speaker: 'flinz', text: 'Aber die Karte haben sie hängen lassen. Der Tunnel führt weiter. Und oben drüber ist eine Bank.' },
        ],
      },
    ],
    place: [
      { side: 0, kind: 'pioniere', at: [-56, 6], count: 1 },
      { side: 1, kind: 'kraftwerk', at: [64, 14] },
      { side: 1, kind: 'turm', at: [40, 12] },
      { side: 1, kind: 'turm', at: [42, -12] },
      { side: 1, kind: 'schuetzen', at: [-12, -34], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [-6, -38], count: 1, order: 'posten' },
      { side: 1, kind: 'geleit', at: [18, 34], count: 2, order: 'posten' },
      { side: 1, kind: 'schuetzen', at: [22, 38], count: 1, order: 'posten' },
      { side: 1, kind: 'panzer', at: [44, 0], count: 2, order: 'posten' },
      { side: 1, kind: 'raketen', at: [46, 4], count: 2, order: 'posten' },
      { side: 1, kind: 'soeldner', at: [48, -4], count: 1, order: 'posten' },
    ],
    objectives: [
      { id: 'nord', text: 'Baue einen Stolleneingang im Norden', done: { type: 'have', kind: 'stollen', count: 1, at: [-8, -36], r: 14 }, marker: { at: [-8, -36], r: 14 } },
      { id: 'sued', text: 'Baue einen Stolleneingang im Südosten', done: { type: 'have', kind: 'stollen', count: 1, at: [20, 36], r: 14 }, marker: { at: [20, 36], r: 14 } },
      { id: 'wand', text: 'Brecht mit Pionieren in den fremden Tunnel durch', hidden: true, done: { type: 'arbeit', kind: 'pioniere', at: [46, 0], r: 9, seconds: 70 }, marker: { at: [46, 0], r: 9 }, eingang: { dx: 4, dz: -3, grad: -30 } },
      { id: 'netz', text: 'Baue insgesamt vier Stolleneingänge', optional: true, done: { type: 'have', kind: 'stollen', count: 4 } },
    ],
    triggers: [
      { id: 'los', when: { type: 'time', at: 2 }, actions: [
        { type: 'scout', at: [-8, -36], r: 12 }, { type: 'scout', at: [20, 36], r: 12 },
        funk('flinz', 'Zwei Punkte auf der Karte, zwei Löcher im Boden. Vorher bitte die Leute wegräumen, die darauf stehen.'),
      ] },
      { id: 'w1', when: { type: 'time', at: 150 }, actions: [
        { type: 'spawn', side: 1, units: { heli: 1, geleit: 2 }, at: [40, -36], order: 'angriff' },
      ] },
      { id: 'w2', when: { type: 'time', at: 320 }, actions: [
        { type: 'spawn', side: 1, units: { heli: 2, panzer: 1 }, at: [42, 34], order: 'angriff' },
        funk('losch', 'Hier Losch, Revision. Dieses Gelände ist nicht unterkellert. Ich gebe Ihnen das gern schriftlich.'),
      ] },
      { id: 'w3', when: { type: 'time', at: 500 }, actions: [
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 2 }, at: [42, -30], order: 'angriff' },
      ] },
      { id: 'beide', when: { type: 'all', of: [{ type: 'objective', id: 'nord', status: 'erfuellt' }, { type: 'objective', id: 'sued', status: 'erfuellt' }] }, actions: [
        { type: 'reveal', objective: 'wand' }, { type: 'scout', at: [46, 0], r: 13 },
        funk('flinz', 'Beide Eingänge stehen. Jetzt hört ihr es auch, nicht wahr? Räder. Direkt vor uns. Zur Wand!'),
      ] },
      { id: 'durchbruch', when: { type: 'all', of: [{ type: 'after', trigger: 'beide', seconds: 20 }, { type: 'inZone', at: [46, 0], r: 16, count: 3 }] }, actions: [
        falsch('hedda', 'Hier Hedda. Mara, sofort aufhören, der Stollen stürzt ein!'),
        funk('hedda', 'Hier Hedda. Ich sitze beim Abendbrot. Wer ist das?'),
        { type: 'spawn', side: 1, units: { panzer: 2, geleit: 1 }, at: [44, 40], order: 'angriff', to: [44, 2] },
      ] },
    ],
  },
];
