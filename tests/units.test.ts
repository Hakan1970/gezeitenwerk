import { describe, expect, it } from 'vitest';
import { FACTIONS, TICK, UNITS } from '../src/shared/data';
import type { FactionId, Side, UnitKind, Vec2 } from '../src/shared/types';
import { World } from '../src/sim/world';
import { grant, inner, make, mine, run, site, solidAt } from './helpers';

const add = (w: World, k: UnitKind, dx: number, dz: number, side: 0 | 1 = 0): ReturnType<ReturnType<typeof inner>['addUnit']> =>
  inner(w).addUnit(k, side, w.starts[side].x + dx, w.starts[side].z + dz);
const gap = (a: Vec2, b: Vec2 & { radius: number }): number => Math.hypot(a.x - b.x, a.z - b.z) - b.radius;

describe('Pioniere', () => {
  it('reparieren von selbst in kurzer Entfernung, mit Rate und Ereignissen, und gehen zurück', () => {
    const w = make(), f = add(w, 'pioniere', 14, -14), k = add(w, 'panzer', 24, -14), from = { x: f.x, z: f.z };
    k.hp = 200;
    run(w, 5);
    expect(f.state).toBe('repair'); expect(f.targetId).toBe(k.id);
    const hp = k.hp; w.drainEvents();
    run(w, 4);
    expect(k.hp - hp).toBeCloseTo(4 * UNITS.pioniere.repair!.rate, 3);
    const ev = w.drainEvents().filter((e) => e.type === 'repair');
    expect(ev.length).toBe(8);
    expect(ev[0]).toMatchObject({ from: f.id, to: k.id });
    expect(gap(f, k)).toBeLessThanOrEqual(UNITS.pioniere.repair!.range);
    run(w, 25);
    expect(k.hp).toBe(k.maxHp);
    expect(f.state).toBe('idle');
    expect(Math.hypot(f.x - from.x, f.z - from.z)).toBeLessThan(4.5);
  });
  it('lassen weit Entferntes, Unfertiges und Gegner liegen', () => {
    const w = make(), f = add(w, 'pioniere', 14, -14), far = add(w, 'panzer', 45, -14), foe = add(w, 'laster', -16, 16, 1);
    foe.x = foe.px = f.x + 5; foe.z = foe.pz = f.z;
    w.command(1, { type: 'stop', ids: [foe.id] });
    for (const u of mine(w, 0, 'spaeher')) w.kill(u, null);
    w.kill(mine(w, 0, 'panzer').find((u) => u !== far) ?? foe, null);
    far.hp = 10;
    w.state.players[0].salt = 5000;
    grant(w, 0, 'kaserne');
    expect(w.command(0, { type: 'build', kind: 'fabrik', at: site(w, 'fabrik') }).ok).toBe(true);
    run(w, 8);
    expect(far.hp).toBe(10);
    expect(f.state).toBe('idle');
  });
  it('Befehl: laufen hin und folgen dem Ziel, auch zu Gebäuden; Unsinniges wird abgelehnt', () => {
    const w = make(5), f = add(w, 'pioniere', 8, -12), k = add(w, 'panzer', 20, 12), b = mine(w, 0, 'salzwerk')[0]!;
    k.hp = 5;
    expect(w.command(0, { type: 'repair', ids: [f.id], targetId: k.id }).ok).toBe(true);
    run(w, 6);
    w.command(0, { type: 'move', ids: [k.id], to: { x: w.starts[0].x + 10, z: w.starts[0].z - 40 } });
    const hp = k.hp;
    run(w, 12);
    expect(gap(f, k)).toBeLessThan(8);
    expect(k.hp).toBeGreaterThan(hp + 50);
    b.hp = b.maxHp - 100;
    expect(w.command(0, { type: 'repair', ids: [f.id], targetId: b.id }).ok).toBe(true);
    run(w, 30);
    expect(b.hp).toBe(b.maxHp);
    for (const [ids, targetId] of [[[f.id], f.id], [[k.id], b.id], [[f.id], b.id], [[f.id], mine(w, 1, 'kraftwerk')[0]!.id], [[f.id], 9999]] as [number[], number][]) {
      expect(w.command(0, { type: 'repair', ids, targetId }).ok).toBe(false);
    }
  });
  it('laufen im Angriffsmarsch mit, bleiben hinter den Kämpfern und kommen an', () => {
    const w = make(1), us = [0, 1, 2, 3].map((i) => add(w, 'panzer', 14 + i * 3.5, -16)), f = add(w, 'pioniere', 16, -20);
    const foe = inner(w).addUnit('panzer', 1, 80, 100), to = { x: 45, z: 60 };
    foe.maxHp = foe.hp = 1;
    w.command(0, { type: 'move', ids: [f, ...us].map((u) => u.id), to, attackMove: true });
    let ahead = 0;
    run(w, 4);
    run(w, 40, () => { if (us.some((u) => u.state === 'move')) { const d = (u: Vec2): number => Math.hypot(u.x - to.x, u.z - to.z); ahead = Math.max(ahead, Math.min(...us.map(d)) - d(f)); } });
    for (const u of [f, ...us]) { expect(u.state).toBe('idle'); expect(Math.hypot(u.x - to.x, u.z - to.z)).toBeLessThan(10); }
    expect(ahead).toBeLessThan(6);
  });
  it('reparieren im Vorbeigehen', () => {
    const w = make(1), f = add(w, 'pioniere', 14, -14), k = add(w, 'panzer', 18, -16);
    k.hp = 100;
    w.command(0, { type: 'move', ids: [f.id, k.id], to: { x: w.starts[0].x + 10, z: w.starts[0].z - 45 } });
    run(w, 2.5);
    expect(f.state).toBe('move');
    expect(k.hp).toBeGreaterThan(100);
  });
  it('versorgen auch Trupps', () => {
    const w = make(), f = add(w, 'pioniere', 14, -14), t = add(w, 'schuetzen', 22, -14);
    t.hp = 20;
    run(w, 14);
    expect(t.hp).toBe(t.maxHp);
    t.hp = 20;
    expect(w.command(0, { type: 'repair', ids: [f.id], targetId: t.id }).ok).toBe(true);
  });
  it('Stopp und Bewegung brechen die Reparatur ab', () => {
    const w = make(), f = add(w, 'pioniere', 14, -14), b = mine(w, 0, 'kommando')[0]!;
    b.hp = 100;
    w.command(0, { type: 'repair', ids: [f.id], targetId: b.id });
    run(w, 3);
    w.command(0, { type: 'move', ids: [f.id], to: { x: w.starts[0].x + 40, z: w.starts[0].z - 20 } });
    run(w, 12);
    expect(f.state).toBe('idle');
    expect(Math.hypot(f.x - b.x, f.z - b.z)).toBeGreaterThan(30);
  });
});

