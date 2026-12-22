import * as THREE from 'three';
import { Geo, ball, box, cyl, lathe, torus, rng, type Mat } from './geo';
import { DARK, GLAS, GUMMI, HOLZ, LACK, LACK2, LAMPE, LOCH, PLANE, SACK, SALZ, SALZ2, STAHL, TEAM } from './units';
import { LUEFTER, TOR } from './materials';

const BETON: Mat = { c: '#9a9180', metal: 0.03, flat: true, lack: true };
const BETON2: Mat = { c: '#7b7467', metal: 0.03, flat: true, lack: true };
const PUTZ: Mat = { c: '#c4b28a', metal: 0.03, flat: true, wand: true };
const BLECH: Mat = { c: '#8b8f88', metal: 0.3, flat: true, lack: true };
const BLECH2: Mat = { c: '#6d716b', metal: 0.3, flat: true, lack: true };
const DACH: Mat = { c: '#6f6352', metal: 0.05, flat: true, lack: true };
const ROT: Mat = { c: '#b8442c', metal: 0.05, flat: true };
const WEISS: Mat = { c: '#ded8c8', metal: 0.03, flat: true };
const GELB: Mat = { c: '#d09c2e', metal: 0.05, flat: true };
const PI = Math.PI;

export type BuildPart = 'kommando' | 'radar' | 'kraftwerk' | 'turbine' | 'salzwerk' | 'kaserne' | 'fabrik' | 'turm' | 'turmkopf' | 'lage' | 'flugplatz' | 'bunker' | 'minen' | 'mine' | 'stollen' | 'mast' | 'gitter' | 'blockwerk' | 'grubenkopf' | 'schwarmhof' | 'brocken' | 'seilrad' | 'frachtdrohne' | 'zierH' | 'zierV' | 'zierT';

/** Lage der vier Minen im Feld; sie gehen in dieser Reihenfolge hoch, die letzte zuerst */
export const MINEN: readonly (readonly [number, number])[] = [[-0.95, -0.8], [0.85, 0.95], [0.95, -0.75], [-0.8, 0.9]];

/** Sandsackreihe von a nach b, zwei Lagen */
function saecke(g: Geo, ax: number, az: number, bx: number, bz: number, y = 0.5, lagen = 2): void {
  const l = Math.hypot(bx - ax, bz - az), n = Math.max(Math.round(l / 0.5), 1), ry = Math.atan2(bx - ax, bz - az);
  for (let k = 0; k < lagen; k++) for (let i = 0; i < n - (k % 2); i++) {
    const t = (i + 0.5 + (k % 2) * 0.5) / n;
    g.add(box(0.36, 0.24, 0.52, 0.09), SACK, ax + (bx - ax) * t, y + 0.12 + k * 0.21, az + (bz - az) * t, 0, ry, 0);
  }
}
/** Betonplatte, die auch am Hang nicht in der Luft hängt */
const platte = (g: Geo, w: number, d: number, top = 0.5, x = 0, z = 0): Geo => g.add(box(w, 2.4, d, 0.12), BETON2, x, top - 1.2, z);
/** Satteldach, First entlang z */
function dach(g: Geo, m: Mat, x: number, y: number, z: number, w: number, h: number, d: number, rippen = 0): void {
  const a = Math.atan2(h, w / 2), l = Math.hypot(h, w / 2);
  for (const s of [-1, 1]) {
    g.add(box(l + 0.12, 0.1, d, 0), m, x + s * w * 0.25, y + h / 2, z, 0, 0, -s * a);
    for (let i = 0; i < rippen; i++) g.add(box(l + 0.1, 0.06, 0.07, 0), m, x + s * w * 0.25, y + h / 2 + 0.07, z - d / 2 + ((i + 0.5) * d) / rippen, 0, 0, -s * a);
  }
}
/** Giebel als flaches Dreieck */
function giebel(g: Geo, m: Mat, x: number, y: number, z: number, w: number, h: number): void {
  const t = new THREE.BufferGeometry();
  t.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, 0, h, 0], 3)); t.computeVertexNormals();
  g.add(t, m, x, y, z);
}
const fass = (g: Geo, x: number, y: number, z: number, m: Mat) => { g.add(cyl(0.2, 0.2, 0.56, 8), m, x, y + 0.28, z); };

