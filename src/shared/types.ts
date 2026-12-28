/**
 * Vertrag zwischen Simulation, Darstellung und Bedienung.
 * Regeln:
 *  - Die Simulation kennt weder DOM noch three.js und läuft auch in Node.
 *  - Darstellung und Bedienung LESEN GameState, ändern ihn aber nie.
 *    Änderungen laufen nur über Game.command().
 *  - Koordinaten: x/z in Weltmetern, 0..map.size; y ist Höhe. 1 Kachel = map.tile Meter.
 */
export type Side = 0 | 1; // 0 = Mensch, 1 = Computer oder im Mehrspieler der Gast. Welche Seite hier spielt, steht in seite.ts. Welches Volk dahintersteht, sagt GameState.factions
export type FactionId = 'halmark' | 'varnholt' | 'thalvor';
/** Kartentyp im freien Spiel, siehe MAPS in data.ts */
export type MapKind = 'paesse' | 'pfanne' | 'schlucht' | 'oase' | 'hochgebirge' | 'revier' | 'stadt';
export type Tageszeit = 'morgen' | 'mittag' | 'abend' | 'nacht';
export type Jahreszeit = 'fruehling' | 'sommer' | 'herbst' | 'winter';
export type WetterArt = 'klar' | 'nebel' | 'schneesturm' | 'sandsturm';
/** Umkämpfter Rohstoff einer Landschaft, siehe ROHSTOFFE in data.ts */
export type Rohstoff = 'wasser' | 'kohle' | 'erz' | 'fracht';
export type Difficulty = 'leicht' | 'normal' | 'schwer';

export type UnitKind = 'bauwagen' | 'laster' | 'schuetzen' | 'raketen' | 'scharf' | 'sturm' | 'saboteure' | 'moerser' | 'geleit' | 'stoerer' | 'spaeher' | 'panzer' | 'haubitze' | 'pioniere' | 'bastion' | 'flak' | 'heli' | 'jet'
  | 'werkstatt' | 'sanitaeter' | 'jaeger' | 'brand' | 'sprenger' | 'drohne' | 'soeldner'
  | 'abfang' | 'raketer' | 'frachter' | 'transport' | 'kundschafter' | 'belagerer' | 'werfer' | 'bohrer' | 'flakburg' | 'schlacke'
  | 'lkw' | 'elite'
  | 'besatzung' | 'kraehe' | 'makler' | 'kumpel' | 'krad' | HeldId | ChefKind;
/** Einheiten, die nur ein bestimmter Kommandant hat */
export type ChefKind = 'rollbunker' | 'habicht' | 'lanze' | 'zwilling' | 'maulwurf' | 'flicken' | 'hornisse' | 'schild' | 'rausch';
/** Einzelne, benannte Kämpfer: je Volk einer, und nur einer davon zur gleichen Zeit */
export type HeldId = 'schuetzin' | 'sprengmeister' | 'agentin';
/** Anlass eines Funkspruchs. Wer dafür keinen eigenen Spruch hat, sagt den zu 'los'. */
export type Funk = 'wahl' | 'los' | 'feuer' | 'salz' | 'bau' | 'werkzeug' | 'bergen' | 'erobern';
export type BuildingKind = 'kommando' | 'kraftwerk' | 'salzwerk' | 'kaserne' | 'fabrik' | 'lage' | 'turm' | 'flugplatz' | 'haus' | 'bunker' | 'minen' | 'stollen' | 'mast' | 'hubplatz' | 'geschuetz' | 'schmiede' | 'flakturm' | 'attrappe' | ErtragKind | SonderbauKind;
/** spätes Einkommen ohne Förderlaster, je Volk ein Gebäude; siehe ERTRAG in data.ts */
export type ErtragKind = 'zoll' | 'tiefschacht' | 'kontor';
/** Nachrüstung für ein einzelnes Fahrzeug, siehe AUFSATZ in data.ts */
export type AufsatzId = 'flakkranz' | 'scharten' | 'signalhorn' | 'geschuetzkorb' | 'panzerwanne' | 'flickdrohne' | 'schussdrohne';
/** Kommandant im freien Spiel, je Volk drei; siehe CHEFS in data.ts */
export type ChefId = 'thoma' | 'rabenau' | 'vessin' | 'stahr' | 'flinz' | 'krahl' | 'serrano' | 'aydar' | 'lindqvist';
/** Bauwerk einer Superwaffe, je Volk eines */
export type SonderbauKind = 'blockwerk' | 'grubenkopf' | 'schwarmhof';
/** Kommandofähigkeit eines Volks, siehe POWERS in data.ts */
export type PowerId = 'aufklaerung' | 'trommelfeuer' | 'versorgung' | 'bergung' | 'konvoi' | 'funkstoerung' | 'absetzung' | 'minensperre' | 'ausbruch' | 'grubengas' | 'tiefflug' | 'kurzschluss' | SuperId;
/** Vorteil, den ein Generalspunkt kauft; siehe src/shared/vorteile.ts */
export type VorteilId = 'gebirgsdrill' | 'spaehkette' | 'salve' | 'absetzung' | 'minensperre' | 'richtmeister' | 'meisterbrief' | 'schrottpraemie' | 'flickzeug' | 'ausbruch' | 'grubengas' | 'hochofen'
  | 'vielflieger' | 'dividende' | 'tiefflug' | 'grossauftrag' | 'kurzschluss' | 'eisernewacht' | 'rotorstaffel' | 'schussfolge' | 'doppelplatten' | 'altestollen' | 'zweitesleben' | 'expressfracht' | 'handgeld' | 'totenstille';
