import * as THREE from 'three';
import { heightAt, tileIndex } from '../shared/terrain';
import type { GameMap, GameState, ResourcePoint, Rohstoff, Side } from '../shared/types';
import type { Army } from './army';
import { SHAPE, type Decals, type Effects } from './fx';
import { Geo, box, cyl, torus } from './geo';
import { fl, hausMaterial } from './hausmaterial';
import { Batch, type Shared } from './materials';
import { fahne } from './stadt';

import { ich } from '../shared/seite';
const PI = Math.PI;
const EISEN = fl('#3a3c3e', 'glatt'), STAHL = fl('#4b4a47', 'blech'), HOLZ = fl('#7a5636', 'holz'), STEIN = fl('#8f887c', 'stein'), LAMPE = fl('#e8c890', 'lampe'), TUCH = fl('#e8e4da', 'glatt', 0, 1);

/** Vierbeiniger Gitterturm */
function turm(g: Geo, x: number, z: number, h: number, unten: number, oben: number, m = EISEN): void {
  const e = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
  e.forEach(([a, b], i) => {
    const [c, d] = e[(i + 1) % 4]!; g.beam(m, x + a * unten, 0, z + b * unten, x + a * oben, h, z + b * oben, 0.06, 0.05, 4);
    for (let k = 0; k < 3; k++) { const p = k / 3, q = (k + 1) / 3, u = unten + (oben - unten) * p, o = unten + (oben - unten) * q; g.beam(m, x + a * u, h * p, z + b * u, x + c * o, h * q, z + d * o, 0.028, 0.028, 3); g.beam(m, x + a * o, h * q, z + b * o, x + c * o, h * q, z + d * o, 0.032, 0.032, 3); }
  });
}
/** Grubenwagen auf kurzem Gleis, längs x */
function lore(g: Geo, x: number, z: number, ladung: string): void {
  for (const s of [-1, 1]) { g.add(box(2.2, 0.06, 0.06, 0), EISEN, x, 0.08, z + s * 0.3); for (const q of [-1, 1]) g.add(cyl(0.15, 0.15, 0.08, 8), EISEN, x + q * 0.34, 0.22, z + s * 0.32, PI / 2); }
  for (let i = -2; i < 3; i++) g.add(box(0.14, 0.05, 0.9, 0), HOLZ, x + i * 0.5, 0.03, z);
  g.add(box(1.05, 0.5, 0.72, 0, 1.18, 1.18), STAHL, x, 0.58, z); g.add(new THREE.IcosahedronGeometry(1, 0), fl(ladung, 'kohle'), x, 0.82, z, 0.4, 0.6, 0, 0.52, 0.26, 0.36);
}
const haufen = (g: Geo, c: string, x: number, z: number, r: number, h: number) => { const m = fl(c, 'kohle'); g.add(new THREE.ConeGeometry(r, h, 9, 1, true), m, x, h / 2, z, 0, x); for (let i = 0; i < 6; i++) { const w = i * 1.13 + x; g.add(new THREE.IcosahedronGeometry(0.16 + (i % 3) * 0.05, 0), m, x + Math.sin(w) * r * 0.86, 0.08, z + Math.cos(w) * r * 0.86, w, w); } };

