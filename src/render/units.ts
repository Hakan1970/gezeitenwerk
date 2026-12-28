import * as THREE from 'three';
import { Geo, ball, box, cyl, rng, type Mat } from './geo';
import { STIEL } from './materials';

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
/** Fenster von Gebäuden: im Dämmerlicht und nachts brennt dahinter Licht */
export const GLAS: Mat = { c: '#2c3f47', metal: 0.77, flat: true };
/** Scheiben von Fahrzeugen und Fluggeräten und Brillen: dunkles Glas, das den Himmel spiegelt und nie leuchtet */
export const KANZEL: Mat = { c: '#22343d', metal: 0.86, flat: true };
export const HOLZ: Mat = { c: '#7a5c3e', metal: 0.02, flat: true };
export const SACK: Mat = { c: '#a48f64', metal: 0, flat: true };
export const LAMPE: Mat = { c: '#ffc98a', glow: 0.35, metal: 0.1 };
/** Scheinwerfer der Fahrzeuge: aus sind sie mattes Glas, an leuchten sie (scheinwerfer.ts) */
export const SCHEIN: Mat = { c: '#c9c3b4', metal: 0.5, schein: true };
export const SALZ: Mat = { c: '#e9def2', glow: 0.16, metal: 0.45, flat: true };
export const SALZ2: Mat = { c: '#c9b4e0', glow: 0.14, metal: 0.45, flat: true };
const UNI: Mat = { c: '#a19a68', team: 0.12, metal: 0.02, flat: true, lack: true };
const UNI2: Mat = { c: '#8b855a', team: 0.12, metal: 0.02, flat: true, lack: true };
const WESTE: Mat = { c: '#5b5d3d', team: 0.1, metal: 0.02, flat: true };
const HAUT: Mat = { c: '#d69a70', metal: 0.02, flat: true };
const HELM: Mat = { c: '#d6cfae', team: 0.72, metal: 0.05, lack: true };
/** Oberärmel mit Fraktionsfarbe: Freund und Feind auch von vorn unterscheiden */
const AERMEL: Mat = { c: '#d6cfae', team: 0.85, metal: 0.02, flat: true };
export const WAFFE: Mat = { c: '#25262a', metal: 0.3, flat: true };
const STIEFEL: Mat = { c: '#4a3b2c', metal: 0.05, flat: true };

const PI = Math.PI;

const NACHT: Mat = { c: '#23262b', metal: 0.05, flat: true };
const NACHT2: Mat = { c: '#121417', metal: 0.08, flat: true };
/** Warnfarbe der Baufahrzeuge, bei jedem Volk gleich; dazu Anstrich und Markierung des Volks */
const WARN: Mat = { c: '#f0a31c', metal: 0.08, flat: true };
const WARN2: Mat = { c: '#c97f12', metal: 0.08, flat: true };
const NETZ: Mat = { c: '#8e8650', team: 0.1, metal: 0, flat: true };
const NETZ2: Mat = { c: '#625f38', team: 0.08, metal: 0, flat: true };
/** Söldner: dunkles Khaki; Brandtrupp: Lederkittel; Sanitäter: helles Tuch ohne Schutzzeichen */
const SOLD: Mat = { c: '#57564a', team: 0.06, metal: 0.02, flat: true }, SOLD2: Mat = { c: '#26282a', metal: 0.05, flat: true };
const KITTEL: Mat = { c: '#6b4a33', metal: 0.02, flat: true }, KITTEL2: Mat = { c: '#4a3428', metal: 0.03, flat: true }, FLASCHE: Mat = { c: '#a83a22', metal: 0.25 };
const BINDE: Mat = { c: '#efe9d8', metal: 0, flat: true };
/** Elitetrupp: Schiefergrau mit schwarzer Weste */
const ELITE: Mat = { c: '#4c555a', team: 0.08, metal: 0.03, flat: true }, ELITE2: Mat = { c: '#1d2124', metal: 0.12, flat: true };
const PLATTE: Mat = { c: '#33352c', metal: 0.12, flat: true };

