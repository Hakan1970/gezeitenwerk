import * as THREE from 'three';
import type { GameMap, Vec2 } from '../shared/types';
import { gleisHoehe } from './viadukt';
import { Geo, ball, box, cyl, rng, torus, type Mat } from './geo';
import { fl } from './hausmaterial';

/* Bahnlinie, Güterwagen und Leitungen als ein festes Netz: s sammelt, was Schatten wirft, g den Rest. */
const PI = Math.PI;
const m = (c: string, art: Parameters<typeof fl>[1] = 'glatt', flat = true): Mat => ({ ...fl(c, art), flat });
const SCHOTTER = [m('#8d8780', 'schotter'), m('#837d76', 'schotter'), m('#98928a', 'schotter')], HOLZ = [m('#5c4938', 'holz'), m('#6a5542', 'holz'), m('#50443a', 'holz')];
const STAHL = m('#9a928a', 'stahl'), ROST = m('#6b4a35', 'rost'), MAST = m('#7a6650', 'holz'), GITTER = m('#8e9290', 'blech'), DRAHT = m('#2b2927', 'glatt', false), KERAMIK = m('#d9d2c0');
const DUNKEL = m('#33302d', 'rost'), STEIN = m('#8c7a66', 'quader'), STEIN2 = m('#75654f', 'putz'), LOCH = m('#0d0b0a', 'kohle'), OEL = m('#625b54', 'schotter');

