import type { Difficulty, FactionId, MapKind, Side } from '../src/shared/types';
import { Computer } from '../src/sim/ai';
import { makeRng } from '../src/sim/rng';
import { World } from '../src/sim/world';

/** Zweiter Computer für Seite 0; nach jedem step() aufrufen */
export function rival(w: World, level: Difficulty, seed = 1): Computer { return new Computer(w, 0, level, makeRng(seed ^ 0x5a5a)); }

export interface Duel { winner: Side | null; time: number; trained: [Record<string, number>, Record<string, number>]; powers: Record<string, number> }
export function duel(player: FactionId, enemy: FactionId, seed: number, level: Difficulty = 'normal', limit = 2700, map: MapKind = 'paesse', big = true): Duel {
  const w = new World({ seed, difficulty: level, player, enemy, map, big }), me = rival(w, level, seed);
  w.bonus[0] = w.bonus[1];
  const out: Duel = { winner: null, time: 0, trained: [{}, {}], powers: {} };
  while (w.state.winner === null && w.state.time < limit) {
    w.step(); me.step();
    for (const e of w.drainEvents()) {
      if (e.type === 'trained') out.trained[e.side][e.kind] = (out.trained[e.side][e.kind] ?? 0) + 1;
      if (e.type === 'power') out.powers[e.power] = (out.powers[e.power] ?? 0) + 1;
    }
  }
  out.winner = w.state.winner; out.time = w.state.time;
  return out;
}