/** Superwaffe, siehe src/shared/superwaffen.ts */
export type SuperId = 'steinschlag' | 'grubenbruch' | 'frachtschwarm';
export type Kind = UnitKind | BuildingKind;
/** Forschungszweig, je TECH_STUFEN Stufen; siehe TECHS in data.ts */
export type TechId = 'trupps' | 'fahrzeuge' | 'gebaeude' | 'versorgung' | 'spezial';

export interface Vec2 { x: number; z: number }

/** Fracht auf der Ladefläche; Verwundetenwagen tragen eine weiße Lampe */
export type Last = 'luefter' | 'verwundete' | 'geld';

export interface Entity {
  id: number;
  side: Side;
  kind: Kind;
  isBuilding: boolean;
  x: number; z: number;
  /** Stand vor dem letzten Tick, zum Interpolieren */
  px: number; pz: number;
  /** Blickrichtung in Radiant; 0 zeigt nach +z, positiv dreht nach +x (atan2(dx, dz)) */
  heading: number; pheading: number;
  /** Richtung der Waffe, absolut wie heading */
  aim: number;
  hp: number; maxHp: number;
  radius: number;
  /** 0..1, Gebäude unter 1 sind im Bau und inaktiv; wächst nur, solange ein Baufahrzeug daran arbeitet */
  progress: number;
  state: 'idle' | 'move' | 'attack' | 'harvest' | 'return' | 'build' | 'repair' | 'salvage' | 'capture' | 'enter';
  /** getragenes Salz (nur Förderlaster) */
  cargo: number;
  targetId: number | null;
  goal: Vec2 | null;
  /** nur Gebäude, die Einheiten hervorbringen */
  queue: { kind: UnitKind; progress: number }[];
  rally: Vec2 | null;
  /** getarnt: die Gegenseite sieht diese Einheit gerade nicht, auch wenn das Gelände in Sicht ist */
  hidden: boolean;
  /** Mission: niemand kann darauf schießen, etwa eigene Leute, die eine Fälschung täuscht */
  schutz: boolean;
  /** Mission: Gebäude, das ein Ziel zu übernehmen verlangt; geht auch, wenn es unter Schutz steht */
  beute: boolean;
  /** Mission: trägt Farbe und Bauart dieser Seite, obwohl sie der anderen gehört */
  look: Side | null;
  /** Mission: womit dieser Förderlaster statt Salz beladen ist */
  last: Last | null;
  /** Mission: trägt Farbe und Bauart dieses Volks, egal welcher Seite sie gehört; geht look vor */
  tracht: FactionId | null;
  /** Gebäude: Störfunk, Waffe und Produktion stehen still. Fahrzeug: der Fahrer ist ausgeschaltet oder die Elektronik lahmgelegt. */
  jammed: boolean;
  /** Dienstgrad durch Abschüsse, 0..3 */
  rank: number;
  /** erforschte Stufe des Zweigs, zu dem diese Einheit oder dieses Gebäude gehört, 0..4 */
  tier: number;
  /** Volk, das es gebaut hat. Erobert behält es dessen Bauart, und ein Gebäude bildet weiter dessen Einheiten aus. */
  volk: FactionId | null;
  /** wie weit gegnerische Pioniere dieses Gebäude oder Fahrzeug übernommen haben, bei Fahrzeugen auch Elitetrupps, 0..1 */
  seized: number;
  /** Trupps an Bord eines Fahrzeugs oder in einem Gebäude (Stollen: im ganzen Netz der Seite); sie selbst stehen so lange nicht in entities */
  aboard: number;
  /** so viele Trupps passen hinein */
  seats: number;
  /** Flughöhe, 0 = am Boden, 1 = Reiseflug. Am Boden trifft jede Waffe, in der Luft nur Flugabwehr. */
  alt: number;
  /** Jagdbomber: Raketen an Bord; Minenfeld: Ladungen, die noch liegen */
  ammo: number;
  /** nur Gebäude: Ausrichtung in Vierteldrehungen, 0 zeigt mit der Vorderseite nach +z, siehe dirAngle() */
  dir: number;
  /** nur Gebäude mit Eintrag in AUSBAU: null = nicht ausgebaut, unter 1 läuft der Ausbau, 1 = fertig */
  ausbau: number | null;
  /** Fahrzeug mit Eintrag in AUFSATZ: gewählter Aufsatz und wie weit er montiert ist, 1 = fertig */
  aufsatz: AufsatzId | null; montage: number;
  /** so viel schneller schießt die Einheit gerade durch Zusammenhalt und Signalhorn, 1 = wie immer */
  eifer: number;
  /** was die Gegenseite an dieser Stelle zu sehen glaubt, oder null */
  maske: Kind | null;
}

