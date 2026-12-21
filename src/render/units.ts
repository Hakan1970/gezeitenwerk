import type * as THREE from 'three';
import { Geo, ball, box, cyl, rng, type Mat } from './geo';

/* Alle Modelle blicken nach +z, Einheit Meter, y=0 ist der Boden. */
export const LACK: Mat = { c: '#a89a70', team: 0.14, metal: 0.14, flat: true, lack: true };
export const LACKR: Mat = { ...LACK, flat: false };
export const LACK2: Mat = { c: '#7d7350', team: 0.14, metal: 0.12, flat: true, lack: true };
/** Fraktionsfarbe: Markierung (kräftig), Plane (matt) */
export const TEAM: Mat = { c: '#f2ece0', team: 1, metal: 0.08, flat: true };
export const PLANE: Mat = { c: '#c9c2b4', team: 0.92, metal: 0.02, flat: true };
export const DARK: Mat = { c: '#34362f', metal: 0.22 };
export const GUMMI: Mat = { c: '#201f1d', metal: 0.05 };
export const STAHL: Mat = { c: '#6b6a62', metal: 0.4 };
export const LOCH: Mat = { c: '#141513', metal: 0 };
export const GLAS: Mat = { c: '#2c3f47', metal: 0.75, flat: true };
export const HOLZ: Mat = { c: '#7a5c3e', metal: 0.02, flat: true };
export const SACK: Mat = { c: '#a48f64', metal: 0, flat: true };
export const LAMPE: Mat = { c: '#ffc98a', glow: 0.35, metal: 0.1 };
export const SALZ: Mat = { c: '#e9def2', glow: 0.16, metal: 0.45, flat: true };
export const SALZ2: Mat = { c: '#c9b4e0', glow: 0.14, metal: 0.45, flat: true };
const UNI: Mat = { c: '#a19a68', team: 0.12, metal: 0.02, flat: true, lack: true };
const UNI2: Mat = { c: '#8b855a', team: 0.12, metal: 0.02, flat: true, lack: true };
const WESTE: Mat = { c: '#5b5d3d', team: 0.1, metal: 0.02, flat: true };
const HAUT: Mat = { c: '#d69a70', metal: 0.02, flat: true };
const HELM: Mat = { c: '#d6cfae', team: 0.72, metal: 0.05 };
/** Oberärmel mit Fraktionsfarbe: Freund und Feind auch von vorn unterscheiden */
const AERMEL: Mat = { c: '#d6cfae', team: 0.85, metal: 0.02, flat: true };
const WAFFE: Mat = { c: '#25262a', metal: 0.3, flat: true };
const STIEFEL: Mat = { c: '#4a3b2c', metal: 0.05, flat: true };

const PI = Math.PI;