/** Standbild, bewegtes Teil und dessen Drehpunkt; achse = Drehung des Teils je Sekunde */
interface Anlage { fest: Geo; teil: Geo; ort: [number, number, number]; achse: 'x' | 'y' | 'z'; tempo: number }
const ANLAGE: Record<Rohstoff, () => Anlage> = {
  /** Brunnen unter einer Windpumpe */
  wasser: () => {
    const g = new Geo(), t = new Geo();
    g.add(cyl(1.15, 1.25, 0.6, 12, true), STEIN, 0.35, 0.3, 0.35); g.add(new THREE.RingGeometry(0.85, 1.2, 12), { ...STEIN, c: '#b3aa98' }, 0.35, 0.61, 0.35, -PI / 2); g.add(new THREE.CircleGeometry(0.9, 12), fl('#2b7f9c', 'wasser'), 0.35, 0.5, 0.35, -PI / 2);
    turm(g, 0.35, 0.35, 4.7, 1.0, 0.22, HOLZ); g.add(cyl(0.05, 0.05, 4.2, 5), EISEN, 0.35, 2.6, 0.35);
    g.add(box(0.36, 0.3, 0.9, 0.05), EISEN, 0.35, 4.85, 0.3); g.beam(EISEN, 0.35, 4.85, -0.1, 0.35, 5.0, -1.3, 0.04, 0.03, 4); g.add(box(0.05, 1.0, 1.15, 0), TUCH, 0.35, 5.1, -1.75);
    g.add(box(1.7, 0.32, 0.55, 0), HOLZ, -1.1, 0.24, 1.25, 0, 0.35); g.add(new THREE.PlaneGeometry(1.5, 0.4), fl('#2b7f9c', 'wasser'), -1.1, 0.42, 1.25, -PI / 2, 0, 0.35); g.beam(EISEN, 0, 0.75, 0.9, -0.9, 0.62, 1.15, 0.05, 0.05, 5);
    for (let i = 0; i < 10; i++) { const w = (i / 10) * 2 * PI; t.add(box(0.42, 1.05, 0.03, 0, 1.5, 1), i % 5 ? fl('#d8cfb8', 'glatt') : TUCH, Math.sin(w) * 0.92, Math.cos(w) * 0.92, 0, 0, 0.35, -w); }
    t.add(torus(0.62, 0.025, 16, PI * 2, 3), EISEN); t.add(torus(1.32, 0.03, 20, PI * 2, 3), EISEN); t.add(cyl(0.14, 0.14, 0.24, 7), EISEN, 0, 0, 0, PI / 2);
    return { fest: g, teil: t, ort: [0.35, 4.85, 0.92], achse: 'z', tempo: 2.4 };
  },
  /** Förderturm mit Seilscheibe über dem Schacht */
  kohle: () => {
    const g = new Geo(), t = new Geo(), ST = fl('#5b4a42', 'glatt');
    g.add(box(1.7, 0.4, 1.7, 0), STEIN, 0, 0.2, 0); g.add(box(1.1, 0.03, 1.1, 0), fl('#0d0c0d', 'glatt'), 0, 0.42, 0);
    turm(g, 0, 0, 4.6, 0.72, 0.42, ST); g.add(box(1.25, 0.14, 1.5, 0), HOLZ, 0, 4.62, 0);
    for (const z of [-1, 1]) { g.beam(ST, -2, 0, z * 0.62, -0.3, 4.6, z * 0.42, 0.1, 0.08, 4); for (const s of [-1, 1]) g.beam(ST, s * 0.5, 4.6, z * 0.3, 0, 5.4, z * 0.3, 0.06, 0.06, 4); }
    g.add(box(1.6, 0.1, 1.7, 0), TUCH, 0, 6.42, 0, 0, 0, 0.12); for (const s of [-1, 1]) for (const z of [-1, 1]) g.beam(ST, s * 0.62, 4.6, z * 0.68, s * 0.7, 6.4, z * 0.74, 0.045, 0.045, 4);
    g.beam(EISEN, 0.05, 5.4, 0, 0.05, 0.4, 0, 0.025, 0.025, 3); g.add(box(0.7, 0.8, 0.7, 0), STAHL, 0.05, 1.7, 0); g.add(box(0.22, 0.22, 0.22, 0), LAMPE, 0.5, 4.36, 0.8);
    haufen(g, '#1a1a1d', 1.45, 1.2, 0.85, 0.95); haufen(g, '#232226', 1.75, 0.1, 0.55, 0.6); lore(g, -0.5, 1.55, '#1a1a1d');
    t.add(torus(0.72, 0.075, 18, PI * 2, 4), fl('#b8a06a', 'glatt')); for (let i = 0; i < 3; i++) t.add(box(1.36, 0.07, 0.07, 0), EISEN, 0, 0, 0, 0, 0, (i * PI) / 3); t.add(cyl(0.1, 0.1, 0.62, 6), EISEN, 0, 0, 0, PI / 2);
    return { fest: g, teil: t, ort: [0, 5.45, 0], achse: 'z', tempo: 2.2 };
  },
  /** Erzbrecher: Trichter, Schwungrad, Band */
  erz: () => {
    const g = new Geo(), t = new Geo(), GELB = fl('#a98a4a', 'blech');
    for (const x of [-0.75, 0.75]) for (const z of [-0.6, 0.6]) g.beam(EISEN, x * 1.2, 0, z * 1.2, x, 1.7, z, 0.09, 0.09, 4);
    g.add(box(1.7, 1.15, 1.35, 0.06), GELB, 0, 2.1, 0); g.add(box(1.2, 0.95, 0.95, 0, 1.75, 1.75), STAHL, 0, 3.12, 0); g.add(new THREE.IcosahedronGeometry(1, 0), fl('#a3532a', 'kohle'), 0, 3.6, 0, 0.3, 0.5, 0, 0.95, 0.34, 0.72);
    g.add(box(1.72, 0.24, 1.37, 0), TUCH, 0, 2.42, 0); g.add(box(0.7, 0.6, 0.7, 0, 0.6), STAHL, 0, 1.3, 0);
    g.add(box(3.0, 0.1, 0.62, 0), fl('#2a2a2b', 'glatt'), 1.05, 1.25, 0, 0, 0, 0.42); for (const s of [-1, 1]) { g.add(box(3.0, 0.16, 0.06, 0), GELB, 1.05, 1.3, s * 0.34, 0, 0, 0.42); g.beam(EISEN, 1.9, 0, s * 0.45, 1.9, 1.6, s * 0.3, 0.05, 0.05, 4); }
    haufen(g, '#96502c', 2.0, 1.15, 0.8, 0.85); haufen(g, '#7f4326', -1.75, -0.4, 0.6, 0.6); lore(g, -0.55, 1.6, '#96502c'); g.add(box(0.22, 0.22, 0.22, 0), LAMPE, -0.95, 2.75, 0.75);
    t.add(torus(0.62, 0.09, 16, PI * 2, 4), fl('#4b4d50', 'glatt')); for (let i = 0; i < 2; i++) t.add(box(1.2, 0.12, 0.08, 0), fl('#c8bfa8', 'glatt'), 0, 0, 0, 0, 0, (i * PI) / 2); t.add(cyl(0.12, 0.12, 0.3, 7), EISEN, 0, 0, 0, PI / 2);
    return { fest: g, teil: t, ort: [-0.25, 2.05, 0.82], achse: 'z', tempo: 4.5 };
  },
  /** Containerstapel mit Drehkran */
  fracht: () => {
    const g = new Geo(), t = new Geo();
    const kiste = (c: string, x: number, y: number, z: number, ry: number, team = 0) => { const s = Math.sin(ry), q = Math.cos(ry); g.add(box(2.3, 0.95, 0.95, 0), { ...fl(c, 'blech'), team }, x, y + 0.48, z, 0, ry); for (const e of [-1, 1]) g.add(box(0.1, 1.02, 1.02, 0), { ...EISEN, c: '#55524c' }, x + e * 1.12 * q, y + 0.48, z - e * 1.12 * s, 0, ry); };
    kiste('#8a7440', -0.75, 0, 1.0, 0.1); kiste('#5d6a5c', -0.6, 0, -0.25, -0.06); kiste('#d8d4c8', -0.75, 0.97, 0.85, 0.28, 1); kiste('#6f7a86', 1.55, 0, 1.35, 1.35);
    g.add(box(1, 0.3, 1, 0), STEIN, 1.0, 0.15, -0.9); g.add(box(0.3, 4.4, 0.3, 0), fl('#b08f42', 'glatt'), 1.0, 2.4, -0.9); for (let i = 0; i < 4; i++) g.add(box(0.34, 0.12, 0.34, 0), EISEN, 1.0, 1 + i * 1.0, -0.9);
    g.add(box(0.8, 0.5, 0.6, 0), HOLZ, 0.2, 0.25, 1.95, 0, 0.3); g.add(box(0.24, 0.24, 0.24, 0), LAMPE, 1.0, 3.6, -0.66);
    const G = fl('#c2a04c', 'glatt'); // Ausleger zeigt nach +z
    t.add(box(0.6, 0.55, 0.7, 0), G, 0, 0.1, 0); t.add(box(0.5, 0.3, 0.05, 0), fl('#26323a', 'glas', 0), 0, 0.14, 0.36);
    for (const s of [-1, 1]) t.beam(G, s * 0.18, 0.35, 0.2, s * 0.1, 0.55, 2.7, 0.045, 0.04, 4); t.beam(G, 0, 0.8, 0, 0, 0.62, 2.7, 0.04, 0.04, 4); for (let i = 0; i < 5; i++) t.beam(G, 0, 0.78 - i * 0.03, 0.3 + i * 0.5, (i % 2 ? 1 : -1) * 0.15, 0.42 + i * 0.03, 0.55 + i * 0.5, 0.025, 0.025, 3);
    t.add(box(0.55, 0.45, 0.5, 0), STEIN, 0, 0.25, -0.75); t.beam(EISEN, 0, 0.55, 2.4, 0, -1.1, 2.4, 0.02, 0.02, 3); t.add(box(0.7, 0.55, 0.7, 0), HOLZ, 0, -1.4, 2.4);
    return { fest: g, teil: t, ort: [1.0, 4.6, -0.9], achse: 'y', tempo: 0.5 };
  },
};

