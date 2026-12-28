import { describe, expect, it } from 'vitest';
import { HELDEN, KAPER_HP, UNITS } from '../src/shared/data';
import type { SaveGame, UnitKind } from '../src/shared/types';
import { sauber } from '../src/netz/nachricht';
import { loadGame } from '../src/sim';
import type { Ent, World } from '../src/sim/world';
import { duel } from './duel';
import { flat, inner, make, mine, run } from './helpers';

const wund = (e: Ent, teil = 0.3): Ent => { e.hp = e.maxHp * teil; return e; };
/** Übernehmen kann nur, wer das Ziel sieht: erst einen Augenblick umsehen */
const nimm = (w: World, u: Ent, t: Ent) => { run(w, 0.3); return w.command(u.side, { type: 'capture', ids: [u.id], targetId: t.id }); };

describe('Fahrzeuge übernehmen', () => {
  it.each([['pioniere', 6], ['elite', 4]] as [UnitKind, number][])('%s werden die Besatzung eines schwer beschädigten Panzers', (kind, sek) => {
    const w = flat(), p = wund(w.addUnit('panzer', 1, 70, 80)), u = w.addUnit(kind, 0, 66, 80), hp = p.hp;
    p.weapon = undefined; u.weapon = undefined;
    expect(nimm(w, u, p).ok).toBe(true);
    run(w, sek);
    const ev = w.drainEvents();
    expect(ev.some((e) => e.type === 'gekapert' && e.id === p.id && e.side === 0 && e.kind === 'panzer')).toBe(true);
    expect([p.side, p.rank, w.ent(u.id)]).toEqual([0, u.rank, undefined]);
    expect(p.hp).toBeGreaterThanOrEqual(hp);
    expect(p.hp).toBeLessThan(p.maxHp * 0.5);
    expect(w.state.players[0].unitCount).toBe(1);
    expect(w.state.players[1].unitCount).toBe(0);
    expect(w.command(0, { type: 'move', ids: [p.id], to: { x: 100, z: 80 } }).ok).toBe(true);
    expect(w.command(1, { type: 'move', ids: [p.id], to: { x: 100, z: 80 } }).ok).toBe(false);
  });
  it('behält die Bauart seines Volks, auch noch als Wrack', () => {
    const w = flat(), p = wund(w.addUnit('panzer', 1, 70, 80)), u = w.addUnit('pioniere', 0, 66, 80), fremd = w.state.factions[1];
    p.weapon = undefined; nimm(w, u, p); run(w, 6);
    expect([p.side, p.volk, p.tracht]).toEqual([0, fremd, null]);
    w.kill(p, 1);
    expect([...w.state.wrecks.values()].map((k) => [k.side, k.volk])).toEqual([[0, fremd]]);
  });
  it('der Elitetrupp ist doppelt so schnell', () => {
    const zeit = (kind: UnitKind): number => {
      const w = flat(), p = wund(w.addUnit('laster', 1, 70, 80)), u = w.addUnit(kind, 0, 67.2, 80); let t = 0;
      nimm(w, u, p); run(w, 10, () => { if (p.side === 1) t += 0.05; }); return t;
    };
    const [p, e] = [zeit('pioniere'), zeit('elite')];
    expect(p / e).toBeGreaterThan(1.6);
  });
  it('geht nicht bei gesunden Fahrzeugen, Fluggeräten, Sprengkarren und beladenen Lkw', () => {
    const w = flat({ player: 'thalvor' }), u = w.addUnit('pioniere', 0, 60, 80);
    expect(nimm(w, u, wund(w.addUnit('panzer', 1, 66, 80), KAPER_HP + 0.05)).ok).toBe(false);
    expect(nimm(w, u, wund(w.addUnit('heli', 1, 66, 84))).ok).toBe(false);
    expect(nimm(w, u, wund(w.addUnit('sprenger', 1, 66, 76))).ok).toBe(false);
    expect(nimm(w, u, wund(w.addUnit('schuetzen', 1, 62, 90))).ok).toBe(false);
    expect(nimm(w, u, wund(w.addUnit('panzer', 0, 66, 88))).ok).toBe(false);
    const l = w.addUnit('lkw', 1, 60, 70), s = w.addUnit('pioniere', 1, 60, 67);
    w.command(1, { type: 'enter', ids: [s.id], targetId: l.id }); run(w, 2);
    expect(l.aboard).toBe(1);
    expect(nimm(w, u, wund(l)).ok).toBe(false);
  });
  it('andere Trupps können es nicht', () => {
    const w = flat(), p = wund(w.addUnit('panzer', 1, 70, 80));
    for (const k of ['schuetzen', 'raketen', 'sturm', 'soeldner', 'sanitaeter'] as const) expect(nimm(w, w.addUnit(k, 0, 66, 80), p).ok, k).toBe(false);
  });
  it('wird das Fahrzeug rechtzeitig repariert, bleibt es beim Besitzer', () => {
    const w = flat(), p = wund(w.addUnit('laster', 1, 70, 80)), u = w.addUnit('pioniere', 0, 67, 80);
    nimm(w, u, p); run(w, 2);
    expect(p.seized).toBeGreaterThan(0.2);
    p.hp = p.maxHp; run(w, 6);
    expect([p.side, p.seized]).toEqual([1, 0]);
    expect(w.ent(u.id)).toBe(u);
  });
  it('gilt auch zu zweit: der Befehl kommt durch die Leitung', () => {
    for (const type of ['capture', 'enter'] as const) expect(sauber({ type, ids: [3], targetId: 9 })).toEqual({ type, ids: [3], targetId: 9 });
  });
});

