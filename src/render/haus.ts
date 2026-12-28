import * as THREE from 'three';
import type { HouseSpot, MapKind } from '../shared/types';
import { Geo, ball, box, cyl, rng, type Mat } from './geo';
import { fl } from './hausmaterial';

/** Höhe einer Etage in Metern */
export const ETAGE = 2.2;
/** Fertiges Haus in eigenen Koordinaten, Boden bei y = 0, Front nach +z */
export interface Bau { heil: Geo; ruine: Geo; /** Fahnenplatz auf dem Dach */ mast: [number, number, number]; /** Haustür */ tuer: [number, number]; /** Laternen */ licht: [number, number][] }

type Zufall = () => number;
const PI = Math.PI;
const GLAS = (z: number): Mat => fl('#26323a', 'glas', z);
const LAMPE = fl('#e8c890', 'lampe'), EISEN = fl('#2b2c2e', 'glatt'), DUNKEL = fl('#17120f', 'glatt'), BALKEN = fl('#4a3222', 'holz'), KISTE = fl('#8a6a42', 'holz');
/** Graue Dächer sind aus Schiefer, rote aus Pfannen */
const ziegeldach = (c: string): Mat => fl(c, new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }).s > 0.2 ? 'pfannen' : 'schiefer');
const RINNE = fl('#6f7472', 'stahl');
const wahl = <T>(r: Zufall, a: readonly T[]): T => a[Math.floor(r() * a.length) % a.length]!;

/** Dreieck in der xy-Ebene, Blick nach +z */
function giebel(w: number, h: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, 0, h, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  return g;
}

