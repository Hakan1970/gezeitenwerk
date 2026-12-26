import { describe, expect, it } from 'vitest';
import { BUILDINGS, FACTIONS, POWERS, SUPER_CHARGE, SUPER_FASTER, SUPER_LEAST, isSuper } from '../src/shared/data';
import { LANE, LANE_HALF, SWARM_FLIGHT, laneCoords } from '../src/shared/superwaffen';
import { loadGame } from '../src/sim';
import type { FactionId, GameEvent, SuperId } from '../src/shared/types';
import type { World } from '../src/sim/world';
import { duel } from './duel';
import { erect, flat, grant, inner, make, mine, run } from './helpers';

const VOLK: FactionId[] = ['halmark', 'varnholt', 'thalvor'];
const superOf = (f: FactionId): SuperId => FACTIONS[f].powers.find(isSuper)!;
const slot = (w: World, side: 0 | 1 = 0) => w.state.players[side].powers.find((p) => isSuper(p.id))!;
/** Bauwerk samt Strom und geladener Waffe auf freiem Feld */
function armed(f: FactionId, enemy: FactionId = 'halmark'): World {
  const w = flat({ player: f, enemy });
  grant(w, 0, POWERS[superOf(f)].site!);
  w.placeBuilding('kraftwerk', 0, w.starts[0]);
  w.step();
  slot(w).ready = 0;
  return w;
}
const fire = (w: World, x: number, z: number) => w.command(0, { type: 'power', power: slot(w).id, at: { x, z } });
const collect = (w: World, seconds: number): GameEvent[] => { const out: GameEvent[] = []; w.drainEvents(); run(w, seconds, () => out.push(...w.drainEvents())); return out; };

describe('Superwaffen: Bauwerk und Countdown', () => {
  it('jedes Volk hat genau eine, mit eigenem Bauwerk, gleichem Preis und gleicher Ladezeit', () => {
    const sites = VOLK.map((f) => { const all = FACTIONS[f].powers.filter(isSuper); expect(all.length).toBe(1); return POWERS[all[0]!].site!; });
    expect(new Set(sites).size).toBe(3);
    for (const k of ['cost', 'hp', 'time', 'power', 'footprint'] as const) expect(new Set(sites.map((s) => BUILDINGS[s][k])).size).toBe(1);
    expect(new Set(VOLK.map((f) => POWERS[superOf(f)].cooldown))).toEqual(new Set([SUPER_CHARGE]));
  });
  it('braucht das Lagezentrum, gehört nur dem eigenen Volk und steht nur einmal', () => {
    const w = make(1, 'normal', false, { player: 'halmark' });
    expect(w.requirement(0, 'grubenkopf')).toContain('gibt es bei Halmark nicht');
    expect(w.requirement(0, 'blockwerk')).toContain('Lagezentrum');
    grant(w, 0, 'kaserne', 'fabrik', 'lage');
    w.state.players[0].salt = 9000;
    erect(w, 'blockwerk');
    const r = w.canPlace(0, 'blockwerk', w.starts[0]);
    expect(!r.ok && r.reason).toContain('nur eines');
  }, 20000);
  it('zählt nur mit Strom und ungestört, warnt bei 60, 10 und 0 Sekunden', () => {
    const w = armed('halmark'), p = slot(w), b = mine(w, 0, 'blockwerk')[0]!;
    p.ready = 61;
    const left = collect(w, 62).flatMap((e) => (e.type === 'countdown' ? [e.left] : []));
    expect(left).toEqual([60, 10, 0]);
    p.ready = 100;
    for (const k of mine(w, 0, 'kraftwerk')) w.kill(k, null);
    run(w, 5);
    expect([p.paused, p.ready > 99]).toEqual([true, true]);
    p.ready = 0;
    const r = fire(w, 80, 80);
    expect(!r.ok && r.reason).toContain('Strom');
    w.kill(b, null); run(w, 0.1);
    expect([p.locked, p.ready]).toEqual([true, SUPER_CHARGE]);
  });
  it('lädt nach jedem Schlag schneller, bis zur Untergrenze, und nach dem Verlust wieder von vorn', () => {
    const w = armed('halmark'), p = slot(w), seen: number[] = [];
    for (let i = 0; i < 5; i++) { p.ready = 0; expect(fire(w, 80, 80).ok).toBe(true); seen.push(p.ready); }
    expect(seen).toEqual([1, 2, 3, 4, 5].map((n) => Math.max(SUPER_LEAST, SUPER_CHARGE - n * SUPER_FASTER)));
    w.kill(mine(w, 0, 'blockwerk')[0]!, null); run(w, 0.1);
    expect(p.span).toBe(SUPER_CHARGE);
  });
  it('das Bauwerk ist für den Gegner immer in Sicht', () => {
    const w = make(1, 'normal', false, { player: 'halmark', enemy: 'thalvor' }), b = w.placeBuilding('schwarmhof', 1, w.starts[1]);
    run(w, 1);
    expect(w.visible(0, b)).toBe(true);
  });
  it('in Missionen gibt es sie nicht', () => {
    const w = make(1, 'normal', false, { mission: 'weisse-pfanne' });
    expect(slot(w).locked).toBe(true);
    expect(w.requirement(0, POWERS[slot(w).id].site!)).toContain('Mission');
  });
});

