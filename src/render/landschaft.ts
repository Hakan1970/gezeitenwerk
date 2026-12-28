import * as THREE from 'three';
import { heightAt } from '../shared/terrain';
import type { GameMap, Jahreszeit, MapKind } from '../shared/types';
import { Geo, ball, box, cyl, rng, type Mat } from './geo';
import { patch, propMaterial, type Shared } from './materials';

/* Deko, Wasser und Straßenmaske der Landschaften. */
const PI = Math.PI;
const m = (c: string, flat = true): Mat => ({ c, flat, metal: 0 });
const glatt = (t: number) => { const c = t < 0 ? 0 : t > 1 ? 1 : t; return c * c * (3 - 2 * c); };
export const NEU: ReadonlySet<MapKind> = new Set<MapKind>(['oase', 'hochgebirge', 'revier', 'stadt']);

/** uSchnee nur anmelden, falls materials.ts es nicht schon tut */
export const mitSchnee = (glsl: string) => (/uniform float[^;]*\buSchnee\b/.test(glsl) ? '' : '\nuniform float uSchnee;');

/** propMaterial, auf dem Schnee liegen bleibt: was nach oben schaut, wird mit uSchnee weiß */
export function dekoMaterial(sh: Shared, sway: boolean): THREE.MeshLambertMaterial {
  const mat = propMaterial(sh, sway), alt = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => {
    alt.call(mat, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vOben;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
vOben = normalize(mat3(instanceMatrix) * normal).y;
#else
vOben = normal.y;
#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOben;' + mitSchnee(s.fragmentShader))
      .replace('#include <color_fragment>', `#include <color_fragment>
if (uSchnee > 0.) { float sm = .92 * pow(uSchnee, .6), sv = texture2D(uNoise, vWP.xz * .11).r * .45 + texture2D(uNoise, vWP.xz * .43 + vWP.y * .1).g * .4 + .1;
  float nadel = ${sway ? '0.' : 'step(diffuseColor.r * 1.04, diffuseColor.g)'}; // Grünes behält einen Teil seiner Farbe
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.69,.72,.755), smoothstep(-.06, .08, sm - sv) * smoothstep(${sway ? '.2, .9, vOben) * .5' : '.48, .80, vOben + uSchnee * .05)'} * (1. - nadel * mix(.95, .25, smoothstep(.36, .60, texture2D(uNoise, vWP.xz * .09 + vWP.y * .17).g)))); }`);
  };
  mat.customProgramCacheKey = () => key + '-schnee';
  return mat;
}

/** Farben einer fertigen Geometrie mischen: r/g/b als Faktor, grau = Anteil Entsättigung davor */
export function toenen(g: THREE.BufferGeometry, r: number, gr: number, b: number, grau = 0): THREE.BufferGeometry {
  const c = g.getAttribute('color'), a = c.array as Float32Array;
  for (let i = 0; i < a.length; i += 3) { const l = a[i]! * 0.33 + a[i + 1]! * 0.45 + a[i + 2]! * 0.22; a[i] = (a[i]! + (l - a[i]!) * grau) * r; a[i + 1] = (a[i + 1]! + (l - a[i + 1]!) * grau) * gr; a[i + 2] = (a[i + 2]! + (l - a[i + 2]!) * grau) * b; }
  c.needsUpdate = true; return g;
}
const fertig = (g: Geo, ao: number) => { const o = g.build(ao); o.deleteAttribute('aMask'); return o; };

/** Nadelbaum aus offenen Kegeln, die oben im Stamm sitzen */
function tanne(art: 0 | 1): THREE.BufferGeometry {
  const g = new Geo(), q = rng(art * 5 + 9), F = art ? ['#3a4f40', '#425845', '#4c614a'] : ['#2f4a41', '#38554a', '#446253'];
  if (art) { // Kiefer: hoher kahler Stamm, lockere Schirme
    g.beam(m('#7d5640'), 0, -0.4, 0, 0.18, 3.5, 0.08, 0.16, 0.08, 5, true); g.beam(m('#6b4a38'), 0.1, 2.2, 0, 0.95, 2.9, 0.25, 0.06, 0.04, 3, true);
    for (const [x, y, z, r] of [[0.2, 4.1, 0.1, 1.05], [-0.45, 3.45, 0.3, 0.8], [1.0, 3.1, 0.25, 0.7], [0.1, 3.3, -0.6, 0.75]] as const) g.add(ball(r, 7, 4), m(F[Math.floor(q() * 3)]!), x, y, z, 0, q() * 6, 0, 1, 0.48, 1);
  } else {
    g.add(cyl(0.12, 0.17, 1.2, 5, true), m('#5a4334'), 0, 0.2, 0);
    for (let i = 0; i < 5; i++) { const t = i / 5, r = 1.32 * (1 - t * 0.78); g.add(cyl(0.02, r, 1.35 - t * 0.3, 7, true), m(F[i % 3]!), 0, 1.15 + i * 0.72, 0, (q() - 0.5) * 0.1, i * 0.7, (q() - 0.5) * 0.1); }
  }
  return fertig(g, 0.5);
}

/** Dattelpalme: gebogener Stamm, geknickte Wedel als flache Dächer */
function palme(): THREE.BufferGeometry {
  const g = new Geo(), q = rng(4), bieg = (t: number) => [0.9 * t * t, 4.6 * t - 0.3, 0.25 * t * t] as const;
  for (let i = 0; i < 5; i++) { const a = bieg(i / 5), b = bieg((i + 1) / 5); g.beam(m(i % 2 ? '#8a6a4a' : '#785a3e'), ...a, ...b, 0.21 - i * 0.022, 0.155 - i * 0.012, 5, true); }
  const [kx, ky, kz] = bieg(1);
  for (let w = 0; w < 10; w++) {
    const a = w * 0.6283 + q() * 0.3, len = 2.15 + q() * 0.4, steig = w % 2 ? 0.75 : 0.28, c = m(['#5e7a3a', '#6d8842', '#4f6b35'][w % 3]!, false), P = (t: number, s: number, tief: number): number[] => {
      const r = len * t * (1 - 0.18 * t), y = steig * t * 1.6 - 1.95 * t * t, b = 0.36 * Math.sin(Math.min(t * 1.25 + 0.12, 1) * PI) * s; return [kx + Math.cos(a) * r - Math.sin(a) * b, ky + y - tief * Math.abs(s), kz + Math.sin(a) * r + Math.cos(a) * b];
    };
    const p: number[] = [];
    for (let k = 0; k < 3; k++) { const t0 = k / 3, t1 = (k + 1) / 3; for (const s of [-1, 1]) { const A = P(t0, 0, 0), B = P(t1, 0, 0), C = P(t0, s, 0.16), D = P(t1, k === 2 ? 0 : s, 0.16); p.push(...(s < 0 ? [...A, ...C, ...D, ...A, ...D, ...B] : [...A, ...D, ...C, ...A, ...B, ...D])); } }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); f.computeVertexNormals();
    const n = f.getAttribute('normal'); if (n.getY(0) < 0) { for (let i = 0; i < p.length; i += 9) for (let j = 0; j < 3; j++) { const t = p[i + 3 + j]!; p[i + 3 + j] = p[i + 6 + j]!; p[i + 6 + j] = t; } f.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); f.computeVertexNormals(); }
    g.add(f, c);
  }
  for (let i = 0; i < 3; i++) g.add(ball(0.17, 5, 3), m('#a8642c'), kx + Math.cos(i * 2.1) * 0.24, ky - 0.24, kz + Math.sin(i * 2.1) * 0.24);
  return fertig(g, 0.3);
}