/** Wrack eines Fahrzeugs; Varnholt kann es bergen. Verschwindet nach WRECK_SECONDS. */
export interface Wreck { id: number; kind: UnitKind; side: Side; /** Bauart */ volk: FactionId; x: number; z: number; heading: number; salt: number; until: number; /** Mission: Pioniere machen daraus ein eigenes Fahrzeug mit diesem Anteil der Lebenspunkte, statt es zu zerlegen */ flicken?: number; /** Mission: bleibt liegen und raucht nicht mehr */ alt?: boolean }

/** Abstellgleis mit Weiche. Wer von Anfang (richtung 1) bzw. Ende (-1) der Bahnlinie kommt, kann abbiegen. */
export interface Gleis { id: string; ab: number; richtung: 1 | -1; punkte: Vec2[]; /** Weiche steht auf Abzweig */ an: boolean }

export type WagenArt = 'lok' | 'fracht' | 'luefter' | 'leer' | 'person' | 'panzer';
/** Zug auf der Bahnlinie. Er ist keine Einheit: Die Mission fährt ihn, Darstellung und Karte lesen ihn nur. */
export interface Viadukt { von: number; bis: number; tief: number }
export interface Zug {
  id: string;
  wagen: WagenArt[];
  /** Weg der Zugspitze in Metern entlang ihrer Strecke, siehe zugStrecke() in shared/gleise.ts; ps = Stand vor dem letzten Tick */
  s: number; ps: number;
  /** m/s */
  v: number;
  richtung: 1 | -1;
  /** Abstellgleis, auf das der Zug abgebogen ist */
  gleis: string | null;
  hp: number; maxHp: number;
  licht: boolean;
  /** entgleist: bleibt liegen */
  kaputt: boolean;
}
/** Abgegangene Lawine: Streifen von (x, z) nach (tx, tz) mit halber Breite r. ab = Spielzeit, zu der sie losbricht; sie ist LAWINE_DAUER Sekunden unterwegs. */
export interface Lawine { id: number; x: number; z: number; tx: number; tz: number; r: number; ab: number }

export interface SaltNode { id: number; x: number; z: number; amount: number; max: number }

export interface GameMap {
  kind: MapKind;
  /** Kantenlänge in Metern */
  size: number;
  tile: number;
  /** Kacheln je Kante */
  n: number;
  /** (n+1)*(n+1) Eckhöhen, Index iz*(n+1)+ix */
  heights: Float32Array;
  /** n*n; 1 = unpassierbar (Fels/Steilhang) */
  blocked: Uint8Array;
  /** Deko-Felsen usw., rein optisch, liegt nur auf blockierten Kacheln oder am Rand */
  rocks: { x: number; z: number; r: number; seed: number }[];
  /** Bahnlinie quer über die Karte als Linienzug, befahrbar und nicht bebaubar; leer, wenn es keine gibt */
  rail: Vec2[];
  /** Nebengleise einer Mission; ab = Meter auf der Bahnlinie, an denen sie abzweigen, Linienzug samt Anfang auf dem Hauptgleis */
  gleise?: Gleis[];
  /** Bahnbrücke über ein Tal: von und bis in Metern entlang der Bahnlinie; dazwischen liegt das Gelände tief Meter unter dem Gleis, Einheiten fahren unten hindurch */
  viadukt?: Viadukt;
  /** Straßen als Linienzüge, nur Optik */
  roads: Vec2[][];
  /** Seen; ihre Kacheln sind in blocked gesperrt, y ist der Wasserspiegel */
  water: { x: number; z: number; r: number; y: number }[];
  /** Umkämpfte Rohstoffpunkte */
  points: { x: number; z: number; r: number; art: Rohstoff }[];
  /** Häuser neutraler Orte. Ihre Kacheln stehen NICHT in blocked, die Simulation sperrt sie selbst. */
  houses: HouseSpot[];
}

/** Grundriss auf ganzen Kacheln: Mitte x/z, Breite w (in x) und Tiefe d (in z) in Metern, etagen 1..4 */
export interface HouseSpot { x: number; z: number; w: number; d: number; etagen: number; seed: number }
/** Neutrales Haus. Steckt ein Trupp darin, gibt es zusätzlich eine Entity mit derselben id und kind 'haus'. */
export interface House extends HouseSpot {
  id: number; hp: number; maxHp: number;
  /** wer es gerade besetzt hält */
  side: Side | null;
  /** zerschossen, nicht mehr zu besetzen, steht aber weiter im Weg */
  ruine: boolean;
}
export interface ResourcePoint {
  id: number; art: Rohstoff; x: number; z: number; r: number;
  side: Side | null;
  /** wer gerade einnimmt und wie weit, 0..1 */
  von: Side | null; stand: number;
  /** Truppen beider Seiten stehen im Kreis, es geht nicht weiter */
  streit: boolean;
}
export interface Umwelt {
  tageszeit: Tageszeit; jahreszeit: Jahreszeit;
  /** Wetter dieser Partie; es zieht mehrmals auf und wieder ab */
  wetter: WetterArt;
  /** 0 = klar, 1 = Sturm auf dem Höhepunkt; ändert sich langsam */
  staerke: number;
  /** Faktor auf die Sichtweite beider Seiten, 1 bei klarem Himmel */
  sicht: number;
}

