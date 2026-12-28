import { describe, expect, it } from 'vitest';
import { HELDEN, BUILDINGS, FACTIONS, POWERS, STEALTH_SIGHT, UNITS, costOf } from '../src/shared/data';
import type { FactionId, PowerId, UnitKind } from '../src/shared/types';
import type { Ent, World } from '../src/sim/world';
import { CHAPTERS } from '../src/campaign/missions';
import { duel } from './duel';
import { flat, grant, make, mine, run, site } from './helpers';

const why = (r: { ok: boolean; reason?: string }): string => r.reason ?? 'ok';
const tough = (...us: Ent[]): void => { for (const u of us) u.maxHp = u.hp = 1e6; };
/** Volk mit Lagezentrum, vollen Kassen und sofort bereiten Fähigkeiten */
function ready(player: FactionId, w = make(1, 'normal', false, { player })): World {
  grant(w, 0, 'lage');
  w.state.players[0].salt = 5000;
  for (const p of w.state.players[0].powers) p.ready = 0;
  return w;
}
const use = (w: World, power: PowerId, at?: { x: number; z: number }): string => why(w.command(0, { type: 'power', power, at }));

describe('Voraussetzungen und Preise', () => {
  it('Tech-Baum: Kaserne, Fahrzeugwerk, Lagezentrum, danach schwere Einheiten', () => {
    const w = make(), p = w.state.players[0];
    p.salt = 9999;
    expect([w.requirement(0, 'kaserne'), w.requirement(0, 'laster')]).toEqual([null, null]);
    expect(w.requirement(0, 'fabrik')).toBe('Dafür brauchst du eine Kaserne.');
    expect(w.requirement(0, 'lage')).toBe('Dafür brauchst du ein Fahrzeugwerk.');
    expect(why(w.canPlace(0, 'fabrik', w.starts[0]))).toBe(w.requirement(0, 'fabrik'));
    const [, fabrik] = grant(w, 0, 'kaserne', 'fabrik');
    expect([w.requirement(0, 'fabrik'), w.requirement(0, 'lage'), w.requirement(0, 'panzer')]).toEqual([null, null, null]);
    expect(why(w.command(0, { type: 'train', buildingId: fabrik!.id, kind: 'haubitze' }))).toBe('Dafür brauchst du ein Lagezentrum.');
    expect(w.command(0, { type: 'build', ids: mine(w, 0, 'bauwagen').map((u) => u.id), kind: 'lage', at: site(w, 'lage') }).ok).toBe(true);
    run(w, 10);
    expect(mine(w, 0, 'lage')).toHaveLength(1);
    expect(w.requirement(0, 'haubitze')).not.toBeNull(); // im Bau zählt nicht
    run(w, 20);
    expect(w.command(0, { type: 'train', buildingId: fabrik!.id, kind: 'haubitze' }).ok).toBe(true);
    expect(w.requirement(0, 'bastion')).toBe('Bastion gibt es bei Halmark nicht.');
    expect(w.requirement(0, 'kommando')).toBeNull();
  });
  it('in Missionen gilt nur, was dort erlaubt ist', () => {
    const def = CHAPTERS.flatMap((c) => c.missions).find((m) => m.start.player === 'basis' && !m.allowed.buildings.includes('lage') && !m.allowed.buildings.includes('kommando'))!;
    const w = make(1, 'leicht', false, { mission: def.id });
    w.command(0, { type: 'weiter' });
    expect(w.state.factions).toEqual([def.player, def.enemy]);
    for (const k of ['lage', 'kommando'] as const) expect(w.requirement(0, k)).toContain('Mission');
    expect(w.requirement(1, 'kommando')).toBeNull();
    grant(w, 0, 'lage');
    expect(w.state.players[0].powers.every((p) => p.locked)).toBe(true);
    expect(use(w, FACTIONS[def.player].powers[0]!, w.starts[0])).toContain('Mission');
  });
  it('Varnholts Fahrzeuge sind teurer, auch beim Erstatten; eigenes Volk wählbar', () => {
    const w = make(1, 'normal', false, { player: 'varnholt', enemy: 'halmark' }), p = w.state.players[0], [, b] = grant(w, 0, 'kaserne', 'fabrik');
    expect(w.state.factions).toEqual(['varnholt', 'halmark']);
    p.salt = 1000;
    for (let i = 0; i < 2; i++) w.command(0, { type: 'train', buildingId: b!.id, kind: 'panzer' });
    const cost = costOf('varnholt', 'panzer');
    expect(cost).toBeGreaterThan(UNITS.panzer.cost);
    expect(p.salt).toBe(1000 - 2 * cost);
    w.command(0, { type: 'cancelTrain', buildingId: b!.id, index: 1 });
    expect(p.salt).toBe(1000 - cost);
    w.command(0, { type: 'sell', buildingId: b!.id });
    expect(p.salt).toBe(1000 + BUILDINGS.fabrik.cost / 2);
  });
  it('Halmarks Türme reichen weiter', () => {
    const w = make(1);
    expect(w.placeBuilding('turm', 0, w.starts[0]).weapon!.range).toBeCloseTo(BUILDINGS.turm.weapon!.range * FACTIONS.halmark.turmRange, 6);
    expect(w.placeBuilding('turm', 1, w.starts[1]).weapon!.range).toBe(BUILDINGS.turm.weapon!.range);
  });
});

