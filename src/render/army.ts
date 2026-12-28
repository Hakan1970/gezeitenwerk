import * as THREE from 'three';
import { ABLENK_R, AUFSAETZE, AUSBAU, dirAngle, BUILDINGS, FACTIONS, POWERS, TICK, UNITS, WRECK_SECONDS, boostOf, isJet, liftOf } from '../shared/data';
import { LANE, LANE_HALF } from '../shared/superwaffen';
import { heightAt, tileIndex } from '../shared/terrain';
import type { AufsatzId, BuildingKind, Entity, FactionId, GameState, Kind, UnitKind, ViewState, Wreck } from '../shared/types';
import { SHAPE, type Bars, type Decals, type Effects } from './fx';
import type { Ground } from './ground';
import { Batch, VOLK, WRACK, bauDepth, ghostMaterial, soldatDepth } from './materials';
import { STUFEN_LICHT, lampentraeger, lichtVon, scheinwerferAn } from './scheinwerfer';
import { MINEN } from './buildings';
import { Modelle, type Modell } from './modelle';
import { DIM, EXTRA, buildParts, teil, type PartName } from './models';
import { MANN, REIHE, SCHRITT, WAGEN_MASS, breit, hoch, umfang, TOP } from './massstab';

import { gegner, ich, schein } from '../shared/seite';
import { stromlos } from '../shared/strom';
const CAP: Record<PartName, number> = {
  schuetze: 900, raketner: 280, pionier: 400, laster: 60, rad: 1040, schaufel: 60, ladung: 160, spaeher: 130, mg: 130,
  panzer: 130, panzerturm: 130, haubitze: 130, haubitzturm: 130, bastion: 60, bastionturm: 60, kette: 520, rohr: 320, panzerung: 200, verkleidung: 200, zusatz: 130, abzeichen: 900, antenne: 160, schutz: 90,
  kommando: 8, radar: 8, kraftwerk: 40, turbine: 40, salzwerk: 24, kaserne: 24, fabrik: 24, turm: 48, turmkopf: 48, lage: 16, zierH: 90, zierV: 90, zierT: 90,
  scharf: 260, nachtsicht: 260, stuermer: 640, saboteur: 390, moerser: 130, geleit: 130, geleitturm: 130, bauwagen: 60, ausleger: 60, propeller: 160, stoerer: 130, stoerant: 130, flieger: 4, kiste: 64,
  flak: 90, flakturm: 90, heli: 70, rotor: 180, jet: 40, bombe: 320, flugplatz: 12,
  foerderturm: 8, gluefter: 24, plane: 24, geldkiste: 24, sani: 260, flammer: 390, soeldner: 520, werkstatt: 60, kran: 60, jaeger: 130, sprenger: 90, drohne: 70, bunker: 48, minen: 80, mine: 320, stollen: 24, mast: 24, gitter: 24,
  blockwerk: 4, grubenkopf: 4, schwarmhof: 4, hubplatz: 12, windsack: 12, geschuetz: 12, katze: 12, schmiede: 12, brocken: 40, seilrad: 8, frachtdrohne: 220,
  schirm: 60, abfang: 40, raketer: 40, frachter: 40, transport: 60, kundschafter: 60, belagerer: 60, belagerturm: 60, werfer: 90, werferkasten: 90, bohrer: 60, bohrkopf: 72, flakburg: 60, flakburgturm: 60, schlacke: 90, kuebel: 90,
  lkw: 70, elite: 240,
  geruest: 24, salz: 80, truemmer: 120, geschoss: 300, rakete: 128, flagge: 48,
};
const NOSHADOW: PartName[] = ['nachtsicht', 'windsack', 'katze', 'geschoss', 'rakete', 'truemmer', 'ladung', 'rad', 'schaufel', 'mg', 'radar', 'flagge', 'panzerung', 'verkleidung', 'zusatz', 'abzeichen', 'antenne', 'schutz', 'mine', 'minen', 'propeller', 'geleitturm', 'kette', 'stoerant', 'flieger', 'kiste', 'rotor', 'bombe', 'seilrad', 'frachtdrohne', 'geldkiste', 'zierH', 'zierV', 'zierT'];
const SOLDATEN: PartName[] = ['schuetze', 'raketner', 'pionier', 'scharf', 'stuermer', 'saboteur', 'sani', 'flammer', 'soeldner', 'elite'];
/** Gebäude, die im Bau auf ihre Bauhöhe gekappt werden, auch im Schatten */
const ROHBAU: PartName[] = ['kommando', 'kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'turm', 'lage', 'flugplatz', 'bunker', 'minen', 'stollen', 'mast', 'blockwerk', 'grubenkopf', 'schwarmhof', 'hubplatz', 'geschuetz', 'schmiede'];

/** ab dieser Feinheit zeichnen geladene Modelle ihre leichte Fassung */
const GROB = 0.05;
/** Bauteile, die auch neben einem geladenen Modell gezeichnet werden: Zeichen, Baustelle, Fracht, bewegtes Beiwerk der Superwaffen */
const BLEIBT: ReadonlySet<PartName> = new Set<PartName>(['abzeichen', 'geruest', 'kiste', 'schirm', 'gluefter', 'plane', 'geldkiste', 'foerderturm', 'seilrad', 'brocken', 'frachtdrohne', 'mine']);
/** Haltung eines Soldaten aus geladenen Modellen, der gerade fällt: Teilnummer ab hier, je Volk alle NEUE */
const NEU = 100;
const NEUE: readonly UnitKind[] = ['schuetzen', 'scharf', 'soeldner', 'brand', 'elite', 'raketen', 'pioniere', 'sanitaeter', 'sturm', 'saboteure', 'besatzung', 'makler', 'kumpel', 'schuetzin', 'sprengmeister', 'agentin', 'schild'];
const VOELKER: readonly FactionId[] = ['halmark', 'varnholt', 'thalvor'];
/** erforschte Stufen an den eigenen Waffen, für die Kreise um Drohne und Störmast */
const sonder = (state: GameState, side: 0 | 1) => boostOf('spezial', state.players[side].tech.spezial, state.factions[side]);
/** Fahrzeuge aus Baukastenteilen. gun: Höhe und Vorlauf ab Turmmitte, Dicke, Länge, Ruhewinkel */
interface Wagen { turm: PartName; ty: number; tz: number; gun: [number, number, number, number, number]; ketten: number[]; ks: [number, number, number]; kick: number }
const WAGEN: Partial<Record<UnitKind, Wagen>> = {
  panzer: { turm: 'panzerturm', ty: 1.1, tz: -0.1, gun: [0.34, 1.25, 0.1, 2.1, 0.02], ketten: [1.05], ks: [1, 1, 0.97], kick: 0.3 },
  zwilling: { turm: 'panzerturm', ty: 1.1, tz: -0.1, gun: [0.34, 1.25, 0.1, 2.1, 0.02], ketten: [1.05], ks: [1, 1, 0.97], kick: 0.3 },
  flicken: { turm: 'panzerturm', ty: 1.1, tz: -0.1, gun: [0.34, 1.25, 0.1, 2.1, 0.02], ketten: [1.05], ks: [1, 1, 0.97], kick: 0.3 },
  haubitze: { turm: 'haubitzturm', ty: 1.13, tz: -0.75, gun: [0.66, 0.9, 0.13, 3.7, 0.3], ketten: [1.0], ks: [1, 1, 1], kick: 0.8 },
  bastion: { turm: 'bastionturm', ty: 1.86, tz: -0.3, gun: [0.5, 1.9, 0.2, 2.8, 0.02], ketten: [0.98, 1.72], ks: [1.15, 1.2, 1.36], kick: 0.6 },
  flak: { turm: 'flakturm', ty: 1.12, tz: -0.35, gun: [0.55, 0.7, 0.07, 1.9, 0.28], ketten: [0.95], ks: [0.95, 0.95, 0.88], kick: 0.12 },
  belagerer: { turm: 'belagerturm', ty: 1.24, tz: -0.35, gun: [1.2, 0.75, 0.3, 5.0, 0.2], ketten: [1.08], ks: [1.15, 1.08, 1.3], kick: 1.7 },
};
/** Fahrzeuge auf Ketten ohne Baukastenturm: Spur und Maßstab der Ketten */
const KETTEN: Partial<Record<UnitKind, [number, number, number, number]>> = { jaeger: [1.05, 1, 0.92, 0.97], sprenger: [0.78, 0.8, 0.72, 0.68], bohrer: [1.45, 1.35, 1.3, 1.18], schlacke: [1.02, 1.1, 1.05, 1.08] };
/** Fluggeräte. starr: Flugzeug statt Hubschrauber; rotor: Lage und Maßstab; heck: Heckrotor; prop: Propeller; duese: Triebwerke hinten; tier: Lage der Stufenzeichen; last: Waffen unter dem Flügel bis zum Abwurf */
interface Flug { rotor?: [number, number, number][]; heck?: [number, number, number, number]; prop?: [number, number, number, number][]; duese?: [number, number, number][]; tier: [number, number, number]; last?: [number, number, number][]; ampl: number }
const FLUG: Partial<Record<UnitKind, Flug>> = {
  heli: { rotor: [[2.38, 0, 1]], heck: [0.16, 1.98, -3.85, 0.26], tier: [2.02, -0.75, 0.8], ampl: 1 },
  transport: { rotor: [[2.66, 1.75, 0.98], [3.34, -2.1, 0.98]], tier: [1.94, -0.4, 0.8], ampl: 0.6 },
  kundschafter: { rotor: [[2.32, -0.1, 0.82]], heck: [0.12, 1.5, -3.1, 0.2], tier: [1.85, -0.25, 0.6], ampl: 1.3 },
  habicht: { rotor: [[2.66, 1.75, 0.98], [3.34, -2.1, 0.98]], tier: [1.94, -0.4, 0.8], ampl: 0.6 },
  hornisse: { tier: [0.7, 0, 0.6], ampl: 1.2 },
  drohne: { prop: [[0, 0.62, -0.92, 0.72]], tier: [0.84, 0, 0.6], ampl: 1 },
  jet: { duese: [[-0.24, 0.95, -2.4], [0.24, 0.95, -2.4]], tier: [1.42, -1.2, 0.8], last: [[1.15, 0.78, -0.35], [-1.15, 0.78, -0.35]], ampl: 1 },
  abfang: { duese: [[0, 0.95, -2.6]], tier: [1.36, -0.55, 0.6], ampl: 1.15 },
  raketer: { duese: [[-0.52, 1.56, -1.8], [0.52, 1.56, -1.8]], tier: [1.42, -0.1, 0.8], ampl: 0.8 },
  kraehe: { duese: [[-0.3, 0.95, -1.6], [0.3, 0.95, -1.6]], tier: [1.5, -0.4, 0.8], ampl: 0.85 },
  frachter: { prop: [[-1.5, 1.85, 1.52, 1.25], [1.5, 1.85, 1.52, 1.25]], tier: [2.1, -0.4, 1], ampl: 0.5 },
};
/** Anbauteile je Volk: Breite, Länge, Höhe über Grund */
const ANBAU: Partial<Record<UnitKind, [number, number, number]>> = { laster: [2.1, 4.1, 0.98], lkw: [2.1, 4.5, 0.98], spaeher: [1.75, 3.05, 0.82], panzer: [2.75, 3.9, 0.78], haubitze: [2.6, 4.0, 0.8], bastion: [4.4, 5.5, 1.05], moerser: [1.8, 3.5, 0.78], stoerer: [2.0, 4.2, 0.98], flak: [2.45, 3.6, 0.78], bauwagen: [2.55, 3.7, 0.86], belagerer: [2.7, 5.0, 1.0], werfer: [2.05, 4.6, 0.95], bohrer: [3.6, 4.0, 0.95], flakburg: [2.95, 4.2, 1.5], schlacke: [2.5, 4.0, 0.95], geleit: [2.1, 3.9, 0.98], jaeger: [2.72, 3.9, 0.76], werkstatt: [2.0, 4.2, 0.98] };

/** Trupps: Stärke, Teil je Mann, Aufstellung (seitlich, vor). Verluste trifft es von hinten nach vorn. */
interface Trupp { wer: PartName[]; platz: [number, number][]; arms: number; mz: [number, number, number] }
const TRUPP: Partial<Record<UnitKind, Trupp>> = {
  schuetzen: { wer: ['schuetze', 'schuetze', 'schuetze', 'schuetze'], platz: [[-0.4, 0.78], [0.86, 0.42], [-1.05, -0.4], [0.3, -0.85]], arms: -0.62, mz: [0.1, 1.05, 1.34] },
  raketen: { wer: ['raketner', 'raketner', 'schuetze'], platz: [[-0.68, 0.46], [0.8, 0.2], [-0.05, -0.92]], arms: 0.3, mz: [0.22, 1.0, 1.52] },
  scharf: { wer: ['scharf', 'scharf'], platz: [[-0.5, 0.35], [0.55, -0.35]], arms: -0.5, mz: [0.1, 1.95, 1.34] },
  sturm: { wer: ['stuermer', 'stuermer', 'stuermer', 'stuermer', 'stuermer'], platz: [[0, 0.95], [-0.95, 0.35], [0.95, 0.3], [-0.55, -0.75], [0.6, -0.8]], arms: -0.45, mz: [0.1, 0.95, 1.34] },
  saboteure: { wer: ['saboteur', 'saboteur', 'saboteur'], platz: [[0, 0.8], [-0.85, -0.3], [0.85, -0.4]], arms: -0.75, mz: [0.1, 0.95, 1.34] },
  sanitaeter: { wer: ['sani', 'sani'], platz: [[-0.5, 0.35], [0.52, -0.3]], arms: -0.2, mz: [0, 0, 0] },
  brand: { wer: ['flammer', 'flammer', 'flammer'], platz: [[0, 0.8], [-0.9, -0.3], [0.9, -0.4]], arms: -0.35, mz: [0.1, 1.3, 1.24] },
  soeldner: { wer: ['soeldner', 'soeldner', 'soeldner', 'soeldner'], platz: [[-0.55, 0.85], [0.95, 0.5], [-1.0, -0.5], [0.45, -0.95]], arms: -0.55, mz: [0.1, 1.05, 1.34] },
  elite: { wer: ['elite', 'elite', 'elite', 'elite'], platz: [[0, 0.95], [-0.95, 0.2], [0.95, 0.15], [0, -0.9]], arms: -0.5, mz: [0.1, 1.28, 1.34] },
  besatzung: { wer: ['pionier', 'pionier'], platz: [[-0.42, 0.25], [0.45, -0.25]], arms: -0.5, mz: [0.1, 0.8, 1.34] },
  makler: { wer: ['saboteur'], platz: [[0, 0]], arms: -0.2, mz: [0, 0, 0] },
  kumpel: { wer: Array<PartName>(8).fill('pionier'), platz: [[0.1, 1.15], [-0.95, 0.75], [1.05, 0.6], [-0.2, 0.2], [-1.25, -0.3], [0.95, -0.4], [-0.5, -1.0], [0.45, -1.2]], arms: -0.35, mz: [0.2, 0.7, 1.5] },
  schild: { wer: ['soeldner', 'soeldner', 'soeldner', 'soeldner'], platz: [[-0.85, 0.5], [0, 0.72], [0.85, 0.5], [0.05, -0.65]], arms: -0.4, mz: [0.2, 0.8, 1.34] },
  schuetzin: { wer: ['scharf'], platz: [[0, 0]], arms: -0.5, mz: [0.1, 1.9, 1.5] },
  sprengmeister: { wer: ['stuermer'], platz: [[0, 0]], arms: -0.45, mz: [0.1, 1.15, 1.5] },
  agentin: { wer: ['saboteur'], platz: [[0, 0]], arms: -0.2, mz: [0, 0, 0] },
  pioniere: { wer: ['pionier', 'pionier', 'pionier'], platz: [[-0.72, 0.38], [0.74, 0.46], [0.02, -0.8]], arms: -0.35, mz: [0, 0, 0] },
};
/** Zierrat je Volk rund um die Gebäudeplatten */
const FRACHT: Record<NonNullable<Entity['last']>, PartName> = { luefter: 'gluefter', verwundete: 'plane', geld: 'geldkiste' };
const ZIER: Record<FactionId, PartName> = { halmark: 'zierH', varnholt: 'zierV', thalvor: 'zierT' };
/** runde oder felsige Gebäude, an die der eckige Zierrat nicht passt */
const OHNE_ZIER: ReadonlySet<Kind> = new Set<Kind>(['turm', 'flakturm', 'attrappe', 'bunker', 'minen', 'stollen']);
/** Gebäude mit drehbarem Geschütz */
const GESCHUETZE: ReadonlySet<Kind> = new Set<Kind>(['turm', 'flakturm', 'attrappe']);
/** Mündung des Geschützturms: Vorlauf und Höhe */
const TURM_MZ: [number, number] = [2.9, 2.58];

interface Vis {
  phase: number; speed: number; recoil: number; aim: number; nx: number; nz: number; y: number; stamp: number; spin: number; turn: number; lh: number; smoke: number; step: number; cargo: number; born: boolean;
  /** Trupp: sichtbare Männer (-1 = noch nicht gezeichnet), Blickrichtung, Haltung, letzter Schütze */
  men: number; face: number; kneel: number; up: number; gun: number; x: number; z: number; nick: number; open: number;
  /** Baustelle: zuletzt gesehener Fortschritt und Sekunden, die noch als Arbeit gelten; Baufahrzeug: wie weit der Ausleger im Einsatz ist */
  prog: number; busy: number; work: number;
  /** Federung der Wanne nach Schuss und Druckwelle: Nicken, Wanken und deren Tempo; spur: Strecke seit dem letzten Abdruck */
  fa: number; fav: number; fb: number; fbv: number; spur: number;
  /** Farbe und Bauart, siehe Army.art */
  farb: number;
  /** Volk, nach dessen Bauart es aussieht; ein übernommener Panzer behält sie, obwohl er die Farbe wechselt */
  bau: FactionId;
  /** geladene Modelle: Einschlag der Räder, letzter Stand von turn, Ausfahren von Arm, Stütze oder Tor 0..1, Laufzeit der Bewegungen */
  lenk: number; turnAlt: number; aus: number; lauf: number;
}
/** Höhe der Aufsätze über dem Boden: Beim Bauen rutscht jedes Modell auf den Boden */
const SITZ: Partial<Record<AufsatzId, number>> = { flakkranz: 2.97, scharten: 2.18, signalhorn: 3.44, geschuetzkorb: 0.69, panzerwanne: 0.27 };
const HILF = new THREE.Matrix4();
/** Ausschlag der Wanne beim eigenen Schuss */
const FEDER: Partial<Record<Kind, number>> = { zwilling: 0.075, flicken: 0.075, rollbunker: 0.01, lanze: 0.12, panzer: 0.075, bastion: 0.07, haubitze: 0.11, moerser: 0.08, flak: 0.014, geleit: 0.018, spaeher: 0.02, krad: 0.015, jaeger: 0.1, belagerer: 0.13, werfer: 0.03, flakburg: 0.008, schlacke: 0.06 };
/** Waffen, die Hülsen auswerfen, mit deren Größe */
const HUELSE: Partial<Record<Kind, number>> = { rollbunker: 0.075, habicht: 0.1, hornisse: 0.05, schild: 0.055, schuetzen: 0.055, spaeher: 0.075, sturm: 0.055, scharf: 0.07, geleit: 0.1, flak: 0.1, haubitze: 0.2, soeldner: 0.055, elite: 0.055, flakburg: 0.13, besatzung: 0.05, krad: 0.075, schuetzin: 0.08, sprengmeister: 0.065 };
/** Umfallende Soldaten: x y z Blick Seite Teil Alter Richtung */
/** So viele Taschenlampen leuchten höchstens in einem Bild */
const LAMPEN = 40;
/** Sekunden am Fallschirm */
const SPRUNG = 2.4;
const FMAX = 64, FF = 8;
/** Flugzeit abgesprengter Teile am Wrack */
const WURF = 1;
/** Flugzeit eines abgesprengten Turms und wie lange ein Wrack sichtbar brennt */
const TURMFLUG = 1.5, BRAND = 28;
/** Bei zwei von drei Wracks reißt es den Turm ab */
const turmAb = (w: Wreck): boolean => w.id % 3 !== 1 && w.kind in WAGEN;

const E = new THREE.Matrix4(), L = new THREE.Matrix4(), W = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const WHITE = [1, 1, 1];
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrap = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));