/** Länge, um die die Strecke über den Kartenrand hinaus bis zum Tunnel weiterläuft */
const HINAUS = 21;
export interface Ausfahrt { x: number; z: number; dx: number; dz: number }
/** Wo und in welcher Richtung die Bahn die Karte verlässt */
export function ausfahrten(map: GameMap): Ausfahrt[] {
  const r = map.rail, out: Ausfahrt[] = []; if (r.length < 2) return out;
  for (const [a, b] of [[r[0]!, r[1]!], [r[r.length - 1]!, r[r.length - 2]!]] as const) {
    if (Math.min(a.x, a.z, map.size - a.x, map.size - a.z) > 4) continue; // endet mitten auf der Karte
    const l = Math.hypot(a.x - b.x, a.z - b.z) || 1; out.push({ x: a.x, z: a.z, dx: (a.x - b.x) / l, dz: (a.z - b.z) / l });
  }
  return out;
}
/** Abstand zum Einschnitt, den die Strecke im Randgebirge braucht */
export function einschnitt(aus: Ausfahrt[], x: number, z: number): number {
  let d = 1e9;
  for (const a of aus) { const t = Math.min(Math.max((x - a.x) * a.dx + (z - a.z) * a.dz, 0), HINAUS - 1); d = Math.min(d, Math.hypot(x - a.x - a.dx * t, z - a.z - a.dz * t)); }
  return d;
}
export function gleisAbstand(rail: readonly Vec2[], x: number, z: number): number {
  let d = 1e9;
  for (let i = 1; i < rail.length; i++) {
    const a = rail[i - 1]!, b = rail[i]!, dx = b.x - a.x, dz = b.z - a.z, t = Math.min(Math.max(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0), 1);
    d = Math.min(d, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
  }
  return d;
}

/** Abstand zum nächsten Gleis der Karte, Abstellgleise eingeschlossen */
export function schienenAbstand(map: GameMap, x: number, z: number): number {
  let d = gleisAbstand(map.rail, x, z);
  for (const g of map.gleise ?? []) d = Math.min(d, gleisAbstand(g.punkte, x, z));
  return d;
}

type Punkt = { x: number; y: number; z: number };

/** Schotterbett mit losen Steinen, Schwellen mit Unterlagsplatten und zwei Schienen (Fuß, Steg, blanker Kopf) entlang der Punkte */
function gleise(g: Geo, p: Punkt[], q: () => number): void {
  let rest = 0;
  // Schulter und Fuß des Betts schwanken von Punkt zu Punkt
  const breit = p.map(() => [1.24 + q() * 0.16, 1.92 + q() * 0.3, 1.24 + q() * 0.16, 1.92 + q() * 0.3] as const);
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!, b = p[i]!, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz), A4 = breit[i - 1]!, B4 = breit[i]!;
    // Querschnitt des Betts: außen im Boden, oben flach
    const pre = p[i - 2] ?? a, nxt = p[i + 1] ?? b, ta = Math.atan2(b.x - pre.x, b.z - pre.z), tb = Math.atan2(nxt.x - a.x, nxt.z - a.z);
    const band = (mat: Mat, c: [number, number], d: [number, number], c2 = c, d2 = d) => {
      const P = (e: Punkt, t: number, u: [number, number]) => [e.x + Math.cos(t) * u[0], e.y + u[1], e.z - Math.sin(t) * u[0]];
      const A = P(a, ta, c), B = P(a, ta, d), D = P(b, tb, c2), E = P(b, tb, d2), s = new THREE.BufferGeometry();
      s.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...D, ...E, ...A, ...E, ...B], 3)); s.computeVertexNormals(); g.add(s, mat);
    };
    const bett = SCHOTTER[i % 3]!;
    band(bett, [-A4[1], -0.5], [-A4[0], 0.13], [-B4[1], -0.5], [-B4[0], 0.13]); band(OEL, [-0.5, 0.135], [0.5, 0.135]); band(bett, [-A4[0], 0.13], [A4[2], 0.13], [-B4[0], 0.13], [B4[2], 0.13]); band(bett, [A4[2], 0.13], [A4[3], -0.5], [B4[2], 0.13], [B4[3], -0.5]);
    for (const o of [-0.72, 0.72]) {
      band(ROST, [o - 0.11, 0.24], [o - 0.03, 0.27]); band(ROST, [o - 0.03, 0.27], [o - 0.03, 0.33]); band(ROST, [o - 0.06, 0.33], [o - 0.055, 0.37]);
      band(STAHL, [o - 0.055, 0.37], [o + 0.055, 0.37]); band(ROST, [o + 0.055, 0.37], [o + 0.06, 0.33]); band(ROST, [o + 0.03, 0.33], [o + 0.03, 0.27]); band(ROST, [o + 0.03, 0.27], [o + 0.11, 0.24]);
    }
    // lose Steine auf den Schultern und zwischen den Schwellen
    for (let k = 0; k < 5; k++) { const t = q(), s = q() < 0.5 ? -1 : 1, o = s * (k ? 1.15 + q() * 0.95 : q() * 0.5), r = 0.05 + q() * 0.07, y = Math.abs(o) > 1.3 ? 0.13 - (Math.abs(o) - 1.3) * 0.88 : 0.14; g.add(new THREE.OctahedronGeometry(r, 0), SCHOTTER[k % 3]!, a.x + dx * t + Math.cos(yaw) * o, a.y + (b.y - a.y) * t + y, a.z + dz * t - Math.sin(yaw) * o, q() * 3, q() * 3, 0, 1.3, 0.8, 1); }
    for (; rest < l; rest += 0.78) {
      const t = rest / l, x = a.x + dx * t, y = a.y + (b.y - a.y) * t, z = a.z + dz * t, w = yaw + (q() - 0.5) * 0.05;
      g.add(box(2.2 + q() * 0.14, 0.14, 0.27, 0, 0.99, 0.86), HOLZ[Math.floor(q() * 3)]!, x, y + 0.165, z, 0, w, 0);
      for (const o of [-0.72, 0.72]) g.add(box(0.36, 0.03, 0.19, 0), ROST, x + Math.cos(yaw) * o, y + 0.245, z - Math.sin(yaw) * o, 0, w, 0);
    }
    rest -= l;
  }
}

