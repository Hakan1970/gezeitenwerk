import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/missions';
import { BUILDINGS, FACTIONS, MARK_BONUS, SIEGE_FROM, SIEGE_MAX, SPEZIAL, STOER_DAMAGE, TECH_TIME, UNITS, buildsKind } from '../src/shared/data';
import type { FactionId } from '../src/shared/types';
import { World } from '../src/sim/world';

const run = (w: World, s: number) => { for (let i = 0; i < s * 20; i++) w.step(); };
/** Offene Karte ohne Computer; der Platz liegt frei zwischen den Basen */
const feld = (player: FactionId, enemy: FactionId = 'halmark') => {
  const w = new World({ seed: 3, difficulty: 'normal', player, enemy, map: 'pfanne', big: true }); w.setAi(false);
  const c = w.placeBuilding('kraftwerk', 0, { x: w.size / 2, z: w.size / 2 - 40 });
  return { w, x: c.x + 14, z: c.z };
};
const zaeh = <T extends { hp: number; maxHp: number }>(e: T): T => { e.maxHp = e.hp = 1e5; return e; };

describe('Spezialgebäude', () => {
  it('jedes Volk baut nur seine eigenen', () => {
    for (const f of Object.keys(FACTIONS) as FactionId[]) {
      const { w } = feld(f); for (const k of ['kaserne', 'fabrik', 'lage'] as const) w.placeBuilding(k, 0, w.starts[0]);
      for (const k of SPEZIAL) expect(w.requirement(0, k) === null, `${f} ${k}`).toBe(buildsKind(f, k));
    }
  });
  it('Minen sind begehbar, versteckt, treffen nur Gegner und verbrauchen sich', () => {
    const { w, x, z } = feld('halmark', 'varnholt'), m = w.placeBuilding('minen', 0, { x, z });
    expect(w.nav.isSolid(m.x, m.z)).toBe(false);
    const own = w.addUnit('panzer', 0, m.x, m.z); run(w, 3);
    expect(own.hp).toBe(own.maxHp); expect(m.ammo).toBe(4); expect(w.visible(1, m)).toBe(false);
    w.command(0, { type: 'move', ids: [own.id], to: { x: m.x - 30, z: m.z } }); own.hp = 1; run(w, 6);
    const foe = zaeh(w.addUnit('laster', 1, m.x, m.z)); w.command(1, { type: 'stop', ids: [foe.id] }); run(w, 5);
    expect(foe.hp).toBeCloseTo(1e5 - 4 * 150, -1); expect(w.ent(m.id)).toBeUndefined();
  });
  it('ein Minenfeld allein rettet niemanden vor der Niederlage', () => {
    const { w, x, z } = feld('halmark'); w.placeBuilding('minen', 0, { x, z });
    for (const e of [...w.buildings, ...w.units]) if (e.side === 0 && e.kind !== 'minen') w.kill(e, 1);
    run(w, 0.2); expect(w.state.winner).toBe(1);
  });
  it('Stollen verbinden Eingänge, auch wenn einer einstürzt', () => {
    const { w, x, z } = feld('varnholt'), a = w.placeBuilding('stollen', 0, { x, z }), b = w.placeBuilding('stollen', 0, { x: x + 50, z });
    const us = [0, 1].map((i) => w.addUnit('sturm', 0, a.x + 5 + i * 2, a.z + 5));
    expect(w.command(0, { type: 'enter', ids: us.map((u) => u.id), targetId: a.id }).ok).toBe(true); run(w, 6);
    expect([a.aboard, b.aboard]).toEqual([2, 2]);
    w.kill(a, 1); run(w, 1); expect(b.aboard).toBe(2); expect(w.state.players[0].unitCount).toBeGreaterThanOrEqual(2);
    expect(w.command(0, { type: 'leave', ids: [b.id] }).ok).toBe(true);
    for (const u of us) expect(Math.hypot(u.x - b.x, u.z - b.z)).toBeLessThan(8);
    expect(b.aboard).toBe(0);
  });
  it('Störmast schwächt Gegner, Drohne markiert', () => {
    const schaden = (was: 'nichts' | 'mast' | 'drohne'): number => {
      const { w, x, z } = feld('thalvor'), t = zaeh(w.addUnit('laster', 0, x, z)), g = zaeh(w.addUnit('panzer', 1, x + 10, z));
      w.command(0, { type: 'stop', ids: [t.id] });
      if (was === 'mast') w.placeBuilding('mast', 0, { x, z: z + 9 });
      if (was === 'drohne') w.addUnit('drohne', 1, x, z + 4);
      w.step(); w.command(1, { type: 'attack', ids: [g.id], targetId: t.id }); run(w, 12);
      return 1e5 - t.hp;
    };
    const n = schaden('nichts'); expect(n).toBeGreaterThan(100);
    expect(schaden('mast') / n).toBeCloseTo(STOER_DAMAGE, 1); expect(schaden('drohne') / n).toBeCloseTo(MARK_BONUS, 1);
  });
});