/** Laubbaum; birke = schlank und dürr. Im Winter kahl, im Herbst rostig, im Frühling hell mit Blüten. */
function laubbaum(birke: boolean, zeit: Jahreszeit): THREE.BufferGeometry {
  const g = new Geo(), q = rng(birke ? 31 : 12), kahl = zeit === 'winter', R = birke ? m('#c9c3b6') : m('#6b5340'), A = birke ? m('#8f887c') : R;
  const F = zeit === 'herbst' ? (birke ? ['#c99a3a', '#b98430', '#d6ae52'] : ['#a9582a', '#c07a30', '#94492a']) : zeit === 'fruehling' ? (birke ? ['#93a956', '#a3b565'] : ['#87a04e', '#95ab5a', '#e3c9c4']) : birke ? ['#77743f', '#6b6a3b'] : ['#5f7038', '#6e7d40', '#54653a'];
  const H = birke ? 3.6 : 1.9;
  g.beam(R, 0, -0.3, 0, birke ? 0.2 : 0.05, H, 0.05, birke ? 0.11 : 0.19, birke ? 0.05 : 0.13, 5, true);
  if (birke) for (const y of [0.7, 1.5, 2.2]) g.add(box(0.2, 0.09, 0.2, 0), m('#3d3833'), 0.03 + y * 0.055, y, 0.02);
  const kr: [number, number, number, number][] = birke ? [[0.35, 3.7, 0.1, 0.62], [-0.5, 3.0, 0.25, 0.48], [0.75, 2.75, -0.3, 0.45], [0.05, 2.6, -0.55, 0.42]] : [[0.05, 3.1, 0, 1.25], [-0.85, 2.55, 0.35, 0.9], [0.85, 2.6, 0.3, 0.92], [0.05, 2.45, -0.85, 0.88]];
  for (const [i, [x, y, z, r]] of kr.entries()) {
    const y0 = birke ? 1.5 + i * 0.25 : 1.35; g.beam(A, birke ? 0.1 : 0.03, y0, 0, x, y, z, birke ? 0.045 : 0.09, 0.03, 3, true);
    if (kahl) for (let k = 0; k < 4; k++) { const a = k * 1.6 + i, l = r * 0.95; g.beam(A, x * 0.75, y0 + (y - y0) * 0.75, z * 0.75, x + Math.cos(a) * l, y + 0.25 + q() * l * 0.7, z + Math.sin(a) * l, 0.032, 0.012, 3, true); }
    else g.add(ball(r, 6, 4), m(F[i % F.length]!), x, y, z, q() * 0.5, q() * 6, q() * 0.5, 1, birke ? 0.95 : 0.82, 1);
  }
  return fertig(g, 0.5);
}

