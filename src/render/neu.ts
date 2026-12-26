import * as THREE from 'three';
import { Geo, ball, box, cyl, rng, torus, type Mat } from './geo';
import { DARK, GLAS, KANZEL, GUMMI, HOLZ, LACK, LACK2, LAMPE, LOCH, SCHEIN, STAHL, TEAM, WAFFE } from './units';

/* Fluggeräte und Spezialfahrzeuge der drei Völker samt den Gebäuden, aus denen sie kommen. Blick nach +z, Einheit Meter. */
export type LuftPart = 'schirm' | 'abfang' | 'raketer' | 'frachter' | 'transport' | 'kundschafter';
export type SchwerPart = 'belagerer' | 'belagerturm' | 'werfer' | 'werferkasten' | 'bohrer' | 'bohrkopf' | 'flakburg' | 'flakburgturm' | 'schlacke' | 'kuebel';
export type WerkPart = 'hubplatz' | 'windsack' | 'geschuetz' | 'katze' | 'schmiede';
export type NeuPart = LuftPart | SchwerPart | WerkPart;

const PI = Math.PI, LR = [-1, 1];
const HELL: Mat = { c: '#c9ccc8', team: 0.05, metal: 0.14, flat: true, lack: true };
const ROST: Mat = { c: '#7a4327', metal: 0.2, flat: true };
const WARN: Mat = { c: '#e3a02a', metal: 0.08, flat: true };
const GLUT: Mat = { c: '#ff7a1e', glow: 1, metal: 0 };
const TRIEB: Mat = { c: '#ff9b3d', glow: 0.8, metal: 0 };
const BETON: Mat = { c: '#9a9180', metal: 0.03, flat: true, lack: true }, BETON2: Mat = { c: '#7b7467', metal: 0.03, flat: true, lack: true };
const BLECH: Mat = { c: '#8b8f88', metal: 0.3, flat: true, lack: true }, BLECH2: Mat = { c: '#6d716b', metal: 0.3, flat: true, lack: true };
const PUTZ: Mat = { c: '#c4b28a', metal: 0.03, flat: true, wand: true }, DACH: Mat = { c: '#6f6352', metal: 0.05, flat: true, lack: true };
const ZIEGEL: Mat = { c: '#8a3e29', metal: 0, flat: true }, WEISS: Mat = { c: '#ded8c8', metal: 0.03, flat: true }, ROT: Mat = { c: '#b8442c', metal: 0.05, flat: true };

/** flache Platte aus einem Umriss (x, z) auf einer Seite s */
function platte(g: Geo, m: Mat, s: number, pts: [number, number][], y: number, d: number): void {
  const sh = new THREE.Shape(), p = s > 0 ? pts : [...pts].reverse(); p.forEach(([x, z], i) => (i ? sh.lineTo(x * s, z) : sh.moveTo(x * s, z))); sh.closePath();
  const q = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); q.rotateX(PI / 2); q.deleteAttribute('uv'); g.add(q, m, 0, y, 0);
}
/** Bein mit Rad eines Fahrwerks */
const bein = (g: Geo, x: number, z: number, r = 0.16): void => { g.beam(DARK, x, 0.7, z, x, r, z, 0.05, 0.04, 5); g.add(cyl(r, r, 0.12, 8), GUMMI, x, r, z, 0, 0, PI / 2); };

