import * as THREE from 'three';
import { TICK } from '../shared/data';
import { LAWINE_DAUER, LAWINE_WARNUNG, laenge, ortAuf, wagenOrt, zugStrecke } from '../shared/gleise';
import { heightAt, tileIndex } from '../shared/terrain';
import type { GameState, Lawine, WagenArt, Zug } from '../shared/types';
import { gestell, wagen as gueterwagen } from './bahn';
import { gleisHoehe } from './viadukt';
import { fl, hausMaterial } from './hausmaterial';
import { SHAPE, type Decals, type Effects } from './fx';
import { Geo, ball, box, cyl, rng, torus, type Mat } from './geo';
import { Batch, propMaterial, type Shared } from './materials';

/* Züge der Mission und abgegangene Lawinen. Die Simulation fährt sie, hier werden sie nur gezeichnet. */
const PI = Math.PI;
const m = (c: string, art: Parameters<typeof fl>[1] = 'lack', flat = true): Mat => ({ ...fl(c, art), flat });
const DUNKEL = m('#2b2a2a', 'rost'), ROST = m('#5b4032', 'rost'), STAHL = m('#8d8a86', 'stahl'), HOLZ = m('#7d6245', 'holz'), SCHEIBE = m('#22343d', 'glas');
const LICHT = fl('#fff0c8', 'lampe', 1), SCHLUSS = fl('#ff2a14', 'lampe', 0.8);

/** Dieselelektrische Streckenlok: breite Front mit schrägen Scheiben, langer Maschinenraum mit Lüftern und Auspuff */
function lok(): Geo {
  const g = new Geo(), ROT = m('#86301f'), TIEF = m('#5e2318'), CREME = m('#cfc4a6'), GRAU = m('#565b5c'), GITTER = m('#191b1c', 'glatt'), RAND = m('#1c1d1e', 'glatt');
  gestell(g, true);
  g.add(box(1.35, 0.46, 1.6, 0.08), DUNKEL, 0, 0.62, 0); for (const s of [-1, 1]) { g.add(cyl(0.13, 0.13, 1.2, 10), GRAU, s * 0.78, 0.72, 0, PI / 2); g.add(cyl(0.05, 0.05, 0.1, 6), STAHL, s * 0.72, 0.6, 0.6, 0, 0, PI / 2); } // Tank und Druckluft
  g.add(box(2.2, 0.16, 6.05, 0.02), TIEF, 0, 1.12, 0); g.add(box(2.18, 0.9, 6.0, 0.1), ROT, 0, 1.6, 0); g.add(box(2.21, 0.17, 6.02, 0.02), CREME, 0, 1.98, 0); g.add(box(2.205, 0.05, 6.01, 0), CREME, 0, 1.72, 0);
  g.add(box(2.1, 0.75, 4.1, 0.07, 0.86, 1), ROT, 0, 2.42, -0.75);
  for (let i = 0; i < 7; i++) g.add(box(1.8, 0.05, 0.05, 0), RAND, 0, 2.81, -2.7 + i * 0.6); g.add(box(1.74, 0.1, 4.5, 0.04), GRAU, 0, 2.83, -0.6);
  // Führerstand
  g.add(box(2.16, 1.05, 1.5, 0.08, 0.86, 0.68), ROT, 0, 2.5, 2.02); g.add(box(1.94, 0.1, 1.3, 0.04), GRAU, 0, 3.05, 1.98); g.add(box(1.7, 0.07, 0.24, 0.02), RAND, 0, 2.95, 2.62, 0.35);
  for (const s of [-1, 1]) {
    g.add(box(0.84, 0.58, 0.04, 0.01), RAND, s * 0.45, 2.6, 2.655, -0.27); g.add(box(0.74, 0.48, 0.05, 0.01), SCHEIBE, s * 0.45, 2.6, 2.665, -0.27); g.beam(RAND, s * 0.2, 2.38, 2.77, s * 0.52, 2.66, 2.7, 0.012, 0.012, 3);
    g.add(box(0.05, 0.5, 0.7, 0.01), RAND, s * 0.995, 2.6, 1.95, 0, 0, s * 0.14); g.add(box(0.06, 0.4, 0.58, 0.01), SCHEIBE, s * 1.0, 2.6, 1.95, 0, 0, s * 0.14);
    // Tür mit Griffstangen und Tritten
    g.add(box(0.04, 1.35, 0.6, 0), TIEF, s * 1.085, 1.84, 1.1); g.add(box(0.05, 0.34, 0.4, 0), SCHEIBE, s * 1.07, 2.3, 1.1); for (const z of [0.72, 1.48]) g.add(cyl(0.02, 0.02, 1.2, 5), STAHL, s * 1.14, 1.75, z); for (let i = 0; i < 3; i++) g.add(box(0.16, 0.04, 0.44, 0), STAHL, s * 1.06, 0.42 + i * 0.24, 1.1);
  }
  g.add(box(0.05, 0.6, 0.06, 0), ROT, 0, 2.58, 2.69, -0.27);
  // Lüftergitter mit Lamellen, Klappen, Dachlüfter, Auspuff
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { const z = -2.45 + i * 0.68; g.add(box(0.05, 0.52, 0.54, 0), GITTER, s * 1.0, 2.45, z, 0, 0, s * 0.19); for (let k = 0; k < 5; k++) g.add(box(0.07, 0.035, 0.5, 0), GRAU, s * 1.01, 2.26 + k * 0.095, z, 0, 0, s * 0.6); }
    for (let i = 0; i < 4; i++) { g.add(box(0.03, 0.5, 0.74, 0.01), TIEF, s * 1.09, 1.48, -2.45 + i * 0.86); g.add(box(0.05, 0.05, 0.12, 0), STAHL, s * 1.1, 1.48, -2.2 + i * 0.86); }
    g.add(cyl(0.02, 0.02, 3.4, 5), STAHL, s * 1.15, 2.08, -1.2, PI / 2); for (let i = 0; i < 4; i++) g.add(box(0.08, 0.03, 0.03, 0), STAHL, s * 1.12, 2.08, -2.8 + i * 1.07);
  }
  for (const z of [-2.2, -1.2]) { g.add(cyl(0.46, 0.5, 0.14, 20), GRAU, 0, 2.94, z); g.add(cyl(0.4, 0.4, 0.02, 20), GITTER, 0, 3.02, z); for (let i = 0; i < 4; i++) g.add(box(0.78, 0.02, 0.05, 0), STAHL, 0, 3.04, z, 0, (i * PI) / 4, 0); g.add(torus(0.42, 0.025, 20, PI * 2, 4), STAHL, 0, 3.04, z, PI / 2); }
  g.add(box(0.95, 0.12, 0.5, 0.03), GRAU, 0, 2.92, 0.1); for (const s of [-0.28, 0.28]) { g.add(cyl(0.12, 0.14, 0.4, 12), GITTER, s, 3.05, 0.1); g.add(cyl(0.135, 0.135, 0.05, 12), ROST, s, 3.24, 0.1); }
  for (const x of [0.42, 0.58]) { g.add(cyl(0.035, 0.035, 0.36, 7), STAHL, x, 3.16, 1.8, PI / 2); g.add(cyl(0.09, 0.035, 0.16, 9), STAHL, x, 3.16, 2.05, PI / 2); } g.beam(STAHL, -0.6, 3.05, 1.5, -0.6, 3.75, 1.4, 0.015, 0.015, 3);
  // Front: Räumer mit Warnstreifen, drei Lampen, Bremsschläuche
  g.add(box(2.1, 0.34, 0.16, 0.02), m('#c9a02f'), 0, 0.62, 2.98); for (let i = -3; i <= 3; i++) g.add(box(0.14, 0.35, 0.17, 0), GITTER, i * 0.3, 0.62, 2.985, 0, 0, 0.45);
  g.add(box(1.8, 0.3, 0.2, 0.04), DUNKEL, 0, 0.4, 2.9, 0.4); g.add(box(0.5, 0.3, 0.04, 0), CREME, 0, 1.6, 3.0); for (const s of [-1, 1]) { g.beam(RAND, s * 0.25, 1.0, 3.0, s * 0.3, 0.66, 3.14, 0.03, 0.03, 5); g.add(cyl(0.018, 0.018, 0.7, 5), STAHL, s * 0.45, 2.12, 3.02, 0, 0, PI / 2); }
  for (const [x, y, z] of [[-0.72, 1.55, 3.0], [0.72, 1.55, 3.0], [0, 3.0, 2.56]] as const) { g.add(cyl(0.2, 0.2, 0.12, 14), STAHL, x, y, z, PI / 2); g.add(cyl(0.15, 0.15, 0.14, 14), LICHT, x, y, z + 0.01, PI / 2); }
  for (const s of [-0.85, 0.85]) g.add(cyl(0.1, 0.1, 0.06, 10), SCHLUSS, s, 1.5, -3.02, PI / 2); g.add(box(0.7, 1.3, 0.05, 0), TIEF, 0, 2.05, -2.96);
  return g;
}