/** Baukasten mit Bezug auf einen Baukörper: Wände, Öffnungen, Dächer */
class Kasten {
  constructor(readonly g: Geo, public w: number, public d: number, public cx = 0, public cz = 0) {}
  /** Quader, y = Unterkante, ohne Fasen */
  k(m: Mat, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, tx = 1, tz = tx): void { this.g.add(box(w, h, d, 0, tx, tz), m, x, y + h / 2, z, 0, ry); }
  /** Rechteck auf einer Wand: Seite 0 vorn, 1 rechts, 2 hinten, 3 links; u = Versatz entlang der Wand, y = Unterkante */
  wand(m: Mat, s: number, u: number, y: number, w: number, h: number, vor = 0.02): void {
    const a = (s * PI) / 2, r = (s % 2 ? this.w : this.d) / 2 + vor;
    this.g.add(new THREE.PlaneGeometry(w, h), m, this.cx + Math.sin(a) * r + Math.cos(a) * u, y + h / 2, this.cz + Math.cos(a) * r - Math.sin(a) * u, 0, a);
  }
  /** Leiste vor der Vorderwand: vor ihr stehen vier sichtbare Seiten, die Rückseite fehlt */
  leiste(m: Mat, x: number, y: number, w: number, h: number, vor: number): void {
    const g = new THREE.BufferGeometry(), a = w / 2, b = h / 2, p: number[] = [], f = (...e: number[][]) => { for (const i of [0, 1, 2, 0, 2, 3]) p.push(...e[i]!); };
    f([-a, -b, vor], [a, -b, vor], [a, b, vor], [-a, b, vor]); f([-a, b, vor], [a, b, vor], [a, b, 0], [-a, b, 0]); f([-a, -b, 0], [a, -b, 0], [a, -b, vor], [-a, -b, vor]);
    f([a, -b, vor], [a, -b, 0], [a, b, 0], [a, b, vor]); f([-a, -b, 0], [-a, -b, vor], [-a, b, vor], [-a, b, 0]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); this.g.add(g, m, this.cx + x, y + b, this.cz + this.d / 2);
  }
  /** Fenster mit Rahmen; vorn mit tiefer Laibung, Bank, Sturz und Sprossen */
  fenster(r: Zufall, rahmen: Mat, s: number, u: number, y: number, w = 0.62, h = 1.05, laden?: Mat): void {
    const z = r();
    if (s) { this.wand(rahmen, s, u, y - 0.08, w + 0.2, h + 0.17); this.wand(GLAS(z), s, u, y, w, h, 0.035); this.wand(rahmen, s, u, y, 0.05, h, 0.05); this.wand(rahmen, s, u, y + h * 0.62, w, 0.05, 0.05); return; }
    this.wand(GLAS(z), 0, u, y, w, h, 0.012); this.leiste(rahmen, u, y, 0.05, h, 0.035); this.leiste(rahmen, u, y + h * 0.64, w, 0.045, 0.035);
    for (const k of [-1, 1]) this.leiste(rahmen, u + k * (w / 2 + 0.05), y, 0.1, h, 0.11);
    this.leiste(rahmen, u, y + h, w + 0.28, 0.12, 0.14); this.leiste(rahmen, u, y - 0.1, w + 0.34, 0.1, 0.2);
    if (laden) for (const k of [-1, 1]) this.leiste(laden, u + k * (w / 2 + 0.26), y - 0.04, 0.3, h + 0.1, 0.07);
  }
  /** Fensterreihen auf allen Seiten; vorn n Achsen */
  reihen(r: Zufall, rahmen: Mat, ab: number, bis: number, n: number, hoch = 0, laden?: Mat, eh = ETAGE): void {
    const m = Math.max(1, Math.round(this.d / 2));
    for (let e = ab; e < bis; e++) {
      const y = hoch + e * eh + 0.7;
      for (let i = 0; i < n; i++) this.fenster(r, rahmen, 0, ((i + 0.5) / n - 0.5) * this.w * 0.94, y, 0.62, 1.05, laden);
      for (const s of [1, 3]) for (let i = 0; i < m; i++) if (r() < 0.85) this.fenster(r, rahmen, s, ((i + 0.5) / m - 0.5) * this.d * 0.9, y);
      if (e % 2 === 0) this.fenster(r, rahmen, 2, 0, y);
    }
  }
  tuer(m: Mat, u: number, rahmen: Mat, hoch = 1.65, w = 0.85): void {
    this.wand(m, 0, u, 0.04, w, hoch, 0.015); this.leiste(rahmen, u, hoch + 0.04, w + 0.3, 0.14, 0.14); for (const k of [-1, 1]) this.leiste(rahmen, u + k * (w / 2 + 0.06), 0, 0.12, hoch + 0.04, 0.12);
    for (const k of [-1, 1]) for (const [y, h] of [[0.2, 0.55], [0.9, 0.55]] as const) this.leiste(m, u + k * w * 0.22, y, w * 0.3, h, 0.045);
    this.k(fl('#8d857a', 'stein'), w + 0.5, 0.16, 0.34, this.cx + u, 0, this.cz + this.d / 2 + 0.17);
  }
  /** Satteldach samt Giebeln; First entlang x oder z */
  sattel(dach: Mat, wand: Mat, y: number, h: number, first: 'x' | 'z', ueber = 0.22, dicke = 0.14): void {
    const laengs = first === 'x' ? this.w : this.d, quer = (first === 'x' ? this.d : this.w) / 2, a = Math.atan2(h, quer), l = (quer + ueber) / Math.cos(a), ab = ueber * Math.tan(a), my = y + (h - ab) / 2 + dicke * 0.5, mq = (quer + ueber) / 2;
    for (const s of [-1, 1]) {
      if (first === 'x') this.g.add(box(laengs + 0.36, dicke, l + 0.05, 0), dach, this.cx, my, this.cz + s * mq, s * a);
      else this.g.add(box(l + 0.05, dicke, laengs + 0.36, 0), dach, this.cx + s * mq, my, this.cz, 0, 0, -s * a);
      this.g.add(giebel(quer * 2, h), wand, this.cx + (first === 'x' ? (s * laengs) / 2 : 0), y, this.cz + (first === 'x' ? 0 : (s * laengs) / 2), 0, first === 'x' ? (s * PI) / 2 : s > 0 ? 0 : PI);
    }
    // Regenrinne an der Traufe, Stirnbretter am Giebel
    for (const s of [-1, 1]) {
      const rq = quer + ueber + 0.05, ry = y - ab - 0.02, rl = (laengs + 0.36) / 2;
      if (first === 'x') this.g.beam(RINNE, this.cx - rl, ry, this.cz + s * rq, this.cx + rl, ry, this.cz + s * rq, 0.07, 0.07, 6); else this.g.beam(RINNE, this.cx + s * rq, ry, this.cz - rl, this.cx + s * rq, ry, this.cz + rl, 0.07, 0.07, 6);
      for (const e of [-1, 1]) { const o = e * (rl + 0.02); if (first === 'x') this.g.beam(BALKEN, this.cx + o, y - ab, this.cz + s * (quer + ueber), this.cx + o, y + h, this.cz, 0.09, 0.09, 4); else this.g.beam(BALKEN, this.cx + s * (quer + ueber), y - ab, this.cz + o, this.cx, y + h, this.cz + o, 0.09, 0.09, 4); }
    }
    this.k({ ...dach, c: dach.metal === fl('', 'pfannen').metal ? '#6e3f30' : '#3f4246', metal: 0 }, first === 'x' ? laengs + 0.4 : 0.2, 0.12, first === 'x' ? 0.2 : laengs + 0.4, this.cx, y + h + 0.06, this.cz);
  }
  /** Flachdach mit Brüstung */
  flach(m: Mat, belag: Mat, y: number, h = 0.42, dick = 0.2, ueber = 0.08): void {
    const w = this.w + ueber * 2, d = this.d + ueber * 2;
    this.k(belag, this.w, 0.1, this.d, this.cx, y, this.cz);
    for (const s of [-1, 1]) { this.k(m, w, h, dick, this.cx, y, this.cz + s * (d - dick) / 2); this.k(m, dick, h, d - dick * 2, this.cx + s * (w - dick) / 2, y, this.cz); }
  }
  schlot(m: Mat, x: number, y: number, z: number, h: number, w = 0.42): void { this.k(m, w, h, w, x, y, z); this.k(EISEN, w + 0.12, 0.1, w + 0.12, x, y + h, z); this.k(fl('#7a4b38', 'glatt'), w * 0.5, 0.26, w * 0.5, x, y + h + 0.1, z); }
  /** Dachgaube nach vorn, y = Unterkante des Fensters, z = Vorderseite */
  gaube(r: Zufall, wand: Mat, dach: Mat, x: number, y: number, z: number, tief: number): void {
    this.k(wand, 0.95, 0.85, tief, x, y, z - tief / 2); this.k(dach, 1.2, 0.12, tief + 0.25, x, y + 0.85, z - tief / 2 + 0.06);
    this.g.add(new THREE.PlaneGeometry(0.6, 0.6), GLAS(r()), x, y + 0.44, z + 0.02);
  }
  markise(m: Mat, u: number, y: number, w: number, aus = 0.75): void { this.g.add(box(w, 0.06, aus, 0), m, this.cx + u, y, this.cz + this.d / 2 + aus * 0.44, 0.42); this.k(m, w, 0.18, 0.04, this.cx + u, y - 0.33, this.cz + this.d / 2 + aus * 0.89); }
  balkon(u: number, y: number, platte: Mat, gelaender: Mat, w = 1.5): void {
    const x = this.cx + u, z = this.cz + this.d / 2;
    this.k(platte, w, 0.12, 0.6, x, y, z + 0.3); this.k(gelaender, w, 0.07, 0.06, x, y + 0.72, z + 0.56); this.k(gelaender, w, 0.4, 0.03, x, y + 0.16, z + 0.56);
    for (const s of [-1, 1]) this.k(gelaender, 0.05, 0.72, 0.56, x + (s * w) / 2, y + 0.06, z + 0.28);
  }
  /** Quader an den vier Hausecken, abwechselnd lang und kurz */
  ecksteine(m: Mat, y: number, h: number): void {
    const n = Math.round(h / 0.46); for (const x of [-1, 1]) for (let i = 0; i < n; i++) { const l = i % 2 ? 0.34 : 0.52; this.k(m, l, h / n - 0.04, 0.36, this.cx + x * (this.w / 2 + 0.05 - l / 2), y + (i * h) / n, this.cz + this.d / 2 + 0.05 - 0.18); }
  }
  /** Fallrohr vorn an der Hausecke */
  rohr(u: number, h: number): void { const x = this.cx + u, z = this.cz + this.d / 2 + 0.09; this.g.beam(RINNE, x, 0.1, z, x, h, z, 0.05, 0.05, 6, true); for (let y = 0.8; y < h; y += 1.6) this.k(EISEN, 0.14, 0.05, 0.12, x, y, z - 0.02); }
  /** Wandlaterne mit Ausleger; liefert den Punkt darunter */
  laterne(u: number, y: number): [number, number] {
    const x = this.cx + u, z = this.cz + this.d / 2;
    this.k(EISEN, 0.05, 0.05, 0.5, x, y + 0.34, z + 0.25); this.k(LAMPE, 0.2, 0.26, 0.2, x, y, z + 0.44, 0, 1.25); this.k(EISEN, 0.3, 0.07, 0.3, x, y + 0.26, z + 0.44, 0, 0.5);
    return [x, z + 0.7];
  }
  kisten(r: Zufall, x: number, z: number): void { this.k(KISTE, 0.5, 0.42, 0.42, x, 0, z, r() * 0.4); if (r() < 0.6) this.k(fl('#6f5a3c', 'holz'), 0.36, 0.32, 0.34, x + 0.05, 0.42, z, r()); }
}

