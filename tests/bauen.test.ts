import { describe, expect, it } from 'vitest';
import { BUILDINGS, EXTRA_BUILDER, POWERS, START_SALT, UNITS, WRECK_SECONDS, WRECK_SHARE, costOf } from '../src/shared/data';
import type { BuildingKind, Vec2 } from '../src/shared/types';
import type { Ent, World } from '../src/sim/world';
import { rival } from './duel';
import { erect, flat, grant, inner, make, mine, run, site, solidAt } from './helpers';

const why = (r: { ok: boolean; reason?: string }): string => r.reason ?? 'ok';
const ids = (us: Ent[]): number[] => us.map((u) => u.id);
const order = (w: World, us: Ent[], kind: BuildingKind, at: Vec2 = site(w, kind)): string => why(w.command(0, { type: 'build', ids: ids(us), kind, at }));
/** steht das Baufahrzeug außerhalb der Grundfläche und kommt es noch zum Gegner? */
const free = (w: World, u: Ent): boolean => !solidAt(w, u) && w.nav.comp[w.nav.nearestFree(u.x, u.z)] === w.nav.mainComp();

/** Bauplatz mit etwas Anfahrt */
const away = (w: World): Vec2 => {
  for (let a = 0; a < 6.28; a += 0.2) {
    const at = { x: w.starts[0].x + Math.sin(a) * 24, z: w.starts[0].z + Math.cos(a) * 24 };
    if (w.canPlace(0, 'kaserne', at).ok && mine(w, 0, 'bauwagen').every((u) => Math.hypot(u.x - at.x, u.z - at.z) > 14)) return at;
  }
  throw new Error('kein Bauplatz');
};