describe('Bastion', () => {
  for (const seed of [1, 5, 8, 23, 52, 85]) it(`Seed ${seed}: Gruppe mit Bastionen kommt über die Karte und bleibt nirgends hängen`, () => {
    const w = make(seed);
    w.placeBuilding('fabrik', 0, { x: w.starts[0].x + 14, z: w.starts[0].z - 12 });
    const kinds: UnitKind[] = ['bastion', 'panzer', 'bastion', 'haubitze', 'bastion', 'pioniere', 'spaeher', 'panzer'];
    const us = kinds.map((k, i) => w.placeUnit(k, 0, w.starts[0].x - 6 + i, w.starts[0].z + 8)), to = seed % 2 ? { x: 30, z: 30 } : { x: 130, z: 130 };
    w.command(0, { type: 'move', ids: us.map((u) => u.id), to });
    let bad = 0;
    run(w, 75, () => { for (const u of us) if (solidAt(w, u)) bad++; });
    expect(bad).toBe(0);
    for (const u of us) { expect(u.state).toBe('idle'); expect(Math.hypot(u.x - to.x, u.z - to.z)).toBeLessThan(14); }
  });
  it('steht in der Formation vorn', () => {
    const w = make(1), us = (['haubitze', 'panzer', 'spaeher', 'panzer', 'bastion', 'pioniere', 'panzer', 'bastion'] as UnitKind[]).map((k, i) => add(w, k, 14 + i * 2, -16));
    const c = { x: w.starts[0].x + 21, z: w.starts[0].z - 16 }, to = { x: 45, z: 75 };
    w.command(0, { type: 'move', ids: us.map((u) => u.id), to });
    const l = Math.hypot(to.x - c.x, to.z - c.z), along = (u: (typeof us)[number]): number => (u.goal!.x * (to.x - c.x) + u.goal!.z * (to.z - c.z)) / l;
    const worst = Math.min(...us.filter((u) => u.kind === 'bastion').map(along));
    for (const u of us) if (u.kind === 'haubitze' || u.kind === 'pioniere') expect(along(u)).toBeLessThan(worst);
  });
  it('ist langsam, verlässt das Fahrzeugwerk und schlägt vier Kampfpanzer mit Pionieren nicht schlechter als ohne', () => {
    const w = make(1, 'normal', false, { player: 'varnholt' });
    w.state.players[0].salt = 9999;
    grant(w, 0, 'lage');
    const b = w.placeBuilding('fabrik', 0, { x: w.starts[0].x + 14, z: w.starts[0].z - 12 });
    w.placeBuilding('kraftwerk', 0, { x: w.starts[0].x - 12, z: w.starts[0].z - 12 });
    run(w, TICK);
    expect(w.command(0, { type: 'train', buildingId: b.id, kind: 'bastion' }).ok).toBe(true);
    run(w, UNITS.bastion.time * 2 + 6);
    const k = mine(w, 0, 'bastion')[0]!;
    expect(k.state).toBe('idle');
    expect(solidAt(w, k)).toBe(false);
    const fight = (menders: number): number => {
      const g = make(1), hero = add(g, 'bastion', 20, -20);
      for (let i = 0; i < menders; i++) add(g, 'pioniere', 14, -14 - i * 3);
      for (let i = 0; i < 4; i++) inner(g).addUnit('panzer', 1, hero.x + 24, hero.z - 14 + i * 4);
      g.command(1, { type: 'move', ids: mine(g, 1, 'panzer').map((u) => u.id), to: hero, attackMove: true });
      run(g, 18);
      return hero.dead ? 0 : hero.hp;
    };
    expect(fight(2)).toBeGreaterThan(fight(0) + 100);
  });
});