describe('Superwaffen: Wirkung und Gegenmittel', () => {
  it('Steinschlag trifft nur die Bahn, und Fels hält die Blöcke auf', () => {
    const hits = (rock: boolean): [number, number, number] => {
      const w = armed('halmark'), from = mine(w, 0, 'blockwerk')[0]!, at = { x: 80, z: 80 }, h = Math.atan2(at.x - from.x, at.z - from.z);
      const on = (l: number, q: number) => ({ x: at.x + Math.sin(h) * l + Math.cos(h) * q, z: at.z + Math.cos(h) * l - Math.sin(h) * q });
      const { map } = w.state; map.blocked.fill(0);
      if (rock) for (let i = 0; i < map.blocked.length; i++) { const c = laneCoords(at.x, at.z, h, { x: ((i % map.n) + 0.5) * map.tile, z: (Math.floor(i / map.n) + 0.5) * map.tile }); if (Math.abs(c.along) < 3 && Math.abs(c.across) < LANE_HALF + 4) map.blocked[i] = 1; }
      const spots = [on(-15, 0), on(15, 0), on(0, LANE_HALF + 5)].map((p) => { const u = inner(w).addUnit('bastion', 1, p.x, p.z); u.weapon = undefined; u.speed = 0; return u; });
      expect(fire(w, at.x, at.z).ok).toBe(true);
      run(w, 16);
      return spots.map((u) => Math.round(u.maxHp - Math.max(u.hp, 0))) as [number, number, number];
    };
    const open = hits(false), wall = hits(true);
    expect(open[0]).toBeGreaterThan(200); expect(open[1]).toBeGreaterThan(200); expect(open[2]).toBe(0);
    expect(wall[0]).toBeGreaterThan(200); expect(wall[1]).toBe(0);
    expect(LANE).toBeGreaterThan(20);
  });
  it('Grubenbruch: Pioniere stützen ab, und ohne Grubenkopf bleibt die Maschine stecken', () => {
    const loss = (crews: number, stop = false): { lost: number; aborted: boolean; held: boolean } => {
      const w = armed('varnholt'), t = w.placeBuilding('kommando', 1, { x: 80, z: 80 }), tank = inner(w).addUnit('panzer', 1, 80, 90);
      for (let i = 0; i < crews; i++) inner(w).addUnit('pioniere', 1, 74 + i * 3, 72).speed = 0;
      expect(fire(w, 80, 80).ok).toBe(true);
      const zone = w.state.zones[0]!; let aborted = false;
      run(w, 3);
      if (stop) w.kill(mine(w, 0, 'grubenkopf')[0]!, 1);
      while (w.state.time < zone.from + 0.2) { w.step(); if (w.drainEvents().some((e) => e.type === 'aborted')) aborted = true; }
      return { lost: t.maxHp - t.hp, aborted, held: tank.heldUntil > w.state.time };
    };
    const bare = loss(0), two = loss(2), many = loss(5), cut = loss(0, true);
    expect(bare.lost).toBeGreaterThan(2500); expect(bare.held).toBe(true);
    expect(two.lost).toBeCloseTo(bare.lost * 0.6, -1);
    expect(many.lost).toBeCloseTo(bare.lost * 0.4, -1);
    expect([cut.lost, cut.aborted, cut.held]).toEqual([0, true, false]);
  });
  it('Frachtschwarm: Flakpanzer schießen Drohnen ab, eigene Truppen bleiben verschont', () => {
    const go = (flaks: number): { lost: number; shot: number; own: number } => {
      const w = armed('thalvor'), t = w.placeBuilding('kommando', 1, { x: 80, z: 80 }), mate = inner(w).addUnit('pioniere', 0, 80, 91);
      mate.maxHp = mate.hp = 1e5;
      for (let i = 0; i < flaks; i++) { const f = inner(w).addUnit('flak', 1, 66 + i * 4, 97); f.maxHp = f.hp = 1e5; f.weapon = { ...f.weapon!, damage: 0 }; }
      expect(fire(w, 80, 80).ok).toBe(true);
      const shot = collect(w, SWARM_FLIGHT + 16).filter((e) => e.type === 'drone' && e.shot).length;
      return { lost: t.maxHp - t.hp, shot, own: mate.maxHp - mate.hp };
    };
    const bare = go(0), guarded = go(4);
    expect(bare.lost).toBeGreaterThan(2000); expect([bare.shot, bare.own]).toEqual([0, 0]);
    expect(guarded.shot).toBeGreaterThan(12); expect(guarded.lost).toBeLessThan(bare.lost * 0.6);
  });
});

