import * as THREE from 'three';
import type { BuildingKind } from '../shared/types';
import { buildBuildings, type BuildPart } from './buildings';
import { Geo, ball, box, cyl, rng, type Mat } from './geo';
import { DARK, HOLZ, LACK, LACK2, SALZ, SALZ2, STAHL, TEAM, buildUnits, type UnitPart } from './units';

const PI = Math.PI;
export type PartName = UnitPart | BuildPart | 'geruest' | 'salz' | 'truemmer' | 'geschoss' | 'rakete' | 'flagge';

/** Bauteile; jedes wird zu genau einem InstancedMesh. */
export function buildParts(): Record<PartName, THREE.BufferGeometry> {
  const r: Partial<Record<PartName, THREE.BufferGeometry>> = {};
  buildUnits(r); buildBuildings(r);

  // ---- Gerüst (Einheitswürfel, Grundfläche -0.5..0.5, Höhe 0..1)
  {
    const g = new Geo();
    const e = 0.5, t = 0.012;
    for (const x of [-e, e]) for (const z of [-e, e]) g.beam(HOLZ, x, -0.15, z, x, 1.05, z, t * 1.3, t * 1.3, 4);
    for (const y of [0.3, 0.62, 0.94]) {
      for (const s of [-e, e]) { g.beam(HOLZ, -0.54, y, s, 0.54, y, s, t, t, 4); g.beam(HOLZ, s, y, -0.54, s, y, 0.54, t, t, 4); }
    }
    for (const s of [-e, e]) { g.beam(STAHL, -e, 0, s, e, 0.62, s, t * 0.7, t * 0.7, 4); g.beam(STAHL, s, 0, e, s, 0.62, -e, t * 0.7, t * 0.7, 4); }
    g.add(box(1.06, 0.012, 0.1, 0.004), HOLZ, 0, 0.63, 0.5); g.add(box(0.1, 0.012, 1.06, 0.004), HOLZ, -0.5, 0.31, 0);
    r.geruest = g.build(0);
  }

  // ---- Salzvorkommen: verwachsene Würfel, wie Steinsalz wirklich wächst
  {
    const g = new Geo(), rnd = rng(11);
    g.add(cyl(1.3, 1.8, 0.4, 9), { ...SALZ2, glow: 0 }, 0, 0.05, 0);
    const K: [number, number, number, number][] = [[0, 0, 1.35, 1.0], [0.85, 0.35, 0.95, 0.55], [-0.8, 0.4, 1.0, 0.6], [0.2, -0.85, 0.95, 0.7], [-0.2, 1.0, 0.7, 0.4], [1.15, -0.55, 0.62, 0.35], [-1.15, -0.45, 0.7, 0.35], [0.25, 0.25, 0.8, 1.75], [-0.3, -0.35, 0.6, 1.6]];
    K.forEach(([x, z, w, y], i) => g.add(box(w, w * (1 + rnd() * 0.35), w, 0.05), i % 3 === 1 ? SALZ2 : SALZ, x, y, z, (rnd() - 0.5) * 0.7, rnd() * 3, (rnd() - 0.5) * 0.7));
    for (let i = 0; i < 9; i++) { const a = i * 0.75, d = 1.45 + rnd() * 0.55, q = 0.16 + rnd() * 0.24; g.add(box(q, q, q, 0), i % 2 ? SALZ : SALZ2, Math.cos(a) * d, 0.12, Math.sin(a) * d, rnd(), rnd() * 3, 0); }
    r.salz = g.build(0.3);
  }

  // ---- Kleinteile
  { const g = new Geo(); g.add(box(0.5, 0.1, 0.36, 0), LACK); g.add(box(0.24, 0.05, 0.3, 0), TEAM, 0.05, 0.07, 0); g.add(box(0.2, 0.2, 0.4, 0), DARK, 0.12, -0.05, 0); r.truemmer = g.build(0); }
  { const g = new Geo(); g.add(box(1, 1, 1, 0.3), { c: '#ffffff', team: 1, glow: 1, metal: 0 }); r.geschoss = g.build(0); }
  {
    const g = new Geo();
    g.add(cyl(0.07, 0.07, 0.75, 6), LACK2, 0, 0, 0, PI / 2); g.add(cyl(0, 0.13, 0.34, 6), STAHL, 0, 0, 0.5, PI / 2);
    for (let i = 0; i < 2; i++) g.add(box(0.36, 0.02, 0.18, 0), DARK, 0, 0, -0.32, 0, 0, (i * PI) / 2);
    r.rakete = g.build(0);
  }
  { // Fahne: Tuch mit eingebautem Wellenwurf
    const g = new Geo();
    g.beam(STAHL, 0, 0, 0, 0, 3.1, 0, 0.06, 0.04, 5); g.add(ball(0.09, 6, 4), STAHL, 0, 3.13, 0); g.add(cyl(0.22, 0.34, 0.16, 7), DARK, 0, 0.06, 0);
    const w = 1.35, n = 5, wave = (k: number) => Math.sin((k / n) * 5) * 0.13 * (k / n + 0.25);
    for (let k = 0; k < n; k++) for (const s of [1, -1]) {
      const x0 = 0.05 + (k * w) / n, x1 = 0.05 + ((k + 1) * w) / n, z0 = wave(k), z1 = wave(k + 1), p = new THREE.BufferGeometry();
      const q = [[x0, 2.15, z0], [x1, 2.12, z1], [x1, 2.92, z1], [x0, 2.98, z0]], o = s > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      p.setAttribute('position', new THREE.Float32BufferAttribute(o.flatMap((i) => q[i]!), 3)); p.computeVertexNormals();
      g.add(p, { ...TEAM, metal: 0, glow: 0.06 });
    }
    r.flagge = g.build(0);
  }
  return r as Record<PartName, THREE.BufferGeometry>;
}

