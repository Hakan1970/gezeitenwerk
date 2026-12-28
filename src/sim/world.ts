import { sin, cos, atan2, hypot } from '../shared/mathe';
import type { AufsatzId, VorteilId,
  Blocker, BuildingKind, ChefId, Command, CommandResult, Difficulty, FactionId, Entity, Game, GameEvent, GameState, House, Kind,
  NewGameOptions, PlayerState, SaltNode, SaveGame, SuperId, Side, TechId, UnitKind, Vec2, Wreck,
} from '../shared/types';
import {
  ABLENK, ABLENK_R, ANFLUG, AUFSAETZE, aufsaetzeVon, HALT_R, HALT_ZAHL, HORN, MASKE, MASKE_SICHT, RAKETE, ZUSAMMENHALT, ERHOLT, ERTRAG, ERTRAG_MAX, ERTRAG_TAKT, FERNGRIFF, LADUNG, LADUNG_PAUSE, LADUNG_ZEIT, LAHM, FLICK, FLICK_XP, RAUSCH, SCHILD, SCHILD_R, LAHM_PAUSE, MAKLER_RUHE, MAKLER_SALZ, RAUB_PAUSE, RAUB_SALZ, RAUB_ZEIT, UMSTIEG, isErtrag, isHeld, AUSTREIBEN, AUSTREIBEN_RUHE, AUSTREIBEN_SPERRE, BUNKER_DICHT, SCHEINWERFER_SICHT, KAPER_HP, KAPER_ZEIT, kaperbar, AIR_REPAIR, FIRE_FAHRZEUG, FIRE_GEBAEUDE, FIRE_SECONDS, FIRE_TRUPP, MARK_BONUS, MINES, MINE_REACH, MINE_SHELL, SIEGE_FROM, SIEGE_MAX, SIEGE_STEP, STOER_DAMAGE, AUSBAU, dirAngle, BUILDINGS, EIGEN, CAPTURE_CREW, CAPTURE_TIME, EXTRA_BUILDER, FACTIONS, POWERS, HARD_YIELD, PADS, RELOAD, JETS, isJet, FLUG_SALZ, FLUG_PAUSE, WERFER_SALVE, WERFER_PAUSE, CHEFS, unitsOf, madeAt, SEATS, GARRISON_HIT, SALT_REGROW, SAVE_VERSION, START_BUILDERS, START_SALT, STEALTH_SIGHT, TICK, UNITS, UNIT_CAP, WRECK_SECONDS, WRECK_SHARE,
  RANK_AT, RANK_BONUS, RICH, RANK_REGEN, TECHS, TECH_COST, TECH_IDS, TECH_TIME, boostOf, costOf, defOf, isUnitKind, techOf, buildsKind, isSonderbau, type Boost, type UnitDef, type WeaponDef,
} from '../shared/data';
import { missionById } from '../campaign/missions';
import { Bahn, graebeTal, legeGleise } from './bahn';
import { tileIndex } from '../shared/terrain';
import { BIG, generateMap, lineDist, RAIL_CLEAR, SMALL, TILE } from './map';
import { createNav, type Nav } from './nav';
import { Computer, INCOME } from './ai';
import { MissionRun } from './mission';
import { Powers } from './powers';
import { RANG_AB, RANG_MAX, RANG_PUNKTE, VORTEILE, vorteilBeute, vorteilBoost, vorteilPreis, vorteilRang, vorteilSperre } from '../shared/vorteile';
import { makeRng } from './rng';
import { Haeuser, abstand } from './haeuser';
import { Punkte } from './punkte';
import { umweltAus, Wetter } from './wetter';

const enum Order { None, Move, AttackMove, Attack, Harvest, Repair, Build, Salvage, Capture, Enter }
const enum Haul { Seek, ToSalt, Gather, ToDepot, Unload }

/** Bauauftrag: Salz ist bezahlt, der Bau (site) entsteht, sobald das erste Baufahrzeug ankommt */
export interface Plan { side: Side; kind: BuildingKind; x: number; z: number; half: number; cost: number; site: Ent | null; dir?: number }

/** Entity samt Innenleben der Simulation. Darstellung und Bedienung sehen nur Entity. */
export class Ent implements Entity {
  px: number; pz: number; pheading: number; aim: number;
  progress = 1;
  state: Entity['state'] = 'idle';
  cargo = 0;
  targetId: number | null = null;
  goal: Vec2 | null = null;
  /** paid: bezahlter Preis, den es beim Abbrechen zurückgibt */
  queue: { kind: UnitKind; progress: number; paid: number }[] = [];
  rally: Vec2 | null = null;
  schutz = false;
  beute = false;
  look: Side | null = null;
  last: Entity['last'] = null;
  tracht: FactionId | null = null;
  /** Mission: Förderlaster fährt Fracht und sucht kein Salz */
  fuhre = false;
  hidden = false;
  jammed = false;
  dir = 0;
  ausbau: number | null = null;
  aufsatz: AufsatzId | null = null;
  montage = 0;
  eifer = 1;
  maske: Kind | null = null;
  /** zweite Waffe eines Aufsatzes: ein gedachter Schütze an Bord, der nicht auf der Karte steht */
  beiwaffe: Ent | null = null;
  /** neue Einheiten fahren vorn hinaus, weil der Spieler die Vorderseite ausgerichtet hat */
  front = false;
  rank = 0;
  tier = 0;
  /** Wert der bisherigen Abschüsse in Salz */
  xp = 0;

  weapon: WeaponDef | undefined;
  readonly stealth: UnitDef['stealth'];
  readonly jam: number | undefined;
  mark: number | undefined;
  /** Störmast: Umkreis */
  stoer: number | undefined;
  /** Stollen: Trupps, die an anderen Eingängen desselben Netzes warten */
  drueben = 0;
  readonly repair: UnitDef['repair'];
  /** von der Mission geführt: Stellung halten, angreifen oder Streife laufen; der Computergegner lässt solche Einheiten in Ruhe */
  script: 'posten' | 'angriff' | 'streife' | null = null;
  /** Streife: Punkte der Reihe nach */
  route: Vec2[] = [];
  station = 0;
  /** festes Ziel eines Missionsangriffs */
  scriptTo: Vec2 | null = null;
  /** Soldaten zu Fuß; Waffen wirken gegen sie mit vsTruppe */
  readonly trupp: boolean;
  readonly sight: number;
  speed: number;
  readonly turn: number;
  /** halbe Kantenlänge der Grundfläche */
  half: number;
  /** Werte ohne Forschung und Dienstgrad, siehe World.refit */
  base: { hp: number; speed: number; weapon: WeaponDef | undefined } | null = null;
  dead = false;
  order: Order = Order.None;
  /** Ziel des Bewegungsbefehls bzw. Platz, an den die Einheit gehört */
  ox: number; oz: number;
  path: number[] = [];
  pi = 0;
  walking = false;
  wantPath = false;
  /** aktuelles Wegziel */
  dx = 0; dz = 0;
  /** gemeinsames Gruppenziel (Richtungsfeld) */
  hx = 0; hz = 0;
  vel = 0;
  /** Höchsttempo im gemeinsamen Angriffsmarsch, damit Schnelle nicht vorausfahren */
  pace = Infinity;
  /** Marschgruppe: wer vorausfährt, wartet auf die anderen */
  zug = 0;
  /** Tempo im Zug, 1 = volle Fahrt */
  takt = 1;
  mx = 0; mz = 0;
  sx = 0; sz = 0;
  cool = 0;
  firing = false;
  chasing = false;
  tx = 0; tz = 0;
  repath = 0;
  cx: number; cz: number;
  stuck = 0;
  haul: Haul = Haul.Seek;
  saltId = -1;
  depotId = -1;
  timer = 0;
  slot = -1;
  idle = 0;
  hold = false;
  eject = false;
  lastHit = -99;
  /** nur Baufahrzeuge: Aufträge der Reihe nach, der erste läuft */
  jobs: Plan[] = [];
  /** vergebliche Anläufe zu Bauplatz oder Wrack */
  tries = 0;
  wreckId: number | null = null;
  /** steht am Bau und arbeitet */
  working = false;
  /** nur Gebäude im Bau: Baufahrzeuge, die im letzten Schritt daran gearbeitet haben */
  crew = 0;
  volk: FactionId | null = null;
  seized = 0;
  /** Pioniere, die im letzten Schritt daran übernommen haben; an Fahrzeugen ihr Tempo zusammen, als Anteil je Sekunde */
  raiders = 0;
  /** nur Fahrzeuge: der Trupp, der beim Übernehmen einsteigt, und die id der Besatzung, die das schon getan hat */
  kaper: Ent | null = null;
  besatzung = -1;
  /** nur Gebäude: wie weit die Trupps darin ausgeräuchert sind, siehe AUSTREIBEN */
  druck = 0;
  seats: number;
  /** Hubschrauber oder Jagdbomber */
  readonly air: boolean;
  alt = 0;
  ammo = 0;
  /** Jagdbomber: steht auf seinem Platz (depotId, slot); away: fliegt nach dem Überflug erst ein Stück weiter, bevor er wendet */
  parked = false;
  away = false;
  /** Frachtflugzeug: Ecke des Kartenrands, von der es gerade Salz holt */
  trip: Vec2 | null = null;
  trips = 0;
  /** Gebäude mit eigenem Einkommen: Sekunden in Betrieb */
  alter = 0;
  /** hoch genug, dass nur Flugabwehr trifft */
  get flying(): boolean { return this.alt > 0.25; }
  riders: Ent[] = [];
  /** Fahrzeug oder Gebäude, in dem dieser Trupp gerade steckt */
  host: Ent | null = null;
  get aboard(): number { return this.riders.length + this.drueben; }
  /** schießt selbst oder hat jemanden auf der Ladefläche, der es tut */
  get armed(): boolean { return (this.weapon !== undefined && !this.maske) || (this.kind === 'lkw' && this.riders.some((u) => u.weapon)); }
  /** Zeitpunkt der letzten Bewegung und des letzten Schusses, für die Tarnung */
  movedAt = -99;
  shotAt = -99;
  /** nur Fahrzeuge: steht bis dahin ohne Fahrer oder mit toter Elektronik still */
  lahmBis = -99;
  /** Helden: ab wann ihre besondere Fähigkeit wieder geht */
  kniff = -99;
  /** steckt bis dahin im Grubenbruch fest */
  heldUntil = -99;

  constructor(
    readonly id: number, public side: Side, readonly kind: Kind, readonly isBuilding: boolean,
    public x: number, public z: number, public heading: number,
    public hp: number, public maxHp: number, public radius: number,
  ) {
    this.px = this.ox = this.cx = x; this.pz = this.oz = this.cz = z;
    this.pheading = this.aim = heading;
    const def = isUnitKind(kind) ? UNITS[kind] : BUILDINGS[kind];
    this.weapon = def.weapon;
    this.seats = SEATS[kind] ?? 0;
    this.repair = isUnitKind(kind) ? UNITS[kind].repair : undefined;
    this.stealth = isUnitKind(kind) ? UNITS[kind].stealth : kind === 'minen' ? 'stand' : undefined;
    this.jam = isUnitKind(kind) ? UNITS[kind].jam : undefined;
    this.mark = isUnitKind(kind) ? UNITS[kind].mark : undefined;
    this.stoer = isUnitKind(kind) ? undefined : BUILDINGS[kind].stoer;
    this.trupp = isUnitKind(kind) && UNITS[kind].armor === 'trupp';
    this.air = isUnitKind(kind) && UNITS[kind].armor === 'luft';
    this.ammo = JETS[kind] ?? (kind === 'werfer' ? WERFER_SALVE : 0);
    if (kind === 'minen') this.ammo = MINES;
    this.sight = def.sight;
    this.speed = isUnitKind(kind) ? UNITS[kind].speed : 0;
    this.turn = isUnitKind(kind) && UNITS[kind].armor === 'trupp' ? 9 : kind === 'spaeher' || kind === 'geleit' || kind === 'krad' ? 7 : kind === 'haubitze' || kind === 'jaeger' ? 3.2 : kind === 'bastion' || kind === 'belagerer' ? 2.4 : kind === 'bohrer' ? 3 : 4.2;
    this.half = isUnitKind(kind) ? 0 : (BUILDINGS[kind].footprint * TILE) / 2;
  }
}

interface Alarm { t: number; x: number; z: number }
interface Shot { t: number; x: number; z: number; target: Ent | null; dmg: number; vsB: number; vsT: number; splash: number; air: number; side: Side; by: Ent | null; live: boolean }

export const QUALM = 'Dort brennt es noch. Wartet einen Augenblick.';
const NEED_BUILDER = 'Gebäude errichten nur Baufahrzeuge.';
const OK: CommandResult = { ok: true };
const no = (reason: string): CommandResult => ({ ok: false, reason });
const NEVER = -99;
const SHOT_SPEED: Partial<Record<Kind, number>> = { rollbunker: 90, habicht: 90, lanze: 36, zwilling: 60, flicken: 55, hornisse: 100, schild: 90, rausch: 200, jaeger: 75, brand: 40, soeldner: 90, elite: 90, schuetzen: 90, raketen: 38, scharf: 140, sturm: 45, saboteure: 45, moerser: 24, geleit: 90, spaeher: 90, panzer: 60, haubitze: 30, bastion: 45, turm: 55, flak: 120, heli: 45, jet: 50, abfang: 120, raketer: 48, transport: 90, belagerer: 34, werfer: 32, flakburg: 120, schlacke: 20, bohrer: 200, besatzung: 90, kraehe: 30, kumpel: 60, krad: 90, schuetzin: 160, sprengmeister: 90 };
const CELL = 8;
/** Ab diesem Abstand weicht man Stehenden und Entgegenkommenden aus */
const AUSWEICHEN = 4.5;
/** So viele Meter darf jemand der Gruppe voraus sein, bevor er bremst, und so langsam wird er höchstens */
const VORSPRUNG = 3, BREMSE = 0.6;
const HARVEST_RATE = 5, SLOTS = 8;
/** so weit laufen Pioniere von selbst zu Beschädigten */
const MEND_WALK = 15;
/** Arbeitsabstand eines Baufahrzeugs ab Rand der Grundfläche */
const BUILD_REACH = 3.2;
/** Bergen: Abstand zum Wrack, Salz je Sekunde und Umkreis, in dem danach das nächste an die Reihe kommt */
const SALVAGE_REACH = 3, SALVAGE_RATE = 25, SALVAGE_NEXT = 14;
/** so weit entfernt sich eine Einheit beim Verfolgen von ihrem Platz */
const LEASH = 30, POST_LEASH = 16;
const RANK: Record<UnitKind, number> = {
  bastion: -1, panzer: 0, spaeher: 1, geleit: 1, sturm: 1.5, schuetzen: 2, saboteure: 2, raketen: 3, scharf: 4, moerser: 4, haubitze: 4.5, stoerer: 5, pioniere: 5, laster: 6, bauwagen: 6, flak: 3, heli: 1, jet: 1,
  werkstatt: 5, sanitaeter: 5, jaeger: 3.5, brand: 1.5, sprenger: 0.5, drohne: 3, soeldner: 2,
  abfang: 1, raketer: 1, frachter: 5, transport: 5, kundschafter: 3, belagerer: 5, werfer: 4.5, bohrer: -0.5, flakburg: 3, schlacke: 2.5, lkw: 4, elite: 2,
  rollbunker: 0.5, habicht: 2, lanze: 5.5, zwilling: -0.3, maulwurf: 4, flicken: 0, hornisse: 1.5, schild: 1, rausch: 3,
  besatzung: 5, kraehe: 1, makler: 6, kumpel: 1.5, krad: 1, schuetzin: 4, sprengmeister: 2, agentin: 5,
};
/** ab diesem Tempo gilt eine Einheit als schnell und passt sich im Angriffsmarsch den übrigen an */
const FAST_SPEED = 8;
/** Schwere Kettenfahrzeuge überrollen gegnerische Trupps ab diesem Tempo; Schaden als Anteil der Lebenspunkte je Sekunde, Ausweichtempo in Metern je Takt */
const HEAVY: ReadonlySet<Kind> = new Set<Kind>(['panzer', 'haubitze', 'bastion', 'jaeger', 'bohrer', 'flakburg', 'belagerer', 'schlacke', 'zwilling', 'flicken', 'rollbunker']);
const CRUSH_SPEED = 2.5, CRUSH = 1.9, DODGE = 0.07;
/** eigene Waffe und dazu schießen die Trupps an Bord */
const SCHARTEN: ReadonlySet<Kind> = new Set<Kind>(['krad', 'rollbunker', 'habicht']);
/** Steilfeuer: schießt auf den vorhergesagten Punkt statt auf das Ziel selbst */
const ARC: ReadonlySet<Kind> = new Set<Kind>(['haubitze', 'moerser', 'belagerer', 'werfer', 'schlacke', 'lanze']);
/** ohne drehbaren Turm: im Stand dreht sich das ganze Fahrzeug zum Ziel */
const STARR: ReadonlySet<Kind> = new Set<Kind>(['haubitze', 'jaeger', 'belagerer', 'bohrer']);
/** Umkreis der eigenen Basis, in dem Abfangjäger von selbst aufsteigen, und wie nah am Zielpunkt ein Flugzeug als angekommen gilt */
const ABFANG = 62, NAH = 7;
/** so lange muss eine im Stand getarnte Einheit stehen, und so lange verrät ein Schuss jede Tarnung */
const STILL = 1.5, FLASH = 3;
/** so nah geht ein Störwagen im Angriffsmarsch an ein Gebäude heran, als Anteil seiner Reichweite */
const JAM_NEAR = 0.85;
/** Aufklärungstrupp zu Beginn der Partie */
const SCOUTS: Record<FactionId, UnitKind[]> = { halmark: ['spaeher', 'spaeher'], varnholt: ['schuetzen', 'schuetzen', 'schuetzen'], thalvor: ['geleit', 'geleit'] };
/** Fahrzeuge eines Nachschubkonvois */
export const CONVOY: UnitKind[] = ['geleit', 'laster', 'geleit'];
const ARTICLE: Record<BuildingKind, string> = { kommando: 'eine', kraftwerk: 'ein', salzwerk: 'ein', kaserne: 'eine', fabrik: 'ein', lage: 'ein', turm: 'einen', flakturm: 'einen', attrappe: 'eine', flugplatz: 'einen', hubplatz: 'einen', geschuetz: 'eine', schmiede: 'eine', zoll: 'eine', tiefschacht: 'einen', kontor: 'ein', bunker: 'einen', minen: 'ein', stollen: 'einen', mast: 'einen', blockwerk: 'ein', grubenkopf: 'einen', schwarmhof: 'einen', haus: 'ein' };
/** Gebäude, die Einheiten hervorbringen und darum einen Sammelpunkt haben */
const PRODUCERS: ReadonlySet<Kind> = new Set(Object.values(UNITS).flatMap((d) => [d.from, ...(d.auch ?? [])]));
const PI2 = Math.PI * 2;
const PATH_WORK = 6000; // Kacheln je Tick

const wrap = (a: number): number => { while (a > Math.PI) a -= PI2; while (a < -Math.PI) a += PI2; return a; };
const turnTo = (from: number, to: number, max: number): number => {
  const d = wrap(to - from);
  return wrap(from + (d > max ? max : d < -max ? -max : d));
};

/** Raster-Mittelpunkt: gerade Grundflächen auf Kachelecken, ungerade auf Kachelmitten */
export function snapBuild(kind: BuildingKind, at: Vec2): Vec2 {
  const f = BUILDINGS[kind].footprint, o = (f % 2) * 0.5;
  return { x: (Math.round(at.x / TILE - o) + o) * TILE, z: (Math.round(at.z / TILE - o) + o) * TILE };
}

const PRUEF = new Float64Array(1);

export class World implements Game {
  readonly state: GameState;
  readonly units: Ent[] = [];
  readonly buildings: Ent[] = [];
  readonly nav: Nav;
  /** Kacheln je Kante, Kantenlänge in Metern, Suchzellen je Kante */
  readonly n: number;
  readonly size: number;
  private readonly cells: number;
  private readonly drohnen: Ent[] = [];
  private readonly schilde: Ent[] = [];
  private readonly ablenker: Ent[] = [];
  private readonly masten: Ent[] = [];
  readonly starts: [Vec2, Vec2];
  /** Sicht je Seite; state.fog ist eine davon */
  readonly fogs: [Uint8Array, Uint8Array];
  /** letzter Treffer je Seite, für den Computer */
  readonly alarm: [Alarm, Alarm] = [{ t: NEVER, x: 0, z: 0 }, { t: NEVER, x: 0, z: 0 }];
  readonly difficulty: Difficulty;
  readonly zuschlag: boolean;

  private events: GameEvent[] = [];
  private lastWarn = [NEVER, NEVER];
  private nextId = 1;
  private ai: Computer;
  private aiOn = true;
  private boarding: [Ent, number][] = [];
  /** ausgeräucherte Gebäude und Häuser: bis wann niemand hineinkann */
  private qualm = new Map<number, number>();
  private readonly wetter: Wetter;
  readonly punkte: Punkte;
  readonly haeuser: Haeuser;
  /** Fels und Häuser: was gesperrt bleibt, wenn ein Gebäude verschwindet */
  private readonly grund: Uint8Array;
  /** Zuschlag auf jede Ladung, siehe HARD_YIELD */
  readonly bonus: [number, number] = [1, 1];
  get folgen(): readonly string[] { return this.opts.folgen ?? []; }
  mission: MissionRun | null = null;
  readonly bahn = new Bahn(this);
  /** Waffenruhe oder Zwischensequenz: niemand schießt */
  get ruhe(): boolean { const m = this.state.mission; return m !== null && (m.ruhe || m.szene !== null); }
  /** Schleichen: vor dem Alarm feuert nur, wer den Befehl dazu hat */
  private get leise(): boolean { const k = this.state.mission?.wache; return !!k && !k.alarm; }
  private powers: Powers;
  private log: SaveGame['log'] = [];
  /** dauerhaft aufgedeckte Gebiete des Menschen */
  private scouts: { x: number; z: number; r: number }[] = [];
  private saltList: SaltNode[] = [];
  private pathQueue: Ent[] = [];
  private shots: Shot[] = [];
  private readonly head: Int32Array;
  private next = new Int32Array(256);
  /** offene Bauaufträge beider Seiten */
  private plans: Plan[] = [];
  /** 1 = Kachel gehört zum Bahndamm */
  private readonly track: Uint8Array;
  /** Arbeitssekunden, die ein Wrack noch braucht */
  private scrap = new Map<number, number>();
  private spans = new Map<number, Int32Array>();
  private income: [number, number];
  /** Wirkung der erforschten Stufen je Seite */
  readonly boosts: [Record<TechId, Boost>, Record<TechId, Boost>];