/** Hüfte, Knie und Schulter: muss zu SOLDAT_GLSL in materials.ts passen */
function soldat(art: 'schuetze' | 'rakete' | 'pionier'): THREE.BufferGeometry {
  const g = new Geo(), weste = art === 'pionier' ? { ...WESTE, c: '#b9772c' } : WESTE;
  for (const s of [-1, 1]) {
    g.bone = s < 0 ? 1 : 3;
    g.add(box(0.22, 0.44, 0.25, 0, 0.95), UNI2, s * 0.14, 0.65, 0);
    g.bone++;
    g.add(box(0.17, 0.36, 0.19, 0, 1.15), UNI2, s * 0.14, 0.29, 0);
    g.add(box(0.18, 0.13, 0.33, 0, 0.9), STIEFEL, s * 0.14, 0.065, 0.05);
  }
  g.bone = 0;
  g.add(box(0.44, 0.18, 0.28, 0), UNI2, 0, 0.87, 0);
  g.bone = 5;
  g.add(box(0.5, 0.52, 0.33, 0, 1.12, 1.0), weste, 0, 1.18, 0);
  if (art !== 'rakete') g.add(box(0.44, 0.15, 0.1, 0), art === 'pionier' ? UNI : LACK2, 0, 1.05, 0.2);
  g.add(box(0.22, 0.24, 0.25, 0), HAUT, 0, 1.55, 0.035);
  g.add(ball(0.225, 6, 3, PI / 2), art === 'pionier' ? { ...HELM, c: '#e0b04a', team: 0 } : HELM, 0, 1.6, -0.02, -0.12, 0, 0, 1, 0.95, 1.12);
  // Rucksack bzw. Schulterstück in Fraktionsfarbe: das sieht man von oben zuerst
  if (art === 'pionier') { g.add(box(0.46, 0.5, 0.24, 0, 0.9), PLANE, 0, 1.2, -0.27); g.add(box(0.07, 0.8, 0.05, 0), HOLZ, 0.17, 1.3, -0.42, 0, 0, 0.12); }
  else g.add(box(0.42, 0.36, 0.2, 0, 0.9), PLANE, 0, 1.24, -0.25);
  g.bone = 6;
  const arm = (s: number, ex: number, ey: number, ez: number, hx: number, hy: number, hz: number) => {
    g.beam(AERMEL, s * 0.29, 1.41, 0, ex, ey, ez, 0.105, 0.09, 4);
    g.beam(UNI, ex, ey, ez, hx, hy, hz, 0.085, 0.065, 4);
  };
  if (art === 'rakete') {
    arm(-1, -0.3, 1.18, 0.3, 0.02, 1.36, 0.5); arm(1, 0.36, 1.12, 0.12, 0.2, 1.36, 0.3);
    g.beam({ ...LACK2, c: '#4d5136' }, 0.22, 1.52, -0.62, 0.22, 1.52, 0.72, 0.1, 0.1, 6);
    g.add(cyl(0.16, 0.1, 0.2, 6), DARK, 0.22, 1.52, -0.68, -PI / 2);
    g.add(cyl(0.0, 0.14, 0.34, 6), { ...STAHL, c: '#8a8f5a' }, 0.22, 1.52, 0.86, PI / 2);
  } else if (art === 'pionier') {
    arm(-1, -0.36, 1.12, 0.1, -0.36, 0.9, 0.24); arm(1, 0.36, 1.14, 0.16, 0.26, 1.2, 0.42);
    g.add(box(0.2, 0.22, 0.4, 0), { ...STAHL, c: '#a8442e', flat: true }, -0.38, 0.76, 0.26);
    g.add(box(0.07, 0.07, 0.62, 0), STAHL, 0.24, 1.26, 0.6, -0.5); g.add(box(0.24, 0.1, 0.16, 0), STAHL, 0.24, 1.42, 0.88, -0.5);
  } else {
    arm(-1, -0.28, 1.14, 0.28, 0.04, 1.26, 0.56); arm(1, 0.36, 1.12, 0.1, 0.14, 1.24, 0.26);
    g.add(box(0.09, 0.15, 0.62, 0, 1, 0.85), WAFFE, 0.1, 1.32, 0.32);
    g.add(box(0.05, 0.06, 0.42, 0), WAFFE, 0.1, 1.34, 0.8);
    g.add(box(0.06, 0.18, 0.1, 0), WAFFE, 0.1, 1.2, 0.42);
  }
  return g.build(0.25);
}

/** Oberkörper der Besatzung, sitzend oder im Turmluk; y = Hüfte */
function crew(g: Geo, x: number, y: number, z: number, reach = 0.4): void {
  g.add(box(0.44, 0.5, 0.3, 0, 1.1, 1), WESTE, x, y + 0.27, z);
  g.add(box(0.2, 0.2, 0.2, 0), HAUT, x, y + 0.62, z + 0.02);
  g.add(ball(0.22, 7, 3, PI / 2), HELM, x, y + 0.65, z, 0, 0, 0, 1, 1.05, 1.1);
  for (const s of [-1, 1]) g.beam(UNI, x + s * 0.27, y + 0.44, z, x + s * 0.16, y + 0.32, z + reach, 0.09, 0.07, 4);
}

export type UnitPart = 'schuetze' | 'raketner' | 'pionier' | 'laster' | 'rad' | 'schaufel' | 'ladung' | 'spaeher' | 'mg'
  | 'panzer' | 'panzerturm' | 'haubitze' | 'haubitzturm' | 'bastion' | 'bastionturm' | 'kette' | 'rohr' | 'panzerung' | 'schwimmer';

