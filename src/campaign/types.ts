/**
 * Beschreibung einer Mission als reine Daten. Die Simulation führt sie aus (src/sim/mission.ts),
 * die Bedienung zeigt Briefing und Karte daraus an. Kein DOM, kein three.js.
 */
import type { BuildingKind, ChefId, Difficulty, FactionId, Jahreszeit, Kind, Last, MapKind, Side, SpeakerId, SuperId, Tageszeit, UnitKind, WagenArt, WetterArt } from '../shared/types';

/**
 * Ort in Kartenachsen: u läuft von der Basis des Menschen (-69) zur Basis des Gegners (+69),
 * v quer dazu, [0, 0] ist die Kartenmitte. Die Simulation rückt den Ort auf die nächste freie Stelle.
 */
export type Spot = [u: number, v: number];

export type Condition =
  /** Sekunden seit Missionsbeginn */
  | { type: 'time'; at: number }
  /** Sekunden seit ein Auslöser gefeuert hat */
  | { type: 'after'; trigger: string; seconds: number }
  | { type: 'objective'; id: string; status: 'erfuellt' | 'gescheitert' }
  /** vom Menschen insgesamt abgeliefertes Salz */
  | { type: 'mined'; amount: number }
  /** so viele fertige Einheiten oder Gebäude dieser Art besitzt die Seite (sonst 0) gerade; mit at und r zählen nur die in diesem Gebiet */
  | { type: 'have'; kind: Kind; count: number; side?: Side; at?: Spot; r?: number }
  /** mindestens count (sonst alle) mit dieser Marke sind zerstört; gilt erst, wenn es sie gab */
  | { type: 'dead'; tag: string; count?: number }
  /** count Einheiten der Seite (sonst 0) stehen im Gebiet; mit tag nur diese */
  | { type: 'inZone'; at: Spot; r: number; count: number; side?: Side; tag?: string }
  /** Mensch steht seconds lang ununterbrochen im Gebiet, ohne bewaffnete Gegner darin */
  | { type: 'hold'; at: Spot; r: number; seconds: number }
  /** Einheiten dieser Art arbeiten zusammen seconds lang im Gebiet (bis zu drei zählen); der Fortschritt bleibt erhalten */
  | { type: 'arbeit'; kind: UnitKind; at: Spot; r: number; seconds: number }
  /** mindestens count (sonst alle) Gebäude mit dieser Marke gehören dem Menschen */
  | { type: 'erobert'; tag: string; count?: number }
  /** Antwort auf eine Frage: Nummer der Option */
  | { type: 'wahl'; frage: string; wahl: number }
  /** steht: angehalten, ziel: am Ende seiner Strecke, kaputt: entgleist oder zerschossen, neben: auf ein Abstellgleis abgebogen */
  | { type: 'zug'; id: string; ist: 'steht' | 'ziel' | 'kaputt' | 'neben' }
  /** Zugspitze hat diesen Anteil der Bahnlinie erreicht, 0..1 in Fahrtrichtung */
  | { type: 'zugbei'; id: string; ab: number }
  /** Zug hat noch höchstens diesen Anteil seiner Lebenspunkte */
  | { type: 'zugschaden'; id: string; unter: number }
  /** Wachen haben Alarm geschlagen, siehe schleichen */
  | { type: 'alarm' }
  | { type: 'folge'; id: string }
  /** so viele Häuser sind zerstört */
  | { type: 'ruinen'; count: number }
  /** Zwischensequenz ist vorbei */
  | { type: 'szene'; id: string }
  /** so viele mit dieser Marke haben die Karte durch einen Ausgang verlassen */
  | { type: 'angekommen'; tag: string; count: number }
  /** so viele Frachtstücke sind zu Hause; unterwegs: so viele sind gerade verladen */
  | { type: 'fracht'; count: number; unterwegs?: boolean }
  /** so viele Bergleute sind oben */
  | { type: 'gerettet'; count: number }
  /** so viele Schächte sind ausgefallen */
  | { type: 'schachtaus'; count: number }
  /** der Mensch hat so viele Wracks (mit tag nur diese) geborgen oder geflickt */
  | { type: 'geborgen'; count: number; tag?: string }
  /** kaputtes Gleisstück ist repariert */
  | { type: 'gleisheil'; id: string }
  /** Zug hat die Karte so oft durchquert, siehe runde */
  | { type: 'runden'; id: string; count: number }
  /** Brücke hat höchstens noch diesen Anteil ihrer Lebenspunkte */
  | { type: 'viadukt'; unter: number }
  /** jemand aus den eigenen Reihen hat geschossen */
  | { type: 'geschossen' }
  | { type: 'not'; of: Condition }
  | { type: 'all' | 'any'; of: Condition[] };