/** Höhe und Grundfläche für Gerüst, Balken und Bauvorschau */
export const DIM: Record<BuildingKind, { h: number; w: number }> = {
  kommando: { h: 7.4, w: 7.8 }, kraftwerk: { h: 4.2, w: 4.4 }, salzwerk: { h: 4.4, w: 6.6 }, kaserne: { h: 2.6, w: 4.4 }, fabrik: { h: 4.6, w: 7 }, turm: { h: 3.2, w: 4.2 }, lage: { h: 4.4, w: 4.4 },
};
/** Zusatzteile der Gebäude in Ruhelage, für die Bauvorschau: Teil, x, y, z, Maßstab x/y/z */
export const EXTRA: Record<BuildingKind, [PartName, number, number, number, number, number, number][]> = {
  kommando: [['radar', -0.2, 2.98, -1.7, 1, 1, 1]], kraftwerk: [['turbine', -0.45, 1.85, 0.35, 1, 1, 1]], salzwerk: [], kaserne: [['flagge', 0.95, 0.35, -0.3, 1, 1, 1]],
  fabrik: [['tor', -0.75, 2.68, 1.56, 1, 2.15, 1]], turm: [['turmkopf', 0, 2.08, 0, 1, 1, 1], ['rohr', 0, 2.58, 1.0, 0.14, 0.14, 1.9]], lage: [['radar', -1.35, 1.72, 0.45, 0.82, 0.82, 0.82]],
};
/** kelp, coral, shell, ribs, pebbles, anchor, basalt */
export function buildProps(): Record<'kelp' | 'koralle' | 'muschel' | 'spanten' | 'kiesel' | 'basaltA' | 'basaltB' | 'basaltC', THREE.BufferGeometry> {
  const m = (c: string, flat = true): Mat => ({ c, flat, metal: 0 });
  const strip = (g: THREE.BufferGeometry) => { g.deleteAttribute('aMask'); return g; };
  const rnd = rng(21);

  const kelp = new Geo();
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + rnd() * 0.5, d = 0.15 + rnd() * 0.35, h = 1.0 + rnd() * 1.1, c = ['#7d7a2c', '#5f6b2c', '#8c6a28'][i % 3]!;
kelp.add(new THREE.CylinderGeometry(0.03, 0.15, h, 3, 2, true), m(c), Math.cos(a) * d, h / 2 - 0.05, Math.sin(a) * d, Math.sin(a) * 0.28, -a, -Math.cos(a) * 0.28, 1.2, 1, 0.45);
  }
  const coral = new Geo();
  const cc = ['#e8745a', '#d9566a', '#f0a07a'];
  const branch = (x: number, y: number, z: number, dx: number, dz: number, len: number, r: number, depth: number, c: string) => {
    const X = x + dx * len, Y = y + len * 0.85, Z = z + dz * len;
    coral.beam(m(c, false), x, y, z, X, Y, Z, r, r * 0.75, 4);
    if (depth > 0) for (let i = 0; i < 2; i++) branch(X, Y, Z, (rnd() - 0.5) * 1.5, (rnd() - 0.5) * 1.5, len * 0.7, r * 0.72, depth - 1, c);
    else coral.add(ball(r * 1.4, 4, 2), m(c, false), X, Y, Z);
  };
  for (let i = 0; i < 3; i++) { const a = i * 2.1; branch(Math.cos(a) * 0.25, -0.1, Math.sin(a) * 0.25, Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.5, 0.13, 2, cc[i]!); }

  const shell = new Geo(); // Spiralschnecke, halb eingesunken
  for (let i = 0; i < 6; i++) shell.add(cyl(0.34 - i * 0.055, 0.44 - i * 0.06, 0.24, 8), m(i % 2 ? '#e9c9a4' : '#c98568'), 0.1 * i - 0.1, 0.2 + i * 0.03, i * 0.2 - 0.4, PI / 2 - 0.1, 0.15, 0);
  shell.add(ball(0.34, 8, 5), m('#f3dfc4', false), -0.12, 0.2, -0.5);

  const ribs = new Geo(); // Schiffsgerippe
  ribs.beam(m('#4a3526'), 0, 0.1, -7, 0, 0.1, 7, 0.32, 0.32, 5);
  for (let i = 0; i < 8; i++) {
    const z = -6 + i * 1.7, s = Math.sin(((i + 1) / 9) * PI), rad = 1.5 + s * 1.7, br = i === 3 || i === 6;
    for (const side of [-1, 1]) {
      const arc = br && side > 0 ? 0.75 : 1.75 + rnd() * 0.25; let px = 0, py = 0;
      for (let k = 1; k <= 5; k++) {
        const a = (k / 5) * arc, x = Math.sin(a) * rad * side, y = (1 - Math.cos(a)) * rad * 0.95;
        ribs.beam(m(k % 2 ? '#5c4230' : '#6a4d38'), px, py, z, x, y, z, 0.24 - k * 0.022, 0.22 - k * 0.022, 5); px = x; py = y;
      }
    }
  }
  for (const s of [-1, 1]) ribs.beam(m('#76563c'), s * 2.2, 1.0, -4.4, s * 2.6, 1.05, 2.2, 0.14, 0.14, 4);

  const peb = new Geo();
  for (let i = 0; i < 5; i++) { const a = rnd() * 7, d = rnd() * 0.9, s = 0.08 + rnd() * 0.16; peb.add(ball(1, 5, 3), m(['#8c7a72', '#5f5a62', '#b39a84'][i % 3]!), Math.cos(a) * d, s * 0.15, Math.sin(a) * d, rnd() * 0.4, rnd() * 6, 0, s); }

  const basalt = (seed: number, tall: number) => {
    const g = new Geo(), q = rng(seed), hex: Mat[] = [m('#625e68'), m('#504d58'), m('#736c74')];
    for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) {
      const x = (u + v * 0.5) * 0.4, z = v * 0.347, d = Math.hypot(x, z);
      if (d > 0.95 || (d > 0.75 && q() < 0.3)) continue;
      const h = Math.max(0.16, (1.0 - d * 0.78) * tall * (0.65 + q() * 0.6)), lean = 0.1;
      const px = x + x * h * lean, pz = z + z * h * lean, rx = z * lean * 1.5, rz = -x * lean * 1.5, k = Math.floor(q() * 3);
      g.add(cyl(0.215, 0.24, h + 0.8, 6, true), hex[k]!, px, h / 2 - 0.4, pz, rx, 0, rz);
      g.add(new THREE.CircleGeometry(0.215, 6, PI / 2).rotateX(-PI / 2).translate(0, (h + 0.8) / 2, 0), q() < 0.5 ? m('#a8907c') : hex[k]!, px, h / 2 - 0.4, pz, rx, 0, rz);
    }
    for (let i = 0; i < 5; i++) { const a = q() * 7; g.add(box(0.42, 0.3, 0.34, 0), hex[i % 3]!, Math.cos(a) * 1.0, 0.05, Math.sin(a) * 1.0, q(), q() * 6, q()); }
    return strip(g.build(0.45));
  };
  return {
    kelp: strip(kelp.build(0.5)), koralle: strip(coral.build(0.4)), muschel: strip(shell.build(0.3)), spanten: strip(ribs.build(0.4)), kiesel: strip(peb.build(0.3)),
    basaltA: basalt(3, 1.5), basaltB: basalt(8, 1.0), basaltC: basalt(15, 2.0),
  };
}