/** Bauteile mit eigener Bewegung im Shader oder in Einheitsmaßen: immer ganz */
const GANZ: ReadonlySet<string> = new Set(['kette', 'ausleger', 'geruest', 'rohr', 'geschoss', 'rakete', 'truemmer']);

export class Army {
  readonly group = new THREE.Group();
  readonly tints: number[][];
  /** Bedarf an Scheinwerfern aus Tageszeit und Wetter, 0..1; setzt der Renderer vor jedem Bild */
  bedarf = 0;
  private readonly leuchtet = [0, 0, 0];
  private jetzt = 0;
  readonly parts = {} as Record<PartName, Batch>;
  private readonly vis = new Map<number, Vis>();
  private stamp = 0;
  private readonly ghosts = {} as Record<BuildingKind, THREE.Group>;
  private readonly ghostMat = ghostMaterial();
  private readonly depth = soldatDepth();
  private readonly bau = bauDepth();
  private readonly fallen = new Float32Array(FMAX * FF);
  private fn = 0;
  /** Maßstab der Soldaten; kleine Bildschirme, weit weg: etwas größer, damit Waffen erkennbar bleiben */
  mann = MANN;
  /** Strichstärke der Bodenringe, wächst mit dem Abstand der Kamera */
  strich = 1;
  /** Farben ohne Volkskennung, für Bodenmarken */
  readonly farbe: number[][];
  /** wie weit die Superwaffe je Seite geladen ist, 0..1; pausiert = steht still */
  private readonly ladung: [number, number] = [0, 0];
  private readonly steht: [boolean, boolean] = [false, false];
  private aimC = new THREE.Color(); private aimS = '';

  /** Volk je Eintrag in farbe und tints: erst die zwei Seiten, dann alle Völker für Einheiten mit fremder Tracht */
  private readonly volk: readonly FactionId[];
  private art(e: Entity): number { return e.tracht ? 2 + VOELKER.indexOf(e.tracht) : e.look ?? e.side; }
  private bauart(e: Entity): FactionId { return e.tracht ?? (e.look !== null ? this.volk[e.look]! : e.volk ?? this.volk[e.side]!); }
  /** Farbe eines eben gestorbenen Objekts, sonst die seiner Seite */
  farbVon(id: number, side: number): number { return this.vis.get(id)?.farb ?? side; }

  /** Modelle, die noch laden: solange stehen dort Baukastenteile */
  get offen(): number { return this.modelle.offen; }
  private zuerst: [FactionId, Kind][] = [];
  /** Lädt zuerst, was beim Start im Bild steht, danach, was die eigene und die andere Seite meist früh brauchen */
  anfang(state: GameState): void {
    for (const e of state.entities.values()) if (e.side === ich) { const v = this.bauart(e); this.modelle.holen(v, e.kind); this.zuerst.push([v, e.kind]); }
    for (const f of [state.factions[ich], state.factions[gegner]]) for (const k of ['kommando', 'bauwagen', 'laster', 'kraftwerk', 'salzwerk', 'kaserne', 'schuetzen', 'panzer'] as const) this.modelle.holen(f, k);
  }
  /** false, solange eigene Einheiten und Gebäude vom Start noch laden */
  get bereit(): boolean { return this.zuerst.every(([v, k]) => !this.modelle.laedt(v, k)); }
  constructor(mat: THREE.Material, soldat: THREE.Material, private readonly modelle: Modelle, seiten: readonly FactionId[], private readonly dec: Decals, private readonly bars: Bars, private readonly fx: Effects, private readonly ground: Ground) {
    const volk = (this.volk = [...seiten, ...VOELKER]);
    this.farbe = volk.map((f) => { const k = new THREE.Color(FACTIONS[f].color); return [k.r, k.g, k.b]; });
    // Varnholts Rot wird am Modell tiefer, sonst verschwimmt es mit dem Sand
    this.tints = this.farbe.map((c, i) => { const v = volk[i]!, d = v === 'varnholt'; return [Math.min(c[0]!, 0.98) + VOLK[v], c[1]! * (d ? 0.42 : 1), c[2]! * (d ? 0.4 : 1)]; });
    this.group.add(modelle.group);
    const geos = buildParts();
    for (const k of Object.keys(geos) as PartName[]) {
      const s = SOLDATEN.includes(k);
      this.parts[k] = new Batch(geos[k], s ? soldat : mat, CAP[k], !NOSHADOW.includes(k), s ? this.depth : ROHBAU.includes(k) || k === 'ausleger' ? this.bau : undefined, s);
      this.parts[k].mesh.name = k; this.group.add(this.parts[k].mesh);
    }
    for (const k of Object.keys(BUILDINGS) as BuildingKind[]) {
      if (k === 'haus') continue; // zeichnet stadt.ts
      const g = new THREE.Group(); g.visible = false;
      g.add(new THREE.Mesh(this.ghostGeo(teil(k)), this.ghostMat));
      for (const [p, x, y, z, sx, sy, sz] of EXTRA[k]) { const m = new THREE.Mesh(this.ghostGeo(p), this.ghostMat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); }
      g.renderOrder = 4; this.ghosts[k] = g; this.group.add(g);
    }
  }

  private feinheit = -1;
  /** Bauteile unter dieser Größe in Metern nicht zeichnen; Soldaten behalten mehr, an ihnen erkennt man die Waffe */
  fein(mass: number): void {
    const m = Math.round(mass * 50) / 50; if (m === this.feinheit) return;
    this.feinheit = m;
    for (const k in this.parts) if (!GANZ.has(k)) this.parts[k as PartName].fein(SOLDATEN.includes(k as PartName) ? m * 0.4 : m);
  }

  /** gleiche Puffer, aber ohne Instanzattribut */
  private ghostGeo(k: PartName): THREE.BufferGeometry {
    const s = this.parts[k].geo, g = new THREE.BufferGeometry();
    for (const n of ['position', 'normal', 'color']) g.setAttribute(n, s.getAttribute(n));
    return g;
  }

  /** lokale Transformation an die Einheit hängen und einreihen */
  put(part: PartName, tint: number[], glow: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): void {
    if (this.modell && !BLEIBT.has(part)) return;
    L.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
    this.parts[part].push(W.multiplyMatrices(E, L), tint, glow);
  }

