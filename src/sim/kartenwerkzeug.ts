import { hypot } from '../shared/mathe';
import type { GameMap, Vec2 } from '../shared/types';
import type { Rng } from './rng';

// Gemeinsame Werkzeuge der Kartenentwürfe in map.ts und karten.ts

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

export const smooth = (t: number): number => { const c = t < 0 ? 0 : t > 1 ? 1 : t; return c * c * (3 - 2 * c); };

/** Glattes Wertrauschen auf einem kleinen Gitter */
export function makeNoise(rng: Rng, SIZE: number, cells: number): (x: number, z: number) => number {
  const m = cells + 2;
  const g = Array.from({ length: m * m }, () => rng() * 2 - 1);
  return (x, z) => {
    const fx = (x / SIZE) * cells, fz = (z / SIZE) * cells;
    const ix = Math.min(Math.floor(fx), cells), iz = Math.min(Math.floor(fz), cells);
    const tx = smooth(fx - ix), tz = smooth(fz - iz), i = iz * m + ix;
    return (g[i]! * (1 - tx) + g[i + 1]! * tx) * (1 - tz) + (g[i + m]! * (1 - tx) + g[i + m + 1]! * tx) * tz;
  };
}

export interface Capsule { ax: number; az: number; bx: number; bz: number; r: number; h: number }

export function capsuleDist(c: { ax: number; az: number; bx: number; bz: number }, x: number, z: number): number {
  const dx = c.bx - c.ax, dz = c.bz - c.az;
  const t = Math.min(Math.max(((x - c.ax) * dx + (z - c.az) * dz) / (dx * dx + dz * dz || 1), 0), 1);
  return hypot(x - c.ax - dx * t, z - c.az - dz * t);
}
/** Abstand eines Punkts zu einem Linienzug, zum Beispiel zur Bahnlinie */
export function lineDist(line: readonly Vec2[], x: number, z: number): number {
  let d = Infinity;
  for (let i = 1; i < line.length; i++) d = Math.min(d, capsuleDist({ ax: line[i - 1]!.x, az: line[i - 1]!.z, bx: line[i]!.x, bz: line[i]!.z }, x, z));
  return d;
}

export const R2 = Math.SQRT1_2;
/** u = Achse von Basis 0 zu Basis 1, v = quer dazu, Ursprung Kartenmitte */
export const uv = (u: number, v: number, SIZE = SMALL * TILE): Vec2 => ({ x: SIZE / 2 + (u + v) * R2, z: SIZE / 2 + (v - u) * R2 });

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
