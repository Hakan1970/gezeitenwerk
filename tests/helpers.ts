import { TICK } from '../src/shared/data';
import type { BuildingKind, Difficulty, NewGameOptions, Side, UnitKind, Vec2 } from '../src/shared/types';
import { World, type Ent } from '../src/sim/world';

export interface Inner { addUnit(k: UnitKind, s: Side, x: number, z: number): Ent; ai: { step(): void } }
export const inner = (w: World): Inner => w as unknown as Inner;

export function make(seed = 1, difficulty: Difficulty = 'normal', ai = false, more: Partial<NewGameOptions> = {}): World {
  const w = new World({ seed, difficulty, ...more });
  if (!ai) inner(w).ai.step = () => {};
  return w;
}
export const run = (w: World, seconds: number, each?: () => void): void => {
  for (let i = 0; i < Math.round(seconds / TICK) && w.state.winner === null; i++) { w.step(); each?.(); }
};
export const solidAt = (w: World, p: Vec2): boolean => w.nav.isSolid(p.x, p.z);
export const mine = (w: World, side: Side, kind: string): Ent[] => [...w.units, ...w.buildings].filter((e) => e.side === side && e.kind === kind);
/** freies Feld ohne Fels, Gebäude und Einheiten */
export function flat(more: Partial<NewGameOptions> = {}): World {
  const w = make(1, 'normal', false, more);
  w.nav.solid.fill(0); w.nav.rebuild();
  for (const u of w.units) w.kill(u, null);
  w.step();
  return w;
}
/** stellt fertige Gebäude nahe der Basis auf, samt Strom */
export const grant = (w: World, side: Side, ...kinds: BuildingKind[]): Ent[] => {
  const out = kinds.map((k) => w.placeBuilding(k, side, { x: w.starts[side].x + 12, z: w.starts[side].z - 12 }));
  w.placeBuilding('kraftwerk', side, w.starts[side]); w.placeBuilding('kraftwerk', side, w.starts[side]);
  w.step();
  return out;
};
/** sucht spiralförmig einen erlaubten Bauplatz */
export function site(w: World, kind: BuildingKind, side: Side = 0): Vec2 {
  const c = w.starts[side];
  for (let r = 8; r < 24; r += 1.25) for (let a = 0; a < 6.28; a += 0.2) {
    const at = { x: c.x + Math.sin(a) * r, z: c.z + Math.cos(a) * r };
    if (w.canPlace(side, kind, at).ok) return at;
  }
  throw new Error('kein Bauplatz');
}
/** gibt den Bauauftrag an die Baufahrzeuge der Seite und wartet, bis das Gebäude steht */
export function erect(w: World, kind: BuildingKind, side: Side = 0, at = site(w, kind, side)): Ent {
  const n = new Set(mine(w, side, kind)), r = w.command(side, { type: 'build', ids: mine(w, side, 'bauwagen').map((u) => u.id), kind, at });
  if (!r.ok) throw new Error(r.reason);
  const done = (): Ent | undefined => mine(w, side, kind).find((b) => !n.has(b) && b.progress >= 1);
  for (let i = 0; i < 100 && !done(); i++) run(w, 1);
  return done()!;
}