/** Grüner Saum am Wasser: Grasbüschel mit Schilfrohren und Kolben */
function schilf(): THREE.BufferGeometry {
  const g = new Geo(), q = rng(8);
  const halm = (a: number, d: number, l: number, h: number, b: number, c: string) => { const x = Math.cos(a) * d, z = Math.sin(a) * d, p = new THREE.BufferGeometry(); p.setAttribute('position', new THREE.Float32BufferAttribute([x - Math.sin(a) * b, 0, z + Math.cos(a) * b, x + Math.sin(a) * b, 0, z - Math.cos(a) * b, x + Math.cos(a) * l, h, z + Math.sin(a) * l], 3)); p.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.add(p, m(c, false)); };
  for (let i = 0; i < 24; i++) halm(i * 2.4, 0.1 + q() * 0.6, 0.2 + q() * 0.35, 0.35 + q() * 0.45, 0.045, ['#7d9442', '#6a8339', '#93a551'][i % 3]!);
  for (let i = 0; i < 12; i++) halm(i * 2.1, q() * 0.4, 0.1 + q() * 0.25, 1.0 + q() * 0.55, 0.04, ['#a3a35a', '#8b9a4c'][i % 2]!);
  for (let i = 0; i < 4; i++) { const a = i * 1.7, x = Math.cos(a) * 0.25, z = Math.sin(a) * 0.25; g.beam(m('#6b4526'), x, 1.15 + i * 0.08, z, x * 1.1, 1.42 + i * 0.08, z * 1.1, 0.04, 0.04, 4); }
  return fertig(g, 0.45);
}