function luft(r: Partial<Record<NeuPart, THREE.BufferGeometry>>): void {
  { // Fallschirm über einem Soldaten: Kappe aus Bahnen, vier Leinen
    const g = new Geo(); for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2, b = ((i + 1) / 8) * PI * 2, c = i % 2 ? { c: '#e8e2d2', metal: 0 } : TEAM; g.beam(c, Math.sin((a + b) / 2) * 1.05, 3.0, Math.cos((a + b) / 2) * 1.05, 0, 3.75, 0, 0.46, 0.16, 4); }
    for (let i = 0; i < 4; i++) { const a = i * (PI / 2) + 0.4; g.beam(DARK, 0, 1.3, 0, Math.sin(a) * 1.1, 3.0, Math.cos(a) * 1.1, 0.015, 0.015, 3); }
    r.schirm = g.build(0);
  }
  { // Abfangjäger: Nadel mit einem Triebwerk, kleine Flügel weit hinten, Entenflügel vorn, ein hohes Leitwerk
    const g = new Geo();
    g.add(box(0.5, 0.5, 3.4, 0.17, 0.85, 0.9), HELL, 0, 0.95, -0.35); g.add(cyl(0.015, 0.25, 2.0, 9), HELL, 0, 0.95, 2.3, PI / 2); g.add(cyl(0.015, 0.09, 0.7, 7), DARK, 0, 0.95, 3.15, PI / 2);
    g.add(box(0.36, 0.32, 1.1, 0.13, 0.65, 0.6), KANZEL, 0, 1.24, 0.95); g.add(box(0.24, 0.2, 2.0, 0.06, 0.7, 0.9), HELL, 0, 1.22, -0.6);
    for (const s of LR) {
      g.add(box(0.2, 0.36, 1.3, 0.05), LACK2, s * 0.32, 0.92, 0); g.add(box(0.17, 0.3, 0.04, 0), LOCH, s * 0.32, 0.92, 0.66);
      platte(g, HELL, s, [[0.24, 0.1], [1.75, -1.55], [1.75, -2.0], [0.24, -1.75]], 0.98, 0.07); platte(g, TEAM, s, [[1.15, -0.88], [1.78, -1.57], [1.78, -2.02], [1.15, -1.93]], 0.995, 0.1);
      platte(g, TEAM, s, [[0.2, 1.5], [0.85, 1.0], [0.85, 0.8], [0.2, 0.95]], 1.06, 0.06); g.beam(DARK, s * 1.76, 0.94, -1.95, s * 1.76, 0.94, -1.0, 0.055, 0.04, 6); bein(g, s * 0.4, -0.9, 0.14);
    }
    g.add(box(0.07, 1.25, 0.95, 0.02, 1, 0.5), TEAM, 0, 1.75, -1.6, -0.35); g.add(cyl(0.25, 0.21, 0.5, 10), DARK, 0, 0.95, -2.2, PI / 2); g.add(cyl(0.19, 0.19, 0.04, 10), TRIEB, 0, 0.95, -2.46, PI / 2); bein(g, 0, 1.5, 0.13);
    r.abfang = g.build(0);
  }
  { // Raketenflieger: gedrungen, gerade Flügel, zwei Triebwerke auf dem Rücken, dicke Raketenkörbe
    const g = new Geo();
    g.add(box(0.8, 0.78, 3.6, 0.2, 0.82, 0.92), LACK, 0, 1.0, -0.1); g.add(ball(0.39, 9, 6), LACK2, 0, 0.98, 1.75, 0, 0, 0, 1, 0.95, 1.5); g.beam(WAFFE, 0, 0.75, 1.9, 0, 0.75, 2.55, 0.06, 0.06, 6);
    g.add(box(0.6, 0.5, 1.0, 0.16, 0.7, 0.62), KANZEL, 0, 1.48, 0.95); g.add(box(4.5, 0.13, 0.95, 0.04), LACK, 0, 0.92, 0.05);
    for (const s of LR) {
      g.add(box(0.75, 0.15, 0.97, 0.03), TEAM, s * 1.9, 0.925, 0.05);
      g.add(cyl(0.3, 0.26, 1.35, 10), LACK2, s * 0.52, 1.56, -0.95, PI / 2); g.add(cyl(0.24, 0.24, 0.04, 10), LOCH, s * 0.52, 1.56, -0.26, PI / 2); g.add(cyl(0.2, 0.2, 0.05, 10), TRIEB, s * 0.52, 1.56, -1.64, PI / 2);
      for (const x of [1.0, 1.55]) { g.add(cyl(0.2, 0.2, 1.0, 9), DARK, s * x, 0.62, 0.15, PI / 2); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.78; g.add(cyl(0.05, 0.05, 0.03, 5), WARN, s * x + Math.cos(a) * 0.1, 0.62 + Math.sin(a) * 0.1, 0.66, PI / 2); } }
      g.add(box(0.07, 0.78, 0.6, 0.02, 1, 0.75), TEAM, s * 0.92, 1.4, -2.05); bein(g, s * 0.62, -0.25, 0.18);
    }
    g.add(box(1.9, 0.09, 0.6, 0.02), LACK, 0, 1.08, -2.05); bein(g, 0, 1.35, 0.16);
    r.raketer = g.build(0);
  }
  { // Frachtflugzeug: dicker Rumpf, Flügel obenauf, T-Leitwerk, Laderampe am Heck (Propeller extra)
    const g = new Geo();
    g.add(box(1.45, 1.4, 3.9, 0.38, 0.86, 0.96), HELL, 0, 1.2, 0.15); g.add(ball(0.68, 10, 6), HELL, 0, 1.14, 2.1, 0, 0, 0, 1, 0.95, 1.05); g.add(box(1.0, 0.36, 0.5, 0.1, 0.8, 0.6), KANZEL, 0, 1.58, 2.24, 0.35);
    g.add(box(1.1, 0.8, 1.7, 0.2, 0.6, 0.7), HELL, 0, 1.5, -2.2, -0.2); g.add(box(1.0, 0.08, 1.3, 0), LACK2, 0, 0.9, -2.2, -0.42); g.add(box(1.47, 0.24, 3.0, 0.02), TEAM, 0, 1.12, 0);
    g.add(box(5.6, 0.16, 1.05, 0.05), HELL, 0, 1.98, 0.3); g.add(box(1.0, 0.2, 1.3, 0.05), HELL, 0, 1.92, 0.3);
    for (const s of LR) {
      g.add(box(0.8, 0.18, 1.07, 0.03), TEAM, s * 2.4, 1.985, 0.3); g.add(cyl(0.22, 0.26, 1.35, 9), LACK2, s * 1.5, 1.85, 0.75, PI / 2); g.add(ball(0.13, 6, 4), WARN, s * 1.5, 1.85, 1.5);
      g.add(box(0.3, 0.42, 1.2, 0.08), LACK2, s * 0.78, 0.5, -0.1); for (const z of [-0.4, 0.2]) g.add(cyl(0.2, 0.2, 0.14, 8), GUMMI, s * 0.85, 0.2, z, 0, 0, PI / 2);
      for (let i = 0; i < 4; i++) g.add(box(0.04, 0.2, 0.2, 0), KANZEL, s * 0.69, 1.55, 1.1 - i * 0.55);
    }
    g.add(box(0.12, 1.4, 0.95, 0.03, 1, 0.75), TEAM, 0, 2.4, -2.75, -0.25); g.add(box(2.4, 0.09, 0.6, 0.02), HELL, 0, 3.06, -2.95); bein(g, 0, 1.75, 0.17);
    r.frachter = g.build(0);
  }
  { // Transporthubschrauber: langer Kasten mit Rampe, zwei Rotortürme hintereinander (Rotoren extra)
    const g = new Geo();
    g.add(box(1.5, 1.45, 4.6, 0.26, 0.86, 0.97), LACK, 0, 1.18, -0.1); g.add(box(1.3, 1.0, 0.8, 0.26, 0.8, 0.6), LACK, 0, 1.0, 2.4); g.add(box(1.16, 0.6, 0.55, 0.12, 0.76, 0.6), KANZEL, 0, 1.45, 2.36, 0.25);
    g.add(box(0.6, 0.55, 1.0, 0.12, 0.7, 0.75), LACK2, 0, 2.05, 1.75); g.add(box(0.7, 1.35, 1.2, 0.14, 0.7, 0.72), TEAM, 0, 2.3, -2.1); g.add(box(1.52, 0.2, 2.6, 0.02), TEAM, 0, 1.35, 0.2);
    for (const z of [1.75, -2.1]) g.add(cyl(0.1, 0.14, 0.4, 7), DARK, 0, z > 0 ? 2.42 : 3.1, z);
    for (const s of LR) {
      g.add(cyl(0.22, 0.24, 1.1, 9), LACK2, s * 0.52, 2.08, -2.0, PI / 2); g.add(cyl(0.17, 0.17, 0.04, 8), LOCH, s * 0.52, 2.08, -1.43, PI / 2); g.add(box(0.3, 0.4, 3.0, 0.12), LACK2, s * 0.8, 0.62, -0.3);
      for (let i = 0; i < 4; i++) g.add(cyl(0.14, 0.14, 0.04, 8), KANZEL, s * 0.73, 1.62, 0.7 - i * 0.6, 0, 0, PI / 2);
      g.add(box(0.06, 0.85, 0.7, 0), LOCH, s * 0.75, 1.3, 1.45); g.beam(WAFFE, s * 0.7, 1.15, 1.45, s * 1.4, 1.1, 1.6, 0.05, 0.04, 5); // Türschütze
      for (const z of [1.1, -1.6]) { g.add(cyl(0.2, 0.2, 0.16, 8), GUMMI, s * 0.82, 0.2, z, 0, 0, PI / 2); }
    }
    g.add(box(1.2, 0.09, 1.1, 0), LACK2, 0, 0.78, -2.6, -0.55);
    r.transport = g.build(0);
  }
  { // Aufklärungshubschrauber: Glaskugel, offener Gitterausleger, Kufen, Kamerakugel über dem Rotor
    const g = new Geo();
    g.add(ball(0.72, 11, 8), KANZEL, 0, 1.05, 0.75, 0, 0, 0, 0.95, 0.95, 1.1); g.add(box(0.8, 0.8, 1.0, 0.16, 0.8, 0.8), LACK, 0, 1.1, -0.1); g.add(box(0.85, 0.12, 1.5, 0.03), TEAM, 0, 0.6, 0.55); g.add(box(0.1, 0.8, 0.08, 0), LACK, 0, 1.25, 1.42, -0.5);
    g.add(box(0.6, 0.4, 0.7, 0.06), DARK, 0, 1.6, -0.25);
    const e: [number, number][] = [[-0.26, 1.0], [0.26, 1.0], [0, 1.45]]; // Dreigurtträger
    for (const [x, y] of e) g.beam(STAHL, x, y, -0.5, x * 0.4, 1.28 + (y - 1.2) * 0.35, -3.0, 0.045, 0.03, 4);
    for (let i = 0; i < 4; i++) { const k0 = i / 4, k1 = (i + 1) / 4, a = 1 - 0.6 * k0, b = 1 - 0.6 * k1, z0 = -0.5 - 2.5 * k0, z1 = -0.5 - 2.5 * k1; g.beam(STAHL, -0.26 * a, 1.0 + 0.1 * k0, z0, 0, 1.45 - 0.08 * k1, z1, 0.022, 0.022, 3); g.beam(STAHL, 0.26 * a, 1.0 + 0.1 * k0, z0, -0.26 * b, 1.0 + 0.1 * k1, z1, 0.022, 0.022, 3); }
    g.add(box(0.07, 0.95, 0.45, 0.02, 1, 0.65), TEAM, 0, 1.6, -3.05, -0.25); g.add(box(1.1, 0.06, 0.32, 0), TEAM, 0, 1.3, -2.5);
    for (const s of LR) { g.beam(DARK, s * 0.62, 0.08, -0.7, s * 0.62, 0.08, 1.5, 0.05, 0.05, 5); g.beam(DARK, s * 0.62, 0.08, 1.5, s * 0.62, 0.24, 1.75, 0.05, 0.03, 5); for (const z of [-0.2, 0.95]) g.beam(DARK, s * 0.32, 0.6, z, s * 0.62, 0.1, z, 0.04, 0.04, 5); }
    g.beam(DARK, 0, 1.7, -0.1, 0, 2.5, -0.1, 0.08, 0.06, 6); g.add(ball(0.24, 9, 6), HELL, 0, 2.72, -0.1); g.add(cyl(0.1, 0.1, 0.05, 8), { c: '#3a6f88', glow: 0.5, metal: 0.4 }, 0, 2.72, 0.14, PI / 2);
    r.kundschafter = g.build(0);
  }
}

