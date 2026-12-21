import { describe, expect, it } from 'vitest';
import { BUILDINGS, START_SALT, TIDE_HIGH, TIDE_LOW, UNITS } from '../src/shared/data';
import type { GameEvent } from '../src/shared/types';
import { grant, inner, make, mine, run, site, solidAt } from './helpers';

const reason = (r: { ok: boolean; reason?: string }): string => r.reason ?? 'ok';

describe('Start und Wirtschaft', () => {
  it('beide Seiten starten gleich', () => {
    const w = make();
    for (const s of [0, 1] as const) {
      expect(['kommando', 'kraftwerk', 'salzwerk', 'laster'].map((k) => mine(w, s, k).length)).toEqual([1, 1, 1, 2]);
      expect(w.state.players[s].salt).toBe(START_SALT);
    }
  });
  it('Förderlaster liefern von selbst Salz ab', () => {
    const w = make();
    run(w, 90);
    expect(w.state.players[0].stats.mined).toBeGreaterThan(400);
    expect(w.state.players[0].salt).toBe(START_SALT + w.state.players[0].stats.mined);
    expect(w.drainEvents().some((e) => e.type === 'deposit')).toBe(true);
    expect(w.drainEvents()).toEqual([]);
  });
  it('weggeschickte Laster nehmen die Arbeit wieder auf, gestoppte nicht', () => {
    const w = make(3), [a, b] = mine(w, 0, 'laster');
    w.command(0, { type: 'move', ids: [a!.id], to: { x: w.starts[0].x + 14, z: w.starts[0].z } });
    w.command(0, { type: 'stop', ids: [b!.id] });
    run(w, 40);
    expect(['harvest', 'return']).toContain(a!.state);
    expect(b!.state).toBe('idle');
  });
  it('die Flut füllt Salz nach', () => {
    const w = make(), s = w.salts()[20]!;
    s.amount = 0;
    run(w, 130);
    expect(s.amount).toBeGreaterThan(0);
  });
});

