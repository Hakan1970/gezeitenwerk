import * as THREE from 'three';
import { AUSBAU, BUILDINGS, FACTIONS, TICK, UNITS, WRECK_SECONDS, boostOf, dirAngle, liftOf, POWERS } from '../shared/data';
import { LANE, LANE_HALF } from '../shared/superwaffen';
import { heightAt, tileIndex } from '../shared/terrain';
import type { BuildingKind, Entity, FactionId, GameState, Kind, UnitKind, ViewState, Wreck } from '../shared/types';
import { SHAPE, type Bars, type Decals, type Effects } from './fx';
import type { Ground } from './ground';
import { Batch, VOLK, WRACK, bauDepth, ghostMaterial, soldatDepth } from './materials';
import { MINEN } from './buildings';
import { DIM, EXTRA, buildParts, type PartName } from './models';

const CAP: Record<PartName, number> = {
  schuetze: 600, raketner: 280, pionier: 400, laster: 60, rad: 1040, schaufel: 60, ladung: 160, spaeher: 130, mg: 130,
  panzer: 130, panzerturm: 130, haubitze: 130, haubitzturm: 130, bastion: 60, bastionturm: 60, kette: 520, rohr: 320, panzerung: 200, verkleidung: 200, zusatz: 130, abzeichen: 900, antenne: 160, schutz: 90,
  kommando: 8, radar: 8, kraftwerk: 40, turbine: 40, salzwerk: 24, kaserne: 24, fabrik: 24, turm: 48, turmkopf: 48, lage: 16, zierH: 90, zierV: 90, zierT: 90,
  scharf: 260, stuermer: 640, saboteur: 390, moerser: 130, geleit: 130, geleitturm: 130, bauwagen: 60, ausleger: 60, propeller: 80, stoerer: 130, stoerant: 130, flieger: 4, kiste: 64,
  flak: 90, flakturm: 90, heli: 70, rotor: 70, jet: 40, bombe: 80, flugplatz: 12,
  sani: 260, flammer: 390, soeldner: 520, werkstatt: 60, kran: 60, jaeger: 130, sprenger: 90, drohne: 70, bunker: 48, minen: 80, mine: 320, stollen: 24, mast: 24, gitter: 24,
  blockwerk: 4, grubenkopf: 4, schwarmhof: 4, brocken: 40, seilrad: 8, frachtdrohne: 220,
  geruest: 24, salz: 80, truemmer: 120, geschoss: 300, rakete: 128, flagge: 48,
};
const NOSHADOW: PartName[] = ['geschoss', 'rakete', 'truemmer', 'ladung', 'rad', 'schaufel', 'mg', 'radar', 'flagge', 'panzerung', 'verkleidung', 'zusatz', 'abzeichen', 'antenne', 'schutz', 'mine', 'minen', 'propeller', 'geleitturm', 'kette', 'stoerant', 'flieger', 'kiste', 'rotor', 'bombe', 'seilrad', 'frachtdrohne', 'zierH', 'zierV', 'zierT'];
const SOLDATEN: PartName[] = ['schuetze', 'raketner', 'pionier', 'scharf', 'stuermer', 'saboteur', 'sani', 'flammer', 'soeldner'];
/** Gebäude, die im Bau auf ihre Bauhöhe gekappt werden, auch im Schatten */
const ROHBAU: PartName[] = ['kommando', 'kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'turm', 'lage', 'flugplatz', 'bunker', 'minen', 'stollen', 'mast', 'blockwerk', 'grubenkopf', 'schwarmhof'];
const TOP: Record<Kind, number> = { blockwerk: 7.4, grubenkopf: 10.4, schwarmhof: 8, flak: 3.2, heli: 3.0, jet: 2.4, flugplatz: 5.2, haus: 6, laster: 2.8, schuetzen: 2.5, raketen: 2.5, spaeher: 2.7, panzer: 2.7, haubitze: 3.0, pioniere: 2.5, bastion: 3.9, kommando: 8.4, kraftwerk: 5, salzwerk: 5.2, kaserne: 3.4, fabrik: 5.4, turm: 4.0, scharf: 2.4, sturm: 2.5, saboteure: 2.4, moerser: 2.8, geleit: 2.7, bauwagen: 4.2, stoerer: 4.6, lage: 5.6,
  werkstatt: 3.6, sanitaeter: 2.5, jaeger: 2.4, brand: 2.5, sprenger: 2.4, drohne: 2, soeldner: 2.5, bunker: 3, minen: 1.1, stollen: 3.6, mast: 8 };

/** erforschte Stufen an den eigenen Waffen, für die Kreise um Drohne und Störmast */
const sonder = (state: GameState, side: 0 | 1) => boostOf('spezial', state.players[side].tech.spezial, state.factions[side]);
/** Fahrzeuge aus Baukastenteilen. gun: Höhe und Vorlauf ab Turmmitte, Dicke, Länge, Ruhewinkel */
interface Wagen { turm: PartName; ty: number; tz: number; gun: [number, number, number, number, number]; ketten: number[]; ks: [number, number, number]; kick: number }
const WAGEN: Partial<Record<UnitKind, Wagen>> = {
  panzer: { turm: 'panzerturm', ty: 1.1, tz: -0.1, gun: [0.34, 1.25, 0.1, 2.1, 0.02], ketten: [1.05], ks: [1, 1, 0.97], kick: 0.3 },
  haubitze: { turm: 'haubitzturm', ty: 1.13, tz: -0.75, gun: [0.66, 0.9, 0.13, 3.7, 0.3], ketten: [1.0], ks: [1, 1, 1], kick: 0.8 },
  bastion: { turm: 'bastionturm', ty: 1.86, tz: -0.3, gun: [0.5, 1.9, 0.2, 2.8, 0.02], ketten: [0.98, 1.72], ks: [1.15, 1.2, 1.36], kick: 0.6 },
  flak: { turm: 'flakturm', ty: 1.12, tz: -0.35, gun: [0.55, 0.7, 0.07, 1.9, 0.28], ketten: [0.95], ks: [0.95, 0.95, 0.88], kick: 0.12 },
};
/** Anbauteile je Volk: Breite, Länge, Höhe über Grund */
const ANBAU: Partial<Record<UnitKind, [number, number, number]>> = { laster: [2.1, 4.1, 0.98], spaeher: [1.75, 3.05, 0.82], panzer: [2.75, 3.9, 0.78], haubitze: [2.6, 4.0, 0.8], bastion: [4.4, 5.5, 1.05], moerser: [1.8, 3.5, 0.78], stoerer: [2.0, 4.2, 0.98], flak: [2.45, 3.6, 0.78], bauwagen: [2.55, 3.7, 0.86], geleit: [2.1, 3.9, 0.98], jaeger: [2.72, 3.9, 0.76], werkstatt: [2.0, 4.2, 0.98] };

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
  pioniere: { wer: ['pionier', 'pionier', 'pionier'], platz: [[-0.72, 0.38], [0.74, 0.46], [0.02, -0.8]], arms: -0.35, mz: [0, 0, 0] },
};
const MANN = 1.14; // Maßstab der Soldaten
/** Zierrat je Volk rund um die Gebäudeplatten */
const ZIER: Record<FactionId, PartName> = { halmark: 'zierH', varnholt: 'zierV', thalvor: 'zierT' };
/** runde oder felsige Gebäude, an die der eckige Zierrat nicht passt */
const OHNE_ZIER: ReadonlySet<Kind> = new Set<Kind>(['turm', 'bunker', 'minen', 'stollen']);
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
}
/** Ausschlag der Wanne beim eigenen Schuss */
const FEDER: Partial<Record<Kind, number>> = { panzer: 0.075, bastion: 0.07, haubitze: 0.11, moerser: 0.08, flak: 0.014, geleit: 0.018, spaeher: 0.02, jaeger: 0.1 };
/** Waffen, die Hülsen auswerfen, mit deren Größe */
const HUELSE: Partial<Record<Kind, number>> = { schuetzen: 0.055, spaeher: 0.075, sturm: 0.055, scharf: 0.07, geleit: 0.1, flak: 0.1, haubitze: 0.2, soeldner: 0.055 };
/** Umfallende Soldaten: x y z Blick Seite Teil Alter Richtung */
const FMAX = 64, FF = 8;
/** Flugzeit abgesprengter Teile am Wrack */
const FLUG = 1;

