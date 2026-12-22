import { describe, expect, it } from 'vitest';
import { TICK } from '../src/shared/data';
import type { Side, UnitKind } from '../src/shared/types';
import { World } from '../src/sim/world';

/** Ein Fahrzeug fährt auf freiem Feld an einem Trupp vorbei oder über ihn hinweg */
function drive(kind: UnitKind, side: Side, off = 0): { hp: number; dead: boolean; killed: number } {
  const w = new World({ seed: 3, difficulty: 'leicht' }); w.setAi(false);
  const open = (x: number, z: number): boolean => { for (let i = 0; i <= 24; i++) for (const k of [-4, 0, 4]) if (w.state.map.blocked[Math.floor((z + k) / w.state.map.tile) * w.state.map.n + Math.floor((x + i) / w.state.map.tile)]) return false; return true; };
  let at: { x: number; z: number } | null = null;
  for (let z = 40; z < 120 && !at; z += 3) for (let x = 40; x < 100 && !at; x += 3) if (open(x, z) && [...w.state.entities.values()].every((e) => Math.hypot(e.x - x - 12, e.z - z) > 25)) at = { x, z };
  const v = w.placeUnit(kind, 0, at!.x, at!.z), t = w.placeUnit('pioniere', side, at!.x + 12, at!.z + off);
  v.weapon = undefined;
  const hp = t.hp;
  w.command(0, { type: 'move', ids: [v.id], to: { x: at!.x + 24, z: at!.z } });
  for (let i = 0; i < 8 / TICK; i++) w.step();
  return { hp: t.hp / hp, dead: t.dead, killed: w.state.players[0].stats.killed };
}

describe('Überrollen', () => {
  it('Panzer in Fahrt überrollen gegnerische Trupps, der Abschuss zählt', () => { const r = drive('panzer', 1); expect(r.hp).toBeLessThan(0.5); if (r.dead) expect(r.killed).toBe(1); });
  it('die Bastion erst recht', () => expect(drive('bastion', 1).dead).toBe(true));
  it('Radfahrzeuge schieben nur', () => expect(drive('spaeher', 1).hp).toBe(1));
  it('eigene Trupps passiert nichts', () => expect(drive('panzer', 0).hp).toBe(1));
  it('wer am Rand steht, entkommt', () => expect(drive('panzer', 1, 3.2).hp).toBe(1));
});