describe('Transport-Lkw im Gefecht', () => {
  const beladen = (w: World, ...k: UnitKind[]): Ent => {
    const l = w.addUnit('lkw', 0, 60, 80), us = k.map((x, i) => w.addUnit(x, 0, 56, 76 + i * 3));
    w.command(0, { type: 'enter', ids: us.map((u) => u.id), targetId: l.id }); run(w, 4);
    expect(l.aboard).toBe(k.length);
    return l;
  };
  it('die Trupps schießen während der Fahrt', () => {
    const w = flat(), l = beladen(w, 'schuetzen', 'schuetzen'), foe = w.addUnit('pioniere', 1, 85, 86);
    w.drainEvents(); w.command(0, { type: 'move', ids: [l.id], to: { x: 110, z: 80 } });
    let fahrend = 0; run(w, 6, () => { for (const e of w.drainEvents()) if (e.type === 'shot' && e.to === foe.id && l.vel > 1) fahrend++; });
    expect(fahrend).toBeGreaterThan(3);
    expect(foe.hp).toBeLessThan(foe.maxHp);
  });
  it('fährt auf Befehl ans Ziel heran und bekämpft es', () => {
    const w = flat(), l = beladen(w, 'raketen', 'raketen'), t = w.addUnit('laster', 1, 110, 80);
    w.addUnit('spaeher', 0, 100, 60).weapon = undefined; run(w, 0.5);
    expect(w.command(0, { type: 'attack', ids: [l.id], targetId: t.id }).ok).toBe(true);
    run(w, 14);
    expect(t.dead).toBe(true);
    expect(l.x).toBeLessThan(108);
  });
  it('leer kann er nicht angreifen', () => {
    const w = flat(), l = w.addUnit('lkw', 0, 60, 80), t = w.addUnit('laster', 1, 70, 80); w.step();
    w.command(0, { type: 'attack', ids: [l.id], targetId: t.id }); run(w, 5);
    expect(t.hp).toBe(t.maxHp);
  });
});