describe('neue Einheiten', () => {
  it('Rüstwagen versorgt Technik, Sanitäter Trupps', () => {
    const { w, x, z } = feld('halmark'), p = w.addUnit('panzer', 0, x, z), s = w.addUnit('schuetzen', 0, x + 4, z); p.hp = s.hp = 50;
    w.addUnit('sanitaeter', 0, x + 2, z + 3); run(w, 9);
    expect(p.hp).toBe(50); expect(s.hp).toBe(s.maxHp);
    w.addUnit('werkstatt', 0, x + 2, z - 4); s.hp = 50; for (const u of w.units) if (u.kind === 'sanitaeter') w.kill(u, null); run(w, 8);
    expect(p.hp).toBeGreaterThan(150); expect(s.hp).toBe(50);
  });
  it('Jagdpanzer ist im Stand getarnt', () => { const { w, x, z } = feld('halmark'), j = w.addUnit('jaeger', 0, x, z); run(w, 3); expect(j.hidden).toBe(true); });
  it('Brandtrupp legt Feuer, das Trupps verletzt und wieder ausgeht', () => {
    const { w, x, z } = feld('varnholt'), t = zaeh(w.addUnit('laster', 1, x, z)), b = w.addUnit('brand', 0, x + 5, z);
    w.command(1, { type: 'stop', ids: [t.id] }); w.command(0, { type: 'attack', ids: [b.id], targetId: t.id }); run(w, 4);
    expect(w.state.fires.length).toBeGreaterThan(0); w.kill(t, 0);
    const f = w.state.fires[0]!, s = zaeh(w.addUnit('schuetzen', 0, f.x, f.z)), vor = b.hp; b.x = f.x; b.z = f.z; run(w, 2);
    expect(s.hp).toBeLessThan(1e5); expect(b.hp).toBe(vor);
    run(w, 12); expect(w.state.fires.length).toBe(0);
  });
  it('Sprengkarren zündet am Ziel, abgeschossen schwächer', () => {
    const { w, x, z } = feld('varnholt'), t = zaeh(w.placeBuilding('kaserne', 1, { x, z })), k = w.addUnit('sprenger', 0, x + 12, z);
    w.command(0, { type: 'attack', ids: [k.id], targetId: t.id }); run(w, 5);
    expect(k.dead).toBe(true); expect(1e5 - t.hp).toBeGreaterThan(UNITS.sprenger.weapon!.damage * 1.2);
    const k2 = w.addUnit('sprenger', 0, x + 30, z), n = zaeh(w.addUnit('panzer', 0, k2.x + 3, k2.z)), g = zaeh(w.addUnit('panzer', 1, k2.x, k2.z + 12));
    w.command(1, { type: 'attack', ids: [g.id], targetId: k2.id }); k2.hp = 5; run(w, 4);
    expect(k2.dead).toBe(true); expect(n.hp).toBeLessThan(1e5);
  });
  it('Söldner beginnen erfahren', () => { const { w, x, z } = feld('thalvor'), s = w.addUnit('soeldner', 0, x, z); expect(s.rank).toBe(1); expect(s.maxHp).toBeGreaterThan(UNITS.soeldner.hp); });
});