/** Zwei Schachtlüfter auf dem Flachwagen, festgezurrt */
function luefter(): Geo {
  const g = new Geo(), GELB = m('#c99a35'), BLATT = m('#aab0b0'), GURT = m('#3d4247');
  gestell(g, true); g.add(box(2.1, 0.08, 5.8, 0), HOLZ, 0, 1.13, 0);
  for (const z of [-1.45, 1.45]) {
    const y = 2.3;
    g.add(cyl(1.12, 1.12, 1.25, 20, true), GELB, 0, y, z, PI / 2); g.add(cyl(1.04, 1.04, 1.24, 20, true), DUNKEL, 0, y, z, PI / 2, 0, 0, -1, 1, 1);
    for (const s of [-1, 1]) { g.add(torus(1.13, 0.07, 20, PI * 2, 5), STAHL, 0, y, z + s * 0.62); for (let i = 0; i < 3; i++) g.add(box(2.1, 0.05, 0.04, 0), STAHL, 0, y, z + s * 0.6, 0, 0, (i * PI) / 3); }
    for (let i = 0; i < 8; i++) { const w = (i / 8) * 2 * PI; g.add(box(0.34, 0.74, 0.05, 0, 1.4, 1), BLATT, Math.sin(w) * 0.62, y + Math.cos(w) * 0.62, z, 0, 0.6, -w); }
    g.add(ball(0.27, 10, 6), STAHL, 0, y, z, 0, 0, 0, 1, 1, 1.9);
    for (const s of [-1, 1]) { g.add(box(0.5, 0.42, 1.0, 0.03), HOLZ, s * 0.72, 1.36, z, 0, 0, s * 0.5); for (const q of [-0.36, 0.36]) g.beam(GURT, s * 0.95, 1.17, z + q, s * 0.86, y + 0.74, z + q, 0.03, 0.03, 4); }
    for (const q of [-0.36, 0.36]) g.add(torus(1.15, 0.03, 14, PI * 0.56, 3), GURT, 0, y, z + q, 0, 0, PI * 0.22);
  }
  return g;
}
/** leerer Rungenwagen mit Resten der Ladung */
function leer(): Geo {
  const g = new Geo();
  gestell(g, true); for (let i = 0; i < 9; i++) g.add(box(2.1, 0.09, 0.6, 0.01), i % 3 ? HOLZ : m('#5b4631', 'holz'), 0, 1.13, -2.6 + i * 0.65);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) g.add(box(0.09, 0.85, 0.12, 0), ROST, s * 1.05, 1.5, -2.5 + i * 1.25);
  g.add(box(0.9, 0.12, 0.1, 0), HOLZ, 0.2, 1.24, 0.6, 0, 0.5); g.add(box(0.5, 0.3, 0.5, 0.02), HOLZ, -0.6, 1.32, -1.9, 0, 0.3); g.add(torus(0.28, 0.05, 10, PI * 2, 4), m('#3d4247'), 0.5, 1.2, 1.7, PI / 2);
  return g;
}
/** Reisezugwagen mit erleuchteten Fenstern */
function person(): Geo {
  const g = new Geo(), GRUEN = m('#2f5047'), TIEF = m('#223d36'), CREME = m('#cfc4a4'), RAHMEN = m('#8f8468'), DACH = m('#666b6b'), FENSTER = fl('#ffd48a', 'glas', 0.42);
  gestell(g, true); g.add(box(2.18, 0.12, 6.12, 0.02), TIEF, 0, 1.12, 0); g.add(box(2.14, 0.9, 6.1, 0.05), GRUEN, 0, 1.56, 0); g.add(box(2.14, 0.82, 6.1, 0.04), CREME, 0, 2.38, 0); g.add(box(2.17, 0.06, 6.12, 0), RAHMEN, 0, 1.99, 0);
  for (const [w, y, h] of [[2.24, 2.82, 0.14], [1.96, 2.93, 0.14], [1.4, 3.03, 0.12]] as const) g.add(box(w, h, 6.2, 0.05, 0.88, 1), DACH, 0, y, 0);
  for (let i = 0; i < 6; i++) g.add(box(1.9, 0.03, 0.05, 0), m('#4e5353'), 0, 3.0, -2.6 + i * 1.04);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { const z = -1.72 + i * 0.86; g.add(box(0.05, 0.6, 0.7, 0.01), RAHMEN, s * 1.07, 2.36, z); g.add(box(0.06, 0.48, 0.58, 0.01), FENSTER, s * 1.075, 2.36, z); g.add(box(0.07, 0.04, 0.6, 0), RAHMEN, s * 1.08, 2.46, z); g.add(box(0.03, 0.56, 0.72, 0.01), TIEF, s * 1.065, 1.54, z); }
    for (const z of [-2.62, 2.62]) { g.add(box(0.06, 1.55, 0.64, 0.02), TIEF, s * 1.06, 1.93, z); g.add(box(0.07, 0.42, 0.36, 0), FENSTER, s * 1.07, 2.36, z); for (const k of [-0.38, 0.38]) g.add(cyl(0.018, 0.018, 0.8, 5), STAHL, s * 1.12, 1.75, z + k); for (let i = 0; i < 2; i++) g.add(box(0.26, 0.05, 0.56, 0), STAHL, s * 1.05, 0.58 + i * 0.28, z); }
    for (let i = 0; i < 5; i++) g.add(box(0.96 - (i % 2) * 0.1, 1.72, 0.05, 0), DUNKEL, 0, 1.95, s * (3.06 + i * 0.035)); for (const x of [-0.78, 0.78]) g.add(box(0.36, 0.42, 0.04, 0), SCHEIBE, x, 2.36, s * 3.05);
  }
  for (const z of [-1.6, 0, 1.6]) { g.add(cyl(0.2, 0.24, 0.12, 10), DACH, 0, 3.12, z); g.add(cyl(0.27, 0.27, 0.04, 10), m('#4e5353'), 0, 3.2, z); }
  for (const s of [-0.8, 0.8]) g.add(cyl(0.08, 0.08, 0.05, 8), SCHLUSS, s, 1.35, -3.07, PI / 2);
  return g;
}
/** Wagen 13: gepanzert, fensterlos, mit Antennen und Lautsprechern */
function panzer(): Geo {
  const g = new Geo(), P = m('#3a4147'), P2 = m('#2b3136');
  gestell(g, true);
  g.add(box(2.36, 0.5, 6.0, 0.04), P2, 0, 0.86, 0); g.add(box(2.3, 1.75, 6.1, 0.1, 0.86, 0.96), P, 0, 1.98, 0); g.add(box(1.7, 0.16, 5.3, 0.05), P2, 0, 2.92, 0);
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { g.add(box(0.06, 1.3, 1.3, 0.03), P2, s * 1.09, 1.95, -2.2 + i * 1.47, 0, 0, s * 0.09); for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]] as const) g.add(cyl(0.05, 0.05, 0.05, 5), STAHL, s * (1.125 - b * 0.09), 1.95 + b, -2.2 + i * 1.47 + a, 0, 0, PI / 2); }
    g.add(box(0.08, 0.09, 0.7, 0), fl('#ff9a3a', 'lampe', 0.5), s * 1.1, 2.2, 0.0); }
  // Sendemast, Schüssel, Peilrahmen, Trichter
  g.beam(STAHL, 0.45, 3, -2.1, 0.45, 5.4, -2.1, 0.05, 0.03, 5); for (let i = 0; i < 3; i++) g.add(box(0.9 - i * 0.22, 0.04, 0.04, 0), STAHL, 0.45, 4.2 + i * 0.45, -2.1);
  g.add(torus(0.42, 0.04, 14, PI * 2, 4), STAHL, -0.4, 3.55, -1.2); g.beam(STAHL, -0.4, 3, -1.2, -0.4, 3.15, -1.2, 0.05, 0.05, 5);
  g.add(ball(0.62, 12, 5, PI * 0.42), m('#c9cdcb'), 0, 3.62, 0.9, 2.2); g.beam(STAHL, 0, 3, 0.9, 0, 3.5, 0.9, 0.07, 0.06, 5);
  for (const s of [-1, 1]) g.add(cyl(0.3, 0.09, 0.45, 9, true), m('#9aa09c'), s * 0.5, 3.2, 2.35, PI / 2 - 0.1, s * 0.4);
  g.add(box(0.5, 0.45, 0.05, 0), m('#d8d2c2'), 0.75, 1.6, 3.07);
  return g;
}
function radsatz(): Geo {
  const g = new Geo();
  g.add(cyl(0.07, 0.07, 1.5, 6), ROST, 0, 0, 0, 0, 0, PI / 2);
  for (const s of [-1, 1]) { g.add(cyl(0.36, 0.36, 0.12, 14), m('#4b3a30'), s * 0.72, 0, 0, 0, 0, PI / 2); g.add(cyl(0.29, 0.29, 0.02, 12), m('#7c7672'), s * 0.79, 0, 0, 0, 0, PI / 2); for (let i = 0; i < 2; i++) g.add(box(0.03, 0.56, 0.08, 0), DUNKEL, s * 0.8, 0, 0, i * PI / 2); }
  return g;
}
/** Weichenlaterne: Pfeil zur Seite (an) oder senkrechter Balken */
function laterne(an: boolean): Geo {
  const g = new Geo();
  g.add(box(0.9, 0.2, 0.5, 0.03), m('#75654f'), 0, 0.1, 0); g.beam(STAHL, 0.2, 0.2, 0, 0.2, 0.7, 0.28, 0.04, 0.04, 5); g.add(ball(0.12, 7, 5), m('#b23a26'), 0.2, 0.72, 0.3);
  g.beam(DUNKEL, 0, 0.1, 0, 0, 1.5, 0, 0.07, 0.07, 6); g.add(box(0.95, 0.95, 0.5, 0.05), DUNKEL, 0, 1.95, 0);
  const F = fl(an ? '#ffc23a' : '#e9f2ff', 'lampe', 1);
  for (const s of [-1, 1]) if (an) { g.add(box(0.55, 0.16, 0.04, 0), F, -0.08, 1.95, s * 0.27); for (const k of [-1, 1]) g.add(box(0.42, 0.15, 0.04, 0), F, 0.2, 1.95 + k * 0.13, s * 0.27, 0, 0, -k * 0.75); } else g.add(box(0.2, 0.72, 0.04, 0), F, 0, 1.95, s * 0.27);
  return g;
}

