import * as THREE from 'three';
import { BUILDINGS, FACTIONS, TICK, UNITS } from '../shared/data';
import { heightAt, tileIndex } from '../shared/terrain';
import type { BuildingKind, Entity, FactionId, GameState, Kind, UnitKind, ViewState } from '../shared/types';
import { SHAPE, type Bars, type Decals, type Effects } from './fx';
import type { Ground } from './ground';
import { Batch, VOLK, ghostMaterial, soldatDepth } from './materials';
import { DIM, EXTRA, buildParts, type PartName } from './models';

const CAP: Record<PartName, number> = {
  schuetze: 600, raketner: 280, pionier: 400, laster: 60, rad: 720, schaufel: 60, ladung: 160, spaeher: 130, mg: 130,
  panzer: 130, panzerturm: 130, haubitze: 130, haubitzturm: 130, bastion: 60, bastionturm: 60, kette: 520, rohr: 320, panzerung: 200, schwimmer: 200,
  kommando: 8, radar: 8, kraftwerk: 40, turbine: 40, salzwerk: 24, kaserne: 24, fabrik: 24, tor: 24, turm: 48, turmkopf: 48, lage: 16, zierH: 90, zierV: 90, zierT: 90,
  scharf: 260, stuermer: 640, taucher: 390, moerser: 130, gleiter: 130, propeller: 134, stoerer: 130, stoerant: 130, flieger: 4, kiste: 16,
  geruest: 24, salz: 80, truemmer: 90, geschoss: 128, rakete: 128, flagge: 48,
};
const NOSHADOW: PartName[] = ['geschoss', 'rakete', 'truemmer', 'ladung', 'rad', 'schaufel', 'mg', 'radar', 'tor', 'turbine', 'flagge', 'panzerung', 'schwimmer', 'propeller', 'stoerant', 'flieger', 'kiste', 'zierH', 'zierV', 'zierT'];
const SOLDATEN: PartName[] = ['schuetze', 'raketner', 'pionier', 'scharf', 'stuermer', 'taucher'];
/** so tief dürfen Einheiten höchstens eintauchen, danach treiben sie auf */
const SINK: Record<UnitKind, number> = { laster: 0.85, schuetzen: 0.95, raketen: 0.95, spaeher: 0.8, panzer: 0.85, haubitze: 0.9, pioniere: 0.95, bastion: 1.2, scharf: 0.95, sturm: 0.95, taucher: 0.55, moerser: 0.8, gleiter: 0.12, stoerer: 0.9 };
const TOP: Record<Kind, number> = { laster: 2.8, schuetzen: 2.5, raketen: 2.5, spaeher: 2.7, panzer: 2.7, haubitze: 3.0, pioniere: 2.5, bastion: 3.9, kommando: 8.4, kraftwerk: 5, salzwerk: 5.2, kaserne: 3.4, fabrik: 5.4, turm: 4.0, scharf: 2.4, sturm: 2.5, taucher: 2.4, moerser: 2.8, gleiter: 2.8, stoerer: 4.6, lage: 5.6 };

/** Fahrzeuge aus Baukastenteilen. gun: Höhe und Vorlauf ab Turmmitte, Dicke, Länge, Ruhewinkel */
interface Wagen { turm: PartName; ty: number; tz: number; gun: [number, number, number, number, number]; ketten: number[]; ks: [number, number, number]; kick: number }
const WAGEN: Partial<Record<UnitKind, Wagen>> = {
  panzer: { turm: 'panzerturm', ty: 1.1, tz: -0.1, gun: [0.34, 1.25, 0.1, 2.1, 0.02], ketten: [1.05], ks: [1, 1, 0.97], kick: 0.3 },
  haubitze: { turm: 'haubitzturm', ty: 1.13, tz: -0.75, gun: [0.66, 0.9, 0.13, 3.7, 0.3], ketten: [1.0], ks: [1, 1, 1], kick: 0.8 },
  bastion: { turm: 'bastionturm', ty: 1.86, tz: -0.3, gun: [0.5, 1.9, 0.2, 2.8, 0.02], ketten: [0.98, 1.72], ks: [1.15, 1.2, 1.36], kick: 0.6 },
};
/** Anbauteile je Volk: Breite, Länge, Höhe über Grund */
const ANBAU: Partial<Record<UnitKind, [number, number, number]>> = { laster: [2.1, 4.1, 0.98], spaeher: [1.75, 3.05, 0.82], panzer: [2.75, 3.9, 0.78], haubitze: [2.6, 4.0, 0.8], bastion: [4.4, 5.5, 1.05], moerser: [1.8, 3.5, 0.78], stoerer: [2.0, 4.2, 0.98] };

