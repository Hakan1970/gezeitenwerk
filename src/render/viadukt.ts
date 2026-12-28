import * as THREE from 'three';
import { ortAuf } from '../shared/gleise';
import { heightAt } from '../shared/terrain';
import type { GameMap, GameState } from '../shared/types';
import type { Effects } from './fx';
import { Geo, box, rng, type Mat } from './geo';
import { fl, hausMaterial } from './hausmaterial';
import type { Shared } from './materials';

const STEIN = [fl('#a08d78', 'quader'), fl('#94826e', 'quader'), fl('#aa9780', 'quader')], KERN = fl('#5d5043', 'stein'), KANTE = fl('#8a7a68', 'putz'), BOGEN = [fl('#b5a28a', 'putz'), fl('#8b7965', 'putz')], RUSS = fl('#2a2420', 'kohle');
/** halbe Breite der Fahrbahn, Dicke der Stirnmauern, Pfeilerdicke entlang des Gleises, Mauerwerk über dem Scheitel */
const HB = 1.75, WAND = 0.45, PFEILER = 0.95, SCHEITEL = 0.8;

const enden = new WeakMap<GameMap, [number, number]>();
/** Höhe des Gleises: auf dem Gelände, zwischen den Widerlagern des Viadukts auf der Fahrbahn */
export function gleisHoehe(map: GameMap, x: number, z: number, boden = (a: number, b: number) => heightAt(map, a, b)): number {
  const v = map.viadukt, h = boden(x, z); if (!v) return h;
  let s = 0, best = 3, bei = -1;
  for (let i = 1; i < map.rail.length; i++) {
    const a = map.rail[i - 1]!, b = map.rail[i]!, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, t = Math.min(Math.max(((x - a.x) * dx + (z - a.z) * dz) / (l * l), 0), 1), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d < best) { best = d; bei = s + t * l; }
    s += l;
  }
  return bei <= v.von || bei >= v.bis ? h : Math.max(h, deck(map, bei));
}
function deck(map: GameMap, s: number): number {
  const v = map.viadukt!; let e = enden.get(map);
  if (!e) { const a = ortAuf(map.rail, v.von), b = ortAuf(map.rail, v.bis); enden.set(map, (e = [heightAt(map, a.x, a.z), heightAt(map, b.x, b.z)])); }
  return e[0] + (e[1] - e[0]) * Math.min(Math.max((s - v.von) / (v.bis - v.von), 0), 1);
}