  constructor(private readonly opts: NewGameOptions) {
    const def = opts.mission === undefined ? null : missionById(opts.mission);
    if (def === undefined) throw new Error(`Unbekannte Mission: ${opts.mission}`);
    const seed = def ? def.seed : opts.seed, level = (opts.zuschlag && opts.difficulty === 'schwer' ? def?.ai.schwer : undefined) ?? def?.ai.level?.[opts.difficulty] ?? opts.difficulty;
    const w = generateMap(seed, def ? def.karte ?? 'paesse' : opts.map, !def && opts.big ? BIG : SMALL, def ? null : RICH[opts.difficulty]);
    if (def?.gleise) legeGleise(w.map, def.gleise, w.salts);
    if (def?.viadukt) graebeTal(w.map, def.viadukt);
    this.n = w.map.n; this.size = w.map.size; this.cells = Math.ceil(this.size / CELL);
    this.nav = createNav(this.n);
    this.head = new Int32Array(this.cells * this.cells);
    this.track = new Uint8Array(this.n * this.n);
    this.difficulty = opts.difficulty; this.zuschlag = opts.zuschlag === true;
    this.income = [1, opts.duell ? 1 : INCOME[level]];
    this.starts = w.starts;
    const factions: [FactionId, FactionId] = def ? [def.player, def.enemy] : [opts.player ?? 'halmark', opts.enemy ?? 'varnholt'];
    const player = (side: Side, salt: number): PlayerState => ({
      salt, powerMade: 0, powerUsed: 0, unitCount: 0, unitCap: UNIT_CAP,
      powers: FACTIONS[factions[side]].powers.map((id) => ({ id, ready: POWERS[id].site ? POWERS[id].cooldown : POWERS[id].cooldown / 2, locked: true })),
      stats: { built: 0, killed: 0, lost: 0, mined: 0 },
      tech: { trupps: 0, fahrzeuge: 0, gebaeude: 0, versorgung: 0, spezial: 0 }, research: null, rabatt: 1,
      rang: def ? 0 : 1, ruhm: 0, punkte: def ? 0 : RANG_PUNKTE[0]!, vorteile: {},
    });
    const chef = (c: ChefId | undefined, f: FactionId): ChefId | null => (c && CHEFS[c]?.volk === f ? c : null);
    const chefs: [ChefId | null, ChefId | null] = def ? [chef(def.chef, factions[0]), null] : [chef(opts.chef, factions[0]), chef(opts.enemyChef, factions[1])];
    const none = (side: Side) => Object.fromEntries(TECH_IDS.map((t) => [t, boostOf(t, 0, factions[side], chefs[side])])) as Record<TechId, Boost>;
    this.boosts = [none(0), none(1)];
    this.fogs = [new Uint8Array(this.n * this.n), new Uint8Array(this.n * this.n)];
    this.state = {
      time: 0, tick: 0, map: w.map, entities: new Map(), salts: new Map(), wrecks: new Map(),
      players: [player(0, def ? def.salt : START_SALT), player(1, START_SALT)],
      fog: this.fogs[0], winner: null, zones: [], fires: [], ladungen: [], factions, chefs, mission: null, points: [], houses: new Map(), zuege: [], lawinen: [],
      umwelt: umweltAus(def ?? opts, w.map.kind),
    };
    this.wetter = new Wetter(this, seed); this.punkte = new Punkte(this); this.haeuser = new Haeuser(this);
    this.grund = w.map.blocked.slice();
    this.haeuser.sperren(this.grund);
    this.powers = new Powers(this, seed);
    this.nav.solid.set(this.grund);
    for (const s of w.salts) {
      const node: SaltNode = { id: this.nextId++, x: s.x, z: s.z, amount: s.amount, max: s.amount };
      this.state.salts.set(node.id, node);
      this.saltList.push(node);
      this.nav.salt[tileIndex(w.map, s.x, s.z)] = 1;
    }
    if (w.map.rail.length) for (const line of [w.map.rail, ...(w.map.gleise ?? []).map((g) => g.punkte)]) for (let t = 0; t < this.n * this.n; t++) if (lineDist(line, this.nav.centerX(t), this.nav.centerZ(t)) < RAIL_CLEAR) this.track[t] = 1;
    this.nav.rebuild();

    for (const side of [0, 1] as const) {
      if (def && def.start[side === 0 ? 'player' : 'enemy'] === 'keine') continue;
      const c = w.starts[side], f = w.homeFields[side], sg = side === 0 ? 1 : -1;
      const lf = this.addBuilding('kommando', side, c, true);
      // Salzwerk zwischen Kommandozentrale und Feld, Kraftwerk auf der Gegenseite
      const l = hypot(f.x - c.x, f.z - c.z), ux = (f.x - c.x) / l, uz = (f.z - c.z) / l;
      const sw = this.addNear('salzwerk', side, { x: c.x + ux * 11.5, z: c.z + uz * 11.5 });
      this.addNear('kraftwerk', side, { x: c.x - ux * 12 - uz * 6 * sg, z: c.z - uz * 12 + ux * 6 * sg });
      const out = sg * Math.SQRT1_2;
      for (const k of [-1, 1]) {
        const s = this.addUnit('laster', side, sw.x - uz * k * 5 + ux * 5.5, sw.z + ux * k * 5 + uz * 5.5);
        s.order = Order.Harvest;
      }
      // Baufahrzeuge auf der Seite zur Kartenmitte
      for (let k = 0; k < START_BUILDERS; k++) this.addUnit('bauwagen', side, lf.x + out * (7 + k * 4), lf.z - out * (11 - k * 4));
      SCOUTS[factions[side]].forEach((kind, i, all) => {
        const k = i * 2 - all.length + 1;
        this.addUnit(kind, side, lf.x + out * (14 + k * 2), lf.z - out * (14 - k * 2));
      });
    }
    if (!def && !opts.duell && level === 'schwer') this.bonus[1] = HARD_YIELD;
    this.ai = new Computer(this, 1, level, makeRng(seed ^ 0x77e1));
    if (opts.duell && !def) this.aiOn = false;
    if (def) {
      this.aiOn = def.ai.on;
      this.mission = new MissionRun(this, def);
      this.state.mission = this.mission.state;
    }
    // zuletzt, damit die übrigen ids bleiben, wie sie sind
    this.punkte.setzen(); this.haeuser.setzen();
    this.mission?.begin();
    this.recount();
    this.updateFog(0);
    this.updateFog(1);
  }

  private clamp(v: number): number { return Math.min(Math.max(v, TILE * 1.2), this.size - TILE * 1.2); }

  // ------------------------------------------------------------------ Takt

  step(): void {
    const st = this.state;
    if (st.winner !== null) {
      // eingefroren: nur die Interpolation zur Ruhe bringen
      for (const e of this.units) { e.px = e.x; e.pz = e.z; e.pheading = e.heading; }
      return;
    }
    st.tick++;
    st.time = st.tick * TICK;
    this.wetter.step();
    this.seepSalt();
    this.decay();
    this.runPaths();
    this.buildHash();
    this.powers.step();
    this.updateJamming();
    this.stepEifer();
    this.stepFires();
    this.stepLadungen();
    for (const side of [0, 1] as const) this.stepResearch(side);
    for (let i = 0; i < this.buildings.length; i++) this.updateBuilding(this.buildings[i]!);
    const us = this.units;
    for (let i = 0; i < us.length; i++) this.updateUnit(us[i]!);
    if (st.tick % 5 === 1) this.marsch();
    this.separate();
    this.updateShots();
    this.embark();
    this.haeuser.step();
    this.sweep();
    this.punkte.step();
    this.releasePlans();
    if (st.tick % 5 === 0) this.updateFog(0);
    else if (st.tick % 5 === 2) this.updateFog(1);
    if (this.mission) this.bahn.step();
    if (this.aiOn && !this.state.mission?.szene) this.ai.step();
    if (this.mission) this.mission.step();
    else this.checkWin();
  }

  save(): SaveGame {
    return structuredClone({ version: SAVE_VERSION, opts: this.opts, tick: this.state.tick, log: this.log });
  }

  // ------------------------------------------------------------ Mehrspieler

  ansicht(side: Side): void { this.state.fog = this.fogs[side]; }

  aufgeben(side: Side): void { if (this.state.winner === null) this.end(side === 0 ? 1 : 0); }

  pruefsumme(): number {
    const wort = new Uint32Array(PRUEF.buffer);
    let h = 0x811c9dc5 ^ this.state.tick;
    const nimm = (v: number): void => { PRUEF[0] = v; h = Math.imul(h ^ wort[0]!, 0x01000193); h = Math.imul(h ^ wort[1]!, 0x01000193); };
    nimm(this.nextId); nimm(this.shots.length);
    for (const p of this.state.players) { nimm(p.salt); nimm(p.powerMade); nimm(p.powerUsed); }
    for (const l of [this.units, this.buildings]) for (const e of l) { nimm(e.id); nimm(e.x); nimm(e.z); nimm(e.hp); nimm(e.heading); nimm(e.progress); nimm(e.cargo); }
    for (const s of this.saltList) nimm(s.amount);
    return h >>> 0;
  }

  drainEvents(): GameEvent[] {
    if (!this.events.length) return [];
    const e = this.events;
    this.events = [];
    return e;
  }

  emit(e: GameEvent): void {
    // Ohne Abnehmer (Tests) nicht unbegrenzt wachsen
    if (this.events.length > 4000) this.events.splice(0, 2000);
    this.events.push(e);
  }

  /** Aus dem Boden steigt Sole nach und füllt die Salzfelder langsam wieder auf */
  private seepSalt(): void {
    if (this.state.tick % 20) return;
    for (const s of this.saltList) if (s.amount < s.max) s.amount = Math.min(s.max, s.amount + (s.max * SALT_REGROW) / 60);
  }

  /** Alte Wracks verschwinden */
  private decay(): void {
    for (const [id, k] of this.state.wrecks) if (this.state.time >= k.until) this.dropWreck(id);
  }
  private dropWreck(id: number): void { this.state.wrecks.delete(id); this.scrap.delete(id); }

  /** Wrack ausschlachten und sein Salz gutschreiben */
  collect(side: Side, k: Wreck): void {
    this.dropWreck(k.id);
    if (side === 0) this.mission?.geborgen(k.id);
    if (k.flicken !== undefined) {
      const u = this.placeUnit(k.kind, side, k.x, k.z);
      u.hp = Math.round(u.maxHp * k.flicken); u.volk = k.volk;
      u.heading = u.aim = u.pheading = k.heading;
      this.emit({ type: 'salvage', side, amount: 0, x: k.x, z: k.z, kind: k.kind });
      return;
    }
    const amount = Math.round(k.salt * this.boosts[side].versorgung.salvage);
    this.state.players[side].salt += amount;
    this.emit({ type: 'salvage', side, amount, x: k.x, z: k.z });
  }

  /** Mission: Wrack, das bleibt, bis es jemand birgt */
  addWreck(kind: UnitKind, side: Side, at: Vec2, salt: number, flicken?: number): number {
    const id = this.nextId++;
    this.state.wrecks.set(id, { id, kind, side, volk: this.state.factions[side], x: at.x, z: at.z, heading: id * 2.4, salt, until: Number.MAX_SAFE_INTEGER, alt: true, ...(flicken === undefined ? {} : { flicken }) });
    return id;
  }

  /** Mission: Computergegner ein- oder ausschalten */
  setAi(on: boolean): void {
    if (on && !this.aiOn) this.ai.wake(this.state.time);
    this.aiOn = on;
  }

  /** Mission: Gebiet für den Menschen dauerhaft aufdecken */
  scoutArea(x: number, z: number, r: number): void {
    this.scouts.push({ x, z, r });
    this.reveal(this.fogs[0], x, z, r);
  }

  // ------------------------------------------------------------------ Bestand

  ent(id: number | null): Ent | undefined {
    return id === null ? undefined : (this.state.entities.get(id) as Ent | undefined);
  }

  /** Steckt diese Einheit gerade in einem Fahrzeug oder Gebäude, auch als Besatzung eines übernommenen? */
  carried(id: number): boolean {
    for (const list of [this.units, this.buildings]) for (const t of list) if (t.besatzung === id || (t.riders.length && t.riders.some((u) => u.id === id))) return true;
    return false;
  }

  /** Preis einer Einheit für diese Seite, mit Volk, Kommandant und Rohstoffen */
  price(side: Side, kind: UnitKind): number { return costOf(this.state.factions[side], kind, this.state.players[side].rabatt, this.state.chefs[side], vorteilPreis(this.state.players[side].vorteile, kind)); }

  addUnit(kind: UnitKind, side: Side, x: number, z: number): Ent {
    const d = UNITS[kind], fac = FACTIONS[this.state.factions[side]], hp = Math.round(d.hp * (d.armor !== 'trupp' && !d.builder && !d.capacity ? fac.fahrzeugHp : 1));
    const e = new Ent(this.nextId++, side, kind, false, x, z, side === 0 ? Math.PI * 0.75 : -Math.PI * 0.25, hp, hp, d.radius);
    e.volk = this.state.factions[side];
    e.speed *= fac.speed;
    if (kind === 'soeldner') { e.rank = 1 + this.boosts[side].spezial.vet; e.xp = RANK_AT[e.rank]! * UNITS.soeldner.cost; }
    if (kind === 'elite') { e.rank = 1; e.xp = RANK_AT[1]! * UNITS.elite.cost; }
    const grad = vorteilRang(this.state.players[side].vorteile, kind);
    if (grad > e.rank) { e.rank = grad; e.xp = RANK_AT[grad]! * d.cost; }
    this.refit(e);
    if (e.air) e.alt = 1;
    else if (this.nav.isSolid(x, z)) {
      const t = this.nav.nearestFree(x, z);
      e.x = e.px = e.ox = this.nav.centerX(t); e.z = e.pz = e.oz = this.nav.centerZ(t);
    }
    this.state.entities.set(e.id, e);
    this.units.push(e);
    this.state.players[side].unitCount++;
    return e;
  }

  /** Mission: Einheit auf die nächste freie, vom Hauptgebiet aus erreichbare Stelle setzen, ohne andere zu überlappen */
  placeUnit(kind: UnitKind, side: Side, x: number, z: number): Ent {
    const p = this.platz(x, z, UNITS[kind].radius);
    return this.addUnit(kind, side, p.x, p.z);
  }
  /** Mission: Einheit ohne Fahrt an einen anderen Ort stellen */
  setze(u: Ent, x: number, z: number): void {
    const p = this.platz(x, z, u.radius);
    u.x = u.px = u.ox = p.x; u.z = u.pz = u.oz = p.z;
  }
  /** nächste freie Stelle, die mit dem Rest der Karte verbunden ist */
  private platz(x: number, z: number, r: number): Vec2 {
    const main = this.nav.mainComp();
    for (let k = 0; k < 300; k++) {
      const a = k * 2.399963, d = Math.sqrt(k) * 1.2;
      const px = this.clamp(x + sin(a) * d), pz = this.clamp(z + cos(a) * d), t = tileIndex(this.state.map, px, pz);
      if (this.nav.solid[t] || this.nav.comp[t] !== main) continue;
      if (this.units.some((o) => !o.dead && hypot(o.x - px, o.z - pz) < o.radius + r + 0.25)) continue;
      return { x: px, z: pz };
    }
    const t = this.nav.nearestFree(x, z, main);
    return { x: this.nav.centerX(t), z: this.nav.centerZ(t) };
  }

  /** Mission: fertiges Gebäude auf den nächsten gültigen Bauplatz setzen, der niemandem den Weg abschneidet */
  placeBuilding(kind: BuildingKind, side: Side, at: Vec2): Ent {
    const f = BUILDINGS[kind].footprint, o = (f % 2) * 0.5, sites: { p: Vec2; d: number }[] = [];
    for (let iz = 1; iz < this.n; iz++) for (let ix = 1; ix < this.n; ix++) {
      const p = { x: (ix + o) * TILE, z: (iz + o) * TILE };
      sites.push({ p, d: hypot(p.x - at.x, p.z - at.z) });
    }
    sites.sort((a, b) => a.d - b.d);
    for (const { p } of sites) {
      if (!this.siteCheck(side, kind, p, false).ok) continue;
      const before = this.nav.mainSize();
      const b = this.addBuilding(kind, side, p, true);
      if (kind === 'minen' || this.nav.mainSize() >= before - f * f) return b;
      this.occupy(b, 0);
      this.state.entities.delete(b.id);
      this.buildings.pop();
    }
    return this.addBuilding(kind, side, at, true);
  }

  private addNear(kind: BuildingKind, side: Side, at: Vec2): Ent {
    let best: Vec2 | null = null, bd = Infinity;
    for (let dz = -8; dz <= 8; dz++) for (let dx = -8; dx <= 8; dx++) {
      const p = snapBuild(kind, { x: at.x + dx * TILE, z: at.z + dz * TILE });
      const d = hypot(p.x - at.x, p.z - at.z);
      if (d < bd && this.siteCheck(side, kind, p, false).ok) { bd = d; best = p; }
    }
    return this.addBuilding(kind, side, best ?? snapBuild(kind, at), true);
  }

  private addBuilding(kind: BuildingKind, side: Side, at: Vec2, done: boolean, dir?: number): Ent {
    const d = BUILDINGS[kind], p = snapBuild(kind, at);
    const e = new Ent(this.nextId++, side, kind, true, p.x, p.z, side === 0 ? Math.PI * 0.75 : -Math.PI * 0.25, done ? d.hp : d.hp * 0.1, d.hp, d.radius);
    const reach = kind === 'turm' ? FACTIONS[this.state.factions[side]].turmRange : 1;
    if (e.weapon && reach !== 1) e.weapon = { ...e.weapon, range: e.weapon.range * reach };
    e.volk = this.state.factions[side];
    if (dir !== undefined) { e.dir = dir; e.front = true; }
    this.refit(e);
    e.progress = done ? 1 : 0;
    e.state = done ? 'idle' : 'build';
    this.state.entities.set(e.id, e);
    this.buildings.push(e);
    this.occupy(e, 1);
    return e;
  }

  /** Werte einer Einheit oder eines Gebäudes aus Grundwert, Forschung und Dienstgrad; der Anteil der Lebenspunkte bleibt */
  private refit(e: Ent): void {
    const auf = e.aufsatz && e.montage >= 1 ? AUFSAETZE[e.aufsatz] : undefined;
    const base = (e.base ??= { hp: e.maxHp, speed: e.speed, weapon: e.weapon }), t = techOf(e.kind), b = this.boosts[e.side][t], s = this.boosts[e.side].spezial, r = 1 + e.rank * RANK_BONUS, plus = e.ausbau === 1 && e.isBuilding ? AUSBAU[e.kind as BuildingKind] : undefined;
    const max = Math.round(base.hp * b.hp * r * (auf?.hp ?? 1)), w = base.weapon;
    e.hp *= max / e.maxHp; e.maxHp = max;
    e.speed = base.speed * b.speed * (auf?.speed ?? 1);
    if (w) e.weapon = { ...w, damage: w.damage * b.damage * r * (EIGEN.has(e.kind) ? s.damage : 1) * (plus?.damage ?? 1) * (auf?.damage ?? 1), range: w.range * b.range * (plus?.range ?? 1), cooldown: w.cooldown / b.rate };
    if (e.mark) e.mark = UNITS[e.kind as UnitKind].mark! * s.mark;
    if (e.stoer) e.stoer = BUILDINGS[e.kind as BuildingKind].stoer! * s.stoer;
    e.tier = this.state.players[e.side].tech[t];
    if (auf?.waffe) {
      const g = (e.beiwaffe ??= new Ent(-e.id, e.side, auf.waffe.art, false, e.x, e.z, e.heading, 1, 1, 0.2)), v = auf.waffe.w;
      g.side = e.side; g.host = e; g.weapon = { ...v, damage: v.damage * b.damage * r, range: v.range * b.range, cooldown: v.cooldown / b.rate };
    }
  }

  /** Aufsatz weiter montieren. Das geht auch während der Fahrt und im Gefecht. */
  private stepAufsatz(u: Ent): void {
    const d = AUFSAETZE[u.aufsatz!];
    if (u.montage >= 1) {
      if (u.beiwaffe) this.schiesse(u, u.beiwaffe, 0);
      return;
    }
    u.montage += TICK / d.time;
    if (u.montage < 1 - 1e-9) return;
    u.montage = 1;
    if (d.seats) u.seats = d.seats;
    this.refit(u);
    this.emit({ type: 'montiert', id: u.id, side: u.side, aufsatz: u.aufsatz! });
  }

  /** Zusammenhalt von Varnholts Trupps und Signalhörner: wer schießt gerade schneller? Wechselt gemächlich, deshalb reicht es viermal je Sekunde. */
  private stepEifer(): void {
    if (this.mission || this.state.tick % 5) return;
    const horn = this.units.filter((u) => !u.dead && u.aufsatz === 'signalhorn' && u.montage >= 1);
    for (const u of this.units) {
      u.eifer = 1;
      if (u.dead || !u.weapon) continue;
      if (horn.some((h) => h.side === u.side && hypot(h.x - u.x, h.z - u.z) < AUFSAETZE.signalhorn.horn!)) u.eifer *= HORN;
      if (u.trupp && this.state.factions[u.side] === 'varnholt' && this.nachbarn(u) >= HALT_ZAHL) u.eifer *= ZUSAMMENHALT;
    }
  }
  /** eigene Trupps im Umkreis HALT_R, gezählt nur bis HALT_ZAHL */
  private nachbarn(u: Ent): number {
    const { head, next, units } = this, cx = (u.x / CELL) | 0, cz = (u.z / CELL) | 0;
    let n = 0;
    for (let gz = Math.max(cz - 1, 0); gz <= Math.min(cz + 1, this.cells - 1); gz++) for (let gx = Math.max(cx - 1, 0); gx <= Math.min(cx + 1, this.cells - 1); gx++) for (let j = head[gz * this.cells + gx]!; j >= 0; j = next[j]!) {
      const o = units[j]!;
      if (o !== u && o.trupp && o.side === u.side && !o.dead && hypot(o.x - u.x, o.z - u.z) < HALT_R && ++n >= HALT_ZAHL) return n;
    }
    return n;
  }

  /** Hält die Gegenseite diese Einheit oder dieses Gebäude noch für etwas anderes? */
  private maskiert(e: Ent): Kind | null {
    const m = MASKE[e.kind];
    if (!m || this.mission || e.progress < 1 || (!e.isBuilding && this.state.time - e.lastHit < FLASH) || this.gemerkt(e) || this.powers.covers(e.side === 0 ? 1 : 0, 'aufklaerung', e.x, e.z)) return null;
    return this.units.some((o) => o.side !== e.side && !o.dead && !o.flying && hypot(o.x - e.x, o.z - e.z) - e.radius < MASKE_SICHT) || (!e.isBuilding && this.buildings.some((o) => o.side !== e.side && !o.dead && this.edgeDist(e, o) < MASKE_SICHT)) ? null : m;
  }

  private stepResearch(side: Side): void {
    const p = this.state.players[side], r = p.research, b = this.boosts[side].versorgung;
    if (b.income) p.salt += b.income * TICK;
    const lab = r && this.owns(side, 'lage');
    if (!r || !lab || lab.jammed) return;
    r.progress = Math.min(1, r.progress + (TICK / TECH_TIME[p.tech[r.tech]]!) * (this.starved(side) ? 0.5 : 1));
    if (r.progress < 1 - 1e-9) return;
    const tier = ++p.tech[r.tech];
    p.research = null;
    this.verstaerke(side, [r.tech]);
    this.emit({ type: 'researched', side, tech: r.tech, tier });
  }
  /** Forschung oder Vorteil dazugekommen: Zuschläge neu rechnen und alles, was schon steht, nachrüsten */
  private verstaerke(side: Side, zweige: readonly TechId[]): void {
    if (!zweige.length) return;
    const p = this.state.players[side];
    for (const t of zweige) this.boosts[side][t] = boostOf(t, p.tech[t], this.state.factions[side], this.state.chefs[side], vorteilBoost(p.vorteile, t));
    for (const list of [this.units, this.buildings]) for (const e of list) if (e.side === side && !e.dead && e.kind !== 'haus') this.refit(e);
    this.recount();
  }

  /** Abschuss durch diese Seite: Ruhm, Rang und Generalspunkte, dazu die Prämie. Nur im freien Spiel. */
  private ruhm(side: Side, opfer: Ent): void {
    const p = this.state.players[side];
    if (!p.rang || opfer.side === side) return;
    const wert = isUnitKind(opfer.kind) ? costOf(this.state.factions[opfer.side], opfer.kind) : opfer.kind === 'haus' ? 0 : BUILDINGS[opfer.kind].cost * opfer.progress;
    p.ruhm += wert;
    const beute = vorteilBeute(p.vorteile);
    if (beute) p.salt += wert * beute;
    while (p.rang < RANG_MAX && p.ruhm >= RANG_AB[p.rang]!) {
      const punkte = RANG_PUNKTE[p.rang]!;
      p.rang++; p.punkte += punkte;
      this.emit({ type: 'befoerdert', side, rang: p.rang, punkte });
    }
  }
  private nimm(side: Side, id: VorteilId): CommandResult {
    const p = this.state.players[side], why = p.rang ? vorteilSperre(p, this.state.factions[side], this.state.chefs[side], id) : 'Generalspunkte gibt es nur im Gefecht.';
    if (why) return no(why);
    const d = VORTEILE[id], neu = (p.vorteile[id] ?? 0) + 1;
    p.punkte--; p.vorteile[id] = neu;
    if (d.power && neu === 1) p.powers.push({ id: d.power, ready: 10, locked: true });
    this.verstaerke(side, d.boost ? (Object.keys(d.boost) as TechId[]) : []);
    this.emit({ type: 'vorteil', side, id, stufe: neu });
    return OK;
  }