/** Trupps: Stärke, Teil je Mann, Aufstellung (seitlich, vor). Verluste trifft es von hinten nach vorn. */
interface Trupp { wer: PartName[]; platz: [number, number][]; arms: number; mz: [number, number, number] }
const TRUPP: Partial<Record<UnitKind, Trupp>> = {
  schuetzen: { wer: ['schuetze', 'schuetze', 'schuetze', 'schuetze'], platz: [[-0.4, 0.78], [0.86, 0.42], [-1.05, -0.4], [0.3, -0.85]], arms: -0.62, mz: [0.1, 1.05, 1.34] },
  raketen: { wer: ['raketner', 'raketner', 'schuetze'], platz: [[-0.68, 0.46], [0.8, 0.2], [-0.05, -0.92]], arms: 0.3, mz: [0.22, 1.0, 1.52] },
  scharf: { wer: ['scharf', 'scharf'], platz: [[-0.5, 0.35], [0.55, -0.35]], arms: -0.5, mz: [0.1, 1.95, 1.34] },
  sturm: { wer: ['stuermer', 'stuermer', 'stuermer', 'stuermer', 'stuermer'], platz: [[0, 0.95], [-0.95, 0.35], [0.95, 0.3], [-0.55, -0.75], [0.6, -0.8]], arms: -0.45, mz: [0.1, 0.95, 1.34] },
  taucher: { wer: ['taucher', 'taucher', 'taucher'], platz: [[0, 0.8], [-0.85, -0.3], [0.85, -0.4]], arms: -0.5, mz: [0.1, 0.95, 1.34] },
  pioniere: { wer: ['pionier', 'pionier', 'pionier'], platz: [[-0.72, 0.38], [0.74, 0.46], [0.02, -0.8]], arms: -0.35, mz: [0, 0, 0] },
};
const MANN = 1.14; // Maßstab der Soldaten
/** Zierrat je Volk rund um die Gebäudeplatten */
const ZIER: Record<FactionId, PartName> = { halmark: 'zierH', varnholt: 'zierV', thalvor: 'zierT' };
/** Mündung des Geschützturms: Vorlauf und Höhe */
const TURM_MZ: [number, number] = [2.9, 2.58];

interface Vis {
  phase: number; speed: number; recoil: number; aim: number; nx: number; nz: number; y: number; stamp: number; spin: number; turn: number; lh: number; smoke: number; step: number; cargo: number; born: boolean;
  /** Trupp: sichtbare Männer (-1 = noch nicht gezeichnet), Blickrichtung, Haltung, letzter Schütze */
  men: number; face: number; kneel: number; up: number; gun: number; x: number; z: number; nick: number; open: number; lie: number;
}
/** Umfallende Soldaten: x y z Blick Seite Teil Alter Richtung */
const FMAX = 64, FF = 8;

const E = new THREE.Matrix4(), L = new THREE.Matrix4(), W = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const WHITE = [1, 1, 1];
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrap = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));

export class Army {
  readonly group = new THREE.Group();
  readonly tints: number[][];
  readonly parts = {} as Record<PartName, Batch>;
  private readonly vis = new Map<number, Vis>();
  private stamp = 0;
  private readonly ghosts = {} as Record<BuildingKind, THREE.Group>;
  private readonly ghostMat = ghostMaterial();
  private readonly depth = soldatDepth();
  private readonly fallen = new Float32Array(FMAX * FF);
  private fn = 0;
  blobs = false;
  /** kleine Bildschirme, weit weg: Soldaten etwas größer zeichnen, damit Waffen erkennbar bleiben */
  mann = MANN;
  /** Strichstärke der Bodenringe, wächst mit dem Abstand der Kamera */
  strich = 1;
  /** Farben ohne Volkskennung, für Bodenmarken */
  readonly farbe: number[][];
  private aimC = new THREE.Color(); private aimS = '';