const NEUTRAL = [1, 1, 1];
const glatt = (t: number): number => { const c = t < 0 ? 0 : t > 1 ? 1 : t; return c * c * (3 - 2 * c); };

/** Kaputtes Gleis: aufgeworfener Trichter über dem Bett, hochgebogene Schienen, zersplitterte Schwellen. z läuft am Gleis entlang. */
function bruch(): Geo {
  const g = new Geo(), q = rng(29), ERDE = m('#6a5646', 'schotter'), ERDE2 = m('#54453a', 'schotter'), RUSS = m('#1f1a17', 'glatt'), n = 14, B = 5.2, L = 8.6, h: number[][] = [];
  for (let i = 0; i <= n; i++) { h.push([]); for (let k = 0; k <= n; k++) {
    const x = (i / n - 0.5) * B, z = (k / n - 0.5) * L, d = Math.hypot(x / 1.45, z / 2.0), kante = glatt((1 - Math.max(Math.abs(x) / (B / 2), Math.abs(z) / (L / 2))) * 2.6);
    h[i]!.push(-0.35 + kante * (0.83 + 0.75 * Math.exp(-((d - 1.05) ** 2) / 0.16) * (0.7 + 0.5 * q())) + q() * 0.07);
  } }
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
    const P = (a: number, b: number) => [(a / n - 0.5) * B, h[a]![b]!, (b / n - 0.5) * L], s = new THREE.BufferGeometry(), mx = ((i + 0.5) / n - 0.5) * B, mz = ((k + 0.5) / n - 0.5) * L;
    s.setAttribute('position', new THREE.Float32BufferAttribute([...P(i, k), ...P(i, k + 1), ...P(i + 1, k + 1), ...P(i, k), ...P(i + 1, k + 1), ...P(i + 1, k)], 3)); s.computeVertexNormals();
    g.add(s, Math.hypot(mx / 1.45, mz / 2) < 0.7 ? RUSS : q() < 0.5 ? ERDE : ERDE2);
  }
  // Schienen: laufen an und biegen sich vor dem Trichter nach oben und außen
  for (const e of [-1, 1]) for (const s of [-1, 1]) { let a = [s * 0.72, 0.34, e * 4.6]; const f = 0.75 + q() * 0.7, w = (q() - 0.25) * s * 0.8;
    for (let k = 1; k <= 6; k++) { const t = k / 6, b = [s * 0.72 + w * t * t, 0.34 + f * 1.5 * t * t * t, e * (4.6 - 3.3 * t)]; g.beam(k > 4 ? STAHL : ROST, a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, 0.085, 0.085, 4); a = b; } }
  for (let i = 0; i < 11; i++) { const a = q() * 6.28, d = 1.2 + q() * 1.5; g.add(box(0.24, 0.13, 0.7 + q() * 1.3, 0), i % 3 ? HOLZ : m('#3a2d22', 'glatt'), Math.sin(a) * d * 1.05, 0.72 + q() * 0.25, Math.cos(a) * d * 1.45, (q() - 0.5) * 1.1, q() * 3, (q() - 0.5) * 0.7); }
  for (let i = 0; i < 12; i++) { const a = q() * 6.28, d = 1.3 + q() * 1.4, r = 0.12 + q() * 0.2; g.add(new THREE.IcosahedronGeometry(r, 0), i % 2 ? ERDE2 : m('#8a857e', 'glatt'), Math.sin(a) * d, 0.62 + q() * 0.2, Math.cos(a) * d * 1.4, q() * 3, q() * 3); }
  return g;
}
/** Frisch geflicktes Gleis: neuer Schotter, helle Schwellen, blanke Schienen */
function flick(): Geo {
  const g = new Geo(), q = rng(31), NEU = [m('#b58d5c', 'holz'), m('#c49a66', 'holz'), m('#a98151', 'holz')];
  g.add(box(2.7, 0.3, 8.6, 0.06), m('#a19b92', 'schotter'), 0, 0.17, 0);
  for (let i = 0; i < 12; i++) g.add(box(2.2 + q() * 0.1, 0.12, 0.3, 0.01), NEU[i % 3]!, 0, 0.32, -4.1 + i * 0.745, 0, (q() - 0.5) * 0.05);
  for (const s of [-1, 1]) { g.add(box(0.15, 0.06, 8.7, 0), ROST, s * 0.72, 0.4, 0); g.add(box(0.12, 0.05, 8.7, 0), m('#b9bcbd'), s * 0.72, 0.44, 0); }
  g.add(box(0.27, 0.12, 2.1, 0), NEU[0]!, 2.0, 0.12, 1.2, 0, 0.2); g.add(box(0.27, 0.12, 2.1, 0), NEU[1]!, 2.05, 0.23, 1.15, 0, 0.32);
  return g;
}