describe('Baufahrzeug', () => {
  it('Salz sofort, Bau erst bei Ankunft, danach steht das Baufahrzeug neben dem Bau', () => {
    const w = make(), p = w.state.players[0], [a] = mine(w, 0, 'bauwagen'), n = w.buildings.length;
    const at = away(w);
    p.salt = START_SALT;
    expect(order(w, [a!], 'kaserne', at)).toBe('ok');
    expect(p.salt).toBe(START_SALT - BUILDINGS.kaserne.cost);
    expect([a!.state, w.buildings.length]).toEqual(['build', n]);
    let began = 0, done = 0;
    run(w, 30, () => {
      const b = mine(w, 0, 'kaserne')[0];
      if (b && !began) { began = w.state.time; expect(b.progress).toBeLessThan(0.05); }
      if (b && b.progress >= 1 && !done) done = w.state.time;
    });
    expect(began).toBeGreaterThan(0.5);
    expect(done - began).toBeCloseTo(BUILDINGS.kaserne.time, 0);
    expect(mine(w, 0, 'kaserne')[0]!.hp).toBeCloseTo(BUILDINGS.kaserne.hp, 3);
    expect(a!.state).toBe('idle');
    expect(free(w, a!)).toBe(true);
    expect(Math.max(Math.abs(a!.x - at.x), Math.abs(a!.z - at.z))).toBeGreaterThan(BUILDINGS.kaserne.footprint * 1.25 + 2.5);
  });
  it('gibt das Salz genau einmal zurück: beim Umlenken, beim Stopp und wenn das Fahrzeug zerstört wird', () => {
    for (const end of ['move', 'stop', 'tod'] as const) {
      const w = make(), p = w.state.players[0], us = mine(w, 0, 'bauwagen');
      for (const l of mine(w, 0, 'laster')) w.command(0, { type: 'stop', ids: [l.id] });
      const at = away(w);
      expect(order(w, us, 'kraftwerk', at)).toBe('ok');
      expect(why(w.canPlace(0, 'turm', at))).toBe('Hier ist schon ein Bau geplant.');
      const drop = (u: Ent): void => {
        if (end === 'tod') { w.kill(u, 1); w.step(); } else if (end === 'stop') w.command(0, { type: 'stop', ids: [u.id] });
        else w.command(0, { type: 'move', ids: [u.id], to: w.starts[0] });
      };
      run(w, 0.3);
      drop(us[0]!);
      expect(p.salt).toBe(START_SALT - BUILDINGS.kraftwerk.cost); // das zweite Fahrzeug hat den Auftrag noch
      drop(us[1]!);
      expect(p.salt).toBe(START_SALT);
      run(w, 5);
      expect([p.salt, mine(w, 0, 'kraftwerk').length]).toEqual([START_SALT, 1]);
      expect(why(w.canPlace(0, 'turm', at))).toBe('ok');
    }
  });
  it('ohne Baufahrzeug ruht der Bau, construct setzt ihn fort, Helfer beschleunigen ihn', () => {
    const w = make(), us = mine(w, 0, 'bauwagen');
    order(w, [us[0]!], 'salzwerk');
    while (!mine(w, 0, 'salzwerk')[1]) w.step();
    const b = mine(w, 0, 'salzwerk')[1]!, salt = w.state.players[0].salt;
    run(w, 3);
    const one = b.progress;
    expect(one).toBeCloseTo(3 / BUILDINGS.salzwerk.time, 1);
    w.command(0, { type: 'stop', ids: ids(us) });
    run(w, 0.2);
    const still = b.progress;
    run(w, 5);
    expect(b.progress).toBe(still);
    expect(w.state.players[0].salt).toBeGreaterThanOrEqual(salt); // Angefangenes wird nicht erstattet
    expect(w.command(0, { type: 'construct', ids: ids(us), targetId: b.id }).ok).toBe(true);
    for (let i = 0; i < 400 && !us.every((u) => u.working); i++) w.step();
    const at = b.progress;
    run(w, 2);
    expect(b.progress - at).toBeCloseTo((2 / BUILDINGS.salzwerk.time) * (1 + EXTRA_BUILDER), 3);
    run(w, 12);
    expect(b.progress).toBe(1);
    expect(why(w.command(0, { type: 'construct', ids: ids(us), targetId: b.id }))).toContain('fertig');
  });
  it('arbeitet mehrere Aufträge nacheinander ab', () => {
    const w = make(), [a] = mine(w, 0, 'bauwagen');
    w.state.players[0].salt = 5000;
    for (let i = 0; i < 3; i++) expect(order(w, [a!], 'kraftwerk')).toBe('ok');
    expect(w.planned(0)).toHaveLength(3);
    run(w, 60);
    expect(mine(w, 0, 'kraftwerk').filter((b) => b.progress >= 1)).toHaveLength(4);
    expect([a!.state, w.planned(0).length]).toEqual(['idle', 0]);
  });
  it('steht bei der Ankunft etwas im Weg, verfällt der Auftrag mit Erstattung', () => {
    const w = make(), p = w.state.players[0], [a] = mine(w, 0, 'bauwagen'), at = away(w);
    for (const l of mine(w, 0, 'laster')) w.command(0, { type: 'stop', ids: [l.id] });
    order(w, [a!], 'turm', at);
    w.placeBuilding('kaserne', 1, at);
    run(w, 10);
    expect([p.salt, a!.state, mine(w, 0, 'turm').length]).toEqual([START_SALT, 'idle', 0]);
  });
  it('lehnt Unsinn mit klaren Gründen ab', () => {
    const w = make(), [a] = mine(w, 0, 'bauwagen'), l = mine(w, 0, 'laster')[0]!, hq = mine(w, 0, 'kommando')[0]!;
    expect(order(w, [l], 'kraftwerk')).toContain('Baufahrzeuge');
    expect(order(w, [a!], 'fabrik', w.starts[0])).toContain('Kaserne');
    expect(why(w.command(0, { type: 'construct', ids: [l.id], targetId: hq.id }))).toContain('Baufahrzeuge');
    expect(why(w.command(0, { type: 'construct', ids: [a!.id], targetId: mine(w, 1, 'kommando')[0]!.id }))).toContain('nicht mehr');
    expect(why(w.command(1, { type: 'build', ids: [a!.id], kind: 'kraftwerk', at: w.starts[1] }))).toContain('Baufahrzeuge');
  });
  it('kein Bau trennt das Gelände: niemand wird eingemauert, auch bei dichter Bebauung', () => {
    for (const seed of [1, 2, 3]) {
      const w = make(seed), us = mine(w, 0, 'bauwagen'), add = (w as unknown as { addBuilding(k: BuildingKind, s: 0, at: Vec2, done: boolean): Ent }).addBuilding.bind(w);
      w.fogs[0].fill(1);
      let n = 0;
      for (let z = 5; z < 155; z += 2.5) for (let x = 5; x < 155; x += 2.5) if (w.canPlace(0, 'turm', { x, z }).ok) { add('turm', 0, { x, z }, true); n++; }
      expect(n).toBeGreaterThan(80);
      // alles Freie hängt weiter zusammen
      const comps = new Set<number>();
      for (let t = 0; t < 64 * 64; t++) if (!w.nav.solid[t]) comps.add(w.nav.comp[t]!);
      expect(comps.size).toBe(1);
      run(w, 3);
      for (const u of us) expect(free(w, u)).toBe(true);
    }
  });
  it('Kommandozentrale lässt sich fern der Basis gründen und bildet Baufahrzeuge aus', () => {
    const w = make();
    w.state.players[0].salt = 9000;
    w.fogs[0].fill(1);
    for (const b of w.buildings) if (b.side === 0) w.kill(b, null);
    w.step();
    expect(w.state.winner).toBeNull();
    let at: Vec2 | null = null;
    for (let z = 20; z < 140 && !at; z += 2.5) for (let x = 20; x < 140 && !at; x += 2.5) if (w.canPlace(0, 'kommando', { x, z }).ok && Math.hypot(x - w.starts[0].x, z - w.starts[0].z) > 60) at = { x, z };
    const hq = erect(w, 'kommando', 0, at!);
    expect(Math.hypot(hq.x - at!.x, hq.z - at!.z)).toBeLessThan(3);
    expect(w.command(0, { type: 'train', buildingId: hq.id, kind: 'bauwagen' }).ok).toBe(true);
    run(w, UNITS.bauwagen.time * 2 + 1);
    expect(mine(w, 0, 'bauwagen')).toHaveLength(3);
  });
});

