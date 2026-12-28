import { describe, expect, it } from 'vitest';
import { ERTRAG, ERTRAG_MAX, ERTRAG_TAKT, FACTIONS, HELDEN, LADUNG_ZEIT, LAHM, MAKLER_SALZ, RAUB_SALZ, UNITS, isErtrag } from '../src/shared/data';
import type { BuildingKind, FactionId } from '../src/shared/types';
import { duel } from './duel';
import { flat, grant, mine, run, site } from './helpers';

const VOLK = Object.keys(FACTIONS) as FactionId[];

describe('Helden', () => {
  it.each(VOLK)('%s hat genau einen, und nur einmal zugleich', (player) => {
    const w = flat({ player }), [k] = grant(w, 0, 'kaserne', 'lage'), held = HELDEN[player];
    w.state.players[0].salt = 9000;
    const los = () => w.command(0, { type: 'train', buildingId: k!.id, kind: held });
    expect(los().ok).toBe(true);
    expect(los().ok).toBe(false);
    run(w, UNITS[held].time + 1);
    expect(mine(w, 0, held)).toHaveLength(1);
    expect(los().ok).toBe(false);
    w.kill(mine(w, 0, held)[0]!, 1); w.step();
    expect(los().ok).toBe(true);
  });
  it('die Meisterschützin schaltet den Fahrer aus, Pioniere übernehmen das heile Fahrzeug', () => {
    const w = flat(), p = w.addUnit('panzer', 1, 80, 80), s = w.addUnit('schuetzin', 0, 60, 80), pio = w.addUnit('pioniere', 0, 74, 80);
    p.weapon = undefined; run(w, 0.3);
    expect(w.command(0, { type: 'capture', ids: [pio.id], targetId: p.id }).ok).toBe(false);
    w.command(0, { type: 'attack', ids: [s.id], targetId: p.id });
    run(w, 2);
    expect(p.jammed).toBe(true);
    const x = p.x; w.command(1, { type: 'move', ids: [p.id], to: { x: 110, z: 80 } }); run(w, 1);
    expect(p.x).toBeCloseTo(x, 1);
    w.command(0, { type: 'stop', ids: [s.id] }); s.hold = true;
    expect(w.command(0, { type: 'capture', ids: [pio.id], targetId: p.id }).ok).toBe(true);
    run(w, 8);
    expect([p.side, p.jammed]).toEqual([0, false]);
  });
  it('ohne Übernahme fährt es danach weiter', () => {
    const w = flat(), p = w.addUnit('panzer', 1, 80, 80), s = w.addUnit('schuetzin', 0, 60, 80);
    p.weapon = undefined; run(w, 0.3);
    w.command(0, { type: 'attack', ids: [s.id], targetId: p.id }); run(w, 2);
    w.kill(s, null);
    w.command(1, { type: 'move', ids: [p.id], to: { x: 110, z: 80 } });
    run(w, LAHM + 8);
    expect(p.x).toBeGreaterThan(95);
  });
  it('der Sprengmeister sprengt einen Geschützturm', () => {
    const w = flat({ player: 'varnholt' }), t = w.placeBuilding('turm', 1, { x: 80, z: 80 }), u = w.addUnit('sprengmeister', 0, t.x - 5, t.z);
    t.weapon = undefined;
    expect(w.command(0, { type: 'attack', ids: [u.id], targetId: t.id }).ok).toBe(true);
    run(w, 1.5);
    expect(w.state.ladungen).toHaveLength(1);
    expect(t.hp).toBeGreaterThan(t.maxHp * 0.9);
    run(w, LADUNG_ZEIT + 1);
    expect([w.state.ladungen.length, t.dead, u.dead]).toEqual([0, true, false]);
  });
  it('die Agentin bleibt im Laufen getarnt, stiehlt Salz, legt Fahrzeuge lahm und übernimmt aus der Ferne', () => {
    const w = flat({ player: 'thalvor' }), s = w.placeBuilding('salzwerk', 1, { x: 90, z: 90 }), u = w.addUnit('agentin', 0, s.x - 30, s.z);
    w.state.players[1].salt = 1000; w.scoutArea(s.x, s.z, 12);
    const salz = w.state.players[0].salt;
    w.command(0, { type: 'move', ids: [u.id], to: { x: s.x - 24, z: s.z } }); run(w, 0.6);
    expect([u.walking, u.hidden]).toEqual([true, true]);
    run(w, 2);
    expect(w.command(0, { type: 'capture', ids: [u.id], targetId: s.id }).ok).toBe(true);
    run(w, 9);
    expect(w.state.players[0].salt - salz).toBe(RAUB_SALZ);
    expect([s.side, u.x < s.x - 8]).toEqual([1, true]);
    u.kniff = -1;
    const p = w.addUnit('panzer', 1, u.x + 6, u.z - 6); p.weapon = undefined; run(w, 0.3);
    expect(w.command(0, { type: 'capture', ids: [u.id], targetId: p.id }).ok).toBe(true);
    run(w, 1.5);
    expect(p.jammed).toBe(true);
    const k = w.placeBuilding('kaserne', 1, { x: 60, z: 60 }); w.scoutArea(k.x, k.z, 12); w.step();
    w.command(0, { type: 'capture', ids: [u.id], targetId: k.id }); run(w, 25);
    expect(k.side).toBe(0);
  });
});