/** Untergestell mit Drehgestellen, Bremszylinder, Trittstufen, Puffern und Kupplung; rollen: die Radsätze kommen einzeln dazu, weil sie sich drehen */
export function gestell(g: Geo, rollen = false): void {
  for (const s of [-1, 1]) { g.add(box(0.12, 0.26, 5.9, 0), DUNKEL, s * 0.86, 0.97, 0); g.add(box(0.05, 0.05, 1.9, 0), ROST, s * 0.8, 0.62, 0); for (const z of [-0.95, 0.95]) g.beam(ROST, s * 0.8, 0.62, z * 0.6, s * 0.8, 0.86, z * 1.05, 0.03, 0.03, 4); for (const z of [-2.75, 2.75]) { g.add(box(0.2, 0.04, 0.32, 0), ROST, s * 0.98, 0.52, z); g.add(box(0.04, 0.4, 0.04, 0), ROST, s * 0.94, 0.72, z); } }
  g.add(box(1.7, 0.12, 5.8, 0), DUNKEL, 0, 1.04, 0); g.add(cyl(0.17, 0.17, 0.8, 10), DUNKEL, 0.3, 0.78, 0.3, PI / 2); g.add(box(0.5, 0.26, 0.5, 0), DUNKEL, -0.4, 0.8, -0.3);
  for (const z of [-1.95, 1.95]) {
    g.add(box(1.3, 0.2, 0.5, 0.03), DUNKEL, 0, 0.72, z);
    for (const s of [-1, 1]) {
      g.add(box(0.09, 0.14, 1.5, 0.02), ROST, s * 0.86, 0.6, z); for (const k of [-0.48, 0.48]) { g.add(box(0.1, 0.24, 0.24, 0.03), ROST, s * 0.87, 0.42, z + k); if (rollen) continue; g.add(cyl(0.36, 0.36, 0.1, 14), DUNKEL, s * 0.72, 0.4, z + k, 0, 0, PI / 2); g.add(cyl(0.3, 0.3, 0.02, 14), ROST, s * 0.78, 0.4, z + k, 0, 0, PI / 2); }
      for (const k of [-0.1, 0.1]) g.add(cyl(0.07, 0.07, 0.26, 7), DUNKEL, s * 0.88, 0.76, z + k);
    }
  }
  for (const s of [-1, 1]) { g.add(box(1.9, 0.26, 0.12, 0), DUNKEL, 0, 0.97, s * 2.92); g.add(box(0.12, 0.12, 0.28, 0), ROST, 0, 0.94, s * 3.08); for (const x of [-0.6, 0.6]) { g.beam(DUNKEL, x, 0.98, s * 2.9, x, 0.98, s * 3.2, 0.08, 0.06, 7); g.add(cyl(0.18, 0.18, 0.06, 12), STAHL, x, 0.98, s * 3.22, PI / 2); } }
}