/** Zerschossen: Mauerstümpfe, Schutt, verkohlte Balken. Gleicher Grundriss, gleiche Wandfarbe wie das heile Haus. */
function ruine(r: Zufall, w: number, d: number, cz: number, h: number, wand: Mat, innen: Mat, decke: boolean): Geo {
  const g = new Geo(), b = new Kasten(g, w, d, 0, cz), T = 0.26;
  b.k(fl('#3a352f', 'glatt'), w - 0.1, 3.12, d - 0.1, 0, -3, cz);
  // Ecken bleiben am längsten stehen, die Front ist am stärksten getroffen
  const zug = (n: number, len: number, rest: number, setz: (u: number, l: number, hh: number) => void) => {
    let vor = -1;
    for (let i = 0; i < n; i++) { const ecke = Math.abs((i + 0.5) / n - 0.5) * 2; let hh = h * rest * (0.2 + 0.36 * ecke * ecke + 0.24 * r()); if (Math.abs(hh - vor) < 0.25) hh += 0.4; vor = hh; setz(((i + 0.5) / n - 0.5) * len, len / n, Math.max(hh, 0.35)); }
  };
  const n = Math.max(5, Math.round(w / 0.8)), m = Math.max(5, Math.round(d / 0.8));
  zug(n, w, 0.62, (u, l, hh) => { b.k(wand, l, hh, T, u, 0, cz + d / 2 - T / 2); if (hh > 1.9) b.wand(DUNKEL, 0, u, 0.75, l * 0.62, 1); if (hh > 4) b.wand(DUNKEL, 0, u, 2.95, l * 0.62, 0.95); });
  zug(n, w, 1, (u, l, hh) => { b.k(wand, l, hh, T, u, 0, cz - d / 2 + T / 2); if (hh > 1.9) g.add(new THREE.PlaneGeometry(l * 0.6, 1), DUNKEL, u, 1.25, cz - d / 2 + T + 0.02); if (hh > 4.1) g.add(new THREE.PlaneGeometry(l * 0.6, 1), DUNKEL, u, 3.45, cz - d / 2 + T + 0.02); });
  for (const s of [-1, 1]) zug(m, d - T * 2, s < 0 ? 0.95 : 0.7, (u, l, hh) => { b.k(wand, T, hh, l, s * (w / 2 - T / 2), 0, cz + u); if (hh > 2) b.wand(DUNKEL, s > 0 ? 1 : 3, s > 0 ? -u : u, 0.75, l * 0.6, 1); });
  if (decke) g.add(box(w * 0.55, 0.16, d * 0.5, 0), fl('#6f675c', 'schotter'), -w * 0.2, ETAGE * 0.92, cz - d * 0.2, 0.12, 0, -0.16);
  // Schutt innen und ein Fächer vor der Front
  for (let i = 0; i < 4; i++) g.add(new THREE.IcosahedronGeometry(1, 0), i % 2 ? fl('#7a7064', 'schotter') : fl('#5a534b', 'schotter'), (r() - 0.5) * w * 0.55, 0.05, cz + (r() - 0.4) * d * 0.5, r(), r() * 3, 0, 0.8 + r() * 0.7, 0.45 + r() * 0.55, 0.8 + r() * 0.5);
  for (let i = 0; i < 9; i++) { const q = 0.2 + r() * 0.4; g.add(box(q * 1.4, q * 0.7, q, 0), i % 3 ? wand : innen, (r() - 0.5) * w * 0.95, 0.12 + r() * 0.3, cz + d * (0.15 + 0.4 * r()), r(), r() * 3, r()); }
  const kohle = fl('#1c1714', 'holz');
  for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * w * 0.7, z = cz + (r() - 0.5) * d * 0.5; g.beam(kohle, x, 0.3, z, x + (r() - 0.5) * 2, Math.min(h * 0.55, 2) * (0.6 + r() * 0.7), z - r() * d * 0.4, 0.085, 0.085, 4); }
  return g;
}