describe('Tarnung', () => {
  it('Scharfschützen: verborgen nach kurzem Stehen, sichtbar bei Bewegung, Nähe, Schuss und Aufklärung', () => {
    const w = flat({ player: 'halmark', enemy: 'halmark' }), s = w.addUnit('scharf', 1, 80, 80), eye = w.addUnit('laster', 0, 80 + STEALTH_SIGHT + 2, 80);
    w.command(0, { type: 'stop', ids: [eye.id] });
    run(w, 0.5);
    w.command(1, { type: 'move', ids: [s.id], to: { x: 81, z: 80 } });
    run(w, 1);
    expect(s.hidden).toBe(false);
    tough(eye);
    s.cool = 1e6; // schießt vorerst nicht
    run(w, 3);
    expect(s.hidden).toBe(true);
    expect(w.visible(0, s)).toBe(false); expect(w.visible(1, s)).toBe(true);
    expect(why(w.command(0, { type: 'attack', ids: [w.addUnit('panzer', 0, 120, 120).id], targetId: s.id }))).toContain('nicht in Sicht');
    s.cool = 0;
    run(w, 1);
    expect(eye.hp).toBeLessThan(eye.maxHp);
    expect(s.hidden).toBe(false);
    w.kill(eye, null);
    run(w, 4);
    expect(s.hidden).toBe(true);
    const near = w.addUnit('laster', 0, 80 + STEALTH_SIGHT - 2, 80);
    s.cool = 1e6;
    run(w, 0.2);
    expect(s.hidden).toBe(false);
    w.kill(near, null);
    run(w, 0.2);
    expect(s.hidden).toBe(true);
    w.placeBuilding('lage', 0, w.starts[0]); w.step();
    w.state.players[0].salt = 999; w.state.players[0].powers[0]!.ready = 0;
    expect(use(w, 'aufklaerung', { x: 90, z: 80 })).toBe('ok');
    run(w, 0.2);
    expect([s.hidden, w.visible(0, s)]).toEqual([false, true]);
    run(w, POWERS.aufklaerung.seconds);
    expect(s.hidden).toBe(true);
  });
  it('wer sich verbirgt, wird nicht weiter beschossen, Flächenschaden trifft trotzdem', () => {
    const w = flat({ enemy: 'halmark' }), s = w.addUnit('scharf', 1, 80, 80), k = w.addUnit('panzer', 0, 95, 80);
    tough(s, k);
    s.cool = 1e6;
    w.command(1, { type: 'move', ids: [s.id], to: { x: 82, z: 80 } });
    run(w, 0.3);
    expect(w.command(0, { type: 'attack', ids: [k.id], targetId: s.id }).ok).toBe(true);
    run(w, 5);
    expect(s.hidden).toBe(true);
    expect([k.targetId, k.state]).toEqual([null, 'idle']);
    const hp = s.hp;
    run(w, 5);
    expect(s.hp).toBe(hp);
    w.blast(0, s.x + 1, s.z, { damage: 50, splash: 4, vsBuilding: 1, vsTruppe: 1 });
    expect(s.hp).toBeLessThan(hp);
    // auch die eigene Seite
    w.blast(0, k.x + 1, k.z, { damage: 50, splash: 4, vsBuilding: 1, vsTruppe: 1 });
    expect(k.hp).toBeLessThan(k.maxHp);
  });
  it('Saboteure: im Stand verborgen, unterwegs sichtbar', () => {
    const w = flat({ player: 'thalvor' }), t = w.addUnit('saboteure', 0, 80, 80);
    w.command(0, { type: 'move', ids: [t.id], to: { x: 90, z: 80 } });
    run(w, 1);
    expect(t.hidden).toBe(false);
    run(w, 4);
    expect(t.hidden).toBe(true);
  });
});

