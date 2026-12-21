import type { GameMap } from './types';

/** Bilinear interpolierte Bodenhöhe; außerhalb wird auf den Rand geklemmt. */
export function heightAt(map: GameMap, x: number, z: number): number {
  const m = map.n + 1;
  const fx = Math.min(Math.max(x / map.tile, 0), map.n - 1e-4);
  const fz = Math.min(Math.max(z / map.tile, 0), map.n - 1e-4);
  const ix = Math.floor(fx), iz = Math.floor(fz);
  const tx = fx - ix, tz = fz - iz;
  const h = map.heights, i = iz * m + ix;
  return (h[i]! * (1 - tx) + h[i + 1]! * tx) * (1 - tz) + (h[i + m]! * (1 - tx) + h[i + m + 1]! * tx) * tz;
}

export function tileIndex(map: GameMap, x: number, z: number): number {
  const ix = Math.min(Math.max(Math.floor(x / map.tile), 0), map.n - 1);
  const iz = Math.min(Math.max(Math.floor(z / map.tile), 0), map.n - 1);
  return iz * map.n + ix;
}