function schwer(r: Partial<Record<NeuPart, THREE.BufferGeometry>>): void {
  { // Belagerungsgeschütz: lange flache Lafette mit Erdsporn, offene Wiege darauf, Granaten am Heck (Ketten, Rohr extra)
    const g = new Geo();
    g.add(box(1.7, 0.6, 5.2, 0.12), LACK2, 0, 0.78, 0); g.add(box(2.6, 0.18, 5.0, 0.04), LACK, 0, 1.15, 0); g.add(box(1.5, 0.75, 0.95, 0.1, 0.86, 0.72), LACK, -0.45, 1.6, 2.0); g.add(box(1.2, 0.34, 0.06, 0), KANZEL, -0.45, 1.72, 2.46, -0.2);
    g.add(box(2.7, 0.75, 0.2, 0.03), STAHL, 0, 0.55, -3.0, 0.35); for (const s of LR) { g.beam(DARK, s * 0.8, 1.1, -2.3, s * 0.8, 0.7, -2.95, 0.1, 0.08, 5); g.add(box(0.05, 0.2, 3.4, 0), TEAM, s * 1.32, 1.12, -0.2); g.add(box(0.2, 0.15, 0.06, 0), SCHEIN, s * 0.95, 1.3, 2.52); }
    for (let i = 0; i < 3; i++) { g.add(cyl(0.16, 0.16, 0.65, 8), { c: '#6d6a45', metal: 0.2 }, 0.45 + i * 0.36, 1.42, -2.2, PI / 2); g.add(cyl(0.02, 0.16, 0.3, 8), WARN, 0.45 + i * 0.36, 1.42, -1.73, PI / 2); }
    g.beam(WARN, -0.95, 1.2, -2.0, -0.95, 2.4, -2.0, 0.1, 0.08, 5); g.beam(WARN, -0.95, 2.4, -2.0, 0.2, 2.7, -1.75, 0.07, 0.05, 4);
    r.belagerer = g.build(0.3);
    const t = new Geo();
    t.add(cyl(1.05, 1.15, 0.16, 14), DARK, 0, 0.05, 0); t.add(box(1.7, 0.14, 2.2, 0.03), LACK2, 0, 0.18, -0.3);
    for (const s of LR) { t.add(box(0.2, 1.35, 1.35, 0.05, 1, 0.45), LACK, s * 0.66, 0.85, 0); t.add(cyl(0.24, 0.24, 0.1, 10), STAHL, s * 0.8, 1.2, 0, 0, 0, PI / 2); t.add(box(0.05, 0.4, 0.8, 0), TEAM, s * 0.78, 0.6, 0); }
    t.add(box(0.75, 0.75, 1.0, 0.08), LACK2, 0, 1.2, -0.7, -0.35); t.add(box(1.9, 1.1, 0.08, 0.02), LACK, 0, 1.0, 0.75, -0.2); t.add(box(0.5, 0.9, 0.1, 0), LOCH, 0, 1.2, 0.76, -0.2);
    r.belagerturm = t.build(0.1);
  }
  { // Raketenwerfer: Lastwagen mit gepanzerter Kabine, hinten der Schwenkkasten (Räder, Kasten extra)
    const g = new Geo();
    g.add(box(0.95, 0.32, 5.0, 0.05), DARK, 0, 0.78, -0.2); g.add(box(1.9, 1.15, 1.35, 0.12, 0.9, 0.8), LACK, 0, 1.45, 1.75); g.add(box(1.55, 0.4, 0.06, 0), KANZEL, 0, 1.7, 2.37, -0.2); g.add(box(1.7, 0.12, 1.0, 0.03), TEAM, 0, 2.05, 1.68);
    g.add(box(2.0, 0.14, 3.3, 0.03), LACK2, 0, 1.03, -0.85); g.add(cyl(0.75, 0.8, 0.2, 12), DARK, 0, 1.18, -1.0); g.add(box(1.5, 0.42, 0.4, 0.05), LACK, 0, 1.3, 0.62);
    for (const s of LR) { g.add(box(0.06, 0.4, 0.6, 0), KANZEL, s * 0.92, 1.66, 1.8); g.add(box(0.05, 0.16, 2.6, 0), TEAM, s * 1.02, 1.03, -0.9); g.add(box(0.2, 0.16, 0.06, 0), SCHEIN, s * 0.66, 1.08, 2.46); g.beam(STAHL, s * 0.8, 0.95, -2.5, s * 1.15, 0.12, -2.6, 0.08, 0.06, 5); g.add(cyl(0.18, 0.2, 0.08, 7), DARK, s * 1.15, 0.08, -2.6); }
    r.werfer = g.build(0.3);
    const k = new Geo(); // Drehpunkt unten hinten, Rohre nach +z
    k.add(box(1.9, 0.9, 2.7, 0.04), LACK, 0, 0.62, 0.45); k.add(box(1.95, 0.12, 0.5, 0), TEAM, 0, 1.04, 0.1); k.add(box(1.94, 0.94, 0.12, 0), LACK2, 0, 0.62, 1.4); k.add(box(0.9, 0.35, 0.9, 0.04), DARK, 0, 0.1, 0);
    for (let i = 0; i < 4; i++) for (const y of [0.41, 0.83]) { const x = -0.69 + i * 0.46; k.add(cyl(0.18, 0.18, 0.06, 8), LOCH, x, y, 1.8, PI / 2); k.add(cyl(0.02, 0.13, 0.2, 7), ROT, x, y, 1.88, PI / 2); k.add(cyl(0.16, 0.16, 0.04, 7), LOCH, x, y, -0.91, PI / 2); }
    r.werferkasten = k.build(0.1);
  }
  { // Bohrpanzer: hoher kantiger Rumpf auf breiten Ketten, Abraumband auf dem Rücken, zwei Schlote (Ketten, Bohrkopf extra)
    const g = new Geo();
    g.add(box(2.1, 0.9, 4.0, 0.14), LACK2, 0, 0.95, -0.4); g.add(box(2.5, 1.0, 3.0, 0.2, 0.78, 0.84), LACK, 0, 1.8, -0.6); g.add(cyl(1.2, 1.0, 0.8, 14), STAHL, 0, 1.3, 1.55, PI / 2); g.add(torus(1.2, 0.1, 16), WARN, 0, 1.3, 1.95);
    g.add(box(0.95, 0.55, 0.8, 0.08, 0.8, 0.8), LACK, -0.5, 2.5, 0.2); g.add(box(0.75, 0.26, 0.06, 0), { ...KANZEL, c: '#d0a040', glow: 0.25 }, -0.5, 2.55, 0.6, -0.15); g.add(box(0.9, 0.06, 1.1, 0), TEAM, -0.4, 2.33, -0.9);
    g.add(box(0.7, 0.14, 3.2, 0.03), GUMMI, 0.6, 2.42, -1.1, 0.14); for (let i = 0; i < 4; i++) g.add(box(0.42, 0.24, 0.36, 0.05), { c: '#5d4a3b', metal: 0, flat: true }, 0.6, 2.42 + i * 0.1, -0.1 - i * 0.7, 0.14, i);
    for (const s of LR) {
      g.beam(DARK, s * 0.95, 2.1, -1.7, s * 0.95, 3.3, -1.85, 0.13, 0.12, 7); g.add(box(0.7, 0.14, 4.1, 0.03), LACK, s * 1.45, 1.12, -0.35); g.add(box(0.05, 0.36, 2.2, 0), TEAM, s * 1.82, 1.0, -0.4);
      for (let i = 0; i < 3; i++) g.add(box(0.06, 0.3, 0.2, 0), i % 2 ? DARK : WARN, s * 1.2, 1.6, 0.5 - i * 0.22, 0.5); g.beam(STAHL, s * 1.0, 1.5, 0.4, s * 0.85, 1.35, 1.9, 0.12, 0.1, 6); g.add(box(0.26, 0.2, 0.08, 0), SCHEIN, s * 0.95, 2.1, 0.86);
    }
    r.bohrer = g.build(0.3);
    const b = new Geo(), n = 7; // Kegel aus drei Zahnkränzen, dreht um z; Ursprung an der Lagerung
    b.add(cyl(0.85, 1.25, 0.5, 14), DARK, 0, 0, 0.25, PI / 2); b.add(cyl(0.45, 0.85, 0.55, 12), STAHL, 0, 0, 0.75, PI / 2); b.add(cyl(0.06, 0.45, 0.65, 10), DARK, 0, 0, 1.32, PI / 2);
    for (const [rad, z, k] of [[1.18, 0.25, 1], [0.82, 0.72, 0.85], [0.42, 1.12, 0.65]] as const) for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2 + z * 1.4; b.add(cyl(0.02, 0.17 * k, 0.5 * k, 4), i % 2 ? WARN : STAHL, Math.cos(a) * rad, Math.sin(a) * rad, z + 0.15, PI / 2 - 0.35, 0, a - PI / 2); }
    r.bohrkopf = b.build(0);
  }
  { // Flakburg: Muldenkipper mit mannshohen Rädern, statt der Mulde ein Geschützturm (Räder, Turm, Rohre extra)
    const g = new Geo();
    g.add(box(1.5, 0.55, 4.6, 0.08), DARK, 0, 1.15, 0); g.add(box(2.9, 0.22, 3.0, 0.04), LACK, 0, 1.72, -0.85); g.add(box(2.6, 1.0, 1.0, 0.1, 0.94, 0.9), LACK2, 0, 1.5, 1.8); g.add(box(1.7, 0.6, 0.06, 0), LOCH, 0.1, 1.45, 2.32); for (let i = 0; i < 5; i++) g.add(box(0.1, 0.56, 0.04, 0), STAHL, -0.55 + i * 0.33, 1.45, 2.36);
    g.add(box(1.0, 0.9, 1.0, 0.1, 0.88, 0.86), LACK, -0.8, 2.4, 1.6); g.add(box(0.8, 0.42, 0.06, 0), KANZEL, -0.8, 2.5, 2.08, -0.12); g.add(box(1.1, 0.1, 1.1, 0), TEAM, -0.8, 2.88, 1.58);
    for (const s of LR) { for (let i = 0; i < 5; i++) g.add(box(0.08, 0.3, 0.32, 0), i % 2 ? DARK : WARN, s * 1.45, 1.72, 0.3 - i * 0.55); g.add(box(0.26, 0.2, 0.06, 0), SCHEIN, s * 1.1, 1.75, 2.34); g.beam(STAHL, s * 0.6, 0.5, 2.5, s * 0.6, 1.9, 2.4, 0.04, 0.04, 4); }
    g.add(box(1.3, 0.1, 0.12, 0), WARN, 0.6, 2.2, 2.2); g.beam(DARK, 1.0, 2.0, 1.4, 1.0, 3.1, 1.3, 0.1, 0.1, 6);
    r.flakburg = g.build(0.35);
    const t = new Geo(); // Rohre bei x ±0.55 und ±0.95, Höhe 0.75
    t.add(cyl(1.1, 1.2, 0.2, 14), DARK, 0, 0.1, 0); t.add(box(1.0, 1.1, 1.9, 0.12, 0.8, 0.8), LACK, 0, 0.7, -0.3); t.add(box(0.75, 0.05, 1.1, 0), TEAM, 0, 1.28, -0.3);
    for (const s of LR) { t.add(box(0.95, 0.85, 1.2, 0.08), LACK2, s * 0.78, 0.72, 0); t.add(box(1.0, 1.15, 0.1, 0.03), LACK, s * 0.85, 0.85, 0.72, -0.18); t.add(box(1.0, 0.18, 0.12, 0), TEAM, s * 0.85, 1.36, 0.62, -0.18); t.add(cyl(0.32, 0.32, 0.3, 9), DARK, s * 1.35, 0.7, -0.2, 0, 0, PI / 2); }
    t.beam(DARK, 0, 1.2, -0.9, 0, 1.85, -0.9, 0.08, 0.07, 6);
    r.flakburgturm = t.build(0.1);
  }
  { // Schlackenwagen: Kettenwagen mit Kippbock, darin hängt der glühende Kübel (Ketten, Kübel extra)
    const g = new Geo();
    g.add(box(1.6, 0.6, 4.2, 0.1), LACK2, 0, 0.72, 0); g.add(box(2.4, 0.16, 4.0, 0.03), LACK, 0, 1.06, 0); g.add(box(1.9, 0.95, 0.95, 0.12, 0.88, 0.76), LACK, 0, 1.6, 1.45); g.add(box(1.4, 0.24, 0.06, 0), { ...KANZEL, c: '#d08a30', glow: 0.2 }, 0, 1.75, 1.87, -0.22); g.add(box(1.5, 0.05, 0.6, 0), TEAM, 0, 2.1, 1.42);
    g.add(box(2.2, 1.5, 0.12, 0.02), ROST, 0, 1.8, 0.72); // Hitzeschild
    for (const s of LR) { g.add(box(0.2, 1.4, 1.1, 0.04, 1, 0.3), ROST, s * 1.12, 1.8, -0.75); g.add(cyl(0.2, 0.2, 0.3, 9), STAHL, s * 1.18, 2.35, -0.75, 0, 0, PI / 2); g.beam(STAHL, s * 1.0, 1.2, -1.9, s * 1.05, 1.7, -1.1, 0.09, 0.07, 5); g.add(box(0.05, 0.2, 2.6, 0), TEAM, s * 1.22, 1.06, 0); g.add(box(0.2, 0.15, 0.06, 0), SCHEIN, s * 0.75, 1.25, 1.98); }
    r.schlacke = g.build(0.3);
    const k = new Geo(); // Drehpunkt an den Zapfen, oben offen mit Glut
    k.add(cyl(1.0, 0.72, 1.25, 12), ROST, 0, -0.2, 0); k.add(torus(1.0, 0.11, 14), DARK, 0, 0.42, 0, PI / 2); k.add(torus(0.93, 0.06, 14), STAHL, 0, 0.0, 0, PI / 2); k.add(cyl(0.93, 0.93, 0.05, 12), GLUT, 0, 0.4, 0); k.add(box(0.5, 0.14, 0.5, 0.03), DARK, 0, 0.42, 1.05);
    for (let i = 0; i < 5; i++) { const a = i * 1.26; k.add(box(0.06, 0.7, 0.05, 0), GLUT, Math.sin(a) * 0.9, -0.15, Math.cos(a) * 0.9, 0, a); k.add(box(0.4, 0.1, 0.3, 0.03), DARK, Math.sin(a) * 0.45, 0.45, Math.cos(a) * 0.45, 0, a * 2); }
    r.kuebel = k.build(0);
  }
}

