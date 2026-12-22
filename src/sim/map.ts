import type { GameMap, MapKind, Vec2 } from '../shared/types';
import { tileIndex } from '../shared/terrain';
import { makeRng, type Rng } from './rng';

/** Kacheln je Kante: Kampagne und kleine Gefechte, große Gefechte */
export const SMALL = 64, BIG = 96;
export const TILE = 2.5;

export interface SaltSpot { x: number; z: number; amount: number }
export interface World0 {
  map: GameMap;
  /** Basismittelpunkte: Mensch links unten, Computer rechts oben */
  starts: [Vec2, Vec2];
  /** Mittelpunkte der sicheren Salzfelder */
  homeFields: [Vec2, Vec2];
  salts: SaltSpot[];
}

const smooth = (t: number): number => { const c = t < 0 ? 0 : t > 1 ? 1 : t; return c * c * (3 - 2 * c); };

/** Glattes Wertrauschen auf einem kleinen Gitter */
function makeNoise(rng: Rng, SIZE: number, cells: number): (x: number, z: number) => number {
  const m = cells + 2;
  const g = Array.from({ length: m * m }, () => rng() * 2 - 1);
  return (x, z) => {
    const fx = (x / SIZE) * cells, fz = (z / SIZE) * cells;
    const ix = Math.min(Math.floor(fx), cells), iz = Math.min(Math.floor(fz), cells);
    const tx = smooth(fx - ix), tz = smooth(fz - iz), i = iz * m + ix;
    return (g[i]! * (1 - tx) + g[i + 1]! * tx) * (1 - tz) + (g[i + m]! * (1 - tx) + g[i + m + 1]! * tx) * tz;
  };
}

interface Capsule { ax: number; az: number; bx: number; bz: number; r: number; h: number }

function capsuleDist(c: { ax: number; az: number; bx: number; bz: number }, x: number, z: number): number {
  const dx = c.bx - c.ax, dz = c.bz - c.az;
  const t = Math.min(Math.max(((x - c.ax) * dx + (z - c.az) * dz) / (dx * dx + dz * dz || 1), 0), 1);
  return Math.hypot(x - c.ax - dx * t, z - c.az - dz * t);
}
/** Abstand eines Punkts zu einem Linienzug, zum Beispiel zur Bahnlinie */
export function lineDist(line: readonly Vec2[], x: number, z: number): number {
  let d = Infinity;
  for (let i = 1; i < line.length; i++) d = Math.min(d, capsuleDist({ ax: line[i - 1]!.x, az: line[i - 1]!.z, bx: line[i]!.x, bz: line[i]!.z }, x, z));
  return d;
}

const R2 = Math.SQRT1_2;
/** u = Achse von Basis 0 zu Basis 1, v = quer dazu, Ursprung Kartenmitte */
export const uv = (u: number, v: number, SIZE = SMALL * TILE): Vec2 => ({ x: SIZE / 2 + (u + v) * R2, z: SIZE / 2 + (v - u) * R2 });

const at = uv;
/** Abstand der beiden Gebirgszüge von der Mittelachse; dazwischen liegt das Bahntal */
export const RIDGE = 27;
/** Breite des Streifens, den die Bahnlinie frei hält */
export const RAIL_CLEAR = 2.2;

/**
 * Die Bahn läuft durch das Tal zwischen den Gebirgszügen, leicht geschwungen von einem Kartenrand zum anderen.
 * Der Linienzug ist punktsymmetrisch und endet genau auf dem Rand.
 */
function layRail(SIZE: number, lean: number, bend: number): Vec2[] {
  const L = 0.65 * SIZE, at = (v: number): Vec2 => uv(-lean * (v / L) + bend * Math.sin((v / L) * Math.PI * 2), v, SIZE);
  const mirror = (p: Vec2): Vec2 => ({ x: SIZE - p.x, z: SIZE - p.z });
  const inside = (p: Vec2): boolean => p.x >= 0 && p.z >= 0 && p.x <= SIZE && p.z <= SIZE;
  let end = SIZE * 0.5625;
  while (inside(at(end + 0.05))) end += 0.05;
  const half: Vec2[] = [];
  const parts = Math.round(SIZE * 0.1625);
  for (let k = 1; k <= parts; k++) half.push(at((end * k) / parts));
  const rim = half[parts - 1]!;
  // letzten Punkt exakt auf die Kante legen
  if (SIZE - rim.x < SIZE - rim.z) rim.x = SIZE; else rim.z = SIZE;
  return [...half.map(mirror).reverse(), { x: SIZE / 2, z: SIZE / 2 }, ...half];
}