/** Güterwagen, 6 m lang, blickt nach +z, steht auf Höhe der Schienen */
export function wagen(art: number): Geo {
  const g = new Geo(), rnd = rng(art * 13 + 5), TAFEL = m('#cfc7b2', 'lack');
  gestell(g);
  if (art === 0) { // gedeckter Bretterwagen mit Schiebetür und gewölbtem Dach
    const A = m('#8a4a35', 'holz'), B = m('#5a3529', 'lack'), DACH = m('#6d675f', 'blech');
    g.add(box(2.06, 1.72, 5.6, 0), A, 0, 1.96, 0);
    for (const [w, y] of [[2.26, 2.84], [1.9, 2.95], [1.3, 3.04]] as const) g.add(box(w, 0.13, 5.8, 0.05, 0.86, 1), DACH, 0, y, 0);
    for (const s of [-1, 1]) {
      for (const z of [-2.78, -1.9, -1.0, 1.0, 1.9, 2.78]) g.add(box(0.07, 1.74, 0.09, 0), B, s * 1.05, 1.96, z);
      for (const [a, b] of [[-2.74, -1.94], [1.94, 2.74]] as const) g.beam(B, s * 1.06, 1.16, a, s * 1.06, 2.76, b, 0.035, 0.035, 4);
      g.add(box(0.08, 1.62, 1.5, 0), A, s * 1.09, 1.94, 0.1 * s); for (const y of [1.18, 1.94, 2.7]) g.add(box(0.1, 0.07, 1.52, 0), B, s * 1.1, y, 0.1 * s); for (const z of [-0.72, 0.72]) g.add(box(0.1, 1.6, 0.07, 0), B, s * 1.1, 1.94, 0.1 * s + z);
      g.add(box(0.1, 0.06, 3.3, 0), DUNKEL, s * 1.12, 2.76, 0.4 * s); g.add(box(0.1, 0.06, 3.3, 0), DUNKEL, s * 1.12, 1.12, 0.4 * s); g.add(box(0.04, 0.32, 0.6, 0), TAFEL, s * 1.07, 1.55, 1.45);
      g.add(box(0.04, 0.3, 0.55, 0), DUNKEL, s * 1.05, 2.5, -2.32); g.add(box(2.08, 0.08, 0.06, 0), B, 0, 1.96, s * 2.82); for (const x of [-0.98, 0, 0.98]) g.add(box(0.09, 1.72, 0.07, 0), B, x, 1.96, s * 2.82);
    }
  } else if (art === 1) { // Trichterwagen mit Salz
    const A = m('#75807d', 'lack'), B = m('#5a6462', 'lack');
    for (const s of [-1, 1]) {
      g.add(box(0.07, 1.4, 5.5, 0), A, s * 0.98, 1.88, 0, 0, 0, -s * 0.1); for (let i = 0; i < 8; i++) g.add(box(0.12, 1.36, 0.08, 0), B, s * 1.04, 1.88, -2.66 + i * 0.76, 0, 0, -s * 0.1);
      g.add(box(0.16, 0.1, 5.7, 0.02), B, s * 1.07, 2.58, 0); g.add(box(2.02, 1.4, 0.07, 0), A, 0, 1.88, s * 2.72); g.add(box(2.2, 0.1, 0.16, 0.02), B, 0, 2.58, s * 2.74); for (const x of [-0.6, 0, 0.6]) g.add(box(0.08, 1.36, 0.1, 0), B, x, 1.88, s * 2.77);
      for (let k = 0; k < 6; k++) g.add(box(0.4, 0.035, 0.035, 0), STAHL, 0.78, 1.25 + k * 0.24, s * 2.86); g.add(box(0.04, 0.3, 0.6, 0), TAFEL, s * 1.03, 1.65, 1.52, 0, 0, -s * 0.1);
    }
    for (const z of [-1.35, 1.35]) { g.add(box(1.7, 0.5, 2.3, 0, 1.14, 1.12), B, 0, 1.3, z); }
    // Ladung: ein Haufen je Schüttloch, unruhige Oberfläche
    const S = m('#e6dde6', 'schotter'), n = 14, q = 6, H: number[][] = [];
    for (let i = 0; i <= n; i++) { H.push([]); for (let k = 0; k <= q; k++) { const z = -2.66 + (i / n) * 5.32, x = -1 + (k / q) * 2, d = Math.max(...[-1.8, 0, 1.8].map((o) => 1 - Math.hypot(x / 1.15, (z - o) / 1.25))); H[i]!.push(2.34 + Math.max(d, 0) * 0.52 + rnd() * 0.07); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < q; k++) {
      const Q = (a: number, b: number) => [-1 + (b / q) * 2, H[a]![b]!, -2.66 + (a / n) * 5.32], f = new THREE.BufferGeometry();
      f.setAttribute('position', new THREE.Float32BufferAttribute([...Q(i, k), ...Q(i + 1, k), ...Q(i + 1, k + 1), ...Q(i, k), ...Q(i + 1, k + 1), ...Q(i, k + 1)], 3)); f.computeVertexNormals(); g.add(f, S);
    }
  } else if (art === 2) { // Flachwagen mit Container
    const A = m('#4d5f74', 'blech'), B = m('#3f4e60', 'lack');
    g.add(box(2.0, 0.08, 5.8, 0), HOLZ[1]!, 0, 1.13, 0); g.add(box(1.9, 1.64, 3.84, 0), A, 0, 2.02, -0.6);
    for (const s of [-1, 1]) { for (const z of [-2.52, 1.32]) g.add(box(0.12, 1.72, 0.12, 0), B, s * 0.92, 2.03, z); for (const y of [1.21, 2.86]) { g.add(box(0.1, 0.12, 3.9, 0), B, s * 0.93, y, -0.6); g.add(box(1.9, 0.12, 0.1, 0), B, 0, y, -0.6 + s * 1.92); } for (const x of [0.12, 0.4]) g.add(cyl(0.025, 0.025, 1.5, 5), STAHL, s * x, 2.02, 1.38); for (let i = 0; i < 6; i++) g.add(box(0.06, 0.34, 0.08, 0), ROST, s * 0.98, 1.26, -2.6 + i * 1.04); }
    g.add(box(0.9, 0.7, 0.9, 0), HOLZ[0]!, -0.3, 1.52, 2.05, 0, 0.2, 0); for (const y of [1.24, 1.8]) g.add(box(0.96, 0.08, 0.96, 0), HOLZ[2]!, -0.3, y, 2.05, 0, 0.2, 0);
  } else { // Kesselwagen: runder Kessel mit Bändern, Dom, Laufsteg und Leitern
    const K = m('#45433f', 'lack', false), GELB = m('#b98a34', 'lack', false);
    g.add(cyl(0.88, 0.88, 4.9, 24, true), K, 0, 1.98, 0, PI / 2); for (const s of [-1, 1]) g.add(ball(0.88, 24, 6, PI / 2), K, 0, 1.98, s * 2.45, s * PI / 2, 0, 0, 1, 0.32, 1);
    g.add(cyl(0.89, 0.89, 0.46, 24, true), GELB, 0, 1.98, 0, PI / 2); for (const z of [-2.1, -1.05, 1.05, 2.1]) g.add(torus(0.885, 0.03, 24, PI * 2, 4), DUNKEL, 0, 1.98, z);
    g.add(cyl(0.34, 0.38, 0.32, 14), K, 0, 2.94, 0); g.add(cyl(0.37, 0.37, 0.05, 14), DUNKEL, 0, 3.12, 0); g.add(cyl(0.05, 0.05, 0.16, 6), STAHL, 0.16, 3.2, 0.1);
    for (const s of [-1, 1]) {
      g.add(box(0.36, 0.04, 2.0, 0), HOLZ[1]!, s * 0.42, 2.86, s * 0.9); g.add(cyl(0.02, 0.02, 2.0, 4), STAHL, s * 0.62, 3.3, s * 0.9, PI / 2); for (const z of [0, 1, 1.9]) g.add(cyl(0.02, 0.02, 0.46, 4), STAHL, s * 0.62, 3.07, s * z);
      for (const k of [0.36, 0.64]) g.beam(STAHL, s * 0.98, 1.05, s * k, s * 0.62, 2.85, s * k, 0.022, 0.022, 4); for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6; g.add(box(0.03, 0.03, 0.3, 0), STAHL, s * (0.98 - 0.36 * t), 1.05 + 1.8 * t, s * 0.5); }
      for (const z of [-1.9, 1.9]) g.add(box(0.5, 0.34, 0.26, 0), DUNKEL, s * 0.5, 1.24, z, 0, 0, s * 0.45); g.add(box(0.04, 0.34, 0.6, 0), TAFEL, s * 0.87, 2.05, -1.55);
    }
  }
  return g;
}