describe('Bauen', () => {
  it('nennt verständliche Gründe', () => {
    const w = make(), h = w.starts[0];
    expect(reason(w.canPlace(0, 'kraftwerk', { x: -20, z: 50 }))).toContain('Außerhalb');
    expect(reason(w.canPlace(0, 'kraftwerk', w.starts[1]))).toContain('erkundet');
    expect(reason(w.canPlace(0, 'kraftwerk', h))).toContain('anderen Gebäude');
    expect(reason(w.canPlace(0, 'kommando', h))).toContain('nicht gebaut');
    w.fogs[0].fill(1);
    expect(reason(w.canPlace(0, 'kraftwerk', w.starts[1]))).toContain('Zu weit');
    w.state.players[0].salt = 10;
    expect(reason(w.command(0, { type: 'build', kind: 'turm', at: site(w, 'turm') }))).toContain('Nicht genug Salz');
  });
  it('lehnt Flutland, Fels und Salzfelder ab', () => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4]) {
      const w = make(seed);
      w.fogs[0].fill(1);
      // Basis künstlich in der Kartenmitte, damit jede Bodenart in Reichweite liegt
      for (let x = 30; x < 130; x += 10) (w as unknown as { addBuilding(...a: unknown[]): void }).addBuilding('kraftwerk', 0, { x, z: 80 }, true);
      for (let z = 5; z < 155; z += 2.5) for (let x = 5; x < 155; x += 2.5) seen.add(reason(w.canPlace(0, 'turm', { x, z })));
    }
    const all = [...seen].join('|');
    for (const t of ['Fels', 'Flut', 'Salzfeld', 'ok']) expect(all).toContain(t);
  });
  it('baut über die Zeit, Salzwerk bringt einen Förderlaster, Verkauf gibt die Hälfte zurück', () => {
    const w = make(), p = w.state.players[0];
    expect(w.command(0, { type: 'build', kind: 'salzwerk', at: site(w, 'salzwerk') }).ok).toBe(true);
    expect(p.salt).toBe(START_SALT - BUILDINGS.salzwerk.cost);
    const b = mine(w, 0, 'salzwerk')[1]!;
    run(w, 7);
    expect(b.progress).toBeGreaterThan(0.4); expect(b.progress).toBeLessThan(0.6);
    run(w, 9);
    expect(b.progress).toBe(1); expect(b.hp).toBeCloseTo(b.maxHp, 3);
    expect(mine(w, 0, 'laster').length).toBe(3);
    const before = p.salt;
    expect(w.command(0, { type: 'sell', buildingId: b.id }).ok).toBe(true);
    expect(p.salt - before).toBe(300);
    expect(w.state.entities.has(b.id)).toBe(false);
    expect(reason(w.command(0, { type: 'sell', buildingId: mine(w, 0, 'kommando')[0]!.id }))).toContain('nicht verkauft');
  });
  it('schiebt Einheiten aus dem Bauplatz', () => {
    const w = make();
    grant(w, 0, 'kaserne');
    const at = site(w, 'fabrik');
    const us = [0, 1, 2, 3].map((i) => inner(w).addUnit('panzer', 0, at.x + i - 1.5, at.z + 0.5));
    expect(w.command(0, { type: 'build', kind: 'fabrik', at }).ok).toBe(true);
    run(w, 1.5);
    for (const u of us) expect(solidAt(w, u)).toBe(false);
  });
  it('Warteschlange: höchstens 5, Abbruch erstattet, fertige Einheit erscheint', () => {
    const w = make(), p = w.state.players[0], lf = mine(w, 0, 'kommando')[0]!;
    p.salt = 5000;
    for (let i = 0; i < 5; i++) expect(w.command(0, { type: 'train', buildingId: lf.id, kind: 'laster' }).ok).toBe(true);
    expect(reason(w.command(0, { type: 'train', buildingId: lf.id, kind: 'laster' }))).toContain('voll');
    expect(reason(w.command(0, { type: 'train', buildingId: lf.id, kind: 'panzer' }))).not.toBe('ok');
    expect(w.command(0, { type: 'cancelTrain', buildingId: lf.id, index: 4 }).ok).toBe(true);
    expect(p.salt).toBe(5000 - 4 * UNITS.laster.cost);
    run(w, 10);
    expect(mine(w, 0, 'laster').length).toBe(3);
    p.unitCap = 3;
    expect(reason(w.command(0, { type: 'train', buildingId: lf.id, kind: 'laster' }))).toContain('Einheitenlimit');
  });
  it('Kaserne: bildet Trupps aus, hat einen Sammelpunkt, baut keine Fahrzeuge', () => {
    const w = make(), p = w.state.players[0];
    p.salt = 5000;
    expect(w.command(0, { type: 'build', kind: 'kaserne', at: site(w, 'kaserne') }).ok).toBe(true);
    run(w, BUILDINGS.kaserne.time + 1);
    const b = mine(w, 0, 'kaserne')[0]!, to = { x: w.starts[0].x + 26, z: w.starts[0].z - 20 };
    expect(w.command(0, { type: 'rally', buildingId: b.id, to }).ok).toBe(true);
    expect(reason(w.command(0, { type: 'rally', buildingId: mine(w, 0, 'kraftwerk')[0]!.id, to }))).toContain('Sammelpunkt');
    expect(w.command(0, { type: 'train', buildingId: b.id, kind: 'panzer' }).ok).toBe(false);
    const kinds = ['schuetzen', 'raketen', 'pioniere'] as const;
    for (const kind of kinds) expect(w.command(0, { type: 'train', buildingId: b.id, kind }).ok).toBe(true);
    run(w, 40);
    for (const kind of kinds) {
      const u = mine(w, 0, kind)[0]!;
      expect(u.state).toBe('idle');
      expect(Math.hypot(u.x - to.x, u.z - to.z)).toBeLessThan(6);
    }
    expect(reason(w.command(0, { type: 'harvest', ids: [mine(w, 0, 'schuetzen')[0]!.id], saltId: w.salts()[0]!.id }))).toBe('Nur Förderlaster können Salz abbauen.');
    expect(reason(w.command(0, { type: 'repair', ids: [mine(w, 0, 'schuetzen')[0]!.id], targetId: b.id }))).toBe('Reparieren können nur Pioniere.');
  });
  it('Strommangel halbiert die Produktion und schaltet Türme ab', () => {
    const w = make(), lf = mine(w, 0, 'kommando')[0]!, h = w.starts[0];
    const t = (w as unknown as { addBuilding(...a: unknown[]): ReturnType<typeof mine>[number] }).addBuilding('turm', 0, site(w, 'turm'), true);
    w.kill(mine(w, 0, 'kraftwerk')[0]!, null);
    w.step();
    const p = w.state.players[0];
    expect([p.powerMade, p.powerUsed]).toEqual([20, 30]);
    w.command(0, { type: 'train', buildingId: lf.id, kind: 'laster' });
    run(w, 9.5);
    expect(lf.queue[0]!.progress).toBeGreaterThan(0.45); expect(lf.queue[0]!.progress).toBeLessThan(0.6);
    for (const u of mine(w, 0, 'spaeher')) w.kill(u, null);
    const foe = inner(w).addUnit('laster', 1, t.x + 8, t.z);
    inner(w).ai.step = () => {};
    w.command(1, { type: 'stop', ids: [foe.id] });
    run(w, 5);
    expect(foe.hp).toBe(foe.maxHp);
    w.command(0, { type: 'build', kind: 'kraftwerk', at: site(w, 'kraftwerk') });
    run(w, 16);
    expect(foe.hp).toBeLessThan(foe.maxHp);
    expect(h).toBeDefined();
  });
});