/** Platz im Grundriss: vorn bleibt ein schmaler Streifen für Stufen, Markisen und Kram */
const koerper = (s: HouseSpot) => ({ w: s.w - 0.7, d: s.d - 1.15, cz: -0.2 });

function stadthaus(s: HouseSpot, r: Zufall, nr: number): Bau {
  const { w, d, cz } = koerper(s), g = new Geo(), b = new Kasten(g, w, d, 0, cz), E = Math.min(Math.max(Math.round(s.etagen), 1), 4), art = nr % 5;
  const ziegelhaus = art === 0 || art === 3, eg = 0.25, h = eg + E * ETAGE, n = Math.max(2, Math.round(w / 1.6));
  const wand = ziegelhaus ? fl(wahl(r, ['#8a5a45', '#7a4f3e', '#9a6f50', '#7c6353']), 'ziegel') : fl(wahl(r, ['#cdb88f', '#c39a72', '#a9ad9c', '#c7ab9b', '#d6ccb4', '#97a0a4', '#b9a262']), 'putz');
  const rahmen = fl(ziegelhaus ? '#cdc2ab' : wahl(r, ['#e4dccb', '#6b5a48', '#d8d2c4']), 'glatt'), sims = fl(ziegelhaus ? '#b8ab94' : '#ddd3bf', 'glatt');
  const dach = ziegeldach(wahl(r, ['#8a4c38', '#5a4f4c', '#97583a', '#555b61'])), laden = !ziegelhaus && r() < 0.6 ? fl(wahl(r, ['#4d6350', '#5b4a3c', '#54697a']), 'holz') : undefined;
  const geschaeft = E > 1 && r() < 0.75;
  b.k(fl('#6d675f', 'stein'), w + 0.1, 3 + eg, d + 0.1, 0, -3, cz);
  b.k(wand, w, h - eg, d, 0, eg, cz);
  let tu = (r() < 0.5 ? -1 : 1) * (w / 2 - 0.75);
  if (geschaeft) {
    // Laden: Schaufenster über die Breite, Tür am Rand, Schild und Markise
    const bw = w - 1.75, u = -Math.sign(tu) * 0.72, farbe = fl(wahl(r, ['#3d5548', '#5a4030', '#3e4c5c', '#6a5a34']), 'holz');
    b.wand(farbe, 0, 0, eg, w - 0.16, 1.85, 0.03); b.wand(GLAS(0), 0, u - bw / 4, 0.62, bw / 2 - 0.1, 1.2, 0.06); b.wand(GLAS(0), 0, u + bw / 4, 0.62, bw / 2 - 0.1, 1.2, 0.06);
    b.wand(farbe, 0, u, 1.42, bw - 0.1, 0.07, 0.075); for (const q of [-0.25, 0.25]) b.wand(farbe, 0, u + bw * q, 0.62, 0.06, 1.2, 0.075);
    b.k(farbe, w - 0.1, 0.36, 0.14, 0, 2.02, cz + d / 2 + 0.07); b.k(sims, (w - 0.8) * 0.6, 0.14, 0.04, u * 0.6, 2.13, cz + d / 2 + 0.16);
    b.tuer(fl('#4a3527', 'holz'), tu, rahmen);
    if (r() < 0.75) b.markise(fl(wahl(r, ['#4f7350', '#a8823a', '#55708c']), 'markise'), u, 2.02, bw + 0.2);
    // Auslage unter dem Schaufenster
    b.k(KISTE, bw * 0.7, 0.34, 0.36, u, 0, cz + d / 2 + 0.24); for (let i = 0; i < 3; i++) b.k(fl(['#a8622c', '#6f8440', '#b59a48'][i]!, 'glatt'), bw * 0.2, 0.12, 0.3, u + (i - 1) * bw * 0.23, 0.34, cz + d / 2 + 0.24);
  } else {
    b.tuer(fl(wahl(r, ['#5a3a26', '#3f5648', '#46566a']), 'holz'), tu, rahmen);
    for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * w * 0.94; if (Math.abs(u - tu) > 0.85) b.fenster(r, rahmen, 0, u, eg + 0.7, 0.62, 1.05, laden); }
    for (const q of [1, 3]) b.fenster(r, rahmen, q, 0, eg + 0.7);
    b.kisten(r, -Math.sign(tu) * (w / 2 - 0.4), cz + d / 2 + 0.28);
  }
  b.reihen(r, rahmen, 1, E, n, eg, laden);
  if (!ziegelhaus && nr % 2 === 0) b.ecksteine(sims, geschaeft ? eg + ETAGE : eg, h - eg - (geschaeft ? ETAGE : 0)); b.rohr(Math.sign(tu) * (w / 2 - 0.12), h);
  if (E > 1) b.k(sims, w + 0.12, 0.12, d + 0.12, 0, eg + ETAGE - 0.02, cz);
  let mast: [number, number, number];
  if (art === 0 || art === 1) { // Satteldach
    const f = art === 1 && w <= d + 0.6 ? 'z' : 'x', hh = (f === 'x' ? d : w) * 0.4;
    b.sattel(dach, wand, h, hh, f); b.k(sims, w + 0.16, 0.14, d + 0.16, 0, h - 0.12, cz);
    if (f === 'x') for (const u of w > 5 ? [-w * 0.28, w * 0.28] : [w * 0.18]) b.gaube(r, wand, dach, u, h + 0.25, cz + d / 2 - 0.35, 1.2);
    else b.fenster(r, rahmen, 0, 0, h + 0.3, 0.6, 0.75);
    b.schlot(fl('#7a5040', 'ziegel'), -w * 0.28, h + hh * 0.35, cz - d * 0.16, hh * 0.95);
    mast = [f === 'x' ? w * 0.34 : 0, h + hh, f === 'x' ? cz : cz + d * 0.3];
  } else if (art === 2) { // Mansarddach mit Gauben
    const hh = 1.55; b.k(sims, w + 0.24, 0.16, d + 0.24, 0, h - 0.1, cz); b.k(dach, w + 0.1, hh, d + 0.1, 0, h + 0.06, cz, 0, 0.76, 0.72); b.k(fl('#3f4649', 'blech'), w * 0.8, 0.1, d * 0.76, 0, h + hh + 0.04, cz);
    for (let i = 0; i < n; i++) b.gaube(r, wand, dach, ((i + 0.5) / n - 0.5) * w * 0.94, h + 0.35, cz + d / 2 + 0.02, 0.8);
    for (const u of [-1, 1]) b.schlot(fl('#7a5040', 'ziegel'), u * w * 0.3, h + hh, cz - d * 0.2, 0.7);
    mast = [0, h + hh + 0.1, cz + d * 0.12];
  } else { // Flachdach mit Aufbauten
    b.flach(art === 3 ? sims : wand, fl('#6c675f', 'schotter'), h, 0.45); if (art === 3) b.k(sims, w + 0.34, 0.16, d + 0.34, 0, h - 0.14, cz);
    b.k(wand, 1.3, 1.35, 1.2, -w / 2 + 1, h + 0.05, cz - d / 2 + 1); b.k(fl('#3c4245', 'blech'), 1.5, 0.1, 1.4, -w / 2 + 1, h + 1.4, cz - d / 2 + 1); g.add(new THREE.PlaneGeometry(0.6, 1.05), fl('#54402e', 'holz'), -w / 2 + 1, h + 0.6, cz - d / 2 + 1.62);
    if (r() < 0.5) { // Wasserbehälter auf Stelzen
      const x = w / 2 - 0.95, z = cz - d / 2 + 1; for (const p of [-1, 1]) for (const q of [-1, 1]) b.k(EISEN, 0.07, 0.75, 0.07, x + p * 0.38, h, z + q * 0.38);
      g.add(cyl(0.56, 0.56, 0.95, 9), fl('#7b5f43', 'holz'), x, h + 1.2, z); g.add(cyl(0.05, 0.64, 0.35, 9, true), fl('#3a4043', 'blech'), x, h + 1.85, z);
    } else { b.k(fl('#8b8f8e', 'blech'), 0.9, 0.5, 0.7, w / 2 - 0.95, h + 0.1, cz - d / 2 + 0.95); g.add(cyl(0.24, 0.24, 0.08, 8), EISEN, w / 2 - 0.95, h + 0.64, cz - d / 2 + 0.95); }
    if (r() < 0.6) { // Dachgarten: Beete und Pergola
      b.k(BALKEN, 1.4, 0.26, 0.5, w * 0.12, h + 0.08, cz + d * 0.3); b.k(fl('#5f7440', 'glatt'), 1.25, 0.2, 0.4, w * 0.12, h + 0.3, cz + d * 0.3, 0, 0.85);
    } else { b.k(EISEN, 0.05, 1.7, 0.05, w * 0.05, h, cz + d * 0.1); for (const y of [1.1, 1.4]) b.k(EISEN, 0.7, 0.04, 0.04, w * 0.05, h + y, cz + d * 0.1); }
    if (art === 4) for (let e = 1; e < E; e++) b.balkon(Math.sign(-tu) * w * 0.2, eg + e * ETAGE + 0.02, sims, fl('#4c4f50', 'glatt'), Math.min(w * 0.45, 1.9));
    mast = [w * 0.32, h + 0.1, cz + d * 0.22];
  }
  const licht = [b.laterne(-Math.sign(tu) * (w / 2 - 0.12), 2.42)];
  if (r() < 0.5) { // Laterne an der Straßenecke, noch im Grundriss
    const x = Math.sign(tu) * (s.w / 2 - 0.2), z = s.d / 2 - 0.2;
    g.add(cyl(0.04, 0.07, 2.9, 5), EISEN, x, 1.45, z); b.k(LAMPE, 0.22, 0.3, 0.22, x, 2.85, z, 0, 1.25); b.k(EISEN, 0.36, 0.1, 0.36, x, 3.15, z, 0, 0.4); licht.push([x, z]);
  }
  return { heil: g, ruine: ruine(r, w, d, cz, h, wand, sims, E > 1), mast, tuer: [tu, cz + d / 2], licht };
}