/** Kipplore mit Erz auf einem Stück Gleis, daneben Holzstapel */
function lore(): THREE.BufferGeometry {
  const g = new Geo(), q = rng(6), E = m('#6e4a36'), D = m('#4c4541'), H = ['#77593e', '#8a6a49', '#694d36'];
  for (const s of [-1, 1]) g.add(box(0.07, 0.1, 3.4, 0), m('#6b5e54'), s * 0.42, 0.14, 0); for (let i = 0; i < 5; i++) g.add(box(1.3, 0.1, 0.2, 0), m(H[i % 3]!), 0, 0.06, -1.4 + i * 0.7);
  g.add(box(0.75, 0.14, 1.5, 0), D, 0, 0.5, 0); for (const s of [-1, 1]) for (const z of [-0.45, 0.45]) g.add(cyl(0.2, 0.2, 0.08, 8), D, s * 0.44, 0.34, z, 0, 0, PI / 2);
  g.add(cyl(0.95, 0.58, 0.72, 4, true), E, 0, 0.94, 0, 0, PI / 4, 0, 0.85, 1, 1.15); for (const s of [-1, 1]) g.add(box(0.1, 0.09, 1.62, 0), D, s * 0.57, 1.3, 0);
  g.add(ball(0.72, 7, 3, PI / 2), m('#57382b'), 0, 1.12, 0, 0, 0.5, 0, 0.8, 0.5, 1.1);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) g.add(cyl(0.17, 0.17, 2.4 + q() * 0.2, 6), m(H[(i + r) % 3]!), 1.6 + i * 0.35 + r * 0.175, 0.16 + r * 0.3, 0.2, PI / 2, 0, (q() - 0.5) * 0.04);
  return fertig(g, 0.4);
}
/** Schrott: Fässer, Rohr, Blech, Zahnrad; bleibt flach */
function schrott(): THREE.BufferGeometry {
  const g = new Geo(), R = ['#7c4a30', '#5f4a3e', '#8d5a36'];
  g.add(cyl(0.2, 0.2, 0.62, 7), m(R[0]!), 0.4, 0.18, 0.2, PI / 2, 0.6, 0); g.add(cyl(0.2, 0.22, 0.4, 7), m('#54656a'), -0.35, 0.16, 0.35);
  g.beam(m(R[1]!), -0.9, 0.05, -0.3, 0.7, 0.22, -0.5, 0.06, 0.06, 5); g.add(box(0.9, 0.04, 0.6, 0), m(R[2]!), -0.1, 0.12, -0.1, 0.12, 0.5, 0.1);
  g.add(cyl(0.34, 0.34, 0.09, 8), m('#4a4440'), 0.85, 0.08, -0.25, 0.25, 0, 0.1); for (let i = 0; i < 4; i++) g.add(box(0.2, 0.14, 0.17, 0), m(i % 2 ? '#3a3533' : '#6a4433'), Math.cos(i * 1.9) * 0.9, 0.04, Math.sin(i * 1.9) * 0.8, 0.2, i, 0.1);
  return fertig(g, 0.3);
}
/** Stück Feldsteinmauer mit Holzzaun, 4 m */
function mauer(): THREE.BufferGeometry {
  const g = new Geo(), q = rng(17), F = ['#94866f', '#81745f', '#a3957c'];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) g.add(box(0.66 + q() * 0.08, 0.34, 0.42 + q() * 0.06, 0.05), m(F[Math.floor(q() * 3)]!), -1.85 + i * 0.68 + r * 0.22, 0.12 + r * 0.32, 0, 0, (q() - 0.5) * 0.1, 0);
  return fertig(g, 0.4);
}

export type Deko = 'tanne' | 'kiefer' | 'palme' | 'schilf' | 'baum' | 'birke' | 'lore' | 'schrott' | 'mauer';
const BAU: Record<Deko, (z: Jahreszeit) => THREE.BufferGeometry> = {
  tanne: () => tanne(0), kiefer: () => tanne(1), palme, schilf, baum: (z) => laubbaum(false, z), birke: (z) => laubbaum(true, z), lore, schrott, mauer,
};
export const baueDeko = (d: Deko, z: Jahreszeit) => BAU[d](z);