describe('Neue Einheiten', () => {
  it('die Besatzung eines erfahrenen Panzers bringt ihren Dienstgrad ins nächste Fahrzeug', () => {
    const w = flat(), p = w.addUnit('panzer', 0, 80, 80), neu = w.addUnit('panzer', 0, 88, 80);
    p.rank = 2; w.kill(p, 1); w.step();
    const b = mine(w, 0, 'besatzung');
    expect(b.map((u) => u.rank)).toEqual([2]);
    const hp = neu.maxHp;
    run(w, 6);
    expect([neu.rank, mine(w, 0, 'besatzung').length]).toEqual([2, 0]);
    expect(neu.maxHp).toBeGreaterThan(hp);
    w.kill(w.addUnit('panzer', 0, 90, 90), 1); w.step();
    expect(mine(w, 0, 'besatzung')).toHaveLength(0);
  });
  it('die Nebelkrähe ist im Flug getarnt, bis sie wirft', () => {
    const w = flat({ player: 'thalvor' }), f = w.placeBuilding('flugplatz', 0, { x: 50, z: 110 }), t = w.placeBuilding('kaserne', 1, { x: 120, z: 60 });
    w.spawn(f, 'kraehe'); const u = mine(w, 0, 'kraehe')[0]!; w.step();
    expect(u.hidden).toBe(false);
    w.command(0, { type: 'attack', ids: [u.id], targetId: t.id });
    w.scoutArea(t.x, t.z, 12);
    let heimlich = false, danach = true;
    run(w, 14, () => { if (u.alt > 0.95 && u.ammo === 2 && u.hidden) heimlich = true; if (u.ammo === 1) danach = u.hidden; });
    expect([heimlich, danach]).toEqual([true, false]);
    expect(t.hp).toBeLessThan(t.maxHp);
  });
  it('Frachtmakler verdienen im Stehen und im Lagezentrum, nicht im Laufen', () => {
    const w = flat({ player: 'thalvor' }), [l] = grant(w, 0, 'lage'), p = w.state.players[0], u = w.addUnit('makler', 0, l!.x + 8, l!.z);
    run(w, 4); let s = p.salt; run(w, 10);
    expect(p.salt - s).toBeCloseTo(MAKLER_SALZ * 10, 1);
    w.command(0, { type: 'enter', ids: [u.id], targetId: l!.id }); run(w, 5);
    expect(l!.aboard).toBe(1);
    s = p.salt; run(w, 10);
    expect(p.salt - s).toBeCloseTo(MAKLER_SALZ * 10, 1);
    w.command(0, { type: 'leave', ids: [l!.id] }); w.command(0, { type: 'move', ids: [u.id], to: { x: u.x + 60, z: u.z } });
    run(w, 1); s = p.salt; run(w, 3);
    expect(p.salt).toBe(s);
  });
  it('die Kumpelschar wächst außerhalb des Kampfes nach', () => {
    const w = flat({ player: 'varnholt' }), u = w.addUnit('kumpel', 0, 80, 80); u.hp = u.maxHp * 0.3;
    run(w, 30); expect(u.hp).toBe(u.maxHp);
  });
  it('vom Krad schießt ein Trupp mit und steigt nach dem Abschuss aus', () => {
    const w = flat(), k = w.addUnit('krad', 0, 80, 80), s = w.addUnit('raketen', 0, 80, 83);
    expect(w.command(0, { type: 'enter', ids: [s.id], targetId: k.id }).ok).toBe(true); run(w, 2);
    expect(k.aboard).toBe(1);
    w.addUnit('panzer', 1, 90, 80).weapon = undefined; w.drainEvents();
    run(w, 3);
    expect(new Set(w.drainEvents().flatMap((e) => (e.type === 'shot' ? [e.kind] : [])))).toEqual(new Set(['krad', 'raketen']));
    w.kill(k, 1); w.step();
    expect(w.units).toContain(s);
  });
});