describe('Störwagen', () => {
  it('legt Türme und Produktion still, Strom bleibt; danach läuft alles weiter', () => {
    const w = make(1, 'normal', false, { player: 'thalvor' }), [turm] = grant(w, 1, 'turm'), hq = mine(w, 1, 'salzwerk')[0]!;
    for (const u of w.units) w.kill(u, null);
    const jam = w.addUnit('stoerer', 0, turm!.x + 10, turm!.z), bait = w.addUnit('laster', 0, turm!.x + 12, turm!.z + 4);
    tough(jam, bait);
    w.command(0, { type: 'stop', ids: [bait.id, jam.id] });
    w.command(1, { type: 'train', buildingId: hq.id, kind: 'laster' });
    w.step();
    const made = w.state.players[1].powerMade;
    run(w, 3);
    expect([turm!.jammed, turm!.state, bait.hp]).toEqual([true, 'idle', bait.maxHp]);
    expect(w.state.players[1].powerMade).toBe(made);
    jam.x = jam.ox = hq.x + 12; jam.z = jam.oz = hq.z; w.step();
    const at = hq.queue[0]!.progress;
    run(w, 1);
    expect([hq.jammed, hq.queue[0]!.progress]).toEqual([true, at]);
    w.kill(jam, null);
    run(w, 4);
    expect([turm!.jammed, hq.jammed]).toEqual([false, false]);
    expect(hq.queue[0]!.progress).toBeGreaterThan(at);
    expect(bait.hp).toBeLessThan(bait.maxHp);
  });
  it('bleibt im Angriffsmarsch hinter den Kämpfern und stört den Turm, an dem sie kämpfen', () => {
    const w = flat({ player: 'thalvor' });
    const turm = w.placeBuilding('turm', 1, { x: 80, z: 60 });
    w.placeBuilding('kraftwerk', 1, { x: 80, z: 40 });
    tough(turm);
    const us = [0, 1, 2].map((i) => w.addUnit('panzer', 0, 76 + i * 4, 110)), jam = w.addUnit('stoerer', 0, 80, 108);
    tough(...us, jam);
    w.command(0, { type: 'move', ids: [jam, ...us].map((u) => u.id), to: { x: 80, z: 66 }, attackMove: true });
    const d = (u: Ent): number => Math.hypot(u.x - turm.x, u.z - turm.z);
    let ahead = -99;
    run(w, 4);
    run(w, 16, () => { ahead = Math.max(ahead, Math.min(...us.map(d)) - d(jam)); });
    expect(turm.jammed).toBe(true);
    expect(us.some((u) => u.targetId === turm.id)).toBe(true);
    expect(ahead).toBeLessThan(3);
  });
});

