import { atan2, hypot } from './mathe';
import type { GameMap, Vec2, Zug } from './types';

/** Länge eines Wagens samt Kupplung in Metern */
export const WAGEN = 6.6;
/** So lange ist eine Lawine unterwegs, so lange grollt es vorher */
export const LAWINE_DAUER = 3.2, LAWINE_WARNUNG = 1.4;

export function laenge(line: readonly Vec2[]): number {
  let l = 0;
  for (let i = 1; i < line.length; i++) l += hypot(line[i]!.x - line[i - 1]!.x, line[i]!.z - line[i - 1]!.z);
  return l;
}

/** Punkt und Fahrtrichtung s Meter hinter dem Anfang; davor und dahinter geht es geradeaus weiter */
export function ortAuf(line: readonly Vec2[], s: number): { x: number; z: number; heading: number } {
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!, b = line[i]!, l = hypot(b.x - a.x, b.z - a.z);
    if (s <= l || i === line.length - 1) return { x: a.x + ((b.x - a.x) / l) * s, z: a.z + ((b.z - a.z) / l) * s, heading: atan2(b.x - a.x, b.z - a.z) };
    s -= l;
  }
  return { x: line[0]?.x ?? 0, z: line[0]?.z ?? 0, heading: 0 };
}

export const bahn = (map: GameMap, richtung: 1 | -1): Vec2[] => (richtung === 1 ? map.rail : [...map.rail].reverse());

const wege = new WeakMap<GameMap, Map<string, Vec2[]>>();
/** Linienzug, dem dieser Zug folgt, in Fahrtrichtung */
export function zugStrecke(map: GameMap, z: Pick<Zug, 'richtung' | 'gleis'>): Vec2[] {
  let m = wege.get(map);
  if (!m) wege.set(map, (m = new Map()));
  const key = `${z.richtung}${z.gleis ?? ''}`;
  let out = m.get(key);
  if (out) return out;
  out = bahn(map, z.richtung);
  const g = z.gleis === null ? undefined : map.gleise?.find((o) => o.id === z.gleis);
  if (g) {
    const vor: Vec2[] = [];
    let s = 0;
    for (let i = 0; i < out.length; i++) {
      if (i) s += hypot(out[i]!.x - out[i - 1]!.x, out[i]!.z - out[i - 1]!.z);
      if (s >= g.ab - 0.01) break;
      vor.push(out[i]!);
    }
    out = [...vor, ...g.punkte];
  }
  m.set(key, out);
  return out;
}
/** Mitte und Richtung des Wagens i, wenn die Zugspitze bei s steht */
export const wagenOrt = (line: readonly Vec2[], s: number, i: number): { x: number; z: number; heading: number } => ortAuf(line, s - WAGEN * (i + 0.5));