interface Bau { geo: THREE.BufferGeometry; brand: [number, number, number][] }
/** Das Bauwerk in drei Zuständen: 0 heil, 1 angeschlagen, 2 schwer beschädigt */
function baue(map: GameMap, stufe: number): Bau {
  const v = map.viadukt!, g = new Geo(), q = rng(77), lang = v.bis - v.von, n = Math.max(Math.round(lang / 5.4), 2), w = lang / n, brand: Bau['brand'] = [];
  for (let i = 0; i < n; i++) {
    const a = ortAuf(map.rail, v.von + i * w), b = ortAuf(map.rail, v.von + (i + 1) * w), l = Math.hypot(b.x - a.x, b.z - a.z), k = Math.atan2(b.x - a.x, b.z - a.z), s = Math.sin(k), c = Math.cos(k), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    const y = deck(map, v.von + (i + 0.5) * w) - 0.1, R = (l - PFEILER) / 2, fuss = y - SCHEITEL - R, H = l / 2 + 0.06;
    /** e entlang, o quer (zur Seite) vom Mittelpunkt des Felds */
    const O = (e: number, h: number, o: number) => [mx + s * e + c * o, h, mz + c * e - s * o] as const;
    const form = (biss: number) => {
      const f = new THREE.Shape(); f.moveTo(-H, 0); f.lineTo(-H, y - fuss);
      if (biss > 0) { const t = y - fuss; f.lineTo(-0.9 * biss, t); f.lineTo(-0.7 * biss, t - 0.35 * biss); f.lineTo(-0.35 * biss, t - 0.3 * biss); f.lineTo(-0.1, t - SCHEITEL * 0.8 * biss); f.lineTo(0.4 * biss, t - 0.45 * biss); f.lineTo(0.75 * biss, t - 0.5 * biss); f.lineTo(1.05 * biss, t); }
      f.lineTo(H, y - fuss); f.lineTo(H, 0); f.lineTo(R, 0); f.absarc(0, 0, R, 0, Math.PI, false); f.lineTo(-H, 0); return f;
    };
    const schicht = (f: THREE.Shape, tief: number, o: number, mat: Mat) => g.add(new THREE.ExtrudeGeometry(f, { depth: tief, bevelEnabled: false, curveSegments: 9 }), mat, ...O(0, fuss, o + tief / 2), 0, k - Math.PI / 2, 0);
    // local z des Körpers zeigt quer; der Kern liegt tiefer als die Stirnmauern und wird erst durch Schäden sichtbar
    schicht(form(0), (HB - WAND) * 2, 0, KERN);
    for (const seite of [-1, 1]) {
      const r = q(), biss = stufe === 2 && r < 0.62 ? 1 + q() * 0.25 : stufe >= 1 && r < 0.3 ? 0.75 : 0, o = seite * (HB - WAND / 2);
      schicht(form(biss), WAND, o, STEIN[(i + (seite > 0 ? 1 : 0)) % 3]!);
      if (biss) {
        brand.push([...O(q() - 0.5, y - 0.35, seite * HB)]);
        g.add(new THREE.IcosahedronGeometry(1, 1), RUSS, ...O(0.1, y - 0.75, seite * (HB - 0.02)), 0, k - Math.PI / 2, 0, 1.25 * biss, 0.62 * biss, 0.07);
        for (let j = 0; j < 7; j++) { const [x, , z] = O((q() - 0.5) * 3.4, 0, seite * (HB + 0.5 + q() * 1.8)), gr = 0.18 + q() * 0.34; g.add(new THREE.IcosahedronGeometry(gr, 0), j % 3 ? STEIN[j % 3]! : KERN, x, heightAt(map, x, z) + gr * 0.3, z, q() * 3, q() * 3); }
      }
      for (let j = 0; j < 9; j++) { const t = ((j + 0.5) / 9) * Math.PI; if (biss > 0.9 && j === 4) continue; g.add(box(0.42, (Math.PI * (R + 0.2)) / 9 - 0.04, 0.1, 0), BOGEN[j % 2]!, ...O(Math.cos(t) * (R + 0.2), fuss + Math.sin(t) * (R + 0.2), seite * (HB + 0.03)), 0, k - Math.PI / 2, t); }
      // Gesims und Brüstung
      for (let j = 0; j < 3; j++) {
        const e = ((j - 1) * l) / 3, weg = biss > 0 && (j === 1 || biss > 0.9) || stufe > 0 && q() < 0.12 * stufe; if (stufe === 0) q();
        if (!weg || j !== 1) g.add(box(0.62, 0.18, l / 3 + 0.04, 0.02), KANTE, ...O(e, y - 0.02, seite * (HB + 0.05)), 0, k, 0);
        if (weg) { if (q() < 0.6) g.add(box(0.24, 0.22, l / 6, 0.03, 0.7, 0.8), STEIN[j]!, ...O(e + l / 12, y + 0.16, seite * (HB - 0.14)), 0, k, 0); continue; }
        g.add(box(0.24, 0.5, l / 3 - 0.06, 0.02), STEIN[(i + j) % 3]!, ...O(e, y + 0.3, seite * (HB - 0.14)), 0, k, 0); g.add(box(0.34, 0.1, l / 3 - 0.02, 0.02), KANTE, ...O(e, y + 0.59, seite * (HB - 0.14)), 0, k, 0);
      }
    }
    if (i === 0) continue;
    // Pfeiler zwischen diesem und dem vorigen Feld
    const boden = Math.min(...[-1.6, 0, 1.6].map((o) => heightAt(map, a.x + c * o, a.z - s * o))), hoch = fuss - boden;
    g.add(box(HB * 2 + 0.24, y - fuss, 0.55, 0.02), STEIN[i % 3]!, a.x, (y + fuss) / 2 - 0.06, a.z, 0, k, 0);
    if (hoch < 0.1) continue;
    g.add(box(HB * 2 - 0.1, hoch + 0.7, PFEILER * 1.22, 0.04, 0.9, 0.78), STEIN[(i + 1) % 3]!, a.x, boden + (hoch - 0.7) / 2, a.z, 0, k, 0);
    g.add(box(HB * 2 + 0.24, 0.24, PFEILER + 0.22, 0.03), KANTE, a.x, fuss, a.z, 0, k, 0);
    g.add(box(HB * 2 + 0.5, 0.8, PFEILER * 1.7, 0.06), KANTE, a.x, boden + 0.02, a.z, 0, k, 0);
    if (stufe === 2 && i % 2) g.add(new THREE.IcosahedronGeometry(1, 1), RUSS, a.x + c * (HB - 0.22), boden + hoch * 0.55, a.z - s * (HB - 0.22), 0, k, 0, 0.1, 0.9, 0.42);
  }
  // Widerlager mit Eckpfosten
  for (const e of [v.von, v.bis]) {
    const o = ortAuf(map.rail, e), y = deck(map, e) - 0.1, s = Math.sin(o.heading), c = Math.cos(o.heading);
    g.add(box(HB * 2 + 0.7, 3.4, 1.9, 0.05), STEIN[1]!, o.x, y - 1.75, o.z, 0, o.heading, 0);
    for (const k of [-1, 1]) { const x = o.x + c * k * (HB + 0.05), z = o.z - s * k * (HB + 0.05); g.add(box(0.75, 1.7, 1.1, 0.04), STEIN[0]!, x, y + 0.35, z, 0, o.heading, 0); g.add(box(0.95, 0.2, 1.3, 0.04), KANTE, x, y + 1.28, z, 0, o.heading, 0); }
  }
  const geo = g.build(0);
  return { geo, brand };
}