/** Worauf die Kamera blickt: Ort, Mitte einer Marke oder Zugspitze (versatz = Meter dahinter) */
export type Blick = Spot | { tag: string } | { zug: string; versatz?: number };
/** Eine Einstellung: Kamera fährt von den ersten zu den zweiten Werten */
export interface Bild {
  dauer: number; blick: Blick; nach?: Blick;
  dist: [number, number];
  /** Grad: 90 = senkrecht von oben */
  neigung?: [number, number];
  /** Grad: 0 = übliche Blickrichtung */
  drehung?: [number, number];
  winkel?: number;
}
/** Zwischensequenz in Spielgrafik; währenddessen herrscht Waffenruhe, und die Missionsuhr steht. Überspringen stellt dieselbe Lage her. */
export interface Szene {
  id: string;
  /** zu Beginn, vor dem ersten Bild */
  aktionen?: Action[];
  bilder: Bild[];
  /** ab = Sekunden seit Beginn; eine Zeile steht, bis die nächste kommt */
  zeilen: { ab: number; speaker: SpeakerId; text: string; falsch?: boolean }[];
}

export type Action =
  /** falsch: gefälscht, mit Bahnglocke im Hintergrund */
  | { type: 'radio'; speaker: SpeakerId; text: string; falsch?: boolean }
  /** bisher verdecktes Ziel bekannt machen */
  | { type: 'reveal'; objective: string }
  /** Ziel gehört zu einem Weg, den der Mensch nicht gewählt hat: Es zählt nicht mehr für den Sieg */
  | { type: 'entfaellt'; objective: string }
  | {
      type: 'spawn'; side: Side; units: Partial<Record<UnitKind, number>>; at: Spot; tag?: string;
      /** angriff: Angriffsmarsch zu to (sonst zur Basis bzw. nächsten Einheit des Menschen); posten: Stellung halten */
      order?: 'angriff' | 'posten' | 'streife'; to?: Spot;
      /** streife: Punkte, die sie der Reihe nach abläuft */
      route?: Spot[]; schutz?: boolean; look?: Side; last?: Last; tracht?: FactionId;
    }
  /** alle Einheiten mit dieser Marke fahren zu einem Ort und halten dort Stellung */
  | { type: 'send'; tag: string; to: Spot }
  | { type: 'unlock'; kinds: Kind[] }
  | { type: 'salt'; amount: number }
  /** Computergegner beginnt zu bauen und anzugreifen */
  | { type: 'ai'; on: boolean }
  | { type: 'focus'; at: Spot }
  /** Gebiet dauerhaft aufdecken */
  | { type: 'scout'; at: Spot; r: number }
  | { type: 'szene'; id: string }
  /** Entscheidung mit zwei Möglichkeiten; nach zeit Sekunden gilt sonst */
  | { type: 'frage'; id: string; text: string; optionen: [string, string]; zeit: number; sonst: 0 | 1 }
  /** Zug auf die Strecke stellen; ab = Anteil der Bahnlinie in Fahrtrichtung, an dem die Zugspitze steht */
  | { type: 'zug'; id: string; wagen: WagenArt[]; ab: number; richtung?: 1 | -1; /** steht auf diesem Abstellgleis */ gleis?: string; hp?: number; tempo?: number; bis?: number; licht?: boolean; /** kommt so viele Sekunden, nachdem er die Karte verlassen hat, aus der Gegenrichtung zurück */ runde?: number }
  /** Zieltempo in m/s; bis = Anteil der Bahnlinie, an dem er hält (sonst fährt er von der Karte) */
  | { type: 'fahr'; id: string; tempo: number; bis?: number; /** ab jetzt beschießbar, mit so vielen Lebenspunkten */ hp?: number }
  | { type: 'zugweg'; id: string }
  | { type: 'weiche'; gleis: string; an: boolean }
  /** Lawine von oben (von) nach unten (nach), halbe Breite r; sperrt den Streifen und begräbt, wer darin steht */
  | { type: 'lawine'; von: Spot; nach: Spot; r: number }
  /** Alle Einheiten des Menschen halten an; wer weiter als r von at weg ist, steht danach dort. Für Szenen, die den Weg zerstören. */
  /** Zwei Gruppen des Gegners beschießen einander zum Schein, bis es Alarm gibt; niemand stirbt daran */
  | { type: 'gefecht'; a: string; b: string }
  | { type: 'eis'; at: Spot; r: number }
  /** Brücke verliert diesen Anteil ihrer Lebenspunkte */
  | { type: 'viaduktschaden'; anteil: number }
  | { type: 'sammeln'; at: Spot; r: number; ausser?: string }
  | { type: 'ruhe'; an: boolean }
  /** alle mit dieser Marke gehören ab jetzt dieser Seite; der Mensch darf Übergelaufene befehligen */
  | { type: 'seite'; tag: string; side: Side }
  /** alle mit dieser Marke verlassen still die Karte */
  | { type: 'weg'; tag: string }
  | { type: 'schutz'; tag: string; an: boolean }
  | { type: 'merke'; id: string }
  /** Superwaffe schlägt ein; von = Ort, an dem sie steht */
  | { type: 'schlag'; power: SuperId; side: Side; von: Spot; at: Spot }
  /** neu: Wachen sind wieder ahnungslos; aus: Schleichen ist vorbei */
  | { type: 'wache'; modus: 'neu' | 'aus' | 'alarm' }
  /** fertiges Gebäude auf den nächsten freien Bauplatz stellen */
  | { type: 'baue'; side: Side; kind: BuildingKind; at: Spot; tag?: string; schutz?: boolean }
  /** Wer diese Marke trägt und in den Umkreis kommt, verlässt die Karte und gilt als angekommen */
  | { type: 'ausgang'; tag: string; at: Spot; r: number }
  /** Frachtlaster fahren nach dem Entladen zurück zum Zug (an) oder bleiben zu Hause */
  | { type: 'pendeln'; an: boolean }
  /** Luft in den Schächten hält faktor mal so lange */
  | { type: 'luft'; faktor: number }
  /** Gleis ist an diesem Anteil der Bahnlinie unterbrochen; repariert wird es mit einer arbeit-Bedingung am selben Ort, siehe gleisheil */
  | { type: 'gleisheil'; id: string }
  | { type: 'gleisbruch'; id: string; ab: number }
  | ({ type: 'wrack' } & WrackDef)
  /** Einschläge ohne Schaden, nur zum Ansehen: n Stück in sekunden im Umkreis r */
  | { type: 'beschuss'; at: Spot; r: number; n: number; sekunden: number };