export interface PlayerState {
  salt: number;
  powerMade: number;
  powerUsed: number;
  unitCount: number;
  unitCap: number;
  /** Fähigkeiten des Volks; ready = Sekunden bis zur nächsten Nutzung, locked = Lagezentrum fehlt oder Mission erlaubt sie nicht */
  powers: { id: PowerId; ready: number; locked: boolean; /** nur Superwaffen: der Countdown steht, weil Strom fehlt oder das Bauwerk gestört ist */ paused?: boolean; /** nur Superwaffen: volle Länge der laufenden Ladung in Sekunden */ span?: number }[];
  stats: { built: number; killed: number; lost: number; mined: number };
  /** erforschte Stufen je Zweig */
  tech: Record<TechId, number>;
  /** laufende Forschung im Lagezentrum; progress 0..1 */
  research: { tech: TechId; progress: number } | null;
  /** Faktor auf den Preis von Kampffahrzeugen durch gehaltenes Erz, sonst 1; siehe costOf */
  rabatt: number;
  /** Rang 1 bis 5, 0 in Missionen; ruhm: Salzwert der zerstörten Gegner; punkte: noch nicht ausgegeben; vorteile: genommene Stufen */
  rang: number; ruhm: number; punkte: number; vorteile: Partial<Record<VorteilId, number>>;
}

/** Warum etwas nicht geht oder null; Bedienung zeigt den Satz im Tooltip */
export type Blocker = string | null;

export interface GameState {
  time: number;
  tick: number;
  map: GameMap;
  entities: Map<number, Entity>;
  salts: Map<number, SaltNode>;
  players: [PlayerState, PlayerState];
  wrecks: Map<number, Wreck>;
  /** Nebel der Seite, die an diesem Gerät spielt: n*n; 0 = unbekannt, 1 = erkundet, 2 = sichtbar */
  fog: Uint8Array;
  winner: Side | null;
  /** laufende Wirkungen von Fähigkeiten, für Darstellung und Regeln */
  zones: PowerZone[];
  /** brennende Flächen, schaden jedem, der darin steht */
  fires: Fire[];
  /** gelegte Sprengladungen, bis sie hochgehen */
  ladungen: Ladung[];
  factions: [FactionId, FactionId];
  /** Kommandant je Seite; null ohne (Missionen, Tutorial) */
  chefs: [ChefId | null, ChefId | null];
  umwelt: Umwelt;
  points: ResourcePoint[];
  houses: Map<number, House>;
  zuege: Zug[];
  lawinen: Lawine[];
  /** nur in der Kampagne gesetzt */
  mission: MissionState | null;
}

/** Sprengladung an einem Gebäude; geht zur Spielzeit until hoch */
export interface Ladung { id: number; x: number; z: number; side: Side; until: number; /** Gebäude, an dem sie haftet */ ziel: number }
export interface Fire { id: number; x: number; z: number; r: number; /** Schadensfaktor */ k: number; /** Spielzeit in Sekunden */ from: number; until: number }

export interface PowerZone {
  id: number; power: PowerId; side: Side;
  x: number; z: number; r: number;
  /** Spielzeit in Sekunden */
  from: number; until: number;
  /** nur Superwaffen */
  strike?: Strike;
  /** Tiefflug: Richtung der Flieger, wie Entity.heading; stufe: Stärke der Fähigkeit */
  kurs?: number; stufe?: number;
}

/** Laufender Schlag einer Superwaffe: ausgelöst zur Zeit start am Bauwerk (ox, oz), Wirkung ab PowerZone.from */
export interface Strike {
  start: number; ox: number; oz: number;
  /** Richtung vom Bauwerk zum Ziel, wie Entity.heading */
  heading: number;
  /** Steinschlag: so weit rollt jeder Block, bis Fels oder zu viele Gebäude ihn aufhalten */
  reach: number[];
}