describe('Gezeiten', () => {
  it('durchläuft alle Phasen, stetig und mit Ereignissen', () => {
    const w = make(), phases: string[] = [];
    let last = w.state.tide.level, jump = 0;
    run(w, 135, () => {
      jump = Math.max(jump, Math.abs(w.state.tide.level - last)); last = w.state.tide.level;
      for (const e of w.drainEvents() as GameEvent[]) if (e.type === 'tide') { phases.push(e.phase); }
      if (w.state.tide.phase === 'flut') expect(w.state.tide.level).toBe(TIDE_HIGH);
      if (w.state.tide.phase === 'ebbe') expect(w.state.tide.level).toBe(TIDE_LOW);
    });
    expect(phases).toEqual(['steigt', 'flut', 'faellt', 'ebbe']);
    expect(jump).toBeLessThan(0.03);
  });
  it('Waten bremst Fahrzeuge und Trupps, Spähwagen nicht', () => {
    const w = make(2);
    run(w, 90);
    // größte tiefe Wasserfläche suchen
    let p: { x: number; z: number } | null = null;
    for (let z = 10; z < 150 && !p; z += 2.5) for (let x = 10; x < 130 && !p; x += 2.5) {
      let ok = true;
      for (let d = 0; d <= 20; d += 2.5) if (w.nav.isSolid(x + d, z) || !w.nav.wet[Math.floor(z / 2.5) * 64 + Math.floor((x + d) / 2.5)] || w.nav.salt[Math.floor(z / 2.5) * 64 + Math.floor((x + d) / 2.5)]) ok = false;
      if (ok) p = { x, z };
    }
    expect(p).not.toBeNull();
    const k = inner(w).addUnit('panzer', 0, p!.x, p!.z), l = inner(w).addUnit('spaeher', 0, p!.x, p!.z), t = inner(w).addUnit('schuetzen', 0, p!.x, p!.z);
    for (const u of [k, l, t]) { u.heading = Math.PI / 2; w.command(0, { type: 'move', ids: [u.id], to: { x: p!.x + 20, z: p!.z } }); }
    run(w, 1.5);
    expect(k.wading).toBe(true);
    expect(k.vel).toBeLessThan(UNITS.panzer.speed * 0.6);
    expect(t.vel).toBeLessThan(UNITS.schuetzen.speed * 0.6);
    expect(l.vel).toBeGreaterThan(UNITS.spaeher.speed * 0.9);
  });
});