  /** geladenes Modell der Einheit, die gerade gezeichnet wird; put() lässt deren Baukastenteile dann weg */
  private modell: Modell | null = null;
  private setz(m: Modell, tint: number[], glow: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): void {
    L.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz, 'YXZ')), S.setScalar(1));
    m.push(this.feinheit > GROB, W.multiplyMatrices(E, L), tint, glow);
  }

  private getVis(e: Entity): Vis {
    let v = this.vis.get(e.id);
    if (!v) {
      v = { phase: (e.id * 0.37) % 1, speed: 0, recoil: 0, aim: e.aim, nx: 0, nz: 0, y: NaN, stamp: 0, spin: (e.id * 1.7) % 6.28, turn: 0, lh: e.heading, smoke: 0, step: 0, cargo: e.cargo, born: false,
        men: -1, face: e.heading, kneel: 0, up: 0, gun: 0, x: e.x, z: e.z, nick: 0, open: 0, prog: -1, busy: 0, work: 0, fa: 0, fav: 0, fb: 0, fbv: 0, spur: 0, farb: this.art(e), bau: this.bauart(e), lenk: 0, turnAlt: 0, aus: 0, lauf: e.id * 1.3 };
      this.vis.set(e.id, v);
      if (e.isBuilding) this.ground.clear(e.x, e.z, DIM[e.kind as BuildingKind].w * 0.62 * breit(e.kind));
    }
    return v;
  }

  shotFrom(id: number, kind: Kind, x: number, z: number, tx: number, tz: number, state: GameState, seen: boolean, ziel = 0, hart = false): void {
    if (id < 0) { const q = this.beischuss(-id, tx, tz); if (q) this.fx.shot(kind, q[0], q[1], q[2], tx, heightAt(state.map, tx, tz) + 0.9 + ziel, tz, seen, hart); return; }
    const v = this.vis.get(id), d = Math.hypot(tx - x, tz - z) || 1, dx = (tx - x) / d, dz = (tz - z) / d, base = v && !Number.isNaN(v.y) ? v.y : heightAt(state.map, x, z);
    let side = 0, fwd = TURM_MZ[0], up = TURM_MZ[1];
    const t = TRUPP[kind as UnitKind], w = WAGEN[kind as UnitKind];
    if (v) v.recoil = 1;
    const fe = FEDER[kind];
    if (v && fe) { const a = Math.atan2(dx, dz) - v.lh; v.fav -= Math.cos(a) * fe * 20; v.fbv += Math.sin(a) * fe * 20; }
    if (t && !v && this.laedt(id, x, z, state)) { fwd = 1.0 * WAGEN_MASS; up = 2.75 * WAGEN_MASS; side = ((this.reihe = (this.reihe + 1) % 3) * 0.5 - 0.5) * WAGEN_MASS; } // von der Ladefläche eines Lkw
    if (t && v) {
      // reihum schießt ein anderer Mann, bei den Raketentrupps nur, wer ein Rohr trägt
      const n = Math.min(Math.max(v.men, 1), kind === 'raketen' ? 2 : 5); v.gun = (v.gun + 1) % n;
      const p = t.platz[v.gun]!, M = this.mann, c = Math.cos(v.face), s = Math.sin(v.face);
      x += (p[0] * c + p[1] * s) * REIHE; z += (p[1] * c - p[0] * s) * REIHE;
      const lie = kind === 'scharf' && v.gun === 0 ? v.kneel : 0;
      side = t.mz[0] * M; fwd = t.mz[1] * M; up = (t.mz[2] - (lie ? 1.1 * lie : v.gun < 2 ? 0.43 * v.kneel : 0)) * M;
    } else if (kind === 'flak' && v) { v.gun = (v.gun + 1) % 2; side = v.gun ? 0.82 : -0.82; fwd = 2.2; up = 1.67 + 1.9 * Math.sin(v.up); }
    else if (kind === 'heli' && v) { v.gun = (v.gun + 1) % 2; side = v.gun ? 1 : -1; fwd = 0.8; up = 0.72; }
    else if (kind === 'jet' && v) { v.gun = (v.gun + 1) % 2; side = v.gun ? 1.15 : -1.15; fwd = 0.6; up = 0.7; }
    else if (kind === 'raketer' && v) { v.gun = (v.gun + 1) % 4; side = [1, -1, 1.55, -1.55][v.gun]!; fwd = 0.8; up = 0.62; }
    else if (kind === 'abfang') { side = v && (v.gun = (v.gun + 1) % 2) ? 0.32 : -0.32; fwd = 1.4; up = 0.92; }
    else if (kind === 'transport' && v) { const a = Math.atan2(dx, dz) - v.lh; side = 0; fwd = 1.4; x += Math.sin(v.lh) * 1.45 * Math.abs(Math.sin(a)); z += Math.cos(v.lh) * 1.45 * Math.abs(Math.sin(a)); up = 1.1; }
    else if (kind === 'werfer' && v) { v.gun = (v.gun + 1) % 8; side = -0.69 + (v.gun % 4) * 0.46; fwd = 0.9; up = 1.28 + 0.55 + 1.9 * Math.sin(v.up); }
    else if (kind === 'flakburg' && v) { v.gun = (v.gun + 1) % 4; side = BURG[v.gun]!; fwd = 2.6 * Math.cos(v.up); up = 2.6 + 2.8 * Math.sin(v.up); }
    else if (kind === 'schlacke') { fwd = 0.2; up = 3.1; }
    else if (w) { const g = w.gun, p = kind === 'haubitze' ? 0.5 : kind === 'belagerer' ? 0.62 : g[4]; fwd = w.tz + g[1] + g[3] * Math.cos(p); up = w.ty + g[0] + g[3] * Math.sin(p); }
    else if (kind === 'spaeher' || kind === 'krad' || kind === 'rollbunker') { fwd = 0.95; up = 1.68; } else if (kind === 'rausch') { fwd = 1.2; up = 2.3; } else if (kind === 'lanze') { fwd = 0.6; up = 2.8; } else if (kind === 'habicht' && v) { v.gun = (v.gun + 1) % 2; side = v.gun ? 0.9 : -0.9; fwd = 1.6; up = 0.7; } else if (kind === 'hornisse' && v) { v.gun = (v.gun + 1) % 2; side = v.gun ? 0.3 : -0.3; fwd = 0.7; up = 0.4; } else if (kind === 'kraehe' && v) { v.gun = (v.gun + 1) % 2; side = v.gun ? 0.3 : -0.3; fwd = 0.2; up = 0.6; } else if (kind === 'jaeger') { fwd = 4.1; up = 1.25; }
    else if (kind === 'moerser') { fwd = -0.15; up = 2.75; } else if (kind === 'geleit') { fwd = 2.0; up = 2.05; }
    const m = v ? this.modelle.holen(v.bau, kind) : null;
    if (v && m && m.k.mund.length) {
      if (kind === 'bastion' || kind === 'flakturm') v.gun = (v.gun + 1) % m.k.mund.length;
      const fest = kind === 'belagerer' || kind === 'werfer', p = m.mund(v.gun, fest ? 0 : Math.atan2(dx, dz) - v.lh, kind === 'flak' || kind === 'flakburg' || kind === 'flakturm' || kind === 'haubitze' ? v.up : 0.02);
      if (fest) { side = p[0]; fwd = p[2] * 0.8; up = p[1] + Math.max(p[2], 1) * 0.55; }
      else { const c = Math.cos(v.lh), s = Math.sin(v.lh), wx = p[0] * c + p[2] * s, wz = p[2] * c - p[0] * s; fwd = wx * dx + wz * dz; side = wx * dz - wz * dx; up = p[1]; }
    }
    if (!t) { const k = breit(kind); side *= k; fwd *= k; up *= hoch(kind); }
    this.fx.shot(kind, x + dx * fwd + dz * side, base + up, z + dz * fwd - dx * side, tx, heightAt(state.map, tx, tz) + 0.9 + ziel, tz, seen, hart);
    const hu = HUELSE[kind]; if (seen && hu) this.fx.huelse(x + dx * fwd * 0.35 + dz * side, base + up - 0.1, z + dz * fwd * 0.35 - dx * side, dx, dz, hu);
  }
  private reihe = 0;
  /** Steht der Schütze nicht selbst auf der Karte, sondern auf der Ladefläche eines Lkw an dieser Stelle? */
  private laedt(id: number, x: number, z: number, state: GameState): boolean {
    if (state.entities.has(id)) return false;
    for (const e of state.entities.values()) if (e.kind === 'lkw' && e.aboard && Math.abs(e.x - x) < 1.6 && Math.abs(e.z - z) < 1.6) { const v = this.vis.get(e.id); if (v) v.recoil = 1; return true; }
    return false;
  }
  /** Druckwelle: Fahrzeuge in der Nähe wanken vom Einschlag weg */
  stoss(x: number, z: number, s: number): void {
    const r = 3 + s * 2.4;
    for (const v of this.vis.values()) {
      if (v.men >= 0 || v.prog >= 0) continue;
      const dx = v.x - x, dz = v.z - z, d = Math.hypot(dx, dz); if (d > r) continue;
      const k = ((1 - d / r) * Math.min(s, 2) * 1.3) / Math.max(d, 0.5), c = Math.cos(v.lh), q = Math.sin(v.lh);
      v.fav += (dx * q + dz * c) * k; v.fbv -= (dx * c - dz * q) * k;
    }
  }

  private fall(x: number, y: number, z: number, face: number, side: number, part: number): void {
    const i = this.fn < FMAX ? this.fn++ : Math.floor(Math.random() * FMAX), o = i * FF, f = this.fallen;
    f[o] = x; f[o + 1] = y; f[o + 2] = z; f[o + 3] = face; f[o + 4] = side; f[o + 5] = part; f[o + 6] = Math.random() * -0.12; f[o + 7] = Math.random() < 0.6 ? -1 : 1;
  }
  /** der Trupp ist aufgerieben: wer noch steht, fällt */
  wipe(id: number, kind: Kind, side: number): void {
    const v = this.vis.get(id), t = TRUPP[kind as UnitKind]; if (!v || !t) return;
    for (let i = 0; i < v.men; i++) this.drop(v, t, i, v.farb ?? side, kind as UnitKind);
    v.men = 0;
  }
  private drop(v: Vis, t: Trupp, i: number, side: number, kind: UnitKind): void {
    const p = t.platz[i]!, c = Math.cos(v.face), s = Math.sin(v.face);
    this.fall(v.x + (p[0] * c + p[1] * s) * REIHE, v.y, v.z + (p[1] * c - p[0] * s) * REIHE, v.face + (Math.random() - 0.5), side, this.modelle.holen(v.bau, kind) ? NEU + NEUE.indexOf(kind) + NEUE.length * VOELKER.indexOf(v.bau) : SOLDATEN.indexOf(t.wer[i]!));
  }
  private drawFallen(dt: number, map: GameState['map']): void {
    const f = this.fallen;
    for (let i = 0; i < this.fn; i++) {
      const o = i * FF, age = (f[o + 6]! += dt);
      if (age > 2.4) { this.fn--; f.copyWithin(o, this.fn * FF, this.fn * FF + FF); i--; continue; }
      const k = clamp(age / 0.5, 0, 1), y = heightAt(map, f[o]!, f[o + 2]!) + 0.12 * k;
      E.makeTranslation(f[o]!, y, f[o + 2]!);
      if (f[o + 5]! >= NEU) {
        const nr = f[o + 5]! - NEU, m = this.modelle.holen(VOELKER[Math.floor(nr / NEUE.length)]!, NEUE[nr % NEUE.length]!); if (!m) continue;
        m.h.zeile = m.zeile('death', age / Math.min(m.dauer('death'), 1.6));
        m.push(this.feinheit > GROB, L.compose(P.set(f[o]!, heightAt(map, f[o]!, f[o + 2]!), f[o + 2]!), Q.setFromAxisAngle(UP, f[o + 3]!), S.setScalar(this.mann)), this.tints[f[o + 4]!]!, clamp((2.4 - age) / 0.9, 0, 0.998)); continue;
      }
      const part = this.parts[SOLDATEN[f[o + 5]!]!];
      L.compose(P.set(0, 0, 0), Q.setFromEuler(EU.set(k * k * 1.5 * f[o + 7]!, f[o + 3]!, k * 0.25, 'YXZ')), S.setScalar(this.mann));
      if (part.push(W.multiplyMatrices(E, L), this.tints[f[o + 4]!]!, clamp((2.4 - age) / 0.9, 0, 0.998))) part.setPose(0.1, 0.35 * k, 0.12 * k, -1.1 * k, 0, 0, -0.2 * k * f[o + 7]!);
    }
  }

  draw(state: GameState, view: ViewState, alpha: number, dt: number, real: number, time: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    this.uhr = time; this.lampenN = 0;
    const szene = !!state.mission?.szene, wache = !szene && state.mission?.wache && !state.mission.wache.alarm ? state.mission.wache : null;
    const { map } = state, stamp = ++this.stamp; this.jetzt = state.time + (alpha - 1) * TICK;
    this.dec.drawBoden(dt, vx0, vx1, vz0, vz1);
    const lack0 = stromlos(state, ich), lack1 = stromlos(state, gegner);
    for (const s of [0, 1] as const) for (const p of state.players[s].powers) if (POWERS[p.id].site) { this.ladung[s] = p.locked ? 0 : 1 - p.ready / (p.span ?? POWERS[p.id].cooldown); this.steht[s] = !!p.paused; }
    for (const wahr of state.entities.values()) {
      const e = schein(wahr), v = this.getVis(e); v.stamp = stamp;
      const x = e.px + (e.x - e.px) * alpha, z = e.pz + (e.z - e.pz) * alpha;
      const fog = szene ? 2 : state.fog[tileIndex(map, x, z)]!; // Zwischensequenzen zeigen alles im Bild
      v.recoil = Math.max(v.recoil - dt * (e.kind === 'belagerer' ? 1.1 : e.kind === 'haubitze' ? 2 : e.kind === 'lanze' ? 0.072 : 5), 0);
      // Eigenes schon laden, bevor es ins Bild kommt oder das Tor verlässt
      if (e.side === ich) { this.modelle.holen(this.bauart(e), e.kind); if (e.queue.length) this.modelle.holen(this.volk[ich]!, e.queue[0]!.kind); }
      if (wahr.side === gegner && (e.hidden || (e.isBuilding ? fog < 1 : fog !== 2))) { v.men = -1; continue; }
      const w = e.isBuilding ? 9 : 3;
      if (x < vx0 - w || x > vx1 + w || z < vz0 - w || z > vz1 + w) { v.men = -1; continue; }
      const oben = e.kind in TRUPP ? 0.55 + 1.95 * this.mann : TOP[e.kind] * hoch(e.kind), farb = (v.farb = this.art(e)), bau = (v.bau = this.bauart(e)), freund = e.look ?? e.side, tint = this.tints[farb]!, lack = e.jammed || e.kind === 'attrappe' || (e.side === ich ? lack0 : lack1);
      const sel = !szene && view.selected.has(e.id), hov = !szene && view.hoverId === e.id, frac = Math.max(e.hp / e.maxHp, 0), live = fog === 2 || wahr.side === ich;
      // Ohne eigene Wahl stehen Gebäude zum Betrachter: Tore und Turbinen bleiben lesbar. Gedreht wird in Viertelschritten, passend zum Raster
      const heading = e.isBuilding ? dirAngle(e.dir) : e.pheading + wrap(e.heading - e.pheading) * alpha;
      v.aim += wrap(e.aim - v.aim) * Math.min(dt * 9, 1);
      const gy = heightAt(map, x, z);
      let y = gy;
      this.modell = this.modelle.holen(bau, e.kind);
      if (e.isBuilding) { y = this.building(e, v, x, z, gy, heading, tint, lack, dt, time, live); if (e.kind === 'stollen' && state.mission?.grube) this.schacht(state.mission.grube, e, v, x, gy, z, heading, tint, dt, time); }
      else y = this.unit(e, v, x, z, gy, heading, this.mitLicht(tint, lichtVon(e, state, this.bedarf)), dt, time, state);
      if (this.modell) {
        if (e.isBuilding) this.hausModell(e, v, heading, tint, lack, dt, time);
        else if (!(e.kind in TRUPP)) this.wagenModell(e, v, heading, this.mitLicht(tint, lichtVon(e, state, this.bedarf)), dt, time);
        this.modell = null;
      }
      if (e.aufsatz) this.aufsatz(e, v, tint, dt, time, live);
      v.y = y;
      if (e.jammed && live) this.stoerung(e, x, y, z, dt, time);
      if (e.hidden) this.dec.put(SHAPE.tarn, x, gy + 0.1, z, umfang(e.kind, e.radius) * 1.5 + 0.2, time * 0.15, v.nx, v.nz, 0.75, 0.95, 1, 0.75);
      // Rauch und Feuer bei schweren Schäden
      if (frac < 0.4 && live && e.progress >= 1 && !(e.kind in TRUPP)) {
        v.smoke += dt * (e.isBuilding ? 9 : 5) * (1.3 - frac);
        while (v.smoke > 1) {
          v.smoke -= 1;
          const r = e.isBuilding ? umfang(e.kind, e.radius) * 0.5 : 0.25, ox = x + (Math.random() - 0.5) * 2 * r, oz = z + (Math.random() - 0.5) * 2 * r, oy = y + oben * (e.isBuilding ? 0.5 : 0.6);
          this.fx.smoke(ox, oy, oz, e.isBuilding ? 1.9 : 0.8, 0.8);
          if (frac < 0.25 || e.isBuilding) this.fx.fire(ox, oy - 0.2, oz, e.isBuilding ? 1.0 : 0.42);
        }
      }
      if (wache && e.side === gegner && !e.isBuilding && UNITS[e.kind as UnitKind].weapon && e.progress >= 1) {
        const k = Math.min(wache.stand * 1.15, 1), g = 0.78 * (1 - k) * (1 - k) + 0.05;
        this.circle(x, z, wache.r, time * 3, 1, g, 0.12 * (1 - k), 0.5 + 0.45 * k, 0.5);
        this.dec.onGround(SHAPE.disc, x, z, wache.r, 0, 1, g, 0.05, 0.06 + 0.07 * k);
      }
      if (sel || hov) {
        const k = freund === ich ? 1 : 0, a = sel ? 1 : 0.55, r = umfang(e.kind, e.radius) * (e.isBuilding ? 1.32 : 1.35) + 0.25 + (sel ? 0 : 0.1);
        this.dec.put(SHAPE.ring, x, gy + (e.isBuilding ? 0.35 : 0.1), z, r, time * 0.25, e.isBuilding ? 0 : v.nx, e.isBuilding ? 0 : v.nz, k ? 0.55 : 1, k ? 1 : 0.25, k ? 0.86 : 0.12, a);
      }
      const building = e.progress < 1;
      if (e.rank) this.bars.rank(x, y + oben, z, e.kind === 'bastion' ? 54 : e.kind in TRUPP ? 28 : 36, e.rank);
      if (sel || hov || frac < 0.999 || building || e.seized > 0 || (e.aboard && e.side === ich)) {
        const q = e.queue[0];
        const second = building ? e.progress : e.seized > 0 ? e.seized : e.side === ich && q ? q.progress : e.aboard && e.side === ich ? e.aboard / e.seats : e.kind === 'laster' && !e.last && e.side === ich && (sel || hov) ? e.cargo / UNITS.laster.capacity! : -1;
        this.bars.put(x, y + (e.kind === 'haus' ? (state.houses.get(e.id)?.etagen ?? 2) * 2.2 + 2.5 : building ? Math.max(oben * 0.6, 3) : oben), z, e.isBuilding ? 58 : e.kind === 'bastion' ? 54 : e.kind in TRUPP ? 28 : 36, frac, second, e.isBuilding ? 8 : 4, freund === ich ? 0 : 1, e.kind === 'laster');
      }
      if (sel && e.rally && e.side === ich) this.rally(e, x, z, state, time, tint);
      if (sel && e.kind === 'flak') this.circle(x, z, UNITS.flak.weapon!.range, time, 0.55, 0.85, 1, 0.4);
      if (sel && e.kind === 'flakburg') this.circle(x, z, UNITS.flakburg.weapon!.range, time, 0.55, 0.85, 1, 0.4);
      if (sel && (e.kind === 'drohne' || e.kind === 'kundschafter')) this.circle(x, z, UNITS[e.kind].mark! * sonder(state, e.side).mark, time, 1, 0.8, 0.4, 0.45, 0.4);
      if (sel && e.kind === 'mast') this.circle(x, z, BUILDINGS.mast.stoer! * sonder(state, e.side).stoer, time, 0.72, 0.5, 1, 0.55);
      if (sel && e.kind === 'stoerer') { this.circle(x, z, UNITS.stoerer.jam!, time, 0.72, 0.5, 1, 0.55); if (!state.mission) this.circle(x, z, ABLENK_R, time, 0.4, 0.9, 1, 0.4); }
      if (sel && e.kind === 'flakturm') this.circle(x, z, BUILDINGS.flakturm.weapon!.range * boostOf('gebaeude', e.tier, this.volk[e.side]!).range, time, 0.55, 0.85, 1, 0.45);
      if (sel && e.aufsatz === 'signalhorn' && e.montage >= 1) this.circle(x, z, AUFSAETZE.signalhorn.horn!, time, 1, 0.75, 0.35, 0.5);
      if (sel && e.kind === 'turm') this.circle(x, z, BUILDINGS.turm.weapon!.range * FACTIONS[this.volk[e.side]!].turmRange * boostOf('gebaeude', e.tier, this.volk[e.side]!).range * (e.ausbau === 1 ? AUSBAU.turm!.range! : 1), time, 0.55, 1, 0.86, 0.5);
    }
    if (szene) this.bars.leeren();
    for (const [id, v] of this.vis) if (v.stamp !== stamp) { this.vis.delete(id); this.takt.delete(id); }
    this.drawFallen(dt, map);
    this.wracks(state, dt, time, vx0, vx1, vz0, vz1);
    this.eingaenge(state, vx0, vx1, vz0, vz1);
    if (!szene) this.ziele(state, time, vx0, vx1, vz0, vz1);

    for (const s of state.salts.values()) {
      if (s.amount <= 0 || state.fog[tileIndex(map, s.x, s.z)]! < 1) continue;
      if (s.x < vx0 - 4 || s.x > vx1 + 4 || s.z < vz0 - 4 || s.z > vz1 + 4) continue;
      const k = (0.38 + 0.5 * Math.sqrt(s.amount / s.max)) * Math.min(1.1, 0.55 + s.max / 2200), y = heightAt(map, s.x, s.z), pulse = 0.85 + 0.15 * Math.sin(time * 1.6 + s.id);
      L.compose(P.set(s.x, y - 0.05, s.z), Q.setFromEuler(EU.set(0, s.id * 2.4, 0, 'YXZ')), S.set(k, k, k));
      this.parts.salz.push(L, WHITE, pulse);
      const lit = state.fog[tileIndex(map, s.x, s.z)] === 2;
      if (lit) this.dec.onGround(SHAPE.glow, s.x, s.z, 3.6 * k, 0, 0.85, 0.78, 0.95, 0.2 * pulse);
      if (lit && Math.random() < real * 0.5) this.fx.part(s.x + (Math.random() - 0.5) * 2.4, y + 0.8 + Math.random() * 1.4 * k, s.z + (Math.random() - 0.5) * 2, 0, 0, 0, 0.5, 0.05, 0.24, 1, 0.95, 1, 0.9, 1, 0);
    }
    this.ghost(state, view, time);
    if (view.aim && !szene) this.zielen(view.aim, time);
    for (const k in this.parts) this.parts[k as PartName].flush();
    this.modelle.flush();
    this.bars.flush();
  }

  /** Farbe des Fahrzeugs samt Helligkeit seiner Scheinwerfer; gilt nur bis zum nächsten Aufruf */
  private mitLicht(tint: number[], an: number): number[] {
    if (an <= 0) return tint;
    const t = this.leuchtet; t[0] = tint[0]!; t[1] = tint[1]!; t[2] = Math.min(tint[2]!, 0.98) + 2 * Math.round(an * STUFEN_LICHT); return t;
  }

  /** Fahrzeug oder Fluggerät als geladenes Modell. E, Neigung, Rückstoß und Arbeitsstand hat unit() eben gesetzt */
  private wagenModell(e: Entity, v: Vis, heading: number, tint: number[], dt: number, time: number): void {
    const m = this.modell!, h = m.h, kind = e.kind as UnitKind, moving = v.speed > 0.4, near = Math.min(dt * 3, 1);
    if (UNITS[kind].armor === 'luft') { // Fahrwerk und Klappen folgen der Flughöhe
      h.zeile = m.zeile('takeoff', e.alt); h.zweite = v.spin;
      this.setz(m, tint, 1, 0, 0, 0, v.nz, 0, -v.nx); return;
    }
    const spur = m.k.mass[0] * 0.4, dt1 = Math.max(dt, 0.01), rec = v.recoil * v.recoil, w = WAGEN[kind], aim = wrap(v.aim - heading);
    v.lenk += ((moving ? clamp(((v.turn - v.turnAlt) / dt1) * 0.25, -0.45, 0.45) : 0) - v.lenk) * Math.min(dt * 8, 1); v.turnAlt = v.turn;
    h.links = m.strecke(v.spin - v.turn * spur); h.rechts = m.strecke(v.spin + v.turn * spur); h.lenk = v.lenk;
    const soll = kind === 'bauwagen' || kind === 'werkstatt' || kind === 'bohrer' ? v.work : kind === 'belagerer' ? (v.up - 0.14) / 0.48 : kind === 'haubitze' ? (v.up - 0.14) / 0.36 : kind === 'werfer' ? v.up / 0.62
      : kind === 'schlacke' ? rec : kind === 'laster' ? +(e.state === 'harvest' && !moving) : kind === 'stoerer' ? +!moving : kind === 'maulwurf' ? +moving : +(e.targetId !== null);
    v.aus = kind === 'laster' || kind === 'stoerer' || kind === 'flak' || kind === 'lanze' || kind === 'maulwurf' ? v.aus + (soll - v.aus) * near : clamp(soll, 0, 1);
    const a = v.aus; if (a > 0.1) v.lauf += dt;
    const wippe = 0.75 + 0.25 * Math.sin(v.lauf * 1.1);
    if (kind === 'bauwagen') h.zeile = a > 0.98 && m.hat('work_loop') ? m.schleife('work_loop', v.lauf) : m.zeile('deploy', a * (m.hat('work_loop') ? 1 : wippe));
    else if (kind === 'laster') h.zeile = m.hat('load') ? (a > 0.1 ? m.schleife('load', v.lauf) : 0) : m.hat('lid_open') ? m.zeile('lid_open', a) : m.zeile('deploy', a * wippe);
    else if (m.hat('deploy')) h.zeile = m.zeile('deploy', kind === 'werkstatt' ? a * wippe : a);
    if (kind === 'maulwurf') v.open = (v.open + dt * (0.5 + 5 * a)) % 6.2832;
    h.zweite = kind === 'bohrer' || kind === 'maulwurf' ? v.open : kind === 'bauwagen' ? v.lauf * 2 : (time * 1.8 + e.id) % 6.2832;
    h.turm = kind === 'jaeger' ? clamp(aim, -0.22, 0.22) : kind === 'werfer' ? aim * Math.min(v.up / 0.3, 1) : w ? aim + v.work * 0.42 * Math.sin(time * 0.37 + e.id * 2.3) * Math.sin(time * 0.11 + e.id) : aim;
    h.heben = kind === 'flak' || kind === 'flakburg' || kind === 'haubitze' ? v.up : 0.02;
    h.rueck = kind === 'laster' ? (e.last ? 0 : Math.min(v.cargo / UNITS.laster.capacity!, 1)) : kind === 'lanze' ? clamp(1 - v.recoil * 1.6, 0, 1) /* die Rakete ist weg und wird nachgeladen */ : rec * (w ? Math.min(w.kick, 0.8) : 0.3);
    const jig = Math.sin(time * 31 + e.id) * (moving ? 0.012 : 0.004) * (kind === 'bohrer' ? 1 + v.work * 3 : 1);
    const tief = kind === 'maulwurf' ? this.graben(a, m.k.hoch, moving, dt) : 0;
    this.setz(m, tint, 1, 0, jig - tief, kind === 'bohrer' ? v.work * 0.1 : 0, v.nick + v.fa, kind === 'belagerer' ? aim * a : 0, v.fb); // das Belagerungsgeschütz hat keinen Turm, es dreht sich ganz
  }

  /** Aufsatz auf dem Fahrzeug. Die Modelle sind in den Maßen ihres Fahrzeugs gebaut, SITZ hebt sie auf die richtige Höhe; die Drohnen kreisen über dem Panzer. */
  private aufsatz(e: Entity, v: Vis, tint: number[], dt: number, time: number, live: boolean): void {
    const id = e.aufsatz!, oben = TOP[e.kind] * hoch(e.kind);
    if (e.montage < 1) { if (live && Math.random() < dt * 6) this.fx.schweissen(v.x + (Math.random() - 0.5) * e.radius, (Number.isNaN(v.y) ? 0 : v.y) + oben * 0.75, v.z + (Math.random() - 0.5) * e.radius); return; }
    const drohne = id === 'flickdrohne' || id === 'schussdrohne', m = this.modelle.holen(drohne ? 'thalvor' : v.bau, drohne ? 'hornisse' : id), t = this.takt.get(e.id) ?? { aim: 0, rueck: 0, gun: 0, x: 0, y: 0, z: 0 };
    this.takt.set(e.id, t); t.rueck = Math.max(t.rueck - dt * 6, 0);
    if (!m) return;
    if (drohne) {
      const w = time * (id === 'flickdrohne' ? 0.9 : 0.5) + e.id, r = 1.3, flickt = id === 'flickdrohne' && e.hp < e.maxHp;
      t.x = Math.cos(w) * r; t.y = oben + 0.75 + 0.1 * Math.sin(time * 2.3 + e.id); t.z = Math.sin(w) * r;
      const blick = id === 'schussdrohne' && t.rueck > 0 ? t.aim - v.lh : -w;
      m.h.zweite = (time * 38) % 6.2832;
      L.compose(P.set(t.x, t.y, t.z), Q.setFromEuler(EU.set(0.12, blick, 0, 'YXZ')), S.setScalar(0.36));
      m.push(this.feinheit > GROB, W.multiplyMatrices(E, L), tint, 1);
      if (flickt && live && Math.random() < dt * 5) { P.set(t.x * 0.4, oben * 0.7, t.z * 0.4).applyMatrix4(E); this.fx.schweissen(P.x, P.y, P.z); }
      return;
    }
    if (id === 'flakkranz') { const ruht = t.rueck <= 0; m.h.turm = ruht ? Math.sin(time * 0.35 + e.id) * 0.5 : wrap(t.aim - v.lh); m.h.heben = ruht ? 0.3 : 0.6; }
    const luft = e.kind === 'transport';
    L.makeRotationFromEuler(EU.set(luft ? v.nz : v.nick + v.fa, 0, luft ? -v.nx : v.fb, 'YXZ')).multiply(HILF.makeTranslation(0, SITZ[id]!, 0));
    m.push(this.feinheit > GROB, W.multiplyMatrices(E, L), tint, 1);
  }
  private readonly takt = new Map<number, { aim: number; rueck: number; gun: number; x: number; y: number; z: number }>();
  /** Schuss der zweiten Waffe eines Aufsatzes: wohin sie zeigt und wo die Mündung sitzt */
  private beischuss(id: number, tx: number, tz: number): [number, number, number] | null {
    const v = this.vis.get(id), t = this.takt.get(id); if (!v || !t) return null;
    t.aim = Math.atan2(tx - v.x, tz - v.z); t.rueck = 1; t.gun ^= 1;
    const y = Number.isNaN(v.y) ? 0 : v.y, s = Math.sin(t.aim), c = Math.cos(t.aim), hoch = t.y || 4.2, vor = t.y ? 0.4 : 1.6, quer = (t.gun ? 0.4 : -0.4) * (t.y ? 0.3 : 1);
    const cs = Math.cos(v.lh), sn = Math.sin(v.lh), lz = t.y ? t.z : -1.37, lx = t.y ? t.x : 0.38;
    return [v.x + lx * cs + lz * sn + s * vor + c * quer, y + hoch, v.z + lz * cs - lx * sn + c * vor - s * quer];
  }

  /** Der Maulwurf sinkt beim Fahren ein, bis nur Rücken und Schnorchel herausschauen, und wirft Erde auf. Gibt die Tiefe zurück */
  private graben(a: number, hoch: number, moving: boolean, dt: number): number {
    if (moving) for (let i = 0; i < 3; i++) if (Math.random() < dt * 26 * a) {
      const w = (Math.random() - 0.5) * 2.4, l = 1.4 + Math.random() * 0.9; P.set(w, 0.1, l).applyMatrix4(E);
      this.fx.part(P.x, P.y, P.z, (Math.random() - 0.5) * 1.6, 1.4 + Math.random() * 1.6, (Math.random() - 0.5) * 1.6, 0.8, 0.16, 0.5 + Math.random() * 0.4, 0.17, 0.13, 0.1, 0.8, 0, -9);
    }
    return a * hoch * 0.52;
  }

  private readonly lampe: [number, number, number] = [0, 0, 0];
  /** Scheinwerfer eines Fahrzeugs: seitlicher Abstand, Höhe über dem Boden, Abstand nach vorn */
  lampen(e: Entity): readonly [number, number, number] {
    const v = this.vis.get(e.id), m = v ? this.modelle.holen(v.bau, e.kind) : null;
    const l = this.lampe, k = breit(e.kind), o = m?.lampen;
    l[0] = (o ? o[0] : e.radius * 0.45) * k; l[1] = (o ? o[1] : 0.75) * k; l[2] = (o ? o[2] : m ? m.k.mass[2] * 0.46 : e.radius) * k; return l;
  }

  /** Lampen des Gebäudes, das building() eben berechnet hat; unter null die Bauhöhe */
  private glut = 1;
  private hausModell(e: Entity, v: Vis, heading: number, tint: number[], lack: boolean, dt: number, time: number): void {
    const m = this.modell!, h = m.h, q = e.queue[0], kind = e.kind, fertig = e.progress >= 1;
    if (fertig && !lack) v.lauf += dt;
    const offen = !fertig ? 0 : kind === 'schwarmhof' ? +(this.ladung[e.side]! >= 1) : +(!!q && !lack && q.progress > 0.88);
    v.aus += (offen - v.aus) * Math.min(dt * 1.6, 1);
    h.zeile = m.schleife('idle_loop', v.lauf); h.zweite = m.zeile('open', v.aus);
    if (GESCHUETZE.has(kind) && fertig) {
      const rec = v.recoil * v.recoil;
      h.turm = wrap(v.aim - heading) + (e.targetId === null && !lack ? Math.sin(time * 0.4 + e.id) * 0.3 : 0); if (kind === 'flakturm') v.up += ((lack ? -0.1 : e.targetId === null ? 0.35 : 0.75) - v.up) * Math.min(dt * 4, 1); h.heben = kind === 'flakturm' ? v.up : lack ? -0.2 : 0.02; h.rueck = rec * 0.3;
      if (v.recoil > 0) v.spin = (v.spin + dt * 20) % 6.2832;
      if (!m.hat('open')) h.zweite = v.spin;
    }
    this.setz(m, tint, this.glut, 0, 0, 0);
    if (!fertig || kind === 'minen') return;
    // eine Fahne an der Ecke zeigt von weitem, wem das Gebäude gehört
    this.modell = null; const [bx, , bz] = m.k.mass; this.put('flagge', tint, this.glut, -bx * 0.5 - 0.1, 0, bz * 0.5 - 0.3, 0, Math.sin(time * 0.9 + e.id) * 0.18, 0, 0.75); this.modell = m;
  }

  private unit(e: Entity, v: Vis, x: number, z: number, gy: number, heading: number, tint: number[], dt: number, time: number, state: GameState): number {
    const map = state.map, kind = e.kind as UnitKind, trupp = TRUPP[kind];
    const y = gy;
    const raw = Math.min(Math.hypot(e.x - e.px, e.z - e.pz) / TICK, 16), was = v.speed;
    v.speed += (raw - v.speed) * Math.min(dt * 10, 1);
    const moving = v.speed > 0.4, sp = v.speed, r = e.radius;
    const s = Math.min(dt * 8, 1);
    v.x = x; v.z = z;
    if (trupp) { v.nx = v.nz = 0; this.trupp(e, v, trupp, x, z, heading, tint, dt, time, state, moving); this.staub(kind, v, x, z, gy, Math.sin(heading), Math.cos(heading), r, moving, sp, dt); return y; }

    if (UNITS[kind].armor === 'luft') return this.luft(e, v, x, z, gy, heading, tint, dt, time, state);

    const gx = (heightAt(map, x - r, z) - heightAt(map, x + r, z)) / (2 * r), gz = (heightAt(map, x, z - r) - heightAt(map, x, z + r)) / (2 * r);
    v.nx += (gx - v.nx) * s; v.nz += (gz - v.nz) * s;
    const gross = breit(kind), { fx, fz, rx, rz } = this.basis(x, y, z, heading, v.nx, v.nz, gross); // Richtungen in Metern des Modells
    this.staub(kind, v, x, z, gy, fx, fz, r, moving, sp, dt);

    const aim = wrap(v.aim - heading), rec = v.recoil * v.recoil, dh = wrap(heading - v.lh); v.lh = heading;
    v.spin = (v.spin + (sp / gross) * dt) % 1000; v.turn = (v.turn + clamp(dh, -0.3, 0.3)) % 1000;
    // Nicken beim Anfahren und Bremsen, Zittern des Motors
    v.nick += (clamp((v.speed - was) / Math.max(dt, 0.01) * -0.006, -0.06, 0.06) - v.nick) * Math.min(dt * 6, 1);
    const h = Math.min(dt, 0.033);
    v.fav += (-190 * v.fa - 7.5 * v.fav) * h; v.fa = clamp(v.fa + v.fav * h, -0.16, 0.16); v.fbv += (-190 * v.fb - 7.5 * v.fbv) * h; v.fb = clamp(v.fb + v.fbv * h, -0.14, 0.14);
    const nk = v.nick + v.fa;
    this.spur(kind, v, x, z, heading, sp, moving, dt);
    // Auspuff: kräftiger Qualm beim Anfahren, sonst nur ab und zu ein Hauch
    if (kind !== 'spaeher' && Math.random() < dt * (v.speed - was > dt * 2 ? 16 : moving ? 1.6 : 0.5)) this.fx.part(x - fx * r + rx * r * 0.45, y + 1.15 * gross, z - fz * r + rz * r * 0.45, -fx * 0.8, 1.3, -fz * 0.8, 1.1, 0.1, 0.42, 0.16, 0.15, 0.15, 0.34, 0, 0);
    const jig = Math.sin(time * 31 + e.id) * (moving ? 0.012 : 0.004);
    const extra = ANBAU[kind], volk = v.bau;
    if (extra && volk !== 'halmark') this.put(volk === 'thalvor' ? 'verkleidung' : 'panzerung', tint, 1, 0, extra[2] + jig, 0, nk, 0, v.fb, extra[0], 1, extra[1]);

    if (extra && e.tier) {
      if (e.tier > 1) this.put('zusatz', tint, 1, 0, extra[2] + jig, 0, nk, 0, v.fb, extra[0], 1, extra[1]);
      this.stufen(e.tier, tint, 0, extra[2] + 0.42 + jig, -extra[1] * 0.52);
      if (e.tier > 3) this.put('antenne', tint, 1, extra[0] * 0.38, extra[2] + 0.2 + jig, -extra[1] * 0.42, -0.12 - nk * 3, 0, 0, 0.8, 0.8, 0.8);
    }

    const w = WAGEN[kind];
    if (w) {
      // Ohne Ziel sucht der Turm langsam die Umgebung ab
      v.work += ((!moving && e.targetId === null && kind !== 'haubitze' && kind !== 'belagerer' ? 1 : 0) - v.work) * Math.min(dt * 1.4, 1);
      const blick = aim + v.work * 0.42 * Math.sin(time * 0.37 + e.id * 2.3) * Math.sin(time * 0.11 + e.id);
      const [kx, ky, kz] = w.ks, pitch = 0.26 * kz;
      for (const o of w.ketten) for (const sd of LR) this.put('kette', tint, 60 + sd * (((v.spin - sd * v.turn * o) / pitch) % 40), sd * o, 0, 0, 0, sd < 0 ? Math.PI : 0, 0, kx, ky, kz);
      // Der Rückstoß drückt die Wanne gegen die Schussrichtung
      const nick = nk, roll = v.fb, sa = Math.sin(blick), ca = Math.cos(blick), [gh, gz2, gt, glen, rest] = w.gun;
      const lift = kind === 'haubitze' || kind === 'belagerer' ? (v.up += ((e.state === 'attack' ? (kind === 'haubitze' ? 0.5 : 0.62) : 0.14) - v.up) * Math.min(dt * 2.5, 1)) : rest;
      this.put(teil(kind), tint, 1, 0, jig, 0, nick, 0, roll);
      this.put(w.turm, tint, 1, 0, w.ty + jig, w.tz, nick * 0.6, blick);
      const f = gz2 - 0.12 - rec * w.kick;
      if (kind === 'flak') { // Zwillingsrohre, abwechselnd im Rückstoß; Suchantenne auf dem Heck
        const t = e.targetId === null ? undefined : state.entities.get(e.targetId);
        v.up += ((t && t.alt > 0.25 ? Math.min(liftOf(t) / Math.max(Math.hypot(t.x - x, t.z - z), 3), 1) : 0.12) - v.up) * Math.min(dt * 6, 1);
        for (const sd of LR) { const k = f + (sd > 0 === (v.gun % 2 > 0) ? rec * w.kick : 0); this.put('rohr', tint, 1, sa * k + ca * sd * 0.82, w.ty + gh + jig, w.tz + ca * k - sa * sd * 0.82, -v.up, blick, 0, gt, gt, glen); }
        this.put('stoerant', tint, 1, sa * -0.75, w.ty + 1.25 + jig, w.tz - ca * 0.75, 0, time * 3.4 + e.id, 0, 0.8, 0.62, 0.8);
        return y;
      }
      this.put('rohr', tint, 1, sa * f, w.ty + gh + jig, w.tz + ca * f, -lift, blick, 0, gt, gt, glen + 0.12);
      return y;
    }
    if (kind === 'laster') {
      const work = e.state === 'harvest' && !moving, dig = work ? Math.sin(time * 3.4 + e.id) : 0;
      this.put('laster', tint, 1, 0, jig, 0, nk + (work ? 0.02 * dig : 0), 0, v.fb);
      this.put('schaufel', tint, 1, 0, 0.72 + jig, 1.95, work ? 0.1 - dig * 0.45 : e.cargo > 1 ? -0.45 : -0.2);
      for (const sx of LR) for (const sz of ACHSEN) this.put('rad', tint, 1, sx * 0.86, 0.48, sz, v.spin / 0.5);
      if (e.last) {
        this.put(FRACHT[e.last], tint, 1, 0, jig, -1.1, nk, 0, v.fb);
        if (e.last === 'verwundete') { // weiße Lampe: heller Schein, damit man den Wagen nachts von weitem erkennt
          this.dec.onGround(SHAPE.glow, x, z, 6.2, 0, 0.86, 0.93, 1, 0.6 + 0.03 * Math.sin(time * 2.1 + e.id));
          if (dt > 0) this.fx.part(x - fx * 0.1, y + 3.62 * gross, z - fz * 0.1, 0, 0, 0, Math.max(dt * 1.6, 0.05), 1.5, 1.4, 0.9, 0.96, 1, 0.75, 1, 0);
        }
        return y;
      }
      v.cargo += (e.cargo - v.cargo) * Math.min(dt * 4, 1);
      const c = Math.min(v.cargo / UNITS.laster.capacity!, 1);
      if (c > 0.02) this.put('ladung', WHITE, 1, 0, 1.28 + 0.42 * c + jig, -1.1, 0, 0, 0, 0.6 + 0.28 * c, 0.3 + 0.7 * c, 0.75 + 0.4 * c);
      if (work && Math.random() < dt * 12) this.fx.part(x + fx * 2.7, y + 0.5 * gross, z + fz * 2.7, (Math.random() - 0.5) * 2.4, 2.2, (Math.random() - 0.5) * 2.4, 0.5, 0.13, 0.05, 0.95, 0.9, 1, 1, 0.3, -9);
      return y;
    }
    if (kind === 'lkw') {
      this.put('lkw', tint, 1, 0, jig, 0, nk, 0, v.fb);
      for (const sx of LR) for (const sz of LACHSE) this.put('rad', tint, 1, sx * 0.86, 0.48, sz, v.spin / 0.5);
      // je Trupp zwei Mann: sie knien Rücken an Rücken an den Bordwänden, im Gefecht drehen sie sich zum Ziel
      const n = Math.min(e.aboard * 2, 8), feuert = e.targetId !== null || v.recoil > 0; v.up += ((feuert ? 1 : 0) - v.up) * Math.min(dt * 6, 1);
      const leute = tint[2]! < 1 ? tint : [tint[0]!, tint[1]!, tint[2]! % 2]; // ohne das Licht des Wagens, siehe mitLicht
      for (let i = 0; i < n && (!this.modell || v.bau === 'varnholt'); i++) { // die Modelle der anderen Völker haben ein festes Dach
        const s = i % 2 ? 1 : -1, own = Math.sin(e.id * 7.3 + i * 2.1), ruhe = s * 1.45 + own * 0.25, yaw = ruhe + wrap(aim - ruhe) * v.up;
        L.compose(P.set(s * 0.44, 1.24 + jig, -0.12 - (i >> 1) * 0.62), Q.setFromAxisAngle(UP, yaw), S.setScalar(0.64)); // die Baukastenmänner sind breiter als die Modelle
        const part = this.parts.schuetze;
        if (part.push(W.multiplyMatrices(E, L), leute, 1)) part.setPose(0, 0, 0.75 - 0.35 * v.up, -0.55 * (1 - v.up) + Math.sin(time * 1.6 + own * 5) * 0.03, 0, feuert && i % 3 === this.reihe ? rec : 0, 0);
      }
      return y;
    }
    if (kind === 'geleit') {
      const ca = Math.cos(aim), sa = Math.sin(aim), nick = v.nick * 1.2 + v.fa, f = 0.5 - rec * 0.12;
      this.put('geleit', tint, 1, 0, jig, 0, nick, 0, -clamp(dh / Math.max(dt, 0.01), -3, 3) * 0.015 + v.fb);
      this.put('geleitturm', tint, 1, 0, 1.6 + jig, 0.05, nick * 0.5, aim);
      this.put('rohr', tint, 1, sa * f, 1.94 + jig, 0.05 + ca * f, -0.03, aim, 0, 0.07, 0.07, 1.5);
      const lenk = clamp(dh / Math.max(dt, 0.01) * 0.2, -0.38, 0.38); v.open += (lenk - v.open) * s; // die beiden vorderen Achsen lenken
      for (const sx of LR) GACHSE.forEach((az, i) => this.put('rad', tint, 1, sx * 0.94, 0.44, az, v.spin / 0.45, i < 2 ? v.open * (i ? 0.6 : 1) : 0, 0, 0.92, 0.9, 0.9));
      return y;
    }
    if (kind === 'bauwagen') {
      // Fahrt: Ausleger gefaltet über dem Dach. Arbeit: graben, heben, schwenken, absetzen
      const work = e.state === 'build' && !moving; v.work += ((work ? 1 : 0) - v.work) * Math.min(dt * 3, 1);
      const k = v.work; if (work) v.phase = (v.phase + dt * 0.27) % 1;
      const p = v.phase * 6.2832, hub = 0.5 - 0.5 * Math.cos(p * 2), yaw = k * Math.sin(p) * 0.6;
      const a = 1.05 + k * (0.3 + 0.42 * hub - 1.05), b = -1.25 + k * (-0.72 - 0.25 * hub + 1.25);
      this.put('bauwagen', tint, 0.55 + 0.45 * (Math.sin(time * 6 + e.id) > 0 ? 1 : 0), 0, jig, 0, nk + k * 0.012 * Math.sin(p * 2), 0, v.fb);
      for (const sd of LR) this.put('kette', tint, 60 + sd * (((v.spin - sd * v.turn) / 0.244) % 40), sd * 1.02, 0, 0, 0, sd < 0 ? Math.PI : 0, 0, 1.1, 1, 0.94);
      this.put('schaufel', tint, 1, 0, 0.62 + jig, 1.7, k > 0.5 ? 0.12 : -0.3, 0, 0, 1.12, 1.1, 1);
      this.put('ausleger', tint, 10 + a - b, ARM.x, ARM.y + jig, ARM.z, -a, yaw); // zweiter Winkel: Stiel
      const ca = Math.cos(a) * ARM.l, tx = ARM.x + Math.sin(yaw) * ca, tz = ARM.z + Math.cos(yaw) * ca;
      if (work) {
        const l = 2.0 * Math.cos(b), ox = tx + Math.sin(yaw) * l, oz = tz + Math.cos(yaw) * l, wx = x + rx * ox + fx * oz, wz = z + rz * ox + fz * oz, wy = heightAt(map, wx, wz);
        if (hub < 0.3 && Math.random() < dt * 16) this.fx.dust(wx, wy, wz, 1.4);
        if (hub < 0.3 && Math.random() < dt * 14) this.fx.part(wx, wy + 0.3, wz, (Math.random() - 0.5) * 2, 2.4, (Math.random() - 0.5) * 2, 0.55, 0.14, 0.08, 0.4, 0.28, 0.18, 1, 0, -9);
        // Schweißer am Bau: grelles Licht mit Funkenregen, etwas neben der Schaufel
        if (Math.sin(time * 1.9 + e.id) > -0.2 && Math.random() < dt * 9) { const q = Math.sin(e.id + Math.floor(time * 0.7) * 2.1) * 1.5; this.fx.schweissen(x + fx * 3 + rx * q, y + 0.9 + Math.abs(q) * 0.7, z + fz * 3 + rz * q); }
      }
      return y;
    }
    if (kind === 'werkstatt') {
      // Kran: in Fahrt nach vorn über den Koffer gelegt, bei der Arbeit schwenkt er zum Patienten
      const work = e.state === 'repair' && !moving; v.work += ((work ? 1 : 0) - v.work) * Math.min(dt * 2.5, 1);
      const yaw = v.work * (wrap(v.aim - heading + Math.PI) + Math.sin(time * 1.3 + e.id) * 0.35), leuchte = work ? (Math.sin(time * 10 + e.id) > 0 ? 1 : 0.15) : 0.5;
      this.put('werkstatt', tint, leuchte, 0, jig, 0, nk, 0, v.fb);
      this.put('kran', tint, 1, 0, 1.24 + jig, -1.6, -0.12 + v.work * (0.05 + 0.08 * Math.sin(time * 2.1 + e.id)), yaw);
      for (const sx of LR) for (const sz of SACHSE) this.put('rad', tint, 1, sx * 0.86, 0.48, sz, v.spin / 0.5);
      return y;
    }
    if (kind === 'jaeger') {
      const f = 1.35 - rec * 0.7, q = clamp(aim, -0.22, 0.22); // das Rohr lässt sich nur wenig schwenken
      for (const sd of LR) this.put('kette', tint, 60 + sd * (((v.spin - sd * v.turn) / 0.26) % 40), sd * 1.05, 0, 0, 0, sd < 0 ? Math.PI : 0, 0, 1, 0.92, 0.97);
      this.put('jaeger', tint, 1, 0, jig, 0, nk, 0, v.fb);
      this.put('rohr', tint, 1, Math.sin(q) * f, 1.2 + jig - nk * f, Math.cos(q) * f, nk - 0.02, q, 0, 0.11, 0.11, 2.75);
      return y;
    }
    if (kind === 'werfer') {
      // Der Kasten schwenkt zum Ziel und richtet sich auf; in Fahrt liegt er flach
      v.up += ((e.state === 'attack' && !moving ? 0.62 : 0.03) - v.up) * Math.min(dt * 3, 1);
      this.put('werfer', tint, 1, 0, jig, 0, nk, 0, v.fb);
      this.put('werferkasten', tint, 1, 0, 1.28 + jig, -1.0, -v.up - rec * 0.05, aim * Math.min(v.up / 0.3, 1));
      for (const sx of LR) for (const sz of WACHSE) this.put('rad', tint, 1, sx * 0.9, 0.52, sz, v.spin / 0.52, 0, 0, 1.1, 1.05, 1.05);
      return y;
    }
    if (kind === 'flakburg') {
      const t = e.targetId === null ? undefined : state.entities.get(e.targetId), ca = Math.cos(aim), sa = Math.sin(aim);
      v.up += ((t && t.alt > 0.25 ? Math.min(liftOf(t) / Math.max(Math.hypot(t.x - x, t.z - z), 3), 1) : t ? 0.05 : 0.5) - v.up) * Math.min(dt * 5, 1);
      this.put('flakburg', tint, 1, 0, jig, 0, nk, 0, v.fb);
      this.put('flakburgturm', tint, 1, 0, 1.84 + jig, -0.95, nk * 0.6, aim);
      for (let i = 0; i < 4; i++) { const k = 0.45 - (i === v.gun ? rec * 0.4 : 0), q = BURG[i]!; this.put('rohr', tint, 1, sa * k + ca * q, 2.62 + jig + (i % 2) * 0.16, -0.95 + ca * k - sa * q, -v.up, aim, 0, 0.1, 0.1, 2.5); }
      this.put('stoerant', tint, 1, sa * -0.9, 3.7 + jig, -0.95 - ca * 0.9, 0, time * 2.6 + e.id, 0, 0.85, 0.62, 0.85);
      for (const sx of LR) for (const sz of KACHSE) this.put('rad', tint, 1, sx * 1.22, 0.92, sz, v.spin / 0.92, 0, 0, 1.75, 1.85, 1.85);
      return y;
    }
    if (kind === 'bohrer') {
      const work = e.state === 'attack' && e.targetId !== null && !moving; v.work += ((work ? 1 : 0) - v.work) * Math.min(dt * 5, 1);
      v.open = (v.open + dt * (1.2 + (moving ? 2 : 0) + v.work * 14)) % 6.2832;
      const druck = v.work * (0.28 + 0.06 * Math.sin(time * 38));
      this.kettenlauf(kind, v, tint);
      this.put('bohrer', tint, 1, 0, jig * (1 + v.work * 3), v.work * 0.1, nk - v.work * 0.03, 0, v.fb);
      this.put('bohrkopf', tint, 1, 0, 1.3 + jig - nk * 2, 1.92 + druck, 0, 0, v.open);
      for (const sd of LR) if (Math.random() < dt * (moving ? 3 : 1) * (1 + v.work * 4)) this.fx.part(x - fx * 1.85 + rx * sd * 0.95, y + 3.4 * gross, z - fz * 1.85 + rz * sd * 0.95, 0.2, 1.8, 0, 1.4, 0.18, 0.8, 0.13, 0.12, 0.12, 0.5, 0, 0);
      return y;
    }
    if (kind === 'schlacke') {
      // Beim Wurf schnellt der Kübel zum Ziel, sonst schwappt die Glut
      const kipp = rec * 1.5, puls = 0.85 + 0.15 * Math.sin(time * 3.1 + e.id) - rec * 0.5;
      this.kettenlauf(kind, v, tint);
      this.put('schlacke', tint, 1, 0, jig, 0, nk, 0, v.fb);
      this.put('kuebel', tint, puls, 0, 2.35 + jig, -0.75, kipp + (moving ? 0.05 * Math.sin(time * 5) : 0), 0);
      if (Math.random() < dt * 7) this.fx.part(x - fx * 0.75 + (Math.random() - 0.5) * 1.2, y + 2.9 * gross, z - fz * 0.75 + (Math.random() - 0.5) * 1.2, 0, 1.3, 0, 0.7, 0.13, 0.04, 1, 0.5, 0.12, 0.9, 0.7, 0);
      if (Math.random() < dt * 3) this.fx.part(x - fx * 0.75, y + 3.1 * gross, z - fz * 0.75, 0.3, 1.4, 0, 1.5, 0.35, 1.1, 0.24, 0.2, 0.18, 0.3, 0, 0);
      this.dec.put(SHAPE.glow, x - fx * 0.75, gy + 0.08, z - fz * 0.75, 2.8, 0, v.nx, v.nz, 1, 0.45, 0.12, 0.28 * puls);
      return y;
    }
    if (kind === 'sprenger') {
      const eng = e.targetId !== null; // vor dem Ziel blinkt die Lampe schneller
      for (const sd of LR) this.put('kette', tint, 60 + sd * (((v.spin - sd * v.turn) / 0.18) % 40), sd * 0.78, 0, 0, 0, sd < 0 ? Math.PI : 0, 0, 0.8, 0.72, 0.68);
      this.put('sprenger', tint, Math.sin(time * (eng ? 22 : 5) + e.id) > 0.2 ? 1.3 : 0.05, 0, jig * 1.6, 0, nk, 0, v.fb);
      return y;
    }
    if (kind === 'moerser') {
      // steiles Rohr auf dem Drehkranz; der Rückstoß drückt es in die Bodenplatte
      const p = 0.92, l = 1.25 - rec * 0.35, sa = Math.sin(aim), ca = Math.cos(aim), nick = nk;
      this.put('moerser', tint, 1, 0, jig, 0, nick, 0, v.fb);
      this.put('rohr', tint, 1, sa * -0.18, 1.02 + jig - rec * 0.1, -1.05 + ca * -0.18, -p, aim, 0, 0.17, 0.17, l + 0.75);
      for (const s of LR) this.put('rohr', tint, 1, sa * 0.62 + ca * s * 0.34, 1.0, -1.05 + ca * 0.62 - sa * s * 0.34, -1.9, aim - s * 0.35, 0, 0.045, 0.045, 1.25);
      for (const sx of LR) for (const sz of MACHSE) this.put('rad', tint, 1, sx * 0.76, 0.44, sz, v.spin / 0.45, 0, 0, 0.85, 0.9, 0.9);
      return y;
    }
    if (kind === 'stoerer') {
      this.put('stoerer', tint, 0.75 + 0.25 * Math.sin(time * 9 + e.id), 0, jig, 0, nk, 0, v.fb);
      this.put('stoerant', tint, 1, 0.1, 2.36 + jig, -1.05, 0, time * 1.8 + e.id);
      for (const sx of LR) for (const sz of SACHSE) this.put('rad', tint, 1, sx * 0.86, 0.48, sz, v.spin / 0.5);
      v.open += dt; if (v.open > 1.6) { v.open = 0; this.dec.timed(SHAPE.wave, x, z, 1, 7, 1.5, 0.66, 0.42, 1, 0.3); }
      return y;
    }
    this.put('spaeher', tint, 1, 0, jig * 1.5, 0, v.nick * 1.6 + v.fa, 0, v.fb - clamp(dh / Math.max(dt, 0.01), -3, 3) * 0.02);
    this.put('mg', tint, 1, 0, 0.98 + jig, -0.5, -rec * 0.03, aim, 0);
    const lenk = clamp(dh / Math.max(dt, 0.01) * 0.25, -0.45, 0.45); v.open += (lenk - v.open) * s;
    for (const sx of LR) { this.put('rad', tint, 1, sx * 0.72, 0.42, 0.98, v.spin / 0.43, v.open, 0, 0.8, 0.86, 0.86); this.put('rad', tint, 1, sx * 0.72, 0.42, -0.98, v.spin / 0.43, 0, 0, 0.8, 0.86, 0.86); }
    return y;
  }

  /** Hubschrauber und Jagdbomber: Flughöhe, Schräglage, Rotoren, Triebwerke; liefert die Höhe des Rumpfs */
  private luft(e: Entity, v: Vis, x: number, z: number, gy: number, heading: number, tint: number[], dt: number, time: number, state: GameState): number {
    const f = FLUG[e.kind as UnitKind]!, starr = isJet(e.kind), hoch = liftOf(e), s = Math.min(dt * 5, 1), tief = heightAt(state.map, x + Math.sin(heading) * 3, z + Math.cos(heading) * 3);
    const soll = (hoch > 0.5 ? Math.max(gy, tief, 0) : gy) + hoch + (starr && !e.alt ? 0.35 : 0) + (starr ? 0 : e.alt * Math.sin(time * 1.7 + e.id) * 0.14);
    const y = Number.isNaN(v.y) ? soll : v.y + (soll - v.y) * (e.alt ? s * 1.6 : 1);
    const dh = wrap(heading - v.lh) / Math.max(dt, 0.01); v.lh = heading;
    // In die Kurve legen; der Hubschrauber senkt beim Vorwärtsflug die Nase
    v.nx += (clamp(dh * (starr ? 0.42 : 0.16) * f.ampl, starr ? -1 : -0.4, starr ? 1 : 0.4) * e.alt - v.nx) * s;
    v.nz += ((starr ? (e.alt > 0 && e.alt < 1 ? (e.state === 'return' ? 0.12 : -0.22) : 0) : clamp(v.speed / 12, 0, 1) * 0.24) - v.nz) * s;
    const gross = breit(e.kind); this.basis(x, y, z, heading, 0, 0, gross);
    this.put(teil(e.kind), tint, 1, 0, 0, 0, v.nz, 0, -v.nx);
    if (e.tier) this.stufen(e.tier, tint, 0, f.tier[0], f.tier[1], f.tier[2]);
    /** Punkt am Rumpf mit Schräglage und Nicken */
    const cr = Math.cos(v.nx), sr = Math.sin(v.nx), an = (px: number, py: number, pz: number): [number, number, number] => { const qx = px * cr + py * sr, qy = py * cr - px * sr; return [qx, qy * Math.cos(v.nz) - pz * Math.sin(v.nz), pz * Math.cos(v.nz) + qy * Math.sin(v.nz)]; };
    if (f.prop) { // am Boden stehen die Propeller, die Spähdrohne fliegt immer
      if (e.alt > 0 || !starr) v.spin = (v.spin + dt * 38) % 6.2832;
      f.prop.forEach(([px, py, pz, k], i) => { const [a, b, c] = an(px, py, pz); this.put('propeller', tint, 1, a, b, c, v.nz, 0, i ? -v.spin : v.spin, k); });
    }
    f.last?.forEach(([px, py, pz], i) => { if (i < e.ammo) { const [a, b, c] = an(px, py, pz); this.put('bombe', tint, 1, a, b, c, v.nz, 0, -v.nx); } });
    if (f.duese && e.alt > 0) {
      v.step += dt; const fx = Math.sin(heading) * gross, fz = Math.cos(heading) * gross;
      while (v.step > 0.03) { v.step -= 0.03; for (const d of f.duese) { const [a, b, c] = an(...d), k = e.kind === 'abfang' ? 1.35 : 1; this.fx.part(x + fx * c + fz * a, y + b * gross, z + fz * c - fx * a, 0, 0, 0, 0.16, 0.34 * k * gross, 0.08, 1, 0.55, 0.18, 0.75, 0.9, 0); } }
      if (Math.abs(v.nx) > 0.45) for (const k of LR) this.fx.part(x + fz * k * 2.1, y + (1 - k * sr * 2.1) * gross, z - fx * k * 2.1, 0, 0, 0, 0.7, 0.07, 0.16, 0.85, 0.87, 0.9, 0.35, 0, 0);
    }
    if (f.rotor) {
      if (e.alt > 0) v.spin = (v.spin + dt * 21) % 6.2832;
      f.rotor.forEach(([ry, rz, k], i) => this.put('rotor', tint, 1, 0, ry - rz * Math.sin(v.nz), rz + v.nz * ry, v.nz, i ? 0.78 - v.spin : v.spin, -v.nx, k));
      if (f.heck) this.put('rotor', tint, 1, f.heck[0], f.heck[1], f.heck[2], 0, 0, Math.PI / 2 + 0.001, f.heck[3], 0.6, f.heck[3]);
      if (e.alt > 0 && y - gy < 4 && Math.random() < dt * 14) { const a = Math.random() * 6.28; this.fx.dust(x + Math.sin(a) * 2.4, gy, z + Math.cos(a) * 2.4, 1.6); }
    }
    // Ohne echte Schatten ein Fleck, der mit der Höhe in Lichtrichtung wandert: so bleibt die Flughöhe lesbar
    return y;
  }
  /** Höhe eines Flugzeugs über Grund, solange es noch gezeichnet wurde */
  hoch(id: number, x: number, z: number, state: GameState): number { const v = this.vis.get(id); return v && !Number.isNaN(v.y) ? Math.max(v.y - heightAt(state.map, x, z), 0) : 0; }

  private kettenlauf(kind: UnitKind, v: Vis, tint: number[]): void {
    const [o, kx, ky, kz] = KETTEN[kind]!;
    for (const sd of LR) this.put('kette', tint, 60 + sd * (((v.spin - sd * v.turn * o) / (0.26 * kz)) % 40), sd * o, 0, 0, 0, sd < 0 ? Math.PI : 0, 0, kx, ky, kz);
  }

  /** Ein Leuchtstrich je erforschter Stufe, nebeneinander */
  private stufen(n: number, tint: number[], x: number, y: number, z: number, k = 1): void {
    if (this.modell?.k.art === 'fahrzeug') { y = this.modell.k.mass[1] * 0.55; z = -this.modell.k.mass[2] * 0.5 - 0.08; }
    for (let i = 0; i < n; i++) this.put('abzeichen', tint, 1, x + (i - (n - 1) / 2) * 0.36 * k, y, z, 0, 0, 0, k, k, k);
  }

  /** Grundmatrix E aus Bodenneigung, Blickrichtung und Maßstab k; liefert Vorwärts- und Seitenrichtung am Boden, beide k lang */
  private readonly dir = { fx: 0, fz: 1, rx: 1, rz: 0 };
  private basis(x: number, y: number, z: number, heading: number, nx: number, nz: number, k = 1): { fx: number; fz: number; rx: number; rz: number } {
    const nl = Math.sqrt(nx * nx + 1 + nz * nz), ux = nx / nl, uy = 1 / nl, uz = nz / nl;
    let fx = Math.sin(heading), fy = 0, fz = Math.cos(heading);
    const a = fx * ux + fz * uz; fx -= ux * a; fy -= uy * a; fz -= uz * a;
    const fl = Math.sqrt(fx * fx + fy * fy + fz * fz); fx /= fl; fy /= fl; fz /= fl;
    const rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx;
    E.set(rx * k, ux * k, fx * k, x, ry * k, uy * k, fy * k, y, rz * k, uz * k, fz * k, z, 0, 0, 0, 1);
    const d = this.dir; d.fx = fx * k; d.fz = fz * k; d.rx = rx * k; d.rz = rz * k; return d;
  }

  /** Wracks: verkohlte Reste aus denselben Bauteilen, darum ohne eigene Zeichenaufrufe. Am Ende versanden sie. */
  private wracks(state: GameState, dt: number, time: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    const { map } = state, ruhe = Math.min(1, 12 / Math.max(state.wrecks.size, 1));
    for (const w of state.wrecks.values()) {
      if (w.x < vx0 - 3 || w.x > vx1 + 3 || w.z < vz0 - 3 || w.z > vz1 + 3 || state.fog[tileIndex(map, w.x, w.z)] !== 2) continue;
      const rest = w.until - this.jetzt, alt = w.alt ? WRECK_SECONDS * 0.85 : Math.max(WRECK_SECONDS - rest, 0), weg = clamp(1 - rest / 9, 0, 1), gross = breit(w.kind), r = UNITS[w.kind].radius * gross;
      const y = heightAt(map, w.x, w.z), nx = (heightAt(map, w.x - r, w.z) - heightAt(map, w.x + r, w.z)) / (2 * r), nz = (heightAt(map, w.x, w.z - r) - heightAt(map, w.x, w.z + r)) / (2 * r);
      // leicht verkantet, eingesackt und zum Schluss im Sand verschwindend
      this.basis(w.x, y - 0.12 - weg * weg * 1.5, w.z, w.heading, nx + Math.sin(w.id * 2.3) * 0.1, nz + Math.cos(w.id * 3.1) * 0.1, gross);
      const glut = clamp(1 - alt / 22, 0, 1) * (0.8 + 0.2 * Math.sin(time * 5 + w.id)); WT[1] = weg;
      this.tief = 0.12 + weg * weg * 1.5;
      this.wrack(w, glut, alt, map);
      const ab = turmAb(w), menge = ruhe * (0.4 + 0.6 * this.fx.budget);
      if (ab && dt > 0 && alt < TURMFLUG + dt) {
        const t = this.turmOrt;
        if (alt >= TURMFLUG) { for (let i = 0; i < 8; i++) this.fx.dust(t.x + (Math.random() - 0.5) * 2.4, y, t.z + (Math.random() - 0.5) * 2.4, 1.9); this.fx.spark(t.x, t.y, t.z, 5, 4); this.fx.bump(t.x, t.z, 0.08); } // der Turm schlägt auf
        else { if (Math.random() < dt * 26 * menge) this.fx.qualm(t.x, t.y, t.z, 0.6); if (alt < 0.9 && Math.random() < dt * 24 * menge) this.fx.fire(t.x, t.y, t.z, 0.8); }
        if (alt < 0.6) for (let i = dt * 40 * menge; i > Math.random(); i--) this.fx.stichflamme(w.x, y + 1.2, w.z, 1);
      }
      this.dec.put(SHAPE.disc, w.x, y + 0.07, w.z, r * 2.1, 0, nx, nz, 0.1, 0.085, 0.08, 0.7 * (1 - weg));
      const f = 1 - alt / WRECK_SECONDS, brand = clamp(1 - alt / BRAND, 0, 1), oben = y + TOP[w.kind] * 0.52 * gross - weg;
      if (Math.random() < dt * (0.8 + 6 * f * f) * menge) this.fx.qualm(w.x + (Math.random() - 0.5) * r, oben + 0.2, w.z + (Math.random() - 0.5) * r, 0.5 + 0.6 * f * f);
      if (brand > 0) {
        if (Math.random() < dt * (4 + 14 * brand) * menge) this.fx.fire(w.x + (Math.random() - 0.5) * r * 0.9, oben, w.z + (Math.random() - 0.5) * r * 0.9, 0.6 + 0.6 * brand);
        this.dec.put(SHAPE.glow, w.x, y + 0.1, w.z, r * 2.6, 0, nx, nz, 1, 0.42, 0.1, brand * (0.3 + 0.08 * Math.sin(time * 11 + w.id) + 0.05 * Math.sin(time * 23)));
      }
    }
  }
  /** wie tief das Wrack, das gerade gezeichnet wird, im Boden sitzt, und wo sein abgesprengter Turm ist */
  private tief = 0;
  private readonly turmOrt = new THREE.Vector3();
  /** Der Turm überschlägt sich in hohem Bogen und bleibt neben der Wanne liegen; W dreht danach um den Turmkranz bei (0, ty, tz) */
  private turmflug(w: Wreck, alt: number, ty: number, tz: number, map: GameState['map']): number {
    const k0 = breit(w.kind), k = Math.min(alt / TURMFLUG, 1), s = w.id % 2 ? 1 : -1, ketten = WAGEN[w.kind]!.ketten, o = this.turmOrt.set(-s * (ketten[ketten.length - 1]! + 1.75) * k, 0, tz - 0.9 * k).applyMatrix4(E);
    const boden = heightAt(map, o.x, o.z) - this.tief + 0.42 * k0; // schief auf dem Kranz, halb im Sand
    o.y = (o.y + ty * k0) * (1 - k) + boden * k + 4 * k * (1 - k) * 5.6;
    Q.setFromEuler(EU.set(-0.3 - (1 - k) * k * 5 - (1 - k) * (1 - k) * -0.3, w.heading + 2.4 * k, s * (0.32 * k + 6.283 * k), 'YXZ'));
    W.compose(o, Q, S.setScalar(k0));
    return 4 * k * (1 - k);
  }
  private wrack(w: Wreck, g: number, alt: number, map: GameState['map']): void {
    // Turm, Kette und Rad fliegen beim Volltreffer hoch und fallen erst dann an ihren Platz
    const fl = Math.min(alt / WURF, 1), um = 1 - fl, bogen = 4 * fl * um;
    const kind = w.kind, a = w.id % 3, flug = turmAb(w), q = WAGEN[kind], s = w.id % 2 ? 1 : -1, m = this.modelle.holen(w.volk, kind);
    if (m) {
      const luft = UNITS[kind].armor === 'luft', t = m.k.turm[0], ab = flug && !!t;
      m.h.turm = a === 1 ? 0.5 : -0.8; m.h.heben = -0.14; m.h.wahl = ab ? 1 : 0; if (kind === 'laster') m.h.rueck = 0;
      this.setz(m, WT, g, 0, luft ? -0.3 : -0.12, 0, luft ? 0.18 : 0.02, 0, (luft ? 0.3 : 0.04) * s);
      if (ab) {
        const hell = this.turmflug(w, alt, t[1], t[2], map); m.h.wahl = 2; // gedreht wird um das Lager des Turms
        m.push(this.feinheit > GROB, W.multiply(L.makeTranslation(-t[0], -t[1], -t[2])), WT, g + hell);
      }
      return;
    }
    if (q) {
      const [kx, ky, kz] = q.ks, lift = -0.16;
      this.put(teil(kind), WT, g, 0, 0, 0, 0, 0, 0.03 * s);
      // eine Kette ist abgesprungen und liegt neben der Wanne
      q.ketten.forEach((o, i) => { for (const sd of LR) if (i || sd !== s) this.put('kette', WT, 60, sd * o, 0, 0, 0, sd < 0 ? Math.PI : 0, 0, kx, ky, kz); });
      this.put('kette', WT, 60, s * (q.ketten[q.ketten.length - 1]! + 0.95 * fl), 0.2 + bogen * 0.8, -0.3, 0, 0.25 * s, 1.45 * fl, kx, ky * 0.6, kz * 0.9);
      if (flug) { const hell = this.turmflug(w, alt, q.ty, q.tz, map); this.parts[q.turm].push(W, WT, g + hell); return; } // Turm abgehoben, Rohr weggerissen
      const yaw = 0.5, f = q.gun[1] - 0.2;
      this.put(q.turm, WT, g, 0, q.ty - 0.06, q.tz, 0.07, yaw, 0.05);
      this.put('rohr', WT, 1, Math.sin(yaw) * f, q.ty + q.gun[0] - 0.1, q.tz + Math.cos(yaw) * f, -lift, yaw, 0, q.gun[2], q.gun[2], q.gun[3]);
      return;
    }
    const x: [PartName, number, number, number, number, number, number, number][] = kind === 'laster' ? [['laster', 0, -0.12, 0, 0.03, 0, 0.05 * s, 1], ['schaufel', 0.4 * s, 0.35, 2.3, 0.4, 0.5 * s, 0, 1]]
      : kind === 'lkw' ? [['lkw', 0, -0.12, 0, 0.03, 0, 0.07 * s, 1]]
      : kind === 'bauwagen' ? [['bauwagen', 0, -0.05, 0, 0, 0, 0.05 * s, 1], ['ausleger', ARM.x, ARM.y, ARM.z, -0.22, 0.7 * s, 0, 1]]
      : kind === 'geleit' ? [['geleit', 0, -0.2, 0, 0.02, 0, 0.06 * s, 1], ['geleitturm', 0.1, 1.42, 0.05, 0.12, 0.9 * s, 0.1, 1]]
      : kind === 'moerser' ? [['moerser', 0, -0.12, 0, 0.03, 0, 0.05 * s, 1], ['rohr', 0.3 * s, 0.95, -1.0, -0.25, 1.3 * s, 0, 0.17]]
      : kind === 'heli' ? [['heli', 0, -0.35, 0, 0.12, 0, 0.5 * s, 1], ['rotor', 0.9 * s, 0.5, 1.2, 0.35, 0.6, 0.2 * s, 1]]
      : kind === 'drohne' ? [['drohne', 0, -0.3, 0, 0.35, 0.3, 0.3 * s, 1]]
      : kind === 'werkstatt' ? [['werkstatt', 0, -0.12, 0, 0.03, 0, 0.06 * s, 1], ['kran', 1.1 * s, 0.25, -1.4, 0.2, 1.2 * s, 1.3 * s, 1]]
      : kind === 'werfer' ? [['werfer', 0, -0.14, 0, 0.03, 0, 0.05 * s, 1], ['werferkasten', 0.5 * s, 1.0, -1.1, -0.25, 0.7 * s, 0.35 * s, 1]]
      : kind === 'flakburg' ? [['flakburg', 0, -0.35, 0, 0.03, 0, 0.07 * s, 1], ['flakburgturm', 0.35 * s, 1.35, -1.1, 0.1, 0.9 * s, 0.3 * s, 1], ['rohr', 0.9 * s, 2.1, -0.4, 0.15, 0.9 * s, 0, 0.1]]
      : kind === 'bohrer' ? [['bohrer', 0, -0.15, 0, 0.03, 0, 0.04 * s, 1], ['bohrkopf', 0.3 * s * fl, 1.3 - 0.35 * fl + bogen, 1.95 + 0.6 * fl, 0.2 * fl, 0.4 * s * fl, 0.6, 1]]
      : kind === 'schlacke' ? [['schlacke', 0, -0.12, 0, 0.03, 0, 0.05 * s, 1], ['kuebel', 1.9 * s * fl, 2.3 - 1.5 * fl + bogen * 2, -0.9, 0, 0.4, 1.5 * s * fl, 1]]
      : kind === 'transport' ? [['transport', 0, -0.35, 0, 0.08, 0, 0.4 * s, 1], ['rotor', 1.2 * s, 0.5, 1.6, 0.3, 0.6, 0.2 * s, 1]]
      : kind === 'kundschafter' ? [['kundschafter', 0, -0.2, 0, 0.2, 0, 0.6 * s, 1], ['rotor', 0.8 * s, 0.3, 0.9, 0.3, 0.6, 0.2 * s, 0.8]]
      : isJet(kind) && kind !== 'jet' ? [[teil(kind), 0, -0.5, 0, 0.18, 0, 0.3 * s, 1]]
      : kind === 'jaeger' ? [['jaeger', 0, -0.08, 0, 0.02, 0, 0.04 * s, 1], ['rohr', 0.15 * s, 1.05, 1.3, 0.2, 0.16 * s, 0, 0.11]]
      : kind === 'sprenger' ? [['sprenger', 0, -0.2, 0, 0.1, 0, 0.12 * s, 1]]
      : kind === 'jet' ? [['jet', 0, -0.55, 0, 0.2, 0, 0.32 * s, 1]]
      : kind === 'stoerer' ? [['stoerer', 0, -0.12, 0, 0.03, 0, 0.06 * s, 1], ['stoerant', -1.7 * s, 0.25, -1.2, 1.2, 0.5, 0.3, 1]] : [['spaeher', 0, -0.15, 0, 0.02, 0, 0.09 * s, 1]];
    for (const [p, px, py, pz, rx, ry, rz, k] of x) this.put(p, WT, g, px, py, pz, rx, ry, rz, k, k, p === 'rohr' ? (kind === 'jaeger' ? 2.4 : 1.9) : k);
    const kt = KETTEN[kind]; if (kt) { const [b, kx, ky, kz] = kt; this.put('kette', WT, 60, -s * b, 0, 0, 0, s > 0 ? Math.PI : 0, 0, kx, ky, kz); this.put('kette', WT, 60, s * (b + 0.95 * fl), 0.2 + bogen * 0.8, -0.3, 0, 0.25 * s, 1.45 * fl, kx, ky * 0.7, kz); return; }
    if (kind === 'bauwagen') { this.put('kette', WT, 60, -s * 1.02, 0, 0, 0, s > 0 ? Math.PI : 0, 0, 1.1, 1, 0.94); this.put('kette', WT, 60, s * 1.9, 0.2, -0.4, 0, 0.3, 1.45, 1, 0.6, 0.85); return; }
    if (UNITS[kind].armor === 'luft') return;
    const [bx, by, achsen, gr = 1] = RAD[kind] ?? RAD.spaeher!;
    achsen.forEach((z, i) => { for (const sd of LR) if ((i * 2 + (sd > 0 ? 1 : 0) + w.id) % 3) this.put('rad', WT, g, sd * bx, by - 0.12, z, i, 0, sd * 0.18, 0.85 * gr, 0.82 * gr, 0.82 * gr); });
    this.put('rad', WT, 0, s * (bx + 1.1 * fl), 0.16 + bogen * 2.6, 0.8, um * 9, 0.4, 1.4 * fl, 0.85 * gr, 0.82 * gr, 0.82 * gr);
  }

  /** Abdruck von Ketten und Reifen im Boden */
  private spur(kind: UnitKind, v: Vis, x: number, z: number, heading: number, sp: number, moving: boolean, dt: number): void {
    const b = SPUR[kind]; if (!moving || !b) return;
    const w = b[0] * breit(kind); if ((v.spur += sp * dt) < w * 1.6) return;
    v.spur = 0; this.dec.spur(x, z, w, heading, b[1]);
  }

  /** Staub hinter Rädern, Ketten und Stiefeln */
  private staub(kind: UnitKind, v: Vis, x: number, z: number, gy: number, fx: number, fz: number, r: number, moving: boolean, sp: number, dt: number): void {
    if (!moving) return;
    const fuss = kind in TRUPP;
    v.step += sp * dt;
    if (v.step < (kind === 'spaeher' || kind === 'geleit' ? 1.6 : fuss ? 1.5 : 1.1)) return;
    v.step = 0;
    this.fx.dust(x - fx * r * 0.9 + (Math.random() - 0.5) * r, gy, z - fz * r * 0.9 + (Math.random() - 0.5) * r, fuss ? 0.42 : r * 0.95);
  }

  /** Trupps am Fallschirm: Kennung und Beginn des Sprungs */
  private springt = new Map<number, number>();
  private uhr = 0;
  private lampenN = 0;
  absprung(ids: readonly number[]): void { ids.forEach((id, i) => this.springt.set(id, this.uhr + i * 0.25)); }

  /** Ein Trupp: jeder Mann steht auf eigenem Boden, läuft in eigenem Takt und feuert reihum */
  private trupp(e: Entity, v: Vis, t: Trupp, x: number, z: number, heading: number, tint: number[], dt: number, time: number, state: GameState, moving: boolean): void {
    const map = state.map, full = t.wer.length, n = clamp(Math.ceil((e.hp / e.maxHp) * full - 0.02), 1, full);
    v.x = x; v.z = z; if (Number.isNaN(v.y)) v.y = heightAt(map, x, z);
    if (v.men < 0 || n > v.men) v.men = n;
    while (v.men > n) this.drop(v, t, --v.men, v.farb, e.kind as UnitKind);
    const scharf = e.kind === 'scharf', pult = e.kind === 'makler' && !moving /* handelt am Funkpult */, birgt = e.state === 'salvage' && !moving;
    const fight = e.targetId !== null && e.kind !== 'pioniere', fix = (e.state === 'repair' || e.state === 'capture' || birgt) && !moving;
    const want = moving ? heading : fight || fix ? v.aim : heading;
    v.face += wrap(want - v.face) * Math.min(dt * 8, 1);
    const near = Math.min(dt * 7, 1);
    v.kneel += ((!moving && (fight || fix || scharf) ? 1 : 0) - v.kneel) * (scharf ? near * 0.5 : near);
    v.up += ((fight ? 1 : 0) - v.up) * near;
    const amp = Math.min(v.speed / 2.2, 1);
    if (birgt && Math.random() < dt * 9) { // Schneidbrenner am Wrack
      const quer = (Math.random() - 0.5) * 1.2; // die Blickrichtung zeigt beim Bergen aufs Wrack
      this.fx.schneiden(x + Math.sin(v.aim) * 2 + Math.cos(v.aim) * quer, v.y + 0.5 + Math.random() * 0.8, z + Math.cos(v.aim) * 2 - Math.sin(v.aim) * quer);
    }
    if (moving) v.phase = (v.phase + (v.speed * dt) / SCHRITT) % 1;
    const twist = moving && fight ? clamp(wrap(v.aim - heading), -1.3, 1.3) : 0, c = Math.cos(v.face), s = Math.sin(v.face);
    const seit = this.springt.get(e.id), faellt = seit === undefined ? 0 : 1 - (time - seit) / SPRUNG;
    if (faellt < 0) { this.springt.delete(e.id); for (let i = 0; i < 4; i++) this.fx.dust(x + (Math.random() - 0.5) * 2, v.y, z + (Math.random() - 0.5) * 2, 1); }
    const licht = lichtVon(e, state, this.bedarf), traeger = licht > 0 && faellt <= 0 ? lampentraeger(v.men, scharf, e.hidden) : -1;
    const nachts = scharf && faellt <= 0 && scheinwerferAn(e.id, this.bedarf) > 0;
    for (let i = 0; i < v.men; i++) {
      const p = t.platz[i]!, mx = x + (p[0] * c + p[1] * s) * REIHE, mz = z + (p[1] * c - p[0] * s) * REIHE, own = Math.sin(e.id * 7.3 + i * 2.1), luft = faellt > 0 ? Math.min(faellt, 1) * 8 * (1 + own * 0.12) : 0, g = heightAt(map, mx, mz) + luft;
      if (luft > 0.15) { E.makeRotationY(own * 3 + time * 0.3).setPosition(mx, g, mz); this.put('schirm', tint, 1, 0, 0, 0, Math.sin(time * 2 + i) * 0.08, 0, 0, this.mann); }
      // der erste Scharfschütze liegt am Boden; gekippt wird um die Füße
      const lie = scharf && i === 0 ? v.kneel : 0, yaw = v.face + own * (moving ? 0.06 : (scharf ? 0.12 : 0.28) * (1 - v.up)), M1 = this.mann * (1 + own * 0.03);
      const back = lie * 1.05 * M1, hoch = lie * 0.24;
      if (lie > 0) Q.setFromEuler(EU.set(lie * 1.5, yaw, 0, 'YXZ')); else Q.setFromAxisAngle(UP, yaw);
      L.compose(P.set(mx - Math.sin(yaw) * back, g + hoch, mz - Math.cos(yaw) * back), Q, S.setScalar(M1));
      const kick = i === v.gun ? v.recoil * v.recoil : 0;
      const kn = lie > 0 ? 0 : i < 2 || fix ? v.kneel : 0;
      // Pioniere hämmern; sonst atmet die Haltung nur leicht
      const arms = lie > 0.3 ? 1.45 * lie : fix ? -0.35 + Math.max(Math.sin(time * 7 + i * 2), -0.4) * 0.6 : t.arms * (1 - Math.max(v.up, scharf ? v.kneel : 0)) + Math.sin(time * 1.6 + own * 5) * 0.03;
      const part = this.parts[t.wer[i]!], neu = this.modell;
      if (neu) { // Bewegungen aus Blender statt der errechneten Haltung
        const eigen = time + own * 3 + i * 0.7;
        neu.h.zeile = moving ? neu.zeile('run', (v.phase + i * 0.29) % 1) : lie > 0 && neu.hat('prone') ? (lie < 0.97 ? neu.zeile('prone_down', lie) : neu.schleife(fight ? 'prone_fire' : 'prone', eigen)) : neu.schleife(fight || pult || (fix && !UNITS[e.kind as UnitKind].weapon) ? 'fire' : 'idle', eigen); // Pioniere hämmern, Sanitäter versorgen
        L.compose(P.set(mx, g, mz), Q.setFromAxisAngle(UP, yaw + twist), S.setScalar(M1)); { const zeile = neu.h.zeile; neu.push(this.feinheit > GROB, L, tint, e.hidden ? 2 : 1); if (nachts && neu.amKopf(zeile, 0, 1.71, 0.13, W)) this.nachtsicht(L, W, tint); }
        if (nachts && !moving && (fight || lie > 0.97)) this.laser(e, state, mx, g, mz, yaw, M1, lie > 0.5);
      } else if (part.push(L, tint, e.hidden ? 2 : 1)) part.setPose((v.phase + i * 0.29) % 1, lie > 0.3 ? 0 : amp, kn, arms, lie > 0 ? 0 : twist, kick, moving || lie > 0 ? 0 : 0.05 + 0.1 * v.up * (1 - kn) + (fix ? 0.25 : 0));
      // erst nach dem Soldaten: stufen() rechnet mit derselben Matrix L
      if (e.tier && lie <= 0) { E.makeRotationY(yaw).setPosition(mx, g, mz); this.stufen(e.tier, tint, 0, (1.36 - kn * 0.35) * M1, -0.3 * M1, 0.3 * M1); }
      if (i === traeger) this.taschenlampe(mx, g, mz, yaw + twist, M1, kn, licht, moving ? Math.sin(v.phase * Math.PI * 4) * 0.07 : (1 - v.up) * Math.sin(time * 0.55 + own * 9) * 0.45);
    }
  }

  /** Nachtsichtgerät der Scharfschützen, sitzt am Kopf des Modells; die Gläser glimmen grün */
  private nachtsicht(mann: THREE.Matrix4, kopf: THREE.Matrix4, tint: number[]): void {
    kopf.premultiply(mann); this.parts.nachtsicht.push(kopf, tint, 1);
    const m = kopf.elements; this.dec.put(SHAPE.glow, m[12]! + m[8]! * 0.24, m[13]! + m[9]! * 0.24, m[14]! + m[10]! * 0.24, 0.22 * Math.hypot(m[8]!, m[9]!, m[10]!), 0, 0, 0, 0.3, 1, 0.55, 0.6);
  }

  /** Infrarotlaser am Gewehr: im Gefecht bis zum Ziel, auf der Lauer läuft er ins Leere */
  private laser(e: Entity, state: GameState, x: number, y: number, z: number, blick: number, m: number, liegt: boolean): void {
    const s = Math.sin(blick), c = Math.cos(blick), ax = x + (s * 1.38 - c * 0.11) * m, ay = y + (liegt ? 0.27 : 1.5) * m, az = z + (c * 1.38 + s * 0.11) * m, t = e.targetId === null ? undefined : state.entities.get(e.targetId);
    let bx = ax + s * 12, bz = az + c * 12, by = Math.max(heightAt(state.map, bx, bz) + 0.4, ay - 1);
    if (t) { const w = Math.hypot(t.x - ax, t.z - az) || 1, k = Math.max(w - t.radius * 0.6, 0.1) / w; bx = ax + (t.x - ax) * k; bz = az + (t.z - az) * k; by = (this.vis.get(t.id)?.y || heightAt(state.map, t.x, t.z)) + (t.isBuilding ? 1.6 : 1.1); }
    const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz) || 1, steig = (by - ay) / d, r = Math.hypot(d, by - ay) / 2;
    this.dec.put(t ? SHAPE.laser : SHAPE.laserAus, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, r, Math.atan2(dx, dz), -steig * dx / d, -steig * dz / d, 1, 0.12, 0.1, t ? 0.75 : 0.6);
    if (t) this.dec.put(SHAPE.glow, bx, by, bz, 0.28, 0, 0, 0, 1, 0.2, 0.15, 1);
  }

  /** Taschenlampe vor der Brust: im Gefecht aufs Ziel, im Lauf mit den Schritten, sonst sucht sie langsam die Gegend ab */
  private taschenlampe(x: number, y: number, z: number, blick: number, m: number, knie: number, an: number, schwenk: number): void {
    if (this.lampenN >= LAMPEN) return; this.lampenN++;
    const vs = Math.sin(blick), vc = Math.cos(blick), w = blick + schwenk, s = Math.sin(w), c = Math.cos(w), h = y + (1.14 - 0.4 * knie) * m, lx = x + (vs * 0.36 + vc * 0.12) * m, lz = z + (vc * 0.36 - vs * 0.12) * m, r = 2.6;
    this.dec.feld?.handlampe(lx, h, lz, s, c, 1.5 * an);
    this.dec.put(SHAPE.kegel, lx + s * r, h, lz + c * r, r, w, 0, 0, 1, 0.95, 0.84, 0.1 * an);
    this.dec.put(SHAPE.glow, lx, h, lz, 0.2 * m, 0, 0, 0.9, 1, 0.96, 0.86, 0.95 * an);
  }

  private building(e: Entity, v: Vis, x: number, z: number, gy: number, heading: number, tint: number[], lack: boolean, dt: number, time: number, live: boolean): number {
    if (e.kind === 'haus') return gy; // zeichnet stadt.ts
    const kind = e.kind as Exclude<BuildingKind, 'haus'>, dim = DIM[kind], p = e.progress, done = p >= 1;
    if (e.progress > v.prog + 1e-6) { if (v.prog >= 0) v.busy = 0.8; v.prog = e.progress; } else v.busy = Math.max(v.busy - dt, 0);
    const mb = breit(kind), mh = hoch(kind); E.makeRotationY(heading).setPosition(x, gy, z).scale(S.set(mb, mh, mb));
    // Ort auf der Karte zu einem Punkt am Modell, für Rauch, Funken und Lampen
    const co = Math.cos(heading), si = Math.sin(heading), wx = (lx: number, lz: number): number => x + (lx * co + lz * si) * mb, wz = (lx: number, lz: number): number => z + (lz * co - lx * si) * mb;
    // Der Bau wächst in fünf Stufen von unten nach oben: der Shader kappt das Modell auf die Bauhöhe und lässt den Rohbau grau
    // Wackelkontakt: schwer beschädigt oder ohne Strom flackern die Lampen
    const zuck = Math.sin(Math.floor(time * 11) * 12.9898 + e.id * 78.233) * 43758.5453, wild = zuck - Math.floor(zuck);
    let glow = lack ? (wild > 0.965 ? 0.7 : 0.05) : e.hp < e.maxHp * 0.5 && wild > 0.72 ? 0.12 : 1;
    if (!done) {
      const s = p * 5, f = s - Math.floor(s), stufe = (Math.floor(s) + clamp((f - 0.55) / 0.45, 0, 1)) / 5;
      const hoch = 0.16 + Math.min(p * 9, 1) * 0.36 + stufe * (this.modell ? this.modell.k.hoch : dim.h * 1.35), aktiv = v.busy > 0, w = dim.w;
      glow = this.glut = -(1 + hoch);
      this.put('geruest', tint, 1, 0, 0, 0, 0, 0, 0, w, Math.min(hoch + 1.1, dim.h * 1.05), w);
      // Material am Rand: wird mit jeder Stufe weniger
      for (let i = Math.floor(stufe * 5); i < 4; i++) this.put('kiste', tint, 1, w * (0.62 - (i % 2) * 0.05), 0, w * (0.4 - i * 0.2), 0, i * 0.7, 0, 0.7);
      if (live && aktiv) {
        if (Math.random() < dt * 9) { const a = Math.random() * 6.28; this.fx.dust(x + Math.cos(a) * w * mb * 0.5, gy, z + Math.sin(a) * w * mb * 0.5, 1.7); }
        if (Math.random() < dt * 5) this.fx.schweissen(x + (Math.random() - 0.5) * w * 0.8, gy + hoch * mh * 0.9 + 0.2, z + (Math.random() - 0.2) * w * 0.5);
      } else if (e.side === ich) this.bars.sign(x, gy + Math.max(TOP[kind] * mh * 0.6, 3) + 1.1, z, 32, 0.95, 2); // ruht: Bauzeichen, bis wieder ein Baufahrzeug anpackt
      this.put(teil(kind), tint, glow, 0, 0, 0);
      return gy;
    }
    this.glut = glow;
    this.put(teil(kind), tint, kind === 'kraftwerk' ? 10 + v.spin : kind === 'fabrik' ? 10 + v.open : glow, 0, 0, 0); // Lüfter und Rolltor bewegen sich im Shader
    if (kind === 'minen') { // nur die Ladungen, die noch liegen; keine Zierteile, Ausbau bleibt unsichtbar
      for (let i = 0; i < Math.min(e.ammo, MINEN.length); i++) this.put('mine', tint, 0.4 + 0.6 * Math.max(Math.sin(time * 2 + i * 1.6 + e.id), 0), MINEN[i]![0], 0, MINEN[i]![1], 0, i * 1.3);
      return gy;
    }
    if (!OHNE_ZIER.has(kind)) this.put(ZIER[v.bau], tint, glow, 0, FLACH[kind] ?? 0, 0, 0, 0, 0, dim.w * (kind === 'kommando' ? 1.02 : 1), 1, dim.w);
    if (e.tier) {
      const turm = GESCHUETZE.has(kind), w = dim.w * (kind === 'kommando' ? 1.02 : 1);
      if (e.tier > 1 && (turm || !OHNE_ZIER.has(kind))) this.put('schutz', tint, glow, 0, FLACH[kind] ?? 0, 0, 0, 0, 0, w, turm ? 0.8 : 1, w);
      this.stufen(e.tier, tint, 0, 0.66 + (FLACH[kind] ?? 0), w * 0.55, 1.7);
      if (e.tier > 3) this.put('antenne', tint, glow, w * 0.47, 0.4, -w * 0.47, 0, 0, 0, 1.5, 1.9, 1.5);
    }
    if (e.ausbau !== null) this.ausbau(e, kind, tint, glow, x, gy, z, live, dt);
    const a = EXTRA[kind][0], q = e.queue[0];
    if (live && !lack && a && !this.modell && (kind === 'kommando' || kind === 'flugplatz' || kind === 'lage' || kind === 'mast') && (v.step += dt) > 1.7) { v.step = 0; this.fx.part(wx(a[1]!, a[3]!), gy + (a[2]! + (kind === 'mast' ? 2.15 : 1.7)) * mh, wz(a[1]!, a[3]!), 0, 0, 0, 0.5, 0.42, 0.3, 1, 0.16, 0.08, 1, 1, 0); } // Warnlampe am Mast
    if (kind === 'kommando') {
      if (!lack) v.spin = (v.spin + dt * 0.9) % 6.2832;
      this.put('radar', tint, glow, a![1], a![2], a![3], 0, v.spin);
      this.put('flagge', tint, glow, -3.55, 0.5, 0.95, 0, Math.sin(time * 0.9 + e.id) * 0.18, 0, 1.15);
    } else if (kind === 'mast') {
      if (!lack) v.spin = (v.spin + dt * 1.1) % 6.2832;
      this.put('gitter', tint, lack ? 0.05 : 0.7 + 0.3 * Math.sin(time * 6 + e.id), a![1], a![2], a![3], 0, v.spin);
      if (live && !lack) { v.open += dt; if (v.open > 2.6) { v.open = 0; this.dec.timed(SHAPE.wave, x, z, 1.5, 10, 2, 0.66, 0.42, 1, 0.2); } }
    } else if (kind === 'kraftwerk') {
      if (!lack) v.spin = (v.spin + dt * 7) % 6.2832;
      // Dieselqualm aus dem Schornstein
      if (live && !lack && (!this.modell || v.bau === 'varnholt') && Math.random() < dt * 5) this.fx.part(wx(SCHLOT[0], SCHLOT[2]), gy + (this.modell ? this.modell.k.hoch : SCHLOT[1]) * mh, wz(SCHLOT[0], SCHLOT[2]), 0.6 + Math.random() * 0.4, 1.7, -0.15, 2.6, 0.26, 1.25, 0.2, 0.19, 0.18, 0.42, 0, 0);
    } else if (kind === 'flugplatz') {
      if (!lack) v.spin = (v.spin + dt * 1.6) % 6.2832;
      this.put('radar', tint, glow, a![1], a![2], a![3], 0, v.spin, 0, a![4]);
    } else if (kind === 'hubplatz') this.put('windsack', tint, 1, a![1], a![2], a![3], 0.12 + Math.sin(time * 2.3 + e.id) * 0.07, 1.9 + Math.sin(time * 0.6 + e.id) * 0.35);
    else if (kind === 'geschuetz') {
      const busy = !!q && !lack; if (busy) v.spin = (v.spin + dt * 0.35) % 6.2832;
      this.put('katze', tint, 1, 2.6 * Math.cos(v.spin), a![2], a![3]);
      if (busy && live && Math.random() < dt * 5) this.fx.schweissen(wx(-0.6 + (Math.random() - 0.5) * 4.5, 2.9), gy + 1.8 * mh, wz(-0.6, 2.9));
    } else if (kind === 'schmiede') {
      const busy = !!q && !lack; v.spin = (v.spin + dt * (busy ? 5 : 0.4)) % 6.2832;
      this.put('bohrkopf', tint, 1, a![1], a![2], a![3], 0, 0, v.spin, a![4]);
      if (live && !lack) {
        if (Math.random() < dt * (busy ? 7 : 3)) this.fx.part(wx(2.7, -2.8), gy + 7.9 * mh, wz(2.7, -2.8), 0.6 + Math.random() * 0.4, 1.8, -0.15, 3, 0.4, 1.7, 0.15, 0.13, 0.13, 0.5, 0, 0);
        this.dec.put(SHAPE.glow, wx(-1.7, 1.9), gy + 0.6, wz(-1.7, 1.9), 2.6, 0, 0, 0, 1, 0.45, 0.12, 0.4 + 0.12 * Math.sin(time * 4.3 + e.id));
        if (Math.random() < dt * (busy ? 12 : 3)) this.fx.part(wx(-1.7 + (Math.random() - 0.5) * 1.6, 0.9), gy + 1.2, wz(-1.7, 0.9), (Math.random() - 0.5), 1.5, 0.9, 0.9, 0.13, 0.04, 1, 0.55, 0.15, 1, 0.8, 0);
        if (busy && Math.random() < dt * 2) this.fx.spark(wx(0.7, 1.6), gy + 1.5, wz(0.7, 1.6), 6, 3.6);
      }
    } else if (kind === 'lage') {
      if (!lack) v.spin = (v.spin + dt * 0.5) % 6.2832;
      this.put('radar', tint, glow, a![1], a![2], a![3], 0, Math.sin(v.spin) * 1.2 + 0.4, 0, a![4]);
    } else if (kind === 'kaserne') this.put('flagge', tint, glow, a![1], a![2], a![3], 0, Math.sin(time * 1.1 + e.id) * 0.18);
    else if (kind === 'fabrik') {
      const busy = !!q && !lack;
      v.open += ((busy && q!.progress > 0.88 ? 1 : 0) - v.open) * Math.min(dt * 1.6, 1);
      if (busy && live && Math.random() < dt * 3) { const lx = 2.45 + (Math.random() - 0.5) * 0.7; this.fx.spark(wx(lx, 1.7), gy + 1.4, wz(lx, 1.7), 3, 2.6); }
      if (busy && live && Math.random() < dt * 2.5) this.fx.part(wx(2.9, -2.6), gy + 4.5 * mh, wz(2.9, -2.6), 0.7, 1.4, -0.1, 2.2, 0.25, 1.0, 0.34, 0.31, 0.29, 0.4, 0, 0);
    } else if (GESCHUETZE.has(kind)) {
      const rec = v.recoil * v.recoil, y = wrap(v.aim - heading) + (e.targetId === null && !lack ? Math.sin(time * 0.4 + e.id) * 0.3 : 0), g = EXTRA.turm[1]!, f = g[3] - rec * 0.3;
      this.put('turmkopf', tint, glow, 0, a![2], 0, 0, y);
      this.put('rohr', tint, 1, Math.sin(y) * f, g[2], Math.cos(y) * f, lack ? 0.2 : -0.02, y, 0, g[4], g[5], g[6]);
    } else if (kind === 'blockwerk') {
      // Der nächste Block kriecht die Schleuderbahn hinab in Stellung, bis er gespannt ist
      const k = clamp(this.ladung[e.side]!, 0, 1), q = 0.78 - 0.62 * k;
      this.put('brocken', WHITE, 1, 0.4, 0.95 + 5.45 * q + 0.95, 3.6 - 7.9 * q, 0, 0.4, 0, 1.05);
      if (live && k >= 1 && Math.random() < dt * 4) this.fx.dust(wx(0.4, 3), gy + 1, wz(0.4, 3), 1.2);
    } else if (kind === 'grubenkopf') {
      if (!this.steht[e.side]!) v.spin = (v.spin + dt * (this.ladung[e.side]! >= 1 ? 0.4 : 2.6)) % 6.2832;
      for (const [n, a] of EXTRA.grubenkopf.entries()) this.put('seilrad', tint, glow, a[1], a[2], a[3], n ? -v.spin : v.spin);
      if (live && !this.steht[e.side]! && Math.random() < dt * 4) { const lx = 2.3 + Math.random(); this.fx.dust(wx(lx, 2.4), gy + 2, wz(lx, 2.4), 1.6); };
    } else if (kind === 'schwarmhof') {
      // So viele Startplätze sind belegt, wie der Schwarm geladen ist
      const voll = Math.floor(clamp(this.ladung[e.side]!, 0, 1) * 24);
      for (let i = 0; i < voll; i++) { const reihe = Math.floor(i / 6); this.put('frachtdrohne', tint, glow, -3.35 + (i % 6) * 0.92, 1.28 + reihe * 0.95, 2.6 - reihe * 1.55, 0, 0, 0, 0.8); }
    } else if (kind === 'salzwerk') {
      // Brocken auf dem Förderband
      for (let i = 0; i < 4; i++) {
        const k = lack ? i / 4 : (time * 0.28 + i / 4) % 1;
        this.put('ladung', WHITE, 1, -0.75 + 1.9 * k, 1.42 + 1.33 * k, 1.7 + 0.3 * k, 0, i, 0, 0.2, 0.24, 0.2);
      }
    }
    return gy;
  }

  /** Läuft der Ausbau, wird geschweißt; fertig trägt das Gebäude ein sichtbares Zusatzgerät */
  private ausbau(e: Entity, kind: BuildingKind, tint: number[], glow: number, x: number, gy: number, z: number, live: boolean, dt: number): void {
    const w = DIM[kind].w;
    if (e.ausbau! < 1) { if (live && Math.random() < dt * 5) this.fx.schweissen(x + (Math.random() - 0.5) * w * 0.7, gy + DIM[kind].h * hoch(kind) * 0.7, z + (Math.random() - 0.5) * w * 0.7); return; }
    if (kind === 'turm') this.put('radar', tint, glow, -w * 0.4, 0.5, -w * 0.4, 0, 0.6, 0, 0.4);
    else if (kind === 'kraftwerk') this.put('turbine', tint, glow, -0.02, 2.82, -0.75);
  }

  /** Gestörtes Gebäude: Funken, violetter Schimmer und durchgestrichenes Funkzeichen darüber */
  private stoerung(e: Entity, x: number, y: number, z: number, dt: number, time: number): void {
    const r = e.radius * 0.6, h = DIM[e.kind as BuildingKind]?.h ?? 2, oben = hoch(e.kind);
    if (Math.random() < dt * 5) this.fx.zisch(x + (Math.random() - 0.5) * 2 * r, y + h * oben * (0.35 + Math.random() * 0.6), z + Math.random() * r * 1.4);
    this.bars.sign(x, y + TOP[e.kind] * oben + 0.6, z, 34, 0.75 + 0.25 * Math.sin(time * 7 + e.id));
  }

  /** Zielvorschau der Oberfläche: Doppelring mit Fadenkreuz */
  private zielen(a: NonNullable<ViewState['aim']>, time: number): void {
    const col = a.color ?? '#ffd27a'; if (col !== this.aimS) { this.aimS = col; this.aimC.set(col); }
    const c = this.aimC, r = Math.sqrt(c.r), g = Math.sqrt(c.g), b = Math.sqrt(c.b), k = Math.max(a.r, 1.5);
    if (a.heading !== undefined) { this.bahn(a.x, a.z, a.heading, time * 6, r, g, b, 1); return; }
    this.circle(a.x, a.z, k, time * 6, r, g, b, 1, 0.75);
    this.circle(a.x, a.z, k * 0.93, -time * 6, r, g, b, 0.35, 0.5);
    this.dec.onGround(SHAPE.ping, a.x, a.z, 1.6 + 0.15 * Math.sin(time * 5), 0, r, g, b, 0.95);
    for (let i = 0; i < 4; i++) { const w = (i * Math.PI) / 2, s = Math.sin(w), d = Math.cos(w); this.dec.onGround(SHAPE.chevron, a.x + s * k * 0.8, a.z + d * k * 0.8, 0.85, w + Math.PI, r, g, b, 0.9); }
  }

  /** Stolleneingänge an Zielorten: ohne sie wüsste niemand, wo gegraben wird */
  private eingaenge(state: GameState, vx0: number, vx1: number, vz0: number, vz1: number): void {
    for (const o of state.mission?.objectives ?? []) {
      const e = o.eingang; if (!e || e.x < vx0 - 4 || e.x > vx1 + 4 || e.z < vz0 - 4 || e.z > vz1 + 4) continue;
      E.makeRotationY(e.winkel).setPosition(e.x, heightAt(state.map, e.x, e.z), e.z).scale(S.set(breit('stollen'), hoch('stollen'), breit('stollen')));
      this.put('stollen', this.farbe[0]!, 1, 0, 0, 0);
      this.dec.onGround(SHAPE.glow, e.x + Math.sin(e.winkel) * 2, e.z + Math.cos(e.winkel) * 2, 5, 0, 1, 0.72, 0.35, 0.45);
    }
  }

  /** Offene Zielgebiete der Mission: gestrichelter Kreis am Boden, Pflicht bernstein, Nebenziel hell */
  private ziele(state: GameState, time: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    const o = state.mission?.objectives; if (!o) return;
    for (let i = 0; i < o.length; i++) {
      const q = o[i]!, m = q.marker;
      if (!m || q.status !== 'offen' || m.x < vx0 - m.r || m.x > vx1 + m.r || m.z < vz0 - m.r || m.z > vz1 + m.r) continue;
      const puls = 0.5 + 0.5 * Math.sin(time * 2.4), cr = 1, cg = q.optional ? 0.96 : 0.8, cb = q.optional ? 0.88 : 0.36;
      this.circle(m.x, m.z, m.r, time, cr, cg, cb, 0.4 + 0.3 * puls);
      this.dec.onGround(SHAPE.ping, m.x, m.z, 1.5 + 0.2 * puls, 0, cr, cg, cb, 0.4 + 0.25 * puls);
    }
  }

  /** Schacht der Grube: Förderturm über dem Eingang, das Rad dreht sich mit Strom, die Lampe zeigt den Zustand von weitem */
  private schacht(g: NonNullable<NonNullable<GameState['mission']>['grube']>, e: Entity, v: Vis, x: number, gy: number, z: number, heading: number, tint: number[], dt: number, time: number): void {
    const s = g.schaechte.find((o) => o.id === e.id); if (!s) return;
    const an = s.an && g.strom && !s.aus && s.rest > 0, knapp = !an && !s.aus && s.rest > 0 && s.luft < 0.35;
    if (an) v.spin = (v.spin + dt * 2.8) % 6.2832;
    this.put('foerderturm', tint, an ? 1 : 0.05, 0, 0, 0);
    this.put('seilrad', tint, 1, 0, 6.1, -0.35, v.spin, 0, 0, 0.8, 0.8, 0.8);
    if (s.aus || s.rest <= 0) return;
    // grün: Strom an; rot: ohne Strom, blinkt, wenn die Luft knapp wird
    const k = an ? 1 : knapp ? 0.25 + 0.75 * (Math.sin(time * 7) > 0 ? 1 : 0) : 0.75, [cr, cg, cb] = an ? [0.35, 1, 0.55] : [1, 0.22, 0.1], co = Math.cos(heading), si = Math.sin(heading), lx = x + si * 0.9, lz = z + co * 0.9;
    this.dec.onGround(SHAPE.glow, x, z, 7, 0, cr!, cg!, cb!, 0.5 * k);
    if (dt > 0) { const life = Math.max(dt * 1.6, 0.05); this.fx.part(lx, gy + 7.35 * hoch('stollen'), lz, 0, 0, 0, life, 2.4, 2.3, cr!, cg!, cb!, 0.95 * k, 1, 0); this.fx.part(lx, gy + 7.35 * hoch('stollen'), lz, 0, 0, 0, life, 0.62, 0.6, an ? 0.8 : 1, an ? 1 : 0.75, 0.75, k, 1, 0); }
  }
  private rally(e: Entity, x: number, z: number, state: GameState, time: number, tint: number[]): void {
    const r = e.rally!, dx = r.x - x, dz = r.z - z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz);
    const y = heightAt(state.map, r.x, r.z);
    E.makeRotationY(Math.sin(time * 1.4) * 0.12).setPosition(r.x, y, r.z);
    this.put('flagge', tint, 1, 0, 0, 0);
    for (let s = e.radius + 0.6 + ((time * 2.4) % 1.5); s < d - 0.6 && s < 90; s += 1.5) this.dec.onGround(SHAPE.chevron, x + (dx / d) * s, z + (dz / d) * s, 0.42, a, 0.55, 1, 0.86, 0.85);
  }
  circle(x: number, z: number, r: number, time: number, cr: number, cg: number, cb: number, ca: number, dick = 0.62): void {
    const n = Math.round(r * 2.4);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + time * 0.03; this.dec.onGround(SHAPE.dash, x + Math.sin(a) * r, z + Math.cos(a) * r, dick * this.strich, a + Math.PI / 2, cr, cg, cb, ca); }
  }

  /** Bahn des Steinschlags: zwei gestrichelte Ränder, dazwischen Pfeile in Rollrichtung */
  bahn(x: number, z: number, heading: number, time: number, r: number, g: number, b: number, a: number): void {
    const s = Math.sin(heading), c = Math.cos(heading), n = 22, lauf = (time * 0.25) % 1;
    for (let i = 0; i < n; i++) { const l = -LANE + ((i + 0.5) * 2 * LANE) / n; for (const q of [-LANE_HALF, LANE_HALF]) this.dec.onGround(SHAPE.dash, x + s * l + c * q, z + c * l - s * q, 0.95 * this.strich, heading, r, g, b, a); }
    for (const l of [-LANE, LANE]) for (let i = 0; i < 8; i++) { const q = -LANE_HALF + ((i + 0.5) * LANE_HALF) / 4; this.dec.onGround(SHAPE.dash, x + s * l + c * q, z + c * l - s * q, 0.8 * this.strich, heading + Math.PI / 2, r, g, b, a); }
    for (let i = 0; i < 6; i++) { const l = -LANE + ((i + lauf) * 2 * LANE) / 6; for (const q of [-5, 0, 5]) this.dec.onGround(SHAPE.chevron, x + s * l + c * q, z + c * l - s * q, 1.5, heading, r, g, b, a * 0.8 * Math.min(1, (LANE - Math.abs(l)) / 4)); }
  }

  private ghost(state: GameState, view: ViewState, time: number): void {
    for (const k in this.ghosts) this.ghosts[k as BuildingKind].visible = false;
    const g = view.ghost; if (!g) return;
    const o = this.ghosts[g.kind], u = this.ghostMat.uniforms, t = state.map.tile, f = BUILDINGS[g.kind].footprint;
    const neu = this.modelle.holen(this.volk[ich]!, g.kind);
    if (neu && o.userData.neu !== neu) {
      const geo = new THREE.BufferGeometry(), u = neu.umriss, p = u.getAttribute('position');
      geo.setAttribute('position', p); geo.setAttribute('normal', u.getAttribute('normal')); geo.setIndex(u.index); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(0.5), 3));
      o.clear(); o.add(new THREE.Mesh(geo, this.ghostMat)); o.userData.neu = neu;
    }
    const dreh = dirAngle(g.dir), vorn = (f / 2) * t + 0.9;
    o.visible = true; o.position.set(g.x, heightAt(state.map, g.x, g.z) + 0.05, g.z); o.rotation.y = dreh; o.scale.set(breit(g.kind), hoch(g.kind), breit(g.kind));
    (u.uC!.value as THREE.Color).setRGB(g.ok ? 0.25 : 1.0, g.ok ? 0.95 : 0.2, g.ok ? 0.62 : 0.12); u.uT!.value = time;
    const cr = g.ok ? 0.3 : 1, cg = g.ok ? 1 : 0.22, cb = g.ok ? 0.6 : 0.12;
    for (let i = 0; i < f; i++) for (let j = 0; j < f; j++) this.dec.onGround(SHAPE.tile, g.x + (i - (f - 1) / 2) * t, g.z + (j - (f - 1) / 2) * t, t / 2, 0, cr, cg, cb, 0.8);
    // Doppelpfeil: hier ist vorn
    for (const k of [0, 0.9]) this.dec.onGround(SHAPE.chevron, g.x + Math.sin(dreh) * (vorn + k), g.z + Math.cos(dreh) * (vorn + k), 0.95, dreh, cr, cg, cb, 0.95 - k * 0.3);
    const range = BUILDINGS[g.kind].weapon?.range;
    if (range) this.circle(g.x, g.z, range, time, cr, cg, cb, 0.75);
  }

  dispose(): void {
    for (const k in this.parts) this.parts[k as PartName].dispose();
    this.modelle.dispose();
    for (const k in this.ghosts) this.ghosts[k as BuildingKind].traverse((o) => { if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose(); });
    this.ghostMat.dispose(); this.depth.dispose(); this.bau.dispose(); this.vis.clear();
  }
}
/** Fahrspur: halbe Breite, Ketten */
const SPUR: Partial<Record<UnitKind, [number, boolean]>> = { rollbunker: [1.3, true], lanze: [1.2, true], zwilling: [1.55, true], maulwurf: [1.5, true], flicken: [1.35, true], rausch: [1.05, false], panzer: [1.4, true], haubitze: [1.35, true], bastion: [2.2, true], flak: [1.3, true], bauwagen: [1.4, true], laster: [1.05, false], lkw: [1.05, false], geleit: [1.15, false], moerser: [0.95, false], stoerer: [1.05, false], spaeher: [0.9, false], krad: [0.45, false], werkstatt: [1.05, false], jaeger: [1.4, true], sprenger: [1.05, true], belagerer: [1.45, true], werfer: [1.1, false], bohrer: [1.9, true], flakburg: [1.5, false], schlacke: [1.4, true] };
/** seitliche Lage der vier Rohre der Flakburg */
const BURG = [-0.98, -0.6, 0.6, 0.98];
const MACHSE = [1.35, -1.2], SACHSE = [1.4, -0.9, -1.9], LACHSE = [1.45, -0.95, -1.95], WACHSE = [1.75, -0.85, -1.95], KACHSE = [1.45, -1.35], GACHSE = [1.5, 0.52, -0.5, -1.48];
/** Drehpunkt des Auslegers am Baufahrzeug und Länge bis zum Stielgelenk */
const ARM = { x: 0.42, y: 1.45, z: -0.95, l: 2.7 };
/** Schornstein des Kraftwerks */
const SCHLOT = [1.45, 4.75, -1.3] as const;
/** Farbe der Wracks: Kennung statt Volk, Grünkanal = wie weit schon versandet */
const WT = [WRACK, 0, 0];
/** Räder der Wracks: seitlicher Abstand, Höhe, Achsen */
const RAD: Partial<Record<UnitKind, [number, number, number[], number?]>> = { werfer: [0.9, 0.52, WACHSE, 1.2], flakburg: [1.22, 0.92, KACHSE, 2.1], spaeher: [0.72, 0.42, [0.98, -0.98]], laster: [0.86, 0.48, [1.2, -0.6, -1.7]], lkw: [0.86, 0.48, LACHSE], geleit: [0.94, 0.44, GACHSE], moerser: [0.76, 0.44, MACHSE], stoerer: [0.86, 0.48, SACHSE], werkstatt: [0.86, 0.48, SACHSE] };
/** niedrigere Bodenplatten */
const FLACH: Partial<Record<Kind, number>> = { mast: -0.2, kaserne: -0.15, lage: -0.15, kraftwerk: -0.1, flugplatz: -0.15, hubplatz: -0.15 };
const LR = [-1, 1], ACHSEN = [1.2, -0.6, -1.7], UP = new THREE.Vector3(0, 1, 0);