  /** Warum die nächste Stufe gerade nicht erforscht werden kann, oder null; Salz prüft erst der Befehl */
  researchBlock(side: Side, tech: TechId): Blocker {
    const p = this.state.players[side];
    if (side === 0 && this.mission && !this.mission.allows('lage')) return 'Das steht dir in dieser Mission nicht zur Verfügung.';
    if (tech === 'spezial' && this.mission) return 'Diese Forschung gibt es nur im Gefecht.';
    if (p.tech[tech] >= 4) return 'Alle vier Stufen sind erforscht.';
    if (!this.owns(side, 'lage')) return `Dafür brauchst du ein ${BUILDINGS.lage.name}.`;
    return p.research ? `Es läuft schon eine Forschung: ${TECHS[p.research.tech].name}.` : null;
  }

  /** Abschuss gutschreiben */
  private credit(by: Ent, victim: Ent): void {
    if (by.host?.beiwaffe === by) by = by.host;
    if (by.dead || by.isBuilding) return;
    if (by.rank >= 3) { if (by.kind === 'flicken') by.hp = Math.min(by.maxHp, by.hp + by.maxHp * FLICK); return; }
    const own = costOf(this.state.factions[by.side], by.kind as UnitKind);
    if (by.kind === 'flicken') by.hp = Math.min(by.maxHp, by.hp + by.maxHp * FLICK);
    by.xp += (by.kind === 'flicken' ? FLICK_XP : 1) * (isUnitKind(victim.kind) ? costOf(this.state.factions[victim.side], victim.kind) : BUILDINGS[victim.kind].cost * 0.5);
    const before = by.rank;
    while (by.rank < 3 && by.xp >= own * RANK_AT[by.rank + 1]!) by.rank++;
    if (by.rank === before) return;
    this.refit(by);
    this.emit({ type: 'promoted', id: by.id, side: by.side, rank: by.rank, x: by.x, z: by.z });
  }