/** Hüfte, Knie und Schulter: muss zu SOLDAT_GLSL in materials.ts passen */
function soldat(art: 'schuetze' | 'rakete' | 'pionier' | 'scharf' | 'sturm' | 'saboteur' | 'sani' | 'brand' | 'soeldner' | 'elite'): THREE.BufferGeometry {
  const g = new Geo(), nacht = art === 'saboteur', schwer = art === 'sturm', profi = art === 'soeldner', brand = art === 'brand', elite = art === 'elite', weste = elite ? ELITE2 : profi ? SOLD2 : brand ? KITTEL2 : art === 'sani' ? { ...WESTE, c: '#7a7c62' } : art === 'pionier' ? { ...WESTE, c: '#b9772c' } : nacht ? NACHT2 : schwer ? PLATTE : WESTE;
  const hose = elite ? ELITE : nacht ? NACHT : profi ? SOLD : brand ? KITTEL : UNI2, aermel = elite ? ELITE : nacht ? NACHT : profi ? SOLD : brand ? KITTEL : UNI;
  for (const s of [-1, 1]) {
    g.bone = s < 0 ? 1 : 3;
    g.add(box(schwer ? 0.27 : 0.22, 0.44, schwer ? 0.3 : 0.25, 0, 0.95), hose, s * 0.14, 0.65, 0);
    if (schwer) g.add(box(0.1, 0.24, 0.24, 0), PLATTE, s * 0.3, 0.68, 0);
    g.bone++;
    g.add(box(0.17, 0.36, 0.19, 0, 1.15), hose, s * 0.14, 0.29, 0);
    g.add(box(0.18, 0.13, 0.33, 0, 0.9), nacht ? NACHT2 : STIEFEL, s * 0.14, 0.065, 0.05);
    if (schwer) g.add(box(0.2, 0.16, 0.06, 0), PLATTE, s * 0.14, 0.44, 0.14);
  }
  g.bone = 0;
  g.add(box(0.44, 0.18, 0.28, 0), hose, 0, 0.87, 0);
  g.bone = 5;
  g.add(schwer ? box(0.66, 0.6, 0.46, 0, 1.1, 0.95) : box(0.5, 0.52, 0.33, 0, 1.12, 1.0), weste, 0, 1.18, 0);
  if (schwer) { // Splitterweste mit Kragen, breite Schulterstücke, Sprengtasche mit Zündschnur
    g.add(box(0.5, 0.14, 0.42, 0, 0.9), PLATTE, 0, 1.5, 0);
    for (const s of [-1, 1]) g.add(box(0.24, 0.12, 0.42, 0, 0.85), { ...AERMEL, team: 1 }, s * 0.43, 1.47, 0, 0, 0, -s * 0.22);
    g.add(box(0.5, 0.44, 0.26, 0), { ...SACK, c: '#b08a4a' }, 0, 1.14, -0.34); g.add(box(0.14, 0.46, 0.28, 0), { c: '#7e2f22', metal: 0, flat: true }, 0, 1.14, -0.345);
    for (const x of [-0.16, 0.16]) g.add(cyl(0.05, 0.05, 0.4, 5), { c: '#c9b28c', metal: 0 }, x, 1.4, -0.34, 0, 0, PI / 2);
  } else if (art !== 'rakete' && !nacht) g.add(box(0.44, 0.15, 0.1, 0), art === 'pionier' ? UNI : LACK2, 0, 1.05, 0.2);
  g.add(box(0.22, 0.24, 0.25, 0), HAUT, 0, 1.55, 0.035);
  if (nacht) { // Sturmhaube mit Sehschlitz, große Sprengtaschen links und rechts, Kabelrolle auf dem Rücken
    g.add(ball(0.225, 7, 5), NACHT2, 0, 1.6, -0.01, 0, 0, 0, 1, 1.12, 1.08); g.add(box(0.26, 0.07, 0.06, 0), HAUT, 0, 1.6, 0.21);
    g.add(box(0.36, 0.07, 0.38, 0), TEAM, 0, 1.72, -0.02);
    const TASCHE: Mat = { c: '#9a7a45', metal: 0, flat: true }, LADUNG: Mat = { c: '#b3341f', metal: 0, flat: true };
    for (const s of [-1, 1]) {
      g.add(box(0.24, 0.42, 0.46, 0.03), TASCHE, s * 0.42, 0.92, -0.08); g.add(box(0.27, 0.13, 0.49, 0), { ...TASCHE, c: '#6f5630' }, s * 0.42, 1.1, -0.08);
      g.beam({ ...TASCHE, c: '#6f5630' }, s * 0.4, 1.1, -0.05, -s * 0.16, 1.46, 0.12, 0.035, 0.035, 4);
      for (const z of [-0.18, -0.02]) g.add(cyl(0.05, 0.05, 0.26, 5), LADUNG, s * 0.42, 1.2, z);
    }
    g.add(box(0.4, 0.34, 0.16, 0), NACHT, 0, 1.24, -0.24); g.add(cyl(0.17, 0.17, 0.14, 9), { c: '#d8d2c2', metal: 0, flat: true }, 0, 1.24, -0.38, PI / 2); g.add(cyl(0.2, 0.2, 0.04, 9), LADUNG, 0, 1.24, -0.46, PI / 2);
  } else if (art === 'scharf') { // Kapuze und Überwurf aus Netzstreifen, hinten lang
    g.add(ball(0.27, 7, 4, PI * 0.62), NETZ, 0, 1.58, -0.04, -0.2, 0, 0, 1, 1.05, 1.1);
    const rnd = rng(31);
    for (let i = 0; i < 9; i++) { const a = PI * (0.62 + (i / 8) * 1.76), l = 0.52 + rnd() * 0.3; g.add(box(0.22, l, 0.05, 0, 0.55), i % 2 ? NETZ : NETZ2, Math.sin(a + PI) * -0.3, 1.46 - l / 2, Math.cos(a + PI) * -0.23 - 0.02, -Math.cos(a + PI) * -0.24, a, 0); }
    for (let i = 0; i < 9; i++) g.add(box(0.13, 0.1, 0.16, 0), i % 3 ? NETZ2 : NETZ, (rnd() - 0.5) * 0.62, 1.2 + rnd() * 0.32, -0.16 - rnd() * 0.14, rnd(), rnd() * 3, rnd());
    g.add(box(0.36, 0.12, 0.05, 0), TEAM, 0, 1.34, -0.34); g.add(box(0.12, 0.05, 0.3, 0), TEAM, 0, 1.86, -0.08);
  } else if (profi) { // Schirmmütze, Kopfhörer, Bart; breiter Tragegurt mit Magazintaschen
    g.add(cyl(0.2, 0.225, 0.17, 7), SOLD2, 0, 1.7, -0.01); g.add(box(0.27, 0.04, 0.2, 0), SOLD2, 0, 1.65, 0.24, 0.12); g.add(box(0.28, 0.05, 0.05, 0), TEAM, 0, 1.72, -0.21);
    g.add(box(0.23, 0.1, 0.09, 0), { c: '#3a2a1e', metal: 0, flat: true }, 0, 1.47, 0.14); for (const s of [-1, 1]) g.add(box(0.07, 0.15, 0.12, 0), WAFFE, s * 0.2, 1.59, 0);
    for (let i = -1; i <= 1; i++) g.add(box(0.14, 0.2, 0.1, 0), { c: '#5d5140', metal: 0, flat: true }, i * 0.17, 1.07, 0.21);
    g.add(box(0.44, 0.44, 0.2, 0, 0.88), { c: '#4a4438', metal: 0, flat: true }, 0, 1.22, -0.25); g.add(box(0.46, 0.09, 0.22, 0), TEAM, 0, 1.36, -0.25);
    g.beam({ c: '#59603c', metal: 0.1, flat: true }, -0.3, 0.86, -0.4, 0.26, 1.72, -0.4, 0.07, 0.07, 6); g.add(cyl(0.02, 0.12, 0.26, 6), { c: '#8a7a38', metal: 0.1 }, 0.34, 1.84, -0.4, 0, 0, -0.58); // Panzerfaust schräg auf dem Rücken
  } else if (elite) { // Helm mit hochgeklapptem Nachtsichtgerät, breite Schulterstücke, flacher Rucksack mit Funkantenne
    g.add(ball(0.245, 7, 4, PI * 0.6), ELITE2, 0, 1.6, -0.01, 0, 0, 0, 1, 1, 1.1); g.add(box(0.1, 0.1, 0.16, 0), WAFFE, 0, 1.83, 0.2, -0.5);
    for (const s of [-1, 1]) { g.add(cyl(0.05, 0.05, 0.14, 6), { c: '#7dffb0', glow: 0.7, metal: 0 }, s * 0.06, 1.87, 0.3, PI / 2 - 0.5); g.add(box(0.24, 0.12, 0.36, 0, 0.85), { ...AERMEL, team: 1 }, s * 0.38, 1.46, 0, 0, 0, -s * 0.24); }
    g.add(box(0.16, 0.05, 0.4, 0), TEAM, 0, 1.86, -0.12); g.add(box(0.24, 0.1, 0.05, 0), ELITE2, 0, 1.49, 0.16);
    for (let i = -1; i <= 1; i++) g.add(box(0.13, 0.2, 0.09, 0), ELITE, i * 0.16, 1.07, 0.21);
    g.add(box(0.42, 0.46, 0.18, 0, 0.9), ELITE2, 0, 1.22, -0.25); g.add(box(0.44, 0.1, 0.2, 0), TEAM, 0, 1.3, -0.25); g.beam(WAFFE, 0.17, 1.4, -0.3, 0.22, 2.2, -0.42, 0.018, 0.01, 3);
  } else if (brand) { // Hitzeschutzhaube mit Visier, zwei rote Flaschen mit Ventil
    g.add(ball(0.245, 7, 5), KITTEL2, 0, 1.6, -0.01, 0, 0, 0, 1, 1.1, 1.05); g.add(box(0.3, 0.15, 0.06, 0), { ...KANZEL, c: '#c98a2e' }, 0, 1.61, 0.22, -0.1); g.add(box(0.16, 0.05, 0.36, 0), TEAM, 0, 1.87, -0.02);
    for (const s of [-1, 1]) { g.add(cyl(0.13, 0.13, 0.62, 7), FLASCHE, s * 0.15, 1.2, -0.32); g.add(ball(0.13, 7, 3, PI / 2), FLASCHE, s * 0.15, 1.51, -0.32); }
    g.add(box(0.5, 0.09, 0.3, 0), TEAM, 0, 1.12, -0.33); g.add(cyl(0.05, 0.05, 0.36, 5), STAHL, 0, 1.63, -0.32, 0, 0, PI / 2);
  } else g.add(ball(schwer ? 0.255 : 0.225, 6, 3, PI / 2), art === 'pionier' ? { ...HELM, c: '#e0b04a', team: 0, lack: false } : HELM, 0, 1.6, -0.02, -0.12, 0, 0, 1, 0.95, 1.12);
  if (schwer) g.add(box(0.3, 0.11, 0.05, 0), { ...KANZEL, c: '#3b525a' }, 0, 1.6, 0.21, -0.2);
  // Rucksack bzw. Schulterstück in Fraktionsfarbe: das sieht man von oben zuerst
  if (art === 'pionier') { g.add(box(0.46, 0.5, 0.24, 0, 0.9), PLANE, 0, 1.2, -0.27); g.add(box(0.07, 0.8, 0.05, 0), HOLZ, 0.17, 1.3, -0.42, 0, 0, 0.12); }
  else if (art === 'schuetze' || art === 'rakete') g.add(box(0.42, 0.36, 0.2, 0, 0.9), PLANE, 0, 1.24, -0.25);
  if (art === 'sani') { // hoher heller Rucksack mit drei Querstreifen in Volksfarbe, gerollte Trage quer darüber
    g.add(box(0.5, 0.62, 0.28, 0, 0.92), BINDE, 0, 1.2, -0.3); for (let i = 0; i < 3; i++) g.add(box(0.52, 0.055, 0.3, 0), TEAM, 0, 1.04 + i * 0.14, -0.302);
    g.add(cyl(0.09, 0.09, 0.78, 6), { c: '#8f8a5c', metal: 0, flat: true }, 0, 1.58, -0.34, 0, 0, PI / 2);
  }
  g.bone = 6;
  const oben = nacht ? { ...NACHT, c: '#8d8a84', team: 0.9 } : AERMEL;
  const arm = (s: number, ex: number, ey: number, ez: number, hx: number, hy: number, hz: number) => {
    g.beam(oben, s * (schwer ? 0.33 : 0.29), 1.41, 0, ex, ey, ez, 0.105, 0.09, 4);
    g.beam(aermel, ex, ey, ez, hx, hy, hz, 0.085, 0.065, 4);
  };
  if (art === 'rakete') { // langes helles Rohr mit gelbem Kopf: aus der Ferne ein deutlicher Balken
    arm(-1, -0.3, 1.18, 0.3, 0.02, 1.36, 0.5); arm(1, 0.36, 1.12, 0.12, 0.2, 1.36, 0.3);
    g.beam({ c: '#c9c39a', metal: 0.1, flat: true }, 0.22, 1.54, -0.78, 0.22, 1.54, 0.78, 0.135, 0.135, 6);
    g.add(cyl(0.15, 0.15, 0.3, 6), TEAM, 0.22, 1.54, -0.3, PI / 2);
    g.add(cyl(0.21, 0.13, 0.22, 6), DARK, 0.22, 1.54, -0.86, -PI / 2);
    g.add(cyl(0.0, 0.19, 0.46, 6), { c: '#e2b23a', metal: 0.1 }, 0.22, 1.54, 0.99, PI / 2);
  } else if (art === 'sani') { // helle Armbinden, Koffer in der Hand
    arm(-1, -0.36, 1.12, 0.1, -0.36, 0.9, 0.24); arm(1, 0.37, 1.13, 0.1, 0.3, 1.0, 0.4);
    for (const s of [-1, 1]) g.beam(BINDE, s * 0.305, 1.34, 0.02, s * 0.345, 1.2, 0.07, 0.125, 0.12, 5);
    g.add(box(0.18, 0.3, 0.46, 0), BINDE, -0.38, 0.72, 0.26); g.add(box(0.19, 0.07, 0.47, 0), TEAM, -0.38, 0.74, 0.26);
  } else if (brand) { // Strahlrohr mit Zündflamme und Schlauch
    arm(-1, -0.3, 1.14, 0.28, 0.02, 1.2, 0.62); arm(1, 0.38, 1.12, 0.08, 0.16, 1.16, 0.26);
    g.beam(WAFFE, 0.1, 1.2, 0.1, 0.1, 1.24, 1.12, 0.055, 0.045, 5); g.add(cyl(0.1, 0.07, 0.2, 7), STAHL, 0.1, 1.24, 1.18, PI / 2); g.add(ball(0.06, 5, 3), { c: '#ffb04a', glow: 1, metal: 0 }, 0.1, 1.16, 1.3);
    g.beam(WAFFE, 0.1, 1.14, 0.14, 0.34, 1.0, -0.2, 0.035, 0.035, 4);
  } else if (art === 'pionier') {
    arm(-1, -0.36, 1.12, 0.1, -0.36, 0.9, 0.24); arm(1, 0.36, 1.14, 0.16, 0.26, 1.2, 0.42);
    g.add(box(0.2, 0.22, 0.4, 0), { ...STAHL, c: '#a8442e', flat: true }, -0.38, 0.76, 0.26);
    g.add(box(0.07, 0.07, 0.62, 0), STAHL, 0.24, 1.26, 0.6, -0.5); g.add(box(0.24, 0.1, 0.16, 0), STAHL, 0.24, 1.42, 0.88, -0.5);
  } else if (art === 'scharf') { // langes Gewehr mit Zielfernrohr und Zweibein
    arm(-1, -0.28, 1.14, 0.3, 0.04, 1.26, 0.66); arm(1, 0.36, 1.12, 0.1, 0.14, 1.24, 0.26);
    g.add(box(0.1, 0.16, 0.72, 0, 1, 0.8), NETZ2, 0.1, 1.32, 0.3); g.beam(WAFFE, 0.1, 1.35, 0.6, 0.1, 1.35, 1.62, 0.035, 0.03, 5); g.add(cyl(0.055, 0.055, 0.16, 5), WAFFE, 0.1, 1.35, 1.66, PI / 2);
    g.add(cyl(0.05, 0.05, 0.36, 6), WAFFE, 0.1, 1.47, 0.36, PI / 2); for (const s of [-1, 1]) g.beam(WAFFE, 0.1, 1.33, 1.0, 0.1 + s * 0.16, 1.14, 1.08, 0.02, 0.02, 3);
  } else if (nacht || schwer) { // kurze Waffe mit dickem Vorderschaft, beim Sturmtrupp mit Trommel
    arm(-1, -0.3, 1.14, 0.26, 0.02, 1.24, 0.5); arm(1, 0.38, 1.12, 0.1, 0.14, 1.22, 0.26);
    g.add(box(0.1, 0.17, 0.46, 0), WAFFE, 0.1, 1.31, 0.34); g.beam(WAFFE, 0.1, 1.34, 0.55, 0.1, 1.34, 0.86, 0.06, 0.06, 5);
    if (schwer) g.add(cyl(0.13, 0.13, 0.1, 8), WAFFE, 0.1, 1.17, 0.42, 0, 0, PI / 2); else g.add(box(0.05, 0.2, 0.09, 0), WAFFE, 0.1, 1.16, 0.4);
  } else {
    arm(-1, -0.28, 1.14, 0.28, 0.04, 1.26, 0.56); arm(1, 0.36, 1.12, 0.1, 0.14, 1.24, 0.26);
    g.add(box(0.09, 0.15, 0.62, 0, 1, 0.85), WAFFE, 0.1, 1.32, 0.32);
    g.add(box(0.05, 0.06, 0.42, 0), WAFFE, 0.1, 1.34, 0.8);
    g.add(box(0.06, 0.18, 0.1, 0), WAFFE, 0.1, 1.2, 0.42);
    if (elite) { g.add(cyl(0.05, 0.05, 0.3, 6), WAFFE, 0.1, 1.34, 1.12, PI / 2); g.add(box(0.06, 0.09, 0.2, 0), WAFFE, 0.1, 1.45, 0.34); } // Schalldämpfer und Visier
  }
  return g.build(0.25);
}

