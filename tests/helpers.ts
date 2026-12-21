import { TICK } from '../src/shared/data';
import type { Difficulty, Side, UnitKind, Vec2 } from '../src/shared/types';
import { World, type Ent } from '../src/sim/world';

export interface Inner { addUnit(k: UnitKind, s: Side, x: number, z: number): Ent; ai: { step(): void } }
export const inner = (w: World): Inner => w as unknown as Inner;

export function make(seed = 1, difficulty: Difficulty = 'normal', ai = false): World {
  const w = new World({ seed, difficulty });
  if (!ai) inner(w).ai.step = () => {};
  return w;
}
export const run = (w: World, seconds: number, each?: () => void): void => {
  for (let i = 0; i < Math.round(seconds / TICK) && w.state.winner === null; i++) { w.step(); each?.(); }
};
export const solidAt = (w: World, p: Vec2): boolean => w.nav.isSolid(p.x, p.z);
export const mine = (w: World, side: Side, kind: string): Ent[] => [...w.units, ...w.buildings].filter((e) => e.side === side && e.kind === kind);
/** sucht spiralförmig einen erlaubten Bauplatz */
export function site(w: World, kind: 'kraftwerk' | 'salzwerk' | 'kaserne' | 'fabrik' | 'turm', side: Side = 0): Vec2 {
  const c = w.starts[side];
  for (let r = 8; r < 24; r += 1.25) for (let a = 0; a < 6.28; a += 0.2) {
    const at = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r };
    if (w.canPlace(side, kind, at).ok) return at;
  }
  throw new Error('kein Bauplatz');
}