describe('Bewegung', () => {
  for (const seed of [1, 5, 8]) it(`Seed ${seed}: 30 Einheiten kommen in der fernen Ecke an, nie im Fels`, () => {
    const w = make(seed), h = w.starts[0], kinds = ['spaeher', 'panzer', 'haubitze'] as const;
    const us = Array.from({ length: 30 }, (_, i) => inner(w).addUnit(kinds[i % 3]!, 0, h.x + 8 + (i % 6) * 3, h.z - 8 - Math.floor(i / 6) * 3));
    const to = seed % 2 ? { x: 30, z: 30 } : { x: 130, z: 130 }; // Kartenecke, abseits des Gegners
    run(w, 1);
    w.command(0, { type: 'move', ids: us.map((u) => u.id), to });
    let bad = 0;
    run(w, 60, () => { for (const u of w.units) if (solidAt(w, u) && !u.eject) bad++; });
    expect(bad).toBe(0);
    for (const u of us) { expect(u.state).toBe('idle'); expect(Math.hypot(u.x - to.x, u.z - to.z)).toBeLessThan(20); }
    let overlap = 0, drift = 0;
    for (const a of us) for (const b of us) if (a.id < b.id && Math.hypot(a.x - b.x, a.z - b.z) < (a.radius + b.radius) * 0.8) overlap++;
    expect(overlap).toBe(0);
    run(w, 5, () => { for (const u of us) drift += Math.hypot(u.x - u.px, u.z - u.pz); });
    expect(drift).toBeLessThan(1);
  });
  it('zwei Gruppen kommen im Gegenverkehr aneinander vorbei', () => {
    const w = make(5), h = w.starts[0], a = { x: h.x + 4, z: h.z - 14 }, b = { x: h.x + 14, z: h.z + 14 };
    const A = Array.from({ length: 12 }, (_, i) => inner(w).addUnit('panzer', 0, a.x + (i % 4) * 3, a.z - Math.floor(i / 4) * 3));
    const B = Array.from({ length: 12 }, (_, i) => inner(w).addUnit('panzer', 0, b.x + (i % 4) * 3, b.z - Math.floor(i / 4) * 3));
    w.command(0, { type: 'move', ids: A.map((u) => u.id), to: b });
    w.command(0, { type: 'move', ids: B.map((u) => u.id), to: a });
    const all = [...A, ...B], slots = all.map((u) => ({ ...u.goal! }));
    run(w, 25);
    // jeder nahe an seinem zugeteilten Platz; im dichten Gedränge rückt mancher ein Stück daneben
    all.forEach((u, i) => { expect(u.state).toBe('idle'); expect(Math.hypot(u.x - slots[i]!.x, u.z - slots[i]!.z)).toBeLessThan(8); });
  });
  it('Ziel im Fels führt zur nächsten freien Stelle', () => {
    const w = make(1), u = mine(w, 0, 'spaeher')[0]!;
    const i = w.state.map.blocked.findIndex((b, k) => b === 1 && k % 64 > 8 && k % 64 < 55 && k > 64 * 8 && k < 64 * 55);
    w.command(0, { type: 'move', ids: [u.id], to: { x: ((i % 64) + 0.5) * 2.5, z: (Math.floor(i / 64) + 0.5) * 2.5 } });
    run(w, 40);
    expect(u.state).toBe('idle'); expect(solidAt(w, u)).toBe(false);
  });
});

