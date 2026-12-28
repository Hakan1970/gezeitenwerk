import { describe, expect, it } from 'vitest';
import { CHEF_IDS, CHEFS, FACTIONS, LAHM, POWERS, unitsOf } from '../src/shared/data';
import { RANG_AB, RANG_MAX, RANG_PUNKTE, VORTEILE, VORTEIL_IDS, vorteileVon } from '../src/shared/vorteile';
import { createGame, loadGame } from '../src/sim/index';
import type { World } from '../src/sim/world';
import type { FactionId, SaveGame, VorteilId } from '../src/shared/types';
import { MISSIONS } from '../src/campaign/missions';
import { duel } from './duel';

const spiel = (player: FactionId, chef?: string, enemy: FactionId = 'varnholt'): World => {
  const w = createGame({ seed: 7, difficulty: 'normal', player, enemy, chef, duell: true } as never) as World;
  w.placeBuilding('lage', 0, { x: w.starts[0].x + 14, z: w.starts[0].z }); w.state.players[0].salt = 9999;
  return w;
};
const lauf = (w: World, sek: number): void => { const bis = w.state.time + sek; while (w.state.time < bis - 1e-6) w.step(); };
const reich = (w: World, ...ids: VorteilId[]): void => { const p = w.state.players[0]; p.rang = 5; p.punkte = 20; for (const id of ids) expect(w.command(0, { type: 'vorteil', id }), id).toEqual({ ok: true }); };
/** Fähigkeit sofort einsetzen */
const los = (w: World, power: keyof typeof POWERS, at: { x: number; z: number }): void => { w.step(); w.state.players[0].powers.find((p) => p.id === power)!.ready = 0; expect(w.command(0, { type: 'power', power, at }), power).toEqual({ ok: true }); };
const mitte = (w: World) => ({ x: w.size / 2, z: w.size / 2 });

describe('Generalspunkte', () => {
  it('jedes Volk hat für jeden Rang etwas, jeder Kommandant genau einen eigenen Vorteil', () => {
    for (const f of Object.keys(FACTIONS) as FactionId[]) for (const r of [1, 3, 5]) expect(vorteileVon(f).some((v) => VORTEILE[v].rang === r), `${f} ${r}`).toBe(true);
    for (const c of CHEF_IDS) expect(vorteileVon(CHEFS[c].volk, c).filter((v) => VORTEILE[v].chef), c).toHaveLength(1);
    for (const v of VORTEIL_IDS) for (const k of VORTEILE[v].vet?.kinds ?? []) expect(unitsOf(VORTEILE[v].volk, VORTEILE[v].chef ?? null).includes(k) || k === 'heli', `${v} ${k}`).toBe(true);
  });
  it('Abschüsse bringen Ruhm, Rang und Punkte', () => {
    const w = spiel('halmark'), p = w.state.players[0];
    expect([p.rang, p.punkte]).toEqual([1, 1]);
    for (let i = 0; i < 40 && p.rang < 2; i++) w.kill(w.addUnit('panzer', 1, 50, 50), 0);
    expect(p.rang).toBe(2); expect(p.punkte).toBe(1 + RANG_PUNKTE[1]!); expect(p.ruhm).toBeGreaterThanOrEqual(RANG_AB[1]!);
    expect(w.drainEvents().some((e) => e.type === 'befoerdert' && e.rang === 2)).toBe(true);
    for (let i = 0; i < 200 && p.rang < RANG_MAX; i++) w.kill(w.addUnit('panzer', 1, 50, 50), 0);
    expect(p.punkte).toBe(RANG_PUNKTE.reduce((a, b) => a + b, 0));
    const vorher = p.ruhm; w.kill(w.addUnit('panzer', 0, 50, 50), 0); expect(p.ruhm).toBe(vorher);
  });
  it('Rang, Punkte, fremde Tafeln und volle Stufen sperren', () => {
    const w = spiel('halmark', 'thoma'), nimm = (id: VorteilId) => w.command(0, { type: 'vorteil', id }).ok;
    expect([nimm('salve'), nimm('dividende'), nimm('rotorstaffel')]).toEqual([false, false, false]);
    expect([nimm('gebirgsdrill'), nimm('spaehkette')]).toEqual([true, false]);
    reich(w, 'eisernewacht', 'salve', 'salve', 'salve'); expect(nimm('salve')).toBe(false);
  });
  it('Missionen kennen keine Generalspunkte', () => {
    const w = createGame({ seed: 1, difficulty: 'normal', mission: MISSIONS[0]!.id } as never) as World;
    expect(w.state.players[0].rang).toBe(0); expect(w.command(0, { type: 'vorteil', id: 'gebirgsdrill' }).ok).toBe(false);
  });
  it('Dienstgrad, Preis, Forschungszuschlag und Prämie wirken', () => {
    const h = spiel('halmark', 'rabenau'), teuer = h.price(0, 'heli'); reich(h, 'gebirgsdrill', 'rotorstaffel');
    expect(h.addUnit('schuetzen', 0, 40, 40).rank).toBe(1); expect(h.price(0, 'heli')).toBeLessThan(teuer);
    const v = spiel('varnholt', 'stahr'), alt = v.addUnit('panzer', 0, 40, 40), hp = alt.maxHp; reich(v, 'doppelplatten', 'schrottpraemie');
    expect(alt.maxHp / hp).toBeCloseTo(1.14, 1);
    const salz = v.state.players[0].salt; v.kill(v.addUnit('panzer', 1, 60, 60), 0); expect(v.state.players[0].salt).toBeGreaterThan(salz);
  });
});

