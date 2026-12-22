import { describe, expect, it } from 'vitest';
import { CAPTURE_TIME, FACTIONS, TICK } from '../src/shared/data';
import type { SaveGame } from '../src/shared/types';
import { loadGame } from '../src/sim';
import type { World } from '../src/sim/world';
import { flat, make, mine, run } from './helpers';

/** Gebäude der Gegenseite mitten auf freiem Feld, Pioniere daneben */
const scene = (kind: 'kaserne' | 'salzwerk' | 'fabrik' | 'turm' = 'kaserne', crew = 1, more = {}) => {
  const w = flat(more), b = w.placeBuilding(kind, 1, { x: 80, z: 80 });
  const us = Array.from({ length: crew }, (_, i) => w.addUnit('pioniere', 0, b.x - 9, b.z + i * 2));
  run(w, 0.5);
  return { w, b, us, ids: us.map((u) => u.id) };
};

describe('Gebäude erobern', () => {
  it('Pioniere übernehmen ein Gebäude, mehrere gemeinsam schneller', () => {
    const time = (crew: number): number => {
      const { w, b, ids } = scene('kaserne', crew);
      expect(w.command(0, { type: 'capture', ids, targetId: b.id }).ok).toBe(true);
      let t = 0;
      while (b.side === 1 && t < 60) { w.step(); t += TICK; }
      expect(b.side).toBe(0);
      expect(b.seized).toBe(0);
      expect(w.drainEvents().some((e) => e.type === 'captured' && e.side === 0 && e.id === b.id)).toBe(true);
      return t;
    };
    const one = time(1), three = time(3);
    expect(one).toBeGreaterThan(CAPTURE_TIME.kaserne);
    expect(three).toBeLessThan(one * 0.75);
  });
  it('bricht ab, wenn niemand mehr daran arbeitet', () => {
    const { w, b, us, ids } = scene();
    w.command(0, { type: 'capture', ids, targetId: b.id });
    run(w, 8);
    const got = b.seized;
    expect(got).toBeGreaterThan(0.2);
    w.kill(us[0]!, 1);
    run(w, 1);
    expect(b.seized).toBeLessThan(got);
    run(w, 10);
    expect(b.seized).toBe(0);
    expect(b.side).toBe(1);
  });
  it('die eroberte Kaserne bildet die Einheiten ihres alten Volks aus, die eigene nicht', () => {
    const { w, b, ids } = scene('kaserne', 3, { player: 'halmark', enemy: 'varnholt' });
    w.command(0, { type: 'capture', ids, targetId: b.id });
    run(w, 16);
    expect(b.side).toBe(0);
    expect(FACTIONS.halmark.units).not.toContain('sturm');
    const own = w.placeBuilding('kaserne', 0, { x: 50, z: 110 });
    w.placeBuilding('kraftwerk', 0, { x: 40, z: 120 });
    w.state.players[0].salt = 5000;
    expect(w.command(0, { type: 'train', buildingId: own.id, kind: 'sturm' }).ok).toBe(false);
    expect(w.command(0, { type: 'train', buildingId: b.id, kind: 'sturm' }).ok).toBe(true);
    expect(w.command(0, { type: 'train', buildingId: b.id, kind: 'schuetzen' }).ok).toBe(true);
    run(w, 40);
    expect(mine(w, 0, 'sturm').length).toBe(1);
  });
  it('lehnt eigene Gebäude, Baustellen und andere Truppen ab', () => {
    const { w, b, ids } = scene(), s = w.addUnit('schuetzen', 0, 60, 80), own = mine(w, 0, 'kommando')[0]!;
    expect(w.command(0, { type: 'capture', ids: [s.id], targetId: b.id }).ok).toBe(false);
    expect(w.command(0, { type: 'capture', ids, targetId: own.id }).ok).toBe(false);
    b.progress = 0.5;
    expect(w.command(0, { type: 'capture', ids, targetId: b.id }).ok).toBe(false);
  });
  it('Angreifer lassen vom eroberten Gebäude ab, und wer alles verliert, hat verloren', () => {
    const { w, b, ids } = scene('salzwerk', 3), tank = w.addUnit('panzer', 1, 95, 80);
    w.command(0, { type: 'capture', ids, targetId: b.id });
    w.kill(tank, 0);
    for (const e of w.buildings) if (e.side === 1 && e !== b) w.kill(e, 0);
    for (const e of w.units) if (e.side === 1) w.kill(e, 0);
    run(w, 14);
    expect(b.side).toBe(0);
    expect(w.state.winner).toBe(0);
  });
  it('der Computer lässt eine Übernahme nicht stehen und erobert selbst', () => {
    const w = make(3, 'normal', true, { player: 'varnholt', enemy: 'halmark' }), at = w.starts[1];
    const b = w.placeBuilding('kraftwerk', 0, { x: at.x - 24, z: at.z + 24 });
    const p = w.placeUnit('pioniere', 1, b.x + 6, b.z - 6);
    run(w, 25);
    expect(b.side).toBe(1);
    expect(p.dead).toBe(false);
  });
  it('gespeichert, geladen und weitergespielt ergibt dasselbe', () => {
    const w = make(3, 'leicht', true, { big: true }), e = w.starts[1], us = mine(w, 0, 'spaeher').map((u) => u.id);
    w.command(0, { type: 'move', ids: us, to: { x: e.x - 20, z: e.z + 20 } });
    run(w, 60);
    const l = loadGame(JSON.parse(JSON.stringify(w.save())) as SaveGame) as World;
    expect(l.buildings.map((b) => [b.side, b.volk, b.seized])).toEqual(w.buildings.map((b) => [b.side, b.volk, b.seized]));
  });
});