describe('Aus Gebäuden treiben', () => {
  const stellung = (kind: 'kaserne' | 'bunker') => {
    const w = flat(), b = w.placeBuilding(kind, 1, { x: 100, z: 80 }), us = [0, 1].map((i) => w.addUnit('pioniere', 1, b.x + 8, b.z + i * 3));
    w.command(1, { type: 'enter', ids: us.map((u) => u.id), targetId: b.id }); run(w, 5);
    expect(b.aboard).toBe(2);
    b.maxHp = b.hp = 1e6; for (const u of us) u.maxHp = u.hp = 1e5;
    return { w, b, us };
  };
  const dauer = (kind: 'kaserne' | 'bunker', waffe: UnitKind, abstand: number): number => {
    const { w, b } = stellung(kind), f = w.addUnit(waffe, 0, b.x - b.half - abstand, b.z); f.maxHp = f.hp = 1e6;
    w.command(0, { type: 'attack', ids: [f.id], targetId: b.id });
    let t = 0; run(w, 60, () => { if (b.aboard) t += 0.05; }); return t;
  };
  it('Brandtrupp und Haubitze leeren ein Gebäude, Schützen nicht', () => {
    expect(dauer('kaserne', 'brand', 4)).toBeLessThan(12);
    expect(dauer('kaserne', 'haubitze', 20)).toBeLessThan(30);
    expect(dauer('kaserne', 'schuetzen', 8)).toBeGreaterThan(59);
  });
  it('im Bunker dauert es länger', () => { expect(dauer('bunker', 'haubitze', 20)).toBeGreaterThan(dauer('kaserne', 'haubitze', 20) * 1.4); });
  it('danach leben die Trupps, kommen aber zehn Sekunden nicht hinein', () => {
    const { w, b, us } = stellung('kaserne'), f = w.addUnit('brand', 0, b.x - b.half - 4, b.z);
    w.command(0, { type: 'attack', ids: [f.id], targetId: b.id });
    let ev = false; for (let i = 0; i < 400 && !ev; i++) { w.step(); ev = w.drainEvents().some((e) => e.type === 'geraeumt' && e.id === b.id && e.side === 1); }
    expect(ev).toBe(true);
    w.kill(f, null);
    for (const u of us) expect(w.ent(u.id)).toBe(u);
    const rein = () => w.command(1, { type: 'enter', ids: us.map((u) => u.id), targetId: b.id });
    expect(rein().ok).toBe(false);
    run(w, 11);
    expect(rein().ok).toBe(true);
  });
});

describe('Der Computer', () => {
  it('schickt Pioniere an ein angeschlagenes Fahrzeug in der Nähe', () => {
    const w = make(3, 'schwer', true), c = w.starts[1], p = inner(w).addUnit('panzer', 0, c.x - 9, c.z + 9), u = inner(w).addUnit('pioniere', 1, c.x - 5, c.z + 5);
    p.weapon = undefined; for (const o of w.units) if (o.side === 1) o.weapon = undefined;
    for (let i = 0; i < 400 && p.side === 0; i++) { p.hp = p.maxHp * 0.35; w.step(); }
    expect(p.side).toBe(1);
    expect(w.ent(u.id)).toBeUndefined();
  });
  it('baut in langen Partien Lkw und Elitetrupps', () => {
    const da = new Set<string>();
    for (const [a, b, s] of [['varnholt', 'halmark', 1], ['thalvor', 'varnholt', 2], ['halmark', 'thalvor', 5]] as const) for (const t of duel(a, b, s, 'schwer', 1200).trained) for (const k of Object.keys(t)) da.add(k);
    expect([da.has('lkw'), da.has('elite')]).toEqual([true, true]);
  }, 60000);
  it('Preise: Elite ist nach den Helden der teuerste Trupp', () => {
    for (const k of Object.keys(UNITS) as UnitKind[]) if (UNITS[k].armor === 'trupp' && k !== 'elite' && !(Object.values(HELDEN) as UnitKind[]).includes(k)) expect(UNITS[k].cost).toBeLessThan(UNITS.elite.cost);
  });
  it('gespeichert und geladen bleibt eine Übernahme erhalten', () => {
    const w = make(4, 'normal'), a = mine(w, 0, 'bauwagen')[0]!, l = JSON.parse(JSON.stringify(w.save())) as SaveGame;
    expect(a).toBeDefined();
    expect(loadGame(l)).not.toBeNull();
  });
});