/** Was die eigene Seite über einen Punkt weiß */
interface Wissen { side: Side | null; dreh: number }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
const NEUTRAL = [0.74, 0.65, 0.5], HELL = [0.95, 0.9, 0.78];

/** Umkämpfte Rohstoffpunkte: Oase, Grube, Frachtlager */
export class Punkte {
  readonly group = new THREE.Group();
  private readonly bau = new Map<Rohstoff, { a: Anlage; fest: Batch; teil: Batch }>();
  private readonly mast: Batch | null = null;
  private readonly mat: THREE.Material;
  private readonly weiss = new Map<number, Wissen>();

  constructor(private readonly map: GameMap, sh: Shared, state: GameState, private readonly army: Army, private readonly dec: Decals, private readonly fx: Effects) {
    this.mat = hausMaterial(sh, 'instanz');
    const alle = state.points.length ? state.points : map.points; if (!alle.length) return;
    for (const { art } of alle) if (!this.bau.has(art)) {
      const a = ANLAGE[art](), n = alle.length, e = { a, fest: new Batch(a.fest.build(0.3), this.mat, n), teil: new Batch(a.teil.build(0), this.mat, n) };
      this.bau.set(art, e); this.group.add(e.fest.mesh, e.teil.mesh);
    }
    this.mast = new Batch(fahne(6.2, 2.3, 1.35).build(0), this.mat, alle.length); this.group.add(this.mast.mesh);
  }

