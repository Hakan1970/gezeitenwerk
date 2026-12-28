import { describe, expect, it } from 'vitest';
import { FLUG_SALZ, JETS, PADS } from '../src/shared/data';
import { createGame, loadGame } from '../src/sim';
import type { SaveGame } from '../src/shared/types';
import type { World } from '../src/sim/world';
import { flat, grant, make, mine, run } from './helpers';

const attack = (w: World, ids: number[], targetId: number) => w.command(0, { type: 'attack', ids, targetId });
const steady = (w: World, on: boolean, side: 0 | 1 = 1): void => { for (const b of w.buildings) if (b.side === side) b.maxHp = b.hp = on ? 1e9 : b.hp; };

describe('Hubschrauber', () => {
  it('fliegt in gerader Linie über Fels', () => {
    const w = make(1), h = w.addUnit('heli', 0, 40, 40);
    w.nav.solid.fill(1, 0, w.nav.solid.length / 2);
    w.nav.rebuild();
    expect(w.command(0, { type: 'move', ids: [h.id], to: { x: 120, z: 20 } }).ok).toBe(true);
    let rock = false, near = Infinity;
    run(w, 12, () => { rock ||= w.nav.isSolid(h.x, h.z); near = Math.min(near, Math.hypot(h.x - 120, h.z - 20)); });
    expect(rock).toBe(true);
    expect(near).toBeLessThan(2);
  });
  it('ist für Panzerkanonen unerreichbar, Raketentrupps und Flugabwehr treffen ihn', () => {
    for (const [kind, hit] of [['panzer', false], ['raketen', true], ['flak', true]] as const) {
      const w = flat(), h = w.addUnit('heli', 1, 80, 80), u = w.addUnit(kind, 0, 70, 80);
      h.weapon = undefined; h.maxHp = h.hp = 1e6;
      w.refreshFog(0);
      const r = attack(w, [u.id], h.id);
      expect(r.ok, kind).toBe(hit);
      if (!r.ok) expect(r.reason).toContain('Luft');
      run(w, 6);
      expect(h.hp < h.maxHp, kind).toBe(hit);
    }
  });
  it('ein Flugabwehrpanzer besiegt einen Hubschrauber, unterliegt aber einem Kampfpanzer', () => {
    const w = flat(), h = w.addUnit('heli', 1, 80, 80), f = w.addUnit('flak', 0, 66, 80);
    run(w, 12);
    expect([w.ent(h.id), !!w.ent(f.id)]).toEqual([undefined, true]);
    const p = w.addUnit('panzer', 1, 80, 80);
    run(w, 25);
    expect([!!w.ent(p.id), w.ent(f.id)]).toEqual([true, undefined]);
  });
  it('Granaten am Boden treffen ihn nicht', () => {
    const w = flat(), h = w.addUnit('heli', 1, 80, 80), s = w.addUnit('schuetzen', 1, 80, 81);
    w.blast(0, 80, 80, { damage: 50, splash: 5, vsBuilding: 1, vsTruppe: 1 });
    expect(h.hp).toBe(h.maxHp);
    expect(s.hp).toBeLessThan(s.maxHp);
  });
  it('holt einen Trupp ab und setzt ihn hinter dem Berg ab', () => {
    const w = flat(), h = w.addUnit('transport', 0, 60, 80), s = w.addUnit('schuetzen', 0, 40, 80), k = w.addUnit('heli', 0, 60, 90);
    expect(w.command(0, { type: 'enter', ids: [s.id], targetId: k.id }).ok).toBe(false);
    expect(w.command(0, { type: 'enter', ids: [s.id], targetId: h.id }).ok).toBe(true);
    run(w, 6);
    expect(h.aboard).toBe(1);
    w.command(0, { type: 'move', ids: [h.id], to: { x: 110, z: 80 } });
    run(w, 8);
    expect(w.command(0, { type: 'leave', ids: [h.id] }).ok).toBe(true);
    expect(Math.hypot(w.ent(s.id)!.x - 110, w.ent(s.id)!.z - 80)).toBeLessThan(5);
  });
  it('wird am eigenen Flugplatz repariert', () => {
    const w = flat(), b = w.placeBuilding('flugplatz', 0, { x: 80, z: 80 }), h = w.addUnit('heli', 0, b.x + 9, b.z), away = w.addUnit('heli', 0, b.x + 40, b.z);
    h.hp = away.hp = 50;
    run(w, 10);
    expect(h.hp).toBeGreaterThan(120);
    expect(away.hp).toBe(50);
  });
});