  constructor(mat: THREE.Material, soldat: THREE.Material, private readonly volk: readonly FactionId[], private readonly dec: Decals, private readonly bars: Bars, private readonly fx: Effects, private readonly ground: Ground) {
    this.farbe = volk.map((f) => { const k = new THREE.Color(FACTIONS[f].color); return [k.r, k.g, k.b]; });
    // Varnholts Rot wird am Modell tiefer, sonst verschwimmt es mit dem Sand
    this.tints = this.farbe.map((c, i) => { const v = volk[i]!, d = v === 'varnholt'; return [Math.min(c[0]!, 0.98) + VOLK[v], c[1]! * (d ? 0.42 : 1), c[2]! * (d ? 0.4 : 1)]; });
    const geos = buildParts();
    for (const k of Object.keys(geos) as PartName[]) {
      const s = SOLDATEN.includes(k);
      this.parts[k] = new Batch(geos[k], s ? soldat : mat, CAP[k], !NOSHADOW.includes(k), s ? this.depth : undefined);
      this.group.add(this.parts[k].mesh);
    }
    for (const k of Object.keys(BUILDINGS) as BuildingKind[]) {
      const g = new THREE.Group(); g.visible = false;
      g.add(new THREE.Mesh(this.ghostGeo(k), this.ghostMat));
      for (const [p, x, y, z, sx, sy, sz] of EXTRA[k]) { const m = new THREE.Mesh(this.ghostGeo(p), this.ghostMat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); }
      g.renderOrder = 4; this.ghosts[k] = g; this.group.add(g);
    }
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
        men: -1, face: e.heading, kneel: 0, up: 0, gun: 0, x: e.x, z: e.z, nick: 0, open: 0, lie: 0 };
      this.vis.set(e.id, v);
      if (e.isBuilding) this.ground.clear(e.x, e.z, DIM[e.kind as BuildingKind].w * 0.62);
    }
    return v;
  }

  shotFrom(id: number, kind: Kind, x: number, z: number, tx: number, tz: number, state: GameState, seen: boolean): void {
    const v = this.vis.get(id), d = Math.hypot(tx - x, tz - z) || 1, dx = (tx - x) / d, dz = (tz - z) / d, base = v && !Number.isNaN(v.y) ? v.y : heightAt(state.map, x, z);
    let side = 0, fwd = TURM_MZ[0], up = TURM_MZ[1];
    const t = TRUPP[kind as UnitKind], w = WAGEN[kind as UnitKind];
    if (v) v.recoil = 1;
    if (t && v) {
      // reihum schießt ein anderer Mann, bei den Raketentrupps nur, wer ein Rohr trägt
      const n = Math.min(Math.max(v.men, 1), kind === 'raketen' ? 2 : 5); v.gun = (v.gun + 1) % n;
      const p = t.platz[v.gun]!, c = Math.cos(v.face), s = Math.sin(v.face);
      x += (p[0] * c + p[1] * s); z += (p[1] * c - p[0] * s);
      const lie = kind === 'scharf' && v.gun === 0 ? v.kneel : 0;
      side = t.mz[0] * MANN; fwd = t.mz[1] * MANN; up = (t.mz[2] - (lie ? 1.1 * lie : v.gun < 2 ? 0.43 * v.kneel : 0)) * MANN;
      if (kind === 'taucher' && v.lie > 0.5) up = 0.75;
    } else if (w) { const g = w.gun, p = kind === 'haubitze' ? 0.5 : g[4]; fwd = w.tz + g[1] + g[3] * Math.cos(p); up = w.ty + g[0] + g[3] * Math.sin(p); }
    else if (kind === 'spaeher') { fwd = 0.95; up = 1.68; }
    else if (kind === 'moerser') { fwd = -0.15; up = 2.75; } else if (kind === 'gleiter') { fwd = 2.2; up = 1.5; }
    this.fx.shot(kind, x + dx * fwd + dz * side, base + up, z + dz * fwd - dx * side, tx, Math.max(heightAt(state.map, tx, tz), state.tide.level) + 0.9, tz, seen);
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
  private drawFallen(dt: number, map: GameState['map'], level: number): void {
    const f = this.fallen;
    for (let i = 0; i < this.fn; i++) {
      const o = i * FF, age = (f[o + 6]! += dt);
      if (age > 2.4) { this.fn--; f.copyWithin(o, this.fn * FF, this.fn * FF + FF); i--; continue; }
      const k = clamp(age / 0.5, 0, 1), y = Math.max(heightAt(map, f[o]!, f[o + 2]!), level - 0.5) + 0.12 * k;
      E.makeTranslation(f[o]!, y, f[o + 2]!);
      const part = this.parts[SOLDATEN[f[o + 5]!]!];
      L.compose(P.set(0, 0, 0), Q.setFromEuler(EU.set(k * k * 1.5 * f[o + 7]!, f[o + 3]!, k * 0.25, 'YXZ')), S.setScalar(this.mann));
      if (part.push(W.multiplyMatrices(E, L), this.tints[f[o + 4]!]!, clamp((2.4 - age) / 0.9, 0, 0.998))) part.setPose(0.1, 0.35 * k, 0.12 * k, -1.1 * k, 0, 0, -0.2 * k * f[o + 7]!);
    }
  }

  draw(state: GameState, view: ViewState, alpha: number, dt: number, real: number, time: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    const { map } = state, level = state.tide.level, stamp = ++this.stamp;
    const lack0 = state.players[0].powerUsed > state.players[0].powerMade, lack1 = state.players[1].powerUsed > state.players[1].powerMade;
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
      // Gebäude stehen immer zum Betrachter: Tore und Turbinen bleiben lesbar, Grundriss passt zum Raster
      const heading = e.isBuilding ? 0 : e.pheading + wrap(e.heading - e.pheading) * alpha;
      v.aim += wrap(e.aim - v.aim) * Math.min(dt * 9, 1);
      const gy = heightAt(map, x, z);
      let y = gy;
      if (e.isBuilding) y = this.building(e, v, x, z, gy, heading, tint, lack, dt, time, live);
      else y = this.unit(e, v, x, z, gy, heading, tint, dt, time, level, state);
      v.y = y;
      if (e.jammed && live) this.stoerung(e, x, y, z, dt, time);
      if (e.hidden) this.dec.put(SHAPE.tarn, x, Math.max(gy, level) + 0.1, z, e.radius * 1.5 + 0.2, time * 0.15, v.nx, v.nz, 0.75, 0.95, 1, 0.75);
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
      if (this.blobs) this.dec.put(SHAPE.disc, x + 0.3, Math.max(gy, level) + 0.06, z + 0.15, e.isBuilding ? e.radius * 1.75 : e.radius * 1.5, 0, v.nx, v.nz, 0.17, 0.14, 0.17, 0.55);
      if (sel || hov) {
        const k = e.side === 0 ? 1 : 0, a = sel ? 1 : 0.55, r = e.radius * (e.isBuilding ? 1.32 : 1.35) + 0.25 + (sel ? 0 : 0.1);
        this.dec.put(SHAPE.ring, x, Math.max(gy, level) + (e.isBuilding ? 0.35 : 0.1), z, r, time * 0.25, e.isBuilding ? 0 : v.nx, e.isBuilding ? 0 : v.nz, k ? 0.55 : 1, k ? 1 : 0.25, k ? 0.86 : 0.12, a);
      }
      const building = e.progress < 1;
      if (sel || hov || frac < 0.999 || building) {
        const q = e.queue[0];
        const second = building ? e.progress : e.side === 0 && q ? q.progress : e.kind === 'laster' && e.side === 0 && (sel || hov) ? e.cargo / UNITS.laster.capacity! : -1;
        this.bars.put(x, y + (building ? Math.max(TOP[e.kind] * 0.6, 3) : TOP[e.kind]), z, e.isBuilding ? 58 : e.kind === 'bastion' ? 54 : e.kind in TRUPP ? 28 : 36, frac, second, e.isBuilding ? 8 : 4, e.side, e.kind === 'laster');
      }
      if (sel && e.rally && e.side === 0) this.rally(e, x, z, state, time, tint);
      if (sel && e.kind === 'stoerer') this.circle(x, z, UNITS.stoerer.jam!, level, time, 0.72, 0.5, 1, 0.55);
      if (sel && e.kind === 'turm') this.circle(x, z, BUILDINGS.turm.weapon!.range * FACTIONS[this.volk[e.side]!].turmRange, level, time, 0.55, 1, 0.86, 0.5);
    }
    for (const [id, v] of this.vis) if (v.stamp !== stamp) this.vis.delete(id);
    this.drawFallen(dt, map, level);
    this.ziele(state, time, level, vx0, vx1, vz0, vz1);

    for (const s of state.salts.values()) {
      if (s.amount <= 0 || state.fog[tileIndex(map, s.x, s.z)]! < 1) continue;
      if (s.x < vx0 - 4 || s.x > vx1 + 4 || s.z < vz0 - 4 || s.z > vz1 + 4) continue;
      const k = 0.5 + 0.55 * Math.sqrt(s.amount / s.max), y = heightAt(map, s.x, s.z), pulse = 0.85 + 0.15 * Math.sin(time * 1.6 + s.id);
      L.compose(P.set(s.x, y - 0.05, s.z), Q.setFromEuler(EU.set(0, s.id * 2.4, 0, 'YXZ')), S.set(k, k, k));
      this.parts.salz.push(L, WHITE, pulse);
      const lit = state.fog[tileIndex(map, s.x, s.z)] === 2;
      if (lit) this.dec.onGround(SHAPE.glow, s.x, s.z, 3.6 * k, 0, level, 0.85, 0.78, 0.95, 0.2 * pulse);
      if (lit && Math.random() < real * 0.5) this.fx.part(s.x + (Math.random() - 0.5) * 2.4, y + 0.8 + Math.random() * 1.4 * k, s.z + (Math.random() - 0.5) * 2, 0, 0, 0, 0.5, 0.05, 0.24, 1, 0.95, 1, 0.9, 1, 0);
    }
    this.ghost(state, view, time, level);
    if (view.aim) this.zielen(view.aim, level, time);
    for (const k in this.parts) this.parts[k as PartName].flush();
    this.bars.flush();
  }

  private unit(e: Entity, v: Vis, x: number, z: number, gy: number, heading: number, tint: number[], dt: number, time: number, level: number, state: GameState): number {
    const map = state.map, kind = e.kind as UnitKind, trupp = TRUPP[kind];
    const deep = level - gy, swim = deep > SINK[kind];
    const bob = swim ? Math.sin(time * 1.7 + e.id) * 0.06 : 0, y = swim ? level - SINK[kind] + bob : gy;
    const raw = Math.min(Math.hypot(e.x - e.px, e.z - e.pz) / TICK, 16), was = v.speed;
    v.speed += (raw - v.speed) * Math.min(dt * 10, 1);
    const moving = v.speed > 0.4, sp = v.speed, r = e.radius;
    const s = Math.min(dt * 8, 1);
    if (trupp) { v.nx = v.nz = 0; this.trupp(e, v, trupp, x, z, heading, tint, dt, time, level, state, swim, moving); this.wake(kind, v, x, z, gy, Math.sin(heading), Math.cos(heading), r, deep, moving, sp, dt, level); return y; }

    const gx = swim ? 0 : (heightAt(map, x - r, z) - heightAt(map, x + r, z)) / (2 * r), gz = swim ? 0 : (heightAt(map, x, z - r) - heightAt(map, x, z + r)) / (2 * r);
    v.nx += (gx - v.nx) * s; v.nz += (gz - v.nz) * s;
    // Basis aus Bodennormale und Blickrichtung
    const nl = Math.sqrt(v.nx * v.nx + 1 + v.nz * v.nz), ux = v.nx / nl, uy = 1 / nl, uz = v.nz / nl;
    let fx = Math.sin(heading), fy = 0, fz = Math.cos(heading);
    const k = fx * ux + fz * uz; fx -= ux * k; fy -= uy * k; fz -= uz * k;
    const fl = Math.sqrt(fx * fx + fy * fy + fz * fz); fx /= fl; fy /= fl; fz /= fl;
    const rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx;
    E.set(rx, ux, fx, x, ry, uy, fy, y, rz, uz, fz, z, 0, 0, 0, 1);
    this.wake(kind, v, x, z, gy, fx, fz, r, deep, moving, sp, dt, level);

    const aim = wrap(v.aim - heading), rec = v.recoil * v.recoil, dh = wrap(heading - v.lh); v.lh = heading;
    v.spin = (v.spin + sp * dt) % 1000; v.turn = (v.turn + clamp(dh, -0.3, 0.3)) % 1000;
    // Nicken beim Anfahren und Bremsen, Zittern des Motors
    v.nick += (clamp((v.speed - was) / Math.max(dt, 0.01) * -0.006, -0.06, 0.06) - v.nick) * Math.min(dt * 6, 1);
    const jig = Math.sin(time * 31 + e.id) * (moving ? 0.012 : 0.004);
    const extra = ANBAU[kind], volk = this.volk[e.side];
    if (extra && volk !== 'halmark') this.put(volk === 'thalvor' ? 'schwimmer' : 'panzerung', tint, 1, 0, extra[2] + jig, 0, v.nick, 0, 0, extra[0], 1, extra[1]);

    const w = WAGEN[kind];
    if (w) {
      const [kx, ky, kz] = w.ks, pitch = 0.26 * kz;
      for (const o of w.ketten) for (const sd of LR) this.put('kette', tint, 60 + sd * (((v.spin - sd * v.turn * o) / pitch) % 40), sd * o, 0, 0, 0, sd < 0 ? Math.PI : 0, 0, kx, ky, kz);
      // Der Rückstoß drückt die Wanne gegen die Schussrichtung
      const nick = v.nick - Math.cos(aim) * rec * 0.05, roll = Math.sin(aim) * rec * 0.05, sa = Math.sin(aim), ca = Math.cos(aim), [gh, gz2, gt, glen, rest] = w.gun;
      const lift = kind === 'haubitze' ? (v.up += ((e.state === 'attack' ? 0.5 : 0.14) - v.up) * Math.min(dt * 2.5, 1)) : rest;
      this.put(kind as PartName, tint, 1, 0, jig, 0, nick, 0, roll);
      this.put(w.turm, tint, 1, 0, w.ty + jig, w.tz, nick * 0.6, aim);
      const f = gz2 - 0.12 - rec * w.kick;
      this.put('rohr', tint, 1, sa * f, w.ty + gh + jig, w.tz + ca * f, -lift, aim, 0, gt, gt, glen + 0.12);
      return y;
    }
    if (kind === 'laster') {
      const work = e.state === 'harvest' && !moving, dig = work ? Math.sin(time * 3.4 + e.id) : 0;
      this.put('laster', tint, 1, 0, jig, 0, v.nick + (work ? 0.02 * dig : 0));
      this.put('schaufel', tint, 1, 0, 0.72 + jig, 1.95, work ? 0.1 - dig * 0.45 : e.cargo > 1 ? -0.45 : -0.2);
      for (const sx of LR) for (const sz of ACHSEN) this.put('rad', tint, 1, sx * 0.86, 0.48, sz, v.spin / 0.5);
      v.cargo += (e.cargo - v.cargo) * Math.min(dt * 4, 1);
      const c = Math.min(v.cargo / UNITS.laster.capacity!, 1);
      if (c > 0.02) this.put('ladung', WHITE, 1, 0, 1.28 + 0.42 * c + jig, -1.1, 0, 0, 0, 0.6 + 0.28 * c, 0.3 + 0.7 * c, 0.75 + 0.4 * c);
      if (work && Math.random() < dt * 12) this.fx.part(x + fx * 2.7, y + 0.5, z + fz * 2.7, (Math.random() - 0.5) * 2.4, 2.2, (Math.random() - 0.5) * 2.4, 0.5, 0.13, 0.05, 0.95, 0.9, 1, 1, 0.3, -9);
      return y;
    }
    if (kind === 'gleiter') {
      // schwebt auf dem Luftpolster, neigt sich in Kurven und wirft ringsum Staub oder Gischt auf
      const h = 0.1 + Math.sin(time * 5 + e.id) * 0.03, roll = -clamp(dh / Math.max(dt, 0.01), -3, 3) * 0.05;
      v.phase = (v.phase + dt * (moving ? 21 : 9)) % 6.2832;
      this.put('gleiter', tint, 1, 0, h, 0, v.nick * 1.5, 0, roll); this.put('propeller', tint, 1, 0, 1.42 + h, -1.5, 0, 0, v.phase);
      this.put('mg', tint, 1, 0, 0.72 + h, 0.98, -rec * 0.03, aim, 0, 0.92);
      if (Math.random() < dt * (moving ? 26 : 7)) {
        const a = Math.random() * 6.2832, c = Math.sin(a) * 1.3, d = Math.cos(a) * 2.1, bx = x + rx * c + fx * d, bz = z + rz * c + fz * d;
        if (deep > 0.05) this.fx.splash(bx, level + 0.1, bz, moving ? 0.75 : 0.4); else this.fx.dust(bx, gy, bz, moving ? 1.35 : 0.8);
      }
      return y;
    }
    if (kind === 'moerser') {
      // steiles Rohr auf dem Drehkranz; der Rückstoß drückt es in die Bodenplatte
      const p = 0.92, l = 1.25 - rec * 0.35, sa = Math.sin(aim), ca = Math.cos(aim), nick = v.nick - Math.cos(aim) * rec * 0.05;
      this.put('moerser', tint, 1, 0, jig, 0, nick);
      this.put('rohr', tint, 1, sa * -0.18, 1.02 + jig - rec * 0.1, -1.05 + ca * -0.18, -p, aim, 0, 0.17, 0.17, l + 0.75);
      for (const s of LR) this.put('rohr', tint, 1, sa * 0.62 + ca * s * 0.34, 1.0, -1.05 + ca * 0.62 - sa * s * 0.34, -1.9, aim - s * 0.35, 0, 0.045, 0.045, 1.25);
      for (const sx of LR) for (const sz of MACHSE) this.put('rad', tint, 1, sx * 0.76, 0.44, sz, v.spin / 0.45, 0, 0, 0.85, 0.9, 0.9);
      return y;
    }
    if (kind === 'stoerer') {
      this.put('stoerer', tint, 0.75 + 0.25 * Math.sin(time * 9 + e.id), 0, jig, 0, v.nick);
      this.put('stoerant', tint, 1, 0.1, 2.36 + jig, -1.05, 0, time * 1.8 + e.id);
      for (const sx of LR) for (const sz of SACHSE) this.put('rad', tint, 1, sx * 0.86, 0.48, sz, v.spin / 0.5);
      v.open += dt; if (v.open > 1.6) { v.open = 0; this.dec.timed(SHAPE.wave, x, z, 1, 7, 1.5, 0.66, 0.42, 1, 0.3); }
      return y;
    }
    this.put('spaeher', tint, 1, 0, jig * 1.5, 0, v.nick * 1.6, 0, -clamp(dh / Math.max(dt, 0.01), -3, 3) * 0.02);
    this.put('mg', tint, 1, 0, 0.98 + jig, -0.5, -rec * 0.03, aim, 0);
    const lenk = clamp(dh / Math.max(dt, 0.01) * 0.25, -0.45, 0.45); v.open += (lenk - v.open) * s;
    for (const sx of LR) { this.put('rad', tint, 1, sx * 0.72, 0.42, 0.98, v.spin / 0.43, v.open, 0, 0.8, 0.86, 0.86); this.put('rad', tint, 1, sx * 0.72, 0.42, -0.98, v.spin / 0.43, 0, 0, 0.8, 0.86, 0.86); }
    return y;
  }

  /** Staub an Land, Gischt und Ringe im Wasser */
  private wake(kind: UnitKind, v: Vis, x: number, z: number, gy: number, fx: number, fz: number, r: number, deep: number, moving: boolean, sp: number, dt: number, level: number): void {
    const fuss = kind in TRUPP;
    if (moving) {
      v.step += sp * dt;
      if (v.step > (kind === 'spaeher' || kind === 'gleiter' ? 1.6 : fuss ? 1.5 : 1.1)) {
        v.step = 0;
        const bx = x - fx * r * 0.9 + (Math.random() - 0.5) * r, bz = z - fz * r * 0.9 + (Math.random() - 0.5) * r;
        if (deep > 0.1) { this.fx.splash(bx, level + 0.05, bz, fuss ? 0.5 : 0.9); this.dec.timed(SHAPE.wave, x, z, r * 0.6, r * 1.9, 0.9, 0.9, 0.95, 0.92, fuss ? 0.22 : 0.35); }
        else if (gy - level > 0.25) this.fx.dust(bx, gy, bz, fuss ? 0.55 : r * 1.15);
      }
    } else if (deep > 0.15) { v.step += dt; if (v.step > 1.4) { v.step = 0; this.dec.timed(SHAPE.wave, x, z, r * 0.7, r * 1.7, 1.6, 0.9, 0.95, 0.92, 0.2); } }
  }

  /** Ein Trupp: jeder Mann steht auf eigenem Boden, läuft in eigenem Takt und feuert reihum */
  private trupp(e: Entity, v: Vis, t: Trupp, x: number, z: number, heading: number, tint: number[], dt: number, time: number, level: number, state: GameState, swim: boolean, moving: boolean): void {
    const map = state.map, full = t.wer.length, n = clamp(Math.ceil((e.hp / e.maxHp) * full - 0.02), 1, full);
    v.x = x; v.z = z; if (Number.isNaN(v.y)) v.y = heightAt(map, x, z);
    if (v.men < 0 || n > v.men) v.men = n;
    while (v.men > n) this.drop(v, t, --v.men, e.side);
    const scharf = e.kind === 'scharf', taucht = e.kind === 'taucher' && swim;
    const fight = e.targetId !== null && e.kind !== 'pioniere', fix = e.state === 'repair' && !moving;
    const want = moving ? heading : fight || fix ? v.aim : heading;
    v.face += wrap(want - v.face) * Math.min(dt * 8, 1);
    const near = Math.min(dt * 7, 1);
    v.kneel += ((!moving && (fight || fix || scharf) && !swim ? 1 : 0) - v.kneel) * (scharf ? near * 0.5 : near);
    v.lie += ((taucht ? 1 : 0) - v.lie) * near * 0.6;
    v.up += ((fight ? 1 : 0) - v.up) * near;
    const amp = Math.min(v.speed / 2.2, 1) * (level - heightAt(map, x, z) > 0.4 ? 0.75 : 1);
    if (moving) v.phase = (v.phase + (v.speed * dt) / 2.45) % 1; // Schrittlänge passt zur Beinschwingung, die Füße rutschen nicht
    const twist = moving && fight ? clamp(wrap(v.aim - heading), -1.3, 1.3) : 0, c = Math.cos(v.face), s = Math.sin(v.face);
    for (let i = 0; i < v.men; i++) {
      const p = t.platz[i]!, mx = x + p[0] * c + p[1] * s, mz = z + p[1] * c - p[0] * s, g = heightAt(map, mx, mz), own = Math.sin(e.id * 7.3 + i * 2.1);
      const my = Math.max(g, level - SINK[e.kind as UnitKind] + (swim ? Math.sin(time * 1.9 + i) * 0.04 : 0));
      // liegen: Schütze am Boden, Kampfschwimmer flach unter der Oberfläche; gekippt wird um die Füße
      const lie = taucht || v.lie > 0.02 ? v.lie : scharf && i === 0 ? v.kneel : 0, yaw = v.face + own * (moving ? 0.06 : (scharf ? 0.12 : 0.28) * (1 - v.up)), M1 = this.mann * (1 + own * 0.03);
      const back = lie * 1.05 * M1, hoch = lie * (taucht ? 0.12 : 0.24);
      if (lie > 0) Q.setFromEuler(EU.set(lie * (taucht ? 1.42 : 1.5), yaw, 0, 'YXZ')); else Q.setFromAxisAngle(UP, yaw);
      L.compose(P.set(mx - Math.sin(yaw) * back, (taucht ? my + (level - 0.36 - my) * lie : my) + hoch, mz - Math.cos(yaw) * back), Q, S.setScalar(M1));
      const kick = i === v.gun ? v.recoil * v.recoil : 0;
      const kn = lie > 0 ? 0 : i < 2 || fix ? v.kneel : 0;
      // im Wasser hoch mit der Waffe; Pioniere hämmern; sonst atmet die Haltung nur leicht
      const arms = lie > 0.3 ? 1.45 * lie : swim ? 0.55 : fix ? -0.35 + Math.max(Math.sin(time * 7 + i * 2), -0.4) * 0.6 : t.arms * (1 - Math.max(v.up, scharf ? v.kneel : 0)) + Math.sin(time * 1.6 + own * 5) * 0.03;
      const part = this.parts[t.wer[i]!];
      if (part.push(L, tint, e.hidden ? 2 : 1)) part.setPose(lie > 0.3 ? (time * (moving ? 1.1 : 0.35) + i * 0.3) % 1 : (v.phase + i * 0.29) % 1, lie > 0.3 ? (taucht ? 0.32 : 0) : amp, kn, arms, lie > 0 ? 0 : twist, kick, moving || lie > 0 ? 0 : 0.05 + 0.1 * v.up * (1 - kn) + (fix ? 0.25 : 0));
    }
  }

  private building(e: Entity, v: Vis, x: number, z: number, gy: number, heading: number, tint: number[], lack: boolean, dt: number, time: number, live: boolean): number {
    const kind = e.kind as BuildingKind, dim = DIM[kind], p = e.progress, done = p >= 1;
    // aus dem Boden wachsen; das Gerüst steht, bis alles fertig ist
    const rise = done ? 0 : -(1 - p) * (dim.h + 0.4), glow = !done || lack ? 0.05 : 1;
    if (!done) {
      E.makeRotationY(heading).setPosition(x, gy, z);
      this.put('geruest', tint, 1, 0, 0, 0, 0, 0, 0, dim.w, dim.h * Math.min(0.35 + p * 0.75, 0.95), dim.w);
      if (live && Math.random() < dt * 7) { const a = Math.random() * 6.28; this.fx.dust(x + Math.cos(a) * dim.w * 0.5, gy, z + Math.sin(a) * dim.w * 0.5, 1.5); }
      if (live && Math.random() < dt * 3) this.fx.spark(x + (Math.random() - 0.5) * dim.w * 0.7, gy + p * dim.h * 0.8 + 0.4, z + dim.w * 0.3, 3, 3);
      v.born = true;
    } else if (v.born) v.born = false;
    E.makeRotationY(heading).setPosition(x, gy + rise, z);
    this.put(kind, tint, glow, 0, 0, 0);
    if (kind !== 'turm') this.put(ZIER[this.volk[e.side]!], tint, glow, 0, FLACH[kind] ?? 0, 0, 0, 0, 0, dim.w * (kind === 'kommando' ? 1.02 : 1), 1, dim.w * (kind === 'kommando' ? 1 : 1));
    const a = EXTRA[kind][0], q = e.queue[0];
    if (kind === 'kommando') {
      if (done && !lack) v.spin = (v.spin + dt * 0.9) % 6.2832;
      this.put('radar', tint, glow, a![1], a![2], a![3], 0, v.spin);
      this.put('flagge', tint, glow, -3.55, 0.5, 0.95, 0, Math.sin(time * 0.9 + e.id) * 0.18, 0, 1.15);
    } else if (kind === 'kraftwerk') {
      if (done && !lack) v.spin = (v.spin + dt * 2.2) % 6.2832;
      this.put('turbine', tint, glow, a![1], a![2], a![3], 0, 0, v.spin);
      if (live && done && !lack && Math.random() < dt * 5) this.fx.splash(x - 0.45 + (Math.random() - 0.5) * 2.2, gy + 0.6, z + 1.2, 0.45);
    } else if (kind === 'lage') {
      if (done && !lack) v.spin = (v.spin + dt * 0.5) % 6.2832;
      this.put('radar', tint, glow, a![1], a![2], a![3], 0, Math.sin(v.spin) * 1.2 + 0.4, 0, a![4]);
    } else if (kind === 'kaserne') this.put('flagge', tint, glow, a![1], a![2], a![3], 0, Math.sin(time * 1.1 + e.id) * 0.18);
    else if (kind === 'fabrik') {
      const busy = done && !!q && !lack;
      v.open += ((busy && q!.progress > 0.88 ? 1 : 0) - v.open) * Math.min(dt * 1.6, 1);
      this.put('tor', tint, glow, a![1], a![2], a![3], 0, 0, 0, 1, a![5] * (1 - 0.86 * v.open), 1);
      if (busy && live && Math.random() < dt * 3) this.fx.spark(x + 2.45 + (Math.random() - 0.5) * 0.7, gy + 1.4, z + 1.7, 3, 2.6);
      if (busy && live && Math.random() < dt * 2.5) this.fx.part(x + 2.9, gy + 4.5, z - 2.6, 0.7, 1.4, -0.1, 2.2, 0.25, 1.0, 0.34, 0.31, 0.29, 0.4, 0, 0);
    } else if (kind === 'turm') {
      const rec = v.recoil * v.recoil, y = wrap(v.aim - heading) + (e.targetId === null && done && !lack ? Math.sin(time * 0.4 + e.id) * 0.3 : 0), g = EXTRA.turm[1]!, f = g[3] - rec * 0.3;
      this.put('turmkopf', tint, glow, 0, a![2], 0, 0, y);
      this.put('rohr', tint, 1, Math.sin(y) * f, g[2], Math.cos(y) * f, lack ? 0.2 : -0.02, y, 0, g[4], g[5], g[6]);
    } else if (kind === 'salzwerk' && done) {
      // Brocken auf dem Förderband
      for (let i = 0; i < 4; i++) {
        const k = lack ? i / 4 : (time * 0.28 + i / 4) % 1;
        this.put('ladung', WHITE, 1, -0.75 + 1.9 * k, 1.42 + 1.33 * k, 1.7 + 0.3 * k, 0, i, 0, 0.2, 0.24, 0.2);
      }
    }
    return gy;
  }

  /** Gestörtes Gebäude: Funken, violetter Schimmer und durchgestrichenes Funkzeichen darüber */
  private stoerung(e: Entity, x: number, y: number, z: number, dt: number, time: number): void {
    const r = e.radius * 0.6, h = DIM[e.kind as BuildingKind]?.h ?? 2;
    if (Math.random() < dt * 5) this.fx.zisch(x + (Math.random() - 0.5) * 2 * r, y + h * (0.35 + Math.random() * 0.6), z + Math.random() * r * 1.4);
    this.bars.sign(x, y + TOP[e.kind] + 0.6, z, 34, 0.75 + 0.25 * Math.sin(time * 7 + e.id));
  }

  /** Zielvorschau der Oberfläche: Doppelring mit Fadenkreuz */
  private zielen(a: NonNullable<ViewState['aim']>, level: number, time: number): void {
    const col = a.color ?? '#ffd27a'; if (col !== this.aimS) { this.aimS = col; this.aimC.set(col); }
    const c = this.aimC, r = Math.sqrt(c.r), g = Math.sqrt(c.g), b = Math.sqrt(c.b), k = Math.max(a.r, 1.5);
    this.circle(a.x, a.z, k, level, time * 6, r, g, b, 1, 0.75);
    this.circle(a.x, a.z, k * 0.93, level, -time * 6, r, g, b, 0.35, 0.5);
    this.dec.onGround(SHAPE.ping, a.x, a.z, 1.6 + 0.15 * Math.sin(time * 5), 0, level, r, g, b, 0.95);
    for (let i = 0; i < 4; i++) { const w = (i * Math.PI) / 2, s = Math.sin(w), d = Math.cos(w); this.dec.onGround(SHAPE.chevron, a.x + s * k * 0.8, a.z + d * k * 0.8, 0.85, w + Math.PI, level, r, g, b, 0.9); }
  }

  /** Offene Zielgebiete der Mission: gestrichelter Kreis am Boden, Pflicht bernstein, Nebenziel hell */
  private ziele(state: GameState, time: number, level: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    const o = state.mission?.objectives; if (!o) return;
    for (let i = 0; i < o.length; i++) {
      const q = o[i]!, m = q.marker;
      if (!m || q.status !== 'offen' || m.x < vx0 - m.r || m.x > vx1 + m.r || m.z < vz0 - m.r || m.z > vz1 + m.r) continue;
      const puls = 0.5 + 0.5 * Math.sin(time * 2.4), cr = 1, cg = q.optional ? 0.96 : 0.8, cb = q.optional ? 0.88 : 0.36;
      this.circle(m.x, m.z, m.r, level, time, cr, cg, cb, 0.4 + 0.3 * puls);
      this.dec.onGround(SHAPE.ping, m.x, m.z, 1.5 + 0.2 * puls, 0, level, cr, cg, cb, 0.4 + 0.25 * puls);
    }
  }

  private rally(e: Entity, x: number, z: number, state: GameState, time: number, tint: number[]): void {
    const r = e.rally!, dx = r.x - x, dz = r.z - z, d = Math.hypot(dx, dz), level = state.tide.level, a = Math.atan2(dx, dz);
    const y = Math.max(heightAt(state.map, r.x, r.z), level - 1.2);
    E.makeRotationY(Math.sin(time * 1.4) * 0.12).setPosition(r.x, y, r.z);
    this.put('flagge', tint, 1, 0, 0, 0);
    for (let s = e.radius + 0.6 + ((time * 2.4) % 1.5); s < d - 0.6 && s < 90; s += 1.5) this.dec.onGround(SHAPE.chevron, x + (dx / d) * s, z + (dz / d) * s, 0.42, a, level, 0.55, 1, 0.86, 0.85);
  }
  circle(x: number, z: number, r: number, level: number, time: number, cr: number, cg: number, cb: number, ca: number, dick = 0.62): void {
    const n = Math.round(r * 2.4);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + time * 0.03; this.dec.onGround(SHAPE.dash, x + Math.sin(a) * r, z + Math.cos(a) * r, dick * this.strich, a + Math.PI / 2, level, cr, cg, cb, ca); }
  }

  private ghost(state: GameState, view: ViewState, time: number, level: number): void {
    for (const k in this.ghosts) this.ghosts[k as BuildingKind].visible = false;
    const g = view.ghost; if (!g) return;
    const o = this.ghosts[g.kind], u = this.ghostMat.uniforms, t = state.map.tile, f = BUILDINGS[g.kind].footprint;
    o.visible = true; o.position.set(g.x, heightAt(state.map, g.x, g.z) + 0.05, g.z);
    (u.uC!.value as THREE.Color).setRGB(g.ok ? 0.25 : 1.0, g.ok ? 0.95 : 0.2, g.ok ? 0.62 : 0.12); u.uT!.value = time;
    const cr = g.ok ? 0.3 : 1, cg = g.ok ? 1 : 0.22, cb = g.ok ? 0.6 : 0.12;
    for (let i = 0; i < f; i++) for (let j = 0; j < f; j++) this.dec.onGround(SHAPE.tile, g.x + (i - (f - 1) / 2) * t, g.z + (j - (f - 1) / 2) * t, t / 2, 0, level, cr, cg, cb, 0.8);
    const range = BUILDINGS[g.kind].weapon?.range;
    if (range) this.circle(g.x, g.z, range, level, time, cr, cg, cb, 0.75);
  }

  dispose(): void {
    for (const k in this.parts) this.parts[k as PartName].dispose();
    for (const k in this.ghosts) this.ghosts[k as BuildingKind].traverse((o) => { if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose(); });
    this.ghostMat.dispose(); this.depth.dispose(); this.vis.clear();
  }
}
const MACHSE = [1.35, -1.2], SACHSE = [1.4, -0.9, -1.9];
/** niedrigere Bodenplatten */
const FLACH: Partial<Record<Kind, number>> = { kaserne: -0.15, lage: -0.15, kraftwerk: -0.1 };
const LR = [-1, 1], ACHSEN = [1.2, -0.6, -1.7], UP = new THREE.Vector3(0, 1, 0);