/** Heruntergeklapptes Nachtsichtgerät, Ursprung zwischen den Augen; etwas zu groß, damit man es aus der Höhe erkennt */
function nachtsicht(): THREE.BufferGeometry {
  const g = new Geo();
  g.add(box(0.2, 0.1, 0.08, 0), WAFFE, 0, 0.01, 0.04); g.add(box(0.05, 0.16, 0.05, 0), WAFFE, 0, 0.1, 0.02);
  for (const s of [-1, 1]) { g.add(cyl(0.048, 0.056, 0.15, 8), WAFFE, s * 0.062, 0, 0.13, PI / 2); g.add(cyl(0.043, 0.043, 0.02, 8), { c: '#7dffb0', glow: 1, metal: 0 }, s * 0.062, 0, 0.21, PI / 2); }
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
  | 'panzer' | 'panzerturm' | 'haubitze' | 'haubitzturm' | 'bastion' | 'bastionturm' | 'kette' | 'rohr' | 'panzerung' | 'verkleidung' | 'zusatz' | 'abzeichen' | 'antenne' | 'schutz'
  | 'scharf' | 'nachtsicht' | 'stuermer' | 'saboteur' | 'moerser' | 'geleit' | 'geleitturm' | 'bauwagen' | 'ausleger' | 'propeller' | 'stoerer' | 'stoerant' | 'flieger' | 'kiste' | 'flak' | 'flakturm' | 'heli' | 'rotor' | 'jet' | 'bombe'
  | 'foerderturm' | 'gluefter' | 'plane' | 'geldkiste' | 'sani' | 'flammer' | 'soeldner' | 'werkstatt' | 'kran' | 'jaeger' | 'sprenger' | 'drohne' | 'lkw' | 'elite';

export function buildUnits(r: Partial<Record<UnitPart, THREE.BufferGeometry>>): void {
  r.schuetze = soldat('schuetze'); r.raketner = soldat('rakete'); r.pionier = soldat('pionier');
  r.scharf = soldat('scharf'); r.nachtsicht = nachtsicht(); r.stuermer = soldat('sturm'); r.saboteur = soldat('saboteur');
  r.sani = soldat('sani'); r.flammer = soldat('brand'); r.soeldner = soldat('soeldner'); r.elite = soldat('elite');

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

  // ---- Fracht der Missionen auf der Mulde des Förderlasters, Ursprung in ihrer Mitte über dem Boden
  {
    const g = new Geo(), GELB: Mat = { c: '#d3a238', metal: 0.3, flat: true }, HELL: Mat = { c: '#b4baba', metal: 0.5, flat: true }, BRETT: Mat = { c: '#6d543a', metal: 0, flat: true };
    g.add(box(1.7, 0.14, 2.1, 0.02), BRETT, 0, 1.6, 0);
    for (const s of [-1, 1]) g.add(box(0.4, 0.42, 1.0, 0.03), BRETT, s * 0.66, 1.86, 0, 0, 0, s * 0.5);
    const y = 2.62;
    g.add(cyl(1.0, 1.0, 1.15, 18, true), GELB, 0, y, 0, PI / 2); g.add(cyl(0.93, 0.93, 1.14, 18, true), DARK, 0, y, 0, PI / 2, 0, 0, -1, 1, 1);
    for (const s of [-1, 1]) { g.add(cyl(1.06, 1.06, 0.12, 18, true), HELL, 0, y, s * 0.55, PI / 2); for (let i = 0; i < 3; i++) g.add(box(1.86, 0.05, 0.04, 0), HELL, 0, y, s * 0.56, 0, 0, (i * PI) / 3); }
    for (let i = 0; i < 8; i++) { const w = (i / 8) * 2 * PI; g.add(box(0.3, 0.66, 0.05, 0, 1.4, 1), HELL, Math.sin(w) * 0.55, y + Math.cos(w) * 0.55, 0, 0, 0.6, -w); }
    g.add(ball(0.24, 9, 6), HELL, 0, y, 0, 0, 0, 0, 1, 1, 1.9);
    r.gluefter = g.build(0);
    // Förderturm über einem Schacht: vier Beine, zwei Streben nach hinten, Seilscheibe obenauf, Lampenmast nach vorn
    const t = new Geo(), ST: Mat = { c: '#6f655a', metal: 0.35, flat: true }, ST2: Mat = { c: '#57504a', metal: 0.35, flat: true };
    for (const s of [-1, 1]) {
      t.beam(ST, s * 1.35, 0.3, 0.55, s * 0.55, 6.1, -0.1, 0.13, 0.1, 5); t.beam(ST, s * 1.35, 0.3, -1.4, s * 0.55, 6.1, -0.6, 0.13, 0.1, 5); t.beam(ST2, s * 1.2, 0.3, -3.0, s * 0.5, 5.7, -0.7, 0.12, 0.09, 5);
      for (const [y0, y1] of [[1.9, 3.6], [3.6, 5.1]] as const) { const w = (y: number) => 1.35 - ((y - 0.3) / 5.8) * 0.8, a = (y: number) => 0.55 - ((y - 0.3) / 5.8) * 0.65, b = (y: number) => -1.4 + ((y - 0.3) / 5.8) * 0.8;
        t.beam(ST2, s * w(y0), y0, a(y0), s * w(y1), y1, b(y1), 0.05, 0.05, 4); t.beam(ST2, s * w(y0), y0, b(y0), s * w(y1), y1, a(y1), 0.05, 0.05, 4); }
      t.add(box(0.12, 0.22, 1.5, 0), ST, s * 0.5, 6.12, -0.35);
    }
    for (const y of [3.6, 5.1]) for (const z of [0.05, -0.75]) t.add(box(1.9 - (y - 3) * 0.28, 0.1, 0.1, 0), ST2, 0, y, z * (y > 4 ? 0.8 : 1));
    t.beam(DARK, 0.06, 1.2, -0.05, 0.06, 6.1, -0.05, 0.022, 0.022, 3); t.beam(DARK, 0, 6.2, 0.3, 0, 7.3, 0.9, 0.05, 0.04, 5); t.add(ball(0.2, 9, 6), { c: '#b9beba', metal: 0.2 }, 0, 7.35, 0.9);
    t.add(box(0.7, 0.32, 0.06, 0), TEAM, 0, 5.4, 0.12);
    r.foerderturm = t.build(0);
    // Verwundetenwagen: helle Plane über Spriegeln, hinten offen mit Tragen, weiße Lampe an einem Mast
    const p = new Geo(), TUCH: Mat = { c: '#d6d0bd', metal: 0, flat: true }, TUCH2: Mat = { c: '#bdb6a1', metal: 0, flat: true }, WEISS: Mat = { c: '#f4f8ff', glow: 1, metal: 0.1 };
    p.add(box(1.86, 0.95, 2.5, 0.05), TUCH, 0, 2.2, 0); p.add(cyl(0.93, 0.93, 2.5, 12, false), TUCH, 0, 2.62, 0, PI / 2, 0, 0, 1, 1, 0.55);
    for (let i = 0; i < 4; i++) p.add(cyl(0.96, 0.96, 0.07, 12, false), TUCH2, 0, 2.62, -1.1 + i * 0.73, PI / 2, 0, 0, 1, 1, 0.56);
    p.add(box(1.5, 0.95, 0.06, 0), DARK, 0, 2.2, -1.25); for (const s of [-1, 1]) { p.add(box(0.6, 0.07, 0.5, 0), TUCH2, s * 0.38, 2.0, -1.4); for (const q of [-1, 1]) p.beam(BRETT, s * 0.38 + q * 0.26, 2.0, -1.0, s * 0.38 + q * 0.26, 2.0, -1.72, 0.03, 0.03, 4); }
    p.beam(DARK, 0, 3.0, 1.0, 0, 3.5, 1.0, 0.04, 0.04, 5); p.add(ball(0.24, 10, 7), WEISS, 0, 3.62, 1.0); p.add(cyl(0.1, 0.27, 0.1, 9), DARK, 0, 3.87, 1.0);
    p.add(ball(0.13, 8, 5), WEISS, 0, 2.95, -1.36);
    r.plane = p.build(0);
    // Geldkisten: Stahltruhen mit Bändern und Schloss
    const k = new Geo(), GRUEN: Mat = { c: '#4b5a44', metal: 0.35, flat: true }, BAND: Mat = { c: '#a89a6a', metal: 0.5, flat: true };
    for (const [x, h, z, y2] of [[-0.42, 1.88, 0.62, 0.04], [0.42, 1.88, 0.6, -0.03], [-0.42, 1.88, -0.35, -0.05], [0.42, 1.88, -0.36, 0.05], [0, 2.44, 0.18, 0.12]] as const) {
      k.add(box(0.76, 0.54, 0.88, 0.04), GRUEN, x, h, z, 0, y2); for (const q of [-0.24, 0.24]) k.add(box(0.79, 0.57, 0.07, 0), BAND, x + Math.sin(y2) * q, h, z + q, 0, y2); k.add(box(0.14, 0.14, 0.05, 0), BAND, x, h + 0.08, z + 0.46, 0, y2);
    }
    r.geldkiste = k.build(0);
  }

  // ---- Förderlaster: Kabine vorn, offene Mulde, Ladeschaufel
  {
    const g = new Geo();
    g.add(box(0.9, 0.3, 4.1, 0.05), DARK, 0, 0.72, -0.1);
    g.add(box(1.7, 1.05, 1.05, 0.12, 0.9, 0.84), LACK, 0, 1.42, 0.85);
    g.add(box(1.5, 0.46, 0.7, 0.1, 0.94, 0.9), LACK, 0, 1.08, 1.62);
    g.add(box(1.36, 0.42, 0.06, 0.02), KANZEL, 0, 1.62, 1.33, -0.17);
    for (const s of [-1, 1]) {
      g.add(box(0.06, 0.38, 0.6, 0.02), KANZEL, s * 0.82, 1.6, 0.88, 0, 0, s * 0.08);
      g.add(box(0.5, 0.12, 1.0, 0.04), LACK2, s * 0.86, 1.04, 1.25);
      g.add(box(0.46, 0.12, 1.9, 0.04), LACK2, s * 0.86, 1.08, -1.2);
      g.add(box(0.2, 0.16, 0.06, 0.02), SCHEIN, s * 0.55, 1.05, 1.99);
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
      g.add(box(0.14, 0.14, 0.05, 0), SCHEIN, s * 0.42, 1.0, 1.52);
      g.beam(DARK, s * 0.56, 0.95, -0.72, s * 0.52, 1.72, -0.72, 0.045, 0.045, 4);
      g.beam(DARK, s * 0.56, 1.1, 0.52, s * 0.52, 1.52, 0.4, 0.035, 0.035, 4);
    }
    g.beam(DARK, -0.54, 1.72, -0.72, 0.54, 1.72, -0.72, 0.045, 0.045, 4); g.beam(DARK, -0.54, 1.52, 0.4, 0.54, 1.52, 0.4, 0.035, 0.035, 4);
    g.add(box(1.02, 0.34, 0.03, 0), KANZEL, 0, 1.33, 0.46, -0.28);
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
      g.add(box(0.16, 0.14, 0.08, 0), SCHEIN, s * 0.72, 1.02, 1.36);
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
    for (const s of [-1, 1]) { g.add(box(0.05, 0.2, 1.1, 0), TEAM, s * 1.27, 1.0, 0.9); g.add(box(0.16, 0.14, 0.08, 0), SCHEIN, s * 0.8, 1.08, 1.86); g.beam(STAHL, s * 0.7, 0.5, -1.9, s * 0.8, 0.95, -2.3, 0.08, 0.08, 4); }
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
      g.add(box(0.24, 0.2, 0.1, 0), SCHEIN, s * 1.3, 1.5, 2.2);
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

  // ---- Transport-Lkw: Haubenwagen, offene Ladefläche mit Bänken und Bordwänden, darüber leere Planenbügel (Trupps extra)
  {
    const g = new Geo();
    g.add(box(0.95, 0.28, 4.5, 0.05), DARK, 0, 0.74, -0.15);
    g.add(box(1.4, 0.56, 0.95, 0.12, 0.92, 0.86), LACK, 0, 1.1, 1.75); g.add(box(1.72, 1.1, 0.95, 0.12, 0.9, 0.84), LACK, 0, 1.42, 0.9);
    g.add(box(1.4, 0.42, 0.05, 0), KANZEL, 0, 1.66, 1.34, -0.2); g.add(box(1.0, 0.36, 0.06, 0), DARK, 0, 1.06, 2.21);
    g.add(box(1.2, 0.06, 0.62, 0), TEAM, 0, 1.99, 0.86); g.add(box(1.6, 0.16, 0.12, 0.02), DARK, 0, 0.78, 2.28);
    for (const s of [-1, 1]) {
      g.add(box(0.05, 0.36, 0.54, 0), KANZEL, s * 0.83, 1.64, 0.88, 0, 0, s * 0.08);
      g.add(box(0.46, 0.12, 1.05, 0.04), LACK2, s * 0.86, 1.05, 1.42); g.add(box(0.46, 0.1, 1.9, 0.04), LACK2, s * 0.86, 1.04, -1.4);
      g.add(box(0.2, 0.16, 0.06, 0), SCHEIN, s * 0.56, 1.1, 2.24);
      // Bordwand mit Leisten und farbiger Oberkante, innen die Bank
      g.add(box(0.08, 0.46, 2.75, 0.02), LACK, s * 1.0, 1.46, -1.05); g.add(box(0.13, 0.1, 2.8, 0), TEAM, s * 1.01, 1.72, -1.05);
      for (let i = 0; i < 4; i++) g.add(box(0.07, 0.44, 0.09, 0), LACK2, s * 1.06, 1.45, -2.25 + i * 0.8);
      g.add(box(0.32, 0.07, 2.5, 0), HOLZ, s * 0.76, 1.42, -1.05);
    }
    g.add(box(2.04, 0.1, 2.75, 0), HOLZ, 0, 1.2, -1.05); g.add(box(2.04, 0.6, 0.08, 0.02), LACK, 0, 1.52, 0.33); g.add(box(2.04, 0.34, 0.08, 0.02), LACK, 0, 1.38, -2.42);
    // zusammengerollte Plane hinter der Kabine, davor ein Bügel als Schutz
    g.add(cyl(0.17, 0.17, 2.0, 7), PLANE, 0, 1.98, 0.28, 0, 0, PI / 2);
    g.add(cyl(0.06, 0.06, 0.9, 6), DARK, 0.92, 1.75, 0.5); g.add(box(0.28, 0.36, 0.7, 0.04), DARK, -0.8, 0.74, 0.15);
    r.lkw = g.build(0.3);
  }

  // ---- Mörserwagen: Pritschenwagen, hinten Drehkranz mit Bodenplatte und Zweibein (Rohr extra)
  {
    const g = new Geo();
    g.add(box(1.0, 0.24, 3.7, 0.05), DARK, 0, 0.62, -0.05);
    g.add(box(1.6, 0.42, 0.95, 0.1, 0.92, 0.94), LACK, 0, 0.94, 1.42); g.add(box(1.55, 0.86, 0.95, 0.12, 0.86, 0.8), LACK, 0, 1.2, 0.58);
    g.add(box(1.3, 0.36, 0.05, 0), KANZEL, 0, 1.38, 1.0, -0.32); for (const s of [-1, 1]) g.add(box(0.05, 0.3, 0.5, 0), KANZEL, s * 0.73, 1.38, 0.56, 0, 0, s * 0.1);
    g.add(box(1.0, 0.05, 0.56, 0), TEAM, 0, 1.65, 0.55); g.add(box(1.2, 0.2, 0.06, 0), DARK, 0, 0.86, 1.92);
    // Pritsche mit Bordwänden, Boden, Munition
    g.add(box(1.8, 0.1, 2.15, 0.02), HOLZ, 0, 0.86, -1.02);
    for (const s of [-1, 1]) {
      g.add(box(0.08, 0.34, 2.15, 0.02), LACK, s * 0.88, 1.06, -1.02); g.add(box(0.12, 0.08, 2.18, 0), TEAM, s * 0.89, 1.25, -1.02);
      g.add(box(0.36, 0.1, 0.9, 0.03), LACK2, s * 0.78, 0.92, 1.3); g.add(box(0.16, 0.13, 0.05, 0), SCHEIN, s * 0.55, 1.0, 1.91);
    }
    g.add(box(1.8, 0.34, 0.08, 0.02), LACK, 0, 1.06, 0.06);
    g.add(cyl(0.62, 0.66, 0.1, 12), STAHL, 0, 0.95, -1.05); g.add(box(0.3, 0.16, 0.3, 0.03), DARK, 0, 1.05, -1.05);
    for (let i = 0; i < 3; i++) { g.add(cyl(0.09, 0.09, 0.34, 6), { ...LACK2, c: '#6d7440' }, -0.62, 1.08, -0.3 - i * 0.24); g.add(cyl(0, 0.09, 0.14, 6), { c: '#d5a53a', metal: 0.1 }, -0.62, 1.32, -0.3 - i * 0.24); }
    g.add(box(0.36, 0.28, 0.5, 0.02), HOLZ, 0.6, 1.05, -0.3);
    crew(g, 0.6, 0.92, -1.75, 0.3);
    g.beam(DARK, -0.66, 1.4, 0.2, -0.78, 2.7, 0.05, 0.022, 0.01, 3);
    r.moerser = g.build(0.3);
  }

  // ---- Geleitwagen: flacher Radpanzer mit Keilbug, vier Achsen (Räder, Turm und Rohr extra)
  {
    const g = new Geo();
    g.add(box(1.36, 0.5, 4.1, 0.08), DARK, 0, 0.66, -0.05);
    g.add(box(1.95, 0.56, 3.35, 0.1, 0.9, 0.97), LACK, 0, 1.12, -0.4); g.add(box(1.72, 0.22, 2.5, 0.06, 0.86, 0.92), LACK, 0, 1.47, -0.62);
    // Keilbug: lange schräge Platte oben, kurze unten
    g.add(box(1.8, 0.14, 1.5, 0.03, 0.97), LACK, 0, 1.13, 1.62, 0.36); g.add(box(1.7, 0.12, 0.8, 0.03), LACK2, 0, 0.72, 2.0, -0.62); g.add(box(1.5, 0.34, 1.0, 0), LACK2, 0, 0.86, 1.5);
    g.add(box(1.0, 0.03, 0.86, 0), TEAM, 0, 1.22, 1.6, 0.36);
    for (const s of [-1, 1]) {
      g.add(box(0.06, 0.2, 0.36, 0), KANZEL, s * 0.48, 1.42, 0.98, 0.5); g.add(box(0.05, 0.16, 2.9, 0), TEAM, s * 0.975, 1.18, -0.45);
      g.add(box(0.44, 0.07, 3.9, 0.02), LACK2, s * 0.94, 0.98, 0); // Radkästen
      g.add(box(0.3, 0.26, 0.7, 0.03), LACK2, s * 0.78, 1.62, -1.5); g.add(box(0.16, 0.13, 0.08, 0), SCHEIN, s * 0.72, 1.0, 2.12);
      g.add(cyl(0.09, 0.09, 1.1, 6), DARK, s * 1.02, 1.36, -1.35, PI / 2);
    }
    g.add(box(1.2, 0.05, 0.8, 0), DARK, 0, 1.6, -1.45); for (let i = 0; i < 4; i++) g.add(box(1.1, 0.05, 0.07, 0), LACK2, 0, 1.64, -1.72 + i * 0.18);
    g.add(cyl(0.4, 0.4, 0.2, 10), GUMMI, 0, 1.0, -2.14, PI / 2); g.beam(DARK, 0.7, 1.6, -1.1, 0.8, 3.0, -1.4, 0.022, 0.01, 3);
    r.geleit = g.build(0.3);
    const t = new Geo(); // kleiner Turm, Drehpunkt auf dem Dach
    t.add(cyl(0.6, 0.66, 0.1, 12), DARK, 0, 0.02, 0); t.add(box(1.05, 0.46, 1.15, 0.12, 0.74, 0.76), LACK, 0, 0.3, -0.06);
    t.add(box(0.34, 0.3, 0.4, 0.05), LACK2, 0, 0.32, 0.56); t.add(box(0.5, 0.03, 0.62, 0), TEAM, 0, 0.545, -0.08);
    t.add(box(0.24, 0.24, 0.26, 0.03), LACK2, 0.3, 0.62, 0.0); t.add(box(0.16, 0.12, 0.03, 0), KANZEL, 0.3, 0.64, 0.14); t.add(box(0.8, 0.26, 0.26, 0.04), PLANE, 0, 0.32, -0.72);
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) t.beam(DARK, s * 0.46, 0.34, 0.2 + i * 0.14, s * 0.62, 0.44, 0.27 + i * 0.14, 0.05, 0.05, 5);
    r.geleitturm = t.build(0.1);
  }
  { // Propeller des Aufklärungsflugzeugs
    const p = new Geo(); // Propeller, Nabe im Ursprung, dreht um z, Radius 0.62
    p.add(ball(0.12, 6, 4), STAHL, 0, 0, 0.04); for (let i = 0; i < 4; i++) { const a = (i * PI) / 2; p.add(box(0.52, 0.13, 0.03, 0), { c: '#1c1c1a', metal: 0.1 }, Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0, 0.5, 0, a); p.add(box(0.08, 0.13, 0.035, 0), { c: '#e2b23a', metal: 0 }, Math.cos(a) * 0.58, Math.sin(a) * 0.58, 0, 0.5, 0, a); }
    r.propeller = p.build(0);
  }

  // ---- Baufahrzeug: Kettenfahrwerk, Kabine links, Drehkranz mit Baggerarm rechts hinten, Schild vorn (Ketten, Schild, Arm extra)
  {
    const g = new Geo(), SW: Mat = { c: '#1c1b19', metal: 0.05, flat: true };
    g.add(box(1.5, 0.5, 3.7, 0.08), DARK, 0, 0.62, 0); g.add(box(2.5, 0.22, 3.4, 0.05), LACK, 0, 0.98, -0.1);
    // Kabine mit großen Scheiben, gelbes Dach mit Volksfarbe und Rundumleuchte
    g.add(box(1.0, 0.62, 1.2, 0.06), WARN, -0.62, 1.38, 0.62); g.add(box(0.94, 0.62, 1.1, 0.03, 0.94, 0.92), KANZEL, -0.62, 1.95, 0.6);
    for (const x of [-1.07, -0.17]) for (const z of [0.1, 1.1]) g.beam(WARN2, x, 1.66, z, -0.62 + (x + 0.62) * 0.93, 2.28, 0.6 + (z - 0.6) * 0.92, 0.05, 0.05, 4);
    g.add(box(1.12, 0.12, 1.28, 0.04), WARN, -0.62, 2.32, 0.6); g.add(box(0.8, 0.03, 0.9, 0), TEAM, -0.62, 2.39, 0.52);
    g.add(cyl(0.11, 0.13, 0.2, 7), { c: '#ff9a1e', glow: 1, metal: 0 }, -0.95, 2.48, 1.0); g.add(box(0.2, 0.14, 0.06, 0), SCHEIN, -0.3, 2.42, 1.2);
    // Motorhaube rechts vorn, Auspuff, Haltegriffe
    g.add(box(1.0, 0.52, 1.35, 0.08, 0.92), WARN, 0.62, 1.34, 0.72); for (let i = 0; i < 4; i++) g.add(box(0.8, 0.04, 0.09, 0), SW, 0.62, 1.61, 0.34 + i * 0.2);
    g.add(cyl(0.07, 0.07, 0.8, 6), DARK, 1.0, 1.85, 0.35); g.add(cyl(0.09, 0.07, 0.12, 6), DARK, 1.0, 2.28, 0.35);
    // Drehkranz, Gegengewicht mit Warnstreifen, Werkzeugkästen in Volksfarbe
    g.add(cyl(0.62, 0.7, 0.2, 12), STAHL, 0.42, 1.17, -0.95); g.add(box(2.3, 0.62, 0.46, 0.06), WARN, 0, 1.36, -1.72);
    for (let i = 0; i < 6; i++) g.add(box(0.17, 0.64, 0.03, 0), SW, -0.95 + i * 0.38, 1.36, -1.96, 0, 0, 0.5);
    g.add(box(0.72, 0.42, 1.1, 0.04), TEAM, -0.78, 1.3, -0.78); g.add(box(0.5, 0.05, 0.9, 0), DARK, -0.78, 1.53, -0.78);
    for (const s of [-1, 1]) { g.add(box(0.05, 0.2, 2.6, 0), TEAM, s * 1.27, 0.98, -0.2); for (let i = 0; i < 3; i++) g.add(box(0.06, 0.2, 0.14, 0), i % 2 ? SW : WARN, s * 1.28, 0.98, 1.2 + i * 0.14); g.add(box(0.18, 0.14, 0.06, 0), SCHEIN, s * 0.8, 1.1, 1.62); g.beam(STAHL, s * 0.62, 0.6, 1.4, s * 0.62, 0.62, 1.8, 0.08, 0.08, 4); }
    r.bauwagen = g.build(0.3);
    const a = new Geo(); // Ausleger entlang +z, Drehpunkt im Ursprung, geknickter Kasten von 2.7 m
    a.add(cyl(0.2, 0.2, 0.56, 8), STAHL, 0, 0, 0, 0, 0, PI / 2); a.add(box(0.72, 0.42, 0.62, 0.06), WARN2, 0, -0.18, -0.1);
    a.beam(WARN, 0, 0, 0, 0, 0.4, 1.35, 0.24, 0.2, 4); a.beam(WARN, 0, 0.4, 1.35, 0, 0, 2.7, 0.2, 0.13, 4); a.add(box(0.3, 0.3, 0.3, 0.04), WARN2, 0, 0.38, 1.35);
    for (const s of [-1, 1]) { a.beam(DARK, s * 0.2, -0.12, 0.35, s * 0.2, 0.2, 1.2, 0.07, 0.07, 5); a.beam(STAHL, s * 0.2, 0.05, 0.8, s * 0.2, 0.32, 1.4, 0.04, 0.04, 5); }
    a.beam(DARK, 0, 0.62, 1.2, 0, 0.36, 2.2, 0.08, 0.08, 5); a.beam(STAHL, 0, 0.42, 2.0, 0, 0.16, 2.8, 0.045, 0.045, 5); a.add(box(0.28, 0.03, 0.7, 0), TEAM, 0, 0.5, 0.95, -0.28);
    a.add(cyl(0.14, 0.14, 0.4, 7), STAHL, 0, 0, 2.7, 0, 0, PI / 2);
    const b = new Geo(); // Stiel entlang +z mit Tieflöffel am Ende; der Löffel öffnet sich zum Fahrzeug
    b.beam(WARN, 0, 0.1, -0.3, 0, 0, 1.85, 0.17, 0.11, 4); b.beam(DARK, 0, 0.26, 0.2, 0, 0.16, 1.2, 0.06, 0.06, 5); b.beam(STAHL, 0, 0.17, 1.1, 0, 0.1, 1.9, 0.035, 0.035, 5);
    b.add(cyl(0.1, 0.1, 0.5, 6), STAHL, 0, 0, 1.9, 0, 0, PI / 2);
    const LO: Mat = { ...STAHL, c: '#55524b' };
    b.add(box(0.95, 0.08, 0.72, 0), LO, 0, 0.1, 2.3, 0.15); b.add(box(0.95, 0.72, 0.08, 0), LO, 0, -0.24, 2.62, 0.25); b.add(box(0.95, 0.08, 0.5, 0), LO, 0, -0.58, 2.36, -0.2);
    for (const s of [-1, 1]) b.add(box(0.06, 0.66, 0.62, 0), LO, s * 0.46, -0.24, 2.32); for (let i = -2; i <= 2; i++) b.add(box(0.08, 0.06, 0.24, 0), { c: '#a39d8e', metal: 0.4, flat: true }, i * 0.2, -0.62, 2.04, -0.15);
    a.merge(b, 0, 0, 2.7, 0, 0, STIEL); r.ausleger = a.build(0);
  }

  // ---- Störwagen: Dreiachser mit Koffer, zwei Teleskopmasten mit Querstrahlern (Drehantenne extra)
  {
    const g = new Geo();
    g.add(box(0.9, 0.3, 4.3, 0.05), DARK, 0, 0.72, -0.15);
    g.add(box(1.7, 1.05, 0.9, 0.12, 0.92, 0.84), LACK, 0, 1.42, 1.45); g.add(box(1.4, 0.4, 0.05, 0), KANZEL, 0, 1.62, 1.87, -0.17); for (const s of [-1, 1]) g.add(box(0.05, 0.36, 0.5, 0), KANZEL, s * 0.82, 1.6, 1.42, 0, 0, s * 0.08);
    g.add(box(1.3, 0.06, 0.6, 0), TEAM, 0, 1.96, 1.42); g.add(box(1.7, 0.3, 0.12, 0.03), DARK, 0, 0.86, 1.96);
    // Koffer mit Rippen, Lüftern und Türen
    g.add(box(1.95, 1.35, 2.85, 0.06), LACK, 0, 1.68, -0.8); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.add(box(0.06, 1.2, 0.07, 0), LACK2, s * 0.98, 1.68, -2.0 + i * 0.48);
    for (const s of [-1, 1]) { g.add(box(0.04, 0.24, 2.86, 0), TEAM, s * 1.0, 2.2, -0.8); g.add(box(0.5, 0.12, 0.9, 0.03), LACK2, s * 0.86, 1.04, 1.5); g.add(box(0.2, 0.16, 0.06, 0), SCHEIN, s * 0.6, 1.05, 1.92); }
    g.add(box(0.8, 0.12, 0.7, 0.03), LACK2, -0.4, 2.42, -0.1); g.add(cyl(0.25, 0.25, 0.05, 8), LOCH, -0.4, 2.5, -0.1);
    g.add(box(1.6, 0.03, 0.5, 0), { c: '#c79a35', metal: 0, flat: true }, 0, 2.37, -1.95);
    for (const [x, z, h] of [[-0.72, -1.6, 4.5], [0.72, 0.2, 4.0]] as const) {
      g.add(cyl(0.12, 0.14, 0.5, 6), DARK, x, 2.5, z); g.beam(STAHL, x, 2.4, z, x, 3.4, z, 0.07, 0.07, 5); g.beam(STAHL, x, 3.3, z, x, h, z, 0.045, 0.04, 5);
      for (let i = 0; i < 3; i++) { const y = h - 0.1 - i * 0.36, l = 0.5 - i * 0.06; g.beam(WAFFE, x - l, y, z, x + l, y, z, 0.03, 0.03, 4); g.beam(WAFFE, x, y, z - l, x, y, z + l, 0.03, 0.03, 4); }
      g.add(ball(0.08, 5, 3), { c: '#c08cff', glow: 1, metal: 0 }, x, h + 0.06, z);
    }
    r.stoerer = g.build(0.3);
    const a = new Geo(); // Drehantenne: gewölbtes Gitter auf Sockel
    a.add(cyl(0.14, 0.2, 0.3, 7), DARK, 0, 0.15, 0); for (let i = -3; i <= 3; i++) a.add(box(0.2, 0.62, 0.05, 0), i % 2 ? STAHL : { c: '#cfd3d6', metal: 0.3, flat: true }, i * 0.19, 0.62, Math.abs(i) * Math.abs(i) * 0.035, -0.12, -i * 0.2, 0);
    a.beam(DARK, 0, 0.3, 0, 0, 0.62, 0.62, 0.03, 0.03, 4); a.add(box(0.14, 0.14, 0.16, 0), { c: '#c08cff', glow: 0.7, metal: 0 }, 0, 0.64, 0.64);
    r.stoerant = a.build(0);
  }

  // ---- Rüstwagen: Fahrgestell des Störwagens, Koffer mit offener Werkbank, Leuchte (Kran und Räder extra)
  {
    const g = new Geo(), OR: Mat = { c: '#ffa02a', glow: 1, metal: 0 };
    g.add(box(0.9, 0.3, 4.3, 0.05), DARK, 0, 0.72, -0.15);
    g.add(box(1.7, 1.0, 0.95, 0.12, 0.92, 0.84), LACK, 0, 1.4, 1.42); g.add(box(1.4, 0.4, 0.05, 0), KANZEL, 0, 1.6, 1.86, -0.17); for (const s of [-1, 1]) g.add(box(0.05, 0.36, 0.5, 0), KANZEL, s * 0.82, 1.58, 1.4, 0, 0, s * 0.08);
    g.add(box(1.3, 0.06, 0.6, 0), TEAM, 0, 1.93, 1.4); g.add(box(1.8, 0.26, 0.14, 0.03), WARN, 0, 0.84, 1.96); for (let i = 0; i < 4; i++) g.add(box(0.16, 0.27, 0.03, 0), WAFFE, -0.66 + i * 0.44, 0.84, 2.03, 0, 0, 0.5);
    // Koffer: niedriger als beim Störwagen, Seitenklappe offen, darunter Werkbank mit Werkzeug
    g.add(box(1.9, 1.05, 1.75, 0.05), LACK, 0, 1.52, -0.12); g.add(box(1.96, 0.1, 1.82, 0), WARN, 0, 2.08, -0.12); g.add(box(0.9, 0.03, 1.1, 0), TEAM, 0, 2.15, -0.12);
    for (const s of [-1, 1]) {
      g.add(box(0.03, 0.62, 1.3, 0), LOCH, s * 0.96, 1.56, -0.12); g.add(box(0.62, 0.05, 1.3, 0), LACK2, s * 1.24, 1.98, -0.12, 0, 0, s * 0.3); g.add(box(0.22, 0.05, 1.3, 0), HOLZ, s * 1.04, 1.26, -0.12);
      for (let i = 0; i < 4; i++) g.add(box(0.08, 0.16 + (i % 2) * 0.1, 0.1, 0), i % 2 ? STAHL : { c: '#b8442c', metal: 0.1, flat: true }, s * 1.02, 1.38, -0.58 + i * 0.32);
      g.add(box(0.5, 0.12, 0.9, 0.03), LACK2, s * 0.86, 1.04, 1.45); g.add(box(0.2, 0.16, 0.06, 0), SCHEIN, s * 0.6, 1.05, 1.92);
    }
    // Ladefläche hinten: Ersatzrad, Kettenrolle, Gasflaschen
    g.add(box(1.8, 0.12, 1.4, 0.02), DARK, 0, 1.02, -1.68); g.add(box(1.84, 0.26, 0.08, 0), LACK, 0, 1.18, -2.34);
    g.add(cyl(0.36, 0.36, 0.2, 10), GUMMI, -0.6, 1.2, -1.95); for (let i = 0; i < 2; i++) g.add(cyl(0.12, 0.12, 0.8, 7), i ? { c: '#3f6f9a', metal: 0.2 } : { c: '#a83a22', metal: 0.2 }, 0.62 + i * 0.22 - 0.1, 1.48, -1.18);
    g.add(cyl(0.12, 0.14, 0.18, 7), OR, 0, 2.05, 1.62); g.add(cyl(0.3, 0.34, 0.24, 9), STAHL, 0, 1.18, -1.6);
    r.werkstatt = g.build(0.3);
    const k = new Geo(); // Kran, Drehpunkt auf der Ladefläche, Ausleger nach hinten (-z)
    k.beam(WARN, 0, 0, 0, 0, 1.25, 0, 0.13, 0.11, 6); k.add(box(0.3, 0.3, 0.34, 0.03), WARN2, 0, 1.25, 0); k.beam(WARN, 0, 1.25, 0, 0, 1.95, -1.7, 0.12, 0.07, 4); k.beam(STAHL, 0, 0.55, -0.1, 0, 1.45, -0.85, 0.05, 0.05, 5);
    k.beam(WAFFE, 0, 1.93, -1.66, 0, 1.0, -1.66, 0.02, 0.02, 3); k.add(box(0.12, 0.2, 0.1, 0), STAHL, 0, 0.92, -1.66); k.add(box(0.14, 0.03, 0.7, 0), TEAM, 0, 1.76, -0.9, 0.39);
    r.kran = k.build(0);
  }

  // ---- Jagdpanzer: niedrige Kasematte ohne Turm, Blende vorn, Tarnnetz mit Zweigen (Ketten und Rohr extra)
  {
    const g = new Geo(), rnd = rng(43);
    g.add(box(1.75, 0.58, 3.8, 0.1), LACK2, 0, 0.6, 0); g.add(box(2.6, 0.16, 3.7, 0.04), LACK, 0, 0.9, -0.12);
    g.add(box(2.45, 0.62, 2.5, 0.08, 0.68, 0.72), LACK, 0, 1.26, 0.1); g.add(box(1.9, 0.12, 1.3, 0.03), LACK, 0, 0.94, 1.52, 0.4);
    g.add(box(0.8, 0.46, 0.4, 0.12, 0.8, 0.8), LACK2, 0, 1.18, 1.16); g.add(cyl(0.2, 0.26, 0.3, 9), DARK, 0, 1.2, 1.4, PI / 2);
    g.add(box(1.5, 0.06, 0.9, 0.02), DARK, 0, 1.02, -1.5); for (let i = 0; i < 4; i++) g.add(box(1.4, 0.05, 0.08, 0), LACK2, 0, 1.06, -1.8 + i * 0.2);
    g.add(cyl(0.24, 0.26, 0.1, 8), LACK2, 0.42, 1.6, -0.1); g.add(box(0.3, 0.14, 0.1, 0), KANZEL, -0.4, 1.62, 0.3);
    for (const s of [-1, 1]) { g.add(box(0.05, 0.3, 3.2, 0.02), LACK, s * 1.32, 0.78, -0.1); g.add(box(0.04, 0.16, 0.9, 0), TEAM, s * 1.355, 0.8, 0.8); g.add(box(0.15, 0.12, 0.07, 0), SCHEIN, s * 0.8, 0.98, 1.5); }
    g.add(box(0.8, 0.02, 0.4, 0), TEAM, 0, 1.585, -0.42);
    for (let i = 0; i < 18; i++) { const x = (rnd() - 0.5) * 2.2, z = -0.85 + rnd() * 1.4; g.add(box(0.34 + rnd() * 0.24, 0.05, 0.3 + rnd() * 0.2, 0), i % 2 ? NETZ : NETZ2, x, 1.62 - Math.max(Math.abs(x) - 0.78, 0) * 1.5, z, (rnd() - 0.5) * 0.16, 0, Math.abs(x) > 0.78 ? -Math.sign(x) * 0.98 : (rnd() - 0.5) * 0.16); }
    for (let i = 0; i < 8; i++) { const q = i % 2 ? 1 : -1, z = -0.8 + i * 0.2, y = 1.45 + rnd() * 0.1; for (let k = 0; k < 3; k++) g.add(cyl(0, 0.07, 0.42, 3), k % 2 ? NETZ : { ...NETZ2, c: '#59633a' }, q * (0.92 + k * 0.05), y + k * 0.05, z + (k - 1) * 0.09, (k - 1) * 0.6, i, -q * (0.5 + k * 0.2)); } // Zweige
    r.jaeger = g.build(0.3);
  }

  // ---- Sprengkarren: flacher Kettenkarren, Fässer und Sprengpakete unter Spanngurten (Ketten extra)
  {
    const g = new Geo(), ROT: Mat = { c: '#a83420', metal: 0.12 }, GURT: Mat = { c: '#e0b04a', metal: 0, flat: true };
    g.add(box(1.1, 0.36, 2.7, 0.06), LACK2, 0, 0.5, 0); g.add(box(1.9, 0.12, 2.5, 0.03), LACK, 0, 0.72, -0.05); g.add(box(1.5, 0.4, 0.1, 0.02), STAHL, 0, 0.62, 1.42, -0.35);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { g.add(cyl(0.29, 0.29, 0.78, 9), ROT, s * 0.33, 1.17, 0.68 - i * 0.62); g.add(cyl(0.3, 0.3, 0.07, 9), WAFFE, s * 0.33, 1.3, 0.68 - i * 0.62); }
    for (let i = 0; i < 2; i++) g.add(box(1.36, 0.06, 0.1, 0), GURT, 0, 1.585, 0.36 - i * 0.62);
    for (const s of [-1, 1]) { g.add(box(0.05, 0.84, 0.1, 0), GURT, s * 0.67, 1.18, 0.36); g.add(box(0.05, 0.84, 0.1, 0), GURT, s * 0.67, 1.18, -0.26); g.add(box(0.05, 0.14, 1.9, 0), TEAM, s * 0.96, 0.74, -0.05); }
    g.add(box(1.0, 0.42, 0.4, 0.04), LACK, 0, 0.98, -1.06); g.add(box(0.7, 0.03, 0.3, 0), TEAM, 0, 1.2, -1.06); g.beam(STAHL, -0.4, 1.1, -1.1, -0.44, 2.3, -1.2, 0.022, 0.01, 3);
    g.beam(STAHL, 0.36, 1.15, -1.06, 0.36, 1.75, -1.06, 0.035, 0.035, 4); g.add(ball(0.12, 7, 5), { c: '#ff3a1a', glow: 1, metal: 0 }, 0.36, 1.82, -1.06);
    g.beam(WAFFE, 0.3, 1.1, -0.85, 0.1, 1.62, -0.5, 0.025, 0.025, 3);
    r.sprenger = g.build(0.25);
  }

  // ---- Spähdrohne: schmaler Rumpf, langer gerader Flügel, V-Leitwerk, Kamerakugel (Propeller am Heck extra)
  {
    const g = new Geo(), W: Mat = { c: '#c9ccc8', metal: 0.12, flat: true, lack: true };
    g.add(box(0.42, 0.42, 1.7, 0.12, 0.8, 0.94), W, 0, 0.6, 0.1); g.add(ball(0.25, 8, 5), W, 0, 0.62, 0.98, 0, 0, 0, 0.9, 0.9, 1.5); g.add(box(4.3, 0.07, 0.46, 0.02), W, 0, 0.82, 0.12);
    for (const s of [-1, 1]) { g.add(box(0.62, 0.08, 0.48, 0), TEAM, s * 1.85, 0.822, 0.12); g.add(box(0.06, 0.24, 0.42, 0), W, s * 2.15, 0.9, 0.12); g.add(box(0.74, 0.05, 0.4, 0), TEAM, s * 0.3, 0.88, -0.86, 0, 0, s * 0.75); }
    g.add(ball(0.17, 8, 5), WAFFE, 0, 0.32, 0.62); g.add(box(0.12, 0.1, 0.05, 0), { c: '#d04a3a', glow: 0.7, metal: 0 }, 0, 0.32, 0.78); g.beam(STAHL, 0, 0.8, -0.2, 0, 1.12, -0.3, 0.02, 0.01, 3);
    r.drohne = g.build(0);
  }

  // ---- Aufklärungsflugzeug: Hochdecker mit Doppelrumpf, Spannweite 7 m (Propeller am Heck extra)
  {
    const g = new Geo(), W: Mat = { c: '#d4d3c6', metal: 0.12, flat: true, lack: true };
    g.add(box(0.8, 0.8, 2.6, 0.2, 0.8, 0.9), W, 0, 0, 0.5); g.add(box(0.62, 0.36, 0.7, 0.1, 0.8, 0.7), KANZEL, 0, 0.4, 1.2); g.add(cyl(0.16, 0.38, 0.5, 8), W, 0, -0.02, 1.98, PI / 2);
    g.add(box(7.0, 0.12, 1.1, 0.05), W, 0, 0.46, 0.3); for (const s of [-1, 1]) {
      g.add(box(0.8, 0.14, 1.14, 0.03), TEAM, s * 3.0, 0.465, 0.3); g.beam(W, s * 0.95, 0.4, 0.4, s * 0.95, 0.42, -2.7, 0.13, 0.07, 6); g.add(box(0.08, 0.8, 0.6, 0.02), TEAM, s * 0.95, 0.75, -2.7);
      g.beam(STAHL, s * 0.36, -0.2, 0.4, s * 1.7, 0.42, 0.4, 0.035, 0.035, 4);
    }
    g.add(box(1.95, 0.08, 0.55, 0.02), W, 0, 1.08, -2.72); g.add(ball(0.22, 8, 5), LOCH, 0, -0.44, 1.2);
    r.flieger = g.build(0);
  }
  // ---- Flugabwehrpanzer: kurze Wanne (Ketten extra), breiter Turm mit Suchradar (Drehantenne und Rohre extra)
  {
    const g = new Geo();
    g.add(box(1.55, 0.6, 3.5, 0.12), LACK2, 0, 0.62, 0); g.add(box(2.3, 0.28, 3.0, 0.07, 0.96, 0.97), LACK, 0, 0.98, -0.2); g.add(box(1.6, 0.12, 1.2, 0.03), LACK, 0, 0.9, 1.42, 0.45);
    for (const s of [-1, 1]) { g.add(box(0.06, 0.34, 2.8, 0.02), LACK, s * 1.2, 0.82, -0.15); g.add(box(0.05, 0.16, 1.6, 0), TEAM, s * 1.24, 0.9, -0.3); g.add(box(0.16, 0.14, 0.08, 0), SCHEIN, s * 0.66, 1.0, 1.3); }
    g.add(box(1.3, 0.05, 0.7, 0), DARK, 0, 1.14, -1.4); g.add(box(0.5, 0.1, 0.36, 0.03), DARK, 0.4, 1.12, 0.95);
    r.flak = g.build(0.3);
    const t = new Geo();
    t.add(cyl(0.78, 0.84, 0.12, 12), DARK, 0, 0.04, 0); t.add(box(1.15, 0.7, 1.7, 0.1, 0.86, 0.86), LACK, 0, 0.44, -0.2); t.add(box(0.8, 0.03, 0.9, 0), TEAM, 0, 0.81, -0.1);
    for (const s of [-1, 1]) { t.add(box(0.42, 0.5, 1.15, 0.05), LACK2, s * 0.82, 0.5, 0.1); t.add(box(0.44, 0.1, 0.6, 0), DARK, s * 0.82, 0.78, 0.0); }
    t.add(cyl(0.26, 0.26, 0.14, 10), LACK2, 0, 0.62, 0.78, PI / 2); t.add(cyl(0.2, 0.2, 0.03, 10), SCHEIN, 0, 0.62, 0.86, PI / 2);
    t.beam(DARK, 0, 0.8, -0.75, 0, 1.3, -0.75, 0.07, 0.06, 6);
    r.flakturm = t.build(0.1);
  }

  // ---- Kampfhubschrauber: schmaler Rumpf, zwei Kanzeln hintereinander, Stummelflügel (Rotoren extra). Ursprung unter dem Rumpf
  {
    const g = new Geo();
    g.add(box(1.0, 1.15, 2.7, 0.22, 0.84, 0.9), LACK, 0, 0.95, 0.35); g.add(box(0.86, 0.5, 1.1, 0.16, 0.7, 0.6), LACK, 0, 0.72, 1.95);
    g.add(box(0.72, 0.46, 0.8, 0.12, 0.74, 0.62), KANZEL, 0, 1.22, 1.72, 0.18); g.add(box(0.78, 0.5, 0.8, 0.12, 0.74, 0.74), KANZEL, 0, 1.6, 0.98, 0.1);
    g.add(box(0.9, 0.56, 1.5, 0.12, 0.8, 0.86), LACK2, 0, 1.72, -0.2); g.add(cyl(0.12, 0.2, 0.5, 8), DARK, 0, 2.1, 0.0);
    g.beam(LACK, 0, 1.2, -0.8, 0, 1.42, -3.7, 0.36, 0.14, 7); g.add(box(0.1, 1.15, 0.62, 0.03, 1, 0.7), TEAM, 0, 1.92, -3.75, -0.28); g.add(box(1.5, 0.07, 0.42, 0.02), LACK, 0, 1.36, -3.2);
    g.add(box(0.06, 0.24, 1.4, 0), TEAM, 0.3, 1.32, -1.9, 0, 0.09); g.add(box(0.06, 0.24, 1.4, 0), TEAM, -0.3, 1.32, -1.9, 0, -0.09);
    for (const s of [-1, 1]) {
      g.add(cyl(0.22, 0.24, 1.1, 9), LACK2, s * 0.56, 1.72, -0.3, PI / 2); g.add(cyl(0.17, 0.17, 0.04, 9), LOCH, s * 0.56, 1.72, 0.27, PI / 2); g.add(cyl(0.16, 0.16, 0.04, 9), LOCH, s * 0.56, 1.72, -0.87, PI / 2);
      g.add(box(1.1, 0.09, 0.62, 0.03), LACK, s * 0.95, 0.98, 0.05); g.add(box(0.34, 0.1, 0.64, 0.02), TEAM, s * 1.28, 0.99, 0.05);
      g.add(cyl(0.2, 0.2, 1.05, 9), LACK2, s * 1.0, 0.72, 0.12, PI / 2); g.add(cyl(0.16, 0.16, 0.03, 9), LOCH, s * 1.0, 0.72, 0.66, PI / 2); g.beam(DARK, s * 1.42, 0.86, -0.4, s * 1.42, 0.86, 0.65, 0.07, 0.05, 6);
      g.beam(DARK, s * 0.45, 0.5, 0.7, s * 0.72, 0.12, 0.7, 0.05, 0.05, 5); g.beam(DARK, s * 0.45, 0.5, -0.6, s * 0.72, 0.12, -0.6, 0.05, 0.05, 5); g.beam(DARK, s * 0.72, 0.08, -1.0, s * 0.72, 0.08, 1.2, 0.05, 0.05, 5);
    }
    g.add(ball(0.2, 8, 5), DARK, 0, 0.46, 2.2); g.beam(WAFFE, 0, 0.38, 2.2, 0, 0.34, 2.9, 0.05, 0.05, 5);
    r.heli = g.build(0);
    const b = new Geo(); // Rotor, dreht um y: vier Blätter mit hellen Spitzen
    b.add(cyl(0.16, 0.2, 0.18, 8), STAHL, 0, 0, 0);
    for (let i = 0; i < 4; i++) { const a = (i * PI) / 2, s = Math.sin(a), c = Math.cos(a); b.add(box(0.22, 0.035, 2.5, 0), { c: '#23231f', metal: 0.1 }, s * 1.35, 0.03, c * 1.35, 0, a, 0.08); b.add(box(0.225, 0.037, 0.24, 0), { c: '#d8b23c', metal: 0 }, s * 2.45, 0.03, c * 2.45, 0, a, 0.08); }
    r.rotor = b.build(0);
  }

  // ---- Jagdbomber: Keilflügel, zwei Leitwerke, Lufteinläufe; Bug zeigt nach +z
  {
    const g = new Geo();
    const fl = (m: Mat, pts: [number, number][], y: number, d: number): void => { // flache Platte aus einem Umriss (x, z)
      const sh = new THREE.Shape(); pts.forEach(([x, z], i) => (i ? sh.lineTo(x, z) : sh.moveTo(x, z))); sh.closePath();
      const q = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); q.rotateX(PI / 2); q.deleteAttribute('uv'); g.add(q, m, 0, y, 0);
    };
    g.add(box(0.62, 0.56, 3.1, 0.18, 0.8, 0.95), LACK, 0, 0.98, -0.3); g.add(cyl(0.02, 0.29, 1.5, 9), LACK, 0, 0.95, 1.95, PI / 2); g.beam(STAHL, 0, 0.95, 2.6, 0, 0.95, 3.0, 0.02, 0.01, 4);
    g.add(box(0.42, 0.36, 1.15, 0.14, 0.7, 0.66), KANZEL, 0, 1.3, 0.85); g.add(box(0.3, 0.26, 1.7, 0.08, 0.7, 0.9), LACK, 0, 1.24, -0.6);
    for (const s of [-1, 1]) {
      g.add(box(0.34, 0.44, 1.9, 0.06), LACK2, s * 0.44, 0.92, -0.35); g.add(box(0.26, 0.34, 0.04, 0), LOCH, s * 0.45, 0.92, 0.62);
      fl(LACK, s > 0 ? [[0.4, 0.75], [2.15, -0.95], [2.15, -1.35], [0.4, -1.45]] : [[-0.4, 0.75], [-0.4, -1.45], [-2.15, -1.35], [-2.15, -0.95]], 1.02, 0.09);
      fl(TEAM, s > 0 ? [[1.72, -0.53], [2.17, -0.97], [2.17, -1.36], [1.72, -1.38]] : [[-1.72, -0.53], [-1.72, -1.38], [-2.17, -1.36], [-2.17, -0.97]], 1.035, 0.12);
      fl(LACK2, s > 0 ? [[0.3, -1.6], [1.05, -2.15], [1.05, -2.45], [0.3, -2.4]] : [[-0.3, -1.6], [-0.3, -2.4], [-1.05, -2.45], [-1.05, -2.15]], 0.98, 0.07);
      g.add(box(0.07, 0.85, 0.75, 0.02, 1, 0.6), TEAM, s * 0.42, 1.52, -1.65, -0.3, 0, -s * 0.2);
      g.add(cyl(0.2, 0.17, 0.5, 9), DARK, s * 0.24, 0.96, -2.0, PI / 2); g.add(cyl(0.15, 0.15, 0.04, 9), { c: '#ff9b3d', glow: 0.8, metal: 0 }, s * 0.24, 0.96, -2.25, PI / 2);
      g.beam(DARK, s * 0.4, 0.75, -0.7, s * 0.55, 0.2, -0.7, 0.05, 0.04, 5); g.add(cyl(0.17, 0.17, 0.12, 8), GUMMI, s * 0.57, 0.18, -0.7, 0, 0, PI / 2);
    }
    g.beam(DARK, 0, 0.75, 1.3, 0, 0.2, 1.4, 0.05, 0.04, 5); g.add(cyl(0.15, 0.15, 0.1, 8), GUMMI, 0, 0.16, 1.4, 0, 0, PI / 2);
    r.jet = g.build(0);
    const b = new Geo(); // schwere Rakete unter dem Flügel
    b.add(cyl(0.1, 0.1, 1.1, 7), { c: '#d9d5c6', metal: 0.1 }, 0, 0, 0, PI / 2); b.add(cyl(0, 0.1, 0.3, 7), { c: '#c9482f', metal: 0.1 }, 0, 0, 0.7, PI / 2); for (let i = 0; i < 2; i++) b.add(box(0.42, 0.02, 0.2, 0), DARK, 0, 0, -0.42, 0, 0, (i * PI) / 2);
    r.bombe = b.build(0);
  }
  { // Versorgungskiste mit Gurten, Kantenlänge 1
    const g = new Geo(); g.add(box(1, 0.72, 0.8, 0.04), HOLZ, 0, 0.36, 0); for (const x of [-0.28, 0.28]) g.add(box(0.12, 0.76, 0.84, 0), TEAM, x, 0.37, 0); g.add(box(0.36, 0.03, 0.4, 0), { c: '#8fd070', glow: 0.3, metal: 0, flat: true }, 0, 0.75, 0);
    r.kiste = g.build(0.2);
  }

  // ---- Ausbaustufen, für alle Völker gleich, damit man sie auf einen Blick erkennt
  {
    const PL: Mat = { c: '#4a4f45', metal: 0.25, flat: true, lack: true }, HELL: Mat = { c: '#ffd98a', team: 0.5, glow: 0.9, metal: 0, flat: true }, BT: Mat = { c: '#a49b89', metal: 0.03, flat: true, lack: true };
    const z = new Geo(); // Zusatzpanzerung: Kacheln an den Seiten und am Bug, Einheitsmaß wie die Anbauteile
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) z.add(box(0.07, 0.3, 0.165, 0.01), PL, s * 0.57, 0.2, -0.38 + i * 0.19);
    for (let i = 0; i < 4; i++) z.add(box(0.22, 0.24, 0.045, 0.01), PL, -0.36 + i * 0.24, 0.24, 0.53, -0.4);
    r.zusatz = z.build(0.1);
    const a = new Geo(); a.add(box(0.3, 0.06, 0.12, 0), LOCH, 0, 0, 0); a.add(box(0.24, 0.07, 0.07, 0), HELL, 0, 0.012, 0); // ein Leuchtstrich je Stufe
    r.abzeichen = a.build(0);
    const m = new Geo(); m.add(cyl(0.03, 0.05, 2.0, 5), STAHL, 0, 1, 0); m.add(box(0.5, 0.03, 0.03, 0), STAHL, 0, 1.5, 0); m.add(box(0.3, 0.03, 0.03, 0), STAHL, 0, 1.75, 0); m.add(ball(0.08, 6, 4), HELL, 0, 2.05, 0); // Stufe 4: Funkmast mit Licht
    r.antenne = m.build(0);
    const b = new Geo(); // Betonwände an den Ecken der Bodenplatte, Einheitsmaß wie der Zierrat
    for (const [x, q] of [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const) { b.add(box(0.2, 0.75, 0.05, 0.01, 1, 0.5), BT, x * 0.46, 0.78, q * 0.545); b.add(box(0.05, 0.75, 0.2, 0.01, 0.5, 1), BT, x * 0.545, 0.78, q * 0.46); }
    r.schutz = b.build(0.2);
  }

  // ---- Anbauteile je Fraktion, Einheitsmaß: Breite 1 (±0.5), Länge 1 (±0.5), y in Metern
  {
    const g = new Geo(), rnd = rng(9); // Varnholt: verschweißte Platten, Kettenglieder, Rostflecken
    const RO: Mat[] = [{ c: '#6d4a35', metal: 0.12, flat: true }, { c: '#5a5850', metal: 0.2, flat: true }, { c: '#7b5a3c', metal: 0.1, flat: true }];
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.add(box(0.035, 0.5 + rnd() * 0.14, 0.205, 0), RO[i % 3]!, s * 0.52, 0.12 + rnd() * 0.06, -0.36 + i * 0.225, 0, 0, s * 0.1);
    for (let i = 0; i < 3; i++) g.add(box(0.27, 0.34, 0.025, 0), RO[(i + 1) % 3]!, -0.29 + i * 0.29, 0.12 + (i % 2) * 0.05, 0.505, -0.3);
    g.add(box(0.94, 0.09, 0.03, 0), GUMMI, 0, -0.12, 0.515);
    r.panzerung = g.build(0);
    const f = new Geo(); // Thalvor: glatte Seitenschürzen mit Leuchtband, Stoßfänger mit Keil
    const FL: Mat = { c: '#4b525c', team: 0.18, metal: 0.2, flat: true };
    for (const s of [-1, 1]) {
      f.add(box(0.06, 0.52, 0.94, 0.02, 0.7, 0.97), FL, s * 0.53, 0.06, -0.01); f.add(box(0.03, 0.07, 0.86, 0), TEAM, s * 0.56, 0.17, -0.01);
      f.add(box(0.05, 0.08, 0.2, 0), { c: '#b48cff', team: 0.6, glow: 0.8, metal: 0 }, s * 0.565, -0.02, 0.32);
    }
    f.add(box(0.98, 0.26, 0.05, 0), FL, 0, 0.02, 0.53, -0.35); f.add(box(0.98, 0.05, 0.03, 0), TEAM, 0, 0.16, 0.52);
    r.verkleidung = f.build(0);
  }
}
