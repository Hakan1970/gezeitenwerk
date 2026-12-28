import * as THREE from 'three';
import { FACTIONS } from '../shared/data';
import { heightAt, tileIndex } from '../shared/terrain';
import type { GameMap, GameState, HouseSpot } from '../shared/types';
import { Geo, box, cyl } from './geo';
import { baueHaus } from './haus';
import { STOFF, fl, hausMaterial, scheinMaterial } from './hausmaterial';
import { Batch, SUN, type Shared } from './materials';

import { ich } from '../shared/seite';
/** Ein Haus im gemeinsamen Netz: Eckenbereiche des heilen Hauses und der Ruine */
interface Platz { spot: HouseSpot; tile: number; y: number; a: number; heil: number; ruine: number; mast: [number, number, number]; tuer: [number, number]; kaputt: boolean; russ: number; da: boolean; /** Einsturz: vergangene Sekunden, -1 = keiner; live: zuletzt gesehen */ sturz: number; live: number }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
/** So lange stürzt ein Haus ein, in Sekunden */
const STURZ = 1.3;
const ort = (s: { x: number; z: number }) => `${s.x},${s.z}`;

/** Mast mit wehendem Tuch, 1 = Volksfarbe */
export function fahne(hoch: number, w: number, h: number): Geo {
  const g = new Geo(), t = new Geo(), tuch = fl('#ffffff', 'glatt', 0, 1), n = 5;
  g.add(cyl(0.035, 0.06, hoch, 5), fl('#4a4640', 'glatt'), 0, hoch / 2, 0); g.add(box(0.14, 0.14, 0.14, 0), fl('#b8a878', 'glatt'), 0, hoch + 0.05, 0);
  for (let i = 0; i < n; i++) t.add(new THREE.PlaneGeometry(w / n, h), { ...tuch, c: i === 1 ? '#fff6e0' : '#ffffff', team: i === 1 ? 0.25 : 1 }, ((i + 0.5) * w) / n, hoch - h / 2 - 0.08, 0);
  return g.merge(t, 0, 0, 0, 0, 0, STOFF);
}
/** Stellung an der Haustür: zwei Reihen Säcke, davor ein Tuch in Volksfarbe */
function stellung(): Geo {
  const g = new Geo(), sack = [fl('#a48a5c', 'glatt'), fl('#8f774e', 'glatt')];
  for (const s of [-1, 1]) for (let y = 0; y < 3; y++) for (let i = 0; i < 3 - (y >> 1); i++) g.add(box(0.46, 0.21, 0.28, 0.07), sack[(i + y) & 1]!, s * (0.62 + i * 0.36 + (y & 1) * 0.1), 0.1 + y * 0.19, 0.5 - i * 0.12, 0, s * 0.35, 0);
  for (const s of [-1, 1]) g.add(box(0.5, 0.42, 0.03, 0), fl('#ffffff', 'glatt', 0, 1), s * 0.95, 0.42, 0.64, -0.12, s * 0.35);
  return g;
}

/** Neutrale Häuser und alles, was zum Ort gehört: ein Netz für alle, die Indexliste enthält nur, was in Sicht ist */
export class Stadt {
  readonly group = new THREE.Group();
  private readonly platz: Platz[] = [];
  private readonly nach = new Map<string, Platz>();
  private netz: THREE.Mesh | null = null;
  private schein: THREE.Mesh | null = null;
  private idx!: Uint32Array;
  private russ!: Uint8Array;
  private besetzt: Batch[] = [];
  private mats: THREE.Material[] = [];
  private neu = true;
  /** Ecken der einstürzenden Häuser, wie sie vorher standen */
  private readonly alt = new Map<Platz, Float32Array>();

