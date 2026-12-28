import { boostOf } from './data';
import type { GameState, Side } from './types';

/** Strommangel, der wirklich bremst: Varnholts Grubenstrom hält Türme und Fertigung am Laufen. Superwaffen brauchen trotzdem echten Strom, siehe World.lowPower. */
export function stromlos(st: GameState, side: Side): boolean {
  const p = st.players[side];
  return p.powerUsed > p.powerMade && !boostOf('gebaeude', p.tech.gebaeude, st.factions[side], st.chefs[side]).emergency;
}