function lehmhaus(s: HouseSpot, r: Zufall, nr: number): Bau {
  const { w, d, cz } = koerper(s), g = new Geo(), b = new Kasten(g, w, d, 0, cz), E = Math.min(Math.max(Math.round(s.etagen), 1), 3), art = nr % 4, eh = 2.1, h = E * eh + 0.2;
  const c = wahl(r, ['#c99f6e', '#d3ad7c', '#bd8f60', '#dcc199']), wand = fl(c, 'lehm'), hell = fl('#e6d6b6', 'lehm'), rahmen = fl(wahl(r, ['#5a4030', '#e4d5b8', '#4f7076']), 'glatt'), belag = fl('#b5915f', 'lehm');
  const tu = (r() < 0.5 ? -1 : 1) * w * 0.24, oben = art === 1 && E > 1; // oberstes Geschoss zurückgesetzt
  b.k(wand, w + 0.16, 3, d + 0.16, 0, -3, cz);
  const uh = oben ? h - eh : h;
  b.k(wand, w, uh, d, 0, 0, cz, 0, 0.965);
  b.flach(wand, belag, uh, 0.4, 0.26, -0.05);
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) b.k(wand, 0.42, 0.68, 0.42, x * (w / 2 - 0.18), uh, cz + z * (d / 2 - 0.18), 0, 0.55);
  const k = new Kasten(g, w * 0.97, d * 0.975, 0, cz);
  // Balkenköpfe unter jeder Decke
  for (let e = 1; e <= (oben ? E - 1 : E); e++) for (let i = 0; i < 5; i++) b.k(BALKEN, 0.11, 0.11, 0.42, ((i + 0.5) / 5 - 0.5) * w * 0.86, e * eh - 0.12, cz + d / 2 + 0.06);
  k.tuer(fl(wahl(r, ['#4a6a70', '#5f412a', '#6d5230']), 'holz'), tu, hell, 1.6, 0.8); k.cz += 0.02;
  g.add(new THREE.CircleGeometry(0.52, 8, 0, PI), hell, tu, 1.72, cz + d / 2 + 0.05);
  for (let e = 0; e < (oben ? E - 1 : E); e++) {
    const y = e * eh + 0.85;
    for (const u of [-w * 0.32, 0, w * 0.32]) if (e || Math.abs(u - tu) > 0.8) k.fenster(r, rahmen, 0, u, y, 0.44, 0.8);
    for (const q of [1, 3]) for (const u of [-d * 0.22, d * 0.22]) if (r() < 0.7) k.fenster(r, rahmen, q, u, y, 0.4, 0.7);
  }
  let mast: [number, number, number] = [w * 0.36, uh + 0.1, cz + d * 0.3];
  if (oben) {
    const o = new Kasten(g, w * 0.6, d * 0.62, -w * 0.17, cz - d * 0.15);
    o.k(wand, o.w, eh, o.d, o.cx, uh, o.cz, 0, 0.96); o.flach(wand, belag, uh + eh, 0.32, 0.22, -0.04); o.fenster(r, rahmen, 0, -0.45, uh + 0.75, 0.44, 0.8); o.fenster(r, rahmen, 0, 0.5, uh + 0.75, 0.44, 0.8); o.fenster(r, rahmen, 1, 0, uh + 0.75, 0.4, 0.7);
    // Sonnensegel auf der Terrasse
    g.add(box(w * 0.42, 0.05, d * 0.5, 0), fl('#b8843c', 'markise'), w * 0.24, uh + 1.65, cz + d * 0.14, 0.1); for (const z of [-0.08, 0.36]) b.k(BALKEN, 0.07, 1.65, 0.07, w * 0.43, uh, cz + d * z);
    mast = [-w * 0.3, uh + eh + 0.1, cz - d * 0.1];
  } else if (art === 0 || art === 1) { // Kuppel auf Tambour
    const q = Math.min(w, d) * 0.33; g.add(cyl(q, q * 1.06, 0.45, 12, true), hell, -w * 0.1, uh + 0.3, cz - d * 0.08); g.add(ball(q, 12, 5, PI / 2), { ...fl(wahl(r, ['#e6d6b6', '#a9a68c', '#d8b585']), 'lehm'), flat: false }, -w * 0.1, uh + 0.5, cz - d * 0.08, 0, 0, 0, 1, 1.05, 1); g.add(cyl(0.02, 0.07, 0.6, 5), EISEN, -w * 0.1, uh + 0.5 + q * 1.05 + 0.25, cz - d * 0.08);
  } else if (art === 2) { // Windturm mit Schlitzen
    const x = -w / 2 + 0.95, z = cz - d / 2 + 0.95; b.k(wand, 1.15, 2.5, 1.15, x, uh, z, 0, 0.92); b.k(hell, 1.3, 0.16, 1.3, x, uh + 2.5, z);
    for (let i = -1; i < 2; i++) { g.add(new THREE.PlaneGeometry(0.17, 1), DUNKEL, x + i * 0.29, uh + 1.75, z + 0.57); g.add(new THREE.PlaneGeometry(0.17, 1), DUNKEL, x + 0.57, uh + 1.75, z + i * 0.29, 0, PI / 2); }
    for (const q of [0.35, 0.75]) g.add(ball(0.24, 8, 5), { ...fl('#a86a42', 'glatt'), flat: false }, w * 0.3, uh + 0.26, cz - d * 0.4 + q * 1.2);
  } else { // Dachterrasse mit Segel und Teppichen
    g.add(box(w * 0.5, 0.05, d * 0.6, 0), fl(wahl(r, ['#a8763a', '#5f7f86']), 'markise'), -w * 0.15, uh + 1.6, cz - d * 0.05, 0.13); for (const x of [-0.38, 0.08]) for (const z of [-0.32, 0.22]) b.k(BALKEN, 0.07, 1.6, 0.07, w * x, uh, cz + d * z);
    b.wand(fl('#8a4a34', 'markise'), 0, -tu, uh - 0.55, 0.7, 0.95, 0.09); b.k(fl('#7a5636', 'holz'), 0.9, 0.3, 0.5, -w * 0.15, uh + 0.1, cz);
  }
  // Außentreppe an der rechten Wand
  if (E === 1 && art !== 1) for (let i = 0; i < 5; i++) b.k(wand, 0.32, (i + 1) * (uh / 5), 0.42, w / 2 + 0.16, 0, cz + d * 0.38 - i * 0.42);
  g.add(cyl(0.16, 0.12, 0.5, 7), fl('#a4643c', 'glatt'), -tu * 1.6, 0.25, cz + d / 2 + 0.28); g.add(cyl(0.2, 0.13, 0.38, 7), fl('#8d5a3a', 'glatt'), -tu * 1.6 + 0.4, 0.19, cz + d / 2 + 0.3);
  if (r() < 0.55) b.markise(fl(wahl(r, ['#5f7f86', '#b08a40', '#7f8a4e']), 'markise'), -tu, 2.0, w * 0.42, 0.7);
  const licht = [b.laterne(tu + 0.72, 1.55)];
  return { heil: g, ruine: ruine(r, w, d, cz, h, wand, hell, E > 1), mast, tuer: [tu, cz + d / 2], licht };
}