describe('Spätes Einkommen', () => {
  const HAUS: Record<FactionId, BuildingKind> = { halmark: 'zoll', varnholt: 'tiefschacht', thalvor: 'kontor' };
  it.each(VOLK)('%s: eigenes Gebäude nach dem Lagezentrum, höchstens vier', (player) => {
    const w = flat({ player }), k = HAUS[player];
    expect(isErtrag(k)).toBe(true);
    expect(w.requirement(0, k)).toContain('Lagezentrum');
    grant(w, 0, 'lage');
    for (const f of VOLK) expect(w.requirement(0, HAUS[f]) === null).toBe(f === player);
    const at = site(w, k); expect(w.canPlace(0, k, at).ok).toBe(true);
    const b = w.placeBuilding(k, 0, { x: 60, z: 60 });
    for (let i = 0; i < 3; i++) w.placeBuilding('kraftwerk', 0, w.starts[0]);
    w.step(); const p = w.state.players[0], s = p.salt; run(w, ERTRAG_TAKT * 2 + 0.1);
    expect(p.salt - s).toBe(ERTRAG[k as keyof typeof ERTRAG].salz * 2);
    b.alter = 3600; if (k === 'kontor') expect(w.ertrag(b)).toBe(32);
    for (let i = 1; i < ERTRAG_MAX; i++) w.placeBuilding(k, 0, { x: 60 + i * 12, z: 60 });
    expect(w.canPlace(0, k, at).ok).toBe(false);
  });
  it('die Zollstation verdient an gehaltenen Rohstoffpunkten mit', () => {
    const w = flat({ map: 'oase' }), b = w.placeBuilding('zoll', 0, { x: 60, z: 60 }), n = w.state.points.length;
    expect(n).toBeGreaterThan(0);
    for (const p of w.state.points) p.side = 0;
    expect(w.ertrag(b)).toBe(ERTRAG.zoll.salz + n * ERTRAG.zoll.je!);
  });
});

it('der Computer nutzt alles davon im Gefecht', () => {
  const da = new Set<string>();
  for (const seed of [301, 302]) for (const [a, b] of [['halmark', 'varnholt'], ['thalvor', 'halmark'], ['varnholt', 'thalvor']] as [FactionId, FactionId][]) {
    const d = duel(a, b, seed, 'schwer', 1500); for (const t of [...d.trained, ...d.gebaut]) for (const k in t) da.add(k);
  }
  // Die Halmark leistet sich Zollstation und Heldin erst, wenn die Front hält
  const h = duel('halmark', 'varnholt', 208, 'normal', 2000);
  for (const t of [...h.trained, ...h.gebaut]) for (const k in t) da.add(k);
  for (const k of ['krad', 'kumpel', 'makler', 'schuetzin', 'sprengmeister', 'agentin', 'zoll', 'tiefschacht', 'kontor']) expect(da, k).toContain(k);
}, 120_000);
