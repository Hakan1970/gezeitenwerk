import { describe, expect, it } from 'vitest';
import { createGame } from '../src/sim';
import type { Difficulty, Game } from '../src/shared/types';
import { inner, make, run } from './helpers';

const digest = (g: Game): string => JSON.stringify([
  g.state.time, g.state.players, [...g.state.wrecks.values()], [...g.state.salts.values()].map((s) => s.amount),
  [...g.state.entities.values()].map((e) => [e.id, e.kind, e.x, e.z, e.heading, e.aim, e.hp, e.cargo, e.state, e.targetId]),
]);

describe('Partie', () => {
  for (const [level, first] of [['leicht', 270], ['normal', 200], ['schwer', 150]] as [Difficulty, number][]) {
    it(`KI ${level} besiegt einen untätigen Menschen, aber nicht zu früh`, () => {
      const g = createGame({ seed: 4, difficulty: level });
      let hit = 0, over = 0;
      while (g.state.winner === null && g.state.time < 1200) {
        g.step();
        for (const e of g.drainEvents()) { if (e.type === 'underAttack' && e.side === 0 && !hit) hit = g.state.time; if (e.type === 'gameOver') over++; }
      }
      expect(g.state.winner).toBe(1);
      expect(over).toBe(1);
      expect(hit).toBeGreaterThan(first);
    }, 30000);
  }
  it('gleicher Seed und gleiche Befehle ergeben denselben Zustand', () => {
    const play = (seed: number): string => {
      const g = createGame({ seed, difficulty: 'schwer' });
      for (let i = 0; i < 6000; i++) {
        if (i % 400 === 0) {
          const ids = [...g.state.entities.values()].filter((e) => e.side === 0 && e.kind === 'spaeher').map((e) => e.id);
          g.command(0, { type: 'move', ids, to: { x: 40 + (i / 100) % 80, z: 90 }, attackMove: true });
        }
        g.step();
      }
      return digest(g);
    };
    const a = play(7);
    expect(play(7)).toBe(a);
    expect(play(8)).not.toBe(a);
  }, 30000);
  it('120 Einheiten im Gefecht: unter 2 ms je Schritt', () => {
    const w = make(3, 'schwer', true), kinds = ['spaeher', 'panzer', 'haubitze'] as const;
    for (const s of [0, 1] as const) {
      const ids: number[] = [], c = w.starts[s];
      for (let i = 0; i < 56; i++) {
        const u = inner(w).addUnit(kinds[i % 3]!, s, c.x + (i % 8) * 2.5 - 9, c.z + Math.floor(i / 8) * 2.5 - 9);
        u.maxHp = u.hp = 1e6;
        ids.push(u.id);
      }
      w.command(s, { type: 'move', ids, to: { x: 80, z: 60 }, attackMove: true });
    }
    expect(w.units.length).toBeGreaterThanOrEqual(120);
    const t0 = performance.now();
    run(w, 60);
    const ms = (performance.now() - t0) / w.state.tick;
    console.log(`Schritt mit 120 Einheiten: ${ms.toFixed(3)} ms`);
    expect(ms).toBeLessThan(2);
  }, 30000);
});
