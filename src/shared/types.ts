/**
 * Vertrag zwischen Simulation, Darstellung und Bedienung.
 * Regeln:
 *  - Die Simulation kennt weder DOM noch three.js und läuft auch in Node.
 *  - Darstellung und Bedienung LESEN GameState, ändern ihn aber nie.
 *    Änderungen laufen nur über Game.command().
 *  - Koordinaten: x/z in Weltmetern, 0..map.size; y ist Höhe. 1 Kachel = map.tile Meter.
 */
export type Side = 0 | 1; // 0 = Mensch, 1 = Computer. Welches Volk dahintersteht, sagt GameState.factions
export type FactionId = 'halmark' | 'varnholt' | 'thalvor';
export type Difficulty = 'leicht' | 'normal' | 'schwer';

export type UnitKind = 'laster' | 'schuetzen' | 'raketen' | 'scharf' | 'sturm' | 'taucher' | 'moerser' | 'gleiter' | 'stoerer' | 'spaeher' | 'panzer' | 'haubitze' | 'pioniere' | 'bastion';
export type BuildingKind = 'kommando' | 'kraftwerk' | 'salzwerk' | 'kaserne' | 'fabrik' | 'lage' | 'turm';
/** Kommandofähigkeit eines Volks, siehe POWERS in data.ts */
export type PowerId = 'aufklaerung' | 'versorgung' | 'trommelfeuer' | 'mobilmachung' | 'flutwelle' | 'funkstoerung';
export type Kind = UnitKind | BuildingKind;

export interface Vec2 { x: number; z: number }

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
  /** 0..1, Gebäude unter 1 sind im Bau und inaktiv */
  progress: number;
  state: 'idle' | 'move' | 'attack' | 'harvest' | 'return' | 'build' | 'repair';
  /** getragenes Salz (nur Förderlaster) */
  cargo: number;
  targetId: number | null;
  goal: Vec2 | null;
  /** nur Gebäude, die Einheiten hervorbringen */
  queue: { kind: UnitKind; progress: number }[];
  rally: Vec2 | null;
  /** steht gerade im Wasser (langsamer) */
  wading: boolean;
  /** getarnt: die Gegenseite sieht diese Einheit gerade nicht, auch wenn das Gelände in Sicht ist */
  hidden: boolean;
  /** Störfunk: Waffe und Produktion eines Gebäudes stehen still */
  jammed: boolean;
}

export interface SaltNode { id: number; x: number; z: number; amount: number; max: number }

export interface GameMap {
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
}

export interface PlayerState {
  salt: number;
  powerMade: number;
  powerUsed: number;
  unitCount: number;
  unitCap: number;
  /** Fähigkeiten des Volks; ready = Sekunden bis zur nächsten Nutzung, locked = Lagezentrum fehlt oder Mission erlaubt sie nicht */
  powers: { id: PowerId; ready: number; locked: boolean }[];
  stats: { built: number; killed: number; lost: number; mined: number };
}

export type TidePhase = 'ebbe' | 'steigt' | 'flut' | 'faellt';
export interface TideState {
  phase: TidePhase;
  /** aktuelle Wasserhöhe in Metern */
  level: number;
  /** Sekunden bis zur nächsten Phase */
  nextIn: number;
  /** Wasserstand bei Ebbe und bei der nächsten bzw. laufenden Flut; Missionen können ihn ändern */
  low: number;
  high: number;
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
  tide: TideState;
  /** Nebel für Seite 0: n*n; 0 = unbekannt, 1 = erkundet, 2 = sichtbar */
  fog: Uint8Array;
  winner: Side | null;
  /** laufende Wirkungen von Fähigkeiten, für Darstellung und Regeln */
  zones: PowerZone[];
  factions: [FactionId, FactionId];
  /** nur in der Kampagne gesetzt */
  mission: MissionState | null;
}

export interface PowerZone {
  id: number; power: PowerId; side: Side;
  x: number; z: number; r: number;
  /** Spielzeit in Sekunden */
  from: number; until: number;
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
}
export interface MissionState {
  id: string;
  /** nur bereits bekannte Ziele, in Anzeigereihenfolge */
  objectives: ObjectiveState[];
  /** was in dieser Mission gebaut werden darf; kann im Verlauf wachsen */
  allowed: { buildings: BuildingKind[]; units: UnitKind[] };
}