export interface ObjectiveState {
  id: string;
  text: string;
  optional: boolean;
  status: 'offen' | 'erfuellt' | 'gescheitert';
  /** Zähler, z. B. 2 von 4 */
  progress: { now: number; goal: number } | null;
  /** Restzeit in Sekunden, wenn das Ziel eine Uhr hat */
  timeLeft: number | null;
  /** Zielgebiet in Weltmetern, für Minikarte und Bodenmarkierung */
  marker: { x: number; z: number; r: number } | null;
  /** Stolleneingang als Kulisse, Winkel im Bogenmaß */
  eingang: { x: number; z: number; winkel: number } | null;
}
/** Schacht der Grube: hebt Bergleute, solange er Strom hat; ohne Strom geht ihm die Luft aus */
export interface Schacht {
  name: string;
  /** Gebäude, das den Schacht darstellt */
  id: number;
  /** Bergleute, die noch unten sind */
  rest: number; von: number;
  an: boolean;
  /** 0..1; bei 0 fällt der Schacht aus, seine Leute gehen unter Tage zu den anderen */
  luft: number;
  aus: boolean;
}
/** Kaputtes Stück Gleis; ab = Anteil der Bahnlinie in Vorwärtsrichtung */
export interface Gleisbruch { id: string; ab: number; heil: boolean }

export interface MissionState {
  id: string;
  /** nur bereits bekannte Ziele, in Anzeigereihenfolge */
  objectives: ObjectiveState[];
  /** was in dieser Mission gebaut werden darf; kann im Verlauf wachsen */
  allowed: { buildings: BuildingKind[]; units: UnitKind[] };
  /** Missionszeit in Sekunden ohne Zwischensequenzen; danach rechnen Zielzeit und Uhren */
  uhr: number;
  /** laufende Zwischensequenz: Die Bedienung blendet sich aus und führt die Kamera nach diesen Werten */
  szene: SzeneState | null;
  /** offene Entscheidung; beantwortet wird sie mit dem Befehl antwort */
  frage: { id: string; text: string; optionen: string[]; /** Sekunden, bis die Vorgabe gilt */ rest: number; von: number } | null;
  /** Schleichmission: Wachen bemerken jeden in diesem Umkreis; stand 0..1 wächst, solange jemand darin ist, bei 1 gibt es Alarm */
  wache: { r: number; stand: number; alarm: boolean } | null;
  /** Rauschen des Störsenders, 0..1, je näher die eigenen Leute, desto lauter; null ohne Sender */
  rauschen: number | null;
  /** Mission ohne Minikarte */
  ohneKarte: boolean;
  /** Fracht, die einzeln vom Zug nach Hause gebracht wird: angekommene Stücke und Stücke, die noch auf dem Zug stehen */
  fracht: { heim: number; rest: number } | null;
  /** Rettung aus der Grube: höchstens zugleich viele Schächte haben Strom; strom ist aus, solange der Gegner das Umspannwerk hat */
  grube: { schaechte: Schacht[]; zugleich: number; strom: boolean; gerettet: number; gesamt: number } | null;
  /** Dieser Zug versorgt und repariert eigene Einheiten im Umkreis r um seine Wagen */
  zugbasis: { zug: string; r: number } | null;
  gleisbruch: Gleisbruch[];
  /** Fahren mit oder ohne Licht: an ist schneller, aber Wachen sehen weiter; umschalten mit dem Befehl licht */
  licht: { an: boolean } | null;
  /** Dünnes Eis: Fahrzeuge brauchen Abstand, sonst wächst riss, bei 1 bricht eines ein */
  eis: { x: number; z: number; r: number; riss: number } | null;
  /** Von Hand gehaltene Weichen: an, solange eigene Leute im Kreis stehen und kein Gegner */
  weichen: { gleis: string; x: number; z: number; r: number; an: boolean }[];
  /** Zustand der Brücke map.viadukt */
  viadukt: { hp: number; maxHp: number } | null;
  /** Waffenruhe: niemand schießt */
  ruhe: boolean;
  /** Ergebnisse, die spätere Missionen kennen sollen; bei Sieg speichern und dort als NewGameOptions.folgen mitgeben */
  merke: string[];
}
export interface SzeneState {
  id: string;
  /** Sekunden seit Beginn */
  t: number; dauer: number;
  x: number; z: number; dist: number; neigung: number; drehung: number; winkel: number;
  /** wechselt bei jedem Schnitt: dann nicht überblenden */
  schnitt: number;
  zeile: { speaker: SpeakerId; text: string; falsch: boolean } | null;
}