describe('Fähigkeiten', () => {
  it('Lagezentrum, Wartezeit, Salz, Ziel und Volk werden geprüft', () => {
    const w = make(), p = w.state.players[0], slot = p.powers[0]!, at = w.starts[0];
    expect([slot.id, slot.locked, slot.ready]).toEqual(['aufklaerung', true, POWERS.aufklaerung.cooldown / 2]);
    expect(use(w, 'aufklaerung', at)).toBe('Dafür brauchst du ein Lagezentrum.');
    expect(use(w, 'konvoi')).toContain('Volk');
    run(w, 2);
    expect(slot.ready).toBe(POWERS.aufklaerung.cooldown / 2);
    grant(w, 0, 'lage');
    expect(slot.locked).toBe(false);
    expect(use(w, 'aufklaerung', at)).toContain('Sekunden');
    run(w, POWERS.aufklaerung.cooldown / 2);
    expect(slot.ready).toBe(0);
    for (const bad of [undefined, { x: -5, z: 10 }, { x: NaN, z: 1 }, { x: 10, z: 999 }]) expect(use(w, 'aufklaerung', bad)).toContain('Ziel');
    p.salt = POWERS.aufklaerung.cost - 1;
    expect(use(w, 'aufklaerung', at)).toContain('Salz');
    p.salt = POWERS.aufklaerung.cost;
    w.drainEvents();
    expect(use(w, 'aufklaerung', { x: 120, z: 40 })).toBe('ok');
    expect([p.salt, slot.ready]).toEqual([0, POWERS.aufklaerung.cooldown]);
    expect(w.drainEvents()).toContainEqual({ type: 'power', side: 0, power: 'aufklaerung', x: 120, z: 40 });
    expect(w.tileSeen(0, 120, 40)).toBe(2);
    expect(w.state.zones).toHaveLength(1);
    run(w, POWERS.aufklaerung.seconds + 0.5);
    expect(w.state.zones).toHaveLength(0);
    expect(w.tileSeen(0, 120, 40)).toBe(1);
  });
  it('Trommelfeuer: wer stehen bleibt, leidet schwer, wer weicht, kaum; beide Seiten', () => {
    const loss = (flee: boolean, side: 0 | 1): number => {
      let left = 0;
      for (const seed of [1, 2, 3]) {
        const w = ready('halmark', make(seed));
        w.nav.solid.fill(0); w.nav.rebuild();
        const us = Array.from({ length: 12 }, (_, i) => w.addUnit('panzer', side, 74 + (i % 4) * 4, 76 + Math.floor(i / 4) * 4));
        run(w, 0.1);
        expect(use(w, 'trommelfeuer', { x: 80, z: 80 })).toBe('ok');
        run(w, 0.5);
        if (flee) w.command(side, { type: 'move', ids: us.map((u) => u.id), to: { x: 112, z: 80 } });
        run(w, 2.2);
        expect(us.every((u) => u.hp === u.maxHp)).toBe(true);
        run(w, 8);
        left += us.reduce((n, u) => n + (u.dead ? 0 : u.hp / u.maxHp), 0) / us.length / 3;
        expect(w.state.zones).toHaveLength(0);
      }
      return 1 - left;
    };
    const stay = loss(false, 1), flee = loss(true, 1);
    console.log(`Trommelfeuer auf zwölf Panzer: ${(stay * 100).toFixed(0)} % stehend, ${(flee * 100).toFixed(0)} % weichend`);
    expect(stay).toBeGreaterThan(0.5);
    expect(flee).toBeLessThan(0.12);
    expect(loss(false, 0)).toBeGreaterThan(0.5);
  });
  it('Konvoi: drei Fahrzeuge am Ende der Bahnlinie, beladen, liefern ab; das Limit gilt', () => {
    const w = ready('thalvor'), p = w.state.players[0], hq = mine(w, 0, 'kommando')[0]!;
    p.unitCap = p.unitCount + 2;
    expect(use(w, 'konvoi')).toBe('Einheitenlimit erreicht.');
    p.unitCap = 60;
    const old = new Set(w.units), salt = p.salt;
    w.drainEvents();
    expect(use(w, 'konvoi')).toBe('ok');
    const us = w.units.filter((u) => !old.has(u)), cargo = us.find((u) => u.kind === 'laster')!;
    expect(us.map((u) => u.kind).sort()).toEqual(['geleit', 'geleit', 'laster']);
    expect(cargo.cargo).toBe(UNITS.laster.capacity);
    const { rail } = w.state.map;
    for (const u of us) {
      expect(Math.min(...[rail[0]!, rail[rail.length - 1]!].map((e) => Math.hypot(e.x - u.x, e.z - u.z)))).toBeLessThan(9);
      expect(Math.hypot(u.x - hq.x, u.z - hq.z)).toBeGreaterThan(60);
    }
    expect(w.drainEvents().some((e) => e.type === 'power' && e.power === 'konvoi' && Math.hypot(e.x - cargo.x, e.z - cargo.z) < 9)).toBe(true);
    let spread = 0, fetched = 0;
    run(w, 35, () => {
      if (cargo.cargo > 0 && !fetched) spread = Math.max(spread, ...us.map((u) => Math.hypot(u.x - cargo.x, u.z - cargo.z)));
      else fetched ||= w.state.time;
    });
    expect(fetched).toBeGreaterThan(0);
    expect(p.salt).toBeGreaterThan(salt - POWERS.konvoi.cost);
    expect(spread).toBeLessThan(25);
    for (const u of us) expect(Math.hypot(u.x - hq.x, u.z - hq.z)).toBeLessThan(45);
  });
  it('Konvoi lässt sich unterwegs abfangen', () => {
    const w = ready('thalvor'), p = w.state.players[0];
    use(w, 'konvoi');
    const cargo = w.units.filter((u) => u.side === 0 && u.kind === 'laster').at(-1)!, foe = [0, 1, 2, 3, 4].map(() => w.placeUnit('panzer', 1, cargo.x, cargo.z));
    w.command(1, { type: 'attack', ids: foe.map((u) => u.id), targetId: cargo.id });
    w.fogs[1].fill(2);
    w.command(1, { type: 'attack', ids: foe.map((u) => u.id), targetId: cargo.id });
    run(w, 12);
    expect(cargo.dead).toBe(true);
    expect([...w.state.wrecks.values()].some((k) => k.kind === 'laster')).toBe(true);
    expect(p.stats.lost).toBeGreaterThan(0);
  });
  it('Feldversorgung heilt nur Eigene im Gebiet', () => {
    const w = ready('varnholt'), at = { x: w.starts[0].x + 20, z: w.starts[0].z - 20 };
    const [a, far, foe] = [w.addUnit('panzer', 0, at.x, at.z), w.addUnit('panzer', 0, at.x - 26, at.z), w.addUnit('laster', 1, at.x + 3, at.z)];
    for (const u of [a!, far!, foe!]) u.hp = 50;
    a!.cool = far!.cool = 1e6;
    w.command(1, { type: 'stop', ids: [foe!.id] });
    use(w, 'versorgung', at);
    run(w, 5);
    expect(a!.hp).toBeGreaterThan(100); expect(far!.hp).toBe(50); expect(foe!.hp).toBeLessThanOrEqual(50);
  });
  it('Funkstörung legt Gebäude im Gebiet auf Zeit lahm', () => {
    const w = ready('thalvor'), hq = mine(w, 1, 'kommando')[0]!;
    use(w, 'funkstoerung', { x: hq.x + POWERS.funkstoerung.r, z: hq.z });
    w.step();
    expect([hq.jammed, mine(w, 0, 'kommando')[0]!.jammed]).toEqual([true, false]);
    run(w, POWERS.funkstoerung.seconds + 0.1);
    expect(hq.jammed).toBe(false);
  });
});