describe('Wracks', () => {
  it('entstehen nur aus Fahrzeugen, tragen einen Teil des Preises und verfallen', () => {
    const w = flat({ player: 'varnholt' }), t = w.addUnit('panzer', 0, 80, 80), s = w.addUnit('schuetzen', 0, 90, 80);
    w.kill(t, 1); w.kill(s, 1); w.step();
    const ks = [...w.state.wrecks.values()];
    expect(ks).toHaveLength(1);
    expect(ks[0]).toMatchObject({ kind: 'panzer', side: 0, x: 80, z: 80, salt: Math.round(costOf('varnholt', 'panzer') * WRECK_SHARE) });
    run(w, WRECK_SECONDS - 1);
    expect(w.state.wrecks.size).toBe(1);
    run(w, 2);
    expect(w.state.wrecks.size).toBe(0);
  });
  it('Pioniere bergen sie und nehmen sich das nächste vor; andere Völker und Einheiten dürfen nicht', () => {
    const w = flat({ player: 'varnholt', enemy: 'halmark' }), f = w.addUnit('pioniere', 0, 70, 80), g = w.addUnit('pioniere', 1, 130, 130), p = w.state.players[0];
    for (const x of [80, 86]) w.kill(w.addUnit('panzer', 1, x, 80), 0);
    for (const l of mine(w, 0, 'laster')) w.kill(l, null);
    w.step(); run(w, 0.3); w.drainEvents();
    const [a, b] = [...w.state.wrecks.values()], salt = p.salt;
    expect(why(w.command(1, { type: 'salvage', ids: [g.id], wreckId: a!.id }))).toContain('Volk');
    expect(why(w.command(0, { type: 'salvage', ids: ids(mine(w, 0, 'bauwagen')), wreckId: a!.id }))).toContain('Pioniere');
    expect(why(w.command(0, { type: 'salvage', ids: [f.id], wreckId: 9999 }))).toContain('nicht mehr');
    expect(w.command(0, { type: 'salvage', ids: [f.id], wreckId: a!.id }).ok).toBe(true);
    run(w, 1);
    expect(f.state).toBe('salvage');
    run(w, 20);
    expect([w.state.wrecks.size, f.state, p.salt]).toEqual([0, 'idle', salt + a!.salt + b!.salt]);
    expect(w.drainEvents().filter((e) => e.type === 'salvage')).toMatchObject([{ side: 0, amount: a!.salt }, { side: 0, amount: b!.salt }]);
  });
  it('Großbergung räumt nur ihr Gebiet und verlangt Wracks darin', () => {
    const w = make(1, 'normal', false, { player: 'varnholt' }), at = { x: w.starts[0].x + 14, z: w.starts[0].z - 14 }, p = w.state.players[0];
    grant(w, 0, 'lage');
    p.powers.find((o) => o.id === 'bergung')!.ready = 0;
    for (const l of mine(w, 0, 'laster')) w.kill(l, null);
    expect(why(w.command(0, { type: 'power', power: 'bergung', at }))).toContain('keine Wracks');
    for (const d of [0, 4, POWERS.bergung.r + 6]) w.kill(inner(w).addUnit('panzer', 1, at.x, at.z - d), 0);
    w.step();
    const each = [...w.state.wrecks.values()][0]!.salt, salt = p.salt;
    expect(w.command(0, { type: 'power', power: 'bergung', at }).ok).toBe(true);
    run(w, POWERS.bergung.seconds + 0.2);
    expect([p.salt - salt, w.state.wrecks.size]).toEqual([2 * each - POWERS.bergung.cost, 1]);
  });
});

