import type { Difficulty, FactionId, GameMap, HouseSpot, MapKind, NewGameOptions, Side } from '../src/shared/types';
import { Computer } from '../src/sim/ai';
import { makeRng } from '../src/sim/rng';
import { World } from '../src/sim/world';

/** Zweiter Computer für Seite 0; nach jedem step() aufrufen */
export function rival(w: World, level: Difficulty, seed = 1): Computer { return new Computer(w, 0, level, makeRng(seed ^ 0x5a5a)); }

/** Rohstoffpunkte und Häuser nachträglich auf eine Karte setzen, die keine hat */
export function ausstatten(w: World, points: GameMap['points'], houses: HouseSpot[] = []): void {
  Object.assign(w.state.map, { points, houses });
  const grund = (w as unknown as { grund: Uint8Array }).grund;
  w.haeuser.sperren(grund);
  for (let i = 0; i < grund.length; i++) if (grund[i]) w.nav.solid[i] = 1;
  w.nav.rebuild();
  w.punkte.setzen(); w.haeuser.setzen();
}

/** punkte: Punktsekunden je Seite; wechsel: Einnahmen; haeuser: Haussekunden je Seite */
export interface Duel { winner: Side | null; time: number; trained: [Record<string, number>, Record<string, number>]; powers: Record<string, number>; punkte: [number, number]; wechsel: number; haeuser: [number, number]; ruinen: number; /** fertige Gebäude je Seite */ gebaut: [Record<string, number>, Record<string, number>]; /** geworbenes Salz je Seite */ salz: [number, number] }
export function duel(player: FactionId, enemy: FactionId, seed: number, level: Difficulty = 'normal', limit = 2700, map: MapKind = 'paesse', big = true, umwelt: Pick<NewGameOptions, 'tageszeit' | 'jahreszeit' | 'wetter' | 'chef' | 'enemyChef'> = {}): Duel {
  const w = new World({ seed, difficulty: level, player, enemy, map, big, ...umwelt }), me = rival(w, level, seed);
  w.bonus[0] = w.bonus[1];
  const out: Duel = { winner: null, time: 0, trained: [{}, {}], powers: {}, punkte: [0, 0], wechsel: 0, haeuser: [0, 0], ruinen: 0, gebaut: [{}, {}], salz: [0, 0] };
  while (w.state.winner === null && w.state.time < limit) {
    w.step(); me.step();
    if (w.state.tick % 20 === 0) {
      for (const p of w.state.points) if (p.side !== null) out.punkte[p.side]++;
      for (const h of w.state.houses.values()) if (h.side !== null) out.haeuser[h.side]++;
    }
    for (const e of w.drainEvents()) {
      if (e.type === 'trained') out.trained[e.side][e.kind] = (out.trained[e.side][e.kind] ?? 0) + 1;
      if (e.type === 'built') out.gebaut[e.side][e.kind] = (out.gebaut[e.side][e.kind] ?? 0) + 1;
      if (e.type === 'power') out.powers[e.power] = (out.powers[e.power] ?? 0) + 1;
      if (e.type === 'punkt') out.wechsel++;
      if (e.type === 'ruine') out.ruinen++;
    }
  }
  out.salz = [w.state.players[0].stats.mined, w.state.players[1].stats.mined];
  out.winner = w.state.winner; out.time = w.state.time;
  return out;
}