type Teil = 'bruch' | 'flick' | 'lok' | 'fracht0' | 'fracht1' | 'fracht3' | 'luefter' | 'leer' | 'person' | 'panzer' | 'rad' | 'ab' | 'grade';
const BAU: Record<Teil, () => Geo> = { bruch, flick, lok, fracht0: () => gueterwagen(0), fracht1: () => gueterwagen(1), fracht3: () => gueterwagen(3), luefter, leer, person, panzer, rad: radsatz, ab: () => laterne(true), grade: () => laterne(false) };
const teilVon = (a: WagenArt, i: number): Teil => (a === 'fracht' ? (['fracht0', 'fracht1', 'fracht3'] as const)[i % 3]! : a);


const rand = (a: number, b: number): number => a + Math.random() * (b - a);
/** Höhe der Schienenoberkante über dem Gelände, abzüglich Radspalt der Modelle */
const GLEIS = 0.37;

interface Sicht { liegt: number; rauch: number; v: number; funken: number }
interface Wall { mesh: THREE.Mesh; zeug: THREE.Mesh; basis: Float32Array; voll: Float32Array; weg: Float32Array; ab: number; lang: number; fertig: boolean; staub: number; box: [number, number, number, number] }

export class Zuege {
  readonly group = new THREE.Group();
  private readonly teile = {} as Record<Teil, Batch>;
  private readonly sicht = new Map<string, Sicht>();
  private readonly waelle = new Map<number, Wall>();
  private readonly schnee: THREE.Material;
  private readonly tiefe: THREE.MeshDepthMaterial;
  private readonly kegel: THREE.Mesh[] = [];
  private readonly kegelMat: THREE.ShaderMaterial;
  private readonly kegelGeo: THREE.BufferGeometry;