describe('Jagdbomber', () => {
  const scene = () => {
    const w = flat({ player: 'thalvor' }), b = w.placeBuilding('flugplatz', 0, { x: 40, z: 80 }), t = w.placeBuilding('kraftwerk', 1, { x: 120, z: 80 });
    t.maxHp = t.hp = 1e6;
    w.spawn(b, 'jet');
    return { w, b, t, u: mine(w, 0, 'jet')[0]! };
  };
  it('schießt seine Raketen ab, kehrt heim, lädt nach und fliegt erneut', () => {
    const { w, b, t, u } = scene();
    expect(u.parked).toBe(true);
    w.scoutArea(120, 80, 12);
    expect(attack(w, [u.id], t.id).ok).toBe(true);
    let sorties = 0, was = true, low = JETS.jet!;
    run(w, 60, () => { if (was && !u.parked) sorties++; was = u.parked; low = Math.min(low, u.ammo); });
    expect(low).toBe(0);
    expect(sorties).toBeGreaterThanOrEqual(2);
    expect(t.maxHp - t.hp).toBeGreaterThan(170 * 1.3 * 3);
    w.command(0, { type: 'stop', ids: [u.id] });
    run(w, 25);
    expect([u.parked, u.alt]).toEqual([true, 0]);
    expect(Math.hypot(u.x - b.x, u.z - b.z)).toBeLessThan(5);
  });
  it('klärt mit einem Marschbefehl auf und kommt von selbst zurück', () => {
    const { w, u } = scene();
    let far = 0;
    w.command(0, { type: 'move', ids: [u.id], to: { x: 130, z: 130 } });
    run(w, 30, () => { far = Math.max(far, u.x); });
    expect(far).toBeGreaterThan(118);
    expect(u.parked).toBe(true);
  });
  it('steht am Boden für jede Waffe offen', () => {
    const { w, u } = scene(), p = w.addUnit('panzer', 1, 52, 80);
    run(w, 10);
    expect(p.dead || u.dead || u.hp < u.maxHp).toBe(true);
  });
  it('braucht einen Stellplatz, verlegt bei Verlust und kreist, wenn keiner bleibt', () => {
    const { w, b, u } = scene();
    w.state.players[0].salt = 1e5;
    w.placeBuilding('lage', 0, { x: 30, z: 50 });
    for (let i = 1; i < PADS.length; i++) expect(w.command(0, { type: 'train', buildingId: b.id, kind: 'jet' }).ok).toBe(true);
    const r = w.command(0, { type: 'train', buildingId: b.id, kind: 'jet' });
    expect(r.ok ? '' : r.reason).toContain('Stellplatz');
    const c = w.placeBuilding('flugplatz', 0, { x: 40, z: 120 });
    w.kill(b, 1);
    run(w, 20);
    expect(Math.hypot(u.x - c.x, u.z - c.z)).toBeLessThan(5);
    w.kill(c, 1);
    run(w, 20);
    expect([u.parked, u.flying, u.dead]).toEqual([false, true, false]);
  });
});

describe('Flugplatz', () => {
  it('braucht ein Fahrzeugwerk, Jagdbomber dazu ein Lagezentrum', () => {
    const w = make(1, 'normal', false, { player: 'thalvor' });
    expect(w.requirement(0, 'flugplatz')).toContain('Fahrzeugwerk');
    grant(w, 0, 'kaserne', 'fabrik', 'flugplatz');
    expect([w.requirement(0, 'flugplatz'), w.requirement(0, 'heli')]).toEqual([null, null]);
    expect(w.requirement(0, 'jet')).toContain('Lagezentrum');
  });
  it('schickt Hubschrauber zum Sammelpunkt', () => {
    const w = make(1, 'normal', false, { player: 'thalvor' }), [, , b] = grant(w, 0, 'kaserne', 'fabrik', 'flugplatz'), to = { x: 80, z: 80 };
    w.state.players[0].salt = 5000;
    w.command(0, { type: 'rally', buildingId: b!.id, to });
    expect(w.command(0, { type: 'train', buildingId: b!.id, kind: 'heli' }).ok).toBe(true);
    run(w, 40);
    const h = mine(w, 0, 'heli')[0]!;
    expect(Math.hypot(h.x - to.x, h.z - to.z)).toBeLessThan(3);
  });
});