function attempt(seed: number, kind: MapKind, N: number, rich: number | null): World0 | null {
  const rng = makeRng(seed), SIZE = N * TILE, big = N > SMALL, K = N / SMALL;
  const mirror = (p: Vec2): Vec2 => ({ x: SIZE - p.x, z: SIZE - p.z }), uv = (u: number, v: number): Vec2 => at(u, v, SIZE);
  const m = N + 1;
  // auf einer Kachelecke, damit beide Kommandozentralen spiegelgleich einrasten
  const start0: Vec2 = { x: 32.5, z: SIZE - 32.5 }, base = -(SIZE / 2 - 32.5) * Math.SQRT2;
  const flip = rng() < 0.5; // welche Flanke das sichere und das nahe Feld bekommt
  const j = (a: number): number => (rng() * 2 - 1) * a;
  const s = flip ? 1 : -1;

  const rail = layRail(SIZE, (rng() < 0.5 ? 1 : -1) * (7 + rng() * 4), j(3));

  // --- Felsrücken (immer paarweise gespiegelt) ---
  const caps: Capsule[] = [];
  const addPair = (au: number, av: number, bu: number, bv: number, r: number, h: number): void => {
    const a = uv(au, av), b = uv(bu, bv);
    caps.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, r, h });
    const a2 = mirror(a), b2 = mirror(b);
    caps.push({ ax: a2.x, az: a2.z, bx: b2.x, bz: b2.z, r, h });
  };
  // Zwei bis drei Pässe je Gebirgszug. Der mittlere liegt neben der Hauptachse, damit niemand von Basis zu Basis sieht.
  const three = rng() < 0.6;
  const passes = kind === 'schlucht'
    // versetzte Durchgänge: durch die Punktspiegelung liegen sie sich nie gegenüber
    ? [{ v: s * (11 * K + j(2)), w: 8 * (big ? 1.2 : 1) + rng() }, { v: -s * (46 * K + j(4)), w: 10 * (big ? 1.2 : 1) + rng() * 2 }].sort((a, b) => a.v - b.v)
    : big
    // große Karte: vier Pässe je Gebirgszug, ungleich verteilt
    ? [{ v: -92 + j(6), w: 11 + rng() * 2 }, { v: -36 + j(6), w: 11 + rng() * 2 }, { v: s * (13 + rng() * 5), w: 11 + rng() * 2 }, { v: 70 + j(8), w: 12 + rng() * 2 }].sort((a, b) => a.v - b.v)
    : three
    ? [{ v: -52 + j(5), w: 9 + rng() * 2 }, { v: s * (9 + rng() * 5), w: 10 + rng() * 2 }, { v: 52 + j(5), w: 9 + rng() * 2 }]
    : [{ v: -34 + j(6), w: 11 + rng() * 2 }, { v: 34 + j(6), w: 11 + rng() * 2 }];
  const phase = rng() * 6.28, RU = RIDGE * (big ? 1.45 : 1);
  const bendU = (v: number): number => -RU + 2.5 * (big ? 2 : 1) * Math.sin(v / (17 * K) + phase);
  let from = -100 * K;
  const wall = (a: number, b: number): void => {
    // in kurzen, versetzten Stücken, damit der Grat nicht wie eine Mauer wirkt
    const n = Math.max(1, Math.round((b - a) / 14));
    for (let k = 0; k < n; k++) {
      const v0 = a + ((b - a) * k) / n, v1 = a + ((b - a) * (k + 1)) / n;
      addPair(bendU(v0), v0, bendU(v1), v1, (kind === 'schlucht' ? 9 : 6) * (big ? 1.25 : 1) + rng() * 2, 5 + rng() * 2.5);
    }
  };
  const R = kind === 'schlucht' ? 10 : 7;
  if (kind === 'pfanne') {
    // statt Gebirgszügen einzelne Felsinseln: Deckung, aber keine Sperre
    addPair(-24 + j(3), s * (4 + j(2)), -28 + j(3), s * (15 + j(3)), 5.5 + rng(), 4.5 + rng());
    addPair(-31 + j(3), -s * (44 + j(4)), -26 + j(3), -s * (53 + j(4)), 5 + rng() * 1.5, 4 + rng() * 2);
    addPair(-25 + j(3), s * (40 + j(3)), -22 + j(3), s * (45 + j(3)), 4 + rng(), 4 + rng());
  } else {
    for (const p of passes) { wall(from, p.v - p.w - R * 0.7); from = p.v + p.w + R * 0.7; }
    wall(from, 100 * K);
  }
  if (big) {
    // Deckung im weiten Vorland und am Bahntal
    addPair(-70 + j(4), s * (24 + j(5)), -62 + j(4), s * (31 + j(4)), 5 + rng() * 2, 4.5 + rng() * 2);
    addPair(-66 + j(4), -s * (72 + j(6)), -60 + j(4), -s * (84 + j(5)), 5.5 + rng() * 2, 4.5 + rng() * 2);
    addPair(-13 + j(2), s * (20 + j(5)), -11 + j(2), s * (30 + j(4)), 3.6 + rng(), 3.6 + rng());
    if (kind === 'pfanne') addPair(-36 + j(5), -s * (14 + j(5)), -44 + j(4), -s * (22 + j(5)), 5.5 + rng() * 2, 4.5 + rng() * 2);
  }
  // einzelne Felsen auf der Hochebene hinter den Pässen
  addPair(-50 + j(3), -s * (48 + j(4)), -46 + j(3), -s * (54 + j(4)), 4.5 + rng(), 3.6 + rng());
  addPair(-66 + j(4), s * (62 + j(3)), -60 + j(4), s * (66 + j(3)), 5 + rng(), 4 + rng());

  // --- Salz ---
  const home = flip ? { x: start0.x - 20, z: start0.z + 3 } : { x: start0.x - 3, z: start0.z + 20 };
  // nahes Feld vor der Basis, auf der eigenen Seite der Pässe
  const near = big ? uv(base + 32 + j(2), s * (43 + j(3))) : uv(-46 + j(2), s * (37 + j(3)));
  const mid = uv(-(big ? 15 : 11) + j(2), -s * (28 * K + j(4))), outer = uv(-(big ? 15 : 11) + j(2), s * (62 * K + j(4)));
  // nur auf großen Karten: abgelegenes Feld an der anderen Flanke
  const flank = big ? uv(-50 + j(3), -s * (96 + j(4))) : null;

  /** Salzpfannen: flache, etwas eingesenkte Teller */
  const pans: { x: number; z: number; r: number; h: number }[] = [];
  const pan = (p: Vec2, r: number, h: number): void => { pans.push({ ...p, r, h }, { ...mirror(p), r, h }); };
  const wide = kind === 'pfanne' ? 5 : 0;
  pan(near, 9 + wide * 0.4, 0.9); pan(mid, 9 + wide, -0.35); pan(outer, 9 + wide, -0.35); if (flank) pan(flank, 9, 0.6);

  // --- Trockentäler: gewundene Rinnen von der Hochebene durch die Pässe zur Bahn ---
  const wadis: Capsule[] = [];
  for (const p of passes) {
    const sway = j(5);
    const pts = [uv(-RU - 25, p.v * 0.75 + sway), uv(-RU - 13, p.v + sway * 0.5), uv(-RU, p.v), uv(-15, p.v - sway * 0.6), uv(-6, p.v - sway)];
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1]!, b = pts[k]!, a2 = mirror(a), b2 = mirror(b);
      wadis.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, r: 3.5, h: 0.45 }, { ax: a2.x, az: a2.z, bx: b2.x, bz: b2.z, r: 3.5, h: 0.45 });
    }
  }

  const n1 = makeNoise(rng, SIZE, Math.round(5 * K)), n2 = makeNoise(rng, SIZE, Math.round(11 * K)), n3 = makeNoise(rng, SIZE, Math.round(24 * K));
  const baseH = 2.3 + rng() * 0.3;
  const raw = (x: number, z: number): number => {
    const noise = n1(x, z) * 0.75 + n2(x, z) * 0.4 + n3(x, z) * 0.1;
    // die Hochebene fällt von den Basen über die Pässe sanft zum Bahntal ab
    const u = Math.abs((x - z) * R2);
    let h = 0.15 + 1.55 * smooth((u - 14) / 30) + Math.tanh(noise * 1.3) * (kind === 'pfanne' ? 0.35 : 0.7);
    for (const c of wadis) h -= c.h * (1 - smooth(capsuleDist(c, x, z) / c.r)) * 0.6;
    for (const p of pans) h += (p.h + noise * 0.08 - h) * (1 - smooth((Math.hypot(x - p.x, z - p.z) - p.r) / 6));
    for (const [bx, bz] of [[start0.x, start0.z], [SIZE - start0.x, SIZE - start0.z]] as const) {
      const d = Math.pow(Math.pow(Math.abs(x - bx), 4) + Math.pow(Math.abs(z - bz), 4), 0.25);
      const k = 1 - smooth((d - 29) / 13);
      h += (baseH + noise * 0.22 - h) * k;
    }
    return h;
  };
  const ridge = (x: number, z: number): number => {
    let r = 0;
    for (const c of caps) r = Math.max(r, smooth(1.25 - capsuleDist(c, x, z) / c.r) * c.h);
    return r;
  };

  const heights = new Float32Array(m * m);
  const ridges = new Float32Array(m * m);
  for (let iz = 0; iz <= N; iz++) for (let ix = 0; ix <= N; ix++) {
    const i = iz * m + ix, o = m * m - 1 - i;
    if (o < i) { heights[i] = heights[o]!; ridges[i] = ridges[o]!; continue; }
    const x = ix * TILE, z = iz * TILE;
    const rough = (n3(x, z) + n3(SIZE - x, SIZE - z)) / 2;
    // die Bahn liegt eben und schneidet durch alles, was ihr im Weg steht
    const track = 1 - smooth((lineDist(rail, x, z) - 3.2) / 5);
    let r = (ridge(x, z) + ridge(SIZE - x, SIZE - z)) / 2;
    r *= (1 + rough * 0.35) * (1 - track);
    const edge = Math.min(ix, iz, N - ix, N - iz);
    const rim = (edge === 0 ? 2.6 + rough * 1.2 : edge === 1 ? 0.7 + rough * 0.3 : 0) * (1 - track);
    ridges[i] = r;
    const h = (raw(x, z) + raw(SIZE - x, SIZE - z)) / 2;
    heights[i] = h + (0.35 - h) * track + r + rim;
  }

  const blocked = new Uint8Array(N * N);
  for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
    const i = iz * m + ix;
    const a = heights[i]!, b = heights[i + 1]!, c = heights[i + m]!, d = heights[i + m + 1]!;
    const steep = Math.max(a, b, c, d) - Math.min(a, b, c, d) > 1.7;
    const rock = (ridges[i]! + ridges[i + 1]! + ridges[i + m]! + ridges[i + m + 1]!) / 4 > 1.5;
    if (steep || rock || ix === 0 || iz === 0 || ix === N - 1 || iz === N - 1) blocked[iz * N + ix] = 1;
  }
  const map: GameMap = { kind, size: SIZE, tile: TILE, n: N, heights, blocked, rocks: [], rail, roads: [], water: [], points: [], houses: [] };
  const start1 = mirror(start0);
  const t0 = tileIndex(map, start0.x, start0.z), t1 = tileIndex(map, start1.x, start1.z);
  for (let i = 0; i < N * N; i++) {
    const ix = i % N, iz = (i - ix) / N, edge = Math.min(ix, iz, N - 1 - ix, N - 1 - iz);
    if (edge > 0 && blocked[i] && lineDist(rail, (ix + 0.5) * TILE, (iz + 0.5) * TILE) < RAIL_CLEAR) return null;
  }

  // Wege müssen mindestens drei Kacheln breit sein: mit aufgeblasenem Fels prüfen
  const fat = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) if (blocked[i]) {
    const x = i % N, z = (i - x) / N;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, nz = z + dz;
      if (nx >= 0 && nz >= 0 && nx < N && nz < N) fat[nz * N + nx] = 1;
    }
  }
  if (!flood(fat, t0, N)[t1]) return null;
  // abgeschnittene Taschen auffüllen: alles Freie ist danach verbunden
  const main = flood(blocked, t0, N);
  for (let i = 0; i < N * N; i++) if (!main[i]) blocked[i] = 1;

  // --- Salz ---
  const salts: SaltSpot[] = [];
  const homeFields: Vec2[] = [];
  const field = (c: Vec2, count: number, amount: number, spread: number, f = rich ?? 1): boolean => {
    const placed: Vec2[] = [];
    for (let k = 0; k < 160 && placed.length < count; k++) {
      const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * (spread + k * 0.04);
      const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
      if (x < 6 || z < 6 || x > SIZE - 6 || z > SIZE - 6) continue;
      let ok = true;
      for (let dz = -1; dz <= 1 && ok; dz++) for (let dx = -1; dx <= 1; dx++) if (blocked[tileIndex(map, x + dx * TILE, z + dz * TILE)]) { ok = false; break; }
      for (const p of placed) if (Math.hypot(p.x - x, p.z - z) < 3.6) ok = false;
      if (lineDist(rail, x, z) < 5) ok = false;
      if (ok) placed.push({ x, z });
    }
    if (placed.length < count) return false;
    for (const p of placed) salts.push({ ...p, amount: Math.round(amount * f) }, { ...mirror(p), amount: Math.round(amount * f) });
    return true;
  };
  homeFields.push(home, mirror(home));
  // Anzahl und Menge je Stein: Kampagne reichlich, Gefecht kleinere Felder. Das Feld an der Basis schwankt nur halb so stark.
  const old = rich === null, wide9 = kind === 'pfanne' ? 9 : old ? 7 : 6;
  if (!field(home, old ? 6 : 5, 1000, 6, (1 + (rich ?? 1)) / 2)) return null;
  if (!field(near, old ? 5 : 4, old ? 1300 : 1000, old ? 7 : 6)) return null;
  if (!field(mid, kind === 'pfanne' ? (old ? 8 : 6) : old ? 5 : 4, old ? 1500 : 1200, wide9)) return null;
  if (!field(outer, old ? 5 : 4, old ? 1500 : 1200, old ? 7 : 6)) return null;
  if (flank && !field(flank, 4, 1200, 6)) return null;

  // rund um die Basis muss genug ebenes Bauland liegen
  let land = 0;
  for (let i = 0; i < N * N; i++) {
    const ix = i % N, iz = (i - ix) / N, k = iz * m + ix;
    if (blocked[i] || Math.abs((ix + 0.5) * TILE - start0.x) > 28 || Math.abs((iz + 0.5) * TILE - start0.z) > 28) continue;
    const h = [heights[k]!, heights[k + 1]!, heights[k + m]!, heights[k + m + 1]!];
    if (Math.max(...h) - Math.min(...h) < 0.45) land++;
  }
  if (land < 330) return null;

  for (let i = 0; i < N * N; i++) if (blocked[i]) {
    const ix = i % N, iz = (i - ix) / N, edge = ix === 0 || iz === 0 || ix === N - 1 || iz === N - 1;
    if (rng() < (edge ? 0.3 : 0.42) && lineDist(rail, (ix + 0.5) * TILE, (iz + 0.5) * TILE) > 4) {
      map.rocks.push({ x: (ix + 0.2 + rng() * 0.6) * TILE, z: (iz + 0.2 + rng() * 0.6) * TILE, r: 0.7 + rng() * 1.3, seed: Math.floor(rng() * 1e6) });
    }
  }
  return { map, starts: [start0, start1], homeFields: homeFields as [Vec2, Vec2], salts };
}