describe('Länder', () => {
  const wade = (enemy: FactionId, kind: UnitKind = 'panzer'): { hp: number; slow: number } => {
    const w = new World({ seed: 2, difficulty: 'normal', enemy });
    inner(w).ai.step = () => {};
    run(w, 90);
    for (let z = 10; z < 150; z += 2.5) for (let x = 10; x < 130; x += 2.5) {
      let ok = true;
      for (let d = 0; d <= 20; d += 2.5) { const t = Math.floor(z / 2.5) * 64 + Math.floor((x + d) / 2.5); if (w.nav.solid[t] || !w.nav.wet[t] || w.nav.salt[t]) ok = false; }
      if (!ok) continue;
      const k = inner(w).addUnit(kind, 1, x, z);
      k.heading = Math.PI / 2;
      w.command(1, { type: 'move', ids: [k.id], to: { x: x + 20, z } });
      run(w, 1.5);
      expect(k.wading).toBe(true);
      return { hp: k.maxHp / UNITS[kind].hp, slow: k.vel / UNITS[kind].speed };
    }
    throw new Error('kein Wasser');
  };
  it('Thalvor fährt durchs Wasser ohne Tempoverlust (Trupps nicht) und ist zerbrechlicher, Varnholt nicht', () => {
    const t = wade('thalvor'), r = wade('varnholt');
    expect(t.hp).toBeCloseTo(FACTIONS.thalvor.hp, 2); expect(t.slow).toBeGreaterThan(0.9);
    expect(r.hp).toBe(1); expect(r.slow).toBeLessThan(0.6);
    expect(wade('thalvor', 'schuetzen').slow).toBeLessThan(0.6);
  });
  it('freies Spiel ohne Angabe: Varnholt', () => {
    expect(new World({ seed: 1, difficulty: 'leicht' }).state.factions).toEqual(['halmark', 'varnholt']);
  });
});

