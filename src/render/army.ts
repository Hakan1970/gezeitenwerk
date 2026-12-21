import * as THREE from 'three';
import { BUILDINGS, FACTIONS, TICK, UNITS } from '../shared/data';
import { heightAt, tileIndex } from '../shared/terrain';
import type { BuildingKind, Entity, GameState, Kind, UnitKind, ViewState } from '../shared/types';
import { SHAPE, type Bars, type Decals, type Effects } from './fx';
import type { Ground } from './ground';
import { Batch, ghostMaterial } from './materials';
import { DIM, EXTRA, buildParts, type PartName } from './models';

const CAP: Record<PartName, number> = {
  laster: 60, rad: 240, schaufel: 60, ladung: 160, oberbein: 640, unterbein: 640, spaeher: 120, panzer: 120, krabbenturm: 120, haubitze: 120, reiherrohr: 120,
  kommando: 8, kraftwerk: 40, muehlrad: 40, salzwerk: 24, fabrik: 24, kran: 24, turm: 48, turmkopf: 48,
  geruest: 24, salz: 80, truemmer: 90, geschoss: 72, harpune: 72, flagge: 12,
};
const NOSHADOW: PartName[] = ['geschoss', 'harpune', 'truemmer', 'ladung', 'rad'];
/** so tief dürfen Einheiten höchstens eintauchen, danach treiben sie auf */
const SINK: Record<UnitKind, number> = { laster: 0.75, spaeher: 0.7, panzer: 0.75, haubitze: 1.9, pioniere: 0.7, bastion: 1.6 };
const TOP: Record<Kind, number> = { laster: 3.0, spaeher: 2.9, panzer: 3.1, haubitze: 5.6, pioniere: 2.8, bastion: 5.5, kommando: 11.2, kraftwerk: 6.4, salzwerk: 5.2, fabrik: 6.6, turm: 4.4 };
/** Mündung: Vorlauf und Höhe über dem Boden */
const MUZZLE: Partial<Record<Kind, [number, number]>> = { spaeher: [1.4, 1.5], panzer: [2.3, 2.1], haubitze: [4.5, 4.9], turm: [2.6, 3.4] };

interface Vis {
  phase: number; speed: number; recoil: number; aim: number; nx: number; nz: number; y: number; stamp: number; spin: number; smoke: number; step: number; cargo: number; born: boolean; dead: boolean;
}

const E = new THREE.Matrix4(), L = new THREE.Matrix4(), W = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const WHITE = [1, 1, 1];
const wrap = (a: number) => a - Math.PI * 2 * Math.floor((a + Math.PI) / (Math.PI * 2));

export class Army {
  readonly group = new THREE.Group();
  readonly tints: number[][];
  readonly parts = {} as Record<PartName, Batch>;
  private readonly vis = new Map<number, Vis>();
  private stamp = 0;
  private readonly ghosts = {} as Record<BuildingKind, THREE.Group>;
  private readonly ghostMat = ghostMaterial();
  private readonly beams: THREE.InstancedMesh;
  private readonly beamMat: THREE.ShaderMaterial;
  blobs = false;