describe('Abfangjäger und Raketenflieger', () => {
  it('steigt von selbst auf, holt einen Hubschrauber herunter und kehrt heim', () => {
    const w = flat({ player: 'thalvor' }), b = w.placeBuilding('flugplatz', 0, { x: 50, z: 80 }), h = w.addUnit('transport', 1, 90, 80);
    h.weapon = undefined;
    w.spawn(b, 'abfang');
    const u = mine(w, 0, 'abfang')[0]!;
    w.scoutArea(90, 80, 14);
    run(w, 40);
    expect(w.ent(h.id)).toBeUndefined();
    run(w, 20);
    expect([u.parked, u.dead]).toEqual([true, false]);
  });
  it('gegen Gebäude taugt er nichts, der Raketenflieger trifft Panzer', () => {
    const hurt = (kind: 'abfang' | 'raketer', panzer: boolean): number => {
      const w = flat({ player: 'thalvor' }), b = w.placeBuilding('flugplatz', 0, { x: 40, z: 80 }), t = panzer ? w.addUnit('panzer', 1, 110, 80) : w.placeBuilding('kraftwerk', 1, { x: 110, z: 80 });
      t.maxHp = t.hp = 1e5; t.weapon = undefined;
      w.spawn(b, kind); w.scoutArea(110, 80, 14);
      expect(attack(w, [mine(w, 0, kind)[0]!.id], t.id).ok).toBe(true);
      run(w, 12);
      return t.maxHp - t.hp;
    };
    expect(hurt('raketer', true)).toBeGreaterThan(160);
    expect(hurt('raketer', false)).toBeLessThan(hurt('raketer', true));
    expect(hurt('abfang', false)).toBeLessThan(30);
  });
});

describe('Frachtflugzeug', () => {
  it('holt von selbst Salz und bringt es zum Flugplatz', () => {
    const w = flat({ player: 'thalvor' }), b = w.placeBuilding('flugplatz', 0, { x: 50, z: 80 });
    w.spawn(b, 'frachter');
    const p = w.state.players[0], before = p.salt;
    run(w, 100);
    expect(p.salt - before).toBeGreaterThanOrEqual(FLUG_SALZ);
    expect(p.salt - before).toBeLessThan(FLUG_SALZ * 4);
  });
  it('nimmt Trupps nur am Boden auf und setzt sie am Ziel ab', () => {
    const w = flat({ player: 'thalvor' }), b = w.placeBuilding('flugplatz', 0, { x: 50, z: 80 }), a = [0, 1].map((i) => w.addUnit('schuetzen', 0, 44 + i * 6, 70));
    w.spawn(b, 'frachter');
    const u = mine(w, 0, 'frachter')[0]!, ids = a.map((x) => x.id);
    expect(w.command(0, { type: 'enter', ids, targetId: u.id }).ok).toBe(true);
    run(w, 14);
    expect([u.aboard, u.parked]).toEqual([2, true]);
    w.drainEvents();
    expect(w.command(0, { type: 'move', ids: [u.id], to: { x: 125, z: 120 } }).ok).toBe(true);
    run(w, 3);
    const late = w.addUnit('schuetzen', 0, 50, 70), r = w.command(0, { type: 'enter', ids: [late.id], targetId: u.id });
    expect(r.ok ? '' : r.reason).toContain('Boden');
    run(w, 14);
    expect(w.drainEvents().some((e) => e.type === 'absprung')).toBe(true);
    for (const id of ids) expect(Math.hypot(w.ent(id)!.x - 125, w.ent(id)!.z - 120)).toBeLessThan(14);
    run(w, 25);
    expect(u.parked).toBe(true);
  });
});

describe('Computer in der Luft', () => {
  it('normal: baut einen Flugplatz, fliegt Angriffe und reagiert mit Flugabwehr', () => {
    const w = make(3, 'normal', true, { big: true, enemy: 'thalvor' });
    steady(w, true, 0);
    const hit = new Set<string>();
    run(w, 240);
    // drei Hubschrauber zeigen sich kurz über der Basis des Computers
    const hs = [0, 1, 2].map((i) => { const h = w.addUnit('heli', 0, w.starts[1].x - 20, w.starts[1].z - 20 + i * 5); h.maxHp = h.hp = 1e6; h.weapon = { ...h.weapon!, damage: 0.01 }; return h; });
    const note = (): void => { for (const e of w.drainEvents()) if ((e.type === 'trained' || e.type === 'built') && e.side === 1) hit.add(e.kind); else if (e.type === 'shot' && (e.kind === 'jet' || e.kind === 'raketer' || e.kind === 'kraehe')) hit.add('angriff'); };
    run(w, 150, note);
    for (const h of hs) w.kill(h, null);
    run(w, 1000, note);
    expect([...hit]).toEqual(expect.arrayContaining(['flugplatz', 'flak', 'angriff']));
  }, 90000);
});

it('Speichern und Laden mitten im Flug', () => {
  const g = createGame({ seed: 5, difficulty: 'leicht' }), w = g as unknown as World;
  run(w, 3);
  const s = JSON.parse(JSON.stringify(g.save())) as SaveGame, h = loadGame(s) as unknown as World;
  expect(h.state.tick).toBe(w.state.tick);
});