describe('Superwaffen: Computer und Spielstand', () => {
  it.each(VOLK)('der Computer von %s baut und benutzt seine', (f) => {
    // je nach Verlauf fällt die Partie vorher: über 32 Startwerte setzt Thalvor sie in rund 60 % der Partien ein
    const used = [1, 2, 3, 4, 5, 6, 7, 8].some((seed) => (duel(f, f === 'halmark' ? 'varnholt' : 'halmark', seed).powers[superOf(f)] ?? 0) > 0);
    expect(used).toBe(true);
  }, 60000);
  it('Truppen des Computers räumen die Bahn des Steinschlags', () => {
    const w = make(1, 'normal', true, { player: 'halmark', enemy: 'varnholt' });
    grant(w, 0, 'blockwerk'); w.placeBuilding('kraftwerk', 0, w.starts[0]); w.step(); slot(w).ready = 0;
    const c = { x: w.size / 2, z: w.size / 2 }, u = w.placeUnit('panzer', 1, c.x, c.z);
    expect(fire(w, u.x, u.z).ok).toBe(true);
    const z = w.state.zones.find((o) => o.strike)!;
    run(w, 7);
    expect(Math.abs(laneCoords(z.x, z.z, z.strike!.heading, u).across)).toBeGreaterThan(LANE_HALF);
  });
  it('ein Spielstand mitten im Schlag rechnet sich genauso nach', () => {
    const play = (seed: number): World => { const w = make(seed, 'schwer', true, { player: 'halmark', enemy: 'varnholt' }); for (const b of w.buildings) if (b.side === 0) w.command(0, { type: 'rally', buildingId: b.id, to: w.starts[0] }); return w; };
    const w = play(4);
    // ohne Gegenwehr käme die Partie nie so weit: der Computer bekommt sein Bauwerk gestellt, im Original wie beim Nachrechnen
    const site = (g: World): void => { g.placeBuilding('grubenkopf', 1, g.starts[1]); g.placeBuilding('kraftwerk', 1, g.starts[1]); g.placeBuilding('kraftwerk', 1, g.starts[1]); g.step(); slot(g, 1).ready = 20; };
    const state = (g: World): string => JSON.stringify([g.state.time, g.state.zones, g.state.players, [...g.state.entities.values()].map((e) => [e.id, e.x, e.z, e.hp])]);
    const again = play(4);
    for (const g of [w, again]) { site(g); run(g, 60); }
    expect(state(again)).toBe(state(w));
    expect(w.state.players[1].powers.find((p) => isSuper(p.id))!.locked).toBe(false);
    const old = w.save(); old.version--;
    expect(loadGame(old)).toBeNull();
  }, 20000);
});
