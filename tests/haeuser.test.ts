import { describe, expect, it } from 'vitest';
import type { House, UnitKind } from '../src/shared/types';
import type { World } from '../src/sim/world';
import { ausstatten } from './duel';
import { flat, make, mine, run, solidAt } from './helpers';

const ort = (): { w: World; h: House } => {
  const w = flat();
  ausstatten(w, [], [{ x: 80, z: 80, w: 5, d: 10, etagen: 2, seed: 1 }]);
  return { w, h: [...w.state.houses.values()][0]! };
};
const rein = (w: World, h: House, side: 0 | 1, kind: UnitKind = 'schuetzen', x = 70) => {
  const u = w.addUnit(kind, side, x, 80);
  return { u, r: w.command(side, { type: 'enter', ids: [u.id], targetId: h.id }) };
};

describe('Häuser', () => {
  it('stehen neutral im Weg, ohne in map.blocked zu stehen; niemand kann sie bauen', () => {
    const { w, h } = ort();
    expect(h).toMatchObject({ side: null, ruine: false, hp: 900, maxHp: 900 });
    expect(solidAt(w, h)).toBe(true);
    expect(solidAt(w, { x: 80, z: 84 })).toBe(true);
    expect(solidAt(w, { x: 84, z: 80 })).toBe(false);
    expect(w.state.entities.has(h.id)).toBe(false);
    expect(w.canPlace(0, 'haus', { x: 50, z: 50 }).ok).toBe(false);
  });
  it('Trupps besetzen es, schießen heraus und räumen es wieder', () => {
    const { w, h } = ort(), a = rein(w, h, 0), b = rein(w, h, 0, 'raketen', 90);
    expect([a.r.ok, b.r.ok]).toEqual([true, true]);
    run(w, 6);
    const e = w.ent(h.id)!;
    expect(e).toMatchObject({ kind: 'haus', side: 0, isBuilding: true, aboard: 2, seats: 2, hp: 900 });
    expect(h.side).toBe(0);
    expect(rein(w, h, 0).r).toEqual({ ok: false, reason: 'Hier ist kein Platz mehr frei.' });
    const f = w.addUnit('panzer', 1, 94, 80); f.weapon = undefined;
    run(w, 6);
    expect(f.hp).toBeLessThan(f.maxHp);
    w.kill(f, null);
    e.hp = 500;
    run(w, 0.1);
    expect(w.command(0, { type: 'leave', ids: [h.id] }).ok).toBe(true);
    expect(w.state.entities.has(h.id)).toBe(false);
    expect(h).toMatchObject({ side: null, hp: 500, ruine: false });
    expect([a.u, b.u].every((u) => w.units.includes(u) && !solidAt(w, u))).toBe(true);
    expect(solidAt(w, h)).toBe(true);
    // danach steht es auch dem Gegner offen, mit den restlichen Lebenspunkten
    for (const u of mine(w, 0, 'schuetzen').concat(b.u)) w.kill(u, null);
    expect(rein(w, h, 1).r.ok).toBe(true);
    run(w, 5);
    expect(w.ent(h.id)).toMatchObject({ side: 1, hp: 500 });
  });
  it('ein Trupp vor einem gegnerisch besetzten Haus wird abgewiesen', () => {
    const { w, h } = ort(), a = rein(w, h, 0, 'pioniere', 70), b = rein(w, h, 1, 'pioniere', 95);
    expect(b.r.ok).toBe(true);
    run(w, 10);
    expect(h.side).toBe(0);
    expect(w.units).toContain(b.u);
    expect(b.u.state).toBe('idle');
    expect(a.u.host).toBe(w.ent(h.id));
    expect(w.command(1, { type: 'enter', ids: [b.u.id], targetId: h.id })).toEqual({ ok: false, reason: 'Das Haus ist vom Gegner besetzt.' });
    expect(w.command(1, { type: 'capture', ids: [b.u.id], targetId: h.id }).ok).toBe(false);
    expect(w.command(0, { type: 'sell', buildingId: h.id }).ok).toBe(false);
  });
  it('zerschossen: der Trupp wird hinausgeworfen, die Ruine bleibt im Weg und zählt nicht als Gebäude', () => {
    const { w, h } = ort(), a = rein(w, h, 0);
    run(w, 5);
    const lost = w.state.players[0].stats.lost, killed = w.state.players[1].stats.killed;
    w.drainEvents();
    w.kill(w.ent(h.id)!, 1);
    run(w, 0.1);
    expect(h).toMatchObject({ ruine: true, side: null, hp: 0 });
    expect(w.units).toContain(a.u);
    expect(a.u.hp).toBeLessThan(a.u.maxHp);
    expect([w.state.players[0].stats.lost, w.state.players[1].stats.killed]).toEqual([lost, killed]);
    expect(w.drainEvents().filter((e) => e.type === 'ruine' || e.type === 'death')).toEqual([{ type: 'ruine', id: h.id, x: 80, z: 80 }]);
    expect(solidAt(w, h)).toBe(true);
    expect(w.command(0, { type: 'enter', ids: [a.u.id], targetId: h.id })).toEqual({ ok: false, reason: 'Das Haus ist zerstört.' });
  });
  it('Angreifer nehmen ein besetztes Haus unter Feuer, bis es leer oder eine Ruine ist', () => {
    const { w, h } = ort();
    rein(w, h, 0);
    run(w, 5);
    const ids = [0, 1, 2, 3].map((i) => w.addUnit('panzer', 1, 125, 74 + i * 4).id);
    w.command(1, { type: 'move', ids, to: { x: 86, z: 80 }, attackMove: true });
    run(w, 40);
    expect(h.side).toBe(null);
    expect(w.state.entities.has(h.id)).toBe(false);
  });
  it('zählt nicht für Sieg und Niederlage und bringt weder Strom noch Technik', () => {
    const { w, h } = ort();
    rein(w, h, 0);
    run(w, 5);
    const p = { ...w.state.players[0] };
    expect(w.owns(0, 'kommando')).toBeDefined();
    for (const b of w.buildings) if (b.side === 0 && b.kind !== 'haus') w.kill(b, null);
    run(w, 0.1);
    expect(p.powerMade).toBeGreaterThan(0);
    expect(mine(w, 0, 'haus').length).toBe(1);
    expect(w.state.winner).toBe(1);
  });
  it('sperrt Bauplätze nur mit seiner Fläche und einer Kachel Gasse; ein Gebäude daneben hebt die Sperre nicht auf', () => {
    const w = make(1), c = w.starts[0];
    w.fogs[0].fill(1);
    const orte = [];
    for (let x = c.x - 25; x < c.x + 25; x += 2.5) for (let z = c.z - 25; z < c.z + 25; z += 2.5) if (w.canPlace(0, 'kraftwerk', { x, z }).ok) orte.push({ x, z });
    const at = orte[0]!;
    ausstatten(w, [], [{ x: at.x, z: at.z, w: 5, d: 5, etagen: 1, seed: 1 }]);
    expect(w.canPlace(0, 'kraftwerk', { x: at.x + 5, z: at.z })).toEqual({ ok: false, reason: 'Zu dicht an einem Haus.' });
    for (const o of orte) if (Math.max(Math.abs(o.x - at.x), Math.abs(o.z - at.z)) > 7.4) expect(w.canPlace(0, 'kraftwerk', o)).not.toMatchObject({ reason: 'Zu dicht an einem Haus.' });
  });
});