describe('Forschung an eigenen Waffen', () => {
  /** alle vier Stufen auf dem regulären Weg */
  const learn = (w: World, n = 4) => {
    w.placeBuilding('lage', 0, w.starts[0]); w.state.players[0].salt = 9000;
    for (let i = 0; i < n; i++) { expect(w.command(0, { type: 'research', tech: 'spezial' }).ok).toBe(true); run(w, TECH_TIME[i]! * 2 + 1); }
    expect(w.state.players[0].tech.spezial).toBe(n);
  };
  it('Halmark: Jagdpanzer stärker, Minen wachsen nach', () => {
    const { w, x, z } = feld('halmark'), j = w.addUnit('jaeger', 0, x, z), p = w.addUnit('panzer', 0, x + 6, z), m = w.placeBuilding('minen', 0, { x: x + 20, z });
    m.ammo = 2; learn(w);
    expect(j.weapon!.damage).toBeCloseTo(UNITS.jaeger.weapon!.damage * 1.2); expect(p.weapon!.damage).toBeCloseTo(UNITS.panzer.weapon!.damage);
    run(w, 60); expect(m.ammo).toBe(4);
  });
  it('Varnholt: Feuer brennt länger und heißer, Stollen heilen', () => {
    const { w, x, z } = feld('varnholt'), a = w.placeBuilding('stollen', 0, { x, z }), u = w.addUnit('sturm', 0, a.x + 4, a.z + 4); u.hp = u.maxHp * 0.3;
    learn(w); w.command(0, { type: 'enter', ids: [u.id], targetId: a.id }); run(w, 25); expect(u.hp).toBeGreaterThan(u.maxHp * 0.9);
    const b = w.addUnit('brand', 0, x + 20, z); zaeh(w.addUnit('laster', 1, x + 25, z)); w.command(0, { type: 'move', ids: [b.id], to: { x: x + 22, z }, attackMove: true }); run(w, 4);
    const f = w.state.fires[0]!; expect(f.k).toBe(1.5); expect(f.until - w.state.time).toBeGreaterThan(9);
  });
  it('Thalvor: Drohne und Störmast reichen weiter, Söldner kommen als Veteranen', () => {
    const { w, x, z } = feld('thalvor'), d = w.addUnit('drohne', 0, x, z), m = w.placeBuilding('mast', 0, { x, z }); learn(w);
    expect(d.mark).toBeCloseTo(UNITS.drohne.mark! * 1.3); expect(m.stoer).toBeCloseTo(BUILDINGS.mast.stoer! * 1.25);
    expect(w.addUnit('soeldner', 0, x + 5, z).rank).toBe(2);
  });
  it('gibt es in Missionen nicht', () => {
    const c = new World({ seed: 1, difficulty: 'normal', mission: MISSIONS[0]!.id });
    expect(c.researchBlock(1, 'spezial')).toMatch(/nur im Gefecht/);
  });
});

describe('Endphase', () => {
  it('macht Gebäude im langen Gefecht verwundbarer, für beide gleich und begrenzt', () => {
    const { w } = feld('halmark');
    expect(w.siege()).toBe(1);
    w.state.time = SIEGE_FROM + 60; const früh = w.siege(); expect(früh).toBeGreaterThan(1);
    w.state.time = SIEGE_FROM * 5; expect(w.siege()).toBe(SIEGE_MAX); expect(SIEGE_MAX).toBeGreaterThan(früh);
    const c = new World({ seed: 1, difficulty: 'normal', mission: MISSIONS[0]!.id });
    c.state.time = SIEGE_FROM * 5; expect(c.siege()).toBe(1);
  });
});
