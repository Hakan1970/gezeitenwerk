import { describe, expect, it } from 'vitest';
import type { UnitKind } from '../src/shared/types';
import { World, type Ent } from '../src/sim/world';
import { flat, grant, make, run } from './helpers';

/** Halbmesser des Rotorkreises im Modell (src/render/army.ts, FLUG) und Abstand der Heckspitze von der Mitte */
const ROTOR: Partial<Record<UnitKind, number>> = { heli: 2.57, transport: 2.52, kundschafter: 2.11 };
const HECK: Partial<Record<UnitKind, number>> = { heli: 4.1, transport: 4.6, kundschafter: 3.3 };
const rotoren = (w: World): Ent[] => w.units.filter((u) => ROTOR[u.kind as UnitKind] && !u.dead && u.alt > 0.9);
/** kleinster Freiraum zwischen zwei Hubschraubern; unter null schneidet ein Rotor den anderen oder das Heck des anderen */
const luecke = (w: World): number => {
  let eng = Infinity;
  const us = rotoren(w);
  for (const a of us) for (const b of us) if (a !== b) {
    const ra = ROTOR[a.kind as UnitKind]!, rb = ROTOR[b.kind as UnitKind]!, h = HECK[b.kind as UnitKind]!;
    const hx = b.x - Math.sin(b.heading) * h, hz = b.z - Math.cos(b.heading) * h;
    eng = Math.min(eng, Math.hypot(a.x - b.x, a.z - b.z) - ra - rb, Math.hypot(a.x - hx, a.z - hz) - ra);
  }
  return eng;
};

describe('Hubschrauber hängen nicht ineinander', () => {
  it('Fährte: am Start, nach dem Marsch und in der Schlussszene', () => {
    const w = new World({ seed: 1, difficulty: 'leicht', mission: 'faehrte' });
    expect(rotoren(w)).toHaveLength(3);
    expect(luecke(w)).toBeGreaterThan(0);
    w.command(0, { type: 'weiter' });
    for (const u of w.units) if (u.side === 1) w.kill(u, null);
    const ids = w.units.filter((u) => u.side === 0).map((u) => u.id);
    for (const attack of [false, true]) {
      expect(w.command(0, { type: 'move', ids, to: { x: w.units[0]!.x + 14, z: w.units[0]!.z }, attackMove: attack }).ok).toBe(true);
      run(w, 14);
      expect(luecke(w), String(attack)).toBeGreaterThan(0);
    }
  });
  it('große gemischte Staffel ordnet sich nach dem Flug mit Abstand', () => {
    const w = flat(), us = (['heli', 'heli', 'heli', 'heli', 'transport', 'transport', 'kundschafter', 'kundschafter'] as UnitKind[]).map((k, i) => w.addUnit(k, 0, 40 + (i % 4), 80 + (i >> 2)));
    w.command(0, { type: 'move', ids: us.map((u) => u.id), to: { x: 100, z: 80 } });
    run(w, 15);
    expect(luecke(w)).toBeGreaterThan(0);
    // einzeln auf denselben Punkt geschickt
    for (const u of us) w.command(0, { type: 'move', ids: [u.id], to: { x: 70, z: 80 } });
    run(w, 15);
    expect(luecke(w)).toBeGreaterThan(0);
    const vorher = us.map((u) => [u.x, u.z]);
    run(w, 5);
    us.forEach((u, i) => expect(Math.hypot(u.x - vorher[i]![0]!, u.z - vorher[i]![1]!)).toBeLessThan(0.3));
  });
  it('im Gefecht um dasselbe Ziel', () => {
    const w = flat(), t = w.addUnit('panzer', 1, 90, 80), us = [0, 1, 2, 3, 4].map((i) => w.addUnit('heli', 0, 50, 72 + i * 4));
    t.weapon = undefined; t.maxHp = t.hp = 1e6;
    w.addUnit('spaeher', 0, 74, 74).weapon = undefined;
    w.refreshFog(0);
    expect(w.command(0, { type: 'attack', ids: us.map((u) => u.id), targetId: t.id }).ok).toBe(true);
    run(w, 14);
    expect(luecke(w)).toBeGreaterThan(-0.5);
    const hp = t.hp; run(w, 3);
    expect(t.hp).toBeLessThan(hp);
  });
  it('nacheinander gebaut am Hubschrauberplatz', () => {
    const w = make(1, 'normal', false, { player: 'halmark' }), [b] = grant(w, 0, 'hubplatz');
    w.state.players[0].salt = 1e5;
    for (let i = 0; i < 4; i++) w.command(0, { type: 'train', buildingId: b!.id, kind: 'kundschafter' });
    run(w, 80);
    expect(rotoren(w).length).toBe(4);
    expect(luecke(w)).toBeGreaterThan(0);
  });
});