/** Steinernes Bogenviadukt der Bahn; der Zustand folgt mission.viadukt */
export class Viadukt {
  readonly group = new THREE.Group();
  private readonly mat: THREE.Material | null = null;
  private readonly bauten: (Bau & { mesh: THREE.Mesh })[] = [];
  private stufe = -1; private rauch = 0;
  constructor(private readonly map: GameMap, sh: Shared, private readonly fx: Effects) { if (map.viadukt) { this.mat = hausMaterial(sh, 'fest'); this.zeige(0); } }

  private zeige(n: number): void {
    if (n === this.stufe) return;
    if (!this.bauten[n]) { const b = baue(this.map, n), mesh = new THREE.Mesh(b.geo, this.mat!); mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; this.bauten[n] = { ...b, mesh }; this.group.add(mesh); }
    this.bauten.forEach((b, i) => { if (b) b.mesh.visible = i === n; });
    if (this.stufe >= 0 && n > this.stufe) for (const [x, y, z] of this.bauten[n]!.brand) { this.fx.explode(x, z, 1.1, Math.max(y - heightAt(this.map, x, z), 2.1)); this.fx.debris(x, y, z, 5, 2, 0.9); for (let i = 0; i < 4; i++) this.fx.dust(x, y - i, z, 2); }
    this.stufe = n;
  }
  draw(st: GameState, dt: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    if (!this.mat) return;
    const v = st.mission?.viadukt, k = v ? v.hp / Math.max(v.maxHp, 1) : 1;
    this.zeige(k <= 0.3 ? 2 : k <= 0.6 ? 1 : 0);
    if (!this.stufe || dt <= 0) return;
    this.rauch += dt; if (this.rauch < 0.14) return; this.rauch = 0;
    this.bauten[this.stufe]!.brand.forEach(([x, y, z], i) => {
      if (x < vx0 - 4 || x > vx1 + 4 || z < vz0 - 4 || z > vz1 + 4) return;
      if (Math.random() < 0.55) this.fx.smoke(x, y + 0.3, z, this.stufe === 2 ? 1.5 : 1, 0.75);
      if (this.stufe === 2 ? i % 2 === 0 : i === 0) this.fx.fire(x + Math.random() * 0.6 - 0.3, y + 0.15, z, this.stufe === 2 ? 0.75 : 0.5);
    });
  }
  dispose(): void { for (const b of this.bauten) b?.geo.dispose(); this.mat?.dispose(); }
}
