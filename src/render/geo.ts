import * as THREE from 'three';
import { SCHEINWERFER } from './scheinwerfer';

/** Oberfläche eines Bauteils; team/glow/metal/lack landen als Maske im Vertex. lack = Tarnlack mit Flecken und Staub, wand = Hauswand; beide färbt der Shader je Volk um. */
export interface Mat { c: string; team?: number; glow?: number; metal?: number; flat?: boolean; lack?: boolean; wand?: boolean; /** Glas eines Scheinwerfers: leuchtet nur, wenn das Fahrzeug Licht an hat */ schein?: boolean }

const M4 = new THREE.Matrix4(), N3 = new THREE.Matrix3(), Q = new THREE.Quaternion();
const EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

/** Sammelt Grundkörper zu einer einzigen, unindizierten Geometrie mit Farbe und Maske. */
export class Geo {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private mask: number[] = [];
  private bones: number[] = [];
  /** Erste Ecke und Größe jedes Körpers, für die vereinfachte Darstellung aus der Ferne */
  private koerper: { ab: number; mass: number }[] = [];
  /** Gelenk, an dem die nächsten Körper hängen (nur Soldaten): 0 Becken, 1/2 linkes, 3/4 rechtes Bein, 5 Oberkörper, 6 Arme mit Waffe */
  bone = -1;

  get ecken(): number { return this.pos.length / 3; }