/** Gras, Büsche und Felsen an Landschaft und Jahreszeit angleichen */
export function angleichen(g: Record<'gras' | 'busch' | 'felsA' | 'felsB', THREE.BufferGeometry>, kind: MapKind, zeit: Jahreszeit): void {
  if (kind === 'oase') { toenen(g.felsA, 1.35, 0.88, 0.68); toenen(g.felsB, 1.42, 0.9, 0.68); toenen(g.busch, 1.05, 0.96, 0.8); }
  if (kind === 'hochgebirge') { for (const f of [g.felsA, g.felsB]) toenen(f, 0.86, 0.94, 1.06, 0.88); toenen(g.gras, 0.62, 0.62, 0.52); toenen(g.busch, 0.62, 0.78, 0.72); }
  if (kind === 'revier') { for (const f of [g.felsA, g.felsB]) toenen(f, 0.74, 0.7, 0.7, 0.45); toenen(g.gras, 0.84, 0.82, 0.76, 0.2); toenen(g.busch, 0.8, 0.76, 0.7); }
  if (kind === 'stadt') { for (const f of [g.felsA, g.felsB]) toenen(f, 1, 1, 0.96, 0.5); toenen(g.gras, 0.9, 0.96, 0.75); toenen(g.busch, 0.72, 0.9, 0.6); }
  if (zeit === 'fruehling') { toenen(g.gras, 0.7, 0.96, 0.62); toenen(g.busch, 0.78, 1.12, 0.74); g.gras = bluehen(g.gras); }
  if (zeit === 'herbst') { toenen(g.gras, 1.12, 0.88, 0.5); toenen(g.busch, 1.3, 0.72, 0.42); }
  if (zeit === 'winter') { toenen(g.gras, 0.86, 0.8, 0.76, 0.2); toenen(g.busch, 0.8, 0.74, 0.74, 0.35); }
}
/** Ein paar kleine Blüten zwischen den Halmen */
function bluehen(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const F = ['#f0e6d2', '#e9b93c', '#b78bc4'].map((c) => new THREE.Color(c)), pos = [...(g.getAttribute('position').array as Float32Array)], nor = [...(g.getAttribute('normal').array as Float32Array)], col = [...(g.getAttribute('color').array as Float32Array)], q = rng(3);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.2, d = 0.3 + q() * 0.6, x = Math.cos(a) * d, z = Math.sin(a) * d, y = 0.3 + q() * 0.22, r = 0.075, c = F[i % 3]!;
    for (const [dx, dz] of [[-r, -r], [-r, r], [r, r], [-r, -r], [r, r], [r, -r]] as const) { pos.push(x + dx, y, z + dz); nor.push(0, 1, 0); col.push(c.r, c.g, c.b); }
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.dispose(); return o;
}