export function buildUnits(r: Partial<Record<UnitPart, THREE.BufferGeometry>>): void {
  r.schuetze = soldat('schuetze'); r.raketner = soldat('rakete'); r.pionier = soldat('pionier');

  // ---- Fahrwerk: Rad (Achse x, Radius 0.5) und Gleiskette (Länge 4, Breite 0.5, Höhe 0.8)
  {
    const w = new Geo();
    w.add(cyl(0.5, 0.5, 0.36, 12), GUMMI, 0, 0, 0, 0, 0, PI / 2);
    w.add(cyl(0.27, 0.27, 0.4, 8), LACK2, 0, 0, 0, 0, 0, PI / 2);
    w.add(box(0.42, 0.34, 0.09, 0), DARK); w.add(box(0.42, 0.09, 0.34, 0), DARK);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; w.add(box(0.37, 0.06, 0.13, 0), { ...GUMMI, c: '#2e2c29' }, 0, Math.cos(a) * 0.49, Math.sin(a) * 0.49, a); }
    r.rad = w.build(0);
    const k = new Geo();
    k.belt({ c: '#57534a', metal: 0.3 }, [[-1.25, 0], [1.25, 0], [1.75, 0.2], [2.0, 0.5], [1.85, 0.76], [1.5, 0.84], [-1.6, 0.84], [-1.9, 0.76], [-2.0, 0.5], [-1.7, 0.18]], 0.25);
    for (const s of [-1, 1]) { k.add(box(0.02, 0.74, 3.0, 0), LOCH, s * 0.225, 0.42, 0); k.add(box(0.02, 0.4, 3.85, 0), LOCH, s * 0.225, 0.54, 0); }
    // Laufrollen nur außen (+x); die linke Kette wird gedreht eingesetzt
    for (let i = 0; i < 5; i++) k.add(cyl(0.26, 0.26, 0.06, 9), LACK2, 0.23, 0.31, -1.24 + i * 0.62, 0, 0, PI / 2);
    for (const z of [-1.68, 1.68]) k.add(cyl(0.18, 0.18, 0.06, 7), LACK2, 0.23, 0.52, z, 0, 0, PI / 2);
    r.kette = k.build(0);
    // Geschützrohr, Länge 1 (z), Dicke 1; wird für alle Kanonen skaliert
    const b = new Geo();
    b.add(cyl(0.8, 1, 0.9, 8), LACKR, 0, 0, 0.45, PI / 2);
    b.add(cyl(1.3, 1.3, 0.16, 8), LACKR, 0, 0, 0.5, PI / 2);
    b.add(cyl(1.35, 1.35, 0.1, 8), DARK, 0, 0, 0.94, PI / 2);
    b.add(cyl(0.7, 0.7, 0.02, 8), LOCH, 0, 0, 0.995, PI / 2);
    r.rohr = b.build(0);
  }

  // ---- Förderlaster: Kabine vorn, offene Mulde, Ladeschaufel
  {
    const g = new Geo();
    g.add(box(0.9, 0.3, 4.1, 0.05), DARK, 0, 0.72, -0.1);
    g.add(box(1.7, 1.05, 1.05, 0.12, 0.9, 0.84), LACK, 0, 1.42, 0.85);
    g.add(box(1.5, 0.46, 0.7, 0.1, 0.94, 0.9), LACK, 0, 1.08, 1.62);
    g.add(box(1.36, 0.42, 0.06, 0.02), GLAS, 0, 1.62, 1.33, -0.17);
    for (const s of [-1, 1]) {
      g.add(box(0.06, 0.38, 0.6, 0.02), GLAS, s * 0.82, 1.6, 0.88, 0, 0, s * 0.08);
      g.add(box(0.5, 0.12, 1.0, 0.04), LACK2, s * 0.86, 1.04, 1.25);
      g.add(box(0.46, 0.12, 1.9, 0.04), LACK2, s * 0.86, 1.08, -1.2);
      g.add(box(0.2, 0.16, 0.06, 0.02), LAMPE, s * 0.55, 1.05, 1.99);
      // Mulde: Seitenwände, nach außen geneigt, Oberkante in Fraktionsfarbe
      g.add(box(0.1, 0.72, 2.5, 0.03), LACK, s * 0.95, 1.55, -1.1, 0, 0, -s * 0.16);
      g.add(box(0.15, 0.12, 2.56, 0.03), TEAM, s * 1.02, 1.92, -1.1);
      for (let i = 0; i < 3; i++) g.add(box(0.1, 0.66, 0.1, 0), LACK2, s * 1.03, 1.54, -2.0 + i * 0.9, 0, 0, -s * 0.16);
    }
    g.add(box(1.8, 0.1, 2.4, 0), DARK, 0, 1.22, -1.1);
    g.add(box(1.96, 0.95, 0.1, 0.03), LACK, 0, 1.68, 0.16); g.add(box(1.96, 0.62, 0.1, 0.03), LACK, 0, 1.5, -2.32, 0.18);
    g.add(box(1.3, 0.07, 0.7, 0.03), TEAM, 0, 1.97, 0.8);
    g.add(cyl(0.07, 0.07, 0.95, 6), DARK, 0.72, 2.0, 0.2); g.add(box(0.3, 0.4, 0.7, 0.05), DARK, -0.75, 0.72, 0.1);
    r.laster = g.build(0.3);

    const s = new Geo(); // Schaufel, Drehpunkt an der Stoßstange
    for (const x of [-0.62, 0.62]) s.beam(STAHL, x, 0.1, -0.1, x, -0.16, 0.62, 0.07, 0.07, 4);
    s.add(box(1.9, 0.62, 0.09, 0.02), { ...LACK, c: '#c79a35', team: 0 }, 0, -0.08, 0.66, -0.18);
    s.add(box(1.9, 0.08, 0.5, 0.02), STAHL, 0, -0.36, 0.9);
    for (const x of [-0.94, 0.94]) s.add(box(0.08, 0.5, 0.52, 0.02), { ...LACK, c: '#c79a35', team: 0 }, x, -0.14, 0.88);
    for (let i = -2; i <= 2; i++) s.add(cyl(0, 0.07, 0.22, 4), STAHL, i * 0.4, -0.36, 1.22, PI / 2);
    r.schaufel = s.build(0.1);
  }
  { // Salzhaufen als Ladung (Grundradius 1)
    const g = new Geo(), rnd = rng(5);
    g.add(cyl(0.3, 1, 0.6, 8), SALZ, 0, 0.3, 0);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.2 + rnd() * 0.5, q = 0.22 + rnd() * 0.16; g.add(box(q, q, q, 0), i % 3 ? SALZ : SALZ2, Math.cos(a) * d, 0.62 - d * 0.5, Math.sin(a) * d, rnd() * 2, rnd() * 3, rnd()); }
    r.ladung = g.build(0);
  }

  // ---- Spähwagen: offener Geländewagen, Fahrer, Überrollbügel; MG auf Drehkranz
  {
    const g = new Geo();
    g.add(box(1.3, 0.3, 3.0, 0.08), LACK, 0, 0.72, 0);
    g.add(box(1.24, 0.36, 0.95, 0.1, 0.9, 0.95), LACK, 0, 0.98, 1.02);
    g.add(box(0.62, 0.03, 0.7, 0), TEAM, 0, 1.17, 1.0);
    g.add(box(1.0, 0.24, 0.05, 0), DARK, 0, 0.9, 1.51);
    for (const s of [-1, 1]) {
      g.add(box(0.42, 0.1, 0.95, 0.04), LACK2, s * 0.72, 1.02, 0.98); g.add(box(0.42, 0.1, 0.95, 0.04), LACK2, s * 0.72, 1.02, -0.98);
      g.add(box(0.1, 0.34, 1.1, 0.03), LACK, s * 0.62, 0.98, 0.02);
      g.add(box(0.14, 0.14, 0.05, 0), LAMPE, s * 0.42, 1.0, 1.52);
      g.beam(DARK, s * 0.56, 0.95, -0.72, s * 0.52, 1.72, -0.72, 0.045, 0.045, 4);
      g.beam(DARK, s * 0.56, 1.1, 0.52, s * 0.52, 1.52, 0.4, 0.035, 0.035, 4);
    }
    g.beam(DARK, -0.54, 1.72, -0.72, 0.54, 1.72, -0.72, 0.045, 0.045, 4); g.beam(DARK, -0.54, 1.52, 0.4, 0.54, 1.52, 0.4, 0.035, 0.035, 4);
    g.add(box(1.02, 0.34, 0.03, 0), GLAS, 0, 1.33, 0.46, -0.28);
    g.add(box(1.1, 0.1, 1.9, 0), DARK, 0, 0.9, -0.4);
    g.add(box(1.2, 0.4, 0.62, 0.06), PLANE, 0, 1.08, -1.2); g.add(cyl(0.4, 0.4, 0.2, 10), GUMMI, 0, 1.0, -1.6, PI / 2);
    g.add(box(0.46, 0.5, 0.12, 0.03), DARK, -0.3, 1.15, -0.28);
    crew(g, -0.3, 0.98, -0.08, 0.36);
    g.beam(DARK, 0.6, 1.0, -1.4, 0.72, 2.7, -1.6, 0.022, 0.012, 3);
    r.spaeher = g.build(0.25);
    const m = new Geo(); // MG mit Schütze, Drehpunkt auf der Ladefläche
    m.add(cyl(0.08, 0.12, 0.5, 6), DARK, 0, 0.28, 0.1); crew(m, 0, 0.2, -0.28, 0.45);
    m.add(box(0.14, 0.18, 0.62, 0), WAFFE, 0, 0.66, 0.3); m.beam(WAFFE, 0, 0.68, 0.6, 0, 0.68, 1.25, 0.045, 0.045, 5);
    m.add(box(0.2, 0.18, 0.22, 0), LACK2, -0.18, 0.62, 0.3); m.add(box(0.66, 0.42, 0.05, 0.02), LACK, 0, 0.72, 0.56, -0.12);
    r.mg = m.build(0);
  }

  // ---- Kampfpanzer: Wanne (Ketten extra), Turm mit Drehpunkt auf dem Deck
  {
    const g = new Geo();
    g.add(box(1.75, 0.62, 3.7, 0.12), LACK2, 0, 0.62, 0);
    g.add(box(2.55, 0.26, 3.1, 0.07, 0.97, 0.98), LACK, 0, 0.98, -0.3);
    g.add(box(1.8, 0.12, 1.25, 0.03), LACK, 0, 0.88, 1.52, 0.42);
    g.add(box(1.5, 0.06, 0.95, 0.02), DARK, 0, 1.12, -1.35);
    for (let i = 0; i < 5; i++) g.add(box(1.4, 0.05, 0.08, 0), LACK2, 0, 1.16, -1.7 + i * 0.18);
    for (const s of [-1, 1]) {
      g.add(box(0.07, 0.36, 3.0, 0.02), LACK, s * 1.33, 0.82, -0.2); g.add(box(0.05, 0.2, 0.9, 0), TEAM, s * 1.375, 0.86, 0.55);
      g.add(box(0.42, 0.2, 0.8, 0.04), LACK2, s * 1.02, 1.2, -1.2);
      g.add(box(0.16, 0.14, 0.08, 0), LAMPE, s * 0.72, 1.02, 1.36);
      g.add(cyl(0.13, 0.13, 0.4, 7), DARK, s * 0.5, 0.84, -1.95, PI / 2);
    }
    g.add(box(0.5, 0.1, 0.36, 0.03), DARK, -0.4, 1.12, 0.92);
    r.panzer = g.build(0.3);

    const t = new Geo();
    t.add(cyl(0.88, 0.95, 0.12, 12), DARK, 0, 0.04, 0);
    t.add(box(1.72, 0.5, 1.9, 0.14, 0.78, 0.82), LACK, 0, 0.34, -0.12);
    t.add(box(1.2, 0.36, 0.5, 0.1, 0.9, 0.7), LACK, 0, 0.32, 0.92);
    t.add(box(0.4, 0.34, 0.3, 0.06), LACK2, 0, 0.32, 1.16);
    t.add(box(1.4, 0.34, 0.42, 0.06), PLANE, 0, 0.38, -1.2); // Planenrolle am Heck
    t.add(box(1.2, 0.02, 0.32, 0), TEAM, 0, 0.6, 0.38);
    t.add(cyl(0.29, 0.32, 0.16, 9), LACK2, 0.36, 0.64, -0.25); t.add(cyl(0.25, 0.25, 0.05, 9), DARK, 0.36, 0.73, -0.25);
    t.add(cyl(0.24, 0.24, 0.08, 8), LACK2, -0.38, 0.62, -0.2);
    t.beam(WAFFE, 0.36, 0.86, -0.1, 0.36, 0.88, 0.75, 0.045, 0.03, 5); t.add(box(0.12, 0.16, 0.34, 0), WAFFE, 0.36, 0.84, -0.02);
    t.beam(DARK, -0.6, 0.5, -0.85, -0.68, 2.2, -1.1, 0.022, 0.01, 3);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) t.beam(DARK, s * 0.74, 0.44, 0.2 + i * 0.13, s * 0.92, 0.55, 0.28 + i * 0.13, 0.05, 0.05, 5);
    r.panzerturm = t.build(0.1);
  }

  // ---- Panzerhaubitze: hoher Kastenturm hinten, sehr langes Rohr
  {
    const g = new Geo();
    g.add(box(1.7, 0.6, 3.9, 0.1), LACK2, 0, 0.64, 0);
    g.add(box(2.5, 0.28, 3.7, 0.07), LACK, 0, 1.0, -0.05);
    g.add(box(1.7, 0.1, 0.9, 0.03), LACK, 0, 0.86, 1.82, 0.55);
    g.add(box(0.95, 0.05, 0.8, 0), DARK, 0.5, 1.16, 1.1);
    g.add(box(0.5, 0.12, 0.5, 0.04), LACK2, -0.7, 1.18, 1.1);
    for (const s of [-1, 1]) { g.add(box(0.05, 0.2, 1.1, 0), TEAM, s * 1.27, 1.0, 0.9); g.add(box(0.16, 0.14, 0.08, 0), LAMPE, s * 0.8, 1.08, 1.86); g.beam(STAHL, s * 0.7, 0.5, -1.9, s * 0.8, 0.95, -2.3, 0.08, 0.08, 4); }
    g.add(box(2.1, 0.5, 0.12, 0.03), STAHL, 0, 0.78, -2.32, 0.2); // Erdsporn
    r.haubitze = g.build(0.3);
    const t = new Geo();
    t.add(cyl(0.95, 1.0, 0.1, 12), DARK, 0, 0.03, 0);
    t.add(box(2.2, 1.0, 2.0, 0.12, 0.84, 0.86), LACK, 0, 0.56, -0.25);
    t.add(box(0.72, 0.62, 0.4, 0.08), LACK2, 0, 0.62, 0.78);
    t.add(box(1.1, 0.03, 1.0, 0), TEAM, 0.0, 1.07, -0.45);
    t.add(cyl(0.27, 0.3, 0.14, 8), LACK2, 0.55, 1.12, 0.25);
    t.add(box(1.5, 0.6, 0.26, 0.05), PLANE, 0, 0.6, -1.32);
    for (const s of [-1, 1]) t.add(box(0.14, 0.4, 0.8, 0.03), LACK2, s * 1.08, 0.45, -0.3);
    t.beam(DARK, -0.8, 1.0, -0.9, -0.86, 2.4, -1.1, 0.022, 0.01, 3);
    r.haubitzturm = t.build(0.1);
  }

  // ---- Bastion: vier Gleisketten, Stufenwanne, Turm wie ein Bunker
  {
    const g = new Geo();
    g.add(box(1.3, 0.8, 5.6, 0.12), LACK2, 0, 0.85, 0);
    g.add(box(4.1, 0.42, 4.9, 0.1, 0.97), LACK, 0, 1.36, -0.25);
    g.add(box(3.3, 0.34, 3.7, 0.1, 0.92), LACK, 0, 1.7, -0.5);
    g.add(box(3.6, 0.16, 1.3, 0.04), LACK, 0, 1.16, 2.45, 0.5);
    g.add(box(2.4, 0.08, 1.1, 0.02), DARK, 0, 1.92, -1.95);
    for (let i = 0; i < 5; i++) g.add(box(2.2, 0.06, 0.09, 0), LACK2, 0, 1.98, -2.35 + i * 0.2);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) g.add(box(0.12, 0.72, 1.12, 0.04), i % 2 ? LACK : LACK2, s * 2.12, 1.08, -2.0 + i * 1.18);
      g.add(box(0.06, 0.34, 1.02, 0), TEAM, s * 2.2, 1.12, 0.36); g.add(box(0.06, 0.34, 1.02, 0), TEAM, s * 2.2, 1.12, -2.0);
      g.add(box(0.62, 0.34, 1.5, 0.05), LACK2, s * 1.6, 1.72, -1.7);
      g.add(cyl(0.18, 0.18, 0.7, 8), DARK, s * 0.75, 1.6, -2.85, PI / 2 - 0.4);
      g.add(box(0.24, 0.2, 0.1, 0), LAMPE, s * 1.3, 1.5, 2.2);
      g.beam(STAHL, s * 1.0, 0.8, 2.75, s * 1.0, 0.7, 3.05, 0.1, 0.1, 5);
    }
    r.bastion = g.build(0.3);
    const t = new Geo();
    t.add(cyl(1.4, 1.5, 0.16, 14), DARK, 0, 0.05, 0);
    t.add(box(2.7, 0.86, 2.9, 0.22, 0.76, 0.8), LACK, 0, 0.55, -0.2);
    t.add(box(1.7, 0.62, 0.8, 0.14, 0.9, 0.7), LACK, 0, 0.5, 1.3);
    t.add(box(0.66, 0.56, 0.5, 0.1), LACK2, 0, 0.5, 1.75);
    t.add(box(2.2, 0.56, 0.6, 0.08), PLANE, 0, 0.6, -1.85);
    t.add(box(1.7, 0.03, 0.42, 0), TEAM, 0, 0.99, 0.55); t.add(box(0.36, 0.03, 1.0, 0), TEAM, 0, 0.99, -0.12);
    t.add(cyl(0.42, 0.48, 0.3, 10), LACK2, 0.62, 1.08, -0.5); t.add(cyl(0.34, 0.34, 0.06, 10), DARK, 0.62, 1.25, -0.5);
    t.add(box(0.5, 0.34, 0.6, 0.08), LACK2, -0.6, 1.12, -0.35); t.beam(WAFFE, -0.6, 1.2, -0.1, -0.6, 1.24, 0.95, 0.07, 0.05, 6);
    for (const s of [-1, 1]) { t.add(box(0.12, 0.46, 1.0, 0.03), LACK2, s * 1.32, 0.5, 0.2, 0, 0, s * 0.24); for (let i = 0; i < 4; i++) t.beam(DARK, s * 1.12, 0.72, 0.6 + i * 0.16, s * 1.38, 0.86, 0.7 + i * 0.16, 0.065, 0.065, 5); }
    t.beam(DARK, -1.0, 0.8, -1.5, -1.1, 3.1, -1.8, 0.03, 0.012, 3); t.beam(DARK, 1.0, 0.8, -1.5, 1.06, 2.6, -1.7, 0.03, 0.012, 3);
    r.bastionturm = t.build(0.1);
  }

  // ---- Anbauteile je Fraktion, Einheitsmaß: Breite 1 (±0.5), Länge 1 (±0.5), y in Metern
  {
    const g = new Geo(), rnd = rng(9); // Varnholt: verschweißte Platten, Kettenglieder, Rostflecken
    const RO: Mat[] = [{ c: '#6d4a35', metal: 0.12, flat: true }, { c: '#5a5850', metal: 0.2, flat: true }, { c: '#7b5a3c', metal: 0.1, flat: true }];
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.add(box(0.035, 0.5 + rnd() * 0.14, 0.205, 0), RO[i % 3]!, s * 0.52, 0.12 + rnd() * 0.06, -0.36 + i * 0.225, 0, 0, s * 0.1);
    for (let i = 0; i < 3; i++) g.add(box(0.27, 0.34, 0.025, 0), RO[(i + 1) % 3]!, -0.29 + i * 0.29, 0.12 + (i % 2) * 0.05, 0.505, -0.3);
    g.add(box(0.94, 0.09, 0.03, 0), GUMMI, 0, -0.12, 0.515);
    r.panzerung = g.build(0);
    const f = new Geo(); // Thalvor: Schwimmkörper an den Seiten, hochgezogener Bug, Heckschrauben
    const FL: Mat = { c: '#4b525c', team: 0.18, metal: 0.12, flat: true };
    for (const s of [-1, 1]) {
      f.add(box(0.17, 0.42, 0.86, 0.04, 0.9, 0.97), FL, s * 0.54, 0.1, -0.02);
      f.add(box(0.18, 0.07, 0.8, 0), TEAM, s * 0.54, 0.33, -0.02);
      f.add(cyl(0.1, 0.1, 0.05, 8), STAHL, s * 0.3, -0.1, -0.52, PI / 2, 0, 0, 1, 1, 1.8);
    }
    f.add(box(1.0, 0.1, 0.22, 0.02), FL, 0, 0.06, 0.55, -0.9); f.add(box(1.02, 0.05, 0.05, 0), TEAM, 0, 0.2, 0.63);
    r.schwimmer = f.build(0);
  }
}