export type Command =
  | { type: 'move'; ids: number[]; to: Vec2; attackMove?: boolean }
  | { type: 'attack'; ids: number[]; targetId: number }
  | { type: 'harvest'; ids: number[]; saltId: number }
  /** Pioniere, Rüstwagen (nur Fahrzeuge und Gebäude) und Sanitäter (nur Trupps); Ziel ist eine eigene beschädigte Einheit oder ein eigenes Gebäude */
  | { type: 'repair'; ids: number[]; targetId: number }
  /** Trupps steigen in ein eigenes Fahrzeug mit Plätzen (SEATS) ein oder besetzen ein Gebäude */
  | { type: 'enter'; ids: number[]; targetId: number }
  /** alle an Bord steigen aus */
  | { type: 'leave'; ids: number[] }
  /** Pioniere übernehmen ein fertiges gegnerisches Gebäude, Pioniere und Elitetrupps ein schwer beschädigtes Fahrzeug */
  | { type: 'capture'; ids: number[]; targetId: number }
  | { type: 'stop'; ids: number[] }
  /** nur Baufahrzeuge: neuen Bau beginnen; Salz wird sofort abgezogen, der Bau startet bei Ankunft */
  /** dir: Ausrichtung in Vierteldrehungen; mit Angabe verlassen neue Einheiten das Gebäude durch die Vorderseite */
  | { type: 'build'; ids: number[]; kind: BuildingKind; at: Vec2; dir?: number }
  /** nur Baufahrzeuge: an einem angefangenen eigenen Bau weiterarbeiten oder mithelfen */
  | { type: 'construct'; ids: number[]; targetId: number }
  /** nur Pioniere von Völkern mit salvage: Wrack bergen */
  | { type: 'salvage'; ids: number[]; wreckId: number }
  | { type: 'train'; buildingId: number; kind: UnitKind }
  | { type: 'cancelTrain'; buildingId: number; index: number }
  | { type: 'rally'; buildingId: number; to: Vec2 }
  | { type: 'sell'; buildingId: number }
  /** Gebäude ausbauen, siehe AUSBAU; abgebrochen kommt das Salz zurück */
  | { type: 'upgrade'; buildingId: number }
  | { type: 'cancelUpgrade'; buildingId: number }
  /** Aufsatz an ein Fahrzeug montieren; null bricht die laufende Montage ab */
  | { type: 'aufsatz'; id: number; aufsatz: AufsatzId | null }
  /** nächste Stufe eines Zweigs im Lagezentrum erforschen */
  | { type: 'research'; tech: TechId }
  | { type: 'vorteil'; id: VorteilId }
  | { type: 'cancelResearch' }
  /** at nur bei Fähigkeiten mit Zielgebiet */
  | { type: 'power'; power: PowerId; at?: Vec2 }
  /** Entscheidung der Mission: Nummer der Option */
  | { type: 'antwort'; wahl: number }
  /** Strom auf diesen Schacht legen (Nummer in grube.schaechte); sind schon genug an, geht der mit der meisten Luft aus */
  | { type: 'schacht'; nr: number }
  | { type: 'licht'; an: boolean }
  /** laufende Zwischensequenz überspringen */
  | { type: 'weiter' };

export type CommandResult = { ok: true } | { ok: false; reason: string }; // reason: kurzer deutscher Satz

export type GameEvent =
  | { type: 'shot'; from: number; to: number; kind: Kind; x: number; z: number; tx: number; tz: number }
  | { type: 'hit'; x: number; z: number; splash: number }
  | { type: 'death'; id: number; kind: Kind; side: Side; x: number; z: number }
  | { type: 'built'; id: number; kind: BuildingKind; side: Side }
  | { type: 'trained'; id: number; kind: UnitKind; side: Side }
  /** Trupps springen mit Fallschirmen ab */
  | { type: 'absprung'; ids: number[]; x: number; z: number }
  | { type: 'deposit'; side: Side; amount: number; x: number; z: number }
  /** side: neuer Besitzer */
  | { type: 'captured'; id: number; kind: BuildingKind; side: Side; x: number; z: number }
  /** Fahrzeug übernommen; side: neuer Besitzer */
  | { type: 'gekapert'; id: number; kind: UnitKind; side: Side; x: number; z: number }
  /** Feuer oder Steilfeuer hat die Trupps dieser Seite aus einem Gebäude getrieben */
  | { type: 'geraeumt'; id: number; side: Side; x: number; z: number }
  /** Fahrzeug dieser Seite steht ohne Fahrer oder mit toter Elektronik da */
  | { type: 'befoerdert'; side: Side; rang: number; punkte: number }
  | { type: 'vorteil'; side: Side; id: VorteilId; stufe: number }
  | { type: 'lahm'; id: number; side: Side; x: number; z: number; /** nur ein paar Sekunden, keine Meldung wert */ kurz?: boolean }
  /** Agentin hat der anderen Seite Salz abgenommen; side: wer es jetzt hat */
  | { type: 'raub'; side: Side; amount: number; x: number; z: number }
  | { type: 'underAttack'; side: Side; x: number; z: number }
  | { type: 'salvage'; side: Side; amount: number; x: number; z: number; /** geflicktes Fahrzeug */ kind?: UnitKind }
  /** Aufsatz fertig montiert */
  | { type: 'montiert'; id: number; side: Side; aufsatz: AufsatzId }
  | { type: 'upgraded'; id: number; kind: BuildingKind; side: Side }
  | { type: 'researched'; side: Side; tech: TechId; tier: number }
  | { type: 'promoted'; id: number; side: Side; rank: number; x: number; z: number }
  | { type: 'gameOver'; winner: Side }
  /** etwa zweimal je Sekunde, solange repariert wird */
  | { type: 'repair'; from: number; to: number; x: number; z: number; tx: number; tz: number }
  /** falsch: gefälschter Funkspruch, im Hintergrund läutet leise eine Bahnglocke */
  | { type: 'radio'; speaker: SpeakerId; text: string; falsch?: boolean }
  | { type: 'lawine'; id: number; x: number; z: number; tx: number; tz: number; r: number }
  /** Schleichmission: Wachen haben jemanden bemerkt */
  | { type: 'alarm'; x: number; z: number }
  /** Fahrzeug bricht durchs Eis */
  | { type: 'eisbruch'; x: number; z: number }
  | { type: 'entgleist'; zug: string; x: number; z: number }
  | { type: 'objective'; id: string; status: 'neu' | 'erfuellt' | 'gescheitert' }
  | { type: 'unlock'; kind: Kind }
  | { type: 'power'; side: Side; power: PowerId; x: number; z: number }
  /** Superwaffe ist in left Sekunden bereit (60, 10 oder 0) */
  | { type: 'countdown'; side: Side; power: SuperId; left: number }
  /** Der Schlag bricht ab, weil sein Bauwerk zerstört, übernommen oder gestört wurde */
  | { type: 'aborted'; side: Side; power: SuperId; x: number; z: number }
  /** Drohne des Frachtschwarms stürzt sich auf (x, z), Aufprall nach DIVE Sekunden; shot = vorher abgeschossen */
  | { type: 'drone'; x: number; z: number; shot: boolean }
  /** Die Grube bricht ein */
  | { type: 'collapse'; x: number; z: number; r: number }
  /** Kamera soll dorthin schwenken */
  | { type: 'focus'; x: number; z: number }
  /** Wetter zieht auf oder ab */
  | { type: 'wetter'; art: WetterArt; auf: boolean }
  /** Rohstoffpunkt eingenommen; vorher = bisheriger Besitzer */
  | { type: 'punkt'; id: number; art: Rohstoff; side: Side; vorher: Side | null; x: number; z: number }
  /** Haus zerschossen */
  | { type: 'ruine'; id: number; x: number; z: number };