/** Straßenmaske für den Boden: R = Abstand zur Mittellinie / 8 m, G = Mittelstreifen (an Kreuzungen aus) */
export function wegeTextur(map: GameMap): THREE.DataTexture {
  const n = 512, d = new Uint8Array(n * n * 2), ab = new Float32Array(n * n).fill(8), wer = new Int16Array(n * n).fill(-1), px = map.size / n;
  for (let i = 0; i < n * n; i++) d[i * 2] = 255;
  map.roads.forEach((r, nr) => {
    let lauf = 0;
    for (let k = 1; k < r.length; k++) {
      const a = r[k - 1]!, b = r[k]!, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); if (l < 1e-6) continue;
      const x0 = Math.max(Math.floor((Math.min(a.x, b.x) - 8) / px), 0), x1 = Math.min(Math.ceil((Math.max(a.x, b.x) + 8) / px), n - 1), z0 = Math.max(Math.floor((Math.min(a.z, b.z) - 8) / px), 0), z1 = Math.min(Math.ceil((Math.max(a.z, b.z) + 8) / px), n - 1);
      for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
        const x = (ix + 0.5) * px, z = (iz + 0.5) * px, t = Math.min(Math.max(((x - a.x) * dx + (z - a.z) * dz) / (l * l), 0), 1), e = Math.hypot(x - a.x - dx * t, z - a.z - dz * t), i = iz * n + ix;
        const fremd = wer[i] !== -1 && wer[i] !== nr && ab[i]! < 5.5 && e < 5.5; // zwei Straßen: Kreuzung
        if (e < ab[i]!) { ab[i] = e; d[i * 2] = Math.round((e / 8) * 255); d[i * 2 + 1] = Math.round(255 * glatt(0.5 + 1.6 * Math.cos(((lauf + t * l) / 5) * PI * 2))); if (wer[i] !== -2) wer[i] = nr; }
        if (fremd) wer[i] = -2;
      }
      lauf += l;
    }
  });
  for (let i = 0; i < n * n; i++) if (wer[i] === -2) d[i * 2 + 1] = 0;
  const t = new THREE.DataTexture(d, n, n, THREE.RGFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

/** Alle Seen als ein Netz: flache Scheiben, die das Gelände am Ufer abschneidet. aTief = Wassertiefe in Metern */
export function baueWasser(map: GameMap, sh: Shared): THREE.Mesh | null {
  if (!map.water.length) return null;
  const pos: number[] = [], tief: number[] = [], idx: number[] = [], R = 16, S = 48;
  for (const w of map.water) {
    const o = pos.length / 3;
    for (let r = 0; r <= R; r++) for (let s = 0; s < S; s++) { const d = w.r * 1.3 * Math.sqrt(r / R), a = (s / S) * PI * 2, x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d; pos.push(x, w.y, z); tief.push(w.y - heightAt(map, x, z)); }
    for (let r = 0; r < R; r++) for (let s = 0; s < S; s++) { const a = o + r * S + s, b = o + r * S + ((s + 1) % S), c = a + S, d = b + S; idx.push(a, b, c, b, d, c); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aTief', new THREE.Float32BufferAttribute(tief, 1)); g.setIndex(idx);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const mat = patch(new THREE.MeshPhongMaterial({ transparent: true, depthWrite: false, shininess: 110, specular: 0x2c2c2c }), sh, 'gw-wasser', (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aTief; varying float vTief;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTief = aTief;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTief; uniform vec3 uSun;' + mitSchnee(s.fragmentShader))
      .replace('#include <color_fragment>', /* glsl */ `
vec2 wp = vWP.xz; vec4 w1 = texture2D(uNoise, wp * .045 + uTime * vec2(.006, .004)), w2 = texture2D(uNoise, wp * .16 - uTime * vec2(.011, .015)), w3 = texture2D(uNoise, wp.yx * .47 + uTime * vec2(.02, -.013));
float ti = max(vTief, 0.), tq = 1. - exp(-ti * 1.5), eis = smoothstep(.45, .8, uSchnee);
vec3 wc = mix(vec3(.13,.40,.36), vec3(.008,.13,.175), tq); wc *= .9 + .2 * w1.r;
float welle = sin((ti * 9. + w2.r * 2.2 - uTime * .7)), schaum = (1. - smoothstep(.05, .13, ti + (w3.r - .5) * .12)) * .75 + smoothstep(.72, 1., welle) * (1. - smoothstep(.10, .42, ti)) * smoothstep(.4, .6, w3.g) * .35;
wc = mix(wc, vec3(.62,.66,.60), clamp(schaum, 0., 1.));
wc = mix(wc, mix(vec3(.36,.47,.53), vec3(.62,.68,.73), smoothstep(.35, .65, w1.g)), eis);
diffuseColor = vec4(wc, mix(smoothstep(-.03, .10, vTief) * mix(.72, .97, tq), 1., eis));`)
      .replace('#include <normal_fragment_maps>', 'vec3 wn = normalize(vec3((w1.b + w2.b * .8 + w3.b * .7 - 1.25) * .13, 1., (w1.a + w2.a * .8 + w3.a * .7 - 1.25) * .13) * vec3(1. - eis * .8, 1., 1. - eis * .8)); normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);')
      .replace('/*POST*/', /* glsl */ `/*POST*/
{ vec3 V = normalize(cameraPosition - vWP); float fr = .05 + .75 * pow(max(1. - max(dot(V, wn), 0.), 0.), 4.);
#if NUM_HEMI_LIGHTS > 0
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hemisphereLights[0].skyColor * .26, fr * (1. - eis));
#endif
#if NUM_DIR_LIGHTS > 0
  float glanz = pow(max(dot(normalize(reflect(-V, normalize(wn + vec3(w3.b - .5, 0., w3.a - .5) * .55))), uSun), 0.), 60.) * smoothstep(.56, .74, w3.r); // Glitzern
  gl_FragColor.rgb += directionalLights[0].color * glanz * .16 * (1. - eis);
#endif
}`);
  });
  const o = new THREE.Mesh(g, mat); o.receiveShadow = true; o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = -1; return o;
}