/** 4er-Nachbarschaft genügt: ohne Eckenschneiden ist sie gleichwertig zur 8er-Suche. */
export function flood(blocked: Uint8Array, from: number, N = SMALL): Uint8Array {
  const seen = new Uint8Array(N * N);
  if (blocked[from]) return seen;
  const stack = [from];
  seen[from] = 1;
  while (stack.length) {
    const t = stack.pop()!, x = t % N;
    if (x > 0 && !seen[t - 1] && !blocked[t - 1]) { seen[t - 1] = 1; stack.push(t - 1); }
    if (x < N - 1 && !seen[t + 1] && !blocked[t + 1]) { seen[t + 1] = 1; stack.push(t + 1); }
    if (t >= N && !seen[t - N] && !blocked[t - N]) { seen[t - N] = 1; stack.push(t - N); }
    if (t < N * (N - 1) && !seen[t + N] && !blocked[t + N]) { seen[t + N] = 1; stack.push(t + N); }
  }
  return seen;
}

/** n = Kacheln je Kante, rich = Faktor auf die Salzmenge im Gefecht. Ohne Angabe: Felder der Kampagne. */
export function generateMap(seed: number, kind: MapKind = 'paesse', n = SMALL, rich: number | null = null): World0 {
  for (let k = 0; k < 200; k++) {
    const w = attempt((Math.imul(seed | 0, 2654435761) + k * 7919) >>> 0, kind, n, rich);
    if (w) return w;
  }
  throw new Error('Keine gültige Karte gefunden');
}