export type SpeakerId = 'brandt' | 'veit' | 'grat' | 'hedda' | 'arn' | 'kolb' | 'marrek' | 'weller' | 'losch' | 'jaro' | ChefId;

export interface Game {
  readonly state: GameState;
  /** Genau einen Schritt von TICK Sekunden rechnen */
  step(): void;
  command(side: Side, cmd: Command): CommandResult;
  /** fehlende Voraussetzung (Volk, Mission, Tech-Baum), ohne Salz und Warteschlange */
  requirement(side: Side, kind: Kind): Blocker;
  /** Warum die nächste Stufe gerade nicht erforscht werden kann, ohne Salz */
  researchBlock(side: Side, tech: TechId): Blocker;
  /** Bauplatz prüfen, ohne zu bauen */
  canPlace(side: Side, kind: BuildingKind, at: Vec2): CommandResult;
  /** Ereignisse seit dem letzten Aufruf holen und leeren */
  drainEvents(): GameEvent[];
  /** Spielstand zum Speichern; JSON-tauglich. Siehe loadGame() in src/sim */
  save(): SaveGame;
}

/** Partie zwischen zwei Menschen; beide Geräte rechnen sie vollständig und gleich */
export interface DuellGame extends Game {
  /** state.fog zeigt ab jetzt, was diese Seite sieht */
  ansicht(side: Side): void;
  /** Diese Seite gibt auf, die andere gewinnt */
  aufgeben(side: Side): void;
  /** Prüfsumme des Spielstands. Weicht sie zwischen den Geräten ab, laufen die Partien auseinander. */
  pruefsumme(): number;
}

/**
 * Die Simulation ist deterministisch, darum genügt das Befehlsprotokoll:
 * loadGame() rechnet die Partie bis tick nach.
 */
export interface SaveGame {
  /** SAVE_VERSION aus src/shared/data.ts; passt sie nicht, ist der Stand ungültig */
  version: number;
  opts: NewGameOptions;
  tick: number;
  log: { tick: number; side: Side; cmd: Command }[];
}

export interface NewGameOptions {
  seed: number;
  difficulty: Difficulty;
  /** Gegner im freien Spiel, sonst Varnholt. In Missionen zählt die Missionsbeschreibung. */
  enemy?: FactionId;
  /** eigenes Volk im freien Spiel, sonst Halmark */
  player?: FactionId;
  /** Kommandanten im freien Spiel; passen sie nicht zum Volk oder fehlen sie, führt niemand */
  chef?: ChefId; enemyChef?: ChefId;
  /** Kartentyp im freien Spiel, sonst 'paesse'. Missionen spielen immer auf 'paesse'. */
  map?: MapKind;
  /** große Karte im freien Spiel; Missionen spielen immer auf der kleinen */
  big?: boolean;
  /** Umwelt im freien Spiel, bereits ausgewürfelt; sonst Abend im Sommer bei klarem Himmel */
  tageszeit?: Tageszeit; jahreszeit?: Jahreszeit; wetter?: WetterArt;
  /** Id aus src/campaign/missions.ts; Karte und Regeln kommen dann von dort */
  mission?: string;
  /** Mehrspieler: Auch Seite 1 führt ein Mensch, der Computer hält still */
  duell?: boolean;
  /** Ergebnisse früherer Missionen (MissionState.merke) */
  folgen?: string[];
  /** Mission mit eigener Gegnerzahl (MissionDef.zuschlag). Fehlt in älteren Ständen, die deshalb mit den alten Zahlen weiterlaufen. */
  zuschlag?: boolean;
}

