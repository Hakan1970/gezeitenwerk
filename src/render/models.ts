import * as THREE from 'three';
import type { BuildingKind, Kind } from '../shared/types';
import { MINEN, buildBuildings, type BuildPart } from './buildings';
import { Geo, ball, box, cyl, rng, type Mat } from './geo';
import { buildNeu, type NeuPart } from './neu';
import { DARK, HOLZ, LACK, LACK2, SALZ, SALZ2, STAHL, TEAM, buildUnits, type UnitPart } from './units';

const PI = Math.PI;
export type PartName = UnitPart | BuildPart | NeuPart | 'geruest' | 'salz' | 'truemmer' | 'geschoss' | 'rakete' | 'flagge';

/** Bauteile; jedes wird zu genau einem InstancedMesh. */
export function buildParts(): Record<PartName, THREE.BufferGeometry> {
  const r: Partial<Record<PartName, THREE.BufferGeometry>> = {};
  buildUnits(r); buildBuildings(r); buildNeu(r);

  // ---- Gerüst (Einheitswürfel, Grundfläche -0.5..0.5, Höhe 0..1)
  {
    const g = new Geo();
    const e = 0.5, t = 0.0085;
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

/** Was es nur als Blender-Modell gibt, borgt sich ein Bauteil, solange das Modell noch lädt */
const ERSATZ: Partial<Record<Kind, PartName>> = { flakturm: 'turm', attrappe: 'turm', kraehe: 'jet', krad: 'spaeher', rollbunker: 'lkw', habicht: 'transport', lanze: 'werfer', zwilling: 'panzer', maulwurf: 'bohrer', flicken: 'panzer', hornisse: 'drohne', rausch: 'stoerer', zoll: 'lage', tiefschacht: 'lage', kontor: 'lage' };
export const teil = (k: Kind): PartName => ERSATZ[k] ?? (k as PartName);

/** Höhe und Grundfläche für Gerüst, Balken und Bauvorschau */
export const DIM: Record<BuildingKind, { h: number; w: number }> = {
  kommando: { h: 7.4, w: 7.8 }, kraftwerk: { h: 3.6, w: 4.4 }, salzwerk: { h: 4.4, w: 6.6 }, kaserne: { h: 2.6, w: 4.4 }, fabrik: { h: 4.6, w: 7 }, turm: { h: 3.2, w: 4.2 }, lage: { h: 4.4, w: 4.4 }, flugplatz: { h: 4.6, w: 9.4 }, haus: { h: 5, w: 5 },
  flakturm: { h: 3.4, w: 4.2 }, attrappe: { h: 3.2, w: 4.2 },
  bunker: { h: 2.2, w: 4.4 }, minen: { h: 0.4, w: 3.8 }, stollen: { h: 2.8, w: 4.4 }, mast: { h: 5.8, w: 3.4 },
  blockwerk: { h: 6.6, w: 9.4 }, grubenkopf: { h: 9.6, w: 9.4 }, schwarmhof: { h: 6.4, w: 9.4 },
  hubplatz: { h: 3.6, w: 7 }, geschuetz: { h: 4.9, w: 9.4 }, schmiede: { h: 7.4, w: 9.4 },
  zoll: { h: 4.2, w: 5.4 }, tiefschacht: { h: 7.4, w: 5.4 }, kontor: { h: 4.8, w: 5.4 },
};
/** Zusatzteile der Gebäude in Ruhelage, für die Bauvorschau: Teil, x, y, z, Maßstab x/y/z */
export const EXTRA: Record<BuildingKind, [PartName, number, number, number, number, number, number][]> = {
  kommando: [['radar', -0.2, 2.98, -1.7, 1, 1, 1]], kraftwerk: [], salzwerk: [], kaserne: [['flagge', 0.95, 0.35, -0.3, 1, 1, 1]],
  fabrik: [], turm: [['turmkopf', 0, 2.08, 0, 1, 1, 1], ['rohr', 0, 2.58, 1.0, 0.14, 0.14, 1.9]], lage: [['radar', -1.35, 1.72, 0.45, 0.82, 0.82, 0.82]], flugplatz: [['radar', -3.4, 3.95, -3.6, 0.6, 0.6, 0.6]], haus: [],
  flakturm: [['turmkopf', 0, 2.08, 0, 1, 1, 1], ['rohr', 0, 2.58, 1.0, 0.14, 0.14, 1.9]], attrappe: [['turmkopf', 0, 2.08, 0, 1, 1, 1], ['rohr', 0, 2.58, 1.0, 0.14, 0.14, 1.9]],
  bunker: [], minen: MINEN.map(([x, z]) => ['mine', x, 0, z, 1, 1, 1]), stollen: [], mast: [['gitter', 0, 5.6, 0, 1, 1, 1]],
  blockwerk: [], grubenkopf: [['seilrad', -1.6, 9.0, -2.1, 1, 1, 1], ['seilrad', -1.6, 9.0, -1.1, 1, 1, 1]], schwarmhof: [],
  hubplatz: [['windsack', 2.8, 3.4, -2.8, 1, 1, 1]], geschuetz: [['katze', 1.6, 3.75, -1.8, 1, 1, 1]], schmiede: [['bohrkopf', 3.0, 1.9, 2.05, 0.95, 0.95, 0.95]],
  zoll: [], tiefschacht: [], kontor: [],
};
/** Trockengras mit Steinen, Busch, geschichteter Fels */
export function buildProps(): Record<'gras' | 'busch' | 'felsA' | 'felsB', THREE.BufferGeometry> {
  const m = (c: string, flat = true): Mat => ({ c, flat, metal: 0 });
  const strip = (g: THREE.BufferGeometry) => { g.deleteAttribute('aMask'); return g; };
  const rnd = rng(21);

  const gras = new Geo(); // Horst aus schmalen Halmen, nach außen geneigt
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, d = 0.05 + rnd() * 0.42, h = 0.26 + rnd() * 0.42, l = 0.06 + rnd() * 0.26 + d, b = 0.03 + rnd() * 0.02, x = Math.cos(a) * d, z = Math.sin(a) * d, p = new THREE.BufferGeometry();
    p.setAttribute('position', new THREE.Float32BufferAttribute([x - Math.sin(a) * b, 0, z + Math.cos(a) * b, x + Math.sin(a) * b, 0, z - Math.cos(a) * b, x + Math.cos(a) * l, h, z + Math.sin(a) * l], 3));
    p.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); gras.add(p, m(['#cdb878', '#b7a062', '#ddcb94', '#a39058'][i % 4]!, false));
  }
  const busch = new Geo(); // flacher, sparriger Dornbusch
  for (let i = 0; i < 6; i++) { const a = i * 1.05, d = i ? 0.38 + rnd() * 0.2 : 0, r = 0.3 + rnd() * 0.16; busch.add(ball(r, 6, 4), m(['#8d8659', '#777350', '#9b9166'][i % 3]!), Math.cos(a) * d, r * 0.7 + (i ? 0 : 0.14), Math.sin(a) * d, rnd(), rnd() * 3, rnd(), 1.1, 0.8, 1); }
  for (let i = 0; i < 7; i++) { const a = i * 0.9; busch.beam(m('#7a6245'), Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1, Math.cos(a) * 0.62, 0.55 + rnd() * 0.35, Math.sin(a) * 0.62, 0.025, 0.012, 3); }

  for (let i = 0; i < 7; i++) { const a = rnd() * 7, d = 0.5 + rnd() * 1.1, s = 0.05 + rnd() * rnd() * 0.17; gras.add(ball(1, 5, 3), m(['#8c7a68', '#6f6255', '#a98f74'][i % 3]!), Math.cos(a) * d, s * 0.2, Math.sin(a) * d, rnd() * 0.4, rnd() * 6, 0, s, s * 0.75, s); }

  /** Block aus versetzten Steinplatten, jede Lage in eigener Farbe */
  const fels = (seed: number, lagen: number, h: number) => {
    const g = new Geo(), q = rng(seed), F = ['#96735a', '#785a48', '#b3957a', '#6a584c', '#a18168'];
    let y = -0.3, ox = 0, oz = 0;
    for (let i = 0; i < lagen; i++) {
      const d = h * (0.6 + q() * 0.8), r = 1.05 * (1 - (i / lagen) * 0.5) * (0.85 + q() * 0.25), ecken = 6 + Math.floor(q() * 2);
      const c = cyl(r * 0.96, r, d, ecken), p = c.getAttribute('position'), z = Array.from({ length: ecken }, () => 0.78 + q() * 0.34);
      for (let k = 0; k < p.count; k++) { const w = Math.atan2(p.getX(k), p.getZ(k)), e = z[((Math.round((w / (PI * 2)) * ecken) % ecken) + ecken) % ecken]!; p.setX(k, p.getX(k) * e); p.setZ(k, p.getZ(k) * e); }
      g.add(c, m(F[(i + seed) % F.length]!), ox, y + d / 2, oz, (q() - 0.5) * 0.09, q() * 0.5, (q() - 0.5) * 0.09, 1, 1, 0.82);
      y += d * 0.93; ox += (q() - 0.5) * 0.22; oz += (q() - 0.5) * 0.18;
    }
    for (let i = 0; i < 5; i++) { const a = q() * 7; g.add(box(0.3 + q() * 0.3, 0.22, 0.32, 0.04), m(F[i % 5]!), Math.cos(a) * 1.15, 0.03, Math.sin(a) * 1.05, q() * 0.4, q() * 6, q() * 0.4); }
    return strip(g.build(0.4));
  };
  return { gras: strip(gras.build(0.35)), busch: strip(busch.build(0.5)), felsA: fels(3, 4, 0.34), felsB: fels(15, 5, 0.4) };
}
