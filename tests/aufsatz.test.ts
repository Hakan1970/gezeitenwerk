import { expect, it } from 'vitest';
import { ABLENK, ANFLUG, AUFSAETZE, aufsaetzeVon, HORN, ZUSAMMENHALT } from '../src/shared/data';
import type { AufsatzId, FactionId, UnitKind } from '../src/shared/types';
import { MISSIONS } from '../src/campaign/missions';
import { createGame } from '../src/sim/index';
import type { World } from '../src/sim/world';
import { flat, run } from './helpers';

const mit = (kind: UnitKind, a: AufsatzId, volk: FactionId) => {
  const w = flat({ player: volk }), u = w.addUnit(kind, 0, 60, 80);
  w.state.players[0].salt = 1000;
  const r = w.command(0, { type: 'aufsatz', id: u.id, aufsatz: a });
  return { w, u, r };
};
it('ein Aufsatz kostet Salz, braucht Zeit und bleibt der einzige', () => {
  const { w, u, r } = mit('bastion', 'flakkranz', 'varnholt'), d = AUFSAETZE.flakkranz;
  expect(r.ok).toBe(true); expect(w.state.players[0].salt).toBe(1000 - d.cost);
  run(w, d.time / 2); expect(u.montage).toBeGreaterThan(0.4); expect(u.montage).toBeLessThan(0.6);
  expect(w.command(0, { type: 'aufsatz', id: u.id, aufsatz: 'scharten' }).ok).toBe(false);
  run(w, d.time / 2 + 0.5); expect(u.montage).toBe(1);
  expect(w.command(0, { type: 'aufsatz', id: u.id, aufsatz: null }).ok).toBe(false);
});
it('ein Abbruch gibt das Salz zurück', () => {
  const { w, u } = mit('bastion', 'signalhorn', 'varnholt'); run(w, 2);
  const vor = w.state.players[0].salt;
  expect(w.command(0, { type: 'aufsatz', id: u.id, aufsatz: null }).ok).toBe(true);
  expect(w.state.players[0].salt).toBe(vor + AUFSAETZE.signalhorn.cost); expect(u.aufsatz).toBe(null);
});
it('Drohnen gibt es nur am Panzer von Thalvor, und kein Aufsatz passt auf ein fremdes Fahrzeug', () => {
  expect(aufsaetzeVon('panzer', 'halmark')).toEqual([]); expect(aufsaetzeVon('panzer', 'thalvor')).toHaveLength(2);
  expect(mit('panzer', 'flickdrohne', 'varnholt').r.ok).toBe(false);
  expect(mit('panzer', 'flakkranz', 'thalvor').r.ok).toBe(false);
});
it('der Flakkranz schießt von der Bastion aus auf Flieger', () => {
  const schaden = (a: boolean): number => {
    const w = flat({ player: 'varnholt' }), b = w.addUnit('bastion', 0, 60, 80);
    if (a) { w.state.players[0].salt = 1000; w.command(0, { type: 'aufsatz', id: b.id, aufsatz: 'flakkranz' }); run(w, 11); }
    b.weapon = undefined;
    const h = w.addUnit('transport', 1, 70, 80); h.weapon = undefined; h.hp = h.maxHp = 1e5; run(w, 5);
    return 1e5 - h.hp;
  };
  expect(schaden(false)).toBe(0); expect(schaden(true)).toBeGreaterThan(100);
});
it('der Schartenkasten nimmt zwei Trupps auf', () => {
  const { w, u } = mit('bastion', 'scharten', 'varnholt'); run(w, 11);
  const l = [0, 1, 2].map((i) => w.addUnit('schuetzen', 0, 55, 76 + i * 3));
  w.command(0, { type: 'enter', ids: l.map((t) => t.id), targetId: u.id }); run(w, 8);
  expect(u.aboard).toBe(2);
});
it('Panzerwanne und Geschützkorb ändern Lebenspunkte und Schaden', () => {
  const a = mit('transport', 'panzerwanne', 'halmark'), hp = a.u.maxHp; run(a.w, 10); expect(a.u.maxHp).toBeCloseTo(hp * 1.5, -1);
  const b = mit('transport', 'geschuetzkorb', 'halmark'), d = b.u.weapon!.damage; run(b.w, 10); expect(b.u.weapon!.damage).toBeCloseTo(d * 2.5, 5);
});
it('die Flickdrohne repariert den Panzer', () => {
  const { w, u } = mit('panzer', 'flickdrohne', 'thalvor'); run(w, 9); u.hp = u.maxHp * 0.5; run(w, 15);
  expect(u.hp).toBeGreaterThan(u.maxHp * 0.6);
});
it('Varnholts Trupps schießen gemeinsam schneller, andere Völker nicht', () => {
  const eifer = (volk: FactionId, n: number): number => { const w = flat({ player: volk }), l = Array.from({ length: n }, (_, i) => w.addUnit('schuetzen', 0, 60 + (i % 2) * 3, 80 + (i >> 1) * 3)); run(w, 1); return l[0]!.eifer; };
  expect(eifer('varnholt', 4)).toBeCloseTo(ZUSAMMENHALT); expect(eifer('varnholt', 3)).toBe(1); expect(eifer('halmark', 4)).toBe(1);
});
it('das Signalhorn feuert auch Fahrzeuge an', () => {
  const { w } = mit('bastion', 'signalhorn', 'varnholt'), p = w.addUnit('panzer', 0, 66, 80), fern = w.addUnit('panzer', 0, 90, 80); run(w, 11);
  expect(p.eifer).toBeCloseTo(HORN); expect(fern.eifer).toBe(1);
});
it('der Sprengkarren fährt verkleidet, bis jemand nah genug ist', () => {
  const w = flat(), s = w.addUnit('sprenger', 0, 60, 80), t = w.addUnit('schuetzen', 1, 75, 80); run(w, 2);
  expect(s.maske).toBe('laster'); expect(s.hp).toBe(s.maxHp);
  t.x = 68; run(w, 0.3); expect(s.maske).toBe(null);
});
it('eine Attrappe lockt Feuer an und steht nur Thalvor offen', () => {
  const w = flat({ player: 'thalvor' }), a = w.placeBuilding('attrappe', 0, { x: 76, z: 80 }), p = w.addUnit('panzer', 1, 62, 80); w.scoutArea(p.x, p.z, 4); run(w, 0.5);
  expect(a.maske).toBe('turm'); run(w, 6); expect(a.hp).toBeLessThan(a.maxHp);
});
it('der Störwagen lenkt Raketen ab, Granaten nicht', () => {
  const treffer = (von: UnitKind, nah: boolean): number => {
    const w = flat(), p = w.addUnit('panzer', 0, 60, 80), s = w.addUnit('stoerer', 0, nah ? 56 : 20, 84); w.addUnit(von, 1, 72, 80);
    p.weapon = undefined; s.hp = s.maxHp = 1e6; p.hp = p.maxHp = 1e6; w.scoutArea(p.x, p.z, 12); run(w, 0.1); w.command(1, { type: 'attack', ids: w.units.filter((u) => u.side === 1).map((u) => u.id), targetId: p.id }); run(w, 12); return 1e6 - p.hp;
  };
  expect(treffer('raketen', true)).toBeCloseTo(treffer('raketen', false) * ABLENK, 0); expect(treffer('raketen', false)).toBeGreaterThan(50);
  expect(treffer('panzer', true)).toBeCloseTo(treffer('panzer', false), 0);
});
it('der Flakturm holt Flieger herunter und lässt Panzer fast in Ruhe', () => {
  const schaden = (k: UnitKind): number => {
    const w = flat(); w.placeBuilding('kraftwerk', 0, { x: 40, z: 60 }); w.placeBuilding('flakturm', 0, { x: 60, z: 80 });
    const h = w.addUnit(k, 1, 74, 80); h.weapon = undefined; h.hp = h.maxHp = 1e5; run(w, 6); return 1e5 - h.hp;
  };
  const luft = schaden('transport'); expect(luft).toBeGreaterThan(200); expect(schaden('panzer')).toBeLessThan(luft / 3);
  expect(ANFLUG).toBeLessThan(1);
});
it('in Missionen gibt es weder Aufsätze noch Zusammenhalt', () => {
  const w = createGame({ seed: 1, difficulty: 'normal', mission: MISSIONS[0]!.id } as never) as World, b = w.addUnit('bastion', 0, 60, 80);
  w.state.players[0].salt = 1000;
  expect(w.command(0, { type: 'aufsatz', id: b.id, aufsatz: 'flakkranz' }).ok).toBe(false);
});