describe('Duelle', () => {
  /** Zwei Gruppen im Angriffsmarsch auf freiem Feld; Rest an Lebenspunkten von a minus b, jeweils 0..1 */
  const duel = (a: UnitKind, na: number, b: UnitKind, nb: number): number => {
    const w = make(1);
    w.nav.solid.fill(0); w.nav.rebuild();
    for (const u of w.units) w.kill(u, null);
    const put = (k: UnitKind, n: number, s: Side): number[] => Array.from({ length: n }, (_, i) => inner(w).addUnit(k, s, 80 + (s ? 12 : -12), 80 + (i - (n - 1) / 2) * 3).id);
    const A = put(a, na, 0), B = put(b, nb, 1), to = { x: 80, z: 80 };
    w.command(0, { type: 'move', ids: A, to, attackMove: true });
    w.command(1, { type: 'move', ids: B, to, attackMove: true });
    run(w, 60);
    const left = (ids: number[]): number => ids.reduce((s, id) => { const e = w.ent(id); return s + (e ? e.hp / e.maxHp : 0); }, 0) / ids.length;
    return left(A) - left(B);
  };
  it.each([
    ['panzer', 1, 'schuetzen', 1, 'einer gegen einen'],
    ['raketen', 7, 'panzer', 4, 'gleiche Kosten'],
    ['raketen', 2, 'panzer', 1, 'etwa gleiche Kosten'],
    ['panzer', 4, 'schuetzen', 14, 'gleiche Kosten'],
    ['schuetzen', 2, 'raketen', 1, 'gleiche Kosten'],
    ['schuetzen', 8, 'raketen', 4, 'gleiche Kosten'],
    ['spaeher', 1, 'raketen', 1, 'einer gegen einen'],
    ['spaeher', 4, 'raketen', 3, 'gleiche Kosten'],
  ] as [UnitKind, number, UnitKind, number, string][])('%s (%i) schlägt %s (%i), %s, von beiden Seiten', (a, na, b, nb) => {
    const x = duel(a, na, b, nb), y = -duel(b, nb, a, na);
    console.log(`Duell ${na} ${UNITS[a].name} gegen ${nb} ${UNITS[b].name}: Vorsprung ${x.toFixed(2)} / ${y.toFixed(2)}`);
    expect(Math.min(x, y)).toBeGreaterThan(0);
  });
  it('Flächenschaden trifft Trupps mit vsTruppe, Fahrzeuge voll', () => {
    const w = make(1);
    w.nav.solid.fill(0); w.nav.rebuild();
    for (const u of w.units) w.kill(u, null);
    const gun = inner(w).addUnit('bastion', 0, 70, 80), aim = inner(w).addUnit('panzer', 1, 82, 80);
    const foot = inner(w).addUnit('schuetzen', 1, 82, 84), car = inner(w).addUnit('laster', 1, 82, 75.8);
    for (const u of [gun, aim, foot, car]) { u.maxHp = u.hp = 1e6; u.eject = false; }
    w.command(0, { type: 'attack', ids: [gun.id], targetId: aim.id });
    w.command(1, { type: 'stop', ids: [car.id] });
    let shots = 0;
    const share = (u: typeof foot): number => 1 - 0.5 * Math.max(Math.hypot(u.x - aim.x, u.z - aim.z) - u.radius, 0) / UNITS.bastion.weapon!.splash!;
    run(w, 6, () => {
      for (const u of w.units) if (u !== gun) { u.x = u.px; u.z = u.pz; }
      for (const e of w.drainEvents()) if (e.type === 'hit' && e.splash === 3) shots++;
    });
    const d = UNITS.bastion.weapon!;
    expect(shots).toBeGreaterThan(0);
    expect(1e6 - car.hp).toBeCloseTo(shots * d.damage * 0.5 * share(car), 0);
    expect(1e6 - foot.hp).toBeCloseTo(shots * d.damage * 0.5 * share(foot) * d.vsTruppe!, 0);
  });
});

