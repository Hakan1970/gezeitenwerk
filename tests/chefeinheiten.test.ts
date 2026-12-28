import { expect, it } from 'vitest';
import { CHEFS, FLICK, RAUSCH, SCHILD, SEATS, unitsOf } from '../src/shared/data';
import type { ChefId, ChefKind } from '../src/shared/types';
import { flat, run } from './helpers';

const EIGEN: Record<ChefId, ChefKind> = { thoma: 'rollbunker', rabenau: 'habicht', vessin: 'lanze', stahr: 'zwilling', flinz: 'maulwurf', krahl: 'flicken', serrano: 'hornisse', aydar: 'schild', lindqvist: 'rausch' };

it('jeder Kommandant hat eine Einheit, die sonst niemand baut', () => {
  for (const [c, k] of Object.entries(EIGEN) as [ChefId, ChefKind][]) {
    expect(unitsOf(CHEFS[c].volk, c), c).toContain(k);
    expect(unitsOf(CHEFS[c].volk)).not.toContain(k);
    for (const a of Object.keys(CHEFS) as ChefId[]) if (a !== c) expect(unitsOf(CHEFS[a].volk, a), `${k} bei ${a}`).not.toContain(k);
  }
});
it.each(['rollbunker', 'habicht'] as const)('%s: die Trupps an Bord schießen mit', (kind) => {
  const schaden = (n: number): number => {
    const w = flat(), t = w.addUnit(kind, 0, 60, 80), z = w.placeBuilding('kommando', 1, { x: 76, z: 80 });
    w.scoutArea(z.x, z.z, 12);
    const l = Array.from({ length: n }, (_, i) => w.addUnit('raketen', 0, 57, 78 + i * 2));
    if (n) w.command(0, { type: 'enter', ids: l.map((u) => u.id), targetId: t.id });
    run(w, 6); expect(t.aboard).toBe(n); const hp = z.hp;
    w.command(0, { type: 'attack', ids: [t.id], targetId: z.id }); run(w, 8);
    return hp - z.hp;
  };
  expect(SEATS[kind]).toBe(3);
  const leer = schaden(0); expect(leer).toBeGreaterThan(20);
  expect(schaden(3)).toBeGreaterThan(leer + 300);
});
it('die Fernlanze trifft aus einer Entfernung, die sonst niemand erreicht', () => {
  const w = flat({ player: 'halmark' }), l = w.addUnit('lanze', 0, 30, 80), z = w.placeBuilding('kraftwerk', 1, { x: 84, z: 80 });
  w.scoutArea(z.x, z.z, 12);
  w.command(0, { type: 'attack', ids: [l.id], targetId: z.id });
  const hp = z.hp; run(w, 8);
  expect(z.dead || hp - z.hp > 400).toBe(true); expect(l.x).toBeLessThan(34);
});
it('der Zwillingspanzer besiegt einen Kampfpanzer und erholt sich danach', () => {
  const w = flat(), z = w.addUnit('zwilling', 0, 60, 80), p = w.addUnit('panzer', 1, 72, 80);
  run(w, 20); expect([z.dead, p.dead]).toEqual([false, true]);
  const hp = z.hp; expect(hp).toBeLessThan(z.maxHp); run(w, 12); expect(z.hp).toBeGreaterThan(hp);
});
it('der Maulwurf bleibt in Fahrt unsichtbar, verschweigt seine Trupps und lässt sie hinten heraus', () => {
  const w = flat({ player: 'varnholt' }), m = w.addUnit('maulwurf', 0, 40, 80), foe = w.addUnit('panzer', 1, 80, 96);
  const l = Array.from({ length: 4 }, (_, i) => w.addUnit('schuetzen', 0, 38, 76 + i * 2));
  w.command(0, { type: 'enter', ids: l.map((u) => u.id), targetId: m.id }); run(w, 6);
  expect(m.aboard).toBe(4);
  w.command(0, { type: 'move', ids: [m.id], to: { x: 110, z: 80 } });
  let gesehen = 0; run(w, 14, () => { if (!m.hidden) gesehen++; });
  expect(gesehen).toBeLessThan(4); expect(foe.hp).toBe(foe.maxHp); expect(m.x).toBeGreaterThan(100);
  expect(w.command(0, { type: 'leave', ids: [m.id] }).ok).toBe(true); run(w, 1);
  expect([m.aboard, w.units.filter((u) => u.kind === 'schuetzen').length]).toEqual([0, 4]);
});
it('der Flickenpanzer schweißt sich nach einem Abschuss Teile an', () => {
  const w = flat(), f = w.addUnit('flicken', 0, 60, 80), z = w.addUnit('spaeher', 1, 70, 80);
  z.weapon = undefined; z.hp = 5; f.hp = f.maxHp * 0.4; run(w, 2);
  expect(z.dead).toBe(true); expect(f.hp).toBeCloseTo(f.maxHp * (0.4 + FLICK), 0); expect(f.rank).toBeGreaterThan(0);
});
it('Hornissen brauchen keinen Stellplatz und jagen Trupps', () => {
  const w = flat({ player: 'thalvor' }), h = w.addUnit('hornisse', 0, 60, 80), s = w.addUnit('schuetzen', 1, 74, 80);
  s.weapon = undefined; run(w, 20); expect([h.dead, s.dead]).toEqual([false, true]);
});
it('die Schildwache schützt Trupps neben sich, aber nicht sich selbst', () => {
  const treffer = (nah: boolean): number => {
    const w = flat({ player: 'thalvor' }), s = w.addUnit('schuetzen', 0, 60, 80); w.addUnit('schild', 0, nah ? 62 : 90, 80);
    run(w, 0.2); s.hp = s.maxHp = 1e6; w.strike(1, s, 1000); return 1e6 - s.hp;
  };
  expect(treffer(true)).toBeCloseTo(treffer(false) * SCHILD, 0);
});
it('der Rauschwagen hält ein Fahrzeug an, Trupps nicht', () => {
  const w = flat({ player: 'thalvor' }), r = w.addUnit('rausch', 0, 60, 80), p = w.addUnit('panzer', 1, 76, 80);
  p.weapon = undefined; run(w, 1); expect(p.jammed).toBe(true);
  r.weapon = undefined; w.command(1, { type: 'move', ids: [p.id], to: { x: 110, z: 80 } });
  run(w, RAUSCH - 2); expect(p.x).toBeCloseTo(76, 0); run(w, 8); expect(p.x).toBeGreaterThan(90);
});