export interface Trigger { id: string; when: Condition; actions: Action[] }

export interface ObjectiveDef {
  id: string;
  text: string;
  optional?: boolean;
  /** erst durch die Aktion reveal sichtbar und prüfbar */
  hidden?: boolean;
  done: Condition;
  /** scheitert ein Pflichtziel, ist die Mission verloren */
  fail?: Condition;
  /** diesen Zeitpunkt (Missionssekunden) als Uhr anzeigen */
  clock?: number;
  /** so viele Sekunden nach dem Bekanntwerden scheitert das Ziel; läuft als Uhr mit */
  frist?: number;
  marker?: { at: Spot; r: number };
  /** Stolleneingang als Kulisse: Abstand vom Zielgebiet in Weltmetern und Blickrichtung in Grad. Kein Gebäude, niemand kann ihn wählen oder beschießen. */
  eingang?: { dx: number; dz: number; grad: number };
}

export interface Placement { side: Side; kind: Kind; at: Spot; count?: number; tag?: string; order?: 'posten' | 'streife'; route?: Spot[]; schutz?: boolean; look?: Side; last?: Last; tracht?: FactionId; /** Faktor auf die Lebenspunkte */ zaeh?: number }

/** Wrack, das liegen bleibt, bis es jemand birgt. Mit flicken wird daraus ein eigenes Fahrzeug mit diesem Anteil der Lebenspunkte. */
export interface WrackDef { kind: UnitKind; at: Spot; side?: Side; flicken?: number; salz?: number; tag?: string }