  draw(state: GameState, dt: number, time: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    if (!this.mast) return;
    for (const p of state.points) {
      let w = this.weiss.get(p.id); if (!w) this.weiss.set(p.id, (w = { side: null, dreh: p.id * 1.7 }));
      const sicht = state.fog[tileIndex(this.map, p.x, p.z)] === 2 || p.side === ich, b = this.bau.get(p.art);
      if (sicht && w.side !== p.side) {
        w.side = p.side;
        if (p.side !== null && state.time > 1) { const c = this.army.farbe[p.side]!; this.dec.timed(SHAPE.wave, p.x, p.z, 1.5, p.r * 1.25, 1, c[0]! * 1.3, c[1]! * 1.3, c[2]! * 1.3, 0.8); }
      }
      if (!b) continue;
      if (w.side !== null) w.dreh = (w.dreh + dt * b.a.tempo) % (PI * 40);
      const pad = p.r + 9; if (p.x < vx0 - pad || p.x > vx1 + pad || p.z < vz0 - pad || p.z > vz1 + pad) continue;
      const y = heightAt(this.map, p.x, p.z), t = w.side === null ? NEUTRAL : this.army.tints[w.side]!, o = b.a.ort, k = b.a.achse;
      b.fest.push(M.makeTranslation(p.x, y, p.z), t, 1);
      // Der Kran schwenkt hin und her, Räder laufen durch
      const d = k === 'y' ? -0.6 + Math.sin(w.dreh) * 1.1 : -w.dreh;
      b.teil.push(M.compose(P.set(p.x + o[0], y + o[1], p.z + o[2]), Q.setFromEuler(EU.set(k === 'x' ? d : 0, k === 'y' ? d : 0, k === 'z' ? d : 0)), S), t, 1);
      const mx = p.x - 1.7, mz = p.z - 1.3;
      this.mast.push(M.compose(P.set(mx, heightAt(this.map, mx, mz) - 0.1, mz), Q.setFromEuler(EU.set(0, 0.2 * Math.sin(time * 0.4 + p.id), 0)), S), t, 1);
      this.kreis(p, w.side, sicht, time);
      if (w.side !== null && sicht && Math.random() < dt * 5) this.dunst(p, y);
    }
    for (const e of this.bau.values()) { e.fest.flush(); e.teil.flush(); }
    this.mast.flush();
  }