describe('Waffen', () => {
  it('Mörser schießt im Bogen auf den vorhergesagten Punkt und nicht zu nah', () => {
    const w = flat({ player: 'varnholt' }), m = w.addUnit('moerser', 0, 60, 80), run1 = w.addUnit('laster', 1, 80, 70);
    tough(m, run1);
    w.command(1, { type: 'move', ids: [run1.id], to: { x: 80, z: 120 } });
    let lead = 0;
    run(w, 5, () => { for (const e of w.drainEvents()) if (e.type === 'shot' && e.from === m.id) lead = Math.max(lead, Math.hypot(e.tx - run1.x, e.tz - run1.z)); });
    expect(lead).toBeGreaterThan(1);
  });
  it('Sturmtrupp und Saboteure sprengen Gebäude schneller als Schützen und Raketen gleicher Kosten', () => {
    const rate = (k: UnitKind): number => { const p = UNITS[k].weapon!; return (p.damage * p.vsBuilding) / p.cooldown / UNITS[k].cost; };
    for (const k of ['sturm', 'saboteure'] as const) { expect(rate(k)).toBeGreaterThan(rate('schuetzen')); expect(rate(k)).toBeGreaterThan(rate('raketen')); }
  });
  it('Schnelle fahren im gemeinsamen Angriffsmarsch nicht voraus', () => {
    const w = flat({ player: 'thalvor' }), a = w.addUnit('geleit', 0, 40, 120), b = w.addUnit('panzer', 0, 44, 120);
    w.command(0, { type: 'move', ids: [a.id, b.id], to: { x: 120, z: 120 }, attackMove: true });
    run(w, 6);
    expect(Math.abs(a.x - b.x)).toBeLessThan(8);
  });
});

describe('Computer spielt jedes Volk', () => {
  it.each([['halmark', 'thalvor'], ['varnholt', 'halmark'], ['thalvor', 'varnholt']] as [FactionId, FactionId][])('%s gegen %s: eigene Einheiten, Lagezentrum und Fähigkeiten', (a, b) => {
    const built = [new Set<string>(), new Set<string>()], powers = new Set<string>();
    for (const seed of [1, 2, 5, 6]) {
      const d = duel(a, b, seed, 'normal', 1200);
      d.trained.forEach((t, s) => Object.keys(t).forEach((k) => built[s]!.add(k)));
      Object.keys(d.powers).forEach((k) => powers.add(k));
    }
    for (const [s, f] of [a, b].entries()) {
      for (const k of built[s]!) expect(FACTIONS[f].units).toContain(k);
      // Rüstwagen, Söldner und Sonderfahrzeuge kommen nur, wenn die Lage passt; Flugzeuge kommen spät und Flugabwehr nur als Antwort darauf, das prüft luft.test.ts; Lkw, Elitetrupps und Helden sind selten, das prüfen kapern.test.ts und helden.test.ts
      const boden = FACTIONS[f].units.filter((k) => UNITS[k].armor !== 'luft' && k !== 'flak' && k !== 'lkw' && k !== 'elite' && k !== HELDEN[f]);
      expect(boden.filter((k) => built[s]!.has(k)).length).toBeGreaterThanOrEqual(boden.length - 7);
      expect(FACTIONS[f].powers.some((p) => powers.has(p))).toBe(true);
    }
  }, 60000);
});