describe('Fähigkeiten aus Generalspunkten', () => {
  it('Absetzung und Stollenausbruch bringen je Stufe mehr Trupps ans Ziel', () => {
    for (const [f, id] of [['halmark', 'absetzung'], ['varnholt', 'ausbruch']] as [FactionId, 'absetzung' | 'ausbruch'][]) {
      const zahl = [1, 3].map((n) => { const w = spiel(f); reich(w, ...Array.from({ length: n }, () => id)); los(w, id, mitte(w)); lauf(w, 3); return w.units.filter((u) => u.side === 0 && u.trupp && Math.hypot(u.x - w.size / 2, u.z - w.size / 2) < 14).length; });
      expect(zahl[0], id).toBe(2); expect(zahl[1]!, id).toBeGreaterThan(3);
    }
  });
  it('Minensperre legt zwei Felder', () => {
    const w = spiel('halmark'); reich(w, 'minensperre'); los(w, 'minensperre', mitte(w)); lauf(w, 3);
    expect(w.buildings.filter((b) => b.kind === 'minen' && b.side === 0)).toHaveLength(2);
  });
  it('Grubengas tötet Trupps und verschont Fahrzeuge', () => {
    const w = spiel('varnholt'), at = mitte(w); reich(w, 'grubengas');
    const t = w.placeUnit('schuetzen', 1, at.x, at.z), p = w.placeUnit('laster', 1, at.x + 3, at.z), hp = p.hp;
    t.hold = true; los(w, 'grubengas', at); lauf(w, 14);
    expect(t.dead).toBe(true); expect(p.hp).toBe(hp);
  });
  it('Tiefflug trifft den Streifen, drei Flieger mehr als einer', () => {
    const schaden = [1, 3].map((n) => { const w = spiel('thalvor'), at = mitte(w); reich(w, ...Array.from({ length: n }, () => 'tiefflug' as const));
      const us = [0, 1, 2, 3, 4].map((i) => w.placeUnit('laster', 1, at.x + (i - 2) * 3, at.z)); los(w, 'tiefflug', at); lauf(w, 5); return us.reduce((s, u) => s + u.maxHp - Math.max(u.hp, 0), 0); });
    expect(schaden[0]).toBeGreaterThan(0); expect(schaden[1]!).toBeGreaterThan(schaden[0]!);
  });
  it('Kurzschluss hält Fahrzeuge und Gebäude an, danach laufen sie wieder', () => {
    const w = spiel('thalvor'), at = mitte(w); reich(w, 'kurzschluss');
    const u = w.placeUnit('panzer', 1, at.x, at.z), b = w.placeBuilding('turm', 1, { x: at.x + 6, z: at.z });
    los(w, 'kurzschluss', at); lauf(w, 3); expect([u.jammed, b.jammed]).toEqual([true, true]);
    lauf(w, LAHM + 2); expect([u.jammed, b.jammed]).toEqual([false, false]);
  });
  it('bessere Fähigkeiten: kostenlose Aufklärung, mehr Granaten, Panzer im Konvoi', () => {
    const w = spiel('halmark'); reich(w, 'spaehkette'); const salz = w.state.players[0].salt; los(w, 'aufklaerung', mitte(w));
    expect(w.state.players[0].salt).toBeGreaterThanOrEqual(salz); expect(w.state.zones[0]!.r).toBeCloseTo(POWERS.aufklaerung.r * 1.4, 5);
    const t = spiel('thalvor'); reich(t, 'grossauftrag', 'grossauftrag'); const vor = t.units.filter((u) => u.side === 0 && u.kind === 'panzer').length;
    t.step(); t.state.players[0].powers.find((p) => p.id === 'konvoi')!.ready = 0; expect(t.command(0, { type: 'power', power: 'konvoi' }).ok).toBe(true);
    expect(t.units.filter((u) => u.side === 0 && u.kind === 'panzer').length).toBe(vor + 2);
  });
  it('gespeichert und geladen bleiben Rang und Vorteile', () => {
    const w = createGame({ seed: 7, difficulty: 'normal', player: 'thalvor', enemy: 'halmark' } as never) as World;
    lauf(w, 2); expect(w.command(0, { type: 'vorteil', id: 'dividende' }).ok).toBe(true); lauf(w, 5);
    const l = loadGame(JSON.parse(JSON.stringify(w.save())) as SaveGame) as World;
    expect(l.state.players[0]).toEqual(w.state.players[0]); expect(l.state.players[0].vorteile).toEqual({ dividende: 1 });
  });
});

it('der Computer gibt seine Punkte aus und nutzt, was sie bringen', () => {
  const genutzt = new Set<string>();
  for (const [a, b, s] of [['halmark', 'thalvor', 301], ['varnholt', 'thalvor', 302]] as const) for (const k in duel(a, b, s, 'schwer', 1500).powers) genutzt.add(k);
  expect(['absetzung', 'ausbruch', 'tiefflug', 'minensperre', 'grubengas', 'kurzschluss'].filter((k) => genutzt.has(k)).length, [...genutzt].join()).toBeGreaterThanOrEqual(3);
}, 90_000);
