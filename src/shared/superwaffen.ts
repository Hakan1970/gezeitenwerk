import { sin, cos } from './mathe';
import type { PowerZone, Vec2 } from './types';

/** Maße der Superwaffen, gemeinsam für Regeln und Darstellung */

/** Steinschlag: Blöcke nebeneinander, Abstand, Tempo, Sekunden im Flug und Halbmesser eines Blocks */
export const BLOCKS = 7, BLOCK_GAP = 2.7, BLOCK_SPEED = 9, BLOCK_FLIGHT = 8, BLOCK_R = 1.6;
/** halbe Länge und halbe Breite der Bahn um das Ziel */
export const LANE = 26, LANE_HALF = ((BLOCKS - 1) / 2) * BLOCK_GAP + BLOCK_R;
/** Grubenbruch: Tempo der Vortriebsmaschine unter Tage und kürzeste Vorwarnzeit */
export const DRILL_SPEED = 11, DRILL_MIN = 12;
/** Frachtschwarm: Anflugzeit, Zahl der Drohnen, Sekunden vom Sturzflug bis zum Aufprall */
export const SWARM_FLIGHT = 10, DRONES = 40, DIVE = 1;

/** Block i schlägt etwas versetzt auf, damit die Reihe nicht wie eine Walze wirkt */
export const blockDelay = (i: number): number => ((i * 3) % BLOCKS) * 0.12;
/** Punkt auf der Bahn von Block i, d Meter hinter dem Aufschlag */
export function lanePoint(x: number, z: number, heading: number, i: number, d: number): Vec2 {
  const s = sin(heading), c = cos(heading), q = (i - (BLOCKS - 1) / 2) * BLOCK_GAP, l = d - LANE;
  return { x: x + s * l + c * q, z: z + c * l - s * q };
}
/** Wie weit Block i zur Zeit t gerollt ist */
export const blockRun = (z: PowerZone, i: number, t: number): number => Math.min(Math.max(t - z.from - blockDelay(i), 0) * BLOCK_SPEED, z.strike!.reach[i]!);
/** Ort der Vortriebsmaschine zur Zeit t */
export function drillAt(z: PowerZone, t: number): Vec2 {
  const { start, ox, oz } = z.strike!, k = Math.min(Math.max((t - start) / (z.from - start), 0), 1);
  return { x: ox + (z.x - ox) * k, z: oz + (z.z - oz) * k };
}
/** Abstand quer zur Bahn und Lage entlang der Bahn, von der Zielmitte aus */
export function laneCoords(x: number, z: number, heading: number, p: Vec2): { along: number; across: number } {
  const s = sin(heading), c = cos(heading), dx = p.x - x, dz = p.z - z;
  return { along: dx * s + dz * c, across: dx * c - dz * s };
}
