import { describe, expect, it } from 'vitest';
import type { SaveGame } from '../src/shared/types';
import { createGame, loadGame } from '../src/sim';
import type { Ent, World } from '../src/sim/world';
import { rival } from './duel';
import { flat, make, mine, run } from './helpers';

describe('Einsteigen', () => {
  it('Trupps fahren mit, nur so viele wie Platz ist, und steigen gesund wieder aus', () => {
    const w = flat({ player: 'thalvor' }), g = w.addUnit('lkw', 0, 60, 80), us = [0, 1, 2, 3, 4].map((i) => w.addUnit('schuetzen', 0, 50, 72 + i * 4)), n = w.state.players[0].unitCount;
    expect(w.command(0, { type: 'enter', ids: us.map((u) => u.id), targetId: g.id }).ok).toBe(true);
    run(w, 6);
    expect(g.aboard).toBe(4);
    expect(mine(w, 0, 'schuetzen').length).toBe(1);
    expect(w.state.players[0].unitCount).toBe(n);
    expect(w.command(0, { type: 'enter', ids: mine(w, 0, 'schuetzen').map((u) => u.id), targetId: g.id }).ok).toBe(false);
    w.command(0, { type: 'move', ids: [g.id], to: { x: 110, z: 80 } });
    run(w, 8);
    expect(w.command(0, { type: 'leave', ids: [g.id] }).ok).toBe(true);
    const out = mine(w, 0, 'schuetzen').filter((u) => u.x > 90);
    expect(out.length).toBe(4);
    for (const u of out) expect(u.hp).toBe(u.maxHp);
    w.command(0, { type: 'move', ids: out.map((u) => u.id), to: { x: 110, z: 100 } });
    run(w, 6);
    for (const u of out) expect(Math.hypot(u.x - 110, u.z - 100)).toBeLessThan(5);
  });
  it('wird das Fahrzeug zerstört, kommen die Trupps verletzt heraus', () => {
    const w = flat(), p = w.addUnit('lkw', 0, 60, 80), s = w.addUnit('raketen', 0, 56, 80), matt = w.addUnit('schuetzen', 0, 56, 84);
    matt.hp = matt.maxHp * 0.3;
    w.command(0, { type: 'enter', ids: [s.id, matt.id], targetId: p.id });
    run(w, 3);
    expect(p.aboard).toBe(2);
    w.kill(p, 1);
    run(w, 0.2);
    expect(w.ent(s.id)).toBe(s);
    expect(s.hp).toBeCloseTo(s.maxHp * 0.5, 0);
    // wer schon schwer verwundet war, überlebt das nicht
    expect(w.ent(matt.id)).toBeUndefined();
  });
  it('nur Trupps, nur eigene Ziele mit Platz', () => {
    const w = flat(), p = w.addUnit('lkw', 0, 60, 80), q = w.addUnit('panzer', 0, 66, 80), s = w.addUnit('schuetzen', 0, 56, 80), l = w.addUnit('laster', 0, 70, 90), e = w.addUnit('lkw', 1, 150, 150);
    expect(w.command(0, { type: 'enter', ids: [q.id], targetId: p.id }).ok).toBe(false);
    expect(w.command(0, { type: 'enter', ids: [s.id], targetId: l.id }).ok).toBe(false);
    expect(w.command(0, { type: 'enter', ids: [s.id], targetId: e.id }).ok).toBe(false);
    for (const k of ['panzer', 'bastion', 'geleit', 'spaeher', 'heli'] as const) expect(w.command(0, { type: 'enter', ids: [s.id], targetId: w.addUnit(k, 0, 90, 90).id }).ok, k).toBe(false);
    expect(w.command(0, { type: 'leave', ids: [p.id] }).ok).toBe(false);
  });
});

describe('Gebäude besetzen', () => {
  const held = () => {
    const w = flat(), b = w.placeBuilding('kaserne', 0, { x: 80, z: 80 }), us = [0, 1].map((i) => w.addUnit('schuetzen', 0, b.x - 7, b.z + i * 3));
    w.command(0, { type: 'enter', ids: us.map((u) => u.id), targetId: b.id });
    run(w, 5);
    expect(b.aboard).toBe(2);
    return { w, b, us };
  };
  it('die Besatzung schießt heraus und das Gebäude lässt sich nicht erobern', () => {
    const { w, b } = held(), foe = w.addUnit('pioniere', 1, b.x + 12, b.z);
    run(w, 0.5);
    expect(w.command(1, { type: 'capture', ids: [foe.id], targetId: b.id }).ok).toBe(false);
    run(w, 8);
    expect(foe.dead).toBe(true);
    expect(b.side).toBe(0);
  });
  it('Beschuss trifft auch die Besatzung, danach ist das Gebäude leer', () => {
    const { w, b, us } = held();
    b.maxHp = b.hp = 1e6;
    for (let i = 0; i < 4; i++) w.addUnit('schuetzen', 1, b.x + 12, b.z - 6 + i * 4).hp = 1e6;
    run(w, 60);
    expect(us.every((u) => u.dead)).toBe(true);
    expect(b.aboard).toBe(0);
    expect(w.state.players[0].stats.lost).toBeGreaterThanOrEqual(2);
  });
  it('Abriss lässt alle unverletzt heraus', () => {
    const { w, b, us } = held();
    w.kill(b, null);
    run(w, 0.2);
    for (const u of us) { expect(w.ent(u.id)).toBe(u); expect(u.hp).toBe(u.maxHp); expect(w.nav.isSolid(u.x, u.z)).toBe(false); }
  });
  it('der Computer besetzt seine Zentrale', () => {
    const w = make(2, 'schwer', true);
    let most = 0;
    for (const b of w.buildings) if (b.side === 0) b.maxHp = b.hp = 1e9;
    run(w, 700, () => { most = Math.max(most, mine(w, 1, 'kommando')[0]?.aboard ?? 0); });
    expect(most).toBeGreaterThan(0);
  }, 30000);
  it('gespeichert und geladen steckt jeder noch dort, wo er war', () => {
    const g = createGame({ seed: 3, difficulty: 'schwer', big: true }) as World, bot = rival(g, 'normal');
    let done = false;
    while (g.state.time < 420) {
      g.step(); bot.step();
      const s: Ent | undefined = done ? undefined : mine(g, 0, 'schuetzen')[0], hq: Ent | undefined = mine(g, 0, 'kommando')[0];
      if (s && hq && g.state.time > 100) done = g.command(0, { type: 'enter', ids: [s.id], targetId: hq.id }).ok;
    }
    const l = loadGame(JSON.parse(JSON.stringify(g.save())) as SaveGame) as World, pic = (w: World) => [...w.units, ...w.buildings].map((e) => [e.id, e.x, e.z, e.hp, e.riders.map((r) => [r.id, r.hp])]);
    expect(pic(l)).toEqual(pic(g));
  }, 30000);
});