  constructor(mat: THREE.Material, private readonly dec: Decals, private readonly bars: Bars, private readonly fx: Effects, private readonly ground: Ground) {
    this.tints = ['halmark', 'varnholt'].map((f) => FACTIONS[f as 'halmark'].color).map((c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; });
    const geos = buildParts();
    for (const k of Object.keys(geos) as PartName[]) {
      this.parts[k] = new Batch(geos[k], mat, CAP[k], !NOSHADOW.includes(k));
      this.group.add(this.parts[k].mesh);
    }
    for (const k of Object.keys(BUILDINGS) as BuildingKind[]) {
      const g = new THREE.Group(); g.visible = false;
      g.add(new THREE.Mesh(this.ghostGeo(k), this.ghostMat));
      const x = EXTRA[k];
      if (x) { const m = new THREE.Mesh(this.ghostGeo(x[0]), this.ghostMat); m.position.set(x[1], x[2], x[3]); if (k === 'kraftwerk') m.rotation.x = -0.4; g.add(m); }
      g.renderOrder = 4; this.ghosts[k] = g; this.group.add(g);
    }
    // Lichtkegel des Leuchtfeuers: zwei gegenüberliegende Fächer
    const cone = new THREE.CylinderGeometry(0.35, 2.6, 15, 14, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 7.5);
    this.beamMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying float vK; varying vec3 vN, vV; void main(){ vK = position.z / 15.; vec4 w = instanceMatrix * vec4(position,1.); vN = mat3(instanceMatrix) * normal; vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'varying float vK; varying vec3 vN, vV; void main(){ float e = abs(dot(normalize(vN), normalize(vV))); float a = pow(1. - vK, 1.6) * smoothstep(0., .75, e) * .34; gl_FragColor = vec4(vec3(1., .82, .5) * a, 1.); }',
    });
    this.beams = new THREE.InstancedMesh(cone, this.beamMat, 16);
    this.beams.frustumCulled = false; this.beams.renderOrder = 5; this.beams.count = 0;
    this.group.add(this.beams);
  }

  /** gleiche Puffer, aber ohne Instanzattribut */
  private ghostGeo(k: PartName): THREE.BufferGeometry {
    const s = this.parts[k].geo, g = new THREE.BufferGeometry();
    for (const n of ['position', 'normal', 'color']) g.setAttribute(n, s.getAttribute(n));
    return g;
  }

  /** lokale Transformation an die Einheit hängen und einreihen */
  private put(part: PartName, tint: number[], glow: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): void {
    L.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz, 'YXZ')), S.set(sx, sy, sz));
    this.parts[part].push(W.multiplyMatrices(E, L), tint, glow);
  }

  /** Zweigelenkbein von Hüfte zu Fuß; (kx,ky,kz) = Richtung, in die das Knie zeigt */
  private leg(tint: number[], hx: number, hy: number, hz: number, fx: number, fy: number, fz: number, kx: number, ky: number, kz: number, l1: number, l2: number, t1: number, t2: number): void {
    let dx = fx - hx, dy = fy - hy, dz = fz - hz;
    const full = Math.sqrt(dx * dx + dy * dy + dz * dz) || 0.001; dx /= full; dy /= full; dz /= full;
    const d = Math.min(full, l1 + l2 - 0.01), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(l1 * l1 - a * a, 0));
    const k = kx * dx + ky * dy + kz * dz; kx -= dx * k; ky -= dy * k; kz -= dz * k;
    const kl = Math.sqrt(kx * kx + ky * ky + kz * kz) || 1;
    const jx = hx + dx * a + (kx / kl) * h, jy = hy + dy * a + (ky / kl) * h, jz = hz + dz * a + (kz / kl) * h;
    this.seg('oberbein', tint, hx, hy, hz, jx, jy, jz, kx / kl, ky / kl, kz / kl, t1);
    this.seg('unterbein', tint, jx, jy, jz, fx, fy, fz, kx / kl, ky / kl, kz / kl, t2);
  }
  private seg(part: PartName, tint: number[], ax: number, ay: number, az: number, bx: number, by: number, bz: number, kx: number, ky: number, kz: number, t: number): void {
    const vx = bx - ax, vy = by - ay, vz = bz - az, l = Math.sqrt(vx * vx + vy * vy + vz * vz) || 0.001;
    const ux = vx / l, uy = vy / l, uz = vz / l;
    const k = kx * ux + ky * uy + kz * uz; kx -= ux * k; ky -= uy * k; kz -= uz * k;
    const kl = Math.sqrt(kx * kx + ky * ky + kz * kz) || 1; kx /= kl; ky /= kl; kz /= kl;
    const sx = uy * kz - uz * ky, sy = uz * kx - ux * kz, sz = ux * ky - uy * kx; // Seite = u × k
    L.set(sx * t, vx, kx * t, ax, sy * t, vy, ky * t, ay, sz * t, vz, kz * t, az, 0, 0, 0, 1);
    this.parts[part].push(W.multiplyMatrices(E, L), tint, 1);
  }

  private getVis(e: Entity): Vis {
    let v = this.vis.get(e.id);
    if (!v) {
      v = { phase: (e.id * 0.37) % 1, speed: 0, recoil: 0, aim: e.aim, nx: 0, nz: 0, y: NaN, stamp: 0, spin: (e.id * 1.7) % 6.28, smoke: 0, step: 0, cargo: e.cargo, born: false, dead: false };
      this.vis.set(e.id, v);
      if (e.isBuilding) this.ground.clear(e.x, e.z, DIM[e.kind as BuildingKind].w * 0.62);
    }
    return v;
  }

  shotFrom(id: number, kind: Kind, x: number, z: number, tx: number, tz: number, state: GameState, seen: boolean): void {
    const v = this.vis.get(id), m = MUZZLE[kind] ?? [1, 1.5], d = Math.hypot(tx - x, tz - z) || 1;
    if (v) v.recoil = 1;
    const base = v && !Number.isNaN(v.y) ? v.y : heightAt(state.map, x, z);
    this.fx.shot(kind, x + ((tx - x) / d) * m[0], base + m[1], z + ((tz - z) / d) * m[0], tx, Math.max(heightAt(state.map, tx, tz), state.tide.level) + 0.9, tz, seen);
  }

  draw(state: GameState, view: ViewState, alpha: number, dt: number, real: number, time: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    const { map } = state, level = state.tide.level, stamp = ++this.stamp;
    let beams = 0;
    const lack0 = state.players[0].powerUsed > state.players[0].powerMade, lack1 = state.players[1].powerUsed > state.players[1].powerMade;
    for (const e of state.entities.values()) {
      const v = this.getVis(e); v.stamp = stamp;
      const x = e.px + (e.x - e.px) * alpha, z = e.pz + (e.z - e.pz) * alpha;
      const fog = state.fog[tileIndex(map, x, z)]!;
      v.recoil = Math.max(v.recoil - dt * (e.kind === 'haubitze' ? 2 : 5), 0);
      if (e.side === 1 && (e.isBuilding ? fog < 1 : fog !== 2)) continue;
      const w = e.isBuilding ? 9 : 3;
      if (x < vx0 - w || x > vx1 + w || z < vz0 - w || z > vz1 + w) continue;
      const tint = this.tints[e.side]!, lack = e.side === 0 ? lack0 : lack1;
      const sel = view.selected.has(e.id), hov = view.hoverId === e.id, frac = Math.max(e.hp / e.maxHp, 0), live = fog === 2 || e.side === 0;
      // Gebäude stehen immer zum Betrachter: Tore und Räder bleiben lesbar, Grundriss passt zum Raster
      const heading = e.isBuilding ? 0 : e.pheading + wrap(e.heading - e.pheading) * alpha;
      v.aim += wrap(e.aim - v.aim) * Math.min(dt * 9, 1);
      const gy = heightAt(map, x, z);
      let y = gy;
      if (e.isBuilding) y = this.building(e, v, x, z, gy, heading, tint, lack, dt, time, live);
      else y = this.unit(e, v, x, z, gy, heading, tint, dt, time, level, state);
      v.y = y;
      if (e.kind === 'kommando' && e.progress >= 1 && !lack && live && beams < 15) {
        for (let i = 0; i < 2; i++) this.beams.setMatrixAt(beams++, L.compose(P.set(x, y + 7.8, z), Q.setFromEuler(EU.set(0.12, time * 0.55 + i * Math.PI + e.id, 0, 'YXZ')), S.set(1, 1, 1)));
      }
      // Rauch und Feuer bei schweren Schäden
      if (frac < 0.4 && live && e.progress >= 1) {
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
        this.bars.put(x, y + (building ? Math.max(TOP[e.kind] * 0.6, 3) : TOP[e.kind]), z, e.isBuilding ? 58 : e.kind === 'panzer' ? 38 : 32, frac, second, e.isBuilding ? 8 : 4, e.side, e.kind === 'laster');
      }
      if (sel && e.rally && e.side === 0) this.rally(e, x, z, state, time, tint);
      if (sel && e.kind === 'turm') this.circle(x, z, BUILDINGS.turm.weapon!.range, level, time, 0.55, 1, 0.86, 0.5);
    }
    for (const [id, v] of this.vis) if (v.stamp !== stamp) this.vis.delete(id);
    this.beams.count = beams; this.beams.visible = beams > 0; if (beams) this.beams.instanceMatrix.needsUpdate = true;

    for (const s of state.salts.values()) {
      if (s.amount <= 0 || state.fog[tileIndex(map, s.x, s.z)]! < 1) continue;
      if (s.x < vx0 - 4 || s.x > vx1 + 4 || s.z < vz0 - 4 || s.z > vz1 + 4) continue;
      const k = 0.5 + 0.55 * Math.sqrt(s.amount / s.max), y = heightAt(map, s.x, s.z), pulse = 0.85 + 0.15 * Math.sin(time * 1.6 + s.id);
      L.compose(P.set(s.x, y - 0.05, s.z), Q.setFromEuler(EU.set(0, s.id * 2.4, 0, 'YXZ')), S.set(k, k, k));
      this.parts.salz.push(L, WHITE, pulse);
      const lit = state.fog[tileIndex(map, s.x, s.z)] === 2;
      if (lit) this.dec.onGround(SHAPE.glow, s.x, s.z, 4.2 * k, 0, level, 0.7, 0.5, 0.95, 0.42 * pulse);
      if (lit && Math.random() < real * 0.8) this.fx.part(s.x + (Math.random() - 0.5) * 2.4, y + 0.6 + Math.random() * 1.8 * k, s.z + (Math.random() - 0.5) * 2, 0, 0.5, 0, 1.2, 0.05, 0.28, 0.75, 0.55, 1, 1, 1, 0);
    }
    this.ghost(state, view, time, level);
    for (const k in this.parts) this.parts[k as PartName].flush();
    this.bars.flush();
  }

  private unit(e: Entity, v: Vis, x: number, z: number, gy: number, heading: number, tint: number[], dt: number, time: number, level: number, state: GameState): number {
    const map = state.map, kind = e.kind as UnitKind;
    const deep = level - gy, swim = deep > SINK[kind];
    const bob = swim ? Math.sin(time * 1.7 + e.id) * 0.06 : 0, y = swim ? level - SINK[kind] + bob : gy;
    const raw = Math.min(Math.hypot(e.x - e.px, e.z - e.pz) / TICK, 16);
    v.speed += (raw - v.speed) * Math.min(dt * 10, 1);
    const r = e.radius, tiltK = kind === 'laster' ? 1 : kind === 'panzer' ? 0.8 : 0.35;
    const gx = swim ? 0 : ((heightAt(map, x - r, z) - heightAt(map, x + r, z)) / (2 * r)) * tiltK, gz = swim ? 0 : ((heightAt(map, x, z - r) - heightAt(map, x, z + r)) / (2 * r)) * tiltK;
    const s = Math.min(dt * 8, 1); v.nx += (gx - v.nx) * s; v.nz += (gz - v.nz) * s;
    // Basis aus Bodennormale und Blickrichtung
    const nl = Math.sqrt(v.nx * v.nx + 1 + v.nz * v.nz), ux = v.nx / nl, uy = 1 / nl, uz = v.nz / nl;
    let fx = Math.sin(heading), fy = 0, fz = Math.cos(heading);
    const k = fx * ux + fz * uz; fx -= ux * k; fy -= uy * k; fz -= uz * k;
    const fl = Math.sqrt(fx * fx + fy * fy + fz * fz); fx /= fl; fy /= fl; fz /= fl;
    const rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx;
    E.set(rx, ux, fx, x, ry, uy, fy, y, rz, uz, fz, z, 0, 0, 0, 1);

    const moving = v.speed > 0.4, sp = v.speed, aim = wrap(v.aim - heading), rec = v.recoil * v.recoil;
    if (moving) {
      v.step += sp * dt;
      const every = kind === 'spaeher' ? 1.6 : 1.1;
      if (v.step > every) {
        v.step = 0;
        const bx = x - fx * r * 0.7 + (Math.random() - 0.5) * r, bz = z - fz * r * 0.7 + (Math.random() - 0.5) * r;
        if (deep > 0.1) { this.fx.splash(bx, level + 0.05, bz, kind === 'spaeher' ? 0.7 : 1); this.dec.timed(SHAPE.wave, x, z, r * 0.6, r * 1.9, 0.9, 0.9, 0.95, 0.92, 0.35); }
        else if (gy - level > 0.25) this.fx.dust(bx, gy, bz, r * 1.1);
      }
    } else if (deep > 0.15) { v.step += dt; if (v.step > 1.4) { v.step = 0; this.dec.timed(SHAPE.wave, x, z, r * 0.7, r * 1.7, 1.6, 0.9, 0.95, 0.92, 0.2); } }

    if (kind === 'laster') {
      const work = e.state === 'harvest' && !moving, dig = work ? Math.sin(time * 5 + e.id) : 0;
      const jig = moving ? Math.sin(time * 17 + e.id) * 0.025 : work ? dig * 0.03 : Math.sin(time * 2 + e.id) * 0.012;
      this.put('laster', tint, 1, 0, jig, 0, work ? 0.03 * dig : 0);
      this.put('schaufel', tint, 1, 0, 0.95 + jig, 1.05, work ? 0.25 + dig * 0.42 : e.cargo > 1 ? -0.35 : -0.1);
      v.spin += sp * dt / 0.54;
      for (const sx of [-1.02, 1.02]) for (const sz of [-0.78, 0.78]) this.put('rad', tint, 1, sx, 0.56, sz, v.spin);
      v.cargo += (e.cargo - v.cargo) * Math.min(dt * 4, 1);
      const c = Math.min(v.cargo / UNITS.laster.capacity!, 1);
      if (c > 0.02) this.put('ladung', WHITE, 1, 0, 1.94 + jig, -0.5, 0, 0, 0, 0.5 + 0.4 * c, 0.15 + 0.85 * c);
      if (work && Math.random() < dt * 14) this.fx.part(x + fx * 1.9, y + 0.5, z + fz * 1.9, (Math.random() - 0.5) * 3, 2.5, (Math.random() - 0.5) * 3, 0.5, 0.16, 0.05, 0.85, 0.7, 1, 1, 0.6, -9);
      return y;
    }
    // Gangzyklus: im Standfall wandert der Fuß genau mit Bodengeschwindigkeit
    const stride = kind === 'spaeher' ? 1.7 : kind === 'panzer' ? 1.0 : 2.1, st = 0.58;
    if (moving) v.phase = (v.phase + (sp * dt * st) / stride) % 1;
    const amp = Math.min(sp / 2.5, 1), idle = Math.sin(time * 1.9 + e.id);
    if (kind === 'spaeher') {
      const h = 1.32 + (moving ? Math.abs(Math.sin(v.phase * Math.PI * 3)) * 0.12 : idle * 0.03);
      this.put('spaeher', tint, 1, 0, h, -rec * 0.18, moving ? 0.1 : 0.02 - rec * 0.08, moving ? 0 : aim, moving ? Math.sin(v.phase * 6.28) * 0.05 : 0);
      for (let i = 0; i < 3; i++) {
        const sd = i === 0 ? -1 : i === 1 ? 1 : 0, hz = i === 2 ? -0.5 : 0.25;
        this.foot(v.phase + i / 3, st, stride, amp, 0.42);
        this.leg(tint, sd * 0.42, h - 0.22, hz, sd * 0.95, F.y + 0.04, hz * 1.9 + F.z, sd * 0.9, 1.4, i === 2 ? -1 : 0.4, 0.95, 1.15, 0.24, 0.26);
      }
    } else if (kind === 'panzer') {
      const h = 1.12 + (moving ? Math.sin(v.phase * 12.56) * 0.04 : idle * 0.03);
      this.put('panzer', tint, 1, 0, h, 0, -rec * 0.03, 0, moving ? Math.sin(v.phase * 6.28) * 0.025 : 0);
      this.put('krabbenturm', tint, 1, -Math.sin(aim) * rec * 0.3, h + 0.62, -Math.cos(aim) * rec * 0.3 - 0.15, -rec * 0.1, aim);
      for (let i = 0; i < 6; i++) {
        const sd = i % 2 ? 1 : -1, row = (i >> 1) - 1;
        this.foot(v.phase + (i % 2 === (i >> 1) % 2 ? 0 : 0.5), st, stride, amp, 0.4);
        this.leg(tint, sd * 1.25, h - 0.15, row * 0.72, sd * (2.35 - Math.abs(row) * 0.12), F.y + 0.04, row * 1.25 + F.z, sd * 0.5, 1.6, row * 0.2, 1.05, 1.5, 0.36, 0.34);
      }
    } else {
      const h = 3.35 + (moving ? -Math.abs(Math.cos(v.phase * 6.28)) * 0.12 : idle * 0.05), sway = moving ? Math.sin(v.phase * 6.28) * 0.12 : 0;
      this.put('haubitze', tint, 1, sway, h, -rec * 0.35, moving ? 0.05 : -rec * 0.12, 0, sway * 0.25);
      this.put('reiherrohr', tint, 1, sway - Math.sin(aim) * rec * 0.6, h + 0.68, -Math.cos(aim) * rec * 0.6, -rec * 0.12 - (e.state === 'attack' ? 0.18 : 0), aim);
      for (let i = 0; i < 2; i++) {
        const sd = i ? 1 : -1;
        this.foot(v.phase + i * 0.5, st, stride, amp, 0.75);
        this.leg(tint, sd * 0.78 + sway, h - 0.32, 0, sd * 0.85, F.y + 0.05, F.z + (amp < 0.3 ? sd * 0.35 : 0), 0, 0.2, -1, 1.65, 1.85, 0.27, 0.34);
      }
    }
    return y;
  }
  private foot(p: number, st: number, stride: number, amp: number, lift: number): void {
    p -= Math.floor(p);
    if (p < st) { F.z = stride * (0.5 - p / st) * amp; F.y = 0; } else { const q = (p - st) / (1 - st); F.z = stride * (q - 0.5) * amp; F.y = Math.sin(q * Math.PI) * lift * amp; }
  }

  private building(e: Entity, v: Vis, x: number, z: number, gy: number, heading: number, tint: number[], lack: boolean, dt: number, time: number, live: boolean): number {
    const kind = e.kind as BuildingKind, dim = DIM[kind], p = e.progress, done = p >= 1;
    // aus dem Boden wachsen; das Gerüst steht, bis alles fertig ist
    const rise = done ? 0 : -(1 - p) * (dim.h + 0.4), glow = !done || lack ? 0.12 : 1;
    if (!done) {
      E.makeRotationY(heading).setPosition(x, gy, z);
      this.put('geruest', tint, 1, 0, 0, 0, 0, 0, 0, dim.w, dim.h * Math.min(0.35 + p * 0.75, 0.95), dim.w);
      if (live && Math.random() < dt * 7) { const a = Math.random() * 6.28; this.fx.dust(x + Math.cos(a) * dim.w * 0.5, gy, z + Math.sin(a) * dim.w * 0.5, 1.5); }
      if (live && Math.random() < dt * 3) this.fx.spark(x + (Math.random() - 0.5) * dim.w * 0.7, gy + p * dim.h * 0.8 + 0.4, z + dim.w * 0.3, 3, 3);
      v.born = true;
    } else if (v.born) v.born = false;
    E.makeRotationY(heading).setPosition(x, gy + rise, z);
    this.put(kind, tint, glow, 0, 0, 0);
    if (kind === 'kraftwerk') {
      v.spin += dt * (done ? 1.1 : 0);
      this.put('muehlrad', tint, glow, 0, 3.4, 1.2, -0.4, 0, v.spin);
    } else if (kind === 'fabrik') {
      const busy = done && e.queue.length > 0 && !lack;
      if (busy) v.spin += dt;
      const cz = Math.sin(v.spin * 0.7) * 1.5 + 0.9;
      this.put('kran', tint, glow, 0, 0, cz);
      if (busy && live && Math.random() < dt * 5) this.fx.spark(x + (Math.random() - 0.5) * 1.6, gy + 1.0, z + cz + (Math.random() - 0.5), 4, 3.4);
    } else if (kind === 'turm') {
      const rec = v.recoil * v.recoil, a = wrap(v.aim - heading) + (e.targetId === null && done && !lack ? Math.sin(time * 0.4 + e.id) * 0.3 : 0);
      this.put('turmkopf', tint, glow, -Math.sin(a) * rec * 0.35, 2.45, -Math.cos(a) * rec * 0.35, lack ? 0.28 : -rec * 0.08, a);
    } else if (kind === 'salzwerk' && done) {
      // Brocken auf dem Förderband
      for (let i = 0; i < 4; i++) {
        const k = lack ? i / 4 : (time * 0.28 + i / 4) % 1;
        this.put('ladung', WHITE, 1, 0.88 - 2.0 * k, 2.05 + 1.2 * k, 1.15 - 1.28 * k, 0, i, 0, 0.24, 0.3, 0.24);
      }
      if (live && !lack && Math.random() < dt * 2.2) this.fx.part(x + 2.65 * Math.cos(heading), gy + 4, z - 0.2, 0.7, 1.4, -0.1, 2.4, 0.3, 1.2, 0.75, 0.68, 0.64, 0.4, 0, 0);
    }
    return gy + (done ? 0 : 0);
  }

  private rally(e: Entity, x: number, z: number, state: GameState, time: number, tint: number[]): void {
    const r = e.rally!, dx = r.x - x, dz = r.z - z, d = Math.hypot(dx, dz), level = state.tide.level, a = Math.atan2(dx, dz);
    const y = Math.max(heightAt(state.map, r.x, r.z), level - 1.2);
    E.makeRotationY(Math.sin(time * 1.4) * 0.12).setPosition(r.x, y, r.z);
    this.put('flagge', tint, 1, 0, 0, 0);
    for (let s = e.radius + 0.6 + ((time * 2.4) % 1.5); s < d - 0.6 && s < 90; s += 1.5) this.dec.onGround(SHAPE.chevron, x + (dx / d) * s, z + (dz / d) * s, 0.42, a, level, 0.55, 1, 0.86, 0.85);
  }
  private circle(x: number, z: number, r: number, level: number, time: number, cr: number, cg: number, cb: number, ca: number): void {
    const n = Math.round(r * 2.4);
    for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832 + time * 0.03; this.dec.onGround(SHAPE.dash, x + Math.sin(a) * r, z + Math.cos(a) * r, 0.62, a + Math.PI / 2, level, cr, cg, cb, ca); }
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
    this.ghostMat.dispose(); this.beams.geometry.dispose(); this.beams.dispose(); this.beamMat.dispose(); this.vis.clear();
  }
}
const F = { y: 0, z: 0 };