export type Command =
  | { type: 'move'; ids: number[]; to: Vec2; attackMove?: boolean }
  | { type: 'attack'; ids: number[]; targetId: number }
  | { type: 'harvest'; ids: number[]; saltId: number }
  /** nur Pioniere; Ziel ist eine eigene beschädigte Einheit oder ein eigenes Gebäude */
  | { type: 'repair'; ids: number[]; targetId: number }
  | { type: 'stop'; ids: number[] }
  | { type: 'build'; kind: BuildingKind; at: Vec2 }
  | { type: 'train'; buildingId: number; kind: UnitKind }
  | { type: 'cancelTrain'; buildingId: number; index: number }
  | { type: 'rally'; buildingId: number; to: Vec2 }
  | { type: 'sell'; buildingId: number }
  /** at nur bei Fähigkeiten mit Zielgebiet */
  | { type: 'power'; power: PowerId; at?: Vec2 };

export type CommandResult = { ok: true } | { ok: false; reason: string }; // reason: kurzer deutscher Satz

export type GameEvent =
  | { type: 'shot'; from: number; to: number; kind: Kind; x: number; z: number; tx: number; tz: number }
  | { type: 'hit'; x: number; z: number; splash: number }
  | { type: 'death'; id: number; kind: Kind; side: Side; x: number; z: number }
  | { type: 'built'; id: number; kind: BuildingKind; side: Side }
  | { type: 'trained'; id: number; kind: UnitKind; side: Side }
  | { type: 'deposit'; side: Side; amount: number; x: number; z: number }
  | { type: 'underAttack'; side: Side; x: number; z: number }
  | { type: 'tide'; phase: TidePhase }
  | { type: 'gameOver'; winner: Side }
  /** etwa zweimal je Sekunde, solange repariert wird */
  | { type: 'repair'; from: number; to: number; x: number; z: number; tx: number; tz: number }
  | { type: 'radio'; speaker: SpeakerId; text: string }
  | { type: 'objective'; id: string; status: 'neu' | 'erfuellt' | 'gescheitert' }
  | { type: 'unlock'; kind: Kind }
  | { type: 'power'; side: Side; power: PowerId; x: number; z: number }
  /** Kamera soll dorthin schwenken */
  | { type: 'focus'; x: number; z: number };

export type SpeakerId = 'brandt' | 'veit' | 'grat' | 'arn';

export interface Game {
  readonly state: GameState;
  /** Genau einen Schritt von TICK Sekunden rechnen */
  step(): void;
  command(side: Side, cmd: Command): CommandResult;
  /** fehlende Voraussetzung (Volk, Mission, Tech-Baum), ohne Salz und Warteschlange */
  requirement(side: Side, kind: Kind): Blocker;
  /** Bauplatz prüfen, ohne zu bauen */
  canPlace(side: Side, kind: BuildingKind, at: Vec2): CommandResult;
  /** Ereignisse seit dem letzten Aufruf holen und leeren */
  drainEvents(): GameEvent[];
  /** Spielstand zum Speichern; JSON-tauglich. Siehe loadGame() in src/sim */
  save(): SaveGame;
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
  /** Id aus src/campaign/missions.ts; Karte und Regeln kommen dann von dort */
  mission?: string;
}

/** Was die Bedienung der Darstellung pro Bild mitgibt */
export interface ViewState {
  selected: ReadonlySet<number>;
  hoverId: number | null;
  /** Bauvorschau */
  ghost: { kind: BuildingKind; x: number; z: number; ok: boolean } | null;
  /** Zielvorschau einer Fähigkeit: Ring am Boden, color als CSS-Farbe */
  aim?: { x: number; z: number; r: number; color?: string } | null;
}

export interface CameraState {
  /** Punkt am Boden in der Bildmitte */
  x: number; z: number;
  /** Abstand in Metern, MIN_ZOOM..MAX_ZOOM */
  dist: number;
}

export type Quality = 'niedrig' | 'mittel' | 'hoch';

export interface Renderer {
  readonly camera: CameraState;
  resize(): void;
  setQuality(q: Quality): void;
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
  ui(kind: 'click' | 'select' | 'order' | 'error' | 'place'): void;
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