/** Was die Bedienung der Darstellung pro Bild mitgibt */
export interface ViewState {
  selected: ReadonlySet<number>;
  hoverId: number | null;
  /** Bauvorschau */
  ghost: { kind: BuildingKind; x: number; z: number; ok: boolean; dir: number } | null;
  /** Zielvorschau einer Fähigkeit: Ring am Boden, color als CSS-Farbe */
  aim?: { x: number; z: number; r: number; color?: string; /** Steinschlag: Rollrichtung, dann ist das Gebiet eine Bahn statt eines Kreises */ heading?: number } | null;
}

export interface CameraState {
  /** Punkt am Boden in der Bildmitte */
  x: number; z: number;
  /** Abstand in Metern, MIN_ZOOM..MAX_ZOOM */
  dist: number;
  /** Feste Kamera für Szenen: Neigung, Drehung und Öffnungswinkel in Grad */
  szene?: { neigung: number; drehung: number; winkel: number };
}

export type Quality = 'auto' | 'niedrig' | 'mittel' | 'hoch';

export interface Renderer {
  readonly camera: CameraState;
  resize(): void;
  /** stufe: womit „auto“ beginnt, weil das Gerät zuletzt dort flüssig lief; bilder: angestrebte Bilder je Sekunde */
  setQuality(q: Quality, stufe?: number | null, bilder?: number): void;
  /** gemessene Bilder je Sekunde und die Stufe der Darstellung, 0 = schönste von `von` */
  /** false, solange die Landschaft oder die eigene Truppe vom Start noch lädt */
  fertig(): boolean;
  messwert(): { fps: number; stufe: number; von: number };
  /** alpha 0..1 zwischen letztem und aktuellem Tick; dt echte Sekunden */
  render(state: GameState, view: ViewState, alpha: number, dt: number): void;
  /** Effekte anstoßen (Mündungsfeuer, Explosionen, Kameraruckeln) */
  handleEvents(events: GameEvent[], state: GameState): void;
  /** Befehlsmarkierung am Boden */
  ping(at: Vec2, color: 'move' | 'attack' | 'harvest' | 'repair'): void;
  /** Bildschirm (CSS-Pixel, clientX/Y) -> Boden; null wenn daneben */
  screenToGround(sx: number, sy: number): Vec2 | null;
  worldToScreen(x: number, y: number, z: number): { x: number; y: number; visible: boolean };
  dispose(): void;
}

export interface Sound {
  /** erst nach einer Nutzergeste aufrufen */
  unlock(): void;
  setVolume(v: number): void;
  handleEvents(events: GameEvent[], state: GameState, cam: CameraState): void;
  ui(kind: 'click' | 'select' | 'order' | 'error' | 'place' | 'tab' | 'open' | 'close' | 'start' | 'queue'): void;
  setMusic(v: number): void;
  /** Menümusik oder Musik der Partie */
  scene(s: 'menue' | 'spiel'): void;
  /** Funkspruch der eigenen Einheit */
  say(what: Funk, kind: UnitKind, faction: FactionId): void;
  /** Lautstärke von allem Gesprochenen: Geschichte und Funksprüche der Einheiten */
  setVoice(v: number): void;
  /** Aufnahmen einer Mission schon laden */
  story(mission: string): void;
  /** Satz der Geschichte sprechen, ein laufender bricht ab. Liefert die Dauer in Sekunden, 0 ohne Ton. fertig kommt nur, wenn der Satz bis zum Ende lief. */
  tell(sprecher: SpeakerId | 'erzaehler', text: string, o?: { warte?: number; /** erst eine redende Einheit ausreden lassen */ nachFunk?: boolean; fertig?(): void }): number;
  /** Geschichte verstummt */
  hush(): void;
  /** Geschichte anhalten, solange die Partie pausiert */
  halt(an: boolean): void;
}

export interface UI {
  /** Kamera weich bewegen usw.; vor render() aufrufen */
  update(dt: number): void;
  readonly view: ViewState;
  readonly paused: boolean;
  readonly speed: number;
  handleEvents(events: GameEvent[]): void;
  dispose(): void;
}

export interface UIContext {
  root: HTMLElement;
  canvas: HTMLCanvasElement;
  game: Game;
  renderer: Renderer;
  sound: Sound;
  onRestart(opts: NewGameOptions): void;
  /** gespeicherten Stand laden */
  onLoad(save: SaveGame): void;
  onMenu(): void;
  opts: NewGameOptions;
  /** Kampagnenkarte öffnen */
  onCampaign(): void;
}