const E = new THREE.Matrix4(), L = new THREE.Matrix4(), W = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const WHITE = [1, 1, 1];
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrap = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));

/** Bauteile mit eigener Bewegung im Shader oder in Einheitsmaßen: immer ganz */
const GANZ: ReadonlySet<string> = new Set(['kette', 'ausleger', 'geruest', 'rohr', 'geschoss', 'rakete', 'truemmer']);

export class Army {
  readonly group = new THREE.Group();
  readonly tints: number[][];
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
  /** kleine Bildschirme, weit weg: Soldaten etwas größer zeichnen, damit Waffen erkennbar bleiben */
  mann = MANN;
  /** Strichstärke der Bodenringe, wächst mit dem Abstand der Kamera */
  strich = 1;
  /** Farben ohne Volkskennung, für Bodenmarken */
  readonly farbe: number[][];
  /** wie weit die Superwaffe je Seite geladen ist, 0..1; pausiert = steht still */
  private readonly ladung: [number, number] = [0, 0];
  private readonly steht: [boolean, boolean] = [false, false];
  private aimC = new THREE.Color(); private aimS = '';

  constructor(mat: THREE.Material, soldat: THREE.Material, private readonly volk: readonly FactionId[], private readonly dec: Decals, private readonly bars: Bars, private readonly fx: Effects, private readonly ground: Ground) {
    this.farbe = volk.map((f) => { const k = new THREE.Color(FACTIONS[f].color); return [k.r, k.g, k.b]; });
    // Varnholts Rot wird am Modell tiefer, sonst verschwimmt es mit dem Sand
    this.tints = this.farbe.map((c, i) => { const v = volk[i]!, d = v === 'varnholt'; return [Math.min(c[0]!, 0.98) + VOLK[v], c[1]! * (d ? 0.42 : 1), c[2]! * (d ? 0.4 : 1)]; });
    const geos = buildParts();
    for (const k of Object.keys(geos) as PartName[]) {
      const s = SOLDATEN.includes(k);
      this.parts[k] = new Batch(geos[k], s ? soldat : mat, CAP[k], !NOSHADOW.includes(k), s ? this.depth : ROHBAU.includes(k) || k === 'ausleger' ? this.bau : undefined, s);
      this.parts[k].mesh.name = k; this.group.add(this.parts[k].mesh);
    }
    for (const k of Object.keys(BUILDINGS) as BuildingKind[]) {
      if (k === 'haus') continue; // zeichnet stadt.ts
      const g = new THREE.Group(); g.visible = false;
      g.add(new THREE.Mesh(this.ghostGeo(k), this.ghostMat));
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
    L.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
    this.parts[part].push(W.multiplyMatrices(E, L), tint, glow);
  }

  private getVis(e: Entity): Vis {
    let v = this.vis.get(e.id);
    if (!v) {
      v = { phase: (e.id * 0.37) % 1, speed: 0, recoil: 0, aim: e.aim, nx: 0, nz: 0, y: NaN, stamp: 0, spin: (e.id * 1.7) % 6.28, turn: 0, lh: e.heading, smoke: 0, step: 0, cargo: e.cargo, born: false,
        men: -1, face: e.heading, kneel: 0, up: 0, gun: 0, x: e.x, z: e.z, nick: 0, open: 0, prog: -1, busy: 0, work: 0, fa: 0, fav: 0, fb: 0, fbv: 0, spur: 0 };
      this.vis.set(e.id, v);
      if (e.isBuilding) this.ground.clear(e.x, e.z, DIM[e.kind as BuildingKind].w * 0.62);
    }
    return v;
  }

  shotFrom(id: number, kind: Kind, x: number, z: number, tx: number, tz: number, state: GameState, seen: boolean, ziel = 0, hart = false): void {
    const v = this.vis.get(id), d = Math.hypot(tx - x, tz - z) || 1, dx = (tx - x) / d, dz = (tz - z) / d, base = v && !Number.isNaN(v.y) ? v.y : heightAt(state.map, x, z);
    let side = 0, fwd = TURM_MZ[0], up = TURM_MZ[1];
    const t = TRUPP[kind as UnitKind], w = WAGEN[kind as UnitKind];
    if (v) v.recoil = 1;
    const fe = FEDER[kind];
    if (v && fe) { const a = Math.atan2(dx, dz) - v.lh; v.fav -= Math.cos(a) * fe * 20; v.fbv += Math.sin(a) * fe * 20; }
    if (t && v) {
      // reihum schießt ein anderer Mann, bei den Raketentrupps nur, wer ein Rohr trägt
      const n = Math.min(Math.max(v.men, 1), kind === 'raketen' ? 2 : 5); v.gun = (v.gun + 1) % n;
      const p = t.platz[v.gun]!, c = Math.cos(v.face), s = Math.sin(v.face);
      x += (p[0] * c + p[1] * s); z += (p[1] * c - p[0] * s);
      const lie = kind === 'scharf' && v.gun === 0 ? v.kneel : 0;
      side = t.mz[0] * MANN; fwd = t.mz[1] * MANN; up = (t.mz[2] - (lie ? 1.1 * lie : v.gun < 2 ? 0.43 * v.kneel : 0)) * MANN;
    } else if (kind === 'flak' && v) { v.gun = (v.gun + 1) % 2; side = v.gun ? 0.82 : -0.82; fwd = 2.2; up = 1.67 + 1.9 * Math.sin(v.up); }
    else if (kind === 'heli' && v) { v.gun = (v.gun + 1) % 2; side = v.gun ? 1 : -1; fwd = 0.8; up = 0.72; }
    else if (kind === 'jet' && v) { v.gun = (v.gun + 1) % 2; side = v.gun ? 1.15 : -1.15; fwd = 0.6; up = 0.7; }
    else if (w) { const g = w.gun, p = kind === 'haubitze' ? 0.5 : g[4]; fwd = w.tz + g[1] + g[3] * Math.cos(p); up = w.ty + g[0] + g[3] * Math.sin(p); }
    else if (kind === 'spaeher') { fwd = 0.95; up = 1.68; } else if (kind === 'jaeger') { fwd = 4.1; up = 1.25; }
    else if (kind === 'moerser') { fwd = -0.15; up = 2.75; } else if (kind === 'geleit') { fwd = 2.0; up = 2.05; }
    this.fx.shot(kind, x + dx * fwd + dz * side, base + up, z + dz * fwd - dx * side, tx, heightAt(state.map, tx, tz) + 0.9 + ziel, tz, seen, hart);
    const hu = HUELSE[kind]; if (seen && hu) this.fx.huelse(x + dx * fwd * 0.35 + dz * side, base + up - 0.1, z + dz * fwd * 0.35 - dx * side, dx, dz, hu);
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
    for (let i = 0; i < v.men; i++) this.drop(v, t, i, side);
    v.men = 0;
  }
  private drop(v: Vis, t: Trupp, i: number, side: number): void {
    const p = t.platz[i]!, c = Math.cos(v.face), s = Math.sin(v.face);
    this.fall(v.x + p[0] * c + p[1] * s, v.y, v.z + p[1] * c - p[0] * s, v.face + (Math.random() - 0.5), side, SOLDATEN.indexOf(t.wer[i]!));
  }
  private drawFallen(dt: number, map: GameState['map']): void {
    const f = this.fallen;
    for (let i = 0; i < this.fn; i++) {
      const o = i * FF, age = (f[o + 6]! += dt);
      if (age > 2.4) { this.fn--; f.copyWithin(o, this.fn * FF, this.fn * FF + FF); i--; continue; }
      const k = clamp(age / 0.5, 0, 1), y = heightAt(map, f[o]!, f[o + 2]!) + 0.12 * k;
      E.makeTranslation(f[o]!, y, f[o + 2]!);
      const part = this.parts[SOLDATEN[f[o + 5]!]!];
      L.compose(P.set(0, 0, 0), Q.setFromEuler(EU.set(k * k * 1.5 * f[o + 7]!, f[o + 3]!, k * 0.25, 'YXZ')), S.setScalar(this.mann));
      if (part.push(W.multiplyMatrices(E, L), this.tints[f[o + 4]!]!, clamp((2.4 - age) / 0.9, 0, 0.998))) part.setPose(0.1, 0.35 * k, 0.12 * k, -1.1 * k, 0, 0, -0.2 * k * f[o + 7]!);
    }
  }

  draw(state: GameState, view: ViewState, alpha: number, dt: number, real: number, time: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    const { map } = state, stamp = ++this.stamp; this.jetzt = state.time + (alpha - 1) * TICK;
    this.dec.drawBoden(dt, vx0, vx1, vz0, vz1);
    const lack0 = state.players[0].powerUsed > state.players[0].powerMade, lack1 = state.players[1].powerUsed > state.players[1].powerMade;
    for (const s of [0, 1] as const) for (const p of state.players[s].powers) if (POWERS[p.id].site) { this.ladung[s] = p.locked ? 0 : 1 - p.ready / (p.span ?? POWERS[p.id].cooldown); this.steht[s] = !!p.paused; }
    for (const e of state.entities.values()) {
      const v = this.getVis(e); v.stamp = stamp;
      const x = e.px + (e.x - e.px) * alpha, z = e.pz + (e.z - e.pz) * alpha;
      const fog = state.fog[tileIndex(map, x, z)]!;
      v.recoil = Math.max(v.recoil - dt * (e.kind === 'haubitze' ? 2 : 5), 0);
      if (e.side === 1 && (e.hidden || (e.isBuilding ? fog < 1 : fog !== 2))) { v.men = -1; continue; }
      const w = e.isBuilding ? 9 : 3;
      if (x < vx0 - w || x > vx1 + w || z < vz0 - w || z > vz1 + w) { v.men = -1; continue; }
      const tint = this.tints[e.side]!, lack = e.jammed || (e.side === 0 ? lack0 : lack1);
      const sel = view.selected.has(e.id), hov = view.hoverId === e.id, frac = Math.max(e.hp / e.maxHp, 0), live = fog === 2 || e.side === 0;
      // Ohne eigene Wahl stehen Gebäude zum Betrachter: Tore und Turbinen bleiben lesbar. Gedreht wird in Viertelschritten, passend zum Raster
      const heading = e.isBuilding ? dirAngle(e.dir) : e.pheading + wrap(e.heading - e.pheading) * alpha;
      v.aim += wrap(e.aim - v.aim) * Math.min(dt * 9, 1);
      const gy = heightAt(map, x, z);
      let y = gy;
      if (e.isBuilding) y = this.building(e, v, x, z, gy, heading, tint, lack, dt, time, live);
      else y = this.unit(e, v, x, z, gy, heading, tint, dt, time, state);
      v.y = y;
      if (e.jammed && live) this.stoerung(e, x, y, z, dt, time);
      if (e.hidden) this.dec.put(SHAPE.tarn, x, gy + 0.1, z, e.radius * 1.5 + 0.2, time * 0.15, v.nx, v.nz, 0.75, 0.95, 1, 0.75);
      // Rauch und Feuer bei schweren Schäden
      if (frac < 0.4 && live && e.progress >= 1 && !(e.kind in TRUPP)) {
        v.smoke += dt * (e.isBuilding ? 9 : 5) * (1.3 - frac);
        while (v.smoke > 1) {
          v.smoke -= 1;
          const r = e.isBuilding ? e.radius * 0.5 : 0.3, ox = x + (Math.random() - 0.5) * 2 * r, oz = z + (Math.random() - 0.5) * 2 * r, oy = y + TOP[e.kind] * (e.isBuilding ? 0.5 : 0.6);
          this.fx.smoke(ox, oy, oz, e.isBuilding ? 1.9 : 0.95, 0.8);
          if (frac < 0.25 || e.isBuilding) this.fx.fire(ox, oy - 0.2, oz, e.isBuilding ? 1.0 : 0.5);
        }
      }
      if (sel || hov) {
        const k = e.side === 0 ? 1 : 0, a = sel ? 1 : 0.55, r = e.radius * (e.isBuilding ? 1.32 : 1.35) + 0.25 + (sel ? 0 : 0.1);
        this.dec.put(SHAPE.ring, x, gy + (e.isBuilding ? 0.35 : 0.1), z, r, time * 0.25, e.isBuilding ? 0 : v.nx, e.isBuilding ? 0 : v.nz, k ? 0.55 : 1, k ? 1 : 0.25, k ? 0.86 : 0.12, a);
      }
      const building = e.progress < 1;
      if (e.rank) this.bars.rank(x, y + TOP[e.kind], z, e.kind === 'bastion' ? 54 : e.kind in TRUPP ? 28 : 36, e.rank);
      if (sel || hov || frac < 0.999 || building || e.seized > 0 || (e.aboard && e.side === 0)) {
        const q = e.queue[0];
        const second = building ? e.progress : e.seized > 0 ? e.seized : e.side === 0 && q ? q.progress : e.aboard && e.side === 0 ? e.aboard / e.seats : e.kind === 'laster' && e.side === 0 && (sel || hov) ? e.cargo / UNITS.laster.capacity! : -1;
        this.bars.put(x, y + (e.kind === 'haus' ? (state.houses.get(e.id)?.etagen ?? 2) * 2.2 + 2.5 : building ? Math.max(TOP[e.kind] * 0.6, 3) : TOP[e.kind]), z, e.isBuilding ? 58 : e.kind === 'bastion' ? 54 : e.kind in TRUPP ? 28 : 36, frac, second, e.isBuilding ? 8 : 4, e.side, e.kind === 'laster');
      }
      if (sel && e.rally && e.side === 0) this.rally(e, x, z, state, time, tint);
      if (sel && e.kind === 'flak') this.circle(x, z, UNITS.flak.weapon!.range, time, 0.55, 0.85, 1, 0.4);
      if (sel && e.kind === 'drohne') this.circle(x, z, UNITS.drohne.mark! * sonder(state, e.side).mark, time, 1, 0.8, 0.4, 0.45, 0.4);
      if (sel && e.kind === 'mast') this.circle(x, z, BUILDINGS.mast.stoer! * sonder(state, e.side).stoer, time, 0.72, 0.5, 1, 0.55);
      if (sel && e.kind === 'stoerer') this.circle(x, z, UNITS.stoerer.jam!, time, 0.72, 0.5, 1, 0.55);
      if (sel && e.kind === 'turm') this.circle(x, z, BUILDINGS.turm.weapon!.range * FACTIONS[this.volk[e.side]!].turmRange * boostOf('gebaeude', e.tier, this.volk[e.side]!).range * (e.ausbau === 1 ? AUSBAU.turm!.range! : 1), time, 0.55, 1, 0.86, 0.5);
    }
    for (const [id, v] of this.vis) if (v.stamp !== stamp) this.vis.delete(id);
    this.drawFallen(dt, map);
    this.wracks(state, dt, time, vx0, vx1, vz0, vz1);
    this.ziele(state, time, vx0, vx1, vz0, vz1);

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
    if (view.aim) this.zielen(view.aim, time);
    for (const k in this.parts) this.parts[k as PartName].flush();
    this.bars.flush();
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

    if (kind === 'heli' || kind === 'jet' || kind === 'drohne') return this.luft(e, v, x, z, gy, heading, tint, dt, time, state);

    const gx = (heightAt(map, x - r, z) - heightAt(map, x + r, z)) / (2 * r), gz = (heightAt(map, x, z - r) - heightAt(map, x, z + r)) / (2 * r);
    v.nx += (gx - v.nx) * s; v.nz += (gz - v.nz) * s;
    const { fx, fz, rx, rz } = this.basis(x, y, z, heading, v.nx, v.nz);
    this.staub(kind, v, x, z, gy, fx, fz, r, moving, sp, dt);

    const aim = wrap(v.aim - heading), rec = v.recoil * v.recoil, dh = wrap(heading - v.lh); v.lh = heading;
    v.spin = (v.spin + sp * dt) % 1000; v.turn = (v.turn + clamp(dh, -0.3, 0.3)) % 1000;
    // Nicken beim Anfahren und Bremsen, Zittern des Motors
    v.nick += (clamp((v.speed - was) / Math.max(dt, 0.01) * -0.006, -0.06, 0.06) - v.nick) * Math.min(dt * 6, 1);
    const h = Math.min(dt, 0.033);
    v.fav += (-190 * v.fa - 7.5 * v.fav) * h; v.fa = clamp(v.fa + v.fav * h, -0.16, 0.16); v.fbv += (-190 * v.fb - 7.5 * v.fbv) * h; v.fb = clamp(v.fb + v.fbv * h, -0.14, 0.14);
    const nk = v.nick + v.fa;
    this.spur(kind, v, x, z, heading, sp, moving, dt);
    // Auspuff: kräftiger Qualm beim Anfahren, sonst nur ab und zu ein Hauch
    if (kind !== 'spaeher' && Math.random() < dt * (v.speed - was > dt * 2 ? 16 : moving ? 1.6 : 0.5)) this.fx.part(x - fx * r + rx * r * 0.45, y + 1.15, z - fz * r + rz * r * 0.45, -fx * 0.8, 1.3, -fz * 0.8, 1.1, 0.13, 0.55, 0.16, 0.15, 0.15, 0.34, 0, 0);
    const jig = Math.sin(time * 31 + e.id) * (moving ? 0.012 : 0.004);
    const extra = ANBAU[kind], volk = this.volk[e.side];
    if (extra && volk !== 'halmark') this.put(volk === 'thalvor' ? 'verkleidung' : 'panzerung', tint, 1, 0, extra[2] + jig, 0, nk, 0, v.fb, extra[0], 1, extra[1]);

    if (extra && e.tier) {
      if (e.tier > 1) this.put('zusatz', tint, 1, 0, extra[2] + jig, 0, nk, 0, v.fb, extra[0], 1, extra[1]);
      this.stufen(e.tier, tint, 0, extra[2] + 0.42 + jig, -extra[1] * 0.52);
      if (e.tier > 3) this.put('antenne', tint, 1, extra[0] * 0.38, extra[2] + 0.2 + jig, -extra[1] * 0.42, -0.12 - nk * 3, 0, 0, 0.8, 0.8, 0.8);
    }

    const w = WAGEN[kind];
    if (w) {
      // Ohne Ziel sucht der Turm langsam die Umgebung ab
      v.work += ((!moving && e.targetId === null && kind !== 'haubitze' ? 1 : 0) - v.work) * Math.min(dt * 1.4, 1);
      const blick = aim + v.work * 0.42 * Math.sin(time * 0.37 + e.id * 2.3) * Math.sin(time * 0.11 + e.id);
      const [kx, ky, kz] = w.ks, pitch = 0.26 * kz;
      for (const o of w.ketten) for (const sd of LR) this.put('kette', tint, 60 + sd * (((v.spin - sd * v.turn * o) / pitch) % 40), sd * o, 0, 0, 0, sd < 0 ? Math.PI : 0, 0, kx, ky, kz);
      // Der Rückstoß drückt die Wanne gegen die Schussrichtung
      const nick = nk, roll = v.fb, sa = Math.sin(blick), ca = Math.cos(blick), [gh, gz2, gt, glen, rest] = w.gun;
      const lift = kind === 'haubitze' ? (v.up += ((e.state === 'attack' ? 0.5 : 0.14) - v.up) * Math.min(dt * 2.5, 1)) : rest;
      this.put(kind as PartName, tint, 1, 0, jig, 0, nick, 0, roll);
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
      v.cargo += (e.cargo - v.cargo) * Math.min(dt * 4, 1);
      const c = Math.min(v.cargo / UNITS.laster.capacity!, 1);
      if (c > 0.02) this.put('ladung', WHITE, 1, 0, 1.28 + 0.42 * c + jig, -1.1, 0, 0, 0, 0.6 + 0.28 * c, 0.3 + 0.7 * c, 0.75 + 0.4 * c);
      if (work && Math.random() < dt * 12) this.fx.part(x + fx * 2.7, y + 0.5, z + fz * 2.7, (Math.random() - 0.5) * 2.4, 2.2, (Math.random() - 0.5) * 2.4, 0.5, 0.13, 0.05, 0.95, 0.9, 1, 1, 0.3, -9);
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
    const jet = e.kind === 'jet', drohne = e.kind === 'drohne', hoch = liftOf(e), s = Math.min(dt * 5, 1), tief = heightAt(state.map, x + Math.sin(heading) * 3, z + Math.cos(heading) * 3);
    const soll = (hoch > 0.5 ? Math.max(gy, tief, 0) : gy) + hoch + (jet && !e.alt ? 0.35 : 0) + (jet ? 0 : e.alt * Math.sin(time * 1.7 + e.id) * 0.14);
    const y = Number.isNaN(v.y) ? soll : v.y + (soll - v.y) * (e.alt ? s * 1.6 : 1);
    const dh = wrap(heading - v.lh) / Math.max(dt, 0.01); v.lh = heading;
    // In die Kurve legen; der Hubschrauber senkt beim Vorwärtsflug die Nase
    v.nx += (clamp(dh * (jet ? 0.42 : 0.16), jet ? -1 : -0.4, jet ? 1 : 0.4) * e.alt - v.nx) * s;
    v.nz += ((jet ? (e.alt > 0 && e.alt < 1 ? (e.state === 'return' ? 0.12 : -0.22) : 0) : clamp(v.speed / 12, 0, 1) * 0.24) - v.nz) * s;
    this.basis(x, y, z, heading, 0, 0);
    this.put(jet ? 'jet' : drohne ? 'drohne' : 'heli', tint, 1, 0, 0, 0, v.nz, 0, -v.nx);
    if (e.tier) this.stufen(e.tier, tint, 0, jet ? 1.42 : drohne ? 0.84 : 2.02, jet ? -1.2 : drohne ? 0.0 : -0.75, drohne ? 0.6 : 0.8);
    if (drohne) {
      v.spin = (v.spin + dt * 38) % 6.2832; this.put('propeller', tint, 1, 0, 0.62, -0.92, 0, 0, v.spin, 0.72);
      return y;
    }
    if (jet) {
      for (let i = 0; i < e.ammo; i++) { const k = i ? 1 : -1; this.put('bombe', tint, 1, k * 1.15 * Math.cos(v.nx), 0.78 - k * 1.15 * Math.sin(v.nx), -0.35, v.nz, 0, -v.nx); }
      if (e.alt > 0) {
        v.step += dt;
        while (v.step > 0.03) { v.step -= 0.03; for (const k of LR) this.fx.part(x - Math.sin(heading) * 2.4 + Math.cos(heading) * k * 0.24, y + 0.95, z - Math.cos(heading) * 2.4 - Math.sin(heading) * k * 0.24, 0, 0, 0, 0.16, 0.34, 0.08, 1, 0.55, 0.18, 0.75, 0.9, 0); }
        if (Math.abs(v.nx) > 0.45) for (const k of LR) this.fx.part(x + Math.cos(heading) * k * 2.1, y + 1 - k * Math.sin(v.nx) * 2.1, z - Math.sin(heading) * k * 2.1, 0, 0, 0, 0.7, 0.07, 0.16, 0.85, 0.87, 0.9, 0.35, 0, 0);
      }
    } else {
      v.spin = (v.spin + dt * 21) % 6.2832;
      this.put('rotor', tint, 1, 0, 2.38, v.nz * 2.2, v.nz, v.spin, -v.nx);
      this.put('rotor', tint, 1, 0.16, 1.98, -3.85, 0, 0, Math.PI / 2 + 0.001, 0.26, 0.6, 0.26);
      if (y - gy < 4 && Math.random() < dt * 14) { const a = Math.random() * 6.28; this.fx.dust(x + Math.sin(a) * 2.4, gy, z + Math.cos(a) * 2.4, 1.6); }
    }
    // Ohne echte Schatten ein Fleck, der mit der Höhe in Lichtrichtung wandert: so bleibt die Flughöhe lesbar
    return y;
  }
  /** Höhe eines Flugzeugs über Grund, solange es noch gezeichnet wurde */
  hoch(id: number, x: number, z: number, state: GameState): number { const v = this.vis.get(id); return v && !Number.isNaN(v.y) ? Math.max(v.y - heightAt(state.map, x, z), 0) : 0; }

  /** Ein Leuchtstrich je erforschter Stufe, nebeneinander */
  private stufen(n: number, tint: number[], x: number, y: number, z: number, k = 1): void {
    for (let i = 0; i < n; i++) this.put('abzeichen', tint, 1, x + (i - (n - 1) / 2) * 0.36 * k, y, z, 0, 0, 0, k, k, k);
  }

  /** Grundmatrix E aus Bodenneigung und Blickrichtung; liefert Vorwärts- und Seitenrichtung am Boden */
  private readonly dir = { fx: 0, fz: 1, rx: 1, rz: 0 };
  private basis(x: number, y: number, z: number, heading: number, nx: number, nz: number): { fx: number; fz: number; rx: number; rz: number } {
    const nl = Math.sqrt(nx * nx + 1 + nz * nz), ux = nx / nl, uy = 1 / nl, uz = nz / nl;
    let fx = Math.sin(heading), fy = 0, fz = Math.cos(heading);
    const k = fx * ux + fz * uz; fx -= ux * k; fy -= uy * k; fz -= uz * k;
    const fl = Math.sqrt(fx * fx + fy * fy + fz * fz); fx /= fl; fy /= fl; fz /= fl;
    const rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx;
    E.set(rx, ux, fx, x, ry, uy, fy, y, rz, uz, fz, z, 0, 0, 0, 1);
    const d = this.dir; d.fx = fx; d.fz = fz; d.rx = rx; d.rz = rz; return d;
  }

  /** Wracks: verkohlte Reste aus denselben Bauteilen, darum ohne eigene Zeichenaufrufe. Am Ende versanden sie. */
  private wracks(state: GameState, dt: number, time: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    const { map } = state, ruhe = Math.min(1, 12 / Math.max(state.wrecks.size, 1));
    for (const w of state.wrecks.values()) {
      if (w.x < vx0 - 3 || w.x > vx1 + 3 || w.z < vz0 - 3 || w.z > vz1 + 3 || state.fog[tileIndex(map, w.x, w.z)] !== 2) continue;
      const rest = w.until - this.jetzt, alt = Math.max(WRECK_SECONDS - rest, 0), weg = clamp(1 - rest / 9, 0, 1), r = UNITS[w.kind].radius;
      const y = heightAt(map, w.x, w.z), nx = (heightAt(map, w.x - r, w.z) - heightAt(map, w.x + r, w.z)) / (2 * r), nz = (heightAt(map, w.x, w.z - r) - heightAt(map, w.x, w.z + r)) / (2 * r);
      // leicht verkantet, eingesackt und zum Schluss im Sand verschwindend
      this.basis(w.x, y - 0.12 - weg * weg * 1.5, w.z, w.heading, nx + Math.sin(w.id * 2.3) * 0.1, nz + Math.cos(w.id * 3.1) * 0.1);
      const glut = clamp(1 - alt / 22, 0, 1) * (0.8 + 0.2 * Math.sin(time * 5 + w.id)); WT[1] = weg;
      this.wrack(w, glut, alt);
      if (WAGEN[w.kind] && w.id % 3 === 0 && alt >= FLUG && alt - dt < FLUG) for (let i = 0; i < 6; i++) this.fx.dust(w.x + (Math.random() - 0.5) * 2, y, w.z + (Math.random() - 0.5) * 2, 1.7); // der Turm schlägt auf
      this.dec.put(SHAPE.disc, w.x, y + 0.07, w.z, r * 2.1, 0, nx, nz, 0.1, 0.085, 0.08, 0.7 * (1 - weg));
      const f = (1 - alt / WRECK_SECONDS) * ruhe;
      if (Math.random() < dt * (0.8 + 5 * f * f)) this.fx.smoke(w.x + (Math.random() - 0.5) * r, y + 1.1, w.z + (Math.random() - 0.5) * r, 0.6 + 0.9 * f, 0.55 + 0.4 * f);
      if (alt < 14 && Math.random() < dt * 6 * ruhe) this.fx.fire(w.x + (Math.random() - 0.5) * r, y + 1, w.z + (Math.random() - 0.5) * r, 0.75);
    }
  }
  private wrack(w: Wreck, g: number, alt: number): void {
    // Turm, Kette und Rad fliegen beim Volltreffer hoch und fallen erst dann an ihren Platz
    const fl = Math.min(alt / FLUG, 1), um = 1 - fl, bogen = 4 * fl * um;
    const kind = w.kind, a = w.id % 3, q = WAGEN[kind], s = w.id % 2 ? 1 : -1;
    if (q) {
      const [kx, ky, kz] = q.ks, lift = -0.16;
      this.put(kind as PartName, WT, g, 0, 0, 0, 0, 0, 0.03 * s);
      // eine Kette ist abgesprungen und liegt neben der Wanne
      q.ketten.forEach((o, i) => { for (const sd of LR) if (i || sd !== s) this.put('kette', WT, 60, sd * o, 0, 0, 0, sd < 0 ? Math.PI : 0, 0, kx, ky, kz); });
      this.put('kette', WT, 60, s * (q.ketten[q.ketten.length - 1]! + 0.95 * fl), 0.2 + bogen * 0.8, -0.3, 0, 0.25 * s, 1.45 * fl, kx, ky * 0.6, kz * 0.9);
      if (a === 0) { this.put(q.turm, WT, g + bogen, -s * 0.5 * fl, q.ty + 0.18 * fl + bogen * 4.2, q.tz - 0.7 * fl, -0.3 * fl - um * fl * 5, 2.4 * fl, 0.42 * s * fl + bogen * 1.3 * s); return; } // Turm abgehoben, Rohr weggerissen
      const yaw = (a === 1 ? 0.5 : -0.8), f = q.gun[1] - 0.2;
      this.put(q.turm, WT, g, 0, q.ty - 0.06, q.tz, 0.07, yaw, 0.05);
      this.put('rohr', WT, 1, Math.sin(yaw) * f, q.ty + q.gun[0] - 0.1, q.tz + Math.cos(yaw) * f, -lift, yaw, 0, q.gun[2], q.gun[2], q.gun[3]);
      return;
    }
    const x: [PartName, number, number, number, number, number, number, number][] = kind === 'laster' ? [['laster', 0, -0.12, 0, 0.03, 0, 0.05 * s, 1], ['schaufel', 0.4 * s, 0.35, 2.3, 0.4, 0.5 * s, 0, 1]]
      : kind === 'bauwagen' ? [['bauwagen', 0, -0.05, 0, 0, 0, 0.05 * s, 1], ['ausleger', ARM.x, ARM.y, ARM.z, -0.22, 0.7 * s, 0, 1]]
      : kind === 'geleit' ? [['geleit', 0, -0.2, 0, 0.02, 0, 0.06 * s, 1], ['geleitturm', 0.1, 1.42, 0.05, 0.12, 0.9 * s, 0.1, 1]]
      : kind === 'moerser' ? [['moerser', 0, -0.12, 0, 0.03, 0, 0.05 * s, 1], ['rohr', 0.3 * s, 0.95, -1.0, -0.25, 1.3 * s, 0, 0.17]]
      : kind === 'heli' ? [['heli', 0, -0.35, 0, 0.12, 0, 0.5 * s, 1], ['rotor', 0.9 * s, 0.5, 1.2, 0.35, 0.6, 0.2 * s, 1]]
      : kind === 'drohne' ? [['drohne', 0, -0.3, 0, 0.35, 0.3, 0.3 * s, 1]]
      : kind === 'werkstatt' ? [['werkstatt', 0, -0.12, 0, 0.03, 0, 0.06 * s, 1], ['kran', 1.1 * s, 0.25, -1.4, 0.2, 1.2 * s, 1.3 * s, 1]]
      : kind === 'jaeger' ? [['jaeger', 0, -0.08, 0, 0.02, 0, 0.04 * s, 1], ['rohr', 0.15 * s, 1.05, 1.3, 0.2, 0.16 * s, 0, 0.11]]
      : kind === 'sprenger' ? [['sprenger', 0, -0.2, 0, 0.1, 0, 0.12 * s, 1]]
      : kind === 'jet' ? [['jet', 0, -0.55, 0, 0.2, 0, 0.32 * s, 1]]
      : kind === 'stoerer' ? [['stoerer', 0, -0.12, 0, 0.03, 0, 0.06 * s, 1], ['stoerant', -1.7 * s, 0.25, -1.2, 1.2, 0.5, 0.3, 1]] : [['spaeher', 0, -0.15, 0, 0.02, 0, 0.09 * s, 1]];
    for (const [p, px, py, pz, rx, ry, rz, k] of x) this.put(p, WT, g, px, py, pz, rx, ry, rz, k, k, p === 'rohr' ? (kind === 'jaeger' ? 2.4 : 1.9) : k);
    if (kind === 'jaeger' || kind === 'sprenger') { const j = kind === 'jaeger', b = j ? 1.05 : 0.78, [kx, ky, kz] = j ? [1, 0.92, 0.97] : [0.8, 0.72, 0.68]; this.put('kette', WT, 60, -s * b, 0, 0, 0, s > 0 ? Math.PI : 0, 0, kx, ky, kz); this.put('kette', WT, 60, s * (b + 0.95 * fl), 0.2 + bogen * 0.8, -0.3, 0, 0.25 * s, 1.45 * fl, kx, ky * 0.7, kz); return; }
    if (kind === 'bauwagen') { this.put('kette', WT, 60, -s * 1.02, 0, 0, 0, s > 0 ? Math.PI : 0, 0, 1.1, 1, 0.94); this.put('kette', WT, 60, s * 1.9, 0.2, -0.4, 0, 0.3, 1.45, 1, 0.6, 0.85); return; }
    if (kind === 'heli' || kind === 'jet' || kind === 'drohne') return;
    const [bx, by, achsen] = RAD[kind] ?? RAD.spaeher!;
    achsen.forEach((z, i) => { for (const sd of LR) if ((i * 2 + (sd > 0 ? 1 : 0) + w.id) % 3) this.put('rad', WT, g, sd * bx, by - 0.12, z, i, 0, sd * 0.18, 0.85, 0.82, 0.82); });
    this.put('rad', WT, 0, s * (bx + 1.1 * fl), 0.16 + bogen * 2.6, 0.8, um * 9, 0.4, 1.4 * fl, 0.85, 0.82, 0.82);
  }

  /** Abdruck von Ketten und Reifen im Boden */
  private spur(kind: UnitKind, v: Vis, x: number, z: number, heading: number, sp: number, moving: boolean, dt: number): void {
    const b = SPUR[kind]; if (!moving || !b) return;
    if ((v.spur += sp * dt) < b[0] * 1.6) return;
    v.spur = 0; this.dec.spur(x, z, b[0], heading, b[1]);
  }

  /** Staub hinter Rädern, Ketten und Stiefeln */
  private staub(kind: UnitKind, v: Vis, x: number, z: number, gy: number, fx: number, fz: number, r: number, moving: boolean, sp: number, dt: number): void {
    if (!moving) return;
    const fuss = kind in TRUPP;
    v.step += sp * dt;
    if (v.step < (kind === 'spaeher' || kind === 'geleit' ? 1.6 : fuss ? 1.5 : 1.1)) return;
    v.step = 0;
    this.fx.dust(x - fx * r * 0.9 + (Math.random() - 0.5) * r, gy, z - fz * r * 0.9 + (Math.random() - 0.5) * r, fuss ? 0.55 : r * 1.15);
  }

  /** Ein Trupp: jeder Mann steht auf eigenem Boden, läuft in eigenem Takt und feuert reihum */
  private trupp(e: Entity, v: Vis, t: Trupp, x: number, z: number, heading: number, tint: number[], dt: number, time: number, state: GameState, moving: boolean): void {
    const map = state.map, full = t.wer.length, n = clamp(Math.ceil((e.hp / e.maxHp) * full - 0.02), 1, full);
    v.x = x; v.z = z; if (Number.isNaN(v.y)) v.y = heightAt(map, x, z);
    if (v.men < 0 || n > v.men) v.men = n;
    while (v.men > n) this.drop(v, t, --v.men, e.side);
    const scharf = e.kind === 'scharf', birgt = e.state === 'salvage' && !moving;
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
    if (moving) v.phase = (v.phase + (v.speed * dt) / 2.45) % 1; // Schrittlänge passt zur Beinschwingung, die Füße rutschen nicht
    const twist = moving && fight ? clamp(wrap(v.aim - heading), -1.3, 1.3) : 0, c = Math.cos(v.face), s = Math.sin(v.face);
    for (let i = 0; i < v.men; i++) {
      const p = t.platz[i]!, mx = x + p[0] * c + p[1] * s, mz = z + p[1] * c - p[0] * s, g = heightAt(map, mx, mz), own = Math.sin(e.id * 7.3 + i * 2.1);
      // der erste Scharfschütze liegt am Boden; gekippt wird um die Füße
      const lie = scharf && i === 0 ? v.kneel : 0, yaw = v.face + own * (moving ? 0.06 : (scharf ? 0.12 : 0.28) * (1 - v.up)), M1 = this.mann * (1 + own * 0.03);
      const back = lie * 1.05 * M1, hoch = lie * 0.24;
      if (lie > 0) Q.setFromEuler(EU.set(lie * 1.5, yaw, 0, 'YXZ')); else Q.setFromAxisAngle(UP, yaw);
      L.compose(P.set(mx - Math.sin(yaw) * back, g + hoch, mz - Math.cos(yaw) * back), Q, S.setScalar(M1));
      const kick = i === v.gun ? v.recoil * v.recoil : 0;
      const kn = lie > 0 ? 0 : i < 2 || fix ? v.kneel : 0;
      // Pioniere hämmern; sonst atmet die Haltung nur leicht
      const arms = lie > 0.3 ? 1.45 * lie : fix ? -0.35 + Math.max(Math.sin(time * 7 + i * 2), -0.4) * 0.6 : t.arms * (1 - Math.max(v.up, scharf ? v.kneel : 0)) + Math.sin(time * 1.6 + own * 5) * 0.03;
      const part = this.parts[t.wer[i]!];
      if (e.tier && lie <= 0) { E.makeRotationY(yaw).setPosition(mx, g, mz); this.stufen(e.tier, tint, 0, (1.36 - kn * 0.35) * M1, -0.3 * M1, 0.3); }
      if (part.push(L, tint, e.hidden ? 2 : 1)) part.setPose((v.phase + i * 0.29) % 1, lie > 0.3 ? 0 : amp, kn, arms, lie > 0 ? 0 : twist, kick, moving || lie > 0 ? 0 : 0.05 + 0.1 * v.up * (1 - kn) + (fix ? 0.25 : 0));
    }
  }

  private building(e: Entity, v: Vis, x: number, z: number, gy: number, heading: number, tint: number[], lack: boolean, dt: number, time: number, live: boolean): number {
    if (e.kind === 'haus') return gy; // zeichnet stadt.ts
    const kind = e.kind as Exclude<BuildingKind, 'haus'>, dim = DIM[kind], p = e.progress, done = p >= 1;
    if (e.progress > v.prog + 1e-6) { if (v.prog >= 0) v.busy = 0.8; v.prog = e.progress; } else v.busy = Math.max(v.busy - dt, 0);
    E.makeRotationY(heading).setPosition(x, gy, z);
    // Ort auf der Karte zu einem Punkt am Modell, für Rauch, Funken und Lampen
    const co = Math.cos(heading), si = Math.sin(heading), wx = (lx: number, lz: number): number => x + lx * co + lz * si, wz = (lx: number, lz: number): number => z - lx * si + lz * co;
    // Der Bau wächst in fünf Stufen von unten nach oben: der Shader kappt das Modell auf die Bauhöhe und lässt den Rohbau grau
    // Wackelkontakt: schwer beschädigt oder ohne Strom flackern die Lampen
    const zuck = Math.sin(Math.floor(time * 11) * 12.9898 + e.id * 78.233) * 43758.5453, wild = zuck - Math.floor(zuck);
    let glow = lack ? (wild > 0.965 ? 0.7 : 0.05) : e.hp < e.maxHp * 0.5 && wild > 0.72 ? 0.12 : 1;
    if (!done) {
      const s = p * 5, f = s - Math.floor(s), stufe = (Math.floor(s) + clamp((f - 0.55) / 0.45, 0, 1)) / 5;
      const hoch = 0.16 + Math.min(p * 9, 1) * 0.36 + stufe * dim.h * 1.35, aktiv = v.busy > 0, w = dim.w;
      glow = -(1 + hoch);
      this.put('geruest', tint, 1, 0, 0, 0, 0, 0, 0, w, Math.min(hoch + 1.1, dim.h * 1.05), w);
      // Material am Rand: wird mit jeder Stufe weniger
      for (let i = Math.floor(stufe * 5); i < 4; i++) this.put('kiste', tint, 1, w * (0.62 - (i % 2) * 0.05), 0, w * (0.4 - i * 0.2), 0, i * 0.7, 0, 0.95);
      if (live && aktiv) {
        if (Math.random() < dt * 9) { const a = Math.random() * 6.28; this.fx.dust(x + Math.cos(a) * w * 0.5, gy, z + Math.sin(a) * w * 0.5, 1.7); }
        if (Math.random() < dt * 5) this.fx.schweissen(x + (Math.random() - 0.5) * w * 0.8, gy + hoch * 0.9 + 0.2, z + (Math.random() - 0.2) * w * 0.5);
      } else if (e.side === 0) this.bars.sign(x, gy + Math.max(TOP[kind] * 0.6, 3) + 1.1, z, 32, 0.95, 2); // ruht: Bauzeichen, bis wieder ein Baufahrzeug anpackt
      this.put(kind, tint, glow, 0, 0, 0);
      return gy;
    }
    this.put(kind, tint, kind === 'kraftwerk' ? 10 + v.spin : kind === 'fabrik' ? 10 + v.open : glow, 0, 0, 0); // Lüfter und Rolltor bewegen sich im Shader
    if (kind === 'minen') { // nur die Ladungen, die noch liegen; keine Zierteile, Ausbau bleibt unsichtbar
      for (let i = 0; i < Math.min(e.ammo, MINEN.length); i++) this.put('mine', tint, 0.4 + 0.6 * Math.max(Math.sin(time * 2 + i * 1.6 + e.id), 0), MINEN[i]![0], 0, MINEN[i]![1], 0, i * 1.3);
      return gy;
    }
    if (!OHNE_ZIER.has(kind)) this.put(ZIER[this.volk[e.side]!], tint, glow, 0, FLACH[kind] ?? 0, 0, 0, 0, 0, dim.w * (kind === 'kommando' ? 1.02 : 1), 1, dim.w);
    if (e.tier) {
      const turm = kind === 'turm', w = dim.w * (kind === 'kommando' ? 1.02 : 1);
      if (e.tier > 1 && (turm || !OHNE_ZIER.has(kind))) this.put('schutz', tint, glow, 0, FLACH[kind] ?? 0, 0, 0, 0, 0, w, turm ? 0.8 : 1, w);
      this.stufen(e.tier, tint, 0, 0.66 + (FLACH[kind] ?? 0), w * 0.55, 1.7);
      if (e.tier > 3) this.put('antenne', tint, glow, w * 0.47, 0.4, -w * 0.47, 0, 0, 0, 1.5, 1.9, 1.5);
    }
    if (e.ausbau !== null) this.ausbau(e, kind, tint, glow, x, gy, z, live, dt);
    const a = EXTRA[kind][0], q = e.queue[0];
    if (live && !lack && a && (kind === 'kommando' || kind === 'flugplatz' || kind === 'lage' || kind === 'mast') && (v.step += dt) > 1.7) { v.step = 0; this.fx.part(wx(a[1]!, a[3]!), gy + a[2]! + (kind === 'mast' ? 2.15 : 1.7), wz(a[1]!, a[3]!), 0, 0, 0, 0.5, 0.42, 0.3, 1, 0.16, 0.08, 1, 1, 0); } // Warnlampe am Mast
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
      if (live && !lack && Math.random() < dt * 5) this.fx.part(wx(SCHLOT[0], SCHLOT[2]), gy + SCHLOT[1], wz(SCHLOT[0], SCHLOT[2]), 0.6 + Math.random() * 0.4, 1.7, -0.15, 2.6, 0.26, 1.25, 0.2, 0.19, 0.18, 0.42, 0, 0);
    } else if (kind === 'flugplatz') {
      if (!lack) v.spin = (v.spin + dt * 1.6) % 6.2832;
      this.put('radar', tint, glow, a![1], a![2], a![3], 0, v.spin, 0, a![4]);
    } else if (kind === 'lage') {
      if (!lack) v.spin = (v.spin + dt * 0.5) % 6.2832;
      this.put('radar', tint, glow, a![1], a![2], a![3], 0, Math.sin(v.spin) * 1.2 + 0.4, 0, a![4]);
    } else if (kind === 'kaserne') this.put('flagge', tint, glow, a![1], a![2], a![3], 0, Math.sin(time * 1.1 + e.id) * 0.18);
    else if (kind === 'fabrik') {
      const busy = !!q && !lack;
      v.open += ((busy && q!.progress > 0.88 ? 1 : 0) - v.open) * Math.min(dt * 1.6, 1);
      if (busy && live && Math.random() < dt * 3) { const lx = 2.45 + (Math.random() - 0.5) * 0.7; this.fx.spark(wx(lx, 1.7), gy + 1.4, wz(lx, 1.7), 3, 2.6); }
      if (busy && live && Math.random() < dt * 2.5) this.fx.part(wx(2.9, -2.6), gy + 4.5, wz(2.9, -2.6), 0.7, 1.4, -0.1, 2.2, 0.25, 1.0, 0.34, 0.31, 0.29, 0.4, 0, 0);
    } else if (kind === 'turm') {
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
    if (e.ausbau! < 1) { if (live && Math.random() < dt * 5) this.fx.schweissen(x + (Math.random() - 0.5) * w * 0.7, gy + DIM[kind].h * 0.7, z + (Math.random() - 0.5) * w * 0.7); return; }
    if (kind === 'turm') this.put('radar', tint, glow, -w * 0.4, 0.5, -w * 0.4, 0, 0.6, 0, 0.4);
    else if (kind === 'kraftwerk') this.put('turbine', tint, glow, -0.02, 2.82, -0.75);
  }

  /** Gestörtes Gebäude: Funken, violetter Schimmer und durchgestrichenes Funkzeichen darüber */
  private stoerung(e: Entity, x: number, y: number, z: number, dt: number, time: number): void {
    const r = e.radius * 0.6, h = DIM[e.kind as BuildingKind]?.h ?? 2;
    if (Math.random() < dt * 5) this.fx.zisch(x + (Math.random() - 0.5) * 2 * r, y + h * (0.35 + Math.random() * 0.6), z + Math.random() * r * 1.4);
    this.bars.sign(x, y + TOP[e.kind] + 0.6, z, 34, 0.75 + 0.25 * Math.sin(time * 7 + e.id));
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
    const dreh = dirAngle(g.dir), vorn = (f / 2) * t + 0.9;
    o.visible = true; o.position.set(g.x, heightAt(state.map, g.x, g.z) + 0.05, g.z); o.rotation.y = dreh;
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
    for (const k in this.ghosts) this.ghosts[k as BuildingKind].traverse((o) => { if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose(); });
    this.ghostMat.dispose(); this.depth.dispose(); this.bau.dispose(); this.vis.clear();
  }
}
/** Fahrspur: halbe Breite, Ketten */
const SPUR: Partial<Record<UnitKind, [number, boolean]>> = { panzer: [1.4, true], haubitze: [1.35, true], bastion: [2.2, true], flak: [1.3, true], bauwagen: [1.4, true], laster: [1.05, false], geleit: [1.15, false], moerser: [0.95, false], stoerer: [1.05, false], spaeher: [0.9, false], werkstatt: [1.05, false], jaeger: [1.4, true], sprenger: [1.05, true] };
const MACHSE = [1.35, -1.2], SACHSE = [1.4, -0.9, -1.9], GACHSE = [1.5, 0.52, -0.5, -1.48];
/** Drehpunkt des Auslegers am Baufahrzeug und Länge bis zum Stielgelenk */
const ARM = { x: 0.42, y: 1.45, z: -0.95, l: 2.7 };
/** Schornstein des Kraftwerks */
const SCHLOT = [1.45, 4.75, -1.3] as const;
/** Farbe der Wracks: Kennung statt Volk, Grünkanal = wie weit schon versandet */
const WT = [WRACK, 0, 0];
/** Räder der Wracks: seitlicher Abstand, Höhe, Achsen */
const RAD: Partial<Record<UnitKind, [number, number, number[]]>> = { spaeher: [0.72, 0.42, [0.98, -0.98]], laster: [0.86, 0.48, [1.2, -0.6, -1.7]], geleit: [0.94, 0.44, GACHSE], moerser: [0.76, 0.44, MACHSE], stoerer: [0.86, 0.48, SACHSE], werkstatt: [0.86, 0.48, SACHSE] };
/** niedrigere Bodenplatten */
const FLACH: Partial<Record<Kind, number>> = { mast: -0.2, kaserne: -0.15, lage: -0.15, kraftwerk: -0.1, flugplatz: -0.15 };
const LR = [-1, 1], ACHSEN = [1.2, -0.6, -1.7], UP = new THREE.Vector3(0, 1, 0);