describe('Kampf und Nebel', () => {
  it('untätige Einheiten schießen zurück, Tod wird gezählt und gemeldet', () => {
    const w = make(), f = w.starts[0];
    const a = inner(w).addUnit('panzer', 0, f.x + 12, f.z - 12), b = inner(w).addUnit('spaeher', 1, f.x + 22, f.z - 22);
    run(w, 12);
    expect(w.state.entities.has(b.id)).toBe(false);
    expect(a.hp).toBeGreaterThan(0);
    expect(w.state.players[0].stats.killed).toBe(1); expect(w.state.players[1].stats.lost).toBe(1);
    const ev = w.drainEvents();
    for (const t of ['shot', 'hit', 'death']) expect(ev.some((e) => e.type === t)).toBe(true);
  });
  it('Panzerhaubitze trifft Gebäude außerhalb seiner Sicht nur mit Aufklärer', () => {
    const w = make(1), foe = mine(w, 1, 'kommando')[0]!;
    for (const u of w.units) if (u.side === 1) w.kill(u, null);
    const r = inner(w).addUnit('haubitze', 0, foe.x - 22, foe.z + 24);
    r.hold = true;
    run(w, 0.5);
    expect(w.visible(0, foe)).toBe(false);
    const hp = foe.hp;
    run(w, 3);
    expect(foe.hp).toBe(hp);
    inner(w).addUnit('spaeher', 0, foe.x - 10, foe.z + 10);
    w.command(0, { type: 'attack', ids: [r.id], targetId: foe.id });
    run(w, 12);
    expect(foe.hp).toBeLessThan(hp);
  });
  it('Angriffsbewegung räumt Gegner aus und geht dann weiter; Warnung ist gedrosselt', () => {
    const w = make(1), h = w.starts[0];
    const us = [0, 1, 2, 3, 4].map((i) => inner(w).addUnit('panzer', 1, h.x + 26, h.z - 26 + i * 3.2));
    const v = inner(w).addUnit('laster', 0, h.x + 14, h.z - 14);
    w.command(0, { type: 'stop', ids: [v.id] });
    w.command(1, { type: 'move', ids: us.map((u) => u.id), to: h, attackMove: true });
    const warn: number[] = [];
    run(w, 60, () => { for (const e of w.drainEvents()) if (e.type === 'underAttack' && e.side === 0) warn.push(w.state.time); });
    expect(w.state.entities.has(v.id)).toBe(false);
    expect(warn.length).toBeGreaterThan(2);
    for (let i = 1; i < warn.length; i++) expect(warn[i]! - warn[i - 1]!).toBeGreaterThanOrEqual(7.99);
  });
  it('Nebel: Basis sichtbar, Gegner unbekannt, Verlassenes bleibt erkundet', () => {
    const w = make(), at = (x: number, z: number): number => w.state.fog[Math.floor(z / 2.5) * 64 + Math.floor(x / 2.5)]!;
    expect(at(w.starts[0].x, w.starts[0].z)).toBe(2);
    expect(at(w.starts[1].x, w.starts[1].z)).toBe(0);
    const u = inner(w).addUnit('spaeher', 0, 80, 100);
    run(w, 0.5);
    expect(at(u.x, u.z)).toBe(2);
    const p = { x: u.x, z: u.z };
    w.kill(u, null); run(w, 0.5);
    expect(at(p.x, p.z)).toBe(1);
  });
});

describe('Spielende', () => {
  it('ohne Gebäude verloren, genau eine Meldung, danach steht die Zeit', () => {
    const w = make();
    for (const b of w.buildings) if (b.side === 1) w.kill(b, 0);
    run(w, 1);
    expect(w.state.winner).toBe(0);
    const t = w.state.time;
    for (let i = 0; i < 50; i++) w.step();
    expect(w.state.time).toBe(t);
    expect(w.drainEvents().filter((e) => e.type === 'gameOver')).toEqual([{ type: 'gameOver', winner: 0 }]);
    expect(w.command(0, { type: 'stop', ids: [] }).ok).toBe(false);
  });
});
