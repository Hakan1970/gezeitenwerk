import { describe, expect, it } from 'vitest';
import { BUILDINGS, CHEFS, CHEF_IDS, FACTIONS, UNITS, chefsOf, costOf, madeAt, unitsOf, WERFER_SALVE } from '../src/shared/data';
import type { FactionId } from '../src/shared/types';
import { createGame, loadGame } from '../src/sim';
import { flat, grant, make, mine, run } from './helpers';

const VOELKER = Object.keys(FACTIONS) as FactionId[];

describe('Eigene Werke je Volk', () => {
  it('nur Thalvor baut einen Flugplatz, Varnholt fliegt nicht', () => {
    expect(VOELKER.filter((f) => BUILDINGS.flugplatz.volk === f)).toEqual(['thalvor']);
    expect(FACTIONS.varnholt.units.some((k) => UNITS[k].armor === 'luft')).toBe(false);
    const w = make(1);
    expect(w.requirement(0, 'flugplatz')).toContain('gibt es bei Halmark nicht');
    expect(w.requirement(1, 'schmiede')).not.toContain('gibt es bei');
    expect(w.requirement(0, 'heli')).toContain('gibt es bei');
  });
  it('jede Einheit eines Volks hat ein Gebäude, das dieses Volk bauen kann', () => {
    for (const c of CHEF_IDS) for (const k of unitsOf(CHEFS[c].volk, c))
      expect((Object.keys(BUILDINGS) as (keyof typeof BUILDINGS)[]).some((b) => madeAt(k, b) && (BUILDINGS[b].volk ?? CHEFS[c].volk) === CHEFS[c].volk), `${c} ${k}`).toBe(true);
  });
  it('das Belagerungsgeschütz schießt weiter als jeder Geschützturm, aus der Nähe ist es wehrlos', () => {
    const w = flat(), g = w.addUnit('belagerer', 0, 60, 80), t = w.placeBuilding('turm', 1, { x: 100, z: 80 });
    w.placeBuilding('kraftwerk', 1, { x: 130, z: 130 });
    w.scoutArea(100, 80, 10);
    expect(w.command(0, { type: 'attack', ids: [g.id], targetId: t.id }).ok).toBe(true);
    const hp = t.hp;
    run(w, 15);
    expect(t.hp).toBeLessThan(hp);
    expect(g.hp).toBe(g.maxHp);
    const v = flat(), h = v.addUnit('belagerer', 0, 80, 80), s = v.addUnit('schuetzen', 1, 86, 80);
    run(v, 65);
    expect([v.ent(h.id), !!v.ent(s.id)]).toEqual([undefined, true]);
  });
  it('der Raketenwerfer verschießt eine Salve und lädt dann lange', () => {
    const w = flat(), u = w.addUnit('werfer', 0, 60, 80), t = w.addUnit('panzer', 1, 80, 80);
    t.maxHp = t.hp = 1e6; t.weapon = undefined;
    w.scoutArea(80, 80, 10);
    w.command(0, { type: 'attack', ids: [u.id], targetId: t.id });
    let n = 0;
    run(w, 9, () => { for (const e of w.drainEvents()) if (e.type === 'shot' && e.kind === 'werfer') n++; });
    expect(n).toBe(WERFER_SALVE);
  });
  it('der Bohrpanzer frisst ein Gebäude aus der Nähe, Panzer im Verbund stoppen ihn', () => {
    const w = flat({ player: 'varnholt', enemy: 'halmark' }), u = w.addUnit('bohrer', 0, 70, 80), t = w.placeBuilding('kaserne', 1, { x: 90, z: 80 });
    w.scoutArea(90, 80, 10);
    w.command(0, { type: 'attack', ids: [u.id], targetId: t.id });
    run(w, 25);
    expect(t.dead).toBe(true);
    const v = flat({ player: 'varnholt', enemy: 'halmark' }), b = v.addUnit('bohrer', 0, 50, 80);
    for (let i = 0; i < 4; i++) v.addUnit('raketen', 1, 85, 71 + i * 6);
    v.command(0, { type: 'move', ids: [b.id], to: { x: 90, z: 80 }, attackMove: true });
    run(v, 40);
    expect(v.ent(b.id)).toBeUndefined();
  });
  it('die Flakburg holt drei Hubschrauber herunter, gegen zwei Panzer verliert sie', () => {
    const w = flat({ player: 'varnholt', enemy: 'thalvor' }), f = w.addUnit('flakburg', 0, 80, 80);
    for (let i = 0; i < 3; i++) w.addUnit('heli', 1, 110, 74 + i * 6);
    for (const h of mine(w, 1, 'heli')) w.command(1, { type: 'attack', ids: [h.id], targetId: f.id });
    run(w, 40);
    expect([mine(w, 1, 'heli').length, !!w.ent(f.id)]).toEqual([0, true]);
    for (const z of [76, 84]) w.addUnit('panzer', 1, 92, z);
    run(w, 40);
    expect(w.ent(f.id)).toBeUndefined();
  });
  it('Schlacke brennt am Boden weiter', () => {
    const w = flat({ player: 'varnholt', enemy: 'halmark' }), u = w.addUnit('schlacke', 0, 60, 80), t = w.addUnit('pioniere', 1, 80, 80);
    w.scoutArea(80, 80, 10);
    w.command(0, { type: 'attack', ids: [u.id], targetId: t.id });
    run(w, 6);
    expect(w.state.fires.length).toBeGreaterThan(0);
  });
  it('der Transporthubschrauber trägt drei Trupps, der Aufklärer markiert Ziele', () => {
    const w = flat(), h = w.addUnit('transport', 0, 60, 80), a = [0, 1, 2].map((i) => w.addUnit('schuetzen', 0, 52, 76 + i * 4));
    w.command(0, { type: 'enter', ids: a.map((x) => x.id), targetId: h.id });
    run(w, 12);
    expect(h.aboard).toBe(3);
    expect(w.addUnit('kundschafter', 0, 90, 90).mark).toBe(UNITS.kundschafter.mark);
  });
});