  add(g: THREE.BufferGeometry, m: Mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): this {
    M4.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), S.set(sx, sy, sz));
    return this.addM(g, m, M4);
  }

  /** Rohr/Balken zwischen zwei Punkten */
  beam(m: Mat, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, r2 = r, seg = 6, open = false): this {
    A.set(ax, ay, az); B.set(bx, by, bz); D.subVectors(B, A);
    const len = D.length();
    Q.setFromUnitVectors(UP, D.multiplyScalar(1 / len));
    M4.compose(P.addVectors(A, B).multiplyScalar(0.5), Q, S.set(1, 1, 1));
    return this.addM(cyl(r2, r, len, seg, open), m, M4);
  }

  /** neuen Körper ab dieser Ecke mit seiner Größe vermerken */
  private merk(ab: number): void {
    // Maß: Mittel aus größter und mittlerer Kante, dünne lange Teile zählen so nicht als groß
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = ab * 3; i < this.pos.length; i++) { const v = this.pos[i]!, a = i % 3; if (v < lo[a]!) lo[a] = v; if (v > hi[a]!) hi[a] = v; }
    const kante = [0, 1, 2].map((a) => hi[a]! - lo[a]!).sort((a, b) => b - a);
    this.koerper.push({ ab, mass: Math.sqrt(kante[0]! * kante[1]!) });
  }

  private addM(g: THREE.BufferGeometry, m: Mat, mat: THREE.Matrix4): this {
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), idx = g.index;
    const count = idx ? idx.count : p.count;
    const flip = mat.determinant() < 0;
    N3.getNormalMatrix(mat);
    C.set(m.c);
    const ab = this.pos.length / 3;
    for (let t = 0; t < count; t += 3) {
      // entartete Dreiecke (Fase 0, Kegelspitzen) gar nicht erst mitschleppen
      A.fromBufferAttribute(p, idx ? idx.getX(t) : t); B.fromBufferAttribute(p, idx ? idx.getX(t + 1) : t + 1); D.fromBufferAttribute(p, idx ? idx.getX(t + 2) : t + 2);
      if (B.sub(A).cross(D.sub(A)).lengthSq() < 1e-12) continue;
      const start = this.pos.length;
      for (let k = 0; k < 3; k++) {
        const kk = flip ? 2 - k : k;
        const i = idx ? idx.getX(t + kk) : t + kk;
        A.fromBufferAttribute(p, i).applyMatrix4(mat);
        this.pos.push(A.x, A.y, A.z);
        B.fromBufferAttribute(n, i).applyMatrix3(N3).normalize();
        this.nor.push(B.x, B.y, B.z);
        this.col.push(C.r, C.g, C.b);
        this.mask.push(m.team ?? 0, m.glow ?? 0, m.metal ?? 0.25, m.schein ? SCHEINWERFER : m.wand ? 0.09 : m.lack ? 0.05 : 0);
        if (this.bone >= 0) this.bones.push(this.bone);
      }
      if (m.flat) {
        const q = this.pos;
        A.set(q[start + 3]! - q[start]!, q[start + 4]! - q[start + 1]!, q[start + 5]! - q[start + 2]!);
        B.set(q[start + 6]! - q[start]!, q[start + 7]! - q[start + 1]!, q[start + 8]! - q[start + 2]!);
        A.cross(B).normalize();
        for (let k = 0; k < 3; k++) { this.nor[start + k * 3] = A.x; this.nor[start + k * 3 + 1] = A.y; this.nor[start + k * 3 + 2] = A.z; }
      }
    }
    g.dispose();
    this.merk(ab);
    return this;
  }

  /** fertigen Baukasten an anderer Stelle einsetzen, erst um x, dann um y gedreht; gelenk = GELENK-Kennung aus materials.ts, das Teil lässt sich dann je Instanz drehen */
  merge(o: Geo, x: number, y: number, z: number, rx = 0, ry = 0, gelenk = 0): this {
    M4.compose(P.set(x, y, z), Q.setFromEuler(EU.set(rx, ry, 0, 'YXZ')), S.set(1, 1, 1)); EU.order = 'XYZ'; N3.getNormalMatrix(M4);
    const anfang = this.pos.length / 3;
    for (let i = 0; i < o.pos.length; i += 3) { A.set(o.pos[i]!, o.pos[i + 1]!, o.pos[i + 2]!).applyMatrix4(M4); this.pos.push(A.x, A.y, A.z); B.set(o.nor[i]!, o.nor[i + 1]!, o.nor[i + 2]!).applyMatrix3(N3); this.nor.push(B.x, B.y, B.z); }
    for (const k of o.koerper) this.koerper.push({ ab: anfang + k.ab, mass: k.mass });
    for (const v of o.col) this.col.push(v); o.mask.forEach((v, i) => this.mask.push(gelenk && i % 4 === 3 ? gelenk : v));
    return this;
  }

  /** Kettenband entlang eines geschlossenen Profils (z, y) gegen den Uhrzeigersinn; der Lauf 0.2..1 landet in der Maske und wird im Shader gescrollt */
  belt(m: Mat, pts: [number, number][], half: number): this {
    C.set(m.c);
    const anfang = this.pos.length / 3;
    let full = 0, at = 0;
    const len = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]!, l = Math.hypot(q[0] - p[0], q[1] - p[1]); full += l; return l; });
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length]!, nz = (q[1] - p[1]) / len[i]!, ny = -(q[0] - p[0]) / len[i]!;
      const u0 = 0.2 + (0.8 * at) / full, u1 = 0.2 + (0.8 * (at += len[i]!)) / full;
      for (const [x, e, u] of [[-half, p, u0], [half, p, u0], [half, q, u1], [-half, p, u0], [half, q, u1], [-half, q, u1]] as [number, [number, number], number][]) {
        this.pos.push(x, e[1], e[0]); this.nor.push(0, ny, nz); this.col.push(C.r, C.g, C.b); this.mask.push(0, 0, m.metal ?? 0.25, u);
      }
    });
    this.merk(anfang);
    return this;
  }

  /** ao: untere Bereiche und Unterseiten abdunkeln */
  build(ao = 0.35): THREE.BufferGeometry {
    let lo = Infinity, hi = -Infinity;
    for (let i = 1; i < this.pos.length; i += 3) { lo = Math.min(lo, this.pos[i]!); hi = Math.max(hi, this.pos[i]!); }
    lo = Math.max(lo, -0.2);
    const span = Math.min(hi - lo, 4) || 1;
    for (let i = 0; i < this.pos.length; i += 3) {
      const t = Math.min(Math.max((this.pos[i + 1]! - lo) / (span * 0.7), 0), 1);
      const down = Math.max(-this.nor[i + 1]!, 0);
      const f = (1 - ao * (1 - t) * (1 - t)) * (1 - 0.35 * down);
      this.col[i]! *= f; this.col[i + 1]! *= f; this.col[i + 2]! *= f;
    }
    // Große Körper zuerst: aus der Ferne genügt es, nur den Anfang zu zeichnen
    const teile = this.koerper.map((k, i) => ({ ab: k.ab, bis: this.koerper[i + 1]?.ab ?? this.pos.length / 3, mass: k.mass })).sort((a, b) => b.mass - a.mass);
    const ordne = (q: number[], n: number): number[] => { const out: number[] = []; for (const t of teile) for (let i = t.ab * n; i < t.bis * n; i++) out.push(q[i]!); return out; };
    this.pos = ordne(this.pos, 3); this.nor = ordne(this.nor, 3); this.col = ordne(this.col, 3); this.mask = ordne(this.mask, 4);
    if (this.bones.length) this.bones = ordne(this.bones, 1);
    let summe = 0;
    const stufen = teile.map((t) => ({ mass: t.mass, bis: (summe += t.bis - t.ab) }));
    const g = new THREE.BufferGeometry();
    g.userData.stufen = stufen;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aMask', new THREE.BufferAttribute(new Uint8Array(this.mask.map((v) => Math.round(v * 255))), 4, true));
    if (this.bones.length) g.setAttribute('aBone', new THREE.Float32BufferAttribute(this.bones, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Quader mit gefasten Kanten; tx/tz verjüngen die Oberseite. */
export function box(w: number, h: number, d: number, b = 0.08, tx = 1, tz = tx): THREE.BufferGeometry {
  b = Math.min(b, w * 0.45, h * 0.45, d * 0.45);
  const x = w / 2, y = h / 2, z = d / 2;
  const v = (sx: number, sy: number, sz: number, ax: number): [number, number, number] =>
    [sx * (ax === 0 ? x : x - b), sy * (ax === 1 ? y : y - b), sz * (ax === 2 ? z : z - b)];
  const pos: number[] = [];
  const tri = (p: number[], q: number[], r: number[]) => {
    const nx = (q[1]! - p[1]!) * (r[2]! - p[2]!) - (q[2]! - p[2]!) * (r[1]! - p[1]!);
    const ny = (q[2]! - p[2]!) * (r[0]! - p[0]!) - (q[0]! - p[0]!) * (r[2]! - p[2]!);
    const nz = (q[0]! - p[0]!) * (r[1]! - p[1]!) - (q[1]! - p[1]!) * (r[0]! - p[0]!);
    const out = nx * (p[0]! + q[0]! + r[0]!) + ny * (p[1]! + q[1]! + r[1]!) + nz * (p[2]! + q[2]! + r[2]!) >= 0;
    pos.push(...p, ...(out ? q : r), ...(out ? r : q));
  };
  const quad = (p: number[], q: number[], r: number[], s: number[]) => { tri(p, q, r); tri(p, r, s); };
  const at = (ax: number, s: number, u: number, w2: number, f: number) => {
    const c = [0, 0, 0]; c[ax] = s; c[(ax + 1) % 3] = u; c[(ax + 2) % 3] = w2;
    return v(c[0]!, c[1]!, c[2]!, f);
  };
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
    quad(at(ax, s, -1, -1, ax), at(ax, s, 1, -1, ax), at(ax, s, 1, 1, ax), at(ax, s, -1, 1, ax));
    const o = (ax + 1) % 3; // Kante zwischen Achse ax und o, läuft entlang der dritten
    for (const u of [-1, 1]) quad(at(ax, s, u, -1, ax), at(ax, s, u, 1, ax), at(ax, s, u, 1, o), at(ax, s, u, -1, o));
  }
  for (const a of [-1, 1]) for (const e of [-1, 1]) for (const f of [-1, 1]) tri(v(a, e, f, 0), v(a, e, f, 1), v(a, e, f, 2));
  for (let i = 0; i < pos.length; i += 3) {
    const t = pos[i + 1]! / h + 0.5;
    pos[i]! *= 1 + (tx - 1) * t; pos[i + 2]! *= 1 + (tz - 1) * t;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export const cyl = (rt: number, rb: number, h: number, seg = 10, open = false) => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
export const ball = (r: number, w = 12, h = 8, ph = Math.PI) => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, ph);
export const torus = (r: number, t: number, seg = 16, arc = Math.PI * 2, side = 5) => new THREE.TorusGeometry(r, t, side, seg, arc);
export const lathe = (pts: [number, number][], seg = 12) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

/** kleiner deterministischer Zufall */
export function rng(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