/** schatten: so viele Ecken am Anfang des Netzes werfen Schatten */
export interface Bahn { geo: THREE.BufferGeometry; schatten: number }

/** boden: Geländehöhe auch jenseits des Kartenrands; schneisen: alle Einschnitte, auch die der Straßen */
export function buildBahn(map: GameMap, boden: (x: number, z: number) => number, schneisen = ausfahrten(map)): Bahn {
  const nebenan = (x: number, z: number) => (map.gleise ?? []).some((o) => gleisAbstand(o.punkte, x, z) < 2.3);
  const g = new Geo(), s = new Geo(), q = rng(map.rail.length * 7 + 3), aus = ausfahrten(map), size = map.size;
  const draussen = (x: number, z: number) => Math.max(-x, -z, x - size, z - size);
  const draht = (a: Punkt, b: Punkt, hang: number) => {
    for (let k = 0; k < 5; k++) { const P = (t: number) => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - hang * 4 * t * (1 - t), a.z + (b.z - a.z) * t] as const, u = P(k / 5), v = P((k + 1) / 5); g.beam(DRAHT, ...u, ...v, 0.022, 0.022, 3, true); }
  };
  if (map.rail.length > 1) {
    const pts = map.rail.map((p) => new THREE.Vector3(p.x, 0, p.z));
    for (const a of aus) { const e = [new THREE.Vector3(a.x + a.dx * HINAUS * 0.5, 0, a.z + a.dz * HINAUS * 0.5), new THREE.Vector3(a.x + a.dx * HINAUS, 0, a.z + a.dz * HINAUS)]; if (a.x === map.rail[0]!.x && a.z === map.rail[0]!.z) pts.unshift(e[1]!, e[0]!); else pts.push(...e); }
    const kurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); kurve.arcLengthDivisions = pts.length * 12;
    const n = Math.max(Math.round(kurve.getLength() / 1.25), 2), roh = kurve.getSpacedPoints(n);
    const hoch = (x: number, z: number) => gleisHoehe(map, x, z, boden), h = roh.map((p) => hoch(p.x, p.z));
    const p: Punkt[] = roh.map((v, i) => { let a = 0, c = 0; for (let k = -2; k <= 2; k++) { const y = h[i + k]; if (y !== undefined) { a += y; c++; } } return { x: v.x, y: Math.max(a / c, h[i]!) + 0.04, z: v.z }; });
    gleise(g, p, q);

    // Telegrafenmasten auf einer Seite, dicht am Gleis, wo ohnehin nichts gebaut wird
    let vor: Punkt[] | null = null;
    for (let i = 5; i < n - 3; i += 10) {
      const a = p[i]!, b = p[i + 1]!, l = Math.hypot(b.x - a.x, b.z - a.z) || 1, rx = (b.z - a.z) / l, rz = -(b.x - a.x) / l, x = a.x + rx * 2, z = a.z + rz * 2, y = hoch(x, z), yaw = Math.atan2(rx, rz) + PI / 2, neig = (q() - 0.5) * 0.03;
      if (nebenan(x, z)) continue;
      s.add(cyl(0.07, 0.11, 5.6, 6), MAST, x, y + 2.6, z, neig, 0, neig); s.add(box(1.5, 0.1, 0.1, 0), MAST, x, y + 4.9, z, 0, yaw, 0); s.add(box(1.1, 0.09, 0.09, 0), MAST, x, y + 4.4, z, 0, yaw, 0);
      const spitzen = [-0.65, 0.65].map((o) => { const e = { x: x + Math.cos(yaw) * o, y: y + 5.08, z: z - Math.sin(yaw) * o }; s.add(cyl(0.045, 0.06, 0.16, 5), KERAMIK, e.x, e.y - 0.06, e.z); return e; });
      if (vor) spitzen.forEach((e, k) => draht(vor![k]!, e, 0.45));
      vor = spitzen;
    }
    // Formsignale auf der anderen Seite
    for (const f of [0.22, 0.4, 0.62, 0.8]) {
      const i = Math.floor(n * f), a = p[i]!, b = p[i + 1]!, l = Math.hypot(b.x - a.x, b.z - a.z) || 1, rx = (b.z - a.z) / l, rz = -(b.x - a.x) / l, x = a.x - rx * 1.95, z = a.z - rz * 1.95, y = hoch(x, z), halt = f < 0.5;
      if (nebenan(x, z)) continue;
      s.add(box(0.5, 0.3, 0.5, 0.03), STEIN, x, y + 0.05, z); s.beam(m('#d8d2c4', 'lack'), x, y, z, x, y + 3.9, z, 0.075, 0.06, 6); for (let k = 0; k < 2; k++) s.add(cyl(0.085, 0.085, 0.5, 6), m('#b23a26', 'lack'), x, y + 1.4 + k * 1.1, z);
      s.add(box(0.34, 0.8, 0.22, 0.03), DUNKEL, x, y + 3.6, z + 0.1); s.add(ball(0.1, 6, 4), { ...m(halt ? '#ff3a20' : '#3a1712', 'lampe', false), glow: +halt }, x, y + 3.8, z + 0.22); s.add(ball(0.1, 6, 4), { ...m(halt ? '#14301c' : '#4dff7c', 'lampe', false), glow: +!halt }, x, y + 3.45, z + 0.22);
      s.add(box(1.25, 0.2, 0.05, 0), m('#e8e0cf', 'lack'), x + 0.62 * (halt ? 1 : 0.75), y + 3.25 + (halt ? 0 : 0.42), z + 0.05, 0, 0, halt ? 0 : 0.7); s.add(box(0.28, 0.2, 0.06, 0), m('#c8351f', 'lack'), x + (halt ? 1.12 : 0.92), y + 3.25 + (halt ? 0 : 0.74), z + 0.055, 0, 0, halt ? 0 : 0.7);
    }
    // Abstellgleise der Mission: Die Weiche beginnt, wo sich die Schienen trennen; das Bett liegt einen Hauch tiefer als das Hauptgleis
    for (const o of map.gleise ?? []) {
      const p2: Punkt[] = o.punkte.slice(1).map((e) => ({ ...e, y: Math.max(boden(e.x, e.z), 0.3) + 0.025 }));
      if (p2.length < 3) continue;
      gleise(g, p2, q);
      const e = p2[p2.length - 1]!, v = p2[p2.length - 2]!, yaw = Math.atan2(e.x - v.x, e.z - v.z), dx = Math.sin(yaw), dz = Math.cos(yaw);
      s.add(box(2.1, 0.55, 0.45, 0.04), m('#b8402a', 'lack'), e.x, e.y + 1.1, e.z, 0, yaw, 0); s.add(box(2.14, 0.16, 0.47, 0), m('#e8e0cf', 'lack'), e.x, e.y + 1.1, e.z, 0, yaw, 0);
      for (const k of [-0.72, 0.72]) { s.beam(ROST, e.x + dz * k, e.y + 1.1, e.z - dx * k, e.x + dz * k - dx * 1.5, e.y + 0.3, e.z - dx * k - dz * 1.5, 0.09, 0.09, 5); s.beam(ROST, e.x + dz * k, e.y + 1.35, e.z - dx * k, e.x + dz * k, e.y + 0.2, e.z - dx * k, 0.1, 0.1, 5); }
      s.add(ball(1.5, 9, 4, PI / 2), SCHOTTER[1]!, e.x + dx * 1.2, e.y - 0.2, e.z + dz * 1.2, 0, yaw, 0, 1.3, 0.75, 0.9);
    }

    // Hinter dem Kartenrand: Tunnel, Abstellgleis mit Güterwagen, Prellbock und Wärterhaus
    aus.forEach((a, nr) => {
      const yaw = Math.atan2(a.dx, a.dz), tx = a.x + a.dx * (HINAUS - 1.2), tz = a.z + a.dz * (HINAUS - 1.2), ty = boden(tx, tz);
      const T = (o: number, y: number, v: number) => [tx + Math.cos(yaw) * o + a.dx * v, ty + y, tz - Math.sin(yaw) * o + a.dz * v] as const;
      s.add(box(6.6, 6.6, 1.6, 0.1), STEIN, ...T(0, 2.4, 0.9), 0, yaw, 0); s.add(box(7.2, 0.5, 2.0, 0.06), STEIN2, ...T(0, 5.8, 0.8), 0, yaw, 0); s.add(box(3.4, 3.4, 0.1, 0), LOCH, ...T(0, 1.7, 0.08), 0, yaw, 0); s.beam(LOCH, ...T(0, 3.3, 0.03), ...T(0, 3.3, 0.2), 1.7, 1.7, 16);
      for (let k = 0; k <= 8; k++) { const w = (k / 8) * PI, c = Math.cos(w) * 1.95, y = 3.3 + Math.sin(w) * 1.95; s.add(box(0.62, 0.7, 0.4, 0.03), k % 2 ? STEIN2 : STEIN, ...T(c, y, -0.02), 0, yaw, 0); }
      for (const o of [-1.95, 1.95]) for (let k = 0; k < 4; k++) s.add(box(0.55, 0.78, 0.4, 0.03), k % 2 ? STEIN2 : STEIN, ...T(o, 0.4 + k * 0.8, -0.02), 0, yaw, 0);
      // Abstellgleis auf der Seite, die weiter vom Spielfeld weg liegt
      const rx = a.dz, rz = -a.dx, sd = draussen(a.x + rx * 4 + a.dx * 6, a.z + rz * 4 + a.dz * 6) > draussen(a.x - rx * 4 + a.dx * 6, a.z - rz * 4 + a.dz * 6) ? 1 : -1;
      const L = (t: number) => ({ x: a.x + a.dx * t + rx * sd * 3.9, z: a.z + a.dz * t + rz * sd * 3.9 });
      let t0 = -8; while (t0 < 10) { const e = L(t0); if (draussen(e.x, e.z) > 1.4) break; t0 += 0.5; }
      const bis = HINAUS - 2.4, ab: Punkt[] = []; for (let t = t0; t <= bis; t += 1.25) { const e = L(t); ab.push({ ...e, y: boden(e.x, e.z) + 0.04 }); }
      gleise(g, ab, q);
      const bock = ab[0]!; s.add(box(1.9, 0.5, 0.4, 0.04), m('#b8402a', 'lack'), bock.x, bock.y + 1.05, bock.z, 0, yaw, 0); for (const o of [-0.7, 0.7]) s.beam(ROST, bock.x + rx * o, bock.y + 1.0, bock.z + rz * o, bock.x + rx * o + a.dx * 1.2, bock.y + 0.3, bock.z + rz * o + a.dz * 1.2, 0.09, 0.09, 4);
      for (let k = 0, t = t0 + 4.6; t + 3 < bis; t += 6.7, k++) {
        const e = L(t), v = L(t + 2), y = boden(e.x, e.z) + 0.32; s.merge(wagen((nr * 2 + k) % 4), e.x, y, e.z, -Math.atan2(boden(v.x, v.z) - boden(e.x, e.z), 2), yaw);
      }
      const hx = a.x + a.dx * 7 - rx * sd * 5, hz = a.z + a.dz * 7 - rz * sd * 5, hy = boden(hx, hz);
      if (draussen(hx, hz) > 2.5) {
        s.add(box(2.4, 2.3, 2.8, 0.05), m('#b9a27c', 'putz'), hx, hy + 1.0, hz, 0, yaw, 0); s.add(box(2.9, 0.18, 3.3, 0.03), m('#6d4a38', 'pfannen'), hx, hy + 2.25, hz, 0, yaw, 0.09); s.add(box(0.06, 0.7, 1.4, 0), m('#33454c', 'glas'), hx + rx * sd * 1.2, hy + 1.4, hz + rz * sd * 1.2, 0, yaw, 0);
        s.add(cyl(0.12, 0.12, 0.9, 6), DUNKEL, hx - rx * 0.7, hy + 2.7, hz - rz * 0.7);
      }
    });
  }

  // Hochspannung im Randgebirge: Gittermasten außerhalb des Spielfelds, im Norden und an den Seiten
  let alt: Punkt[] | null = null;
  const weg: [number, number][] = []; for (let z = size * 0.82; z > 0; z -= 27) weg.push([-9, z]); for (let x = 12; x < size; x += 27) weg.push([x, -9]); for (let z = 8; z < size * 0.8; z += 27) weg.push([size + 9, z]);
  if (map.kind === 'oase' || map.kind === 'hochgebirge') weg.length = 0; // in der Wildnis keine Leitung
  for (let i = 0; i < weg.length; i++) {
    const [x, z] = weg[i]!; if (einschnitt(schneisen, x, z) < 7) continue;
    const e = weg[Math.min(i + 1, weg.length - 1)]!, f = weg[Math.max(i - 1, 0)]!, yaw = Math.atan2(e[0] - f[0], e[1] - f[1]), y = boden(x, z) - 0.6, c = Math.cos(yaw), d = -Math.sin(yaw), H = 11.5;
    const eck = (k: number, w: number, h: number) => { const a = (k % 4) * (PI / 2) + PI / 4 + yaw; return [x + Math.sin(a) * w, y + h, z + Math.cos(a) * w] as const; };
    for (let st = 0; st < 5; st++) { const h0 = (H * st) / 5, h1 = (H * (st + 1)) / 5, w0 = 1.35 - st * 0.24, w1 = 1.35 - (st + 1) * 0.24; for (let k = 0; k < 4; k++) { s.beam(GITTER, ...eck(k, w0, h0), ...eck(k, w1, h1), 0.075, 0.07, 4, true); s.beam(GITTER, ...eck(k, w0, h0), ...eck(k + 1, w1, h1), 0.04, 0.04, 3, true); } }
    const seile: Punkt[] = [];
    for (const [h, w] of [[H - 0.2, 2.3], [H - 2.6, 2.9]] as const) { s.beam(GITTER, x - c * w, y + h, z - d * w, x + c * w, y + h, z + d * w, 0.09, 0.09, 4); for (const o of [-1, 1]) { s.beam(GITTER, x + c * w * o, y + h, z + d * w * o, x, y + h + 0.8, z, 0.04, 0.04, 3, true); s.add(cyl(0.09, 0.09, 0.55, 5), KERAMIK, x + c * w * o, y + h - 0.35, z + d * w * o); seile.push({ x: x + c * w * o, y: y + h - 0.65, z: z + d * w * o }); } }
    if (alt && Math.hypot(alt[0]!.x - seile[0]!.x, alt[0]!.z - seile[0]!.z) < 36) seile.forEach((e2, k) => draht(alt![k]!, e2, 1.5));
    alt = seile;
  }
  const schatten = s.ecken; s.merge(g, 0, 0, 0);
  const geo = s.build(0);
  if (!schatten) geo.boundingSphere = new THREE.Sphere();
  return { geo, schatten };
}