  constructor(map: GameMap, private readonly sh: Shared, state: GameState) {
    if (!map.houses.length) return;
    const teile: THREE.BufferGeometry[] = [], licht: [number, number][] = [];
    let n = 0;
    // Karten sind gespiegelt: Haus und Gegenstück teilen Saat und Bauart
    const arten = new Map<number, number>();
    for (const s of map.houses) {
      if (!arten.has(s.seed)) arten.set(s.seed, arten.size);
      const b = baueHaus(map.kind, s, arten.get(s.seed)!); let y = -1e9;
      for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) y = Math.max(y, heightAt(map, s.x + (i * s.w) / 2, s.z + (j * s.d) / 2));
      const p: Platz = { spot: s, tile: tileIndex(map, s.x, s.z), y: y + 0.02, a: n, heil: b.heil.ecken, ruine: b.ruine.ecken, mast: b.mast, tuer: b.tuer, kaputt: false, russ: 0, da: false, sturz: -1, live: -9 };
      teile.push(b.heil.build(0.3), b.ruine.build(0.45)); n += p.heil + p.ruine;
      this.platz.push(p); this.nach.set(ort(s), p);
      for (const [x, z] of b.licht) licht.push([s.x + x, s.z + z]);
    }
    // Zusammenfassen, dabei Normalen und Farben auf ein Byte je Kanal (Farbe als Wurzel, der Shader quadriert)
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Uint8Array(n * 4), mask = new Uint8Array(n * 4); this.russ = new Uint8Array(n * 4); this.idx = new Uint32Array(n);
    let o = 0;
    teile.forEach((g, k) => {
      const p = this.platz[k >> 1]!, a = g.getAttribute('position').array, b = g.getAttribute('normal').array, c = g.getAttribute('color').array, m = g.getAttribute('aMask').array;
      for (let i = 0; i < a.length / 3; i++, o++) {
        pos[o * 3] = a[i * 3]! + p.spot.x; pos[o * 3 + 1] = a[i * 3 + 1]! + p.y; pos[o * 3 + 2] = a[i * 3 + 2]! + p.spot.z;
        for (let q = 0; q < 3; q++) { nor[o * 4 + q] = Math.round(b[i * 3 + q]! * 127); col[o * 4 + q] = Math.round(Math.sqrt(Math.min(Math.max(c[i * 3 + q]!, 0), 1)) * 255); }
        for (let q = 0; q < 4; q++) mask[o * 4 + q] = m[i * 4 + q]!;
        if (k & 1) this.russ[o * 4] = 150;
      }
      g.dispose();
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
    g.setAttribute('aMask', new THREE.BufferAttribute(mask, 4, true)); g.setAttribute('aRuss', new THREE.BufferAttribute(this.russ, 4, true).setUsage(THREE.DynamicDrawUsage));
    for (let i = 3; i < col.length; i += 4) col[i] = 255;
    g.setIndex(new THREE.BufferAttribute(this.idx, 1).setUsage(THREE.DynamicDrawUsage)); g.setDrawRange(0, 0);
    const mat = hausMaterial(sh, 'haus'), inst = hausMaterial(sh, 'instanz'), sm = scheinMaterial(sh); this.mats = [mat, inst, sm];
    this.netz = new THREE.Mesh(g, mat); this.netz.frustumCulled = false; this.netz.castShadow = this.netz.receiveShadow = true; this.netz.matrixAutoUpdate = false;
    this.besetzt = [new Batch(fahne(2.7, 1.7, 1.05).build(0), inst, this.platz.length), new Batch(stellung().build(0.3), inst, this.platz.length)];
    this.schein = new THREE.Mesh(this.kegel(map, licht), sm); this.schein.frustumCulled = false; this.schein.matrixAutoUpdate = false; this.schein.renderOrder = 2; this.schein.visible = false;
    this.group.add(this.netz, this.schein, ...this.besetzt.map((b) => b.mesh));
    this.farben(state);
  }
  private tint: number[][] = [];
  private farben(state: GameState): void { this.tint = state.factions.map((f) => { const c = new THREE.Color(FACTIONS[f].color); return [Math.min(c.r, 0.98), c.g, c.b]; }); }

  /** Lichtflecken der Laternen, dem Gelände angeschmiegt */
  private kegel(map: GameMap, licht: [number, number][]): THREE.BufferGeometry {
    const pos: number[] = [], k: number[] = [], R = [0, 1.1, 2.9], N = 10;
    const ecke = (x: number, z: number, r: number, i: number) => { const w = (i / N) * 6.2832, a = x + Math.sin(w) * R[r]!, b = z + Math.cos(w) * R[r]!; pos.push(a, heightAt(map, a, b) + 0.07, b); k.push(1 - R[r]! / 2.9); };
    for (const [x, z] of licht) for (let i = 0; i < N; i++) {
      ecke(x, z, 0, i); ecke(x, z, 1, i); ecke(x, z, 1, i + 1);
      ecke(x, z, 1, i); ecke(x, z, 2, i); ecke(x, z, 2, i + 1); ecke(x, z, 1, i); ecke(x, z, 2, i + 1); ecke(x, z, 1, i + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1));
    return g;
  }

  /** Das heile Haus sackt schräg in sich zusammen, darunter steht schon die Ruine. Danach liegen seine Ecken wieder am alten Platz, werden aber nicht mehr gezeichnet. */
  private stuerzt(p: Platz, dt: number): void {
    const at = this.netz!.geometry.getAttribute('position') as THREE.BufferAttribute, a = at.array as Float32Array, von = p.a * 3, n = p.heil * 3;
    let o = this.alt.get(p); if (!o) { o = a.slice(von, von + n); this.alt.set(p, o); }
    p.sturz += dt;
    const f = Math.min(p.sturz / STURZ, 1);
    if (f >= 1) { a.set(o, von); this.alt.delete(p); p.sturz = -1; this.neu = true; }
    else {
      const k = f * f, neig = (p.spot.x + p.spot.z) % 2 < 1 ? 1 : -1;
      for (let i = 0; i < n; i += 3) {
        // jede Ecke fällt etwas anders: die Wände reißen auf, das Dach sackt zuerst durch
        const x = o[i]!, y = o[i + 1]! - p.y, z = o[i + 2]!, w = Math.sin(x * 2.3 + z * 1.7) * 0.5 + 0.5;
        const h = Math.max(y, 0);
        a[von + i] = x + neig * h * k * 0.35 + (x - p.spot.x) * k * 0.12 * w; a[von + i + 1] = p.y + y - h * Math.min(k * (0.95 + 0.35 * w), 1) - k * 0.4; a[von + i + 2] = z + h * k * 0.16 * (w - 0.3);
      }
    }
    at.addUpdateRange(von, n); at.needsUpdate = true;
  }

  draw(state: GameState, dt: number, time: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    if (!this.netz) return;
    this.schein!.visible = this.sh.uFenster.value > 0.3;
    // Wer außerhalb des Bildes steht, kann noch Schatten hineinwerfen: zur Sonne hin großzügiger
    const f = Math.min(13 / Math.max(SUN.y, 0.25), 34), sx = SUN.x * f, sz = SUN.z * f;
    const x0 = vx0 - 5 + Math.min(sx, 0), x1 = vx1 + 5 + Math.max(sx, 0), z0 = vz0 - 5 + Math.min(sz, 0), z1 = vz1 + 9 + Math.max(sz, 0);
    for (const p of this.platz) { const da = p.spot.x > x0 && p.spot.x < x1 && p.spot.z > z0 && p.spot.z < z1; if (da !== p.da) { p.da = da; this.neu = true; } }
    for (const h of state.houses.values()) {
      const p = this.nach.get(ort(h)); if (!p) continue;
      const sicht = state.fog[p.tile] === 2 || h.side === ich;
      if (!sicht) continue; // Schaden, Ruine und Besitzer bleiben so, wie man sie zuletzt gesehen hat
      if (h.ruine !== p.kaputt) { p.kaputt = h.ruine; this.neu = true; if (h.ruine && p.da && time - p.live < 0.5) p.sturz = 0; }
      p.live = time;
      const r = Math.round(Math.min(Math.max(1 - h.hp / h.maxHp, 0), 1) * 8) * 24;
      if (r !== p.russ && !h.ruine) {
        p.russ = r; for (let i = p.a; i < p.a + p.heil; i++) this.russ[i * 4] = r;
        const a = this.netz.geometry.getAttribute('aRuss') as THREE.BufferAttribute; a.addUpdateRange(p.a * 4, p.heil * 4); a.needsUpdate = true;
      }
      if (h.side === null || h.ruine || !p.da) continue;
      const t = this.tint[h.side]!;
      this.besetzt[0]!.push(M.compose(P.set(h.x + p.mast[0], p.y + p.mast[1] - 0.1, h.z + p.mast[2]), Q.setFromAxisAngle(UP, 0.35 + 0.2 * Math.sin(time * 0.5 + h.x)), S), t, 1);
      this.besetzt[1]!.push(M.compose(P.set(h.x + p.tuer[0], p.y, h.z + p.tuer[1]), Q.identity(), S), t, 1);
    }
    for (const b of this.besetzt) b.flush();
    for (const p of this.platz) if (p.sturz >= 0) this.stuerzt(p, dt);
    if (!this.neu) return;
    this.neu = false; let n = 0;
    for (const p of this.platz) if (p.da) { const a = p.kaputt && p.sturz < 0 ? p.a + p.heil : p.a, e = p.kaputt ? p.a + p.heil + p.ruine : a + p.heil; for (let i = a; i < e; i++) this.idx[n++] = i; }
    const g = this.netz.geometry, ix = g.index!; g.setDrawRange(0, n); ix.clearUpdateRanges(); ix.addUpdateRange(0, n); ix.needsUpdate = n > 0; this.netz.visible = n > 0;
  }

  dispose(): void {
    this.netz?.geometry.dispose(); this.schein?.geometry.dispose();
    for (const b of this.besetzt) b.dispose();
    for (const m of this.mats) m.dispose();
  }
}