function arbeiterhaus(s: HouseSpot, r: Zufall, nr: number): Bau {
  const { w, d, cz } = koerper(s), g = new Geo(), b = new Kasten(g, w, d, 0, cz), E = Math.min(Math.max(Math.round(s.etagen), 1), 3), art = nr % 3, h = 0.2 + E * ETAGE, n = Math.max(2, Math.round(w / 1.6));
  const c = wahl(r, ['#7a4c3a', '#6e483a', '#875b42', '#725547']), wand = fl(c, 'ziegel'), rahmen = fl(wahl(r, ['#c9bfa8', '#b3aa97']), 'glatt'), sturz = fl('#4f3a33', 'ziegel'), dach = ziegeldach(wahl(r, ['#524d4b', '#6b483c', '#4a5055']));
  const tu = art === 1 ? 0 : (r() < 0.5 ? -1 : 1) * w * 0.3;
  b.k(sturz, w + 0.12, 3.5, d + 0.12, 0, -3, cz); b.k(wand, w, h - 0.2, d, 0, 0.2, cz);
  b.tuer(fl(wahl(r, ['#3e4f45', '#4e3a2c', '#5b5142']), 'holz'), tu, rahmen);
  for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n - 0.5) * w * 0.94; if (Math.abs(u - tu) > 0.8) b.fenster(r, rahmen, 0, u, 0.9); }
  for (const q of [1, 3]) b.fenster(r, rahmen, q, d * 0.18, 0.9);
  b.reihen(r, rahmen, 1, E, n, 0.2);
  for (let e = 1; e < E; e++) b.k(sturz, w + 0.08, 0.16, d + 0.08, 0, 0.12 + e * ETAGE, cz);
  // Ecklisenen aus dunklen Ziegeln
  for (const x of [-1, 1]) b.k(sturz, 0.3, h, 0.3, x * (w / 2 - 0.1), 0, cz + d / 2 - 0.1);
  const f = art === 1 ? 'z' : 'x', hh = (f === 'x' ? d : w) * 0.42;
  b.sattel(dach, wand, h, hh, f);
  if (art === 1) { b.fenster(r, rahmen, 0, 0, h + 0.3, 0.55, 0.75); b.schlot(sturz, w * 0.3, h + hh * 0.3, cz - d * 0.22, hh * 0.95 + 0.5, 0.5); }
  else for (const x of [-1, 1]) b.schlot(sturz, x * (w / 2 - 0.4), h + hh * 0.55, cz - d * 0.08, hh * 0.5 + 0.75, 0.52);
  if (art === 2) b.gaube(r, wand, dach, 0, h + 0.3, cz + d / 2 - 0.4, 1.3);
  if (art === 0) { // Verschlag aus Wellblech
    const x = -Math.sign(tu) * (w / 2 - 0.8); g.add(box(1.5, 0.07, 0.8, 0), fl('#6b6a66', 'blech'), x, 1.35, cz + d / 2 + 0.3, 0.25); for (const q of [-0.68, 0.68]) b.k(BALKEN, 0.08, 1.25, 0.08, x + q, 0, cz + d / 2 + 0.6);
  }
  // Kohlenhaufen und Eimer an der Wand
  g.add(new THREE.IcosahedronGeometry(1, 0), fl('#1d1c1e', 'glatt'), -Math.sign(tu || 1) * w * 0.3, 0, cz + d / 2 + 0.25, 0.3, 1, 0, 0.55, 0.36, 0.32); b.kisten(r, -Math.sign(tu || 1) * (w / 2 - 0.2), cz + d / 2 + 0.3);
  if (r() < 0.6) b.rohr(w / 2 - 0.42, h);
  const licht = [b.laterne(tu + (tu > 0 ? -0.8 : 0.8), 1.75)];
  return { heil: g, ruine: ruine(r, w, d, cz, h, wand, fl('#5a4a40', 'holz'), E > 1), mast: [f === 'x' ? w * 0.1 : 0, h + hh, f === 'x' ? cz : cz + d * 0.3], tuer: [tu, cz + d / 2], licht };
}

