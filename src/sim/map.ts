import type { GameMap, Vec2 } from '../shared/types';
import { TIDE_HIGH } from '../shared/data';
import { heightAt, tileIndex } from '../shared/terrain';
import { makeRng, type Rng } from './rng';

export const N = 64;
export const TILE = 2.5;
export const SIZE = N * TILE;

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
function makeNoise(rng: Rng, cells: number): (x: number, z: number) => number {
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

function capsuleDist(c: Capsule, x: number, z: number): number {
  const dx = c.bx - c.ax, dz = c.bz - c.az;
  const t = Math.min(Math.max(((x - c.ax) * dx + (z - c.az) * dz) / (dx * dx + dz * dz || 1), 0), 1);
  return Math.hypot(x - c.ax - dx * t, z - c.az - dz * t);
}

const R2 = Math.SQRT1_2;
/** u = Achse von Basis 0 zu Basis 1, v = quer dazu, Ursprung Kartenmitte */
export const uv = (u: number, v: number): Vec2 => ({ x: SIZE / 2 + (u + v) * R2, z: SIZE / 2 + (v - u) * R2 });
const mirror = (p: Vec2): Vec2 => ({ x: SIZE - p.x, z: SIZE - p.z });

function attempt(seed: number): World0 | null {
  const rng = makeRng(seed);
  const m = N + 1;
  const start0: Vec2 = { x: 31.25, z: SIZE - 31.25 };
  const flip = rng() < 0.5; // welche Flanke das sichere und das nahe Feld bekommt

  // --- Felsrücken (immer paarweise gespiegelt) ---
  const caps: Capsule[] = [];
  const addPair = (cu: number, cv: number, len: number, ang: number, r: number, h: number): void => {
    const du = Math.cos(ang) * len / 2, dv = Math.sin(ang) * len / 2;
    const a = uv(cu - du, cv - dv), b = uv(cu + du, cv + dv);
    caps.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, r, h });
    const a2 = mirror(a), b2 = mirror(b);
    caps.push({ ax: a2.x, az: a2.z, bx: b2.x, bz: b2.z, r, h });
  };
  const j = (a: number): number => (rng() * 2 - 1) * a;
  const s = flip ? 1 : -1;
  // Mitte: Riegel quer zur Hauptachse
  addPair(0, 0, 20 + rng() * 14, Math.PI / 2 + j(0.5), 7 + rng() * 2, 5 + rng() * 1.5);
  // Flankenrücken trennen Mittel- und Außenweg
  addPair(-8 + j(6), s * (44 + j(4)), 20 + rng() * 10, j(0.7), 6.5 + rng() * 1.5, 4.5 + rng() * 1.5);
  // Riegel vor der Basis: teilt die Ausgänge
  addPair(-30 + j(3), -s * (14 + j(4)), 12 + rng() * 6, Math.PI / 2 + j(0.5), 5.5 + rng(), 3.8 + rng());
  // kleine Klippe im Außenbereich
  addPair(-14 + j(5), -s * (70 + j(5)), 6 + rng() * 6, j(1.5), 5.5 + rng(), 4 + rng());

  // --- trockene Inseln ---
  const isles: { x: number; z: number; r: number; h: number }[] = [];
  const isle = (p: Vec2, r: number, h: number): void => { isles.push({ ...p, r, h }, { ...mirror(p), r, h }); };
  isle(uv(-20 + j(4), s * (24 + j(4))), 9 + rng() * 3, 1.7 + rng() * 0.3);
  isle(uv(j(6), s * (88 + j(4))), 14 + rng() * 4, 1.8 + rng() * 0.4);

  const n1 = makeNoise(rng, 5), n2 = makeNoise(rng, 11), n3 = makeNoise(rng, 24);
  const baseH = 2.3 + rng() * 0.3;
  const raw = (x: number, z: number): number => {
    const noise = n1(x, z) * 0.75 + n2(x, z) * 0.4 + n3(x, z) * 0.1;
    let h = -0.1 + Math.tanh(noise * 1.3) * 0.85;
    for (const i of isles) {
      const k = 1 - smooth((Math.hypot(x - i.x, z - i.z) - i.r) / 11);
      h += (i.h + noise * 0.15 - h) * k;
    }
    for (const [bx, bz] of [[start0.x, start0.z], [SIZE - start0.x, SIZE - start0.z]] as const) {
      const d = Math.pow(Math.pow(Math.abs(x - bx), 4) + Math.pow(Math.abs(z - bz), 4), 0.25);
      const k = 1 - smooth((d - 29) / 15);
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
    let r = (ridge(x, z) + ridge(SIZE - x, SIZE - z)) / 2;
    r *= 1 + rough * 0.35;
    const edge = Math.min(ix, iz, N - ix, N - iz);
    const rim = edge === 0 ? 2.6 + rough * 1.2 : edge === 1 ? 0.7 + rough * 0.3 : 0;
    ridges[i] = r;
    heights[i] = (raw(x, z) + raw(SIZE - x, SIZE - z)) / 2 + r + rim;
  }

  const blocked = new Uint8Array(N * N);
  for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
    const i = iz * m + ix;
    const a = heights[i]!, b = heights[i + 1]!, c = heights[i + m]!, d = heights[i + m + 1]!;
    const steep = Math.max(a, b, c, d) - Math.min(a, b, c, d) > 1.7;
    const rock = (ridges[i]! + ridges[i + 1]! + ridges[i + m]! + ridges[i + m + 1]!) / 4 > 1.5;
    if (steep || rock || ix === 0 || iz === 0 || ix === N - 1 || iz === N - 1) blocked[iz * N + ix] = 1;
  }
  const map: GameMap = { size: SIZE, tile: TILE, n: N, heights, blocked, rocks: [] };
  const start1 = mirror(start0);
  const t0 = tileIndex(map, start0.x, start0.z), t1 = tileIndex(map, start1.x, start1.z);

  // Wege müssen mindestens drei Kacheln breit sein: mit aufgeblasenem Fels prüfen
  const fat = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) if (blocked[i]) {
    const x = i % N, z = (i - x) / N;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, nz = z + dz;
      if (nx >= 0 && nz >= 0 && nx < N && nz < N) fat[nz * N + nx] = 1;
    }
  }
  if (!flood(fat, t0)[t1]) return null;
  // abgeschnittene Taschen auffüllen: alles Freie ist danach verbunden
  const main = flood(blocked, t0);
  for (let i = 0; i < N * N; i++) if (!main[i]) blocked[i] = 1;

  // --- Salz ---
  const salts: SaltSpot[] = [];
  const homeFields: Vec2[] = [];
  const field = (c: Vec2, count: number, amount: number, spread: number): boolean => {
    const placed: Vec2[] = [];
    for (let k = 0; k < 160 && placed.length < count; k++) {
      const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * (spread + k * 0.04);
      const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d;
      if (x < 6 || z < 6 || x > SIZE - 6 || z > SIZE - 6) continue;
      let ok = true;
      for (let dz = -1; dz <= 1 && ok; dz++) for (let dx = -1; dx <= 1; dx++) if (blocked[tileIndex(map, x + dx * TILE, z + dz * TILE)]) { ok = false; break; }
      for (const p of placed) if (Math.hypot(p.x - x, p.z - z) < 3.6) ok = false;
      if (ok) placed.push({ x, z });
    }
    if (placed.length < count) return false;
    for (const p of placed) salts.push({ ...p, amount }, { ...mirror(p), amount });
    return true;
  };
  const home = flip ? { x: start0.x - 20, z: start0.z + 3 } : { x: start0.x - 3, z: start0.z + 20 };
  homeFields.push(home, mirror(home));
  // nahes Feld am Fuß des Plateaus, auf der anderen Flanke als der Basisriegel
  const near = flip ? { x: start0.x + 52 + j(3), z: start0.z + 4 + j(5) } : { x: start0.x - 4 + j(5), z: start0.z - 52 + j(3) };
  const mid = uv(-9 + j(4), -s * (30 + j(4)));
  const outer = uv(j(6), s * (62 + j(3)));
  if (!field(home, 6, 1000, 6)) return null;
  if (!field(near, 5, 1300, 7)) return null;
  if (!field(mid, 5, 1500, 7)) return null;
  if (!field(outer, 5, 1500, 7)) return null;

  // Bauland rund um die Basis muss flutsicher sein
  let dry = 0;
  for (let i = 0; i < N * N; i++) {
    const x = (i % N + 0.5) * TILE, z = (Math.floor(i / N) + 0.5) * TILE;
    if (!blocked[i] && Math.abs(x - start0.x) < 28 && Math.abs(z - start0.z) < 28 && heightAt(map, x, z) > TIDE_HIGH + 0.2) dry++;
  }
  if (dry < 330) return null;

  for (let i = 0; i < N * N; i++) if (blocked[i]) {
    const ix = i % N, iz = (i - ix) / N, edge = ix === 0 || iz === 0 || ix === N - 1 || iz === N - 1;
    if (rng() < (edge ? 0.3 : 0.42)) {
      map.rocks.push({ x: (ix + 0.2 + rng() * 0.6) * TILE, z: (iz + 0.2 + rng() * 0.6) * TILE, r: 0.7 + rng() * 1.3, seed: Math.floor(rng() * 1e6) });
    }
  }
  return { map, starts: [start0, start1], homeFields: homeFields as [Vec2, Vec2], salts };
}

/** 4er-Nachbarschaft genügt: ohne Eckenschneiden ist sie gleichwertig zur 8er-Suche. */
export function flood(blocked: Uint8Array, from: number): Uint8Array {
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

export function generateMap(seed: number): World0 {
  for (let k = 0; k < 200; k++) {
    const w = attempt((Math.imul(seed | 0, 2654435761) + k * 7919) >>> 0);
    if (w) return w;
  }
  throw new Error('Keine gültige Karte gefunden');
}