  private readonly mat: THREE.Material;

  constructor(private readonly sh: Shared, private readonly dec: Decals, private readonly fx: Effects, private readonly map: GameState['map']) {
    const mat = (this.mat = hausMaterial(sh, 'zug'));
    for (const k of Object.keys(BAU) as Teil[]) { const b = (this.teile[k] = new Batch(BAU[k]().build(0.25), mat, k === 'rad' ? 240 : k === 'ab' || k === 'grade' || k === 'bruch' || k === 'flick' ? 12 : 24, k !== 'rad')); b.mesh.name = `zug-${k}`; this.group.add(b.mesh); }
    this.schnee = propMaterial(sh, false);
    // Weiche Hänge im Streiflicht werfen sonst Streifen auf sich selbst
    this.schnee.shadowSide = THREE.FrontSide;
    this.tiefe = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 6 });
    // Lichtkegel: Hülle aus Dunst, zur Lok hin heller
    this.kegelGeo = new THREE.CylinderGeometry(2.6, 0.16, 15, 18, 6, true).translate(0, 7.5, 0).rotateX(PI / 2);
    this.kegelMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 1 } },
      vertexShader: 'varying float vL; varying vec3 vN, vV; void main(){ vL = position.z / 15.; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float uK; varying float vL; varying vec3 vN, vV; void main(){ float a = pow(max(1. - vL, 0.), 2.) * pow(abs(dot(normalize(vN), normalize(vV))), 1.5) * .2 * uK; gl_FragColor = vec4(vec3(1., .72, .33) * a * a * 6., 1.); }' });
  }

  draw(st: GameState, alpha: number, dt: number, time: number, lampen: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    const { map } = st;
    for (const g of map.gleise ?? []) {
      const p = g.punkte[1], q = g.punkte[Math.min(6, g.punkte.length - 1)], a = g.punkte[0]; if (!p || !q || !a) continue;
      const w = Math.atan2(p.x - a.x, p.z - a.z), s = Math.sin(w), c = Math.cos(w), seite = (q.x - a.x) * c - (q.z - a.z) * s > 0 ? 1 : -1;
      const x = p.x - c * seite * 2.5, z = p.z + s * seite * 2.5;
      // Die Tafel blickt entlang des Gleises, der Pfeil zeigt zum Abzweig
      E.compose(P.set(x, heightAt(map, x, z), z), Q.setFromEuler(EU.set(0, w + (seite < 0 ? PI : 0), 0)), S.set(1, 1, 1));
      this.teile[g.an ? 'ab' : 'grade'].push(E, NEUTRAL, 1);
      this.dec.onGround(SHAPE.glow, x, z, 2.2, 0, g.an ? 1 : 0.75, g.an ? 0.7 : 0.85, g.an ? 0.2 : 1, 0.3);
    }
    if (st.mission) for (const b of st.mission.gleisbruch) {
      const l = laenge(map.rail), o = ortAuf(map.rail, b.ab * l), s = Math.sin(o.heading), c = Math.cos(o.heading), y = (d: number) => Math.max(heightAt(map, o.x + s * d, o.z + c * d), 0.2);
      if (o.x < vx0 - 6 || o.x > vx1 + 6 || o.z < vz0 - 6 || o.z > vz1 + 6) continue;
      E.compose(P.set(o.x, (y(3) + y(-3)) / 2 + 0.04, o.z), Q.setFromEuler(EU.set(-Math.atan2(y(3) - y(-3), 6), o.heading, 0, 'YXZ')), S.set(1, 1, 1));
      this.teile[b.heil ? 'flick' : 'bruch'].push(E, NEUTRAL, 1);
      if (!b.heil && dt > 0 && Math.random() < dt * 3) this.fx.part(o.x + rand(-0.8, 0.8), y(0) + 0.7, o.z + rand(-0.8, 0.8), 0.2, 0.9, 0, 2.2, 0.3, 1.3, 0.2, 0.18, 0.17, 0.26, 0, 0);
    }
    for (const w of st.mission?.szene ? [] : st.mission?.weichen ?? []) {
      if (w.x < vx0 - w.r || w.x > vx1 + w.r || w.z < vz0 - w.r || w.z > vz1 + w.r) continue;
      const n = Math.max(Math.round(w.r * 3), 12), [r, g, b] = w.an ? [0.35, 1, 0.86] : [1, 0.68, 0.4], puls = 0.5 + 0.5 * Math.sin(time * (w.an ? 1.4 : 3));
      this.dec.onGround(SHAPE.disc, w.x, w.z, w.r, 0, r!, g!, b!, w.an ? 0.14 : 0.06);
      for (let k = 0; k < n; k++) { const a = (k / n) * 2 * PI + (w.an ? time * 0.05 : 0); this.dec.onGround(SHAPE.dash, w.x + Math.sin(a) * w.r, w.z + Math.cos(a) * w.r, 0.75, a + PI / 2, r!, g!, b!, (w.an ? 0.75 : 0.5) + 0.2 * puls); }
    }
    const basis = st.mission?.szene ? null : st.mission?.zugbasis;
    if (basis) this.basis(st, basis.zug, basis.r, alpha, time);
    let kn = 0;
    for (const z of st.zuege) {
      const line = zugStrecke(map, z), kopf = z.ps + (z.s - z.ps) * alpha, orte = z.wagen.map((_, i) => wagenOrt(line, kopf, i));
      let v = this.sicht.get(z.id); if (!v) this.sicht.set(z.id, (v = { liegt: z.kaputt ? 9 : 0, rauch: 0, v: z.v, funken: 0 }));
      if (z.kaputt) v.liegt += dt; else v.liegt = 0;
      const seen = z.v > 0 || !!st.mission?.szene || orte.some((o) => o.x >= 0 && o.z >= 0 && o.x < map.size && o.z < map.size && st.fog[tileIndex(map, o.x, o.z)] === 2);
      const bremst = dt > 0 && z.v > 0.5 && z.v < v.v - 0.004; v.v = z.v;
      if (!seen) continue;
      v.rauch += dt; v.funken += dt; const puff = v.rauch > 0.09, funk = bremst && v.funken > 0.05; if (puff) v.rauch = 0; if (funk) v.funken = 0;
      for (let i = 0; i < orte.length; i++) {
        const o = orte[i]!; if (o.x < vx0 - 8 || o.x > vx1 + 8 || o.z < vz0 - 8 || o.z > vz1 + 8) continue;
        kn = this.wagen(st, z, v, o, i, kopf, time, puff, funk, lampen, kn);
      }
    }
    for (const id of this.sicht.keys()) if (!st.zuege.some((z) => z.id === id)) this.sicht.delete(id);
    for (let i = kn; i < this.kegel.length; i++) this.kegel[i]!.visible = false;
    for (const k in this.teile) this.teile[k as Teil].flush();

    const jetzt = st.time + (alpha - 1) * TICK;
    for (const l of st.lawinen) this.lawine(st, l, jetzt, dt);
    for (const [id, w] of this.waelle) if (!st.lawinen.some((l) => l.id === id)) { this.abbau(w); this.waelle.delete(id); }
  }

  /** Lichtfleck neben oder vor dem Zug, auf dem Viadukt liegt er auf der Fahrbahn */
  private schein(x: number, z: number, r: number, cr: number, cg: number, cb: number, a: number): void {
    const g = heightAt(this.map, x, z), y = gleisHoehe(this.map, x, z);
    if (y - g < 0.5) this.dec.onGround(SHAPE.glow, x, z, r, 0, cr, cg, cb, a); else this.dec.put(SHAPE.glow, x, y + 0.2, z, Math.min(r, 2.6), 0, 0, 0, cr, cg, cb, a);
  }

  /** ein Wagen; liefert die Zahl benutzter Lichtkegel */
  private wagen(st: GameState, z: Zug, v: Sicht, o: { x: number; z: number; heading: number }, i: number, kopf: number, time: number, puff: boolean, funk: boolean, lampen: number, kn: number): number {
    const { map } = st, { fx } = this, art = z.wagen[i]!, s = Math.sin(o.heading), c = Math.cos(o.heading);
    const h = (d: number) => Math.max(z.gleis === null ? gleisHoehe(map, o.x + s * d, o.z + c * d) : heightAt(map, o.x + s * d, o.z + c * d), 0.2), va = h(1.95), vb = h(-1.95), fahrt = Math.min(z.v / 14, 1);
    let x = o.x, y = (va + vb) / 2 + GLEIS, q = o.z, yaw = o.heading, nick = -Math.atan2(va - vb, 3.9), roll = 0;
    // leichtes Schlingern, jeder Wagen für sich
    y += Math.sin(kopf * 1.9 + i * 2.1) * 0.012 * fahrt; roll += Math.sin(kopf * 0.62 + i * 1.7) * 0.014 * fahrt; if (art === 'lok') y += Math.sin(time * 43) * 0.004;
    if (z.kaputt) { // entgleist: kippt zur Seite, vorn weiter als hinten
      const r = rng(i * 17 + z.id.length * 5 + 3), k = glatt(v.liegt / 1.1), seite = i % 2 ? 1 : -1, stark = 1 - (i / Math.max(z.wagen.length, 1)) * 0.75, kipp = (0.35 + r() * 1.05) * stark;
      const quer = seite * (0.8 + r() * 1.5) * stark * k;
      x += c * quer; q -= s * quer; yaw += (r() - 0.5) * 0.85 * stark * k; roll -= seite * kipp * k; y = heightAt(map, x, q) * k + y * (1 - k) + Math.sin(kipp) * 0.75 * k;
      if (puff && Math.random() < 0.55 * stark) fx.smoke(x + rand(-1, 1), y + 1.6, q + rand(-1, 1), 1.9, 0.85);
      if (puff && i === 0) fx.fire(x + rand(-0.9, 0.9), y + 1.5, q + rand(-0.9, 0.9), 0.9);
    }
    E.compose(P.set(x, y, q), Q.setFromEuler(EU.set(nick, yaw, roll, 'YXZ')), S.set(1, 1, 1));
    const an = z.licht && !z.kaputt;
    this.teile[teilVon(art, i)].push(E, NEUTRAL, an ? 1 : 0);
    if (art !== 'fracht') for (const d of [-2.43, -1.47, 1.47, 2.43]) { L.compose(P.set(0, 0.4, d), Q.setFromEuler(EU.set((kopf / 0.36) % (2 * PI), 0, 0)), S.set(1, 1, 1)); this.teile.rad.push(W.multiplyMatrices(E, L), NEUTRAL, 0); }
    if (funk) for (const d of [-1.95, 1.95]) for (const k of [-0.72, 0.72]) if (Math.random() < 0.6) {
      const a = o.x + s * d + c * k, b = o.z + c * d - s * k;
      for (let n = 0; n < 2; n++) fx.part(a, y + 0.1, b, -s * z.v * rand(0.1, 0.4) + c * k * rand(0.5, 3), rand(0.6, 2.6), -c * z.v * rand(0.1, 0.4) - s * k * rand(0.5, 3), rand(0.25, 0.55), 0.13, 0.04, 1, 0.7, 0.26, 1, 0.85, -9);
    }
    if (art === 'lok') {
      // Dieselqualm: im Stand dünn, beim Anfahren dick
      if (puff && !z.kaputt) for (const k of [-0.28, 0.28]) if (Math.random() < 0.35 + 0.65 * fahrt) { const g = 0.13 + Math.random() * 0.06; fx.part(x + s * 0.1 + c * k, y + 3.3, q + c * 0.1 - s * k, s * z.v * 0.35 + rand(-0.2, 0.4), rand(1.6, 2.6), c * z.v * 0.35 + rand(-0.3, 0.2), rand(1.1, 1.9), 0.3, 1.5 + fahrt, g, g, g, 0.42, 0, 0.2); }
      if (an) {
        const stark = 0.45 + 0.55 * lampen;
        for (let n = 0; n < 5; n++) { const d = 4.6 + n * 3; this.schein(x + s * d, q + c * d, 1.7 + n * 0.95, 1, 0.84, 0.55, (0.7 - n * 0.11) * stark); }
        let k = this.kegel[kn]; if (!k) { k = new THREE.Mesh(this.kegelGeo, this.kegelMat); k.frustumCulled = false; k.renderOrder = 6; k.matrixAutoUpdate = false; this.kegel.push(k); this.group.add(k); }
        this.kegelMat.uniforms.uK!.value = stark; k.visible = true; kn++;
        k.matrix.compose(P.set(x + s * 3.05, y + 1.7, q + c * 3.05), Q.setFromEuler(EU.set(nick + 0.07, yaw, 0, 'YXZ')), S.set(1, 1, 1)); k.matrixWorldNeedsUpdate = true;
      }
    } else if (i === z.wagen.length - 1 && an) this.schein(x - s * 3.6, q - c * 3.6, 1.1, 1, 0.12, 0.05, 0.5);
    if (art === 'person' && an) for (const k of [-1, 1]) this.schein(x + c * k * 2.3, q - s * k * 2.3, 2.6, 1, 0.7, 0.35, 0.22 * (0.4 + lampen));
    return kn;
  }

  /** Versorgungszug: gestrichelte Hülle um alle Wagen, darin ein Hauch Licht auf dem Boden */
  private basis(st: GameState, id: string, r: number, alpha: number, time: number): void {
    const z = st.zuege.find((o) => o.id === id); if (!z || z.kaputt) return;
    const line = zugStrecke(st.map, z), kopf = z.ps + (z.s - z.ps) * alpha, orte = z.wagen.map((_, i) => wagenOrt(line, kopf, i)), n = Math.round(r * 5), puls = 0.5 + 0.5 * Math.sin(time * 1.4);
    orte.forEach((o, i) => {
      this.dec.onGround(SHAPE.glow, o.x, o.z, 4.6, 0, 0.45, 1, 0.8, 0.07 + 0.03 * puls);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 2 * PI + time * 0.02, x = o.x + Math.sin(a) * r, q = o.z + Math.cos(a) * r;
        if (x < 0 || q < 0 || x > st.map.size || q > st.map.size || orte.some((p, j) => j !== i && Math.hypot(p.x - x, p.z - q) < r - 0.05)) continue;
        this.dec.onGround(SHAPE.dash, x, q, 0.62, a + PI / 2, 0.5, 1, 0.85, 0.3 + 0.12 * puls);
      }
    });
  }

  entgleist(x: number, z: number): void {
    const { fx } = this, y = gleisHoehe(this.map, x, z);
    fx.explode(x, z, 2.2, y - heightAt(this.map, x, z)); fx.spark(x, y + 0.6, z, 34, 12); fx.bump(x, z, 0.75);
    for (let i = 0; i < 18; i++) { const a = rand(0, 2 * PI), d = rand(0.5, 6); fx.dust(x + Math.sin(a) * d, y, z + Math.cos(a) * d, 3.6); }
    fx.debris(x, y + 1.4, z, 14, 0, 1.3);
  }

  // ------------------------------------------------------------------ Lawine

  /** Schneewall als Gitter über dem Gelände: s läuft talwärts, q quer; am Rand läuft er in Zungen aus */
  private walle(st: GameState, l: Lawine): Wall {
    const { map } = st, dx = l.tx - l.x, dz = l.tz - l.z, lang = Math.hypot(dx, dz) || 1, ux = dx / lang, uz = dz / lang, R = l.r + 2.6, SCHRITT = 0.85;
    const na = Math.ceil((lang + l.r + 5) / SCHRITT), nq = Math.ceil((2 * R) / SCHRITT), w = nq + 1, n = (na + 1) * w, q = rng(l.id * 31 + 7);
    const gitter = Array.from({ length: 1024 }, () => q()), rauschen = (a: number, b: number): number => {
      const x = Math.floor(a), y = Math.floor(b), u = glatt(a - x), v = glatt(b - y), g = (i: number, k: number) => gitter[(((i & 31) << 5) | (k & 31))]!;
      return (g(x, y) * (1 - u) + g(x + 1, y) * u) * (1 - v) + (g(x, y + 1) * (1 - u) + g(x + 1, y + 1) * u) * v;
    };
    const basis = new Float32Array(n), voll = new Float32Array(n), weg = new Float32Array(n), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), idx: number[] = [];
    for (let i = 0; i <= na; i++) for (let k = 0; k <= nq; k++) {
      const o = i * w + k, s = -l.r - 1.5 + i * SCHRITT, b = -R + (k * 2 * R) / nq, x = l.x + ux * s + uz * b, z = l.z + uz * s - ux * b;
      const r1 = rauschen(s * 0.17 + 9, b * 0.17 + 4), r2 = rauschen(s * 0.55, b * 0.55 + 11), r3 = rauschen(s * 1.3 + 3, b * 1.3);
      const ausQ = glatt((l.r + 0.9 + (r1 - 0.5) * 3.2 - Math.abs(b)) / 2.4), ausS = glatt((s + l.r + 1.4 + (r2 - 0.5) * 1.6) / 2.2) * glatt((lang + 1.1 + (r1 - 0.5) * 3 - s) / 2.6), rand2 = ausQ * ausS;
      // unten staut sich der Schnee, oben ist die Bahn ausgeräumt
      const stau = 0.8 + 1.3 * glatt((s / lang - 0.25) / 0.65);
      basis[o] = heightAt(map, Math.min(Math.max(x, 0), map.size), Math.min(Math.max(z, 0), map.size)); weg[o] = s;
      voll[o] = rand2 * (stau * (0.65 + 0.7 * r1) + 0.75 * r2 + 0.45 * Math.pow(r3, 3) * 2) - 0.12 * (1 - rand2) - (rand2 < 0.02 ? 0.35 : 0);
      pos[o * 3] = x; pos[o * 3 + 1] = basis[o]! - 0.4; pos[o * 3 + 2] = z;
      const erde = glatt((r3 - 0.7) * 5) * 0.5 + glatt((0.32 - r2) * 4) * 0.28, h = 0.8 + 0.2 * r2;
      col[o * 3] = (0.8 * (1 - erde) + 0.34 * erde) * h; col[o * 3 + 1] = (0.85 * (1 - erde) + 0.27 * erde) * h; col[o * 3 + 2] = (0.95 * (1 - erde) + 0.22 * erde) * h;
      if (i < na && k < nq) idx.push(o, o + w, o + 1, o + 1, o + w, o + w + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, this.schnee); mesh.customDepthMaterial = this.tiefe; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
    // Trümmer: Felsbrocken, Stämme, Schneeklumpen
    const t = new Geo(), FELS = [m('#6d6259', 'glatt'), m('#5a514a', 'glatt')], STAMM = m('#4a3828', 'glatt'), AST = m('#33452f', 'glatt'), KLUMPEN = m('#dfe7f2', 'glatt'), zahl = Math.round((lang * l.r) / 5.5);
    for (let i = 0; i < zahl; i++) {
      const s = -l.r * 0.3 + Math.pow(q(), 0.7) * (lang + l.r * 0.25), b = (q() * 2 - 1) * (l.r - 0.6), a = Math.min(Math.max(Math.round((s + l.r + 1.5) / SCHRITT), 0), na), k = Math.min(Math.max(Math.round(((b + R) * nq) / (2 * R)), 0), nq), o = a * w + k;
      const x = pos[o * 3]!, z = pos[o * 3 + 2]!, y = basis[o]! + Math.max(voll[o]!, 0), d = q(), gr = 0.35 + q() * 0.75;
      if (d < 0.4) t.add(new THREE.IcosahedronGeometry(gr, 0), FELS[i % 2]!, x, y + gr * 0.12, z, q() * 3, q() * 3, 0, 1, 0.75, 1.15);
      else if (d < 0.62) { const e = q() * 2 * PI, f = (q() - 0.35) * 0.9, L2 = 2 + q() * 2.2, ex = x + Math.sin(e) * L2, ez = z + Math.cos(e) * L2, ey = y + f * L2 * 0.6; t.beam(STAMM, x, y - 0.1, z, ex, ey, ez, 0.17, 0.08, 6); for (let j = 0; j < 4; j++) { const u = 0.45 + j * 0.15; t.add(new THREE.ConeGeometry(0.55 - j * 0.1, 0.5, 6), AST, x + (ex - x) * u, y + (ey - y) * u, z + (ez - z) * u, PI / 2 - f * 0.5, e, 0); } }
      else t.add(new THREE.IcosahedronGeometry(gr * 0.8, 0), KLUMPEN, x, y + gr * 0.2, z, q() * 3, q() * 3, 0, 1, 0.85, 1);
    }
    const tg = t.build(0.1); tg.deleteAttribute('aMask');
    const zeug = new THREE.Mesh(tg, this.schnee); zeug.frustumCulled = false; zeug.castShadow = zeug.receiveShadow = true;
    zeug.visible = mesh.visible = false; this.group.add(mesh, zeug);
    return { mesh, zeug, basis, voll, weg, ab: l.ab, lang, fertig: false, staub: 0, box: [ux, uz, R, l.r] };
  }

  private lawine(st: GameState, l: Lawine, jetzt: number, dt: number): void {
    const { map } = st, { fx } = this, f = (jetzt - l.ab) / LAWINE_DAUER;
    let w = this.waelle.get(l.id); if (!w) this.waelle.set(l.id, (w = this.walle(st, l)));
    if (w.fertig) return;
    const [ux, uz] = w.box;
    if (f < 0) { // es grollt, oben löst sich der erste Schnee
      const k = glatt(1 + f * LAWINE_DAUER / LAWINE_WARNUNG); fx.bump(l.x, l.z, 0.05 * k);
      if (dt > 0 && Math.random() < k * 0.7) { const q = rand(-1, 1) * l.r; this.wolke(map, l.x + uz * q, l.z - ux * q, ux, uz, 1, 1.4); }
      return;
    }
    const front = Math.min(f, 1.25) * (w.lang + l.r + 2) - l.r, p = w.mesh.geometry.getAttribute('position') as THREE.BufferAttribute, a = p.array as Float32Array;
    const ende = f >= 1.25, welle = ende ? 0 : 1 - glatt((f - 0.88) / 0.35);
    for (let o = 0; o < w.voll.length; o++) {
      const d = front - w.weg[o]!, da = ende ? 1 : glatt((d + 1.5) / 3.5), v = w.voll[o]!, walze = v > 0 && welle > 0 ? welle * 2.6 * Math.exp(-((d - 2.4) * (d - 2.4)) / 7) * (0.7 + 0.5 * Math.sin(o * 2.39 + jetzt * 14) * 0.6) * Math.min(v, 1) : 0;
      a[o * 3 + 1] = w.basis[o]! + v * da - 0.45 * (1 - da) + walze;
    }
    p.needsUpdate = true; w.mesh.geometry.computeVertexNormals(); w.mesh.visible = true; w.zeug.visible = f > 0.96;
    if (ende) { w.fertig = true; return; }
    if (dt <= 0) return;
    const fx0 = l.x + ux * Math.min(front, w.lang), fz0 = l.z + uz * Math.min(front, w.lang);
    if (f < 1.05) {
      fx.bump(fx0, fz0, 0.13);
      w.staub += dt * 70 * Math.min(l.r / 8, 1.4);
      while (w.staub > 1) { w.staub--; const q = rand(-1.05, 1.05) * l.r, s = -rand(-1.5, 5); this.wolke(map, fx0 + uz * q + ux * s, fz0 - ux * q + uz * s, ux, uz, 7, rand(3.2, 5.6)); }
    } else if (Math.random() < dt * 25) { const q = rand(-1, 1) * l.r, s = -rand(0, w.lang * 0.6); this.wolke(map, l.tx + uz * q + ux * s, l.tz - ux * q + uz * s, ux, uz, 0.6, 4.5); }
  }
  /** Schneestaub: groß, hell, langlebig */
  private wolke(map: GameState['map'], x: number, z: number, ux: number, uz: number, v: number, s: number): void {
    const y = heightAt(map, Math.min(Math.max(x, 0), map.size), Math.min(Math.max(z, 0), map.size)) + rand(0.4, 2.4), h = rand(0.72, 0.92) * (0.35 + 0.65 * this.sh.uGlanz.value);
    this.fx.part(x, y, z, ux * v * rand(0.4, 1.1) + rand(-1, 1), rand(0.5, 2.6), uz * v * rand(0.4, 1.1) + rand(-1, 1), rand(1.3, 2.9), s * 0.4, s, h * 0.95, h * 0.98, h * 1.04, 0.42, 0, 0.15);
  }
  private abbau(w: Wall): void { this.group.remove(w.mesh, w.zeug); w.mesh.geometry.dispose(); w.zeug.geometry.dispose(); }

  dispose(): void { for (const k in this.teile) this.teile[k as Teil].dispose(); for (const w of this.waelle.values()) this.abbau(w); this.schnee.dispose(); this.mat.dispose(); this.tiefe.dispose(); this.kegelGeo.dispose(); this.kegelMat.dispose(); }
}
const E = new THREE.Matrix4(), L = new THREE.Matrix4(), W = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