function berghuette(s: HouseSpot, r: Zufall, nr: number): Bau {
  const k = koerper(s), w = k.w - 0.3, d = k.d, cz = k.cz, g = new Geo(), b = new Kasten(g, w, d, 0, cz), E = Math.min(Math.max(Math.round(s.etagen), 1), 3), art = nr % 3, h = 0.3 + E * 2.05;
  const holz = fl(wahl(r, ['#7a5233', '#8c6138', '#65452f', '#6f5a42']), 'holz'), stein = fl(wahl(r, ['#8b8780', '#7d7a77', '#948a7c']), 'stein'), rahmen = fl(wahl(r, ['#e0d6c0', '#c9b48c']), 'glatt'), dach = fl(wahl(r, art === 1 ? ['#5a5550', '#54585c', '#4f4a4c'] : ['#5d5148', '#6b5340', '#62584e']), 'schiefer'), laden = fl(wahl(r, ['#4a6350', '#7a5a34', '#4d6072']), 'holz');
  const sockel = art === 1 ? h : E > 1 ? 2.2 : 0.7, tu = (r() < 0.5 ? -1 : 1) * w * 0.26, first = art === 2 ? 'x' : 'z';
  b.k(stein, w + 0.1, 3 + sockel, d + 0.1, 0, -3, cz); if (sockel < h) b.k(holz, w, h - sockel, d, 0, sockel, cz);
  const v = new Kasten(g, w + 0.1, d + 0.1, 0, cz), f = E > 1 || art === 1 ? v : b;
  v.tuer(fl('#4c3423', 'holz'), tu, rahmen);
  f.fenster(r, rahmen, 0, -tu, 0.95, 0.7, 0.85, laden); for (const q of [1, 3]) f.fenster(r, rahmen, q, 0, 0.95, 0.6, 0.75);
  for (let e = 1; e < E; e++) { const o = art === 1 ? v : b; for (const u of [-w * 0.28, w * 0.28]) o.fenster(r, rahmen, 0, u, e * 2.05 + 1.0, 0.62, 0.85, laden); for (const q of [1, 3]) o.fenster(r, rahmen, q, 0, e * 2.05 + 1.0); }
  // steiles Dach mit breitem Überstand
  const hh = (first === 'z' ? w : d) * 0.62; b.sattel(dach, holz, h, hh, first, 0.34, 0.18);
  if (first === 'z') { b.fenster(r, rahmen, 0, 0, h + 0.35, 0.6, 0.75); if (E > 1) b.balkon(0, 2.35, holz, holz, w * 0.96); for (const x of [-1, 1]) g.beam(BALKEN, x * (w / 2 + 0.3), h - 0.35, cz + d / 2 + 0.22, 0, h + hh + 0.05, cz + d / 2 + 0.22, 0.07, 0.07, 4); }
  else { b.gaube(r, holz, dach, 0, h + 0.45, cz + d / 2 - 0.35, 1.4); if (E > 1) b.k(BALKEN, w + 0.2, 0.16, 0.16, 0, sockel - 0.05, cz + d / 2 + 0.05); }
  // Blockhausecken
  if (sockel < h) for (const x of [-1, 1]) for (let y = sockel + 0.1; y < h - 0.2; y += 0.55) b.k(BALKEN, 0.24, 0.24, 0.24, x * (w / 2), y, cz + d / 2);
  b.schlot(stein, w * 0.27 * (tu > 0 ? -1 : 1), h + hh * 0.2, cz - d * 0.2, hh * 0.95, 0.6);
  // Steine auf den Schindeln und Holzstoß an der Wand
  const hx = -Math.sign(tu) * (w / 2 - 0.55); for (let i = 0; i < 3; i++) for (let j = 0; j < 4 - i; j++) g.add(cyl(0.11, 0.11, 0.42, 5), fl(j % 2 ? '#9a7146' : '#7d5836', 'glatt'), hx + (j - (3 - i) / 2) * 0.23, 0.12 + i * 0.2, cz + d / 2 + 0.3, PI / 2);
  const licht = [v.laterne(tu * 0.15, 1.6)];
  return { heil: g, ruine: ruine(r, w, d, cz, h, art === 1 || E > 1 ? stein : holz, fl('#3a2a20', 'holz'), E > 1), mast: [0, h + hh, first === 'z' ? cz + d * 0.25 : cz], tuer: [tu, cz + d / 2], licht };
}

const ART: Partial<Record<MapKind, (s: HouseSpot, r: Zufall, nr: number) => Bau>> = { stadt: stadthaus, oase: lehmhaus, pfanne: lehmhaus, schlucht: lehmhaus, revier: arbeiterhaus, hochgebirge: berghuette, paesse: berghuette };
/** nr wechselt die Bauart durch, damit Nachbarn verschieden aussehen */
export const baueHaus = (kind: MapKind, s: HouseSpot, nr: number): Bau => { const r = rng(Math.floor(Math.abs(s.seed) * 9973) + 11); r(); return (ART[kind] ?? stadthaus)(s, r, nr); };