describe('Computergegner', () => {
  for (const level of ['leicht', 'normal', 'schwer'] as const) it(`${level}: baut Pioniere${level === 'leicht' ? ', aber keine Bastion' : ' und spät Bastionen'}`, () => {
    let pioniere = 0, bastion = 0;
    for (const seed of [1, 2, 3, 4]) {
      const w = make(seed, level, true);
      for (const b of w.buildings) if (b.side === 0) b.maxHp = b.hp = 1e9; // Partie offen halten
      run(w, 1100, () => { for (const e of w.drainEvents()) if (e.type === 'trained' && e.side === 1) { if (e.kind === 'pioniere') pioniere++; if (e.kind === 'bastion') bastion++; } });
    }
    console.log(`KI ${level}: ${pioniere} Pioniere, ${bastion} Bastionen in 4 Partien`);
    expect(pioniere).toBeGreaterThan(0);
    if (level === 'leicht') expect(bastion).toBe(0); else expect(bastion).toBeGreaterThan(0);
  }, 60000);
  it('verstärkt gegen Kampfpanzer die Raketentrupps, gegen Trupps die Schützen', () => {
    const share = (foe: UnitKind): number => {
      let raketen = 0, all = 0;
      for (const seed of [1, 2, 3]) {
        const w = make(seed, 'normal', true);
        for (const b of w.buildings) if (b.side === 0) b.maxHp = b.hp = 1e9;
        // ein Trupp davon steht dauerhaft in Sichtweite der gegnerischen Basis
        for (let i = 0; i < 6; i++) { const u = w.placeUnit(foe, 0, w.starts[1].x - 24, w.starts[1].z + 24); u.maxHp = u.hp = 1e9; w.command(0, { type: 'stop', ids: [u.id] }); }
        for (const b of w.buildings) if (b.side === 1) b.maxHp = b.hp = 1e9;
        run(w, 500, () => { for (const e of w.drainEvents()) if (e.type === 'trained' && e.side === 1) { if (e.kind === 'raketen') raketen++; if (e.kind === 'raketen' || e.kind === 'schuetzen') all++; } });
      }
      expect(all).toBeGreaterThan(10);
      return raketen / all;
    };
    const tank = share('panzer'), foot = share('schuetzen');
    console.log(`Anteil Raketentrupps: ${tank.toFixed(2)} gegen Panzer, ${foot.toFixed(2)} gegen Trupps`);
    expect(tank).toBeGreaterThan(foot + 0.3);
  }, 60000);
  for (const level of ['leicht', 'normal', 'schwer'] as const) it(`${level}: mischt Trupps und Fahrzeuge`, () => {
    const w = make(2, level, true), n = { trupp: 0, fahrzeug: 0 };
    for (const b of w.buildings) if (b.side === 0) b.maxHp = b.hp = 1e9;
    run(w, 600, () => { for (const e of w.drainEvents()) if (e.type === 'trained' && e.side === 1 && e.kind !== 'laster') n[UNITS[e.kind].armor]++; });
    console.log(`KI ${level}, 10 min: ${n.trupp} Trupps, ${n.fahrzeug} Fahrzeuge`);
    expect(mine(w, 1, 'kaserne').length).toBeGreaterThan(0);
    expect(n.trupp / (n.trupp + n.fahrzeug)).toBeGreaterThan(0.25);
    expect(n.trupp / (n.trupp + n.fahrzeug)).toBeLessThan(0.75);
  }, 60000);
});
