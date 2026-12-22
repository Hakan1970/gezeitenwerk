import { describe, expect, it } from 'vitest';
import { FACTIONS, RANK_AT, TECHS, TECH_COST, TECH_IDS, TECH_TIME, TICK, UNITS, boostOf, costOf, techStep } from '../src/shared/data';
import type { FactionId, TechId } from '../src/shared/types';
import { World } from '../src/sim/world';
import { loadGame } from '../src/sim';

const start = (player: FactionId = 'halmark', lage = true): World => {
  const w = new World({ seed: 7, difficulty: 'leicht', player, enemy: player === 'varnholt' ? 'halmark' : 'varnholt' });
  w.setAi(false);
  if (lage) for (const k of ['kaserne', 'fabrik', 'lage', 'kraftwerk', 'kraftwerk'] as const) w.placeBuilding(k, 0, { x: w.starts[0].x + 14, z: w.starts[0].z });
  w.state.players[0].salt = 20000;
  return w;
};
const run = (w: World, s: number): void => { for (let i = 0; i < s / TICK; i++) w.step(); };
const learn = (w: World, t: TechId, n = 4): void => {
  while (w.state.players[0].tech[t] < n) { expect(w.command(0, { type: 'research', tech: t })).toEqual({ ok: true }); run(w, TECH_TIME[w.state.players[0].tech[t]]! + 0.2); }
};

describe('Forschung', () => {
  it('jeder Zweig hat vier Stufen, die letzte je Volk eine eigene', () => {
    for (const t of TECH_IDS) {
      for (const f of Object.keys(TECHS[t].last) as FactionId[]) expect([1, 2, 3, 4].map((i) => techStep(t, i, f).info)).not.toContain(undefined);
      expect(new Set(Object.values(TECHS[t].last).map((s) => s.name)).size).toBe(3);
    }
  });
  it('braucht Lagezentrum und Salz und läuft nur einzeln', () => {
    const w = start('halmark', false);
    expect(w.command(0, { type: 'research', tech: 'trupps' }).ok).toBe(false);
    const v = start(); v.state.players[0].salt = 100;
    expect(v.command(0, { type: 'research', tech: 'trupps' })).toEqual({ ok: false, reason: 'Nicht genug Salz.' });
    v.state.players[0].salt = 5000;
    expect(v.command(0, { type: 'research', tech: 'trupps' }).ok).toBe(true);
    expect(v.state.players[0].salt).toBe(5000 - TECH_COST[0]!);
    expect(v.command(0, { type: 'research', tech: 'fahrzeuge' }).ok).toBe(false);
    expect(v.command(0, { type: 'cancelResearch' }).ok).toBe(true);
    expect(v.state.players[0].salt).toBe(5000);
  });
  it('wirkt auf stehende und neue Einheiten, der Anteil der Lebenspunkte bleibt', () => {
    const w = start(), alt = w.placeUnit('panzer', 0, w.starts[0].x + 20, w.starts[0].z + 20);
    alt.hp = alt.maxHp / 2;
    learn(w, 'fahrzeuge');
    const neu = w.placeUnit('panzer', 0, w.starts[0].x + 24, w.starts[0].z + 20), b = boostOf('fahrzeuge', 4, 'halmark');
    for (const u of [alt, neu]) {
      expect(u.maxHp).toBe(Math.round(Math.round(UNITS.panzer.hp * FACTIONS.halmark.fahrzeugHp) * b.hp));
      expect(u.weapon!.damage).toBeCloseTo(UNITS.panzer.weapon!.damage * b.damage);
      expect(u.weapon!.range).toBeCloseTo(UNITS.panzer.weapon!.range * 1.12);
      expect(u.tier).toBe(4);
    }
    expect(alt.hp / alt.maxHp).toBeCloseTo(0.5, 2);
    expect(w.researchBlock(0, 'fahrzeuge')).toMatch(/vier Stufen/);
  });
  it('Versorgung bringt Strom, Thalvor in Stufe 4 laufend Salz', () => {
    const w = start('thalvor'), made = w.state.players[0].powerMade;
    learn(w, 'versorgung');
    expect(w.state.players[0].powerMade).toBeGreaterThan(made);
    for (const u of w.units) u.hold = true;
    const p = w.state.players[0], mined = p.stats.mined, salt = p.salt; run(w, 10);
    expect(p.salt - salt - (p.stats.mined - mined)).toBeCloseTo(20, 0);
  });
  it('Varnholts Fahrzeuge reparieren sich in Stufe 4 selbst', () => {
    const w = start('varnholt'); learn(w, 'fahrzeuge');
    const u = w.placeUnit('panzer', 0, w.starts[0].x + 20, w.starts[0].z + 20); u.hp = 100; run(w, 10);
    expect(u.hp).toBeGreaterThan(150);
  });
  it('steht im Spielstand', () => {
    const w = start('halmark', false); run(w, 2);
    const v = loadGame(JSON.parse(JSON.stringify(w.save())) as ReturnType<World['save']>)!;
    expect(v.state.players[0].tech).toEqual(w.state.players[0].tech);
  });
});

describe('Erfahrung', () => {
  it('Abschüsse befördern und stärken eine Einheit', () => {
    const w = start(), u = w.placeUnit('panzer', 0, 80, 80), hp = u.maxHp, dmg = u.weapon!.damage, own = costOf('halmark', 'panzer');
    let value = 0, n = 0;
    while (u.rank < 3 && n++ < 60) {
      const t = w.placeUnit('laster', 1, u.x + 6, u.z); t.hp = 1; value += costOf('varnholt', 'laster');
      for (let i = 0; i < 200 && !t.dead; i++) w.step();
      expect(t.dead).toBe(true);
    }
    expect(u.rank).toBe(3);
    expect(value).toBeGreaterThanOrEqual(own * RANK_AT[3]!);
    expect(u.maxHp).toBe(Math.round(hp * 1.3)); expect(u.weapon!.damage).toBeCloseTo(dmg * 1.3);
    expect(w.drainEvents().some((e) => e.type === 'promoted')).toBe(true);
  });
});