export interface MissionDef {
  id: string;
  title: string;
  region: string;
  /** Lage auf der Kampagnenkarte, 0..100 in beiden Achsen, Ursprung links oben */
  mapPos: { x: number; y: number };
  /** ein Satz für die Kampagnenkarte */
  teaser: string;
  /** ein paar Sätze des Erzählers vor dem Briefing */
  erzaehler?: string;
  briefing: { speaker: SpeakerId; text: string }[];
  /** ein bis drei kurze Hinweise */
  tips: string[];
  debriefing: { speaker: SpeakerId; text: string }[];
  /** Zielzeit in Sekunden für die dritte Auszeichnung */
  par: number;
  seed: number;
  /** Volk des Menschen; zugleich die Kampagne, zu der die Mission gehört */
  player: FactionId;
  enemy: FactionId;
  /** Kommandant des Menschen mit seinen Stärken und Schwächen */
  chef?: ChefId;
  /** basis: übliche Startbasis; keine: nur, was unter place steht */
  start: { player: 'basis' | 'keine'; enemy: 'basis' | 'keine' };
  salt: number;
  ai: { on: boolean; level?: Partial<Record<Difficulty, Difficulty>>; /** Stufe des Computers auf schwer, wenn die Mission mit zuschlag läuft */ schwer?: Difficulty };
  /**
   * Eigene Gegnerzahl statt des üblichen Faktors der Stufe, als Anteil der Zahl auf leicht:
   * mittel kommt auf leicht obendrauf, schwer auf mittel. Was fehlt, bleibt beim üblichen Faktor.
   */
  zuschlag?: { mittel?: number; schwer?: number };
  allowed: { buildings: BuildingKind[]; units: UnitKind[] };
  place: Placement[];
  wracks?: WrackDef[];
  objectives: ObjectiveDef[];
  triggers: Trigger[];
  /** Landschaft und Umwelt; sonst paesse, Abend im Sommer bei klarem Himmel */
  karte?: MapKind; tageszeit?: Tageszeit; jahreszeit?: Jahreszeit; wetter?: WetterArt;
  /** Abstellgleise: ab = Anteil der Bahnlinie in Fahrtrichtung, seite = rechts (1) oder links (-1), laenge in Metern */
  gleise?: { id: string; ab: number; richtung?: 1 | -1; seite: 1 | -1; laenge: number }[];
  szenen?: Szene[];
  /** Zwischensequenz vor dem ersten Befehl und nach dem Sieg */
  anfang?: string; schluss?: string;
  ohneKarte?: boolean;
  /** Wachen bemerken jeden, der sekunden lang im Umkreis r ist; bis dahin wird nicht geschossen */
  schleichen?: { r: number; sekunden: number; /** so viele Sekunden nach dem Alarm geben sie auf, wenn niemand mehr in Sicht ist, und kehren auf ihre Posten zurück */ vergessen?: number };
  /** Einheiten mit der Marke holen die Lüfter einzeln vom Zug: davor halten, bis verladen ist, dann fahren sie langsam nach heim */
  fracht?: { tag: string; zug: string; sekunden: number; heim: Spot; r: number };
  /** Bergleute kommen durch die Gebäude dieser Marken nach oben; nur zugleich viele haben Strom. Ohne Strom reicht die Luft luft Sekunden. */
  grube?: { schaechte: { name: string; tag: string; leute: number }[]; zugleich: number; jeSekunde: number; luft: number; umspannwerk: string };
  /** Zug, der eigene Einheiten in der Nähe repariert und versorgt; anteil = Lebenspunkte je Sekunde */
  zugbasis?: { zug: string; r: number; anteil: number };
  /** Der Mensch schaltet das Licht aller Fahrzeuge an (Tempo mal schnell) oder aus (mal langsam) */
  licht?: { schnell: number; langsam: number };
  weichen?: { gleis: string; at: Spot; r: number }[];
  /** Bahnbrücke zwischen zwei Anteilen der Bahnlinie; Gegner ohne besseres Ziel beschießen sie */
  viadukt?: { von: number; bis: number; tief: number; hp: number };
  /** Marke des Störsenders, dessen Rauschen näherkommt */
  sender?: string;
}