function werke(r: Partial<Record<NeuPart, THREE.BufferGeometry>>): void {
  { // Hubschrauberplatz: runde Landefläche mit H und Randlichtern, Flugleiterhütte, Tankstelle (Windsack extra)
    const g = new Geo(), T = 0.35, ASPHALT: Mat = { c: '#4a4a48', metal: 0.03, flat: true };
    g.add(box(7.0, 2.4, 7.0, 0.12), BETON2, 0, T - 1.2, 0); g.add(cyl(2.75, 2.85, 0.16, 28), BETON, 0.35, T + 0.06, 0.55); g.add(cyl(2.55, 2.55, 0.04, 28), ASPHALT, 0.35, T + 0.15, 0.55); g.add(torus(2.25, 0.06, 28, PI * 2, 3), WARN, 0.35, T + 0.15, 0.55, PI / 2);
    for (const s of LR) g.add(box(0.36, 0.03, 2.2, 0), WEISS, 0.35 + s * 0.72, T + 0.185, 0.55); g.add(box(1.1, 0.03, 0.36, 0), WEISS, 0.35, T + 0.185, 0.55);
    for (let i = 0; i < 10; i++) { const a = i * 0.628; g.add(cyl(0.07, 0.09, 0.14, 6), { ...LAMPE, c: '#58c8ff', glow: 1 }, 0.35 + Math.sin(a) * 2.68, T + 0.2, 0.55 + Math.cos(a) * 2.68); }
    g.add(box(1.7, 1.5, 1.5, 0.06), PUTZ, -2.4, T + 0.75, -2.5); g.add(box(1.85, 0.2, 1.65, 0.03), TEAM, -2.4, T + 1.6, -2.5); g.add(box(1.3, 0.75, 1.15, 0.05, 1.1, 1.1), GLAS, -2.4, T + 2.05, -2.5); g.add(box(1.65, 0.13, 1.5, 0.03), DACH, -2.4, T + 2.5, -2.5); g.add(box(0.5, 0.95, 0.06, 0), LOCH, -2.1, T + 0.5, -1.73);
    g.beam(STAHL, -2.9, T + 2.5, -2.9, -2.9, T + 3.9, -2.9, 0.045, 0.02, 4); g.add(ball(0.09, 6, 4), { ...LAMPE, c: '#ff5a3c', glow: 1 }, -2.9, T + 3.95, -2.9);
    g.add(cyl(0.45, 0.45, 1.5, 12), WEISS, 0.4, T + 0.6, -2.85, 0, 0, PI / 2); g.add(cyl(0.46, 0.46, 0.2, 12), ROT, 0.4, T + 0.6, -2.85, 0, 0, PI / 2); for (const x of [0, 0.8]) g.add(box(0.12, 0.3, 0.7, 0), DARK, x, T + 0.15, -2.85); g.beam(GUMMI, 0.9, T + 0.2, -2.5, 1.8, T + 0.2, -1.9, 0.05, 0.05, 4);
    g.beam(STAHL, 2.8, T, -2.8, 2.8, T + 3.1, -2.8, 0.07, 0.045, 6);
    r.hubplatz = g.build(0.35);
    const w = new Geo(); for (let i = 0; i < 4; i++) w.add(cyl(0.27 - i * 0.045, 0.27 - (i + 1) * 0.045, 0.42, 8, true), i % 2 ? WEISS : { ...ROT, c: '#d9502e' }, 0, -i * 0.05, 0.25 + i * 0.41, -PI / 2 + 0.1); w.add(torus(0.27, 0.03, 10), STAHL, 0, 0, 0.05);
    r.windsack = w.build(0);
  }
  { // Geschützwerkstatt: offene Halle auf Stützen, darunter die Kranbahn; davor ein Rohr auf Böcken, daneben ein Rohrlager
    const g = new Geo(); g.add(box(9.4, 2.4, 9.4, 0.12), BETON2, 0, -0.7, 0);
    g.add(box(8.6, 0.05, 5.0, 0), { ...DACH, c: '#57534a' }, 0, 0.53, -1.8);
    for (const x of [-4.1, 0, 4.1]) for (const z of [-4.1, 0.5]) { g.add(box(0.32, 3.6, 0.32, 0.03), BLECH2, x, 2.3, z); g.add(box(0.6, 0.2, 0.6, 0), BETON, x, 0.6, z); }
    g.add(box(8.6, 3.4, 0.14, 0), BLECH, 0, 2.2, -4.2); g.add(box(8.2, 0.5, 0.06, 0), GLAS, 0, 3.2, -4.1);
    for (let i = 0; i < 3; i++) { const z = -3.4 + i * 1.6; g.add(box(8.9, 0.12, 1.5, 0), BLECH2, 0, 4.42, z, -0.34); g.add(box(8.7, 0.44, 0.06, 0), { ...GLAS, glow: 0.2 }, 0, 4.4, z + 0.76); } // Sheddach
    g.add(box(8.9, 0.36, 0.14, 0.02), TEAM, 0, 3.95, 0.72); for (const x of [-4.1, 4.1]) g.add(box(0.2, 0.24, 5.0, 0), WARN, x, 3.7, -1.8);
    const rohr = (x: number, y: number, z: number, l: number, d: number, ry: number): void => { const s = Math.sin(ry), c = Math.cos(ry); g.beam(LACK, x - s * l / 2, y, z - c * l / 2, x + s * l / 2, y, z + c * l / 2, d, d * 0.72, 10); g.add(cyl(d * 0.95, d * 0.95, 0.3, 10), DARK, x + s * l / 2, y, z + c * l / 2, PI / 2, ry); g.add(cyl(d * 1.3, d * 1.3, 0.8, 10), STAHL, x - s * l / 2, y, z - c * l / 2, PI / 2, ry); };
    rohr(-0.6, 1.5, 2.9, 5.6, 0.34, PI / 2); for (const x of [-2.4, 1.2]) { g.add(box(0.3, 0.7, 1.0, 0.03, 1, 0.6), HOLZ, x, 0.85, 2.9); }
    for (let i = 0; i < 3; i++) rohr(-3.4 + i * 0.75, 0.85, -2.0, 3.2, 0.26, 0); for (let i = 0; i < 2; i++) rohr(-3.02 + i * 0.75, 1.42, -2.0, 3.2, 0.26, 0);
    g.add(box(1.5, 0.9, 0.9, 0.05), LACK2, 2.7, 0.95, -3.1); g.add(cyl(0.5, 0.5, 0.35, 12), STAHL, 2.7, 1.7, -2.6, PI / 2); // Drehbank
    for (let i = 0; i < 4; i++) { const x = 2.9 + (i % 2) * 0.55, z = 2.3 + Math.floor(i / 2) * 0.6; g.add(cyl(0.2, 0.2, 0.75, 8), { c: '#6d6a45', metal: 0.2 }, x, 0.88, z); g.add(cyl(0.02, 0.2, 0.36, 8), WARN, x, 1.43, z); }
    r.geschuetz = g.build(0.35);
    const k = new Geo(); // Laufkatze mit Haken und Rohrstück
    k.add(box(0.36, 0.34, 4.9, 0.03), WARN, 0, 0, 0); k.add(box(0.8, 0.4, 0.8, 0.04), LACK2, 0, 0.05, 1.0); k.beam(DARK, 0, -0.1, 1.0, 0, -1.2, 1.0, 0.03, 0.03, 3); k.beam(LACK, -1.1, -1.35, 1.0, 1.1, -1.35, 1.0, 0.27, 0.22, 9);
    r.katze = k.build(0);
  }
  { // Grubenschmiede: Ziegelhalle mit glühendem Ofenmaul, hoher Schlot, Schlackenhalde; davor dreht ein Bohrkopf zur Probe
    const g = new Geo(), rnd = rng(77); g.add(box(9.4, 2.4, 9.4, 0.12), BETON2, 0, -0.7, 0);
    g.add(box(5.6, 3.2, 4.4, 0.06), ZIEGEL, -1.5, 2.1, -2.1); g.add(box(5.9, 0.3, 4.7, 0.04), TEAM, -1.5, 3.8, -2.1); g.add(box(5.2, 0.7, 3.0, 0.05, 0.9, 0.5), DACH, -1.5, 4.25, -2.1);
    for (const x of [-4.2, 1.2]) for (const z of [-3.6, -2.1, -0.5]) g.add(box(0.24, 3.2, 0.5, 0), { ...ZIEGEL, c: '#6f3122' }, x, 2.1, z);
    // Ofenmaul mit Bogen
    g.add(box(2.6, 2.2, 0.5, 0.05), { ...ZIEGEL, c: '#5f2c20' }, -1.7, 1.6, 0.25); g.add(box(1.8, 1.3, 0.1, 0), GLUT, -1.7, 1.15, 0.5); g.add(cyl(0.9, 0.9, 0.1, 14), GLUT, -1.7, 1.75, 0.5, PI / 2); g.add(torus(1.0, 0.13, 12, PI), DARK, -1.7, 1.75, 0.55); for (const s of LR) g.add(box(0.22, 1.3, 0.2, 0), DARK, -1.7 + s * 1.0, 1.15, 0.55);
    g.add(box(1.6, 0.06, 2.0, 0), { ...GLUT, c: '#e0581a', glow: 0.7 }, -1.7, 0.55, 1.6); for (const s of LR) g.add(box(0.14, 0.2, 2.1, 0), DARK, -1.7 + s * 0.88, 0.6, 1.6); // Gießrinne
    // Schlot
    g.add(cyl(0.62, 0.95, 7.2, 12), ZIEGEL, 2.7, 4.1, -2.8); for (const y of [3.2, 5.2, 7.2]) g.add(cyl(0.72 + (7.6 - y) * 0.04, 0.74 + (7.6 - y) * 0.04, 0.22, 12), DARK, 2.7, y, -2.8); g.add(cyl(0.5, 0.5, 0.05, 10), GLUT, 2.7, 7.72, -2.8); g.beam(BLECH2, 1.0, 3.2, -2.6, 2.4, 3.6, -2.8, 0.36, 0.36, 8);
    // Amboss und Hammerwerk
    g.add(box(0.9, 0.8, 0.9, 0.05), DARK, 0.7, 0.9, 1.4); g.beam(ROST, 0.2, 0.5, 0.95, 0.2, 2.9, 0.95, 0.12, 0.1, 5); g.beam(ROST, 1.2, 0.5, 0.95, 1.2, 2.9, 0.95, 0.12, 0.1, 5); g.add(box(1.4, 0.3, 0.4, 0), ROST, 0.7, 2.9, 0.95); g.add(box(0.55, 0.8, 0.5, 0.03), STAHL, 0.7, 2.1, 1.15);
    // Halde mit Glutresten, Lagerbock des Bohrkopfs
    g.add(cyl(0.3, 1.5, 1.2, 9), { c: '#3d3531', metal: 0, flat: true }, -3.3, 1.05, 3.1); for (let i = 0; i < 6; i++) { const a = rnd() * 6, d = 0.4 + rnd() * 0.8; g.add(box(0.26, 0.16, 0.26, 0.03), { ...GLUT, glow: 0.7 }, -3.3 + Math.cos(a) * d, 1.55 - d * 0.75, 3.1 + Math.sin(a) * d, rnd(), rnd() * 3); }
    g.add(box(2.2, 0.8, 1.2, 0.06), LACK2, 3.0, 0.9, 1.5); g.add(cyl(0.7, 0.7, 0.9, 12), STAHL, 3.0, 1.9, 1.6, PI / 2); for (const s of LR) g.beam(WARN, 3.0 + s * 0.95, 0.5, 2.0, 3.0 + s * 0.6, 1.9, 1.5, 0.12, 0.1, 5);
    r.schmiede = g.build(0.35);
  }
}

export function buildNeu(r: Partial<Record<NeuPart, THREE.BufferGeometry>>): void { luft(r); schwer(r); werke(r); }