  /** Selbstreparatur durch Forschung oder höchsten Dienstgrad, nur außerhalb des Kampfes */
  private recover(e: Ent): void {
    if (e.kind === 'haus') return;
    const rate = this.boosts[e.side][techOf(e.kind)].regen + (e.rank >= 3 ? RANK_REGEN : 0) + (ERHOLT[e.kind] ?? 0) + (e.aufsatz && e.montage >= 1 ? AUFSAETZE[e.aufsatz].regen ?? 0 : 0);
    if (rate && e.hp < e.maxHp && this.state.time - e.lastHit > 5) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * rate * TICK);
  }

  private occupy(b: Ent, v: 0 | 1): void {
    if (b.kind === 'minen') return; // begehbar
    const x0 = Math.round((b.x - b.half) / TILE), z0 = Math.round((b.z - b.half) / TILE), f = Math.round((b.half * 2) / TILE);
    for (let z = z0; z < z0 + f; z++) for (let x = x0; x < x0 + f; x++) {
      const t = z * this.n + x;
      this.nav.solid[t] = v || this.grund[t]!;
    }
    this.nav.rebuild();
    if (!v) return;
    for (const u of this.units) {
      if (u.air) continue;
      if (this.nav.isSolid(u.x, u.z)) u.eject = true;
      if (u.walking && !u.wantPath && !this.pathClear(u)) this.requestPath(u);
    }
  }

  /** Lawine: alle Kacheln, für die drin gilt, sind ab jetzt unpassierbar */
  verschuette(drin: (x: number, z: number) => boolean): void {
    for (let t = 0; t < this.n * this.n; t++) if (!this.grund[t] && drin(this.nav.centerX(t), this.nav.centerZ(t))) this.grund[t] = this.nav.solid[t] = this.state.map.blocked[t] = 1;
    this.nav.rebuild();
    for (const u of this.units) {
      if (u.air) continue;
      if (this.nav.isSolid(u.x, u.z)) u.eject = true;
      if (u.walking && !u.wantPath && !this.pathClear(u)) this.requestPath(u);
    }
  }

  /** Volk, nach dessen Bauart es aussieht */
  private bauart(e: Ent): FactionId { return e.tracht ?? (e.look !== null ? this.state.factions[e.look] : e.volk ?? this.state.factions[e.side]); }

  /** Mission: Einheit oder Gebäude läuft zur anderen Seite über */
  ueberlaufen(e: Ent, side: Side): void {
    if (e.dead || e.side === side) return;
    if (e.isBuilding) { this.handOver(e); return; }
    e.side = side; e.script = null; e.scriptTo = null; e.hold = false; e.seized = 0; e.jobs = [];
    this.finish(e);
    for (const u of this.units) if (u.targetId === e.id) { if (u.order === Order.Attack || u.order === Order.Repair || u.order === Order.Enter || u.order === Order.Capture) this.finish(u); else u.targetId = null; }
    for (const o of this.buildings) if (o.targetId === e.id) o.targetId = null;
    this.refit(e);
    this.recount();
  }

  /** Mission: Superwaffe schlägt ein, ohne dass ihr Bauwerk auf der Karte steht */
  schlag(side: Side, power: SuperId, von: Vec2, at: Vec2): void { this.powers.schlag(side, power, von, at); }

  private pathClear(u: Ent): boolean {
    let x = u.x, z = u.z;
    for (let i = u.pi; i < u.path.length; i += 2) {
      if (!this.nav.clear(x, z, u.path[i]!, u.path[i + 1]!, 0)) return false;
      x = u.path[i]!; z = u.path[i + 1]!;
    }
    return true;
  }

  kill(e: Ent, by: Side | null): void {
    if (e.dead) return;
    e.dead = true;
    e.hp = 0;
    // Aus einem abgeschossenen Hubschrauber steigt niemand mehr aus
    if (e.air) { if (by !== null) this.state.players[e.side].stats.lost += e.riders.length; e.riders = []; }
    if (e.riders.length && e.kind === 'stollen') {
      const o = this.buildings.find((b) => b !== e && b.kind === 'stollen' && b.side === e.side && !b.dead && b.progress >= 1);
      if (o) { for (const u of e.riders) u.host = o; o.riders.push(...e.riders); e.riders = []; }
    }
    if (e.riders.length) this.disembark(e, by);
    if (e.kind === 'haus') { this.haeuser.ruinieren(e); return; }
    if (by !== null) {
      if (by !== e.side) this.state.players[by].stats.killed++;
      this.ruhm(by, e);
      this.state.players[e.side].stats.lost++;
      this.emit({ type: 'death', id: e.id, kind: e.kind, side: e.side, x: e.x, z: e.z });
      if (!e.isBuilding && !e.trupp && e.kind !== 'sprenger' && e.kind !== 'drohne' && !(e.air && this.nav.isSolid(e.x, e.z))) {
        const kind = e.kind as UnitKind, id = this.nextId++, salt = Math.round(costOf(this.state.factions[e.side], kind) * WRECK_SHARE);
        this.state.wrecks.set(id, { id, kind, side: e.side, volk: this.bauart(e), x: e.x, z: e.z, heading: e.heading, salt, until: this.state.time + WRECK_SECONDS });
        this.retten(e);
      }
    }
  }

  /** Im Gefecht rettet sich die Besatzung eines Fahrzeugs mit Dienstgrad. Die Missionen sind ohne sie ausgewogen. */
  private retten(e: Ent): void {
    if (this.mission || e.rank < 1 || this.nav.isSolid(e.x, e.z)) return;
    const u = this.addUnit('besatzung', e.side, e.x, e.z);
    u.heading = u.pheading = u.aim = e.heading;
    u.rank = e.rank; u.xp = RANK_AT[e.rank]! * UNITS.besatzung.cost;
    this.refit(u);
    u.hp = u.maxHp * 0.6; u.lastHit = this.state.time;
  }
  /** Kann diese Besatzung das Fahrzeug übernehmen und besser machen? */
  private umsteigen(u: Ent, t: Ent): boolean {
    return u.kind === 'besatzung' && !t.isBuilding && !t.trupp && !!t.weapon && t.kind !== 'sprenger' && t.rank < u.rank && !this.closed(t);
  }
  /** Ohne Auftrag steigt sie ins nächste eigene Kampffahrzeug, das weniger erfahren ist */
  private suchtFahrzeug(u: Ent): void {
    if ((this.state.tick + u.id) % 20) return;
    let best: Ent | undefined, bd = UMSTIEG;
    for (const t of this.units) {
      if (t.side !== u.side || t.dead || t.script || !this.umsteigen(u, t)) continue;
      const d = this.edgeDist(u, t);
      if (d < bd && !this.units.some((o) => o !== u && o.kind === 'besatzung' && o.order === Order.Enter && o.targetId === t.id)) { bd = d; best = t; }
    }
    if (!best) return;
    this.halt(u);
    u.order = Order.Enter; u.state = 'enter'; u.targetId = best.id; u.goal = null; u.firing = u.chasing = false; u.repath = 0;
  }

  /** Sprengkarren: geht am Ziel mit voller Wirkung hoch, abgeschossen nur mit halber, dann aber für beide Seiten */
  private zuenden(u: Ent, am: boolean): void {
    const w = u.weapon!;
    if (am) {
      this.kill(u, u.side);
      this.emit({ type: 'hit', x: u.x, z: u.z, splash: w.splash! });
      this.spread({ t: 0, x: u.x, z: u.z, target: null, dmg: w.damage, vsB: w.vsBuilding, vsT: w.vsTruppe ?? 1, splash: w.splash!, air: 0, side: u.side, by: u, live: false }, 1, null);
    } else this.blast(u.side, u.x, u.z, { damage: w.damage * 0.5, splash: w.splash! * 0.8, vsBuilding: 1, vsTruppe: w.vsTruppe ?? 1 });
    this.ignite(u.x, u.z, 2.6, u.side);
  }

  // ------------------------------------------------------------------ Feuer

  /** Brennt es dort schon, lodert das Feuer nur wieder auf */
  private ignite(x: number, z: number, r: number, side: Side): void {
    const { burn, fire: k } = this.boosts[side].spezial, fs = this.state.fires, now = this.state.time, near = fs.find((f) => hypot(f.x - x, f.z - z) < 1.8);
    if (near) { near.until = Math.max(near.until, now + FIRE_SECONDS * burn); near.k = Math.max(near.k, k); near.r = Math.min(Math.max(near.r, r) + 0.02, 3); return; }
    if (fs.length >= 60) fs.shift();
    fs.push({ id: this.nextId++, x, z, r, k, from: now, until: now + FIRE_SECONDS * burn });
  }
  /** Alle halbe Sekunde verbrennt sich, wer im Feuer steht, egal auf welcher Seite; Brandtrupps tragen Schutzanzüge */
  private stepFires(): void {
    const fs = this.state.fires;
    if (!fs.length || this.state.tick % 10) return;
    const now = this.state.time;
    for (let i = fs.length - 1; i >= 0; i--) if (fs[i]!.until <= now) fs.splice(i, 1);
    for (const list of [this.units, this.buildings]) for (let i = 0; i < list.length; i++) {
      const e = list[i]!;
      if (e.dead || e.flying || e.kind === 'brand' || e.kind === 'schlacke' || e.kind === 'minen') continue;
      let k = 0;
      for (const f of fs) if (f.k > k && hypot(e.x - f.x, e.z - f.z) - e.radius * 0.8 < f.r) k = f.k;
      if (!k) continue;
      e.hp -= (e.isBuilding ? FIRE_GEBAEUDE : e.trupp ? FIRE_TRUPP : FIRE_FAHRZEUG) * 0.5 * k;
      e.lastHit = now;
      if (e.hp <= 0) { this.kill(e, e.side === 0 ? 1 : 0); if (e.kind === 'sprenger') this.zuenden(e, false); }
    }
  }

  // ------------------------------------------------------------------ Helden und spätes Einkommen

  /** Fahrzeug steht ohne Fahrer oder mit toter Elektronik da */
  lege(t: Ent, dauer = LAHM): void {
    t.lahmBis = this.state.time + dauer; t.jammed = true;
    this.halt(t); t.vel = 0; t.firing = false; t.targetId = t.order === Order.Attack ? t.targetId : null;
    this.emit({ type: 'lahm', id: t.id, side: t.side, x: t.x, z: t.z, kurz: dauer < LAHM });
  }

  /** Sprengmeister: zum Gebäude laufen und die Ladung anbringen; false, solange er keine hat */
  private sprengen(u: Ent, t: Ent): boolean {
    if (u.kniff > this.state.time) return false;
    u.state = 'attack';
    if (this.edgeDist(u, t) > 2.6) {
      if (u.repath <= 0 && !u.walking) { u.repath = 0.5; this.walk(u, t.x, t.z); }
      if (u.walking) this.follow(u);
      return true;
    }
    const a = atan2(u.x - t.x, u.z - t.z), r = t.radius * 0.85;
    this.state.ladungen.push({ id: this.nextId++, x: t.x + sin(a) * r, z: t.z + cos(a) * r, side: u.side, until: this.state.time + LADUNG_ZEIT, ziel: t.id });
    this.gelegt.set(this.nextId - 1, u);
    u.kniff = this.state.time + LADUNG_PAUSE; u.shotAt = this.state.time;
    this.finish(u);
    return true;
  }
  private gelegt = new Map<number, Ent>();
  private stepLadungen(): void {
    const l = this.state.ladungen;
    for (let i = 0; i < l.length; i++) {
      const c = l[i]!, t = this.ent(c.ziel);
      if (c.until > this.state.time) continue;
      l.splice(i--, 1);
      const by = this.gelegt.get(c.id) ?? null; this.gelegt.delete(c.id);
      this.emit({ type: 'hit', x: c.x, z: c.z, splash: LADUNG.splash });
      const s: Shot = { t: 0, x: c.x, z: c.z, target: null, dmg: LADUNG.damage, vsB: LADUNG.vsBuilding, vsT: LADUNG.vsTruppe, splash: LADUNG.splash, air: 0, side: c.side, by, live: false };
      if (t && !t.dead && t.side !== c.side) this.damage(t, s.dmg, s);
      this.spread(s, 0.5, t ?? null);
    }
  }

  /** Agentin: aus der Ferne Gebäude übernehmen, Salz stehlen oder ein Fahrzeug lahmlegen */
  private zugreifen(u: Ent, t: Ent): void {
    const now = this.state.time;
    if (t.isBuilding ? t.riders.length > 0 : !this.visible(u.side, t) || t.lahmBis > now) { this.finish(u); return; }
    if (this.edgeDist(u, t) > FERNGRIFF * (u.walking ? 0.92 : 1)) {
      u.timer = 0;
      if (u.repath <= 0 && (!u.walking || (!t.isBuilding && hypot(u.dx - t.x, u.dz - t.z) > 2))) { u.repath = 0.5; this.walk(u, t.x, t.z); }
      if (u.walking) this.follow(u);
      return;
    }
    if (u.walking) this.halt(u);
    u.aim = u.heading = turnTo(u.heading, atan2(t.x - u.x, t.z - u.z), u.turn * TICK);
    if (this.lager(t) || !t.isBuilding) {
      if (u.kniff > now) return;
      u.timer += TICK;
      this.funkt(u, t);
      if (u.timer < (t.isBuilding ? RAUB_ZEIT : 1)) return;
      if (t.isBuilding) {
        const p = this.state.players[t.side], amount = Math.min(RAUB_SALZ, Math.floor(p.salt));
        p.salt -= amount; this.state.players[u.side].salt += amount;
        this.raise(t, u);
        this.emit({ type: 'raub', side: u.side, amount, x: t.x, z: t.z });
      } else this.lege(t);
      u.kniff = now + (t.isBuilding ? RAUB_PAUSE : LAHM_PAUSE.agentin!);
      this.finish(u);
      return;
    }
    this.funkt(u, t);
    t.raiders++;
  }
  /** Solange ihr Gerät sendet, fällt sie auf */
  private funkt(u: Ent, t: Ent): void {
    u.shotAt = this.state.time; u.hidden = false;
    if ((this.state.tick + u.id) % 10 === 0) this.emit({ type: 'repair', from: u.id, to: t.id, x: u.x, z: u.z, tx: t.x, tz: t.z });
  }
  /** Gebäude, aus denen sich Salz stehlen lässt */
  private lager(t: Ent): boolean { return t.kind === 'salzwerk' || t.kind === 'kommando' || isErtrag(t.kind); }

  private verdient(side: Side, amount: number): void { const p = this.state.players[side]; p.salt += amount; p.stats.mined += amount; }
  private updateMakler(u: Ent): void {
    u.aim = u.heading;
    if (this.state.time - u.movedAt > MAKLER_RUHE) this.verdient(u.side, MAKLER_SALZ * this.income[u.side] * TICK);
    if (u.order === Order.None) { u.state = 'idle'; if (u.walking) this.follow(u); else this.returnToPost(u); return; }
    u.state = 'move';
    if (this.follow(u)) this.finish(u);
  }

  /** Salz, das dieses Gebäude bei der nächsten Zahlung bringt */
  ertrag(b: Ent): number {
    if (!isErtrag(b.kind)) return 0;
    const d = ERTRAG[b.kind], n = d.je ? this.state.points.filter((p) => p.side === b.side).length : 0;
    return Math.min(d.salz + (d.je ?? 0) * n + (d.wuchs ?? 0) * Math.floor(b.alter / 60), d.max ?? Infinity);
  }
  private stepErtrag(b: Ent): void {
    if (b.jammed) return;
    b.alter += TICK;
    b.timer += TICK * (this.starved(b.side) ? 0.5 : 1);
    if (b.timer < ERTRAG_TAKT - 1e-9) return;
    b.timer = 0;
    const amount = Math.round(this.ertrag(b) * this.income[b.side]);
    this.verdient(b.side, amount);
    this.emit({ type: 'deposit', side: b.side, amount, x: b.x, z: b.z });
  }

  /** Minenfeld: eine Ladung je Auslösung, danach kurz Ruhe */
  private stepMinen(b: Ent): void {
    b.hidden = this.concealed(b);
    const { mine, refill } = this.boosts[b.side].spezial;
    if (refill && b.ammo < MINES) b.ammo = Math.min(MINES, b.ammo + refill * TICK);
    if (b.cool > 0) { b.cool -= TICK; return; }
    const { head, next, units } = this, cx = (b.x / CELL) | 0, cz = (b.z / CELL) | 0;
    for (let gz = Math.max(cz - 1, 0); gz <= Math.min(cz + 1, this.cells - 1); gz++) for (let gx = Math.max(cx - 1, 0); gx <= Math.min(cx + 1, this.cells - 1); gx++) for (let j = head[gz * this.cells + gx]!; j >= 0; j = next[j]!) {
      const u = units[j]!;
      if (u.side === b.side || u.dead || u.flying || hypot(u.x - b.x, u.z - b.z) > MINE_REACH) continue;
      b.cool = 0.8;
      this.emit({ type: 'hit', x: u.x, z: u.z, splash: MINE_SHELL.splash });
      this.spread({ t: 0, x: u.x, z: u.z, target: null, dmg: MINE_SHELL.damage * mine, vsB: 0, vsT: MINE_SHELL.vsTruppe, splash: MINE_SHELL.splash, air: 0, side: b.side, by: b, live: false }, 1, null);
      if (--b.ammo < 1) this.kill(b, null);
      return;
    }
  }

  /** Tote entfernen */
  private sweep(): void {
    let changed = false;
    for (const list of [this.units, this.buildings]) {
      let w = 0;
      for (let i = 0; i < list.length; i++) {
        const e = list[i]!;
        if (!e.dead) { list[w++] = e; continue; }
        changed = true;
        this.state.entities.delete(e.id);
        if (e.isBuilding && e.kind !== 'haus') this.occupy(e, 0);
      }
      list.length = w;
    }
    if (changed) this.recount();
  }

  recount(): void {
    for (const s of [0, 1] as const) {
      const p = this.state.players[s];
      p.powerUsed = p.unitCount = 0;
      p.powerMade = this.punkte.strom(s);
    }
    for (const b of this.buildings) if (b.progress >= 1) {
      // In Missionen lädt das Bauwerk einer Superwaffe beim Gegner nie, also braucht es auch keinen Strom
      if (this.mission && b.side === 1 && isSonderbau(b.kind)) continue;
      const pw = BUILDINGS[b.kind as BuildingKind].power + (b.ausbau === 1 ? AUSBAU[b.kind as BuildingKind]?.power ?? 0 : 0), p = this.state.players[b.side];
      if (pw > 0) p.powerMade += b.kind === 'kraftwerk' ? pw * this.boosts[b.side].versorgung.power : pw; else p.powerUsed -= pw;
    }
    for (const u of this.units) this.state.players[u.side].unitCount += 1 + u.riders.length;
    for (const b of this.buildings) this.state.players[b.side].unitCount += b.riders.length;
  }

  lowPower(side: Side): boolean {
    const p = this.state.players[side];
    return p.powerUsed > p.powerMade;
  }

  /** Strommangel, der wirklich bremst */
  private starved(side: Side): boolean { return this.lowPower(side) && !this.boosts[side].gebaeude.emergency; }

  private checkWin(): void {
    // Verloren hat, wer kein Gebäude und kein Baufahrzeug mehr hat; besetzte Häuser zählen nicht
    let a = 0, b = 0;
    for (const e of this.buildings) if (e.kind !== 'minen' && e.kind !== 'haus') { if (e.side === 0) a++; else b++; }
    for (const e of this.units) if (e.kind === 'bauwagen') { if (e.side === 0) a++; else b++; }
    if (a && b) return;
    this.end(a ? 0 : 1);
  }

  end(winner: Side): void {
    this.state.winner = winner;
    this.emit({ type: 'gameOver', winner });
  }

  /** ein fertiges Gebäude dieser Art, falls die Seite eines hat */
  owns(side: Side, kind: BuildingKind): Ent | undefined {
    for (const b of this.buildings) if (b.side === side && b.kind === kind && !b.dead && b.progress >= 1) return b;
    return undefined;
  }

  /** Einheiten samt Warteschlangen, wie sie gegen das Limit zählen */
  crew(side: Side): number {
    let n = this.state.players[side].unitCount;
    for (const b of this.buildings) if (b.side === side) n += b.queue.length;
    return n;
  }

  newId(): number { return this.nextId++; }

  // ------------------------------------------------------------------ Sicht

  refreshFog(side: Side): void { this.updateFog(side); }

  private updateFog(side: Side): void {
    const fog = this.fogs[side], licht = this.state.mission?.licht;
    // Nachts leuchten Bodenfahrzeuge weiter ins Gelände, solange ihre Scheinwerfer an sind
    const hell = this.state.umwelt.tageszeit === 'nacht' && !(side === 0 && licht && !licht.an);
    for (let i = 0; i < fog.length; i++) if (fog[i] === 2) fog[i] = 1;
    for (const list of [this.units, this.buildings]) for (let i = 0; i < list.length; i++) {
      const e = list[i]!;
      if (e.side !== side || e.dead) continue;
      this.reveal(fog, e.x, e.z, this.wetter.weite(e.progress < 1 ? 7 : hell && !e.isBuilding && !e.trupp && !e.air ? e.sight * SCHEINWERFER_SICHT : e.sight));
    }
    this.punkte.blick(side, (x, z, r) => this.reveal(fog, x, z, this.wetter.weite(r)));
    for (const z of this.state.zones) if (z.side === side && z.power === 'aufklaerung') this.reveal(fog, z.x, z.z, z.r);
    // Bauwerke der Superwaffen sind so groß und laut, dass der Gegner immer weiß, wo sie stehen
    for (const b of this.buildings) if (b.side !== side && !b.dead && b.progress >= 1 && isSonderbau(b.kind)) this.reveal(fog, b.x, b.z, 7);
    if (side === 0) for (const s of this.scouts) this.reveal(fog, s.x, s.z, s.r);
    const k = side === 0 ? this.state.mission?.szene : null;
    if (k) this.reveal(fog, k.x, k.z, 32);
  }

  private reveal(fog: Uint8Array, x: number, z: number, r: number): void {
    let sp = this.spans.get(r);
    if (!sp) {
      const rt = r / TILE, m = Math.floor(rt);
      sp = new Int32Array(m * 2 + 1);
      for (let d = -m; d <= m; d++) sp[d + m] = Math.floor(Math.sqrt(rt * rt - d * d));
      this.spans.set(r, sp);
    }
    const m = (sp.length - 1) / 2, ix = (x / TILE) | 0, iz = (z / TILE) | 0;
    for (let d = -m; d <= m; d++) {
      const zz = iz + d;
      if (zz < 0 || zz >= this.n) continue;
      const w = sp[d + m]!;
      // von Hand statt fill(): bei so kurzen Stücken deutlich schneller
      for (let i = zz * this.n + Math.max(ix - w, 0), end = zz * this.n + Math.min(ix + w, this.n - 1); i <= end; i++) fog[i] = 2;
    }
  }

  tileSeen(side: Side, x: number, z: number): number { return this.fogs[side][tileIndex(this.state.map, x, z)]!; }

  visible(side: Side, e: Ent): boolean {
    if (e.hidden && e.side !== side) return false;
    if (this.tileSeen(side, e.x, e.z) === 2) return true;
    if (!e.isBuilding) return false;
    const h = e.half - 0.5;
    return this.tileSeen(side, e.x - h, e.z) === 2 || this.tileSeen(side, e.x + h, e.z) === 2
      || this.tileSeen(side, e.x, e.z - h) === 2 || this.tileSeen(side, e.x, e.z + h) === 2;
  }

  /** Tarnung: gilt nur ungestört, ohne eigenen Schuss und außerhalb feindlicher Aufklärung */
  private concealed(u: Ent): boolean {
    const now = this.state.time + 1e-6;
    if (u.stealth === 'immer' ? u.parked || (isJet(u.kind) && u.alt < 0.9) : now - u.movedAt < STILL) return false;
    if (now - u.shotAt < FLASH || this.powers.covers(u.side === 0 ? 1 : 0, 'aufklaerung', u.x, u.z) || this.gemerkt(u) || this.gestoert(u)) return false;
    const { head, next, units } = this, r = STEALTH_SIGHT;
    const x0 = Math.max(((u.x - r) / CELL) | 0, 0), x1 = Math.min(((u.x + r) / CELL) | 0, this.cells - 1);
    const z0 = Math.max(((u.z - r) / CELL) | 0, 0), z1 = Math.min(((u.z + r) / CELL) | 0, this.cells - 1);
    for (let gz = z0; gz <= z1; gz++) for (let gx = x0; gx <= x1; gx++) for (let j = head[gz * this.cells + gx]!; j >= 0; j = next[j]!) {
      const o = units[j]!;
      if (o.side !== u.side && !o.dead && hypot(o.x - u.x, o.z - u.z) < r) return false;
    }
    for (const b of this.buildings) if (b.side !== u.side && !b.dead && b.progress >= 1 && this.edgeDist(u, b) < r) return false;
    return true;
  }

  /** eine gegnerische Drohne markiert dieses Ziel */
  private gemerkt(t: Ent): boolean {
    for (const d of this.drohnen) if (d.side !== t.side && !d.dead && hypot(d.x - t.x, d.z - t.z) - t.radius < d.mark!) return true;
    return false;
  }
  /** im Umkreis eines gegnerischen Störmasts */
  private gestoert(u: Ent): boolean {
    for (const m of this.masten) if (m.side !== u.side && !m.dead && hypot(m.x - u.x, m.z - u.z) < m.stoer!) return true;
    return false;
  }

  /** Störfunk: welche Gebäude gerade stillstehen */
  private updateJamming(): void {
    for (const b of this.buildings) b.jammed = this.powers.covers(b.side === 0 ? 1 : 0, 'funkstoerung', b.x, b.z, b.radius) || this.powers.kurz(b);
    this.drohnen.length = this.masten.length = this.schilde.length = this.ablenker.length = 0;
    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i]!;
      if (u.mark && !u.dead) this.drohnen.push(u);
      if (u.kind === 'schild' && !u.dead) this.schilde.push(u);
      if (u.kind === 'stoerer' && !u.dead && !this.mission) this.ablenker.push(u);
      if (u.kind in MASKE) u.maske = this.maskiert(u);
      if (!u.jam || u.dead) continue;
      for (const b of this.buildings) if (b.side !== u.side && this.edgeDist(u, b) <= u.jam) b.jammed = true;
    }
    for (const b of this.buildings) if (b.kind in MASKE) b.maske = this.maskiert(b);
    for (const b of this.buildings) if (b.stoer && !b.dead && b.progress >= 1 && !b.jammed && !this.starved(b.side)) this.masten.push(b);
  }

  // ------------------------------------------------------------------ Wege

  private requestPath(u: Ent): void {
    if (u.air) { u.path.length = 0; u.path.push(u.dx, u.dz); u.pi = 0; return; }
    if (u.wantPath) return;
    u.wantPath = true;
    this.pathQueue.push(u);
  }

  private runPaths(): void {
    const q = this.pathQueue;
    if (!q.length) return;
    this.nav.work = 0;
    let i = 0;
    while (i < q.length && this.nav.work < PATH_WORK) {
      const u = q[i++]!;
      u.wantPath = false;
      if (u.dead || !u.walking) continue;
      this.nav.findPath(u.x, u.z, u.dx, u.dz, u.path, u.hx, u.hz);
      u.pi = 0;
      if (!u.path.length) { u.walking = false; continue; }
      u.dx = u.path[u.path.length - 2]!; u.dz = u.path[u.path.length - 1]!;
    }
    q.splice(0, i);
  }

  private walk(u: Ent, x: number, z: number, hx = x, hz = z): void {
    u.dx = x; u.dz = z; u.hx = hx; u.hz = hz;
    u.walking = true;
    u.stuck = 0;
    u.cx = u.x; u.cz = u.z;
    this.requestPath(u);
  }

  private halt(u: Ent): void {
    u.walking = false;
    u.path.length = 0;
  }

  /** Einen Schritt auf dem Weg; true, sobald das Ziel erreicht oder aufgegeben ist */
  private follow(u: Ent): boolean {
    if (!u.walking) return true;
    if (u.heldUntil > this.state.time) { u.vel = 0; return false; }
    const p = u.path;
    if (!p.length) { u.vel *= 0.8; return false; }
    let wx = p[u.pi]!, wz = p[u.pi + 1]!, dx = wx - u.x, dz = wz - u.z, d = Math.sqrt(dx * dx + dz * dz);
    const last = u.pi + 2 >= p.length;
    if (last ? d < 0.35 : d < 1.1) {
      if (last) { this.halt(u); return true; }
      u.pi += 2;
      wx = p[u.pi]!; wz = p[u.pi + 1]!; dx = wx - u.x; dz = wz - u.z; d = Math.sqrt(dx * dx + dz * dz);
    }
    const tick = this.state.tick + u.id;
    if (tick % 10 === 0 && !u.air && !u.wantPath && !this.nav.clear(u.x, u.z, wx, wz, 0)) this.requestPath(u);
    if (tick % 20 === 0 && !u.air) {
      const moved = hypot(u.x - u.cx, u.z - u.cz), rest = hypot(u.dx - u.x, u.dz - u.z);
      u.cx = u.x; u.cz = u.z;
      if (moved < Math.min(u.speed, u.pace) * (u.zug ? u.takt : 1) * 0.22 && rest > 0.6) {
        u.stuck++;
        if (rest < 2 + u.stuck * 1.5 || u.stuck > 7) { this.halt(u); return true; }
        if (u.stuck > 1) this.requestPath(u);
      } else if (u.stuck) u.stuck--;
    }
    if (d < 1e-4) return false;
    const want = atan2(dx, dz), diff = Math.abs(wrap(want - u.heading));
    u.heading = turnTo(u.heading, want, u.turn * TICK);
    const max = (u.order === Order.AttackMove && !u.chasing ? Math.min(u.speed, u.pace) : u.speed) * (u.zug && !u.chasing ? u.takt : 1);
    let target = max * (diff < 0.5 ? 1 : diff > 2 ? 0.12 : 1 - ((diff - 0.5) / 1.5) * 0.88);
    if (last) target = Math.min(target, 1.2 + d * 3.5);
    u.vel += Math.min(Math.max(target - u.vel, -max * 5 * TICK), max * 3 * TICK);
    const s = Math.min(u.vel * TICK, d);
    u.mx = dx / d; u.mz = dz / d;
    this.shift(u, u.mx * s, u.mz * s);
    return false;
  }

  /** Verschieben ohne je eine blockierte Kachel zu betreten; gleitet an Kanten entlang */
  private shift(u: Ent, dx: number, dz: number): void {
    const x = this.clamp(u.x + dx), z = this.clamp(u.z + dz);
    if (u.air || !this.nav.isSolid(x, z)) { u.x = x; u.z = z; }
    else if (!this.nav.isSolid(x, u.z)) u.x = x;
    else if (!this.nav.isSolid(u.x, z)) u.z = z;
  }

  private buildHash(): void {
    const { head, units } = this;
    if (this.next.length < units.length) this.next = new Int32Array(units.length * 2);
    head.fill(-1);
    for (let i = 0; i < units.length; i++) {
      const u = units[i]!;
      u.px = u.x; u.pz = u.z; u.pheading = u.heading;
      const c = ((u.z / CELL) | 0) * this.cells + ((u.x / CELL) | 0);
      this.next[i] = head[c]!;
      head[c] = i;
    }
  }

  /** Marschgruppen zusammenhalten: verglichen wird, wie weit jeder noch zu seinem Platz hat */
  private zuege = 0;
  private marsch(): void {
    const rest = new Map<number, { n: number; sum: number }>();
    for (const u of this.units) {
      if (!u.zug) continue;
      if (u.dead || !u.walking || (u.order !== Order.Move && u.order !== Order.AttackMove)) { u.zug = 0; u.takt = 1; continue; }
      if (u.chasing) continue;
      let z = rest.get(u.zug); if (!z) rest.set(u.zug, z = { n: 0, sum: 0 });
      z.n++; z.sum += hypot(u.dx - u.x, u.dz - u.z);
    }
    for (const u of this.units) {
      const z = u.zug && !u.chasing ? rest.get(u.zug) : undefined;
      if (!z) continue;
      const vor = z.sum / z.n - hypot(u.dx - u.x, u.dz - u.z) - VORSPRUNG;
      u.takt = vor > 0 ? Math.max(1 - vor * 0.09, BREMSE) : 1;
    }
  }

  /** Steht jemand im Weg, schon vor der Berührung seitlich vorbeilenken */
  private vorbei(u: Ent, o: Ent, dx: number, dz: number, d: number): void {
    // Förderlaster drängen sich am Salz und am Tor, dort kostet Ausscheren nur Zeit
    if (!u.walking || u.air || u.kind === 'laster' || o.kind === 'laster' || (o.walking && u.mx * o.mx + u.mz * o.mz > 0.3)) return;
    const vorn = dx * u.mx + dz * u.mz, quer = dx * u.mz - dz * u.mx, breit = u.radius + o.radius + 0.25;
    if (vorn <= 0 || Math.abs(quer) >= breit) return;
    // kurz vor dem eigenen Platz nicht mehr ausscheren
    if (Math.abs(u.dx - u.x) + Math.abs(u.dz - u.z) < breit) return;
    const s = quer > 0 ? -1 : 1, k = 0.17 * Math.min(1.3 - (d - u.radius - o.radius) / AUSWEICHEN, 1);
    u.sx += u.mz * s * k; u.sz -= u.mx * s * k;
  }

  /** Überlappende Einheiten sanft auseinanderschieben */
  private separate(): void {
    const { head, next, units } = this;
    for (let i = 0; i < units.length; i++) {
      const a = units[i]!;
      const cx = (a.x / CELL) | 0, cz = (a.z / CELL) | 0;
      for (let gz = Math.max(cz - 1, 0); gz <= Math.min(cz + 1, this.cells - 1); gz++)
        for (let gx = Math.max(cx - 1, 0); gx <= Math.min(cx + 1, this.cells - 1); gx++)
          for (let j = head[gz * this.cells + gx]!; j >= 0; j = next[j]!) {
            if (j <= i || j >= units.length) continue;
            const b = units[j]!;
            if ((a.air || b.air) && !(this.rotor(a) && this.rotor(b))) continue;
            const r = a.radius + b.radius;
            let dx = b.x - a.x, dz = b.z - a.z;
            const d2 = dx * dx + dz * dz;
            if (a.side !== b.side && a.trupp !== b.trupp && (a.trupp ? this.crush(b, a) : this.crush(a, b))) continue;
            if (a.eject || b.eject) continue;
            if (d2 >= r * r) {
              if (a.side === b.side && d2 < (r + AUSWEICHEN) * (r + AUSWEICHEN)) { const d = Math.sqrt(d2); this.vorbei(a, b, dx, dz, d); this.vorbei(b, a, -dx, -dz, d); }
              continue;
            }
            let d = Math.sqrt(d2);
            if (d < 0.01) { const w = (a.id * 2.4) % PI2; dx = sin(w) * 0.01; dz = cos(w) * 0.01; d = 0.01; }
            const over = r - d;
            if (over < 0.06) continue;
            const ma = this.mobility(a), mb = this.mobility(b), sum = ma + mb;
            if (sum <= 0) continue;
            const both = a.kind === 'laster' && b.kind === 'laster';
            const f = (over * (both ? 0.18 : 0.4)) / sum / d;
            a.sx -= dx * f * ma; a.sz -= dz * f * ma;
            b.sx += dx * f * mb; b.sz += dz * f * mb;
            if (a.walking && b.walking && a.mx * b.mx + a.mz * b.mz < -0.3) {
              // Gegenverkehr: beide weichen nach rechts aus
              const k = 0.05;
              a.sx -= a.mz * k; a.sz += a.mx * k;
              b.sx -= b.mz * k; b.sz += b.mx * k;
            }
          }
    }
    for (let i = 0; i < units.length; i++) {
      const u = units[i]!;
      if (u.sx === 0 && u.sz === 0) continue;
      const l = Math.sqrt(u.sx * u.sx + u.sz * u.sz), k = l > 0.18 ? 0.18 / l : 1;
      this.shift(u, u.sx * k, u.sz * k);
      u.sx = u.sz = 0;
    }
  }

  /** Fährt das schwere Fahrzeug v auf den Trupp t zu? Dann weicht der seitlich aus und nimmt Schaden, solange er unter den Ketten ist. */
  private crush(v: Ent, t: Ent): boolean {
    if (!HEAVY.has(v.kind) || !v.walking || v.vel < CRUSH_SPEED || t.dead || v.dead) return false;
    const dx = t.x - v.x, dz = t.z - v.z, ahead = dx * v.mx + dz * v.mz, side = dx * v.mz - dz * v.mx, wide = v.radius + t.radius * 0.5;
    if (Math.abs(side) > wide || ahead < -v.radius || ahead > v.radius + 4) return false;
    const s = side < 0 ? -1 : 1;
    t.sx += v.mz * s * DODGE; t.sz -= v.mx * s * DODGE;
    if (ahead < v.radius + 0.3) this.damage(t, t.maxHp * CRUSH * TICK, { t: 0, x: t.x, z: t.z, target: t, dmg: 0, vsB: 0, vsT: 1, splash: 0, air: 0, side: v.side, by: v, live: false });
    return true;
  }
  private mobility(u: Ent): number {
    if (u.kind === 'laster') return u.haul === Haul.Gather && u.order === Order.Harvest ? 0.15 : 0.8;
    if (u.working) return 0.15;
    // Die Bastion schiebt andere beiseite, nicht umgekehrt
    return (u.walking ? 1 : u.firing ? 0.3 : 0.7) * (u.kind === 'bastion' ? 0.3 : 1);
  }

  // ------------------------------------------------------------------ Einheiten

  private updateUnit(u: Ent): void {
    if (u.dead) return;
    if (u.cool > 0) u.cool -= TICK * u.eifer;
    if (u.repath > 0) u.repath -= TICK;
    if (u.walking || u.eject) u.movedAt = this.state.time;
    this.recover(u);
    if (u.stealth) u.hidden = this.concealed(u);
    if (u.eject) { this.pushOut(u); return; }
    if (u.seized || u.raiders) { this.stepKapern(u); if (u.dead) return; }
    if (u.lahmBis > this.state.time) { u.jammed = true; u.vel = 0; return; }
    if (u.jammed) { u.jammed = false; if (u.order === Order.Move || u.order === Order.AttackMove) this.walk(u, u.ox, u.oz); }
    if (u.kind === 'besatzung' && u.order === Order.None && u.targetId === null) this.suchtFahrzeug(u);
    if (u.order === Order.Enter) { this.board(u); if (!u.walking) u.vel = 0; return; }
    if (u.order === Order.Capture) { this.capture(u); if (!u.walking) u.vel = 0; return; }
    if (u.kind === 'lkw' || u.kind === 'maulwurf') { this.updateLkw(u); if (!u.walking) u.vel = 0; return; }
    if (isJet(u.kind)) { this.updateJet(u); return; }
    if (u.air) this.hover(u);
    if (u.aufsatz) this.stepAufsatz(u);
    if ((SCHARTEN.has(u.kind) || u.aufsatz === 'scharten') && u.riders.length) this.fireAboard(u, u.order === Order.Attack ? this.ent(u.targetId) : undefined);
    if (u.kind === 'laster') this.updateHauler(u);
    else if (u.kind === 'bauwagen') this.updateBuilder(u);
    else if (u.kind === 'makler') this.updateMakler(u);
    else if (u.weapon) this.updateFighter(u, u.weapon);
    else if (u.repair) this.updateMender(u, u.repair);
    else if (u.mark) this.updateDrohne(u, u.mark);
    else this.updateJammer(u, u.jam ?? 0);
    if (!u.walking) u.vel = 0;
  }

  /** Einheit steht unter einem neuen Gebäude: zügig, aber sichtbar hinausschieben */
  private pushOut(u: Ent): void {
    if (!this.nav.isSolid(u.x, u.z)) {
      u.eject = false;
      if (u.order === Order.None) { u.ox = u.x; u.oz = u.z; }
      if (u.walking) this.requestPath(u);
      return;
    }
    const t = this.nav.nearestFree(u.x, u.z);
    const dx = this.nav.centerX(t) - u.x, dz = this.nav.centerZ(t) - u.z, d = hypot(dx, dz) || 1;
    const s = Math.min(14 * TICK, d);
    u.x += (dx / d) * s; u.z += (dz / d) * s;
    u.heading = turnTo(u.heading, atan2(dx, dz), u.turn * TICK);
  }

  private edgeDist(u: Ent, t: Ent): number {
    return hypot(t.x - u.x, t.z - u.z) - t.radius;
  }

  private updateFighter(u: Ent, wpn: WeaponDef): void {
    let t = this.ent(u.targetId);
    // Wer sich tarnt, ist kein Ziel mehr
    if (t && (t.dead || t.hidden || (t.flying && !wpn.air))) t = undefined;
    const look = (this.state.tick + u.id) % 8 === 0;

    if (u.order === Order.Attack) {
      if (!t) { this.finish(u); return; }
      if (u.kind === 'sprengmeister' && t.isBuilding && this.sprengen(u, t)) return;
      if (!this.engage(u, t, wpn)) this.finish(u);
      return;
    }

    if (u.order === Order.Move) {
      // im Vorbeifahren feuern, ohne anzuhalten (Haubitzen müssen stehen)
      if (wpn.minRange) t = undefined;
      else {
        if (t && (this.edgeDist(u, t) > wpn.range || !this.visible(u.side, t))) t = undefined;
        if (look && !t) t = this.acquire(u, wpn.range, wpn);
      }
      u.targetId = t ? t.id : null;
      u.state = 'move';
      this.aimAndFire(u, t, wpn);
      if (this.follow(u)) this.finish(u);
      return;
    }

    // None und AttackMove suchen selbst Ziele
    const armed = t !== undefined && (t.weapon !== undefined);
    if (look && (!t || !armed || (wpn.minRange !== undefined && this.edgeDist(u, t) < wpn.minRange))) {
      const sight = this.wetter.weite(u.sight), r = u.order === Order.AttackMove ? Math.max(wpn.range, sight) : Math.max(wpn.range, Math.min(sight, wpn.range + 5));
      const n = this.acquire(u, r, wpn);
      if (n && n !== t && (!t || n.weapon || (wpn.minRange && this.edgeDist(u, t) < wpn.minRange))) { t = n; u.targetId = n.id; u.firing = false; }
    }
    if (t && u.order === Order.None && hypot(u.x - u.ox, u.z - u.oz) > (u.script === 'posten' ? POST_LEASH : LEASH)) t = undefined;
    if (t) {
      u.chasing = true;
      if (this.engage(u, t, wpn)) return;
    }
    u.targetId = null;
    u.firing = false;
    if (u.chasing) {
      // nach dem Gefecht: weiter zum Ziel oder zurück auf den Posten
      u.chasing = false;
      this.halt(u);
      if (u.order === Order.AttackMove || hypot(u.x - u.ox, u.z - u.oz) > 4) this.walk(u, u.ox, u.oz);
    }
    this.aimAndFire(u, undefined, wpn);
    if (u.walking) {
      u.state = 'move';
      if (this.follow(u)) this.finish(u);
    } else if (u.order === Order.AttackMove) this.finish(u);
    else { u.state = 'idle'; this.returnToPost(u); }
  }

  /** Wer im Stehen von Vorbeifahrenden abgedrängt wurde, rückt wieder an seinen Platz */
  private returnToPost(u: Ent): void {
    if ((this.state.tick + u.id) % 40 === 0 && hypot(u.x - u.ox, u.z - u.oz) > 4) this.walk(u, u.ox, u.oz);
  }

  finish(u: Ent): void {
    this.halt(u);
    u.order = Order.None;
    u.state = 'idle';
    u.goal = null;
    u.targetId = null;
    u.firing = u.chasing = false;
    if (u.script !== 'posten') { u.ox = u.x; u.oz = u.z; }
    u.idle = 0;
  }

  // ------------------------------------------------------------------ Luftwaffe

  /** Hubschrauber halten Abstand voneinander, Flugzeuge und Drohnen fliegen aneinander vorbei */
  private rotor(u: Ent): boolean { return u.air && !isJet(u.kind) && u.kind !== 'drohne'; }

  /** Hubschrauber: auf Höhe steigen, über dem eigenen Flugplatz, Hubschrauberplatz oder seinem Werk wird er im Stand repariert */
  private hover(u: Ent): void {
    u.alt = Math.min(1, u.alt + TICK / 1.6);
    if (u.order !== Order.None || u.hp >= u.maxHp || this.state.time - u.lastHit < 5) return;
    if (this.buildings.some((b) => (b.kind === 'flugplatz' || b.kind === 'hubplatz' || madeAt(u.kind as UnitKind, b.kind)) && b.side === u.side && b.progress >= 1 && !b.jammed && this.boxDist(b, u.x, u.z) < 9)) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * AIR_REPAIR * TICK);
  }

  /** Spähdrohne: kreist im Angriffsmarsch über den eigenen Kämpfern statt vorauszufliegen, sonst fliegt sie und bleibt */
  private updateDrohne(u: Ent, mark: number): void {
    u.state = u.walking ? 'move' : 'idle';
    if (u.order === Order.AttackMove && this.tooFarAhead(u, -mark * 0.5)) { u.vel = 0; return; }
    if (u.order === Order.None) { if (u.walking) this.follow(u); else this.returnToPost(u); return; }
    if (this.follow(u)) this.finish(u);
  }

  /** belegte Stellplätze eines Flugplatzes */
  private pads(b: Ent): number[] { return this.units.filter((u) => isJet(u.kind) && u.depotId === b.id && !u.dead).map((u) => u.slot); }

  /** Jagdbomber einem Flugplatz zuteilen, bevorzugt dem angegebenen, sonst dem nächsten mit freiem Platz */
  private base(u: Ent, want?: Ent): Ent | undefined {
    const old = this.ent(u.depotId);
    if (old && !old.dead && old.side === u.side && (!want || want === old)) return old;
    const free = (b: Ent): boolean => b.kind === 'flugplatz' && b.side === u.side && !b.dead && b.progress >= 1 && this.pads(b).length < PADS.length;
    if (want && !free(want)) return old;
    let best = want, bd = Infinity;
    if (!best) for (const b of this.buildings) { const d = hypot(b.x - u.x, b.z - u.z); if (d < bd && free(b)) { bd = d; best = b; } }
    u.depotId = -1;
    if (!best) return undefined;
    const used = this.pads(best);
    u.slot = PADS.findIndex((_, i) => !used.includes(i));
    u.depotId = best.id; u.parked = false;
    return best;
  }

  /** Stellplatz auf der Karte, dreht sich mit dem Flugplatz */
  private padAt(b: Ent, slot: number): Vec2 {
    const [px, pz] = PADS[slot]!, d = b.dir;
    return d === 0 ? { x: b.x + px, z: b.z + pz } : d === 1 ? { x: b.x + pz, z: b.z - px } : d === 2 ? { x: b.x - px, z: b.z - pz } : { x: b.x - pz, z: b.z + px };
  }

  /** Fertig vom Flugplatz: der Jagdbomber steht auf seinem Platz, der Hubschrauber hebt ab */
  private launch(b: Ent, kind: UnitKind): void {
    const u = this.addUnit(kind, b.side, b.x, b.z);
    u.alt = 0;
    u.heading = u.pheading = u.aim = dirAngle(b.dir);
    this.state.players[b.side].stats.built++;
    this.emit({ type: 'trained', id: u.id, kind, side: b.side });
    if (isJet(kind)) {
      if (this.base(u, b) === b) { const s = this.padAt(b, u.slot); u.x = u.px = s.x; u.z = u.pz = s.z; u.parked = true; }
      return;
    }
    const l = hypot(this.size / 2 - b.x, this.size / 2 - b.z) || 1, to = b.rally ?? { x: b.x + ((this.size / 2 - b.x) / l) * 10, z: b.z + ((this.size / 2 - b.z) / l) * 10 };
    this.moveGroup([u], to.x, to.z, false);
    if (!b.rally) u.goal = null;
  }

  /** Jagdbomber: laden, anfliegen, zwei Raketen, zurück. Ein Angriffsbefehl gilt, bis das Ziel zerstört ist. */
  private updateJet(u: Ent): void {
    const field = this.base(u), wpn = u.weapon, full = JETS[u.kind]!;
    if (!field) u.parked = false;
    if (u.parked && field) {
      u.vel = 0; u.alt = 0; u.walking = u.away = false; u.state = 'idle';
      const s = this.padAt(field, u.slot);
      u.x = s.x; u.z = s.z;
      u.heading = u.aim = turnTo(u.heading, dirAngle(field.dir), 2 * TICK);
      if (!field.jammed) {
        if (u.hp < u.maxHp) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * AIR_REPAIR * TICK);
        if (!wpn) u.timer += TICK;
        else if (u.ammo < full && (u.timer += TICK) >= RELOAD) { u.ammo = full; u.timer = 0; }
      }
      if (u.cargo > 0) { this.unload(u); return; }
      this.scramble(u);
      if (!wpn && u.order === Order.None) this.supply(u);
      if ((u.order === Order.None && !u.trip) || u.ammo < full) return;
      u.parked = false;
    }
    u.walking = true;
    u.movedAt = this.state.time;
    if (u.order !== Order.None) u.trip = null;
    this.scramble(u);
    if (wpn && u.order === Order.AttackMove && u.ammo && (this.state.tick + u.id) % 4 === 0) {
      const t = this.acquire(u, this.wetter.weite(u.sight), wpn);
      if (t) { u.order = Order.Attack; u.targetId = t.id; u.tx = t.x; u.tz = t.z; }
    }
    if (u.order === Order.Attack && wpn) {
      const t = this.ent(u.targetId), seen = !!t && !t.dead && this.visible(u.side, t);
      if (!t || t.dead || t.side === u.side || (t.flying && !wpn.air)) this.finish(u);
      else {
        if (seen) { u.tx = t.x; u.tz = t.z; }
        const d = hypot(u.tx - u.x, u.tz - u.z), want = atan2(u.tx - u.x, u.tz - u.z), off = Math.abs(wrap(want - u.heading));
        if (!seen && !t.isBuilding && d < 6) this.finish(u);
        else if (u.ammo) {
          u.state = 'attack';
          const nx = u.x + sin(u.heading), nz = u.z + cos(u.heading), rim = nx !== this.clamp(nx) || nz !== this.clamp(nz);
          u.away = !rim && (u.away ? d < 30 : d < 14 && off > 0.6);
          if (u.away) this.fly(u, u.x + sin(u.heading) * 20, u.z + cos(u.heading) * 20, false);
          else this.fly(u, u.tx, u.tz, false);
          if (seen && off < 0.2 && u.cool <= 0 && this.edgeDist(u, t) <= wpn.range) {
            u.aim = want;
            this.aimAndFire(u, t, wpn);
            if (u.cool > 0) u.ammo--;
          }
          return;
        }
      }
    } else if (u.order !== Order.None) {
      u.state = 'move';
      if (hypot(u.ox - u.x, u.oz - u.z) >= NAH) { this.fly(u, u.ox, u.oz, false); return; }
      if (u.riders.length) { // Fallschirme auf
        const ids = u.riders.map((r) => r.id);
        this.disembark(u, null);
        this.emit({ type: 'absprung', ids, x: u.x, z: u.z });
      }
      this.finish(u);
    } else if (u.trip) {
      u.state = 'harvest';
      if (hypot(u.trip.x - u.x, u.trip.z - u.z) >= NAH) { this.fly(u, u.trip.x, u.trip.z, false); return; }
      u.trip = null; u.cargo = FLUG_SALZ;
    }
    // heim zum Stellplatz; ohne Flugplatz kreist er über dem Startpunkt der Seite
    u.state = 'return';
    if (field) { const s = this.padAt(field, u.slot); this.fly(u, s.x, s.z, true); }
    else this.fly(u, this.starts[u.side].x, this.starts[u.side].z, false);
  }

  /** Abfangjäger steigen von selbst auf, wenn ein Flieger des Gegners der Basis zu nahe kommt, und nehmen sich in der Luft das nächste Ziel vor */
  private scramble(u: Ent): void {
    if (u.kind !== 'abfang' || u.order !== Order.None || u.ammo < (u.parked ? JETS.abfang! : 1) || u.hp < u.maxHp * 0.4 || (this.state.tick + u.id) % 10) return;
    const c = this.ent(u.depotId) ?? u;
    let best: Ent | undefined, bd = ABFANG;
    for (const t of this.units) {
      if (t.side === u.side || t.dead || !t.flying) continue;
      const d = Math.min(hypot(t.x - c.x, t.z - c.z), u.parked ? Infinity : hypot(t.x - u.x, t.z - u.z) * 1.5);
      if (d < bd && this.visible(u.side, t)) { bd = d; best = t; }
    }
    if (best) { u.order = Order.Attack; u.targetId = best.id; u.tx = best.x; u.tz = best.z; u.away = false; }
  }

  /** Frachtflugzeug: ohne Auftrag holt es Salz, abwechselnd von den beiden Kartenecken, die keiner Seite gehören. Wer einsteigen will, auf den wartet es. */
  private supply(u: Ent): void {
    if (u.timer < FLUG_PAUSE || u.riders.length || u.hp < u.maxHp * 0.6 || this.units.some((o) => o.order === Order.Enter && o.targetId === u.id)) return;
    const lo = this.clamp(0) + 2, hi = this.clamp(this.size) - 2;
    // Die Startpunkte liegen in gegenüberliegenden Ecken
    const quer = (this.starts[0].x < this.size / 2) === (this.starts[0].z < this.size / 2);
    u.trip = (u.id + u.trips++) % 2 ? { x: lo, z: quer ? hi : lo } : { x: hi, z: quer ? lo : hi };
  }

  private unload(u: Ent): void {
    const p = this.state.players[u.side], amount = Math.round(u.cargo * this.boosts[u.side].versorgung.haul * this.bonus[u.side]!);
    u.cargo = 0; u.timer = 0;
    p.salt += amount; p.stats.mined += amount;
    this.emit({ type: 'deposit', side: u.side, amount, x: u.x, z: u.z });
  }

  /** Vorwärtsflug mit begrenztem Wendekreis; land: zum Ziel hin sinken, bremsen und aufsetzen */
  private fly(u: Ent, x: number, z: number, land: boolean): void {
    const d = hypot(x - u.x, z - u.z), near = land && d < 24;
    const v = u.speed * (near ? 0.25 + (0.75 * d) / 24 : 1);
    u.vel += Math.min(Math.max(v - u.vel, -40 * TICK), 16 * TICK);
    u.heading = u.aim = turnTo(u.heading, atan2(x - u.x, z - u.z), (near ? 5 : 2) * TICK);
    u.mx = sin(u.heading); u.mz = cos(u.heading);
    const s = Math.min(u.vel * TICK, land ? d : Infinity);
    u.x = this.clamp(u.x + u.mx * s); u.z = this.clamp(u.z + u.mz * s);
    u.alt = near ? Math.min(u.alt, d / 20) : Math.min(1, u.alt + TICK / 1.3);
    if (land && d < 1.2) { u.parked = true; u.timer = 0; u.cool = 0; }
  }

  // ------------------------------------------------------------------ Baufahrzeuge

  /** offene Bauaufträge einer Seite, bei denen noch nichts steht */
  planned(side: Side): readonly Plan[] { return this.plans.filter((p) => p.side === side && !p.site); }

  private updateBuilder(u: Ent): void {
    u.aim = turnTo(u.aim, u.heading, 5 * TICK);
    u.working = false;
    if (u.order !== Order.Build) {
      u.state = u.walking ? 'move' : 'idle';
      if (u.order === Order.None) { if (u.walking) this.follow(u); else this.returnToPost(u); return; }
      if (this.follow(u)) this.finish(u);
      return;
    }
    const p = u.jobs[0];
    if (!p || (p.site && (p.site.dead || p.site.progress >= 1))) { this.nextJob(u); return; }
    u.state = 'build';
    u.targetId = p.site ? p.site.id : null;
    if (this.boxDist(p, u.x, u.z) > BUILD_REACH) {
      if (!u.walking) {
        // angekommen, aber nicht am Bau: andere Seite versuchen, irgendwann aufgeben
        if (++u.tries > 6) { this.nextJob(u); return; }
        this.approach(u, p);
      }
      this.follow(u);
      return;
    }
    if (!p.site) {
      // Inzwischen kann dort etwas anderes stehen: dann verfällt der Auftrag und das Salz kommt zurück
      if (!this.siteCheck(u.side, p.kind, p, true).ok) { u.tries = 99; this.nextJob(u); return; }
      p.site = this.addBuilding(p.kind, u.side, p, false, p.dir);
      u.targetId = p.site.id;
    }
    if (u.walking) this.halt(u);
    u.heading = turnTo(u.heading, atan2(p.x - u.x, p.z - u.z), u.turn * TICK);
    u.working = true;
    p.site.crew++;
  }

  /** Zur nächstgelegenen Seite des Bauplatzes fahren; jeder weitere Versuch nimmt die nächste Ecke im Kreis */
  private approach(u: Ent, p: Plan): void {
    const h = p.half + TILE * 0.7;
    let x = Math.min(Math.max(u.x, p.x - h), p.x + h), z = Math.min(Math.max(u.z, p.z - h), p.z + h);
    if (u.tries > 1) { const a = u.id + u.tries * 2.1; x = p.x + sin(a) * h; z = p.z + cos(a) * h; }
    else if (Math.abs(x - p.x) < h && Math.abs(z - p.z) < h) {
      // steht schon auf dem Platz: über die nächste Kante hinaus
      if (Math.abs(x - p.x) > Math.abs(z - p.z)) x = p.x + (x < p.x ? -h : h); else z = p.z + (z < p.z ? -h : h);
    }
    // mehrere verteilen sich entlang der Seite
    const mates = this.units.filter((o) => o.id < u.id && o.jobs[0] === p).length, off = (mates % 2 ? 1 : -1) * Math.ceil(mates / 2) * 3.2;
    if (Math.abs(x - p.x) >= Math.abs(z - p.z)) z = Math.min(Math.max(z + off, p.z - h), p.z + h); else x = Math.min(Math.max(x + off, p.x - h), p.x + h);
    this.walk(u, this.clamp(x), this.clamp(z));
  }

  /** Auftrag anhängen; wer frei ist, fährt gleich los */
  private assign(us: Ent[], p: Plan): void {
    for (const u of us) {
      if (u.jobs.includes(p)) continue;
      u.jobs.push(p);
      if (u.order !== Order.Build) { this.halt(u); this.startJob(u); }
    }
  }
  private startJob(u: Ent): void {
    const p = u.jobs[0]!;
    u.order = Order.Build; u.state = 'build'; u.hold = false; u.tries = 0;
    u.goal = { x: p.x, z: p.z }; u.targetId = p.site ? p.site.id : null;
    if (this.boxDist(p, u.x, u.z) > BUILD_REACH) this.approach(u, p);
  }

  /** Erledigte Aufträge abhaken und den nächsten beginnen; ohne weiteren den Bauplatz räumen */
  private nextJob(u: Ent): void {
    const last = u.jobs[0];
    if (last && (!last.site || last.site.dead || last.site.progress >= 1 || u.tries > 6)) u.jobs.shift();
    while (u.jobs.length && u.jobs[0]!.site && (u.jobs[0]!.site.dead || u.jobs[0]!.site.progress >= 1)) u.jobs.shift();
    if (u.jobs.length) { this.halt(u); this.startJob(u); return; }
    this.finish(u);
    if (!last?.site || this.boxDist(last, u.x, u.z) > BUILD_REACH + 1) return;
    const dx = u.x - last.x, dz = u.z - last.z, l = hypot(dx, dz) || 1, s = this.freeSpot(this.clamp(u.x + (dx / l) * 4.5), this.clamp(u.z + (dz / l) * 4.5), u, []);
    u.order = Order.Move; u.state = 'move'; u.ox = s.x; u.oz = s.z;
    this.walk(u, s.x, s.z);
  }

  /** Aufträge, um die sich niemand mehr kümmert, verfallen; solange nichts steht, kommt das Salz zurück */
  private releasePlans(): void {
    if (!this.plans.length) return;
    this.plans = this.plans.filter((p) => {
      if (this.units.some((u) => !u.dead && u.jobs.includes(p))) return true;
      if (!p.site) this.state.players[p.side].salt += p.cost;
      return false;
    });
  }

  // ------------------------------------------------------------------ Bergen

  private salvage(u: Ent): void {
    const k = u.wreckId === null ? undefined : this.state.wrecks.get(u.wreckId);
    if (!k) {
      let best: Wreck | undefined, bd = SALVAGE_NEXT;
      for (const o of this.state.wrecks.values()) { const d = hypot(o.x - u.x, o.z - u.z); if (d < bd && this.tileSeen(u.side, o.x, o.z) === 2) { bd = d; best = o; } }
      if (best) this.toWreck(u, best); else this.finish(u);
      return;
    }
    u.state = 'salvage';
    const d = hypot(k.x - u.x, k.z - u.z);
    if (d > SALVAGE_REACH) {
      if (!u.walking) { if (++u.tries > 3) { this.finish(u); return; } this.walk(u, k.x, k.z); }
      this.follow(u);
      return;
    }
    if (u.walking) this.halt(u);
    u.heading = turnTo(u.heading, atan2(k.x - u.x, k.z - u.z), u.turn * TICK);
    u.aim = u.heading;
    const left = (this.scrap.get(k.id) ?? 2 + k.salt / SALVAGE_RATE) - TICK;
    if (left > 0) this.scrap.set(k.id, left); else this.collect(u.side, k);
  }
  private toWreck(u: Ent, k: Wreck): void {
    this.halt(u);
    u.order = Order.Salvage; u.state = 'salvage'; u.wreckId = k.id; u.targetId = null; u.hold = false; u.tries = 0;
    u.goal = { x: k.x, z: k.z }; u.firing = u.chasing = false;
    this.walk(u, k.x, k.z);
  }

  // ------------------------------------------------------------------ Pioniere

  private updateMender(u: Ent, rep: NonNullable<UnitDef['repair']>): void {
    if (u.order === Order.Salvage) { this.salvage(u); return; }
    let t = this.ent(u.targetId);
    if (t && !this.hurt(u, t)) t = undefined;
    const look = (this.state.tick + u.id) % 8 === 0;

    if (u.order === Order.Repair) {
      if (t) this.mend(u, t, rep); else this.finish(u);
      return;
    }

    if (u.order === Order.Move) {
      // im Vorbeigehen reparieren, ohne anzuhalten
      if (t && this.edgeDist(u, t) > rep.range) t = undefined;
      if (look && !t) t = this.patient(u, u.x, u.z, rep.range);
      u.targetId = t ? t.id : null;
      u.state = 'move';
      if (t) this.weld(u, t, rep);
      else u.aim = turnTo(u.aim, u.heading, 5 * TICK);
      if (this.follow(u)) this.finish(u);
      return;
    }

    // None und AttackMove suchen selbst Beschädigte in der Nähe
    const march = u.order === Order.AttackMove;
    if (!march && !u.walking && this.mission?.amWerk(u)) {
      // am Arbeitsort nur versorgen, wer ohne einen Schritt zu erreichen ist
      if (t && this.edgeDist(u, t) > rep.range) t = undefined;
      if (look && !t) t = this.patient(u, u.x, u.z, rep.range);
      u.targetId = t ? t.id : null;
      u.firing = u.chasing = false;
      if (t) { u.state = 'repair'; this.weld(u, t, rep); } else u.state = 'idle';
      return;
    }
    if (t && !march && hypot(t.x - u.ox, t.z - u.oz) - t.radius > MEND_WALK + 5) t = undefined;
    if (look && !t) t = this.patient(u, march ? u.x : u.ox, march ? u.z : u.oz, MEND_WALK);
    u.targetId = t ? t.id : null;
    if (t) { u.chasing = true; this.mend(u, t, rep); return; }
    u.firing = false;
    u.aim = turnTo(u.aim, u.heading, 5 * TICK);
    if (u.chasing) {
      u.chasing = false;
      this.halt(u);
      if (march || hypot(u.x - u.ox, u.z - u.oz) > 4) this.walk(u, u.ox, u.oz);
    }
    if (u.walking) {
      u.state = 'move';
      if (march && this.tooFarAhead(u)) { u.vel = 0; return; }
      if (this.follow(u)) this.finish(u);
    } else if (march) this.finish(u);
    else { u.state = 'idle'; this.returnToPost(u); }
  }

  private hurt(u: Ent, t: Ent): boolean {
    if (u.repair?.nur && (u.repair.nur === 'trupp') !== t.trupp) return false;
    return t.kind !== 'minen' && t.kind !== 'haus' && t !== u && t.side === u.side && !t.dead && t.progress >= 1 && t.hp < t.maxHp;
  }

  /** Nächster Beschädigter im Umkreis r (ab Rand) um (x,z) */
  private patient(u: Ent, x: number, z: number, r: number): Ent | undefined {
    let best: Ent | undefined, bd = Infinity;
    for (const list of [this.units, this.buildings]) for (let i = 0; i < list.length; i++) {
      const t = list[i]!;
      if (!this.hurt(u, t) || hypot(t.x - x, t.z - z) - t.radius > r) continue;
      const d = this.edgeDist(u, t);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  // ------------------------------------------------------------------ Einsteigen und Besetzen

  /** Zum Fahrzeug oder Gebäude laufen; aufgenommen wird am Ende des Schritts, siehe embark */
  /** Flugzeuge nehmen nur auf ihrem Stellplatz jemanden auf */
  private closed(t: Ent): boolean { return isJet(t.kind) && !t.parked; }

  private board(u: Ent): void {
    const h = u.targetId === null ? undefined : this.state.houses.get(u.targetId);
    if (h) {
      const da = abstand(h, u.x, u.z) <= 2.6;
      // Ob ein Gegner darin steckt, merkt der Trupp erst an der Tür
      if (h.ruine || (da && this.haeuser.sperre(h, u.side)) || (!da && !u.walking && ++u.tries > 6)) { this.finish(u); return; }
      u.state = 'enter';
      if (da) { this.boarding.push([u, h.id]); return; }
      if (!u.walking) this.walk(u, h.x, h.z);
      this.follow(u);
      return;
    }
    const t = this.ent(u.targetId), um = !!t && this.umsteigen(u, t);
    if (!t || t.dead || t.side !== u.side || (!um && t.aboard >= t.seats) || this.closed(t) || this.qualmt(t.id)) { this.finish(u); return; }
    u.state = 'enter';
    if (this.edgeDist(u, t) <= (t.isBuilding ? 2.6 : isJet(t.kind) ? 5 : u.radius + 1)) { this.boarding.push([u, t.id]); return; }
    if (u.repath <= 0 && (!u.walking || hypot(u.dx - t.x, u.dz - t.z) > (t.isBuilding ? t.half + 5 : 3))) { u.repath = 0.5; this.walk(u, t.x, t.z); }
    if (u.walking) this.follow(u);
  }

  private embark(): void {
    if (!this.boarding.length) return;
    for (const [u, id] of this.boarding) {
      if (u.dead || this.qualmt(id)) continue;
      const t = this.ent(id) ?? this.haeuser.beziehen(id, u.side);
      if (t && !t.dead && t.side === u.side && this.umsteigen(u, t)) {
        t.rank = u.rank; t.xp = RANK_AT[u.rank]! * costOf(this.state.factions[t.side], t.kind as UnitKind); t.besatzung = u.id;
        this.refit(t);
        u.dead = true;
        this.emit({ type: 'promoted', id: t.id, side: t.side, rank: t.rank, x: t.x, z: t.z });
        continue;
      }
      if (!t || t.dead || t.side !== u.side || t.aboard >= t.seats) continue;
      this.finish(u);
      u.host = t; u.hidden = false; u.walking = false; u.vel = 0;
      t.riders.push(u);
      if (t.kind === 'stollen') this.stollenNetz(t.side);
      this.units.splice(this.units.indexOf(u), 1);
      this.state.entities.delete(u.id);
    }
    this.boarding.length = 0;
    this.recount();
  }

  private stollenNetz(side: Side): Ent[] {
    const l = this.buildings.filter((b) => b.kind === 'stollen' && b.side === side && !b.dead && b.progress >= 1), n = l.reduce((a, b) => a + b.riders.length, 0);
    for (const b of l) b.drueben = n - b.riders.length;
    return l;
  }

  /** Alle steigen rund um das Fahrzeug oder Gebäude aus; by: wer es gerade zerstört hat. Aus einem brennenden Lkw kommen nur die heraus, die noch gut bei Kräften waren. */
  private disembark(t: Ent, by: Side | null): void {
    const out = t.riders;
    t.riders = [];
    out.forEach((u, i) => {
      const a = t.heading + Math.PI + (i - (out.length - 1) / 2) * 0.9, d = t.radius + u.radius + 0.6;
      const x = this.clamp(t.x + sin(a) * d), z = this.clamp(t.z + cos(a) * d), k = this.nav.nearestFree(x, z, t.isBuilding || t.air ? this.nav.mainComp() : -1), free = !this.nav.isSolid(x, z);
      u.x = u.px = free ? x : this.nav.centerX(k); u.z = u.pz = free ? z : this.nav.centerZ(k);
      u.heading = u.pheading = u.aim = a;
      u.host = null;
      this.finish(u);
      this.refit(u);
      if (by !== null) { u.hp = t.kind === 'lkw' || t.kind === 'krad' ? u.hp - u.maxHp * 0.5 : u.hp * 0.5; u.lastHit = this.state.time; }
      this.units.push(u);
      this.state.entities.set(u.id, u);
      if (u.hp <= 0) this.kill(u, by);
    });
  }

  /** Trupps in Gebäuden schießen aus der Deckung, etwas weiter als am Boden, die auf dem Lkw über die Bordwand; ziel: darauf schießen alle, die es erreichen */
  private fireAboard(t: Ent, ziel?: Ent): void {
    t.riders.forEach((u, i) => this.schiesse(t, u, i, ziel));
  }
  private schiesse(t: Ent, u: Ent, i: number, ziel?: Ent): void {
      const a = i * 1.7 + 0.6, r = t.isBuilding ? t.half * 0.9 : 0.6;
      u.x = u.px = t.x + sin(a) * r; u.z = u.pz = t.z + cos(a) * r;
      if (u.cool > 0) u.cool -= TICK;
      const w = u.weapon;
      if (!w) return;
      const wpn = { ...w, range: w.range + (t.isBuilding ? 3 : 0) };
      let e = ziel && !(ziel.flying && !w.air) && this.edgeDist(u, ziel) <= wpn.range ? ziel : this.ent(u.targetId);
      if (e && (e.dead || e.side === u.side || this.edgeDist(u, e) > wpn.range || !this.visible(u.side, e))) e = undefined;
      if (!e && (this.state.tick + u.id) % 8 === 0) e = this.acquire(u, wpn.range, wpn);
      u.targetId = e ? e.id : null;
      this.aimAndFire(u, e, wpn);
  }

  /** Treffer auf ein besetztes Gebäude verletzen auch die Trupps darin, einen nach dem anderen */
  private hitGarrison(t: Ent, s: Shot): void {
    const u = t.riders[0]!;
    u.hp -= s.dmg * s.vsT * GARRISON_HIT * this.boosts[t.side].spezial.garrison;
    if (u.hp > 0) return;
    t.riders.shift();
    if (s.by) this.credit(s.by, u);
    this.kill(u, s.side);
    this.recount();
  }

  /** Brennt oder qualmt es dort noch, nachdem die Besatzung hinausgetrieben wurde? */
  qualmt(id: number): boolean { return (this.qualm.get(id) ?? 0) > this.state.time; }

  /** Flammen und Steilfeuer treiben die Trupps aus einem Gebäude, bevor es fällt */
  private raeuchern(t: Ent, s: Shot): void {
    const k = s.by && AUSTREIBEN[s.by.kind];
    if (!k) return;
    t.druck += k * this.boosts[t.side].spezial.garrison * (t.kind === 'bunker' ? BUNKER_DICHT : 1);
    if (t.druck < 1) return;
    t.druck = 0;
    const out = t.riders, dx = t.x - s.by!.x, dz = t.z - s.by!.z, l = hypot(dx, dz) || 1, weit = t.half + 9;
    this.disembark(t, null);
    this.qualm.set(t.id, this.state.time + AUSTREIBEN_SPERRE);
    this.moveGroup(out, this.clamp(t.x + (dx / l) * weit), this.clamp(t.z + (dz / l) * weit), false);
    this.recount();
    this.emit({ type: 'geraeumt', id: t.id, side: t.side, x: t.x, z: t.z });
  }

  // ------------------------------------------------------------------ Transport-Lkw

  /** Der Lkw selbst ist unbewaffnet: Er bringt die Trupps auf der Ladefläche in Reichweite und hält dort an */
  private updateLkw(u: Ent): void {
    u.aim = u.heading;
    let t = u.order === Order.Attack ? this.ent(u.targetId) : undefined;
    if (t && (t.dead || t.side === u.side || !u.armed)) t = undefined;
    // Im Maulwurf sitzt der Trupp unter der Erde und schießt nicht
    if (u.riders.length && u.kind === 'lkw') {
      this.fireAboard(u, t);
      // nur fürs Bild: dorthin richten sich die Leute auf der Ladefläche
      for (const r of u.riders) { const z = this.ent(r.targetId); if (z) { u.aim = atan2(z.x - u.x, z.z - u.z); break; } }
    }
    if (u.order === Order.Attack) {
      if (!t) { this.finish(u); return; }
      const seen = this.visible(u.side, t);
      if (seen) { u.tx = t.x; u.tz = t.z; }
      u.state = 'attack';
      let reach = Infinity;
      for (const r of u.riders) if (r.weapon && !(t.flying && !r.weapon.air)) reach = Math.min(reach, r.weapon.range);
      if (reach === Infinity || (!seen && hypot(u.tx - u.x, u.tz - u.z) < 5)) { this.finish(u); return; }
      if (seen && this.edgeDist(u, t) <= reach * (u.walking ? 0.85 : 1)) { this.halt(u); return; }
      if (u.repath <= 0 && (!u.walking || hypot(u.dx - u.tx, u.dz - u.tz) > (t.isBuilding ? t.half + 5 : 3))) { u.repath = 0.6; this.walk(u, u.tx, u.tz); }
      this.follow(u);
      return;
    }
    if (u.order === Order.None) { u.state = 'idle'; if (u.walking) this.follow(u); else this.returnToPost(u); return; }
    if (u.order === Order.AttackMove) {
      if (u.riders.some((r) => r.targetId !== null)) { u.chasing = true; if (u.walking) this.halt(u); u.state = 'attack'; return; }
      if (u.chasing) { u.chasing = false; this.walk(u, u.ox, u.oz); }
      if (!u.armed && this.tooFarAhead(u)) { u.state = 'move'; u.vel = 0; return; }
    }
    u.state = 'move';
    if (this.follow(u)) this.finish(u);
  }

  // ------------------------------------------------------------------ Erobern

  /** Warum dieses Fahrzeug gerade nicht übernommen werden kann, oder null */
  kaperSperre(t: Ent): Blocker {
    if (!kaperbar(t.kind)) return t.trupp ? 'Übernehmen lassen sich nur Fahrzeuge und Gebäude.' : 'Dieses Gerät lässt sich nicht übernehmen.';
    if (t.schutz) return 'Dieses Fahrzeug lässt sich nicht übernehmen.';
    if (t.riders.length) return 'An Bord sitzen noch Soldaten.';
    return !t.jammed && t.hp > t.maxHp * KAPER_HP ? `Das Fahrzeug ist noch zu stark. Schießt es erst auf ${Math.round(KAPER_HP * 100)} % herunter.` : null;
  }

  /** Fortschritt am Fahrzeug. Ist es geschafft, steigt der günstigste Trupp als Besatzung ein und bringt seine Erfahrung mit. */
  private stepKapern(t: Ent): void {
    const crew = t.kaper, tempo = t.raiders;
    t.raiders = 0; t.kaper = null;
    if (!tempo || !crew || crew.dead || crew.side === t.side || this.kaperSperre(t)) { t.seized = Math.max(0, t.seized - TICK / 3); return; }
    this.raise(t, crew);
    t.seized = Math.min(1, t.seized + Math.min(tempo, 1) * TICK);
    if (t.seized < 1 - 1e-9) return;
    t.rank = crew.rank; t.xp = RANK_AT[crew.rank]! * costOf(this.state.factions[crew.side], t.kind as UnitKind);
    t.besatzung = crew.id; t.volk = this.bauart(t); t.look = null; t.tracht = null; t.cargo = t.kind === 'laster' ? t.cargo : 0;
    crew.dead = true; t.lahmBis = -99; t.jammed = false;
    this.ueberlaufen(t, crew.side);
    this.emit({ type: 'gekapert', id: t.id, kind: t.kind as UnitKind, side: t.side, x: t.x, z: t.z });
  }

  /** Alarm für die Seite von t: für den Computer und als Meldung */
  private raise(t: Ent, by?: Ent | null): void {
    const now = this.state.time, al = this.alarm[t.side];
    // Einem Jagdbomber läuft der Computer nicht hinterher, sonst käme er vor lauter Alarm nie zum Angriff
    if (!(by && isJet(by.kind)) && (t.isBuilding || t.kind === 'laster' || now - al.t > 4)) { al.t = now; al.x = t.x; al.z = t.z; }
    if (now - this.lastWarn[t.side]! < 8) return;
    this.lastWarn[t.side] = now;
    this.emit({ type: 'underAttack', side: t.side, x: t.x, z: t.z });
  }

  private capture(u: Ent): void {
    const t = this.ent(u.targetId);
    if (u.kind === 'agentin' && t && !t.dead && t.side !== u.side) { u.state = 'capture'; this.zugreifen(u, t); return; }
    if (!t || t.dead || t.side === u.side || (!t.isBuilding && (this.kaperSperre(t) || !this.visible(u.side, t)))) { this.finish(u); return; }
    u.state = 'capture';
    if (this.edgeDist(u, t) <= (t.isBuilding ? 2.6 : u.radius + 1)) {
      if (u.walking) this.halt(u);
      u.aim = u.heading = turnTo(u.heading, atan2(t.x - u.x, t.z - u.z), u.turn * TICK);
      if (t.isBuilding) t.raiders++;
      else {
        t.raiders += 1 / KAPER_ZEIT[u.kind as UnitKind]!;
        const c = t.kaper, preis = (e: Ent): number => UNITS[e.kind as UnitKind].cost;
        if (!c || preis(u) < preis(c) || (u.kind === c.kind && u.id < c.id)) t.kaper = u;
      }
      if ((this.state.tick + u.id) % 10 === 0) this.emit({ type: 'repair', from: u.id, to: t.id, x: u.x, z: u.z, tx: t.x, tz: t.z });
      return;
    }
    if (u.repath <= 0 && (!u.walking || (!t.isBuilding && hypot(u.dx - t.x, u.dz - t.z) > 2))) { u.repath = 0.5; this.walk(u, t.x, t.z); }
    if (u.walking) this.follow(u);
  }

  /** Fortschritt der Übernahme; lässt niemand mehr daran arbeiten, fällt er wieder */
  private stepSeize(b: Ent): void {
    const n = b.riders.length ? 0 : Math.min(b.raiders, CAPTURE_CREW);
    b.raiders = 0;
    if (!n) { if (b.seized > 0) b.seized = Math.max(0, b.seized - TICK / 8); return; }
    this.raise(b);
    b.seized = Math.min(1, b.seized + (TICK / CAPTURE_TIME[b.kind as BuildingKind]) * (1 + 0.5 * (n - 1)));
    if (b.seized < 1 - 1e-9) return;
    b.drueben = 0;
    this.handOver(b);
  }

  /** Gebäude wechselt die Seite. Aufträge verfallen, wer es angriff oder reparierte, hört auf. */
  private handOver(b: Ent): void {
    const side: Side = b.side === 0 ? 1 : 0;
    b.side = side; b.seized = 0; b.queue = []; b.rally = null; b.targetId = null; b.jammed = false; b.rank = 0; b.state = 'idle';
    if (b.ausbau !== 1) b.ausbau = null;
    for (const u of this.units) {
      if (u.targetId === b.id) { if (u.order === Order.Attack || u.order === Order.Repair || u.order === Order.Capture || u.order === Order.Enter) this.finish(u); else u.targetId = null; }
      if (u.depotId === b.id && u.side !== side) { u.depotId = -1; if (u.haul === Haul.ToDepot || u.haul === Haul.Unload) this.headHome(u); }
    }
    for (const o of this.buildings) if (o.targetId === b.id) o.targetId = null;
    this.refit(b);
    this.recount();
    this.emit({ type: 'captured', id: b.id, kind: b.kind as BuildingKind, side, x: b.x, z: b.z });
  }

  /** Zum Ziel laufen, ihm folgen und es reparieren bzw. versorgen */
  private mend(u: Ent, t: Ent, rep: NonNullable<UnitDef['repair']>): void {
    const d = this.edgeDist(u, t);
    u.state = 'repair';
    if (d <= rep.range) this.weld(u, t, rep);
    if (d <= (u.firing ? rep.range : rep.range * 0.75)) {
      u.firing = true;
      if (u.walking) this.halt(u);
      return;
    }
    u.firing = false;
    if (u.repath <= 0 && (!u.walking || hypot(u.dx - t.x, u.dz - t.z) > (t.isBuilding ? t.half + 5 : 3))) {
      u.repath = 0.6;
      this.walk(u, t.x, t.z);
    }
    if (u.walking) this.follow(u);
  }

  private weld(u: Ent, t: Ent, rep: NonNullable<UnitDef['repair']>): void {
    u.aim = turnTo(u.aim, atan2(t.x - u.x, t.z - u.z), 7 * TICK);
    t.hp = Math.min(t.maxHp, t.hp + rep.rate * TICK);
    if ((this.state.tick + u.id) % 10 === 0) this.emit({ type: 'repair', from: u.id, to: t.id, x: u.x, z: u.z, tx: t.x, tz: t.z });
  }

  /** Auf dem Angriffsmarsch bleiben Pioniere hinter den Kämpfern, auch wenn sie anhalten und schießen */
  private tooFarAhead(u: Ent, lag = 4): boolean {
    let front = Infinity;
    for (let i = 0; i < this.units.length; i++) {
      const o = this.units[i]!;
      if (o.side !== u.side || !o.weapon || o.dead || o.order !== Order.AttackMove || Math.abs(o.x - u.x) > 30 || Math.abs(o.z - u.z) > 30) continue;
      front = Math.min(front, hypot(o.x - u.ox, o.z - u.oz));
    }
    return front < Infinity && hypot(u.x - u.ox, u.z - u.oz) < front + lag;
  }

  // ------------------------------------------------------------------ Störwagen

  private updateJammer(u: Ent, jam: number): void {
    u.aim = turnTo(u.aim, u.heading, 5 * TICK);
    if (u.order === Order.AttackMove) {
      if ((this.state.tick + u.id) % 8 === 0) u.targetId = this.jamTarget(u, jam);
      const t = this.ent(u.targetId);
      if (t && !t.dead) {
        const d = this.edgeDist(u, t);
        u.chasing = true;
        if (d <= jam * JAM_NEAR || this.unescorted(u, t, d)) { if (u.walking) this.halt(u); u.state = 'idle'; return; }
        u.state = 'move';
        if (u.repath <= 0 && (!u.walking || hypot(u.dx - t.x, u.dz - t.z) > t.half + 5)) { u.repath = 0.6; this.walk(u, t.x, t.z); }
        this.follow(u);
        return;
      }
      u.targetId = null;
      if (u.chasing) { u.chasing = false; this.halt(u); this.walk(u, u.ox, u.oz); }
      if (u.walking) {
        u.state = 'move';
        if (this.tooFarAhead(u)) { u.vel = 0; return; }
      }
    }
    if (u.order === Order.None) { u.state = 'idle'; if (u.walking) this.follow(u); else this.returnToPost(u); return; }
    u.state = 'move';
    if (this.follow(u)) this.finish(u);
  }

  /** Nächstes gesehenes Gebäude der Gegenseite, Geschütztürme zuerst; nur, solange Kämpfer dabei sind */
  private jamTarget(u: Ent, jam: number): number | null {
    let best: number | null = null, bs = Infinity;
    for (const b of this.buildings) {
      if (b.side === u.side || b.dead || b.progress < 1 || b.kind === 'haus') continue;
      const d = this.edgeDist(u, b), s = d - (b.weapon ? 15 : 0);
      if (d > jam + 12 || s >= bs || !this.visible(u.side, b)) continue;
      bs = s; best = b.id;
    }
    return best !== null && this.escort(u, this.ent(best)!) < Infinity ? best : null;
  }

  /** Abstand des vordersten Kämpfers in der Nähe zum Ziel */
  private escort(u: Ent, t: Ent): number {
    let front = Infinity;
    for (let i = 0; i < this.units.length; i++) {
      const o = this.units[i]!;
      if (o.side === u.side && o.weapon && !o.dead && (o.order === Order.AttackMove || o.order === Order.Attack) && Math.abs(o.x - u.x) < 30 && Math.abs(o.z - u.z) < 30) front = Math.min(front, this.edgeDist(o, t));
    }
    return front;
  }
  private unescorted(u: Ent, t: Ent, d: number): boolean { return d < this.escort(u, t) + 1; }

  // ------------------------------------------------------------------ Gefecht

  /** Ziel verfolgen und beschießen; false = Ziel verloren */
  private engage(u: Ent, t: Ent, wpn: WeaponDef): boolean {
    const seen = this.visible(u.side, t);
    if (seen) { u.tx = t.x; u.tz = t.z; }
    const d = seen ? this.edgeDist(u, t) : hypot(u.tx - u.x, u.tz - u.z);
    u.state = 'attack';
    if (!seen && d < 5) return false;

    if (wpn.minRange && seen && d < wpn.minRange) {
      // zu nah: Abstand gewinnen
      if (u.repath <= 0) {
        u.repath = 1.5;
        const l = hypot(t.x - u.x, t.z - u.z) || 1;
        this.walk(u, this.clamp(u.x - ((t.x - u.x) / l) * 9), this.clamp(u.z - ((t.z - u.z) / l) * 9));
      }
      u.firing = false;
      this.aimAndFire(u, undefined, wpn);
      this.follow(u);
      return true;
    }
    if (seen && d <= (u.firing ? wpn.range : wpn.range * 0.92)) {
      u.firing = true;
      if (u.walking) this.halt(u);
      if (u.trupp || u.air) u.heading = turnTo(u.heading, atan2(t.x - u.x, t.z - u.z), u.turn * TICK);
      else if (STARR.has(u.kind)) u.heading = turnTo(u.heading, atan2(t.x - u.x, t.z - u.z), u.turn * TICK * (u.kind === 'jaeger' ? 0.5 : 0.6));
      this.aimAndFire(u, t, wpn);
      return true;
    }
    u.firing = false;
    if (u.repath <= 0 && (!u.walking || hypot(u.dx - u.tx, u.dz - u.tz) > (t.isBuilding ? t.half + 5 : 3))) {
      u.repath = 0.6;
      this.walk(u, u.tx, u.tz);
    }
    this.aimAndFire(u, seen ? t : undefined, wpn);
    if (u.walking) {
      if (this.follow(u) && !seen) return false;
    }
    return true;
  }

  private aimAndFire(u: Ent, t: Ent | undefined, wpn: WeaponDef): void {
    const rate = (u.isBuilding ? 5 : u.kind === 'belagerer' ? 1.6 : u.kind === 'haubitze' || u.kind === 'bastion' || u.kind === 'werfer' ? 3 : 7) * TICK;
    if (!t || t.schutz || this.ruhe) { if (!u.isBuilding) u.aim = turnTo(u.aim, u.heading, rate * 0.6); return; }
    const want = atan2(t.x - u.x, t.z - u.z);
    u.aim = turnTo(u.aim, want, rate);
    if (u.kind === 'jaeger' || u.kind === 'bohrer') u.aim = u.heading + Math.max(-0.22, Math.min(0.22, wrap(u.aim - u.heading))); // ohne Turm: nur nach vorn
    if (u.cool > 0 || Math.abs(wrap(want - u.aim)) > 0.2) return;
    const d = this.edgeDist(u, t);
    if (d > wpn.range || (wpn.minRange && d < wpn.minRange)) return;
    if (u.kind === 'sprenger') { this.zuenden(u, true); return; }
    u.cool = wpn.cooldown;
    let streu = 0;
    if (u.kind === 'werfer') { // eine Salve im Stakkato, breit gestreut, dann lange nichts
      if (this.state.time - u.shotAt > WERFER_PAUSE) u.ammo = WERFER_SALVE;
      streu = u.ammo--;
      if (u.ammo <= 0) { u.ammo = WERFER_SALVE; u.cool = (WERFER_PAUSE * wpn.cooldown) / UNITS.werfer.weapon!.cooldown; }
    }
    u.shotAt = this.state.time;
    u.hidden = false;
    const flight = Math.max(d, 1) / (SHOT_SPEED[u.kind] ?? 60);
    let s: Shot | undefined;
    for (let i = 0; i < this.shots.length; i++) if (!this.shots[i]!.live) { s = this.shots[i]; break; }
    if (!s) { s = { t: 0, x: 0, z: 0, target: null, dmg: 0, vsB: 1, vsT: 1, splash: 0, air: 0, side: 0, by: u, live: false }; this.shots.push(s); }
    s.live = true; s.t = flight; s.dmg = wpn.damage; s.vsB = wpn.vsBuilding; s.vsT = wpn.vsTruppe ?? 1; s.splash = wpn.splash ?? 0; s.air = wpn.air ?? 0; s.side = u.side; s.by = u;
    const arc = ARC.has(u.kind);
    s.target = arc ? null : t;
    const lead = arc && t.walking ? t.vel * flight : 0;
    s.x = t.x + t.mx * lead; s.z = t.z + t.mz * lead;
    if (streu) { const a = streu * 2.4 + u.id, q = 0.6 + streu * 0.5; s.x += sin(a) * q; s.z += cos(a) * q; }
    this.emit({ type: 'shot', from: u.id, to: t.id, kind: u.kind, x: u.x, z: u.z, tx: s.x, tz: s.z });
  }

  /** Aufschlag in Metern für Ziele, gegen die die Waffe wenig taugt: Raketen gehen lieber auf Fahrzeuge, Gewehre auf Trupps */
  private mismatch(t: Ent, wpn: WeaponDef): number {
    const v = wpn.vsTruppe ?? 1, a = wpn.air ?? 0;
    return (1 - (t.flying ? a : t.trupp ? v : 1) / Math.max(v, a, 1)) * (a > 2 ? 24 : 8);
  }

  private acquire(u: Ent, range: number, wpn: WeaponDef): Ent | undefined {
    if (this.leise || this.ruhe) return undefined;
    let best: Ent | undefined, bs = Infinity;
    const { head, next, units } = this;
    const x0 = Math.max(((u.x - range) / CELL) | 0, 0), x1 = Math.min(((u.x + range) / CELL) | 0, this.cells - 1);
    const z0 = Math.max(((u.z - range) / CELL) | 0, 0), z1 = Math.min(((u.z + range) / CELL) | 0, this.cells - 1);
    for (let gz = z0; gz <= z1; gz++) for (let gx = x0; gx <= x1; gx++) {
      for (let j = head[gz * this.cells + gx]!; j >= 0; j = next[j]!) {
        const t = units[j]!;
        if (t.side === u.side || t.dead || t.schutz || (t.flying && !wpn.air) || t.maske) continue;
        const d = this.edgeDist(u, t);
        if (d > range || (wpn.minRange && d < wpn.minRange) || !this.visible(u.side, t)) continue;
        const s = d + (t.armed ? 0 : 8) + this.mismatch(t, wpn);
        if (s < bs) { bs = s; best = t; }
      }
    }
    const bp = wpn.vsBuilding > 1 ? 4 : wpn.vsBuilding < 1 ? 16 : 12;
    for (let i = 0; i < this.buildings.length; i++) {
      const t = this.buildings[i]!;
      if (t.side === u.side || t.dead || t.schutz || (t.kind === 'minen' && u.kind === 'sprenger')) continue;
      const d = this.edgeDist(u, t);
      if (d > range || (wpn.minRange && d < wpn.minRange) || !this.visible(u.side, t)) continue;
      const s = d + ((t.weapon && t.progress >= 1) || t.kind === 'haus' || t.maske ? (wpn.vsBuilding > 1 ? -6 : 1) : t.kind === 'kommando' ? bp + 6 : bp);
      if (s < bs) { bs = s; best = t; }
    }
    return best;
  }

  private updateShots(): void {
    for (let i = 0; i < this.shots.length; i++) {
      const s = this.shots[i]!;
      if (!s.live) continue;
      s.t -= TICK;
      if (s.t > 0) continue;
      s.live = false;
      const t = s.target;
      if (t && !t.dead) { s.x = t.x; s.z = t.z; }
      this.emit({ type: 'hit', x: s.x, z: s.z, splash: s.splash });
      if (s.by?.kind === 'brand' && !t?.flying) this.ignite(s.x, s.z, 1.7, s.side);
      if (s.by?.kind === 'schlacke') this.ignite(s.x, s.z, 2.8, s.side);
      if (t && !t.dead) this.damage(t, s.dmg, s);
      if (s.splash > 0) this.spread(s, t ? 0.5 : 1, t);
      s.target = null;
    }
  }

  /** Flächenschaden um den Einschlag, zum Rand hin halbiert; both trifft auch die eigene Seite */
  private spread(s: Shot, share: number, spare: Ent | null, both = false): void {
    // Wer durch diesen Einschlag erst ins Freie kommt, wird nicht gleich noch einmal getroffen
    for (const list of [this.units, this.buildings]) for (let k = 0, n = list.length; k < n; k++) {
      const e = list[k]!;
      if ((e.side === s.side && !both) || e.dead || e === spare || (e.flying ? !s.air : spare?.flying)) continue;
      const d = hypot(e.x - s.x, e.z - s.z) - e.radius;
      if (d < s.splash) this.damage(e, s.dmg * share * (1 - 0.5 * Math.max(d, 0) / s.splash), s);
    }
  }

  /** Einschlag ohne Schützen (Trommelfeuer, Drohnen); both trifft auch die eigene Seite */
  blast(side: Side, x: number, z: number, shell: { damage: number; splash: number; vsBuilding: number; vsTruppe: number }, both = true): void {
    this.emit({ type: 'hit', x, z, splash: shell.splash });
    this.spread({ t: 0, x, z, target: null, dmg: shell.damage, vsB: shell.vsBuilding, vsT: shell.vsTruppe, splash: shell.splash, air: 0, side, by: null, live: false }, 1, null, both);
  }

  /** Treffer einer Superwaffe auf genau ein Ziel, ohne weitere Faktoren */
  strike(side: Side, t: Ent, dmg: number): void {
    this.damage(t, dmg, { t: 0, x: t.x, z: t.z, target: t, dmg, vsB: 1, vsT: 1, splash: 0, air: 0, side, by: null, live: false });
  }

  /** Endphase im Gefecht: je länger es dauert, desto leichter fallen Gebäude, für beide Seiten gleich */
  siege(): number {
    const t = this.state.time - SIEGE_FROM;
    return this.state.mission || t <= 0 ? 1 : Math.min(SIEGE_MAX, 1.25 + t / SIEGE_STEP);
  }

  private damage(t: Ent, dmg: number, s: Shot): void {
    if (t.schutz || this.ruhe) return;
    const now = this.state.time;
    const dug = t.isBuilding || t.walking ? 1 : this.boosts[t.side][techOf(t.kind)].dug;
    const lage = (this.drohnen.length && t.side !== s.side && this.gemerkt(t) ? MARK_BONUS + this.boosts[s.side].spezial.sign : 1) * (this.masten.length && s.by && this.gestoert(s.by) ? STOER_DAMAGE : 1);
    t.hp -= dmg * dug * lage * (t.trupp && t.side !== s.side && this.beschirmt(t) ? SCHILD : 1) * (this.ablenker.length && s.by && RAKETE.has(s.by.kind) && t.side !== s.side && this.abgelenkt(t) ? ABLENK : 1) * (t.kind === 'jet' && t.flying && t.ammo > 0 && !this.mission ? ANFLUG : 1) * (t.isBuilding ? s.vsB * this.siege() : t.trupp ? s.vsT : t.flying ? s.air : 1);
    t.lastHit = now;
    if (t.hp <= 0 && t.kind === 'sprenger' && !t.dead) { if (s.by && t.side !== s.side) this.credit(s.by, t); this.kill(t, s.side); this.zuenden(t, false); return; }
    if (t.side === s.side) { if (t.hp <= 0) this.kill(t, s.side); return; }
    this.raise(t, s.by);
    if (t.isBuilding && t.riders.length && t.hp > 0 && t.kind !== 'stollen') { this.hitGarrison(t, s); if (t.riders.length) this.raeuchern(t, s); }
    if (t.hp <= 0) { if (!t.dead && s.by) this.credit(s.by, t); this.kill(t, s.side); return; }
    if (!s.by || s.by.dead) return;
    if (s.by.kind === 'schuetzin' && kaperbar(t.kind) && s.by.kniff <= now && t.lahmBis <= now && s.target === t) { s.by.kniff = now + LAHM_PAUSE.schuetzin!; this.lege(t); }
    // Der Funkstoß des Rauschwagens; ein Fahrzeug, das schon steht, trifft er nicht noch einmal
    if (s.by.kind === 'rausch' && kaperbar(t.kind) && t.lahmBis <= now && s.target === t) this.lege(t, RAUSCH);
    // Zurückschießen, Nachbarn helfen mit
    const by = s.by.host ?? s.by;
    if (!t.isBuilding) this.provoke(t, by);
    if ((this.state.tick + t.id) % 4 === 0) {
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i]!;
        if (u.side === t.side && u !== t && u.order === Order.None && !u.targetId && Math.abs(u.x - t.x) < 18 && Math.abs(u.z - t.z) < 18) this.provoke(u, by);
      }
    }
  }

  /** Lenkt ein Störwagen der eigenen Seite Raketen von hier ab? */
  private abgelenkt(t: Ent): boolean {
    return this.ablenker.some((w) => w.side === t.side && !w.dead && !w.jammed && hypot(w.x - t.x, w.z - t.z) < ABLENK_R);
  }

  /** Steht eine Schildwache der eigenen Seite in der Nähe? Sie selbst schützt nur eine andere. */
  private beschirmt(t: Ent): boolean {
    for (const w of this.schilde) if (w !== t && w.side === t.side && !w.dead && hypot(w.x - t.x, w.z - t.z) < SCHILD_R) return true;
    return false;
  }

  private provoke(u: Ent, by: Ent): void {
    if (!u.weapon || by.schutz || isJet(u.kind) || (by.flying && !u.weapon.air) || u.hold || (u.order !== Order.None && u.order !== Order.AttackMove)) return;
    const cur = this.ent(u.targetId);
    if (cur && !cur.dead && cur.weapon) return;
    u.targetId = by.id;
    u.firing = false;
    // Position des Schützen ist durch das Mündungsfeuer verraten
    u.tx = by.x; u.tz = by.z;
  }

  // ------------------------------------------------------------------ Förderlaster

  private updateHauler(u: Ent): void {
    if (u.order === Order.Move) {
      u.state = 'move';
      if (this.follow(u)) this.finish(u);
      return;
    }
    if (u.order !== Order.Harvest) {
      u.state = 'idle';
      u.idle += TICK;
      // ohne Abgabestelle (Missionen ohne Basis) bleibt er stehen
      if (!u.hold && !u.fuhre && u.idle > 8 && this.depotFor(u.side, u.x, u.z)) { u.order = Order.Harvest; u.haul = Haul.Seek; u.timer = 0; }
      return;
    }
    const cap = UNITS.laster.capacity!;
    const node = this.state.salts.get(u.saltId);
    switch (u.haul) {
      case Haul.Seek: {
        u.timer -= TICK;
        if (u.timer > 0) return;
        if (u.cargo >= cap) { this.headHome(u); return; }
        const n = this.pickNode(u);
        if (!n) {
          if (u.cargo > 0) { this.headHome(u); return; }
          u.state = 'idle'; u.timer = 2;
          return;
        }
        u.saltId = n.id;
        this.toNode(u, n);
        return;
      }
      case Haul.ToSalt: {
        u.state = 'harvest';
        if (!node || node.amount < 1) { u.haul = Haul.Seek; u.timer = 0; return; }
        if (!this.follow(u)) return;
        const d = hypot(node.x - u.x, node.z - u.z);
        if (d < 4.5) u.haul = Haul.Gather;
        else { u.haul = Haul.Seek; u.timer = 0.5; u.saltId = -1; }
        return;
      }
      case Haul.Gather: {
        u.state = 'harvest';
        if (!node || node.amount < 0.01) {
          node && (node.amount = 0);
          if (u.cargo >= cap * 0.6) this.headHome(u); else { u.haul = Haul.Seek; u.timer = 0; }
          return;
        }
        u.heading = turnTo(u.heading, atan2(node.x - u.x, node.z - u.z), u.turn * TICK);
        const take = Math.min(HARVEST_RATE * TICK, node.amount, cap - u.cargo);
        node.amount -= take; u.cargo += take;
        if (u.cargo >= cap - 1e-6) { u.cargo = cap; this.headHome(u); }
        return;
      }
      case Haul.ToDepot: {
        u.state = 'return';
        const depot = this.ent(u.depotId);
        if (!depot || depot.dead) { u.timer -= TICK; if (u.timer <= 0) this.headHome(u); return; }
        const near = this.boxDist(depot, u.x, u.z) < 1.9;
        if (near || this.follow(u)) {
          if (near || this.boxDist(depot, u.x, u.z) < 4) { this.halt(u); u.haul = Haul.Unload; u.timer = 0.8; } else this.headHome(u);
        }
        return;
      }
      case Haul.Unload: {
        u.state = 'return';
        const depot = this.ent(u.depotId);
        if (!depot || depot.dead) { this.headHome(u); return; }
        u.heading = turnTo(u.heading, atan2(depot.x - u.x, depot.z - u.z), u.turn * TICK);
        u.timer -= TICK;
        if (u.timer > 0) return;
        const amount = Math.round(u.cargo * this.income[u.side] * this.bonus[u.side]);
        const p = this.state.players[u.side];
        p.salt += amount; p.stats.mined += amount;
        u.cargo = 0; u.haul = Haul.Seek; u.timer = 0;
        this.emit({ type: 'deposit', side: u.side, amount, x: depot.x, z: depot.z });
      }
    }
  }

  private boxDist(b: { x: number; z: number; half: number }, x: number, z: number): number {
    return hypot(Math.max(Math.abs(x - b.x) - b.half, 0), Math.max(Math.abs(z - b.z) - b.half, 0));
  }

  /** Nächste Abgabestelle; ohne Salzwerk nimmt die Kommandozentrale Salz an, damit niemand festsitzt */
  private depotFor(side: Side, x: number, z: number): Ent | undefined {
    let best: Ent | undefined, bd = Infinity;
    for (const b of this.buildings) {
      if (b.side !== side || b.dead || b.progress < 1 || (b.kind !== 'salzwerk' && b.kind !== 'kommando')) continue;
      const d = hypot(b.x - x, b.z - z) + (b.kind === 'kommando' ? 1000 : 0);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  private headHome(u: Ent): void {
    u.haul = Haul.ToDepot;
    const d = this.depotFor(u.side, u.x, u.z);
    if (!d) { u.depotId = -1; u.timer = 2; u.state = 'idle'; return; }
    u.depotId = d.id;
    // an der nächstgelegenen Seite andocken, leicht versetzt gegen Staus
    const h = d.half + TILE / 2, off = ((u.id % 3) - 1) * 1.6;
    let x = Math.min(Math.max(u.x, d.x - h), d.x + h), z = Math.min(Math.max(u.z, d.z - h), d.z + h);
    if (Math.abs(x - d.x) >= Math.abs(z - d.z)) z = Math.min(Math.max(z + off, d.z - d.half), d.z + d.half);
    else x = Math.min(Math.max(x + off, d.x - d.half), d.x + d.half);
    this.walk(u, x, z);
  }

  private pickNode(u: Ent): SaltNode | undefined {
    const cur = this.state.salts.get(u.saltId);
    const depot = this.depotFor(u.side, cur ? cur.x : u.x, cur ? cur.z : u.z);
    let best: SaltNode | undefined, bs = Infinity;
    for (const n of this.saltList) {
      if (n.amount < 5 || !this.tileSeen(u.side, n.x, n.z)) continue;
      const home = depot ? hypot(n.x - depot.x, n.z - depot.z) : 0;
      if (home > 80 && n !== cur) continue;
      let s = home + hypot(n.x - u.x, n.z - u.z) * 0.6 - (n === cur ? 6 : 0) + (n.amount < 60 ? 5 : 0);
      for (const o of this.units) if (o !== u && o.kind === 'laster' && o.saltId === n.id && o.order === Order.Harvest) s += 7;
      if (s < bs) { bs = s; best = n; }
    }
    return best;
  }

  private toNode(u: Ent, n: SaltNode): void {
    const depot = this.depotFor(u.side, n.x, n.z);
    const base = depot ? atan2(depot.x - n.x, depot.z - n.z) : 0;
    let bx = n.x, bz = n.z, bs = Infinity, slot = 0;
    for (let k = 0; k < SLOTS; k++) {
      const a = base + (k / SLOTS) * PI2, x = n.x + sin(a) * 2.3, z = n.z + cos(a) * 2.3;
      if (this.nav.isSolid(x, z)) continue;
      let s = Math.min(k, SLOTS - k);
      for (const o of this.units) if (o !== u && o.kind === 'laster' && o.saltId === n.id && o.order === Order.Harvest && (o.haul === Haul.ToSalt || o.haul === Haul.Gather) && hypot(o.tx - x, o.tz - z) < 2.5) s += 20;
      for (const m of this.saltList) if (m !== n && hypot(m.x - x, m.z - z) < 1.6) s += 3;
      if (s < bs) { bs = s; bx = x; bz = z; slot = k; }
    }
    u.slot = slot; u.tx = bx; u.tz = bz;
    u.haul = Haul.ToSalt;
    this.walk(u, bx, bz);
  }

  // ------------------------------------------------------------------ Gebäude

  private updateBuilding(b: Ent): void {
    if (b.dead) return;
    this.stepSeize(b);
    if (b.progress < 1) {
      if (!b.crew) return;
      const kind = b.kind as BuildingKind, f = (TICK / BUILDINGS[kind].time) * (1 + EXTRA_BUILDER * (b.crew - 1));
      b.crew = 0;
      b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.9 * f);
      b.progress = Math.min(1, b.progress + f);
      if (b.progress > 1 - 1e-9) {
        b.progress = 1; b.state = 'idle';
        this.state.players[b.side].stats.built++;
        this.recount();
        this.emit({ type: 'built', id: b.id, kind, side: b.side });
        if (kind === 'salzwerk') this.spawn(b, 'laster');
      }
      return;
    }
    this.recover(b);
    this.stepAusbau(b);
    if (isErtrag(b.kind)) { this.stepErtrag(b); return; }
    if (b.kind === 'minen') { this.stepMinen(b); return; }
    if (b.kind === 'stollen') {
      if (this.state.tick % 5 === 0) this.stollenNetz(b.side);
      const { heal } = this.boosts[b.side].spezial;
      if (heal) for (const u of b.riders) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * heal * TICK);
      return;
    }
    if (b.druck > 0 && this.state.time - b.lastHit > 5) b.druck = Math.max(0, b.druck - AUSTREIBEN_RUHE * TICK);
    if (b.riders.length) this.fireAboard(b);
    if (b.kind === 'lage' && !b.jammed) for (const u of b.riders) if (u.kind === 'makler') this.verdient(b.side, MAKLER_SALZ * this.income[b.side] * TICK);
    if (b.weapon) {
      if (b.cool > 0) b.cool -= TICK;
      const off = b.jammed || this.starved(b.side);
      let t = off ? undefined : this.ent(b.targetId);
      if (t && (t.dead || this.edgeDist(b, t) > b.weapon.range || !this.visible(b.side, t))) t = undefined;
      if (!t && (this.state.tick + b.id) % 6 === 0 && !off) t = this.acquire(b, b.weapon.range, b.weapon);
      b.targetId = t ? t.id : null;
      b.state = t ? 'attack' : 'idle';
      this.aimAndFire(b, t, b.weapon);
      return;
    }
    const q = b.queue[0];
    if (!q || b.jammed) return;
    q.progress = Math.min(1, q.progress + (TICK / UNITS[q.kind].time) * this.boosts[b.side].gebaeude.production * (this.starved(b.side) ? 0.5 : 1));
    if (q.progress >= 1 - 1e-9) { b.queue.shift(); this.spawn(b, q.kind); }
  }

  private stepAusbau(b: Ent): void {
    if (b.ausbau === null || b.ausbau >= 1 || b.jammed) return;
    const kind = b.kind as BuildingKind;
    b.ausbau += TICK / AUSBAU[kind]!.time;
    if (b.ausbau < 1 - 1e-9) return;
    b.ausbau = 1;
    this.refit(b);
    this.recount();
    this.emit({ type: 'upgraded', id: b.id, kind, side: b.side });
  }

  /** Kachel vor der Vorderseite, wenn man von dort wegkommt */
  private frontTile(b: Ent): number | undefined {
    const a = dirAngle(b.dir), h = b.half + 1.4, x = b.x + sin(a) * h, z = b.z + cos(a) * h;
    if (x < TILE || z < TILE || x > this.size - TILE || z > this.size - TILE || this.nav.isSolid(x, z)) return undefined;
    const t = tileIndex(this.state.map, x, z);
    return this.nav.comp[t] === this.nav.mainComp() ? t : undefined;
  }

  spawn(b: Ent, kind: UnitKind): void {
    if (UNITS[kind].armor === 'luft') { this.launch(b, kind); return; }
    // Ausfahrt Richtung Sammelpunkt, sonst Richtung Kartenmitte
    const node = b.rally ? this.saltNear(b.rally.x, b.rally.z, 5) : undefined;
    const to = b.rally ?? { x: this.size / 2, z: this.size / 2 };
    const dx = to.x - b.x, dz = to.z - b.z, l = hypot(dx, dz) || 1, h = b.half + 1.4;
    const k = h / Math.max(Math.abs(dx / l), Math.abs(dz / l));
    const door = b.front ? this.frontTile(b) : undefined, t = door ?? this.nav.nearestFree(b.x + (dx / l) * k, b.z + (dz / l) * k);
    const u = this.addUnit(kind, b.side, this.nav.centerX(t), this.nav.centerZ(t));
    u.heading = u.pheading = u.aim = door === undefined ? atan2(dx, dz) : dirAngle(b.dir);
    this.state.players[b.side].stats.built++;
    this.emit({ type: 'trained', id: u.id, kind, side: b.side });
    if (kind === 'laster' && (!b.rally || node)) {
      u.order = Order.Harvest;
      if (node) { u.saltId = node.id; this.toNode(u, node); }
      return;
    }
    const goal = b.rally ?? { x: u.x + (dx / l) * 5, z: u.z + (dz / l) * 5 };
    const spot = this.freeSpot(goal.x, goal.z, u, []);
    u.order = Order.Move; u.state = 'move';
    u.ox = spot.x; u.oz = spot.z;
    if (b.rally) u.goal = spot;
    this.walk(u, spot.x, spot.z);
  }

  /** Konvoi: fährt am Ende der Bahnlinie auf die Karte und von dort zur Basis; gibt den Einfahrtsort zurück */
  convoy(side: Side, panzer = 0): Vec2 {
    const home = this.owns(side, 'kommando') ?? this.owns(side, 'lage')!, { rail } = this.state.map;
    const ends = rail.length ? [rail[0]!, rail[rail.length - 1]!] : [{ x: home.x, z: side === 0 ? this.size : 0 }];
    const gate = ends.reduce((a, b) => (hypot(a.x - home.x, a.z - home.z) <= hypot(b.x - home.x, b.z - home.z) ? a : b));
    const comp = this.nav.comp[this.nav.nearestFree(home.x, home.z)]!, t = this.nav.nearestFree(gate.x, gate.z, comp), x = this.nav.centerX(t), z = this.nav.centerZ(t);
    const us = [...CONVOY, ...Array.from({ length: panzer }, (): UnitKind => 'panzer')].map((kind) => {
      const s = this.placeUnit(kind, side, x, z);
      s.heading = s.pheading = s.aim = atan2(home.x - x, home.z - z);
      this.state.players[side].stats.built++;
      this.emit({ type: 'trained', id: s.id, kind, side });
      return s;
    });
    // der Laster liefert von selbst ab, die Begleiter halten sein Tempo
    const cargo = us.find((u) => u.kind === 'laster')!;
    cargo.cargo = UNITS.laster.capacity!; cargo.order = Order.Harvest;
    this.headHome(cargo);
    const guards = us.filter((u) => u !== cargo), depot = this.ent(cargo.depotId) ?? home;
    const l = hypot(this.size / 2 - depot.x, this.size / 2 - depot.z) || 1;
    this.moveGroup(guards, depot.x + ((this.size / 2 - depot.x) / l) * 14, depot.z + ((this.size / 2 - depot.z) / l) * 14, true);
    for (const u of guards) u.pace = cargo.speed;
    return { x, z };
  }

  private saltNear(x: number, z: number, r: number): SaltNode | undefined {
    let best: SaltNode | undefined, bd = r;
    for (const n of this.saltList) { const d = hypot(n.x - x, n.z - z); if (d < bd && n.amount > 0) { bd = d; best = n; } }
    return best;
  }

  /** Freier Standplatz in der Nähe: nicht im Fels und nicht dort, wo schon jemand steht oder hinwill */
  private freeSpot(x: number, z: number, u: Ent, taken: { x: number; z: number; r: number }[], group?: Set<number>): Vec2 {
    const comp = u.air ? -1 : this.nav.comp[this.nav.nearestFree(u.x, u.z)]!;
    for (let k = 0, n = u.radius > 2 ? 240 : 90; k < n; k++) {
      const a = k * 2.399963, d = Math.sqrt(k) * 1.35;
      const px = this.clamp(x + sin(a) * d), pz = this.clamp(z + cos(a) * d);
      const t = tileIndex(this.state.map, px, pz);
      if (!u.air && (this.nav.solid[t] || this.nav.comp[t] !== comp)) continue;
      let ok = true;
      for (const o of taken) if (hypot(o.x - px, o.z - pz) < o.r + u.radius + 0.25) { ok = false; break; }
      if (ok) for (let i = 0; i < this.units.length; i++) {
        const o = this.units[i]!;
        if (o === u || o.side !== u.side || o.air !== u.air || o.kind === 'laster' || (group && group.has(o.id))) continue;
        const ax = o.walking ? o.dx : o.x, az = o.walking ? o.dz : o.z;
        if (Math.abs(ax - px) < 4 && hypot(ax - px, az - pz) < o.radius + u.radius + 0.25) { ok = false; break; }
      }
      if (ok) return { x: px, z: pz };
    }
    if (u.air) return { x, z };
    const t = this.nav.nearestFree(x, z, comp);
    return { x: this.nav.centerX(t), z: this.nav.centerZ(t) };
  }

  // ------------------------------------------------------------------ Befehle

  /** at: Gebäude, das ausbilden soll; ohne Angabe zählt jedes eigene, auch ein erobertes */
  requirement(side: Side, kind: Kind, at?: Ent): Blocker {
    if (kind === 'haus') return 'Häuser lassen sich nicht bauen, nur besetzen.';
    const unit = isUnitKind(kind), fac = FACTIONS[this.state.factions[side]], rules = side === 0 ? this.mission : null;
    if (!unit && !buildsKind(this.state.factions[side], kind)) return `${BUILDINGS[kind].name} gibt es bei ${fac.name} nicht.`;
    if (rules) {
      if (!rules.allows(kind)) return `Das kannst du in dieser Mission nicht ${unit ? 'ausbilden' : 'bauen'}.`;
    } else if (unit && !unitsOf(this.state.factions[side], this.state.chefs[side]).includes(kind) && !(at ? [at] : this.buildings).some((b) => b.side === side && b.volk && madeAt(kind, b.kind) && unitsOf(b.volk, this.state.chefs[this.state.factions.indexOf(b.volk)] ?? null).includes(kind))) return `${UNITS[kind].name} gibt es bei ${fac.name} nicht.`;
    if (isHeld(kind) && this.hat(side, kind)) return `${UNITS[kind].name} ist schon im Einsatz.`;
    // In Missionen zählen nur Voraussetzungen, die man dort auch bauen darf
    for (const b of defOf(kind).needs ?? []) if ((!rules || rules.allows(b)) && !this.owns(side, b)) return `Dafür brauchst du ${ARTICLE[b]} ${BUILDINGS[b].name}.`;
    return null;
  }

  /** Gibt es diese Einheit schon, auch an Bord oder in der Ausbildung? */
  private hat(side: Side, kind: UnitKind): boolean {
    return this.units.some((u) => u.side === side && !u.dead && (u.kind === kind || u.riders.some((r) => r.kind === kind))) || this.buildings.some((b) => b.side === side && (b.queue.some((q) => q.kind === kind) || b.riders.some((r) => r.kind === kind)));
  }

  canPlace(side: Side, kind: BuildingKind, at: Vec2): CommandResult {
    if (!BUILDINGS[kind] || !Number.isFinite(at.x) || !Number.isFinite(at.z)) return no('Das geht hier nicht.');
    const why = this.requirement(side, kind);
    if (why) return no(why);
    if (isSonderbau(kind) && (this.buildings.some((b) => b.side === side && b.kind === kind && !b.dead) || this.plans.some((o) => o.side === side && o.kind === kind))) return no(`${BUILDINGS[kind].name}: davon kann es nur eines geben.`);
    if (isErtrag(kind) && this.buildings.filter((b) => b.side === side && b.kind === kind && !b.dead).length + this.plans.filter((o) => o.side === side && o.kind === kind && !o.site).length >= ERTRAG_MAX) return no(`${BUILDINGS[kind].name}: mehr als ${ERTRAG_MAX} gibt es nicht.`);
    const p = snapBuild(kind, at), r = this.siteCheck(side, kind, p, true);
    if (!r.ok) return r;
    const h = (BUILDINGS[kind].footprint * TILE) / 2 + TILE - 0.1;
    for (const o of this.plans) if (o.side === side && !o.site && Math.abs(o.x - p.x) < h + o.half && Math.abs(o.z - p.z) < h + o.half) return no('Hier ist schon ein Bau geplant.');
    return OK;
  }

  private siteCheck(side: Side, kind: BuildingKind, p: Vec2, player: boolean): CommandResult {
    const map = this.state.map, f = BUILDINGS[kind].footprint, half = (f * TILE) / 2;
    const x0 = Math.round((p.x - half) / TILE), z0 = Math.round((p.z - half) / TILE);
    if (x0 < 0 || z0 < 0 || x0 + f > this.n || z0 + f > this.n) return no('Außerhalb der Karte.');
    if (player) {
      for (let z = z0; z < z0 + f; z++) for (let x = x0; x < x0 + f; x++) if (!this.fogs[side][z * this.n + x]) return no('Dieses Gebiet ist noch nicht erkundet.');
    }
    let low = Infinity, high = -Infinity;
    for (let z = z0; z < z0 + f; z++) for (let x = x0; x < x0 + f; x++) if (map.blocked[z * this.n + x]) return no('Hier ist Fels im Weg.');
    for (let z = z0; z < z0 + f; z++) for (let x = x0; x < x0 + f; x++) if (this.track[z * this.n + x]) return no('Hier verläuft die Bahnlinie.');
    for (let z = z0; z <= z0 + f; z++) for (let x = x0; x <= x0 + f; x++) {
      const h = map.heights[z * (this.n + 1) + x]!;
      if (h < low) low = h;
      if (h > high) high = h;
    }
    // zwischen Gebäuden bleibt immer eine Kachel Gasse, damit sich niemand einmauert
    for (const b of this.buildings) {
      if (b.dead || b.kind === 'haus') continue;
      const g = half + b.half + TILE - 0.1;
      if (Math.abs(b.x - p.x) < g && Math.abs(b.z - p.z) < g) return no('Zu dicht an einem anderen Gebäude.');
    }
    if (this.haeuser.imWeg(p.x, p.z, half)) return no('Zu dicht an einem Haus.');
    if (this.punkte.imWeg(p.x, p.z, half)) return no('Zu nah an einem Rohstoffpunkt.');
    if (high - low > 0.45 * f) return no('Der Boden ist zu steil.');
    for (const s of this.saltList) if (Math.abs(s.x - p.x) < half + 2.6 && Math.abs(s.z - p.z) < half + 2.6) return no('Zu nah am Salzfeld.');
    if (player && kind !== 'minen' && this.nav.splits(x0, z0, f)) return no('Dieser Bau würde einen Weg versperren.');
    return OK;
  }

  private own(side: Side, ids: number[]): Ent[] {
    const out: Ent[] = [];
    for (const id of new Set(ids)) {
      const e = this.ent(id);
      if (e && !e.dead && !e.isBuilding && e.side === side) { e.script = null; out.push(e); }
    }
    return out;
  }

  private ownBuilding(side: Side, id: number): Ent | undefined {
    const b = this.ent(id);
    return b && !b.dead && b.isBuilding && b.side === side ? b : undefined;
  }

  command(side: Side, cmd: Command): CommandResult {
    if (this.state.winner !== null) return no('Die Partie ist vorbei.');
    if (side === 0 && this.state.mission?.szene && cmd.type !== 'weiter') return no('Gleich geht es weiter.');
    const r = this.execute(side, cmd);
    // Der Computer rechnet beim Laden von selbst dasselbe, nur Menschen müssen ins Protokoll
    if (cmd.type === 'move' || cmd.type === 'stop' || cmd.type === 'construct') this.releasePlans();
    if ((side === 0 || this.opts.duell) && r.ok) this.log.push({ tick: this.state.tick, side, cmd: structuredClone(cmd) });
    return r;
  }

  private execute(side: Side, cmd: Command): CommandResult {
    const p = this.state.players[side];
    switch (cmd.type) {
      case 'antwort': return this.mission?.antworten(cmd.wahl) ? OK : no('Gerade gibt es nichts zu entscheiden.');
      case 'schacht': return this.mission?.schalte(cmd.nr) ? OK : no('Dieser Schacht braucht keinen Strom.');
      case 'licht': return this.mission?.leuchten(cmd.an === true) ? OK : no('Hier gibt es kein Licht umzuschalten.');
      case 'weiter': return this.mission?.weiter() ? OK : no('Gerade läuft keine Zwischensequenz.');
      case 'move': {
        const us = this.own(side, cmd.ids);
        if (!us.length) return no('Keine Einheiten ausgewählt.');
        if (!Number.isFinite(cmd.to.x) || !Number.isFinite(cmd.to.z)) return no('Dorthin geht es nicht.');
        this.moveGroup(us, this.clamp(cmd.to.x), this.clamp(cmd.to.z), cmd.attackMove === true);
        return OK;
      }
      case 'attack': {
        const us = this.own(side, cmd.ids).filter((u) => u.armed), t = this.ent(cmd.targetId);
        if (!us.length) return no('Diese Einheiten sind unbewaffnet.');
        if (!t || t.dead) return no('Das Ziel gibt es nicht mehr.');
        if (t.side === side) return no('Das ist eine eigene Einheit.');
        if (t.schutz) return no('Auf diese Leute wird nicht geschossen.');
        if (!t.isBuilding && !this.visible(side, t)) return no('Das Ziel ist nicht in Sicht.');
        if (t.flying) for (let i = us.length - 1; i >= 0; i--) if (!us[i]!.weapon?.air && !us[i]!.riders.some((r) => r.weapon?.air)) us.splice(i, 1);
        if (!us.length) return no('Diese Einheiten erreichen keine Ziele in der Luft.');
        if (us.length >= 4) this.nav.prepareField(t.x, t.z, this.nav.comp[this.nav.nearestFree(us[0]!.x, us[0]!.z)]!);
        for (const u of us) {
          this.halt(u);
          u.order = Order.Attack; u.state = 'attack'; u.targetId = t.id; u.hold = false;
          u.tx = t.x; u.tz = t.z; u.goal = { x: t.x, z: t.z };
          u.firing = u.chasing = false; u.repath = 0;
        }
        return OK;
      }
      case 'harvest': {
        const us = this.own(side, cmd.ids).filter((u) => u.kind === 'laster' && !u.fuhre), n = this.state.salts.get(cmd.saltId);
        if (!us.length) return no(`Nur ${UNITS.laster.name} können Salz abbauen.`);
        if (!n) return no('Hier gibt es kein Salz.');
        if (n.amount < 1) return no('Dieses Salz ist abgebaut. Es wächst langsam nach.');
        for (const u of us) {
          this.halt(u);
          u.order = Order.Harvest; u.hold = false; u.goal = { x: n.x, z: n.z };
          u.saltId = n.id; u.timer = 0;
          if (u.cargo >= UNITS.laster.capacity!) this.headHome(u); else this.toNode(u, n);
        }
        return OK;
      }
      case 'repair': {
        const t = this.ent(cmd.targetId), us = this.own(side, cmd.ids).filter((u) => u.repair && u !== t && (!t || !u.repair.nur || (u.repair.nur === 'trupp') === t.trupp));
        if (!us.length) return no('Das kann hier niemand reparieren oder versorgen.');
        if (!t || t.dead) return no('Das Ziel gibt es nicht mehr.');
        if (t.side !== side) return no('Das gehört dir nicht.');
        if (t.progress < 1) return no('Das Gebäude ist noch im Bau.');
        if (t.hp >= t.maxHp) return no('Hier gibt es nichts zu reparieren.');
        for (const u of us) {
          this.halt(u);
          u.order = Order.Repair; u.state = 'repair'; u.targetId = t.id; u.hold = false;
          u.goal = { x: t.x, z: t.z };
          u.firing = u.chasing = false; u.repath = 0;
        }
        return OK;
      }
      case 'enter': {
        const t = this.ent(cmd.targetId), us = this.own(side, cmd.ids).filter((u) => u.trupp && u !== t), h = this.state.houses.get(cmd.targetId);
        if (!us.length) return no('Einsteigen können nur Trupps.');
        if (h) return this.enterHouse(side, us, h);
        if (!t || t.dead) return no('Das Ziel gibt es nicht mehr.');
        if (t.side !== side) return no('Das gehört dir nicht.');
        const neu = us.filter((u) => this.umsteigen(u, t)).sort((a, b) => b.rank - a.rank || a.id - b.id)[0];
        if (neu) us.splice(0, us.length, neu);
        else if (!t.seats && !t.isBuilding && us.some((u) => u.kind === 'besatzung')) return no('Dieses Fahrzeug hat schon eine ebenso erfahrene Besatzung oder braucht keine.');
        if (!neu && !t.seats && !t.isBuilding) return no(`Einsteigen geht nur in ${UNITS.lkw.name}, ${UNITS.transport.name} und ${UNITS.frachter.name}.`);
        if (!neu && (!t.seats || t.progress < 1)) return no('Hier kann niemand hinein.');
        if (this.qualmt(t.id)) return no(QUALM);
        if (this.closed(t)) return no('Eingestiegen wird nur am Boden. Warte, bis das Flugzeug wieder auf dem Flugplatz steht.');
        const free = neu ? 1 : t.seats - t.aboard;
        if (free <= 0) return no('Hier ist kein Platz mehr frei.');
        us.sort((a, b) => hypot(a.x - t.x, a.z - t.z) - hypot(b.x - t.x, b.z - t.z) || a.id - b.id);
        // Ein wartender Hubschrauber holt den Trupp ab, auch wenn er gerade über Fels steht
        if (t.air && !isJet(t.kind) && t.order === Order.None) this.moveGroup([t], us[0]!.x, us[0]!.z, false);
        for (const u of us.slice(0, free)) {
          this.halt(u);
          u.order = Order.Enter; u.state = 'enter'; u.targetId = t.id; u.hold = false;
          u.goal = { x: t.x, z: t.z };
          u.firing = u.chasing = false; u.repath = 0;
        }
        return OK;
      }
      case 'leave': {
        const ts = cmd.ids.map((id) => this.ent(id)).filter((t): t is Ent => !!t && t.side === side && !t.dead && t.progress >= 1 && t.aboard > 0);
        if (!ts.length) return no('Hier ist niemand an Bord.');
        for (const t of ts) {
          if (t.kind === 'stollen') { const all = this.stollenNetz(side).flatMap((b) => { const l = b.riders; b.riders = []; return l; }); t.riders = all; }
          this.disembark(t, null);
          if (t.kind === 'stollen') this.stollenNetz(side);
        }
        if (ts.some((t) => t.kind === 'haus')) { this.haeuser.step(); this.sweep(); }
        return OK;
      }
      case 'capture': {
        const t = this.ent(cmd.targetId), wagen = !!t && !t.isBuilding, us = this.own(side, cmd.ids).filter((u) => (wagen ? u.kind === 'agentin' || KAPER_ZEIT[u.kind as UnitKind] !== undefined : u.kind === 'pioniere' || u.kind === 'agentin'));
        if (wagen) {
          if (!us.length) return no(`Fahrzeuge übernehmen können nur ${UNITS.pioniere.name} und ${UNITS.elite.name}s.`);
          if (t.dead || (t.side !== side && !this.visible(side, t))) return no('Das Ziel ist nicht in Sicht.');
          const why = t.side === side ? 'Das gehört dir schon.' : this.kaperSperre(t);
          // Die Agentin legt auch heile Fahrzeuge lahm; mit den anderen zusammen geht nur, was alle können
          if (why && (t.side === side || t.schutz || !kaperbar(t.kind) || !us.some((u) => u.kind === 'agentin'))) return no(why);
          if (why) us.splice(0, us.length, ...us.filter((u) => u.kind === 'agentin'));
        } else if (!us.length) return no(`Gebäude übernehmen können nur ${UNITS.pioniere.name}.`);
        if (!t || t.dead || (t.isBuilding && !this.tileSeen(side, t.x, t.z))) return no('Das Ziel gibt es nicht mehr.');
        if (t.side === side) return no('Das gehört dir schon.');
        if (t.kind === 'haus') return no('Ein Haus lässt sich nicht übernehmen. Vertreibt den Gegner und besetzt es selbst.');
        if (t.kind === 'minen') return no('Minen lassen sich nicht übernehmen, nur zerstören.');
        if (t.progress < 1) return no('Baustellen lassen sich nicht übernehmen.');
        if (t.riders.length) return no('Das Gebäude ist besetzt. Beschießt es, bis niemand mehr darin ist.');
        for (const u of us) {
          this.halt(u);
          u.order = Order.Capture; u.state = 'capture'; u.targetId = t.id; u.hold = false; u.timer = 0;
          u.goal = { x: t.x, z: t.z };
          u.firing = u.chasing = false; u.repath = 0;
        }
        return OK;
      }
      case 'stop': {
        const us = this.own(side, cmd.ids);
        if (!us.length) return no('Keine Einheiten ausgewählt.');
        for (const u of us) { this.finish(u); u.trip = null; u.jobs = []; u.hold = u.kind === 'laster'; }
        return OK;
      }
      case 'build': {
        const us = this.own(side, cmd.ids).filter((u) => u.kind === 'bauwagen');
        if (!us.length) return no(NEED_BUILDER);
        const r = this.canPlace(side, cmd.kind, cmd.at);
        if (!r.ok) return r;
        const cost = BUILDINGS[cmd.kind].cost;
        if (cmd.dir !== undefined && !Number.isFinite(cmd.dir)) return no('Das geht hier nicht.');
        if (p.salt < cost) return no('Nicht genug Salz.');
        p.salt -= cost;
        const plan: Plan = { side, kind: cmd.kind, ...snapBuild(cmd.kind, cmd.at), half: (BUILDINGS[cmd.kind].footprint * TILE) / 2, cost, site: null, dir: cmd.dir === undefined ? undefined : ((Math.round(cmd.dir) % 4) + 4) % 4 };
        this.plans.push(plan);
        this.assign(us, plan);
        return OK;
      }
      case 'construct': {
        const us = this.own(side, cmd.ids).filter((u) => u.kind === 'bauwagen'), b = this.ownBuilding(side, cmd.targetId);
        if (!us.length) return no(NEED_BUILDER);
        if (!b) return no('Dieses Gebäude gibt es nicht mehr.');
        if (b.progress >= 1) return no('Dieses Gebäude ist schon fertig.');
        let plan = this.plans.find((p) => p.site === b);
        if (!plan) { plan = { side, kind: b.kind as BuildingKind, x: b.x, z: b.z, half: b.half, cost: 0, site: b }; this.plans.push(plan); }
        for (const u of us) { this.halt(u); u.jobs = [plan]; this.startJob(u); }
        return OK;
      }
      case 'salvage': {
        const us = this.own(side, cmd.ids).filter((u) => u.kind === 'pioniere'), k = this.state.wrecks.get(cmd.wreckId);
        if (!FACTIONS[this.state.factions[side]].salvage) return no('Dein Volk kann keine Wracks bergen.');
        if (!us.length) return no(`Bergen können nur ${UNITS.pioniere.name}.`);
        if (!k || !this.tileSeen(side, k.x, k.z)) return no('Dieses Wrack gibt es nicht mehr.');
        for (const u of us) this.toWreck(u, k);
        return OK;
      }
      case 'train': {
        const b = this.ownBuilding(side, cmd.buildingId), d = UNITS[cmd.kind];
        if (!b || !d || !madeAt(cmd.kind, b.kind)) return no('Das kann hier nicht gebaut werden.');
        if (b.progress < 1) return no('Das Gebäude ist noch im Bau.');
        const why = this.requirement(side, cmd.kind, b);
        if (why) return no(why);
        if (b.queue.length >= 5) return no('Die Warteschlange ist voll.');
        if (this.crew(side) >= p.unitCap) return no('Einheitenlimit erreicht.');
        if (isJet(cmd.kind) && this.pads(b).length + b.queue.filter((q) => isJet(q.kind)).length >= PADS.length) return no('Auf diesem Flugplatz ist kein Stellplatz frei.');
        const cost = this.price(side, cmd.kind);
        if (p.salt < cost) return no('Nicht genug Salz.');
        p.salt -= cost;
        b.queue.push({ kind: cmd.kind, progress: 0, paid: cost });
        return OK;
      }
      case 'cancelTrain': {
        const b = this.ownBuilding(side, cmd.buildingId), q = b?.queue[cmd.index];
        if (!b || !q) return no('Dieser Auftrag existiert nicht mehr.');
        b.queue.splice(cmd.index, 1);
        p.salt += q.paid;
        return OK;
      }
      case 'rally': {
        const b = this.ownBuilding(side, cmd.buildingId);
        if (!b || !PRODUCERS.has(b.kind)) return no('Dieses Gebäude hat keinen Sammelpunkt.');
        if (!Number.isFinite(cmd.to.x) || !Number.isFinite(cmd.to.z)) return no('Dorthin geht es nicht.');
        const t = this.nav.nearestFree(this.clamp(cmd.to.x), this.clamp(cmd.to.z));
        b.rally = this.nav.isSolid(cmd.to.x, cmd.to.z) ? { x: this.nav.centerX(t), z: this.nav.centerZ(t) } : { x: this.clamp(cmd.to.x), z: this.clamp(cmd.to.z) };
        return OK;
      }
      case 'sell': {
        const b = this.ownBuilding(side, cmd.buildingId);
        if (!b) return no('Dieses Gebäude gibt es nicht mehr.');
        if (b.kind === 'haus') return no('Ein Haus kann nicht verkauft werden.');
        if (b.kind === 'kommando') return no(`Eine ${BUILDINGS.kommando.name} kann nicht verkauft werden.`);
        p.salt += Math.floor(BUILDINGS[b.kind as BuildingKind].cost * 0.5);
        for (const q of b.queue) p.salt += q.paid;
        if (b.ausbau !== null && b.ausbau < 1) p.salt += AUSBAU[b.kind as BuildingKind]!.cost;
        this.kill(b, null);
        this.sweep();
        return OK;
      }
      case 'upgrade': {
        const b = this.ownBuilding(side, cmd.buildingId), d = b && AUSBAU[b.kind as BuildingKind];
        if (!b) return no('Dieses Gebäude gibt es nicht mehr.');
        if (!d) return no('Dieses Gebäude lässt sich nicht ausbauen.');
        if (b.progress < 1) return no('Das Gebäude ist noch im Bau.');
        if (b.ausbau !== null) return no(b.ausbau < 1 ? 'Der Ausbau läuft schon.' : 'Dieses Gebäude ist schon ausgebaut.');
        if (p.salt < d.cost) return no('Nicht genug Salz.');
        p.salt -= d.cost;
        b.ausbau = 0;
        return OK;
      }
      case 'aufsatz': {
        const u = this.ent(cmd.id);
        if (!u || u.side !== side || u.dead || u.isBuilding) return no('Dieses Fahrzeug gibt es nicht mehr.');
        if (cmd.aufsatz === null) {
          if (!u.aufsatz || u.montage >= 1) return no('Hier wird gerade nichts montiert.');
          p.salt += AUFSAETZE[u.aufsatz].cost; u.aufsatz = null; u.montage = 0;
          return OK;
        }
        if (this.mission) return no('Aufsätze gibt es nur im Gefecht.');
        if (!aufsaetzeVon(u.kind, this.state.factions[side]).includes(cmd.aufsatz)) return no('Dieser Aufsatz passt hier nicht.');
        if (u.aufsatz) return no(u.montage < 1 ? 'Die Montage läuft schon.' : 'Dieses Fahrzeug trägt schon einen Aufsatz.');
        if (p.salt < AUFSAETZE[cmd.aufsatz].cost) return no('Nicht genug Salz.');
        p.salt -= AUFSAETZE[cmd.aufsatz].cost; u.aufsatz = cmd.aufsatz; u.montage = 0;
        return OK;
      }
      case 'cancelUpgrade': {
        const b = this.ownBuilding(side, cmd.buildingId);
        if (!b || b.ausbau === null || b.ausbau >= 1) return no('Hier läuft kein Ausbau.');
        p.salt += AUSBAU[b.kind as BuildingKind]!.cost;
        b.ausbau = null;
        return OK;
      }
      case 'research': {
        if (!TECHS[cmd.tech]) return no('Diese Forschung gibt es nicht.');
        const why = this.researchBlock(side, cmd.tech);
        if (why) return no(why);
        const cost = TECH_COST[p.tech[cmd.tech]]!;
        if (p.salt < cost) return no('Nicht genug Salz.');
        p.salt -= cost;
        p.research = { tech: cmd.tech, progress: 0 };
        return OK;
      }
      case 'vorteil': return this.nimm(side, cmd.id);
      case 'cancelResearch': {
        if (!p.research) return no('Es läuft keine Forschung.');
        p.salt += TECH_COST[p.tech[p.research.tech]]!;
        p.research = null;
        return OK;
      }
      case 'power': return this.powers.use(side, cmd.power, cmd.at);
    }
  }

  private enterHouse(side: Side, us: Ent[], h: House): CommandResult {
    const e = this.ent(h.id), why = this.haeuser.sperre(h, side);
    if (why && (!e || e.side === side || this.visible(side, e))) return no(why);
    const free = why ? SEATS.haus! : this.haeuser.frei(h);
    us.sort((a, b) => abstand(h, a.x, a.z) - abstand(h, b.x, b.z) || a.id - b.id);
    for (const u of us.slice(0, free)) {
      this.halt(u);
      u.order = Order.Enter; u.state = 'enter'; u.targetId = h.id; u.hold = false; u.tries = 0;
      u.goal = { x: h.x, z: h.z };
      u.firing = u.chasing = false; u.repath = 0;
    }
    return OK;
  }

  /** Gruppe in Reihen aufstellen: Bastion und Panzer vorn, Trupps in der Mitte, Haubitzen, Pioniere und Laster hinten */
  moveGroup(us: Ent[], x: number, z: number, attack: boolean): void {
    const air = us.filter((u) => u.air);
    if (air.length && air.length < us.length) {
      // Boden und Luft ordnen sich getrennt; im Angriffsmarsch bleiben die Hubschrauber bei der Truppe
      const ground = us.filter((u) => !u.air);
      this.moveGroup(ground, x, z, attack); this.moveGroup(air, x, z, attack);
      if (attack) for (const u of air) u.pace = Math.max(...ground.map((g) => Math.min(g.speed, g.pace)));
      return;
    }
    if (air.length) {
      // Ein Marschziel auf dem eigenen Flugplatz heißt für Jagdbomber: dorthin verlegen und landen
      const field = this.buildings.find((b) => b.kind === 'flugplatz' && b.side === us[0]!.side && b.progress >= 1 && !b.dead && this.boxDist(b, x, z) < 1);
      if (field) for (const u of us) if (isJet(u.kind)) { this.finish(u); this.base(u, field); }
      if (field) us = us.filter((u) => !isJet(u.kind));
      if (!us.length) return;
    }
    let ax = 0, az = 0;
    for (const u of us) { ax += u.x; az += u.z; }
    ax /= us.length; az /= us.length;
    let fx = x - ax, fz = z - az;
    const l = hypot(fx, fz);
    if (l < 0.5) { fx = 0; fz = 1; } else { fx /= l; fz /= l; }
    const rank = (u: Ent): number => RANK[u.kind as UnitKind];
    us.sort((a, b) => rank(a) - rank(b) || a.id - b.id);
    if (us.length >= 4 && !air.length) {
      const comp = this.nav.comp[this.nav.nearestFree(us[0]!.x, us[0]!.z)]!;
      this.nav.prepareField(x, z, comp);
    }
    const cols = Math.min(us.length, Math.max(2, Math.ceil(Math.sqrt(us.length * 1.7))));
    const rows = Math.ceil(us.length / cols);
    const group = new Set(us.map((u) => u.id));
    const main = us.filter((u) => u.speed < FAST_SPEED), pace = attack && main.length ? Math.max(...main.map((u) => u.speed)) : Infinity;
    const taken: { x: number; z: number; r: number }[] = [];
    const zug = us.length > 1 && !air.length ? ++this.zuege : 0;
    let back = 0;
    const depth: number[] = [];
    for (let r = 0; r < rows; r++) {
      let m = 0;
      for (const u of us.slice(r * cols, (r + 1) * cols)) m = Math.max(m, u.radius);
      depth.push(back + m); back += m * 2 + 0.5;
    }
    for (let r = 0; r < rows; r++) {
      const row = us.slice(r * cols, (r + 1) * cols);
      row.sort((a, b) => (a.x * -fz + a.z * fx) - (b.x * -fz + b.z * fx) || a.id - b.id);
      let width = -0.5;
      for (const u of row) width += u.radius * 2 + 0.5;
      let side = -width / 2;
      for (const u of row) {
        const lat = us.length === 1 ? 0 : side + u.radius, lon = us.length === 1 ? 0 : back / 2 - depth[r]!;
        side += u.radius * 2 + 0.5;
        const s = this.freeSpot(x - fz * lat + fx * lon, z + fx * lat + fz * lon, u, taken, group);
        taken.push({ x: s.x, z: s.z, r: u.radius });
        u.order = attack && u.kind !== 'laster' && u.kind !== 'bauwagen' ? Order.AttackMove : Order.Move;
        u.state = 'move'; u.targetId = null; u.goal = s; u.hold = false; u.pace = pace; u.zug = zug; u.takt = 1; u.jobs = [];
        u.firing = u.chasing = false; u.repath = 0;
        u.ox = s.x; u.oz = s.z;
        this.walk(u, s.x, s.z, x, z);
      }
    }
  }

  salts(): readonly SaltNode[] { return this.saltList; }
  /** steht die Einheit ohne Auftrag? */
  isIdle(u: Ent): boolean { return u.order === Order.None && u.targetId === null; }
}