  /** Grenze am Boden; beim Einnehmen schließt sich innen ein zweiter Ring im Uhrzeigersinn */
  private kreis(p: ResourcePoint, side: Side | null, sicht: boolean, time: number): void {
    const c = side === null ? HELL : this.army.farbe[side]!, puls = 0.5 + 0.5 * Math.sin(time * 9), streit = sicht && p.streit;
    if (streit) { // beide Farben im Wechsel
      const q = this.army.farbe[puls > 0.5 ? 0 : 1]!; this.army.circle(p.x, p.z, p.r, 0, q[0]!, q[1]!, q[2]!, 0.45 + 0.55 * Math.abs(puls * 2 - 1), 0.8);
    } else this.army.circle(p.x, p.z, p.r, side === null ? 0 : time, c[0]!, c[1]!, c[2]!, side === null ? 0.5 : 0.95, side === null ? 0.5 : 0.72);
    if (side !== null) this.dec.onGround(SHAPE.glow, p.x, p.z, p.r * 0.95, 0, c[0]!, c[1]!, c[2]!, 0.16);
    if (!sicht || p.von === null || p.stand <= 0.01 || (p.stand >= 1 && p.von === p.side)) return;
    const v = this.army.farbe[p.von]!, r = p.r - 0.85, n = Math.round(r * 4), a = streit ? 0.35 + 0.65 * puls : 1;
    for (let i = 0; i < n; i++) {
      const an = i < p.stand * n, w = PI - ((i + 0.5) / n) * 2 * PI; // oben beginnend
      this.dec.onGround(SHAPE.dash, p.x + Math.sin(w) * r, p.z + Math.cos(w) * r, 0.46 * this.army.strich, w + PI / 2, an ? v[0]! : 0.3, an ? v[1]! : 0.3, an ? v[2]! : 0.3, an ? a : 0.16);
    }
    this.dec.onGround(SHAPE.disc, p.x, p.z, r * Math.sqrt(p.stand), 0, v[0]!, v[1]!, v[2]!, 0.3 * a);
  }

  private dunst(p: ResourcePoint, y: number): void {
    const z = (Math.random() - 0.5) * 0.5;
    if (p.art === 'wasser') this.fx.part(p.x - 0.8 + z, y + 0.6, p.z + 1.15, 0, 0.7, 0.2, 0.5, 0.05, 0.03, 0.5, 0.85, 1, 0.8, 0.4, -4);
    else if (p.art === 'erz') this.fx.dust(p.x + 2 + z, y + 0.7, p.z + 1 + z, 0.6);
    else if (p.art === 'kohle' && Math.random() < 0.3) this.fx.dust(p.x + 1.5 + z, y + 0.7, p.z + 1.1, 0.6);
  }

  dispose(): void { for (const e of this.bau.values()) { e.fest.dispose(); e.teil.dispose(); } this.mast?.dispose(); this.mat.dispose(); }
}