describe('Kommandanten', () => {
  it('jedes Volk hat drei, jeder mit Stärken und Schwächen', () => {
    for (const f of VOELKER) expect(chefsOf(f)).toHaveLength(3);
    for (const c of CHEF_IDS) { expect(CHEFS[c].plus.length, c).toBeGreaterThan(0); expect(CHEFS[c].minus.length, c).toBeGreaterThan(0); }
  });
  it('wirkt auf Werte, Preise und Auswahl', () => {
    const w = make(1, 'normal', false, { player: 'halmark', enemy: 'varnholt', chef: 'rabenau', enemyChef: 'stahr' }), o = make(1, 'normal', false, { player: 'halmark', enemy: 'varnholt' });
    expect(w.state.chefs).toEqual(['rabenau', 'stahr']);
    expect(w.addUnit('schuetzen', 0, 60, 60).maxHp).toBeCloseTo(o.addUnit('schuetzen', 0, 60, 60).maxHp * 1.15, -0.5);
    expect(w.addUnit('panzer', 1, 60, 60).speed).toBeCloseTo(o.addUnit('panzer', 1, 60, 60).speed * 0.88);
    expect(w.price(1, 'bohrer')).toBeLessThan(costOf('varnholt', 'bohrer'));
    grant(w, 0, 'kaserne', 'fabrik', 'lage', 'hubplatz');
    expect(w.requirement(0, 'heli')).toBeNull();
    expect(w.requirement(0, 'belagerer')).toContain('gibt es bei');
  });
  it('ein Kommandant des falschen Volks führt niemanden, in Missionen gibt es keinen', () => {
    expect(make(1, 'normal', false, { player: 'halmark', chef: 'stahr' }).state.chefs[0]).toBeNull();
    expect(make(1, 'normal', false, { mission: 'kaltjoch', chef: 'thoma' }).state.chefs).toEqual([null, null]);
  });
  it('Forschung und Kommandant wirken zusammen, auch nach dem Laden', () => {
    const g = createGame({ seed: 4, difficulty: 'normal', player: 'thalvor', enemy: 'halmark', chef: 'serrano', enemyChef: 'vessin' });
    for (let i = 0; i < 40; i++) g.step();
    const h = loadGame(JSON.parse(JSON.stringify(g.save())));
    expect(h!.state.chefs).toEqual(['serrano', 'vessin']);
  });
  it.each(CHEF_IDS)('der Computer spielt mit %s', (c) => {
    const f = CHEFS[c].volk, w = make(3, 'schwer', true, { player: f === 'halmark' ? 'varnholt' : 'halmark', enemy: f, enemyChef: c, big: true }), seen = new Set<string>();
    for (const b of w.buildings) b.maxHp = b.hp = 1e9;
    run(w, 800, () => { for (const e of w.drainEvents()) if (e.type === 'trained' && e.side === 1) seen.add(e.kind); });
    for (const k of seen) expect(unitsOf(f, c)).toContain(k);
    const eigen = unitsOf(f, c).filter((k) => ['flugplatz', 'hubplatz', 'geschuetz', 'schmiede'].includes(UNITS[k].from));
    expect(eigen.filter((k) => seen.has(k)).length, [...seen].join()).toBeGreaterThanOrEqual(1);
  }, 60000);
});