export function buildBuildings(r: Partial<Record<BuildPart, THREE.BufferGeometry>>): void {
  // ---- Kommandozentrale: Stabsgebäude, Lagezentrum, Funkmast, Landefläche
  {
    const g = new Geo();
    platte(g, 8.0, 7.8);
    // Hauptbau
    g.add(box(4.6, 2.3, 3.0, 0.08), PUTZ, -1.4, 1.6, -1.9);
    g.add(box(4.8, 0.3, 3.2, 0.05), TEAM, -1.4, 2.8, -1.9); g.add(box(4.4, 0.1, 2.8, 0), DACH, -1.4, 2.95, -1.9);
    // Obergeschoss mit Fensterband
    g.add(box(2.7, 1.5, 2.2, 0.08), PUTZ, -2.05, 3.65, -2.0);
    g.add(box(2.8, 0.55, 2.3, 0.02), GLAS, -2.05, 3.85, -2.0); for (let i = 0; i < 5; i++) g.add(box(0.1, 0.56, 0.08, 0), PUTZ, -3.25 + i * 0.6, 3.85, -0.83);
    g.add(box(3.0, 0.2, 2.5, 0.05), BETON, -2.05, 4.45, -2.0);
    // Eingang und Fenster
    g.add(box(1.5, 0.16, 0.9, 0.03), TEAM, -1.4, 2.0, 0.0); g.add(box(0.9, 1.35, 0.08, 0), LOCH, -1.4, 1.2, -0.38);
    for (const s of [-1, 1]) g.beam(STAHL, -1.4 + s * 0.65, 0.5, 0.35, -1.4 + s * 0.65, 1.95, 0.35, 0.05, 0.05, 5);
    for (const x of [-3.2, -2.45, -0.35, 0.4]) { g.add(box(0.5, 0.6, 0.06, 0), GLAS, x, 1.75, -0.4); g.add(box(0.6, 0.08, 0.12, 0), BETON, x, 1.4, -0.38); }
    // Anbau rechts mit Klimakästen
    g.add(box(2.0, 1.6, 2.6, 0.08), BETON, 2.2, 1.25, -2.1); g.add(box(2.1, 0.18, 2.7, 0.04), TEAM, 2.2, 2.1, -2.1);
    g.add(box(0.7, 0.4, 0.7, 0.04), BLECH, 1.8, 2.4, -2.6); g.add(cyl(0.24, 0.24, 0.05, 8), LOCH, 1.8, 2.63, -2.6);
    g.add(box(0.7, 0.36, 0.5, 0.04), BLECH, 0.3, 3.18, -2.7);
    // Gittermast mit rot-weißen Feldern
    const mx = 2.9, mz = -2.6, my = 2.1, mh = 7.2;
    for (let k = 0; k < 5; k++) {
      const y0 = my + (k * mh) / 5, y1 = my + ((k + 1) * mh) / 5, w0 = 0.52 - k * 0.09, w1 = 0.52 - (k + 1) * 0.09, m = k % 2 ? WEISS : ROT;
      for (let i = 0; i < 4; i++) {
        const c = [1, -1, -1, 1][i]!, d = [1, 1, -1, -1][i]!, c2 = [-1, -1, 1, 1][i]!, d2 = [1, -1, -1, 1][i]!;
        g.beam(m, mx + c * w0, y0, mz + d * w0, mx + c * w1, y1, mz + d * w1, 0.055, 0.05, 4, true);
        g.beam(m, mx + c * w0, y0, mz + d * w0, mx + c2 * w1, y1, mz + d2 * w1, 0.03, 0.03, 3, true);
      }
    }
    g.beam(STAHL, mx, my + mh, mz, mx, my + mh + 1.3, mz, 0.05, 0.03, 5); g.add(ball(0.12, 6, 4), { ...LAMPE, c: '#ff5a3c', glow: 1 }, mx, my + mh + 0.1, mz);
    for (const [x, y, rad] of [[0.5, 5.2, 0.42], [-0.45, 6.6, 0.32]] as const) g.add(lathe([[0, 0], [rad * 0.6, 0.07], [rad, 0.22]], 9), WEISS, mx + x, y, mz + 0.3, PI / 2 - 0.2);
    for (const x of [-3.2, -1.0]) g.beam(STAHL, x, 4.5, -2.8, x, 7.0 + (x > -2 ? 0.8 : 0), -2.8, 0.035, 0.015, 4);
    // Landefläche: Kreis mit Kreuz
    g.add(cyl(1.55, 1.6, 0.1, 20), DACH, 2.15, 0.54, 1.95);
    g.add(torus(1.36, 0.05, 20, PI * 2, 4), TEAM, 2.15, 0.59, 1.95, PI / 2); g.add(box(1.5, 0.03, 0.2, 0), WEISS, 2.15, 0.605, 1.95, 0, PI / 4); g.add(box(1.5, 0.03, 0.2, 0), WEISS, 2.15, 0.605, 1.95, 0, -PI / 4);
    for (let i = 0; i < 6; i++) g.add(ball(0.07, 5, 3), LAMPE, 2.15 + Math.cos(i * 1.047) * 1.52, 0.62, 1.95 + Math.sin(i * 1.047) * 1.52);
    // Hof: Sandsäcke, Fässer, Kisten, Suchscheinwerfer
    saecke(g, -3.8, 3.6, -1.9, 3.6); saecke(g, -3.8, 1.6, -3.8, 3.5); saecke(g, -0.8, 3.6, 0.2, 3.6);
    fass(g, -3.3, 0.5, 1.0, ROT); fass(g, -2.85, 0.5, 1.2, LACK2); g.add(box(0.8, 0.5, 0.55, 0.03), HOLZ, -3.1, 0.75, 2.6, 0, 0.3); g.add(box(0.6, 0.4, 0.5, 0.03), LACK2, -3.0, 1.2, 2.6, 0, 0.1);
    g.beam(STAHL, 0.2, 0.5, 3.1, 0.2, 2.3, 3.1, 0.06, 0.05, 5); g.add(cyl(0.2, 0.26, 0.3, 8), LACK2, 0.2, 2.4, 3.18, PI / 2 + 0.5); g.add(cyl(0.2, 0.2, 0.03, 8), LAMPE, 0.2, 2.33, 3.33, PI / 2 + 0.5);
    r.kommando = g.build(0.35);

    const d = new Geo(); // Drehradar, Drehpunkt auf dem Dach
    d.add(cyl(0.22, 0.3, 0.5, 8), STAHL, 0, 0.25, 0); d.add(box(0.5, 0.3, 0.4, 0.04), LACK2, 0, 0.6, -0.05);
    d.add(lathe([[0, 0], [0.55, 0.08], [1.05, 0.36], [0.98, 0.38], [0.5, 0.15], [0, 0.08]], 14), WEISS, 0, 1.05, 0.12, PI / 2 - 0.35, 0, 0);
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; d.beam(STAHL, Math.cos(a) * 0.8, 1.0 + Math.sin(a) * 0.75, 0.5 - Math.sin(a) * 0.25, 0, 1.36, 0.95, 0.025, 0.025, 3); } d.add(cyl(0.09, 0.09, 0.2, 6), TEAM, 0, 1.36, 0.95, PI / 2 - 0.35);
    r.radar = d.build(0);
  }

  // ---- Dieselkraftwerk: Generatorhalle, liegender Tank mit Auffangwanne, hoher Schornstein, Trafos (Lüfterrad extra)
  {
    const g = new Geo();
    platte(g, 4.4, 4.2, 0.4);
    // Halle mit Lamellentoren, Oberlicht und Lüftergehäuse
    g.add(box(2.5, 1.9, 2.5, 0.06), BLECH, -0.8, 1.35, -0.75); for (let i = 0; i < 6; i++) g.add(box(0.07, 1.8, 0.05, 0), BLECH2, -1.95 + i * 0.46, 1.35, 0.52);
    g.add(box(2.64, 0.26, 2.64, 0.04), TEAM, -0.8, 2.38, -0.75); g.add(box(2.4, 0.08, 2.4, 0), DACH, -0.8, 2.52, -0.75);
    for (const x of [-1.4, -0.25]) { g.add(box(0.86, 1.1, 0.06, 0), LOCH, x, 1.05, 0.54); for (let i = 0; i < 5; i++) g.add(box(0.86, 0.07, 0.07, 0), BLECH2, x, 0.68 + i * 0.2, 0.58, 0.5); }
    g.add(box(2.5, 0.12, 0.04, 0), GELB, -0.8, 1.8, 0.56); g.add(cyl(0.72, 0.78, 0.36, 14), BLECH2, -1.15, 2.72, -0.75); g.add(cyl(0.64, 0.64, 0.04, 14), LOCH, -1.15, 2.89, -0.75);
    g.add(box(0.6, 0.34, 1.5, 0.03), BLECH, -0.02, 2.7, -0.75);
    // Schornstein mit rot-weißen Ringen und Abgasrohr aus der Halle
    g.add(cyl(0.3, 0.42, 4.1, 10), BETON, 1.45, 2.45, -1.3); for (let i = 0; i < 3; i++) g.add(cyl(0.325 + i * 0.014, 0.338 + i * 0.014, 0.36, 10), i % 2 ? WEISS : ROT, 1.45, 4.3 - i * 0.36, -1.3);
    g.add(cyl(0.26, 0.26, 0.06, 10), LOCH, 1.45, 4.5, -1.3); g.beam(BLECH2, 0.3, 1.9, -1.3, 1.3, 1.9, -1.3, 0.2, 0.2, 8); g.add(box(0.8, 0.5, 0.8, 0.04), BETON2, 1.45, 0.6, -1.3);
    // Dieseltank auf Böcken in der Wanne
    g.add(box(1.5, 0.3, 2.3, 0.03), BETON, 1.35, 0.5, 0.75); g.add(cyl(0.52, 0.52, 1.9, 12), WEISS, 1.35, 1.16, 0.75, PI / 2); for (const s of [-1, 1]) { g.add(ball(0.52, 10, 4, PI / 2), WEISS, 1.35, 1.16, 0.75 + s * 0.95, s * PI / 2, 0, 0, 1, 0.4, 1); g.add(box(0.8, 0.4, 0.14, 0), BETON2, 1.35, 0.72, 0.75 + s * 0.6); }
    g.add(cyl(0.535, 0.535, 0.3, 12, true), TEAM, 1.35, 1.16, 0.75, PI / 2); g.add(cyl(0.12, 0.12, 0.16, 7), BLECH2, 1.35, 1.72, 0.4); g.beam(GELB, 1.35, 1.7, 1.2, 0.5, 1.7, 0.3, 0.05, 0.05, 5);
    // Trafo und Schaltschrank im Hof
    g.add(box(0.85, 0.8, 0.6, 0.05), LACK2, -1.45, 0.82, 1.4); for (let i = 0; i < 4; i++) g.add(box(0.05, 0.56, 0.68, 0), DARK, -1.74 + i * 0.2, 0.82, 1.4);
    for (const x of [-0.24, 0, 0.24]) { g.add(cyl(0.05, 0.08, 0.36, 6), WEISS, -1.45 + x, 1.38, 1.4); g.add(ball(0.06, 5, 3), STAHL, -1.45 + x, 1.6, 1.4); g.beam(DARK, -1.45 + x, 1.6, 1.4, -1.45 + x, 2.3, 0.55, 0.025, 0.025, 3); }
    g.add(box(0.5, 0.7, 0.3, 0.03), LACK, -0.35, 0.75, 1.5); g.add(box(0.26, 0.26, 0.03, 0), GELB, -0.35, 0.85, 1.67, 0, 0, PI / 4); fass(g, 0.3, 0.4, 1.7, ROT); fass(g, 0.3, 0.4, 1.25, LACK2);
    const w = new Geo(); // Lüfterrad auf dem Dach, dreht um y
    w.add(cyl(0.12, 0.12, 0.12, 7), STAHL, 0, 0, 0); for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; w.add(box(0.5, 0.03, 0.24, 0), { ...BLECH, c: '#c3c5bb' }, Math.cos(a) * 0.36, 0, -Math.sin(a) * 0.36, 0.35, a, 0); }
    g.merge(w, -1.15, 2.95, -0.75, 0, 0, LUEFTER); r.kraftwerk = g.build(0.35);
    const t = new Geo(); // Ausbau: zweite Turbine auf dem Hallendach mit eigenem Abgasrohr, Ursprung in Dachhöhe
    t.add(cyl(0.42, 0.42, 1.7, 12), BLECH, 0, 0.5, 0, PI / 2); for (const z of [-0.5, 0.5]) { t.add(cyl(0.46, 0.46, 0.16, 12), TEAM, 0, 0.5, z, PI / 2); t.add(box(0.7, 0.3, 0.14, 0), BETON2, 0, 0.12, z); }
    t.add(cyl(0.3, 0.42, 0.34, 12), GELB, 0, 0.5, 0.98, PI / 2); t.add(cyl(0.16, 0.18, 1.7, 8), BLECH2, 0, 1.4, -0.45); t.add(cyl(0.2, 0.2, 0.26, 8), ROT, 0, 2.1, -0.45); t.add(cyl(0.12, 0.12, 0.04, 8), LOCH, 0, 2.26, -0.45);
    r.turbine = t.build(0.2);
  }

  // ---- Salzwerk: Siebhalle, zwei Silos, Förderband, Halde, Abladerampe
  {
    const g = new Geo();
    platte(g, 6.6, 6.4);
    const silo = (x: number, z: number, h: number) => {
      g.add(cyl(0.95, 0.95, h, 12), BLECH, x, 0.5 + h / 2, z); g.add(cyl(0.2, 1.0, 0.55, 12), BLECH2, x, 0.5 + h + 0.27, z);
      g.add(cyl(0.975, 0.975, 0.5, 12, true), TEAM, x, h - 0.35, z); for (const k of [0.3, 0.55]) g.add(torus(0.96, 0.035, 12, PI * 2, 3), BLECH2, x, 0.5 + h * k, z, PI / 2);
      g.beam(STAHL, x + 0.7, 0.5, z + 0.72, x + 0.7, 0.6 + h, z + 0.72, 0.04, 0.04, 4);
    };
    silo(2.15, -2.05, 3.5); silo(2.15, 0.0, 2.9);
    g.add(box(3.7, 2.1, 2.5, 0.05), BLECH, -1.2, 1.55, -1.75); for (let i = 0; i < 9; i++) g.add(box(0.08, 2.0, 0.05, 0), BLECH2, -2.9 + i * 0.42, 1.55, -0.48);
    dach(g, DACH, -1.2, 2.6, -1.75, 3.9, 0.8, 2.7, 7); giebel(g, BLECH, -1.2, 2.6, -0.5, 3.7, 0.76);
    g.add(box(0.5, 0.12, 2.75, 0), TEAM, -1.2, 3.44, -1.75); g.add(box(1.1, 1.5, 0.07, 0), LOCH, -2.2, 1.25, -0.46);
    // Rampe vorn links, hier kippen die Laster ab
    g.add(box(2.6, 0.5, 1.9, 0.05), BETON, -1.6, 0.75, 1.75); g.add(box(1.9, 0.1, 1.3, 0), LOCH, -1.6, 1.0, 1.7);
    for (let i = 0; i < 4; i++) g.add(box(1.9, 0.05, 0.08, 0), STAHL, -1.6, 1.06, 1.25 + i * 0.3);
    for (let i = 0; i < 6; i++) g.add(box(0.4, 0.17, 0.05, 0), i % 2 ? DARK : GELB, -2.6 + i * 0.4, 0.86, 2.71);
    // Halde
    g.add(cyl(0.2, 1.3, 1.25, 9), SALZ, 1.45, 1.1, 2.0); const rnd = rng(4);
    for (let i = 0; i < 12; i++) { const a = i * 2.4, d = 0.5 + rnd() * 0.75, q = 0.2 + rnd() * 0.2; g.add(box(q, q, q, 0), i % 3 ? SALZ : SALZ2, 1.45 + Math.cos(a) * d, 1.55 - d * 0.85, 2.0 + Math.sin(a) * d, rnd() * 2, rnd() * 3, 0); }
    // Förderband von der Rampe zur Halde
    g.beam(DARK, -0.7, 1.2, 1.45, 1.2, 2.55, 1.75, 0.09, 0.09, 4); g.beam(DARK, -0.8, 1.2, 1.95, 1.1, 2.55, 2.25, 0.09, 0.09, 4);
    g.beam(GUMMI, -0.75, 1.24, 1.7, 1.15, 2.58, 2.0, 0.2, 0.2, 4); for (const s of [-0.24, 0.24]) g.beam(STAHL, 0.35, 0.5, 1.85 + s, 0.35, 2.0, 1.85 + s, 0.05, 0.05, 4);
    g.beam(BLECH2, 0.2, 3.0, -1.2, 1.5, 3.9, -1.9, 0.16, 0.16, 6);
    r.salzwerk = g.build(0.35);
  }

  // ---- Kaserne: Unterkunft, Mannschaftszelt, Wachposten
  {
    const g = new Geo();
    platte(g, 4.4, 4.4, 0.35);
    g.add(box(2.7, 1.25, 2.0, 0.05), PUTZ, -0.7, 0.95, -1.05); dach(g, TEAM, -0.7, 1.55, -1.05, 3.0, 0.8, 2.3, 6); giebel(g, PUTZ, -0.7, 1.55, -0.04, 2.7, 0.72);
    g.add(box(0.62, 0.95, 0.06, 0), LOCH, -0.7, 0.85, -0.03); g.add(box(0.8, 0.08, 0.5, 0), HOLZ, -0.7, 1.42, 0.18);
    for (const x of [-1.6, 0.2]) { g.add(box(0.5, 0.45, 0.05, 0), GLAS, x, 1.1, -0.03); g.add(box(0.6, 0.07, 0.1, 0), HOLZ, x, 0.84, 0); }
    // Zelt
    const zelt: Mat = { ...PLANE, c: '#8d8664', team: 0.12 };
    dach(g, zelt, 1.3, 0.62, 0.7, 1.5, 0.85, 2.3); for (const s of [-1, 1]) g.add(box(0.05, 0.5, 2.3, 0), zelt, 1.3 + s * 0.73, 0.55, 0.7);
    giebel(g, zelt, 1.3, 0.62, 1.78, 1.5, 0.8); g.add(box(1.46, 0.4, 0.04, 0), zelt, 1.3, 0.5, 1.77); g.add(box(0.36, 0.8, 0.05, 0), LOCH, 1.3, 0.72, 1.81);
    // Hof mit Sandsäcken, Zielscheibe und Gewehrständer
    saecke(g, -2.0, 2.0, -0.9, 2.0, 0.35, 3); saecke(g, -2.0, 0.9, -2.0, 1.9, 0.35, 3); saecke(g, 0.15, 2.0, 0.65, 2.0, 0.35, 2);
    g.beam(HOLZ, -1.5, 0.35, 1.0, -1.5, 1.2, 1.0, 0.04, 0.04, 4); g.add(cyl(0.28, 0.28, 0.05, 10), WEISS, -1.5, 1.25, 1.02, PI / 2); g.add(cyl(0.14, 0.14, 0.06, 8), ROT, -1.5, 1.25, 1.03, PI / 2);
    fass(g, 1.75, 0.35, -1.6, LACK2); fass(g, 1.3, 0.35, -1.75, ROT); g.add(box(0.7, 0.45, 0.5, 0.03), HOLZ, 1.55, 0.58, -1.05, 0, 0.25);
    r.kaserne = g.build(0.35);
  }

  // ---- Lagezentrum: zwei Container über Eck, Zelt, Antennenwald (Schüssel ist das Radar der Zentrale)
  {
    const g = new Geo();
    platte(g, 4.4, 4.4, 0.35);
    const kasten = (x: number, z: number, w: number, d: number, y: number) => {
      g.add(box(w, 1.25, d, 0.05), PUTZ, x, y + 0.63, z); g.add(box(w + 0.1, 0.14, d + 0.1, 0.03), TEAM, x, y + 1.3, z); g.add(box(w - 0.16, 0.06, d - 0.16, 0), DACH, x, y + 1.37, z);
    };
    kasten(-0.55, -1.25, 3.0, 1.5, 0.35); kasten(-1.35, 0.45, 1.4, 1.7, 0.35);
    g.add(box(2.2, 0.36, 0.05, 0), GLAS, -0.3, 1.25, -0.48); g.add(box(0.05, 0.36, 1.1, 0), GLAS, -0.63, 1.25, 0.5); g.add(box(0.55, 0.95, 0.06, 0), LOCH, -1.35, 0.85, 1.32); g.add(box(0.8, 0.07, 0.45, 0), TEAM, -1.35, 1.42, 1.5);
    // Kartentisch unter dem offenen Zelt
    const zelt: Mat = { ...PLANE, c: '#a39b78', team: 0.18 };
    dach(g, zelt, 1.0, 1.35, 0.95, 2.0, 0.6, 1.9); for (const a of [-0.92, 0.92]) for (const b of [0.1, 1.8]) g.beam(HOLZ, 1.0 + a, 0.35, b, 1.0 + a, 1.4, b, 0.045, 0.045, 4);
    g.add(box(0.95, 0.07, 0.65, 0), HOLZ, 1.0, 0.85, 1.05); g.add(box(0.8, 0.03, 0.5, 0), { c: '#7fb3bd', glow: 0.35, metal: 0 }, 1.0, 0.9, 1.05); g.add(box(0.2, 0.5, 0.2, 0), DARK, 1.0, 0.6, 1.05);
    // Antennenwald: Maste verschiedener Höhe mit Querstrahlern, Stäben und Kästen
    const M: [number, number, number, number][] = [[1.75, -1.75, 5.6, 0], [1.2, -1.75, 4.4, 1], [1.8, -1.0, 4.7, 2], [1.25, -1.0, 3.5, 1], [1.8, -0.35, 3.8, 0], [0.55, -1.7, 4.9, 2]];
    for (const [x, z, h, art] of M) {
      g.beam(STAHL, x, 0.35, z, x, h, z, 0.055, 0.03, 5);
      if (art === 0) for (let i = 0; i < 4; i++) { const l = 0.44 - i * 0.07, y = h - 0.15 - i * 0.3; g.beam(i % 2 ? WEISS : ROT, x - l, y, z, x + l, y, z, 0.032, 0.032, 4); g.beam(i % 2 ? WEISS : ROT, x, y, z - l, x, y, z + l, 0.032, 0.032, 4); }
      else if (art === 1) { for (let i = 0; i < 3; i++) { const a = i * 2.09; g.add(box(0.12, 0.6, 0.1, 0.02), WEISS, x + Math.sin(a) * 0.17, h - 0.3, z + Math.cos(a) * 0.17, 0, a, 0); } }
      else { g.add(torus(0.24, 0.03, 10, PI * 2, 4), WEISS, x, h + 0.2, z); g.beam(STAHL, x, h, z, x, h + 0.7, z, 0.02, 0.015, 3); }
    }
    g.add(ball(0.09, 6, 4), { ...LAMPE, c: '#ff5a3c', glow: 1 }, 1.75, 5.65, -1.75);
    g.add(box(0.6, 0.7, 0.45, 0.04), LACK2, 0.35, 0.7, -0.1); g.beam(GUMMI, 0.35, 0.4, 0.1, 1.0, 0.4, 1.0, 0.05, 0.05, 4); g.beam(GUMMI, 0.6, 0.42, -0.1, 1.7, 0.42, -0.9, 0.05, 0.05, 4);
    saecke(g, -0.5, 2.0, 0.1, 2.0, 0.35, 2);
    r.lage = g.build(0.35);
  }

  // ---- Flugplatz: vier Stellplätze nach vorn, davor der Rollweg, hinten Halle, Kontrollturm und Tank
  {
    const g = new Geo(), ASPHALT: Mat = { c: '#4d4c49', metal: 0.03, flat: true }, T = 0.35;
    platte(g, 9.4, 9.4, T);
    g.add(box(9.2, 0.04, 2.7, 0), ASPHALT, 0, T + 0.01, 3.2); for (let i = 0; i < 6; i++) g.add(box(0.85, 0.02, 0.13, 0), WEISS, -3.75 + i * 1.5, T + 0.04, 3.2);
    for (const z of [2.0, 4.4]) g.add(box(9.0, 0.02, 0.07, 0), GELB, 0, T + 0.04, z);
    for (const x of [-3.7, -1.25, 1.2, 3.65]) {
      g.add(box(2.15, 0.04, 4.3, 0), ASPHALT, x, T + 0.01, -0.35); g.add(box(0.09, 0.02, 3.4, 0), GELB, x, T + 0.04, 0.1);
      for (const s of [-1, 1]) g.add(box(0.1, 0.12, 0.1, 0), { ...LAMPE, c: '#58c8ff', glow: 1 }, x + s * 1.05, T + 0.08, 1.7);
      g.add(box(0.7, 0.02, 0.12, 0), WEISS, x, T + 0.04, 1.55);
    }
    // offene Halle mit flachem Tonnendach
    g.add(box(4.6, 1.5, 0.16, 0), BLECH2, 1.9, T + 0.75, -4.45);
    for (const s of [-1, 1]) g.add(box(0.16, 1.5, 1.7, 0), BLECH2, 1.9 + s * 2.3, T + 0.75, -3.65);
    for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.36; g.add(box(0.98, 0.1, 1.95, 0), i % 2 ? BLECH : TEAM, 1.9 + Math.sin(a) * 2.6, T + 0.05 + Math.cos(a) * 2.15, -3.6, 0, 0, -a * 0.86); }
    g.add(box(4.3, 1.3, 0.05, 0), LOCH, 1.9, T + 0.66, -3.3); fass(g, -0.1, T, -2.95, ROT); fass(g, 0.3, T, -2.8, LACK2);
    // Kontrollturm
    g.add(box(1.25, 2.7, 1.25, 0.06), PUTZ, -3.6, T + 1.35, -3.75); g.add(box(1.3, 0.24, 1.3, 0.03), TEAM, -3.6, T + 2.5, -3.75);
    g.add(box(1.75, 0.7, 1.75, 0.05, 1.12, 1.12), GLAS, -3.6, T + 3.1, -3.75); g.add(box(2.05, 0.16, 2.05, 0.04), DACH, -3.6, T + 3.52, -3.75); g.add(box(0.5, 0.95, 0.06, 0), LOCH, -3.6, T + 0.5, -3.1);
    g.beam(STAHL, -4.1, T + 3.5, -4.2, -4.1, T + 4.9, -4.2, 0.05, 0.025, 5); g.add(ball(0.09, 6, 4), { ...LAMPE, c: '#ff5a3c', glow: 1 }, -4.1, T + 4.95, -4.2);
    // Kerosintank
    g.add(cyl(0.55, 0.55, 1.5, 12), WEISS, -1.7, T + 0.72, -3.9, 0, 0, PI / 2); g.add(cyl(0.56, 0.56, 0.2, 12), ROT, -1.7, T + 0.72, -3.9, 0, 0, PI / 2);
    for (const x of [-2.15, -1.25]) g.add(box(0.14, 0.4, 0.9, 0), DARK, x, T + 0.2, -3.9);
    r.flugplatz = g.build(0.35);
  }

  // ---- Blockwerk (Halmark): Schleuderbahn auf gemauertem Sockel, Gegengewichte im Doppelturm, Steinlager
  {
    const g = new Geo(), STEIN: Mat = { c: '#8d857a', metal: 0, flat: true }, STEIN2: Mat = { c: '#756c61', metal: 0, flat: true };
    platte(g, 9.4, 9.4);
    // Sockel, zur Bahn hin ansteigend
    for (let i = 0; i < 5; i++) g.add(box(3.4, 0.9 + i * 0.85, 1.05, 0.05), i % 2 ? STEIN : STEIN2, 0.4, 0.45 + (0.9 + i * 0.85) / 2, 1.0 - i * 1.05);
    // Bahn: zwei Träger mit Schwellen, unten flach, oben über den Sockel hinaus
    const [z0, y0, z1, y1] = [3.6, 0.95, -4.3, 6.4];
    for (const s of [-1, 1]) { g.beam(STAHL, 0.4 + s * 0.95, y0, z0, 0.4 + s * 0.95, y1, z1, 0.17, 0.17, 4); g.beam(TEAM, 0.4 + s * 1.2, y0 + 0.1, z0, 0.4 + s * 1.2, y1 + 0.1, z1, 0.09, 0.09, 4); }
    for (let i = 0; i < 12; i++) { const k = (i + 0.5) / 12; g.add(box(2.2, 0.12, 0.26, 0), HOLZ, 0.4, y0 + (y1 - y0) * k - 0.12, z0 + (z1 - z0) * k, Math.atan2(y1 - y0, z0 - z1)); }
    g.beam(STAHL, -0.55, 0.5, -4.1, -0.55, 6.3, -4.1, 0.13, 0.13, 5); g.beam(STAHL, 1.35, 0.5, -4.1, 1.35, 6.3, -4.1, 0.13, 0.13, 5); g.beam(STAHL, -0.55, 3.2, -4.1, 1.35, 5.4, -4.1, 0.07, 0.07, 4); g.beam(STAHL, 1.35, 3.2, -4.1, -0.55, 5.4, -4.1, 0.07, 0.07, 4);
    // Doppelturm mit Gegengewichten
    for (const s of [-1, 1]) {
      const x = 0.4 + s * 2.75;
      g.add(box(1.5, 5.6, 1.7, 0.08), STEIN, x, 3.2, -1.6); g.add(box(1.7, 0.3, 1.9, 0.04), TEAM, x, 5.9, -1.6); g.add(box(1.4, 0.5, 1.6, 0), DACH, x, 6.25, -1.6);
      g.add(box(0.8, 3.4, 0.08, 0), LOCH, x, 3.2, -0.73); g.add(box(0.7, 1.1, 0.3, 0.04), ROT, x, 2.4 + s * 0.6, -0.7); g.beam(STAHL, x, 3.4 + s * 0.6, -0.7, x, 5.6, -0.7, 0.03, 0.03, 4);
      g.beam(DARK, x, 6.1, -0.9, 0.4 + s * 0.95, 2.3, 1.7, 0.045, 0.045, 4); g.add(cyl(0.36, 0.36, 0.16, 10), BLECH2, x, 6.1, -0.8, 0, 0, PI / 2);
    }
    // Lager roher Blöcke und Kran
    for (const [x, y, z, k] of [[-3.2, 1.1, 2.9, 1.2], [-1.9, 1.05, 3.3, 1.1], [-3.4, 1.0, 1.4, 1.05], [-2.6, 2.1, 2.6, 1.0]] as const) g.add(box(k, k, k, 0.16), k > 1.08 ? STEIN : STEIN2, x, y, z, 0.1, k * 5, 0.08);
    g.beam(GELB, 3.4, 0.5, 2.9, 3.4, 3.4, 2.9, 0.13, 0.11, 5); g.beam(GELB, 3.4, 3.3, 2.9, 1.0, 3.9, 3.3, 0.1, 0.07, 5); g.beam(DARK, 1.1, 3.85, 3.3, 1.1, 2.6, 3.3, 0.025, 0.025, 3); g.add(box(0.9, 0.9, 0.9, 0.06), BLECH, 3.4, 0.95, 2.9);
    g.add(ball(0.13, 6, 4), { ...LAMPE, c: '#ff5a3c', glow: 1 }, 0.4, 6.75, -4.3);
    r.blockwerk = g.build(0.35);
    const b = new Geo(), q = rng(5); // Granitblock, Halbmesser 1
    b.add(box(1.5, 1.35, 1.45, 0.3), STEIN); for (let i = 0; i < 7; i++) { const a = i * 2.4; b.add(box(0.75 + q() * 0.3, 0.7, 0.7, 0.1), i % 2 ? STEIN : STEIN2, Math.cos(a) * 0.45, (q() - 0.5) * 0.9, Math.sin(a) * 0.45, q() * 3, q() * 3, 0); }
    r.brocken = b.build(0.3);
  }

  // ---- Grubenkopf (Varnholt): Fördergerüst mit zwei Seilscheiben, Maschinenhaus, Abraum, Schneidrad als Ersatzteil
  {
    const g = new Geo(), ROST: Mat = { c: '#7a4327', metal: 0.2, flat: true }, ZIEGEL: Mat = { c: '#8a3e29', metal: 0, flat: true }, ERDE: Mat = { c: '#5d4a3b', metal: 0, flat: true };
    platte(g, 9.4, 9.4);
    // Schachthalle und Schachtmund
    g.add(box(3.6, 2.3, 3.4, 0.06), ZIEGEL, -1.6, 1.65, -1.6); g.add(box(3.8, 0.25, 3.6, 0.04), TEAM, -1.6, 2.9, -1.6); g.add(box(1.7, 1.7, 0.1, 0), LOCH, -1.6, 1.35, 0.13);
    for (let i = 0; i < 6; i++) g.add(box(0.28, 0.2, 0.06, 0), i % 2 ? DARK : GELB, -2.3 + i * 0.28, 2.32, 0.16);
    // Gerüst: vier Beine, Streben zum Maschinenhaus
    const top = 8.0;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.beam(ROST, -1.6 + sx * 1.5, 0.5, -1.6 + sz * 1.4, -1.6 + sx * 0.7, top, -1.6 + sz * 0.7, 0.16, 0.12, 5);
    for (const y of [3.6, 5.2, 6.7]) { const w = 1.5 - ((y - 0.5) / (top - 0.5)) * 0.8; for (const s of [-1, 1]) { g.beam(ROST, -1.6 - w, y, -1.6 + s * w, -1.6 + w, y, -1.6 + s * w, 0.08, 0.08, 4); g.beam(ROST, -1.6 + s * w, y, -1.6 - w, -1.6 + s * w, y, -1.6 + w, 0.08, 0.08, 4); g.beam(ROST, -1.6 - w, y, -1.6 + s * w, -1.6 + w * 0.9, y + 1.4, -1.6 + s * w * 0.9, 0.05, 0.05, 4); } }
    g.add(box(2.4, 0.2, 2.2, 0), BLECH2, -1.6, top, -1.6); for (const s of [-1, 1]) g.beam(ROST, 3.0, 0.5, -1.6 + s * 0.9, -0.9, top, -1.6 + s * 0.7, 0.17, 0.13, 5);
    g.add(box(1.9, 0.12, 2.3, 0), TEAM, -1.6, top + 1.75, -1.6); for (const x of [-0.8, 0.8]) for (const z of [-1, 1]) g.beam(STAHL, -1.6 + x, top, -1.6 + z, -1.6 + x, top + 1.7, -1.6 + z, 0.05, 0.05, 4);
    // Maschinenhaus mit Seilen
    g.add(box(2.6, 1.7, 2.6, 0.06), ZIEGEL, 3.0, 1.35, -2.6); dach(g, DACH, 3.0, 2.2, -2.6, 2.8, 0.7, 2.8, 5); g.add(box(0.9, 0.6, 0.06, 0), GLAS, 3.0, 1.6, -1.28);
    for (const s of [-0.5, 0.5]) g.beam(DARK, 2.4, 2.6, -2.2 + s * 0.4, -1.6, top + 1.35, -1.6 + s, 0.035, 0.035, 3);
    // Abraumhalde mit Loren und Schneidrad
    g.add(cyl(0.3, 1.9, 1.7, 9), ERDE, 2.8, 1.3, 2.4); g.add(cyl(0.2, 1.2, 1.0, 8), ERDE, 1.4, 0.95, 3.3);
    g.add(cyl(1.25, 1.25, 0.5, 14), BLECH, -2.7, 1.75, 2.9, PI / 2 - 0.25); for (let i = 0; i < 8; i++) { const a = i * 0.785; g.add(box(0.26, 0.4, 0.34, 0), i % 2 ? GELB : STAHL, -2.7 + Math.cos(a) * 1.05, 1.75 + Math.sin(a) * 1.0, 3.2 - Math.sin(a) * 0.25, 0, 0, a); } g.add(cyl(0.35, 0.5, 0.4, 8), ROT, -2.7, 1.8, 3.25, PI / 2 - 0.25);
    for (const z of [0.9, 1.3]) g.add(box(3.4, 0.08, 0.07, 0), STAHL, 0.3, 0.56, z); for (const x of [0.2, 1.4]) { g.add(box(0.85, 0.5, 0.62, 0.04), ROST, x, 0.95, 1.1); g.add(box(0.7, 0.2, 0.5, 0.04), ERDE, x, 1.25, 1.1); }
    g.add(ball(0.13, 6, 4), { ...LAMPE, c: '#ff5a3c', glow: 1 }, -1.6, top + 1.95, -1.6);
    r.grubenkopf = g.build(0.35);
    const s = new Geo(); // Seilscheibe, dreht um x
    s.add(torus(0.95, 0.09, 18, PI * 2, 5), ROST, 0, 0, 0, 0, PI / 2); for (let i = 0; i < 6; i++) { const a = (i * PI) / 6; s.beam(STAHL, 0, Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0, -Math.cos(a) * 0.92, -Math.sin(a) * 0.92, 0.035, 0.035, 4); } s.add(cyl(0.16, 0.16, 0.4, 8), TEAM, 0, 0, 0, 0, 0, PI / 2);
    r.seilrad = s.build(0);
  }

  // ---- Schwarmhof (Thalvor): Regalwände mit Startplätzen, Verladehalle, Leitstand mit Funkmast
  {
    const g = new Geo(), KASTEN: Mat = { c: '#39404a', metal: 0.45, flat: true }, HELL: Mat = { c: '#c9ccd2', metal: 0.2, flat: true }, LICHT: Mat = { c: '#b48cff', team: 0.6, glow: 0.9, metal: 0 };
    platte(g, 9.4, 9.4);
    // drei Regalstufen, vorn niedrig, hinten hoch: darauf stehen die Drohnen (siehe army.ts)
    for (let i = 0; i < 4; i++) { const h = 0.7 + i * 0.95, z = 2.6 - i * 1.55; g.add(box(6.4, h, 1.45, 0.05), KASTEN, -1.1, 0.5 + h / 2, z); g.add(box(6.5, 0.08, 1.5, 0), HELL, -1.1, 0.54 + h, z); g.add(box(6.3, 0.07, 0.04, 0), LICHT, -1.1, 0.4 + h, z + 0.75); for (let k = 0; k < 6; k++) g.add(box(0.05, h - 0.2, 0.05, 0), HELL, -3.9 + k * 1.12, 0.5 + h / 2, z + 0.74); }
    // Leitstand
    g.add(box(1.7, 4.6, 1.9, 0.08), KASTEN, 3.4, 2.8, -2.9); g.add(box(2.2, 0.9, 2.4, 0.06), GLAS, 3.4, 5.4, -2.9); g.add(box(2.4, 0.18, 2.6, 0.04), TEAM, 3.4, 5.95, -2.9); g.add(box(0.06, 3.6, 0.3, 0), LICHT, 3.4, 2.7, -1.93, 0, PI / 2);
    g.beam(STAHL, 3.4, 6.0, -2.9, 3.4, 9.0, -2.9, 0.09, 0.05, 5); for (let i = 0; i < 3; i++) g.add(torus(0.55 - i * 0.12, 0.04, 14, PI * 2, 4), HELL, 3.4, 7.0 + i * 0.7, -2.9, PI / 2); g.add(ball(0.13, 6, 4), { ...LAMPE, c: '#ff5a3c', glow: 1 }, 3.4, 9.05, -2.9);
    // Container und Förderband
    g.add(box(1.3, 1.2, 2.6, 0.04), TEAM, 3.5, 1.1, 0.7); g.add(box(1.3, 1.2, 2.6, 0.04), HELL, 3.5, 1.1, 3.0); g.add(box(1.25, 1.1, 2.3, 0.04), KASTEN, 3.5, 2.27, 1.3); for (let i = 0; i < 5; i++) g.add(box(1.34, 1.1, 0.05, 0), KASTEN, 3.5, 1.1, -0.2 + i * 0.45);
    g.beam(GUMMI, 2.7, 0.95, 3.9, -3.9, 0.95, 3.9, 0.2, 0.2, 4); for (let i = 0; i < 4; i++) g.add(box(0.5, 0.4, 0.42, 0.03), HOLZ, 1.9 - i * 1.6, 1.3, 3.9);
    r.schwarmhof = g.build(0.35);
    const d = new Geo(); // Lieferdrohne: vier Rotoren, darunter die Ladung
    d.add(box(0.42, 0.16, 0.6, 0.04), HELL, 0, 0.3, 0); d.add(box(0.3, 0.05, 0.4, 0), TEAM, 0, 0.4, 0); d.add(box(0.3, 0.24, 0.4, 0.03), ROT, 0, 0.12, 0);
    for (const x of [-1, 1]) for (const z of [-1, 1]) { d.beam(DARK, 0, 0.32, 0, x * 0.42, 0.36, z * 0.42, 0.04, 0.03, 4); d.add(cyl(0.3, 0.3, 0.025, 9), { c: '#aab0ba', metal: 0.1 }, x * 0.42, 0.42, z * 0.42); }
    d.add(ball(0.07, 5, 3), LICHT, 0, 0.32, 0.33);
    r.frachtdrohne = d.build(0);
  }

  // ---- Zierrat je Volk rund um die Platte. Kantenlänge 1 (±0.5), Höhe in Metern; wird auf die Grundfläche gezogen
  {
    const e = 0.485;
    const h = new Geo(); // Halmark: weiße Randsteine in Reih und Glied, Laternen an den Ecken
    for (let i = 0; i < 7; i++) { const q = -e + ((i + 0.5) * 2 * e) / 7; for (const s of [-1, 1]) h.add(box(0.034, 0.2, 0.085, 0), WEISS, s * e, 0.52, q); h.add(box(0.085, 0.2, 0.034, 0), WEISS, q, 0.52, -e); if (i < 2 || i > 4) h.add(box(0.085, 0.2, 0.034, 0), WEISS, q, 0.52, e); }
    for (const [x, z] of [[-e, e], [e, e], [e, -e]] as const) { h.add(cyl(0.006, 0.009, 1.5, 5), WEISS, x, 1.2, z); h.add(box(0.035, 0.14, 0.035, 0), { ...LAMPE, glow: 0.8 }, x, 2.0, z); h.add(box(0.045, 0.05, 0.045, 0), TEAM, x, 2.1, z); }
    r.zierH = h.build(0.2);
    const v = new Geo(), rnd = rng(17); // Varnholt: Spundwand aus rostigem Stahl, gemauerter Schlot, Trägerstapel
    const RO: Mat[] = [{ c: '#7a4327', metal: 0.15, flat: true }, { c: '#4d3f38', metal: 0.25, flat: true }, { c: '#91522c', metal: 0.12, flat: true }], ZG: Mat = { c: '#8a3e29', metal: 0, flat: true };
    for (let i = 0; i < 9; i++) { const q = -0.44 + i * 0.11; for (const s of [-1, 1]) if (rnd() < 0.8) v.add(box(0.022, 0.75 + rnd() * 0.5, 0.108, 0), RO[Math.floor(rnd() * 3)]!, s * 0.497, 0.5, q, 0, 0, s * (rnd() - 0.5) * 0.02); v.add(box(0.108, 0.8 + rnd() * 0.5, 0.022, 0), RO[Math.floor(rnd() * 3)]!, q, 0.5, -0.497); }
    v.add(cyl(0.05, 0.068, 4.3, 8), ZG, -0.42, 2.3, -0.42); for (const y of [1.6, 2.7, 3.8]) v.add(cyl(0.064, 0.066, 0.12, 8), RO[1]!, -0.42, y, -0.42); v.add(cyl(0.062, 0.056, 0.3, 8), DARK, -0.42, 4.55, -0.42);
    for (let i = 0; i < 3; i++) v.add(box(0.03, 0.12, 0.32, 0), RO[i]!, 0.4 + (i % 2) * 0.03, 0.52 + i * 0.12, 0.3, 0, i * 0.12 - 0.1, 0);
    r.zierV = v.build(0.2);
    const t = new Geo(), GL: Mat = { c: '#2b323c', metal: 0.5, flat: true }, LI: Mat = { c: '#b48cff', team: 0.6, glow: 0.9, metal: 0 }; // Thalvor: glatte Blende mit Lichtband, Technikblock
    for (const s of [-1, 1]) { t.add(box(0.03, 0.62, 0.98, 0), GL, s * 0.492, 0.36, 0); t.add(box(0.012, 0.07, 0.9, 0), LI, s * 0.508, 0.56, 0); }
    t.add(box(0.98, 0.62, 0.03, 0), GL, 0, 0.36, -0.492); for (const s of [-1, 1]) { t.add(box(0.3, 0.62, 0.03, 0), GL, s * 0.34, 0.36, 0.492); t.add(box(0.28, 0.07, 0.012, 0), LI, s * 0.34, 0.56, 0.508); }
    t.add(box(0.14, 1.5, 0.14, 0.01), GL, -0.42, 1.1, 0.42); t.add(box(0.145, 0.09, 0.145, 0), LI, -0.42, 1.55, 0.42); t.add(box(0.1, 0.06, 0.1, 0), DARK, -0.42, 1.87, 0.42);
    r.zierT = t.build(0.2);
  }

  // ---- Fahrzeugwerk: große Halle mit Rolltor (eigenes Teil), Werkstattanbau, Brückenkran
  {
    const g = new Geo();
    platte(g, 7.0, 7.0); g.add(box(3.3, 0.14, 2.2, 0), DACH, -0.75, 0.38, 3.9, 0.12);
    g.add(box(0.18, 2.5, 4.9, 0.03), BLECH, -3.05, 1.75, -0.85); g.add(box(0.18, 2.5, 4.9, 0.03), BLECH, 1.55, 1.75, -0.85); g.add(box(4.7, 2.5, 0.18, 0.03), BLECH, -0.75, 1.75, -3.2);
    for (let i = 0; i < 9; i++) g.add(box(0.06, 2.4, 0.09, 0), BLECH2, 1.67, 1.75, -3.0 + i * 0.54);
    for (const s of [-1, 1]) g.add(box(0.65, 2.5, 0.2, 0.03), BLECH, -0.75 + s * 1.98, 1.75, 1.55); g.add(box(4.7, 0.4, 0.24, 0.03), GELB, -0.75, 2.85, 1.58);
    for (let i = 0; i < 6; i++) g.add(box(0.36, 0.3, 0.05, 0), DARK, -2.7 + i * 0.78, 2.85, 1.71, 0, 0, 0.6);
    dach(g, DACH, -0.75, 3.02, -0.85, 5.0, 1.15, 5.2, 11); giebel(g, BLECH, -0.75, 3.02, 1.6, 4.7, 1.08);
    for (const z of [-2.2, 0.5]) for (const s of [-1, 1]) g.add(box(1.75, 0.05, 1.0, 0), TEAM, -0.75 + s * 1.3, 3.72, z, 0, 0, -s * Math.atan2(1.15, 2.5));
    g.add(box(0.34, 0.2, 5.3, 0), BLECH2, -0.75, 4.22, -0.85); for (const z of [-2.2, -0.6, 1.0]) g.add(cyl(0.26, 0.26, 0.34, 8), BLECH, -0.75, 4.45, z);
    g.add(box(4.3, 0.08, 4.6, 0), LOCH, -0.75, 0.53, -0.85); g.add(cyl(0.3, 0.3, 0.05, 10), { ...TEAM }, -0.75, 3.6, 1.62, PI / 2);
    // Werkstatt mit Vordach
    g.add(box(1.65, 1.7, 3.2, 0.05), PUTZ, 2.5, 1.3, -1.6); g.add(box(1.8, 0.2, 3.4, 0.04), TEAM, 2.5, 2.2, -1.6); g.add(box(1.0, 0.5, 0.05, 0), GLAS, 2.5, 1.6, 0.02);
    g.add(cyl(0.17, 0.2, 2.2, 8), BLECH2, 2.9, 3.3, -2.6); g.add(cyl(0.24, 0.24, 0.12, 8), DARK, 2.9, 4.4, -2.6);
    // Bockkran im Hof mit Turm am Haken
    for (const z of [0.7, 2.7]) for (const s of [-1, 1]) g.beam(GELB, 2.45 + s * 0.75, 0.5, z, 2.45 + s * 0.25, 2.9, z, 0.07, 0.07, 4);
    g.add(box(0.34, 0.26, 2.7, 0.03), GELB, 2.45, 3.0, 1.7); g.beam(DARK, 2.45, 2.9, 1.7, 2.45, 1.7, 1.7, 0.03, 0.03, 3);
    g.add(box(0.95, 0.32, 1.0, 0.1, 0.8), LACK, 2.45, 1.5, 1.7); g.beam(LACK2, 2.45, 1.5, 2.1, 2.45, 1.5, 3.0, 0.07, 0.06, 6);
    fass(g, -3.1, 0.5, 2.3, ROT); fass(g, -3.1, 0.5, 2.8, LACK2); fass(g, -2.65, 0.5, 2.95, LACK2); for (let i = 0; i < 3; i++) g.add(cyl(0.34, 0.34, 0.2, 10), GUMMI, 1.35, 0.6 + i * 0.2, 3.0);
    const t = new Geo(); // Rolltor, hängt an der Oberkante und rollt per GELENK hoch
    t.add(box(3.3, 2.15, 0.08, 0), BLECH2, 0, -1.075, 0); for (let i = 0; i < 8; i++) t.add(box(3.3, 0.06, 0.05, 0), DARK, 0, -0.13 - i * 0.27, 0.05); t.add(box(3.3, 0.13, 0.1, 0), GELB, 0, -2.09, 0.03);
    g.merge(t, -0.75, 2.68, 1.56, 0, 0, TOR); r.fabrik = g.build(0.35);
  }

  // ---- Geschützturm: Betonsockel, Sandsäcke, gepanzerte Kuppel (Rohr extra)
  {
    const g = new Geo();
    g.add(cyl(2.15, 2.3, 2.4, 8), BETON2, 0, -0.8, 0, 0, PI / 8); g.add(cyl(1.35, 1.65, 1.6, 8), BETON, 0, 1.15, 0, 0, PI / 8);
    g.add(cyl(1.42, 1.42, 0.22, 8), TEAM, 0, 1.75, 0, 0, PI / 8); g.add(cyl(1.3, 1.38, 0.22, 8), BETON, 0, 1.97, 0, 0, PI / 8);
    g.add(box(0.6, 0.95, 0.1, 0.02), DARK, 0, 0.88, 1.42, -0.17); g.add(box(0.8, 0.1, 0.3, 0.02), BETON, 0, 1.42, 1.44);
    for (let i = 0; i < 8; i++) if (i !== 0) { const a = (i / 8) * PI * 2, b = a + 0.62; saecke(g, Math.sin(a) * 1.95, Math.cos(a) * 1.95, Math.sin(b) * 1.95, Math.cos(b) * 1.95, 0.38, 2); }
    for (const s of [-1, 1]) g.add(box(0.55, 0.16, 0.05, 0), LOCH, s * 1.02, 1.35, 1.05, 0, s * PI / 4);
    r.turm = g.build(0.4);
    const h = new Geo(); // Ursprung auf dem Drehkranz
    h.add(cyl(1.0, 1.08, 0.14, 12), DARK, 0, 0.06, 0); h.add(box(1.7, 0.78, 1.8, 0.2, 0.74, 0.76), LACK, 0, 0.5, -0.1);
    h.add(box(0.66, 0.5, 0.5, 0.08), LACK2, 0, 0.5, 0.82); h.add(box(1.0, 0.03, 0.42, 0), TEAM, 0, 0.9, 0.18); h.add(box(1.2, 0.42, 0.4, 0.06), PLANE, 0, 0.5, -1.1);
    h.add(cyl(0.28, 0.32, 0.18, 8), LACK2, 0.3, 0.96, -0.35); h.add(box(0.3, 0.26, 0.3, 0.03), LACK2, -0.42, 0.98, -0.1); h.add(box(0.2, 0.14, 0.03, 0), GLAS, -0.42, 1.0, 0.06);
    r.turmkopf = h.build(0);
  }

  const FELS: Mat[] = ['#96735a', '#7d5c4a', '#a98a6e', '#6d594c'].map((c) => ({ c, metal: 0, flat: true })), NETZ: Mat[] = ['#8e8650', '#625f38', '#777346'].map((c) => ({ c, team: 0.06, metal: 0, flat: true }));
  // ---- Felsbunker: flache Betonhaube zwischen Felsblöcken, breite Scharten nach drei Seiten, Tarnnetz
  {
    const g = new Geo(), rnd = rng(61);
    g.add(cyl(2.15, 2.35, 2.4, 8), BETON2, 0, -0.86, 0, 0, PI / 8); g.add(cyl(1.62, 2.02, 0.62, 8), BETON, 0, 0.64, 0, 0, PI / 8); g.add(cyl(1.5, 1.56, 0.34, 8), LOCH, 0, 1.08, 0, 0, PI / 8);
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * PI * 2; g.add(box(0.34, 0.4, 0.3, 0), BETON, Math.sin(a) * 1.6, 1.08, Math.cos(a) * 1.6, 0, a, 0); }
    g.add(cyl(1.35, 2.0, 0.5, 8), BETON, 0, 1.48, 0, 0, PI / 8); g.add(cyl(1.0, 1.35, 0.16, 8), BETON2, 0, 1.8, 0, 0, PI / 8);
    for (const a of [-PI / 2, 0, PI / 2]) g.add(box(0.95, 0.07, 0.05, 0), TEAM, Math.sin(a) * 1.72, 1.36, Math.cos(a) * 1.72, 0, a, 0);
    for (const a of [-0.8, 0, 0.8]) g.beam(DARK, Math.sin(a) * 1.3, 1.08, Math.cos(a) * 1.3, Math.sin(a) * 2.05, 1.08, Math.cos(a) * 2.05, 0.05, 0.045, 5);
    for (let i = 0; i < 11; i++) { const a = 0.95 + (i / 10) * 4.4, r0 = 1.9 + rnd() * 0.35, s = 0.75 + rnd() * 0.5; g.add(box(s, s * (0.7 + rnd() * 0.5), s * 0.9, 0.12, 0.7, 0.75), FELS[i % 4]!, Math.sin(a) * r0, 0.35 + rnd() * 0.25, Math.cos(a) * r0, (rnd() - 0.5) * 0.5, rnd() * 3, (rnd() - 0.5) * 0.5); }
    for (let i = 0; i < 20; i++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * 1.75; g.add(box(0.4 + rnd() * 0.3, 0.05, 0.34 + rnd() * 0.2, 0), NETZ[i % 3]!, Math.sin(a) * d, 1.96 - d * d * 0.13, Math.cos(a) * d - 0.1, rnd() * 0.3 + Math.cos(a) * d * 0.2, rnd() * 3, -Math.sin(a) * d * 0.22); }
    saecke(g, -1.5, 1.75, -0.5, 2.1, 0.32, 2); saecke(g, 0.5, 2.1, 1.5, 1.75, 0.32, 2); g.beam(STAHL, 0.6, 1.8, -0.5, 0.6, 3.0, -0.55, 0.025, 0.012, 3);
    r.bunker = g.build(0.4);
  }
  // ---- Minenfeld: aufgewühlte Erde, vier Minen (eigenes Teil)
  {
    const g = new Geo(), rnd = rng(71), ER: Mat[] = ['#7d5c42', '#6a4d38', '#8f6c4e'].map((c) => ({ c, metal: 0, flat: true }));
    for (let i = 0; i < 14; i++) { const a = rnd() * 6.28, d = 0.5 + rnd() * 1.4, s = 0.12 + rnd() * 0.14; g.add(box(s, s * 0.7, s, 0), ER[i % 3]!, Math.sin(a) * d, 0.04, Math.cos(a) * d, rnd(), rnd() * 3, rnd()); }
    for (const [x, z] of MINEN) g.add(cyl(0.24, 0.62, 0.14, 8), ER[1]!, x, 0.03, z);
    r.minen = g.build(0.1);
    const m = new Geo(); // eine Mine, Ursprung am Boden
    m.add(cyl(0.3, 0.34, 0.14, 10), { c: '#5c6040', metal: 0.2, flat: true }, 0, 0.13, 0); m.add(cyl(0.15, 0.17, 0.06, 8), DARK, 0, 0.23, 0); m.add(box(0.1, 0.05, 0.1, 0), { ...TEAM, glow: 0.4 }, 0, 0.27, 0);
    r.mine = m.build(0);
  }
  // ---- Stolleneingang: Felshügel, Portal aus Balken mit Stahlträger, Lampe, Gleis mit Lore
  {
    const g = new Geo(), rnd = rng(83);
    platte(g, 4.3, 4.3, 0.3);
    for (let i = 0; i < 15; i++) { const a = PI * 0.42 + (i / 14) * PI * 1.16, d = 1.15 + rnd() * 0.55, s = 1.0 + rnd() * 0.5; g.add(box(s, s * (0.9 + rnd() * 0.5), s, 0.16, 0.66, 0.7), FELS[i % 4]!, Math.sin(a) * d, 0.7 + rnd() * 0.35, Math.cos(a) * d - 0.1, (rnd() - 0.5) * 0.4, rnd() * 3, (rnd() - 0.5) * 0.4); }
    for (let i = 0; i < 6; i++) { const s = 1.3 - i * 0.08; g.add(box(s, 0.9, s, 0.2, 0.6, 0.65), FELS[(i + 1) % 4]!, (rnd() - 0.5) * 1.4, 1.9 + rnd() * 0.45, -0.9 + (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.4, rnd() * 3, 0); }
    g.add(box(1.7, 1.75, 0.9, 0), LOCH, 0, 1.2, 0.35);
    for (let k = 0; k < 2; k++) { const z = 0.95 - k * 0.42; for (const s of [-1, 1]) g.add(box(0.24, 1.95, 0.24, 0.02), HOLZ, s * 0.92, 1.22, z, 0, 0, s * 0.07); g.add(box(2.35, 0.27, 0.27, 0.02), HOLZ, 0, 2.25, z); }
    g.add(box(2.6, 0.3, 0.16, 0.02), BLECH2, 0, 2.5, 1.02); g.add(box(1.5, 0.18, 0.04, 0), TEAM, 0, 2.5, 1.12); for (const s of [-1, 1]) g.beam(STAHL, s * 0.92, 1.75, 1.08, s * 0.45, 2.2, 1.08, 0.05, 0.05, 4);
    g.beam(STAHL, 0, 2.6, 1.0, 0, 2.72, 1.3, 0.03, 0.03, 4); g.add(ball(0.13, 7, 5), LAMPE, 0, 2.62, 1.34);
    for (const s of [-1, 1]) g.add(box(0.07, 0.08, 1.9, 0), STAHL, s * 0.36, 0.4, 1.3); for (let i = 0; i < 5; i++) g.add(box(1.0, 0.06, 0.14, 0), HOLZ, 0, 0.34, 0.6 + i * 0.36);
    g.add(box(0.74, 0.44, 0.8, 0.03, 1.2, 1.15), BLECH2, 0, 0.8, 1.62); g.add(box(0.72, 0.1, 0.78, 0), SALZ2, 0, 1.0, 1.62); for (const s of [-1, 1]) for (const q of [-0.25, 0.25]) g.add(cyl(0.13, 0.13, 0.08, 8), DARK, s * 0.38, 0.52, 1.62 + q, 0, 0, PI / 2);
    fass(g, 1.55, 0.3, 1.5, ROT); for (let i = 0; i < 3; i++) g.add(cyl(0.09, 0.09, 1.3, 6), HOLZ, -1.6 + (i % 2) * 0.18, 0.42 + Math.floor(i / 2) * 0.17, 1.35, PI / 2);
    r.stollen = g.build(0.4);
  }
  // ---- Störmast: Sockel mit Technikkästen und Abspannseilen, dreibeiniger Gittermast; die Strahler drehen (eigenes Teil)
  {
    const g = new Geo(), LI: Mat = { c: '#b48cff', team: 0.6, glow: 0.9, metal: 0 };
    platte(g, 3.4, 3.4, 0.35); g.add(box(1.5, 0.3, 1.5, 0.04), BETON, 0, 0.45, 0);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.5, b = a + (PI * 2) / 3, p = (y: number) => 0.62 - (y / 5.6) * 0.46; g.beam(STAHL, Math.sin(a) * p(0), 0.5, Math.cos(a) * p(0), Math.sin(a) * p(5), 5.6, Math.cos(a) * p(5), 0.055, 0.045, 4);
      for (let k = 0; k < 6; k++) { const y = k * 0.84, y2 = y + 0.84; g.beam(k % 2 ? ROT : WEISS, Math.sin(a) * p(y), 0.6 + y, Math.cos(a) * p(y), Math.sin(b) * p(y2), 0.6 + y2, Math.cos(b) * p(y2), 0.032, 0.032, 3); } }
    for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]] as const) { g.beam(DARK, x, 0.4, z, x * 0.08, 4.4, z * 0.08, 0.014, 0.014, 3); g.add(box(0.26, 0.2, 0.26, 0), BETON, x, 0.42, z); }
    g.add(box(1.0, 1.0, 0.7, 0.04), BLECH, 0.95, 0.85, 0.75); g.add(box(1.02, 0.08, 0.72, 0), TEAM, 0.95, 1.38, 0.75); g.add(box(0.6, 0.06, 0.03, 0), LI, 0.95, 1.1, 1.12); for (let i = 0; i < 3; i++) g.add(box(0.7, 0.04, 0.03, 0), LOCH, 0.95, 0.62 + i * 0.12, 1.11);
    g.add(box(0.7, 0.7, 0.8, 0.04), BLECH2, -1.0, 0.7, 0.8); g.add(box(0.5, 0.04, 0.6, 0), TEAM, -1.0, 1.07, 0.8); g.beam(DARK, 0.6, 0.6, 0.4, 0.1, 1.0, 0.2, 0.05, 0.05, 4);
    g.add(cyl(0.3, 0.3, 0.1, 9), STAHL, 0, 5.62, 0);
    r.mast = g.build(0.3);
    const k = new Geo(); // drehender Kopf: drei Strahlerfelder um die Achse, Leuchtstreifen
    k.add(cyl(0.11, 0.13, 1.5, 7), DARK, 0, 0.7, 0);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2; k.beam(STAHL, 0, 0.75, 0, Math.sin(a) * 0.62, 0.75, Math.cos(a) * 0.62, 0.05, 0.05, 4); k.add(box(0.62, 1.15, 0.1, 0.02), i ? BLECH : TEAM, Math.sin(a) * 0.68, 0.75, Math.cos(a) * 0.68, 0, a, 0); for (const s of [-1, 1]) k.add(box(0.05, 0.95, 0.05, 0), LI, Math.sin(a) * 0.74 + Math.cos(a) * s * 0.18, 0.75, Math.cos(a) * 0.74 - Math.sin(a) * s * 0.18, 0, a, 0); }
    k.beam(STAHL, 0, 1.4, 0, 0, 2.1, 0, 0.03, 0.015, 4); r.gitter = k.build(0);
  }
}