describe('Computer und Baufahrzeuge', () => {
  it('ersetzt verlorene Baufahrzeuge und setzt Angefangenes fort', () => {
    const w = make(2, 'normal', true);
    for (let i = 0; i < 4000 && !w.buildings.some((b) => b.side === 1 && b.progress < 1); i++) w.step();
    const b = w.buildings.find((o) => o.side === 1 && o.progress < 1)!;
    expect(b).toBeDefined();
    for (const u of mine(w, 1, 'bauwagen')) w.kill(u, 0);
    w.step();
    const stuck = b.progress;
    run(w, 60);
    expect(mine(w, 1, 'bauwagen').length).toBeGreaterThan(0);
    expect(b.progress).toBeGreaterThan(stuck);
    run(w, 30);
    expect(b.progress).toBe(1);
  });
  it('gründet eine neue Kommandozentrale, wenn die alte fällt', () => {
    const w = make(3, 'normal', true);
    run(w, 200);
    w.state.players[1].salt = 6000;
    w.kill(mine(w, 1, 'kommando')[0]!, 0);
    run(w, 130);
    expect(mine(w, 1, 'kommando').some((b) => b.progress >= 1)).toBe(true);
  });
  it('Varnholt birgt Wracks, Thalvor ruft Konvois, beide gehen ans mittlere Salz', () => {
    let salvage = 0, convoy = 0, far = 0;
    for (const seed of [3, 4]) {
      const w = make(seed, 'normal', true, { player: 'varnholt', enemy: 'thalvor' }), me = rival(w, 'normal', seed);
      while (w.state.winner === null && w.state.time < 1100) {
        w.step(); me.step();
        for (const e of w.drainEvents()) {
          if (e.type === 'salvage') salvage += e.amount;
          if (e.type === 'power' && e.power === 'konvoi') convoy++;
          if (e.type === 'built' && e.kind === 'salzwerk') { const b = w.ent(e.id)!, h = w.starts[e.side]; if (Math.hypot(b.x - h.x, b.z - h.z) > 48) far++; }
        }
      }
    }
    expect(salvage).toBeGreaterThan(300); expect(convoy).toBeGreaterThan(1); expect(far).toBeGreaterThan(0);
  }, 30000);
  it('schwer schlägt leicht deutlich, auf beiden Seiten', () => {
    for (const [a, b] of [['schwer', 'leicht'], ['leicht', 'schwer']] as const) for (const seed of [1, 2]) {
      const w = make(seed, b, true), me = rival(w, a, seed);
      while (w.state.winner === null && w.state.time < 1500) { w.step(); me.step(); }
      expect(w.state.winner).toBe(a === 'schwer' ? 0 : 1);
    }
  }, 30000);
});
