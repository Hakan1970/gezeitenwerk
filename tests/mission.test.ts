import { describe, expect, it } from 'vitest';
import type { Action, Condition, MissionDef, ObjectiveDef } from '../src/campaign/types';
import { MISSIONS } from '../src/campaign/missions';
import { FACTIONS, UNITS } from '../src/shared/data';
import type { Difficulty, GameEvent } from '../src/shared/types';
import { flood, lineDist, uv } from '../src/sim/map';
import { World } from '../src/sim/world';
import { mine, run, solidAt } from './helpers';

let count = 0;
/** Kleine Testmission; ohne weitere Angaben ein Läufer ohne Basis und ein unerreichbares Ziel */
function mission(part: Partial<MissionDef>, difficulty: Difficulty = 'leicht', zuschlag = false): World {
  const id = `test${count++}`;
  MISSIONS.push({
    id, title: '', region: '', mapPos: { x: 0, y: 0 }, teaser: '', briefing: [], tips: [], debriefing: [], par: 1,
    seed: 11, player: 'halmark', enemy: 'varnholt', start: { player: 'keine', enemy: 'keine' }, salt: 500, ai: { on: false },
    allowed: { buildings: [], units: [] }, place: [{ side: 0, kind: 'spaeher', at: [-60, 0], tag: 'held' }],
    objectives: [{ id: 'nie', text: '', done: { type: 'time', at: 1e6 } }], triggers: [], ...part,
  });
  return new World({ seed: 999, difficulty, mission: id, zuschlag });
}
const goal = (done: Condition, more: Partial<ObjectiveDef> = {}): ObjectiveDef => ({ id: 'ziel', text: '', done, ...more });
const status = (w: World, id = 'ziel'): string | undefined => w.state.mission!.objectives.find((o) => o.id === id)?.status;
const on = (when: Condition, ...actions: Action[]): MissionDef['triggers'] => [{ id: 'a', when, actions }];
const steps = (w: World, n = 1): GameEvent[] => { for (let i = 0; i < n; i++) w.step(); return w.drainEvents(); };
const NEVER: ObjectiveDef = { id: 'nie', text: '', done: { type: 'time', at: 1e6 } };

describe('Missionsstart', () => {
  it('übernimmt Karte, Gegner, Salz und Aufstellung aus der Beschreibung', () => {
    const w = mission({ player: 'varnholt', enemy: 'thalvor', salt: 123, place: [
      { side: 0, kind: 'panzer', at: [-60, 0], count: 3 }, { side: 1, kind: 'turm', at: [30, 0] }, { side: 1, kind: 'panzer', at: [36, 0], order: 'posten' },
    ] });
    expect(w.state.factions).toEqual(['varnholt', 'thalvor']);
    expect(w.state.players[0].salt).toBe(123);
    expect([mine(w, 0, 'panzer').length, mine(w, 1, 'turm').length, w.buildings.length]).toEqual([3, 1, 1]);
    expect(mine(w, 1, 'panzer')[0]!.maxHp).toBe(Math.round(UNITS.panzer.hp * FACTIONS.thalvor.fahrzeugHp));
    expect(mine(w, 0, 'panzer')[0]!.maxHp).toBe(Math.round(UNITS.panzer.hp * FACTIONS.varnholt.fahrzeugHp));
  });
  it('unbekannte Mission ist ein Fehler', () => expect(() => new World({ seed: 1, difficulty: 'leicht', mission: '?' })).toThrow());
  it('Sieg im freien Spiel gilt hier nicht: ohne gegnerische Gebäude läuft die Mission weiter, auch mit Computergegner', () => {
    const w = mission({ ai: { on: true } });
    run(w, 60);
    expect(w.state.winner).toBeNull();
  });
  it('Niederlage ohne Gebäude (basis) und ohne Einheiten (keine)', () => {
    const a = mission({ start: { player: 'basis', enemy: 'keine' } }), b = mission({});
    for (const e of a.buildings) if (e.side === 0) a.kill(e, 1);
    for (const e of b.units) b.kill(e, 1);
    for (const w of [a, b]) { expect(steps(w).at(-1)).toEqual({ type: 'gameOver', winner: 1 }); expect(w.state.winner).toBe(1); }
  });
  it('ohne Startbasis hält eine unterwegs gegründete Basis die Mission am Leben', () => {
    const w = mission({ allowed: { buildings: ['kommando'], units: ['bauwagen'] }, place: [{ side: 0, kind: 'bauwagen', at: [-66, 0] }], salt: 3000 }), u = mine(w, 0, 'bauwagen')[0]!;
    const b = w.placeBuilding('kommando', 0, w.starts[0]);
    w.kill(u, 1);
    steps(w);
    expect(w.state.winner).toBeNull();
    w.kill(b, 1);
    steps(w);
    expect(w.state.winner).toBe(1);
  });
  it('wer nur noch in einem Haus oder Fahrzeug steckt, hat nicht verloren und zählt weiter', () => {
    const w = mission({ place: [{ side: 0, kind: 'schuetzen', at: [-60, 0] }], objectives: [NEVER, goal({ type: 'have', kind: 'schuetzen', count: 2 }, { optional: true })] }), u = mine(w, 0, 'schuetzen')[0]!;
    const h = w.placeBuilding('bunker', 0, { x: u.x + 8, z: u.z });
    expect(w.command(0, { type: 'enter', ids: [u.id], targetId: h.id }).ok).toBe(true);
    run(w, 8);
    expect(h.aboard).toBe(1);
    expect(w.units.some((e) => e.side === 0)).toBe(false);
    expect(w.state.winner).toBeNull();
    expect(w.state.mission!.objectives.find((o) => o.id === 'ziel')!.progress!.now).toBe(1);
    w.kill(u, 1); h.riders = [];
    steps(w);
    expect(w.state.winner).toBe(1);
  });
  it('ein erobertes Missionsgebäude allein ist keine Basis', () => {
    const w = mission({ start: { player: 'basis', enemy: 'keine' }, allowed: { buildings: [], units: ['schuetzen'] }, place: [{ side: 0, kind: 'panzer', at: [-60, 0] }, { side: 1, kind: 'lage', at: [40, 0], tag: 'archiv', schutz: true }], objectives: [NEVER, goal({ type: 'erobert', tag: 'archiv' }, { optional: true })] });
    const archiv = mine(w, 1, 'lage')[0]!;
    archiv.side = 0;
    for (const e of [...w.buildings]) if (e.side === 0 && e !== archiv) w.kill(e, 1);
    steps(w);
    expect(w.state.winner).toBeNull();
    for (const e of [...w.units]) if (e.side === 0) w.kill(e, 1);
    steps(w);
    expect(w.state.winner).toBe(1);
  });
  it('nur Erlaubtes ist baubar', () => {
    const w = mission({ start: { player: 'basis', enemy: 'keine' }, salt: 5000, allowed: { buildings: ['kraftwerk'], units: [] } });
    const lf = mine(w, 0, 'kommando')[0]!, at = w.starts[0];
    const train = w.command(0, { type: 'train', buildingId: lf.id, kind: 'laster' });
    const ids = mine(w, 0, 'bauwagen').map((u) => u.id);
    const build = w.command(0, { type: 'build', ids, kind: 'turm', at }), mill = w.command(0, { type: 'build', ids, kind: 'kraftwerk', at });
    expect([train.ok, build.ok, mill.ok]).toEqual([false, false, false]);
    if (!build.ok && !mill.ok) expect(build.reason).not.toBe(mill.reason); // Kraftwerk scheitert nur am Platz
    expect(w.state.players[0].salt).toBe(5000);
  });
  it('Förderlaster ohne Basis bleiben stehen', () => {
    const w = mission({ place: [{ side: 0, kind: 'laster', at: [-60, 0], count: 2 }] }), [u] = mine(w, 0, 'laster');
    w.command(0, { type: 'move', ids: [u!.id], to: { x: u!.x + 5, z: u!.z } });
    run(w, 30);
    for (const s of mine(w, 0, 'laster')) expect(s.state).toBe('idle');
  });
});

describe('Schwierigkeit', () => {
  const counts = (level: Difficulty): number[] => {
    const w = mission({
      place: [
        { side: 0, kind: 'spaeher', at: [-60, 0], count: 4 },
        { side: 1, kind: 'panzer', at: [40, 0], count: 2, order: 'posten' }, { side: 1, kind: 'bastion', at: [50, 0] },
        { side: 1, kind: 'raketen', at: [50, 20], count: 4, tag: 'gezaehlt' }, { side: 1, kind: 'turm', at: [40, 20], count: 2 },
      ],
      objectives: [NEVER, goal({ type: 'any', of: [{ type: 'dead', tag: 'gezaehlt', count: 2 }, { type: 'dead', tag: 'alle' }] })],
      triggers: on({ type: 'time', at: 0 },
        { type: 'spawn', side: 1, units: { schuetzen: 3, haubitze: 1 }, at: [40, -30], tag: 'alle', order: 'posten' },
        { type: 'spawn', side: 0, units: { laster: 2 }, at: [-60, 20] }),
    }, level);
    steps(w);
    return ([[0, 'spaeher'], [0, 'laster'], [1, 'panzer'], [1, 'bastion'], [1, 'raketen'], [1, 'turm'], [1, 'schuetzen'], [1, 'haubitze']] as const).map(([s, k]) => mine(w, s, k).length);
  };
  it('vermehrt nur gegnerische Einheiten, keine Einzelstücke und keine einzeln gezählten Marken', () => {
    expect(counts('leicht')).toEqual([4, 2, 2, 1, 4, 2, 3, 1]);
    expect(counts('normal')).toEqual([4, 2, 3, 1, 4, 2, 4, 1]);
    expect(counts('schwer')).toEqual([4, 2, 4, 1, 4, 2, 5, 1]);
  });
  it('eigene Gegnerzahl: schwer kommt auf mittel obendrauf, Bruchteile wandern in die nächste Gruppe', () => {
    const zahl = (difficulty: Difficulty, zuschlag: MissionDef['zuschlag'], neu = true): number[] => {
      const w = mission({ zuschlag, place: [{ side: 0, kind: 'spaeher', at: [-60, 0], count: 4 }, ...(['panzer', 'raketen', 'schuetzen'] as const).map((kind, i) => ({ side: 1 as const, kind, at: [40, i * 15 - 15] as [number, number], count: 2 }))], objectives: [NEVER] }, difficulty, neu);
      return (['panzer', 'raketen', 'schuetzen'] as const).map((k) => mine(w, 1, k).length);
    };
    expect(zahl('leicht', { mittel: 0.25, schwer: 0.25 })).toEqual([2, 2, 2]);
    expect(zahl('normal', { mittel: 0.25, schwer: 0.25 })).toEqual([2, 3, 2]);
    expect(zahl('schwer', { mittel: 0.25, schwer: 0.25 })).toEqual([2, 4, 2]);
    expect(zahl('normal', { schwer: 0.25 })).toEqual([3, 3, 3]);
    expect(zahl('schwer', { schwer: 0.25 })).toEqual([3, 4, 3]);
    // ältere Spielstände kennen den Zuschlag nicht
    expect(zahl('schwer', { mittel: 0, schwer: 0 }, false)).toEqual([4, 4, 4]);
  });
});

describe('Bedingungen', () => {
  it('time, after und objective', () => {
    const w = mission({ objectives: [goal({ type: 'time', at: 2 }, { clock: 2 }), NEVER], triggers: [
      { id: 'a', when: { type: 'objective', id: 'ziel', status: 'erfuellt' }, actions: [{ type: 'salt', amount: 1 }] },
      { id: 'b', when: { type: 'after', trigger: 'a', seconds: 3 }, actions: [{ type: 'salt', amount: 10 }] },
    ] });
    run(w, 1.5);
    expect(status(w)).toBe('offen');
    expect(w.state.mission!.objectives[0]!.timeLeft).toBeCloseTo(0.5, 3);
    run(w, 0.5);
    expect(status(w)).toBe('erfuellt');
    expect(w.state.players[0].salt).toBe(501);
    run(w, 2.9);
    expect(w.state.players[0].salt).toBe(501);
    run(w, 0.1);
    expect(w.state.players[0].salt).toBe(511);
  });
  it('mined zählt geliefertes Salz, nicht geschenktes', () => {
    const w = mission({ start: { player: 'basis', enemy: 'keine' }, objectives: [goal({ type: 'mined', amount: 100 }), NEVER], triggers: on({ type: 'time', at: 0 }, { type: 'salt', amount: 999 }) });
    run(w, 5);
    expect(status(w)).toBe('offen');
    run(w, 60);
    expect(status(w)).toBe('erfuellt');
    expect(w.state.mission!.objectives[0]!.progress).toEqual({ now: 100, goal: 100 });
  });
  it('have zählt nur Fertiges der gefragten Seite', () => {
    const w = mission({ objectives: [goal({ type: 'have', kind: 'panzer', count: 2 }), goal({ type: 'have', kind: 'panzer', count: 1, side: 1 }, { id: 'fremd' }), goal({ type: 'have', kind: 'kraftwerk', count: 1 }, { id: 'bau' }), NEVER] });
    const at = uv(-60, 0);
    w.addUnit('panzer', 0, at.x + 5, at.z);
    const m = w.placeBuilding('kraftwerk', 0, at);
    m.progress = 0.5;
    steps(w);
    expect([status(w), status(w, 'fremd'), status(w, 'bau')]).toEqual(['offen', 'offen', 'offen']);
    expect(w.state.mission!.objectives[0]!.progress).toEqual({ now: 1, goal: 2 });
    w.addUnit('panzer', 0, at.x + 10, at.z);
    w.addUnit('panzer', 1, 130, 40);
    m.progress = 1;
    steps(w);
    expect([status(w), status(w, 'fremd'), status(w, 'bau')]).toEqual(['erfuellt', 'erfuellt', 'erfuellt']);
  });
  it('have mit Ort zählt nur, was im Gebiet steht', () => {
    const w = mission({ objectives: [goal({ type: 'have', kind: 'kraftwerk', count: 1, at: [0, 40], r: 14 }), NEVER] });
    w.placeBuilding('kraftwerk', 0, uv(-60, 0));
    steps(w);
    expect(status(w)).toBe('offen');
    w.placeBuilding('kraftwerk', 0, uv(5, 40));
    steps(w);
    expect(status(w)).toBe('erfuellt');
  });
  it('dead: teilweise, alle, und erst wenn es die Marke gab', () => {
    const w = mission({
      place: [{ side: 0, kind: 'spaeher', at: [-60, 0] }, { side: 1, kind: 'laster', at: [60, 0], count: 3, tag: 'x' }],
      objectives: [goal({ type: 'dead', tag: 'x', count: 2 }), goal({ type: 'dead', tag: 'x' }, { id: 'alle' }), goal({ type: 'dead', tag: 'spaeter' }, { id: 'spaeter' }), NEVER],
      triggers: on({ type: 'time', at: 1 }, { type: 'spawn', side: 1, units: { laster: 1 }, at: [50, 0], tag: 'spaeter' }),
    });
    const x = mine(w, 1, 'laster');
    steps(w);
    expect([status(w), status(w, 'spaeter')]).toEqual(['offen', 'offen']);
    w.kill(x[0]!, 0); w.kill(x[1]!, 0);
    steps(w);
    expect([status(w), status(w, 'alle')]).toEqual(['erfuellt', 'offen']);
    w.kill(x[2]!, 0);
    run(w, 1.1);
    expect([status(w, 'alle'), status(w, 'spaeter')]).toEqual(['erfuellt', 'offen']);
    w.kill(mine(w, 1, 'laster')[0]!, 0);
    steps(w);
    expect(status(w, 'spaeter')).toBe('erfuellt');
  });
  it('inZone mit und ohne Marke', () => {
    const w = mission({
      place: [{ side: 0, kind: 'spaeher', at: [-60, 0] }, { side: 0, kind: 'panzer', at: [0, -40], tag: 'held' }],
      objectives: [goal({ type: 'inZone', at: [-60, 0], r: 6, count: 1, tag: 'held' }), goal({ type: 'inZone', at: [-60, 0], r: 6, count: 1 }, { id: 'egal' }), NEVER],
    });
    steps(w);
    expect([status(w), status(w, 'egal')]).toEqual(['offen', 'erfuellt']);
    const h = mine(w, 0, 'panzer')[0]!, at = uv(-60, 0);
    h.x = at.x; h.z = at.z + 2;
    steps(w);
    expect(status(w)).toBe('erfuellt');
  });
  it('hold verlangt ununterbrochenes Halten ohne bewaffnete Gegner', () => {
    const w = mission({ objectives: [goal({ type: 'any', of: [{ type: 'time', at: 999 }, { type: 'hold', at: [-60, 0], r: 9, seconds: 4 }] }), goal({ type: 'hold', at: [-60, 0], r: 9, seconds: 4 }, { id: 'direkt' }), NEVER] });
    const at = uv(-60, 0);
    run(w, 3);
    expect(w.state.mission!.objectives[1]!.progress).toEqual({ now: 3, goal: 4 });
    const foe = w.addUnit('panzer', 1, at.x, at.z + 8);
    foe.maxHp = foe.hp = 1e6;
    for (const u of w.units) if (u.side === 0) u.maxHp = u.hp = 1e6;
    steps(w);
    expect(w.state.mission!.objectives[1]!.progress!.now).toBe(0);
    w.kill(foe, 0);
    run(w, 3.8);
    expect(status(w)).toBe('offen');
    run(w, 0.4);
    expect([status(w), status(w, 'direkt')]).toEqual(['erfuellt', 'erfuellt']);
  });
  it('all und any', () => {
    const t = (at: number): Condition => ({ type: 'time', at });
    const w = mission({ objectives: [goal({ type: 'all', of: [t(1), t(2)] }), goal({ type: 'any', of: [t(1), t(2)] }, { id: 'any' }), NEVER] });
    run(w, 1.5);
    expect([status(w), status(w, 'any')]).toEqual(['offen', 'erfuellt']);
    expect(w.state.mission!.objectives[0]!.progress).toEqual({ now: 1, goal: 2 });
    run(w, 0.5);
    expect(status(w)).toBe('erfuellt');
  });
});

describe('Aktionen', () => {
  const now: Condition = { type: 'time', at: 0 };
  it('radio, focus, salt, unlock und reveal melden sich', () => {
    const w = mission({
      objectives: [goal({ type: 'time', at: 0 }, { hidden: true }), NEVER],
      triggers: on({ type: 'time', at: 1 }, { type: 'radio', speaker: 'brandt', text: 'x' }, { type: 'focus', at: [0, -40] }, { type: 'unlock', kinds: ['turm', 'bastion', 'turm'] }, { type: 'reveal', objective: 'ziel' }),
    });
    run(w, 0.9);
    expect(status(w)).toBeUndefined();
    const ev = steps(w, 5), at = w.state.mission!.allowed;
    expect(ev).toContainEqual({ type: 'radio', speaker: 'brandt', text: 'x' });
    expect(ev.filter((e) => e.type === 'unlock')).toEqual([{ type: 'unlock', kind: 'turm' }, { type: 'unlock', kind: 'bastion' }]);
    expect([at.buildings, at.units]).toEqual([['turm'], ['bastion']]);
    expect(ev.filter((e) => e.type === 'objective')).toEqual([{ type: 'objective', id: 'ziel', status: 'neu' }, { type: 'objective', id: 'ziel', status: 'erfuellt' }]);
    expect(w.state.mission!.objectives.map((o) => o.id)).toEqual(['ziel', 'nie']);
    const f = ev.find((e) => e.type === 'focus')!;
    expect(w.nav.isSolid((f as { x: number }).x, (f as { z: number }).z)).toBe(false);
  });
  it('Auslöser feuern genau einmal', () => {
    const w = mission({ triggers: on(now, { type: 'salt', amount: 100 }) });
    run(w, 3);
    expect(w.state.players[0].salt).toBe(600);
  });
  it('spawn: posten bleibt in der Nähe, angriff findet den Menschen, to wird gehalten', () => {
    const w = mission({
      place: [{ side: 0, kind: 'panzer', at: [-66, 0], count: 6 }],
      triggers: [
        { id: 'p', when: now, actions: [{ type: 'spawn', side: 1, units: { panzer: 2 }, at: [40, 0], order: 'posten' }] },
        { id: 'z', when: now, actions: [{ type: 'spawn', side: 1, units: { spaeher: 2 }, at: [60, 0], order: 'angriff', to: [0, -40] }] },
        { id: 'a', when: now, actions: [{ type: 'spawn', side: 1, units: { haubitze: 2 }, at: [66, 0], order: 'angriff' }] },
      ],
    });
    const me = mine(w, 0, 'panzer');
    for (const u of me) u.maxHp = u.hp = 1e6;
    steps(w);
    const posts = mine(w, 1, 'panzer'), from = posts.map((u) => ({ x: u.x, z: u.z })), to = uv(0, -40);
    run(w, 40);
    posts.forEach((u, i) => expect(Math.hypot(u.x - from[i]!.x, u.z - from[i]!.z)).toBeLessThan(3));
    for (const u of mine(w, 1, 'spaeher')) expect(Math.hypot(u.x - to.x, u.z - to.z)).toBeLessThan(12);
    expect(me.some((u) => u.hp < u.maxHp) || mine(w, 1, 'haubitze').length < 2).toBe(true);
    // Der Posten wehrt sich, läuft aber nicht hinterher
    const lure = w.addUnit('spaeher', 0, from[0]!.x + 8, from[0]!.z - 8);
    lure.maxHp = lure.hp = 1e6;
    run(w, 3);
    w.command(0, { type: 'move', ids: [lure.id], to: uv(-60, 0) });
    let far = 0;
    run(w, 40, () => posts.forEach((u, i) => { if (!u.dead) far = Math.max(far, Math.hypot(u.x - from[i]!.x, u.z - from[i]!.z)); }));
    expect(lure.hp).toBeLessThan(lure.maxHp);
    expect(far).toBeLessThan(20);
  });
  it('angriff jagt weiter, wenn das erste Ziel weg ist', () => {
    const w = mission({ place: [{ side: 0, kind: 'spaeher', at: [-66, 0] }, { side: 0, kind: 'laster', at: [0, 88] }], triggers: on(now, { type: 'spawn', side: 1, units: { panzer: 4 }, at: [-40, 0], order: 'angriff' }) });
    run(w, 90);
    expect(w.state.winner).toBe(1);
  });
  it('ai: aus tut er nichts, an baut er und greift an', () => {
    const def = (when: number): Partial<MissionDef> => ({ start: { player: 'basis', enemy: 'basis' }, triggers: on({ type: 'time', at: when }, { type: 'ai', on: true }) });
    const w = mission(def(100), 'schwer');
    run(w, 99);
    expect(w.state.players[1].stats.built).toBe(0);
    run(w, 60);
    expect(w.state.players[1].stats.built).toBeGreaterThan(1);
    expect(w.state.winner).toBeNull();
    run(w, 600);
    expect(w.state.winner).toBe(1);
  }, 30000);
  it('scout deckt dauerhaft auf', () => {
    const w = mission({ triggers: on(now, { type: 'scout', at: [50, 0], r: 8 }) }), p = uv(50, 0);
    expect(w.tileSeen(0, p.x, p.z)).toBe(0);
    steps(w);
    expect(w.tileSeen(0, p.x, p.z)).toBe(2);
    run(w, 5);
    expect(w.tileSeen(0, p.x, p.z)).toBe(2);
  });
});

describe('Ausgang', () => {
  it('verdeckte Pflichtziele verhindern den Sieg', () => {
    const w = mission({ objectives: [goal({ type: 'time', at: 1 }), goal({ type: 'time', at: 1 }, { id: 'geheim', hidden: true })], triggers: on({ type: 'time', at: 3 }, { type: 'reveal', objective: 'geheim' }) });
    run(w, 2.5);
    expect(w.state.winner).toBeNull();
    run(w, 1);
    expect(w.state.winner).toBe(0);
    expect(w.state.time).toBeCloseTo(3, 1);
  });
  it('gescheitertes Pflichtziel verliert, optionales nicht', () => {
    const fail: Condition = { type: 'dead', tag: 'opfer' };
    const place: MissionDef['place'] = [{ side: 0, kind: 'spaeher', at: [-60, 0] }, { side: 0, kind: 'spaeher', at: [-50, 0], tag: 'opfer' }];
    const hard = mission({ place, objectives: [goal({ type: 'time', at: 2 }, { fail })] });
    const soft = mission({ place, objectives: [goal({ type: 'time', at: 2 }, { fail, optional: true }), goal({ type: 'time', at: 3 }, { id: 'muss' })] });
    for (const w of [hard, soft]) { w.kill(mine(w, 0, 'spaeher')[1]!, 1); steps(w); expect(status(w)).toBe('gescheitert'); }
    expect(hard.state.winner).toBe(1);
    expect(soft.state.winner).toBeNull();
    run(soft, 4);
    expect(soft.state.winner).toBe(0);
    expect(status(soft)).toBe('gescheitert');
  });
  it('optionales Ziel, das am letzten Pflichtziel hängt, gelingt im selben Schritt; Reihenfolge egal', () => {
    const w = mission({ objectives: [
      goal({ type: 'objective', id: 'muss', status: 'erfuellt' }, { id: 'kann', optional: true }),
      goal({ type: 'time', at: 1 }, { id: 'muss' }),
    ] });
    run(w, 2);
    expect(w.state.winner).toBe(0);
    expect(w.state.time).toBeCloseTo(1, 1);
    expect(status(w, 'kann')).toBe('erfuellt');
    expect(w.drainEvents().at(-1)!.type).toBe('gameOver');
  });
  it('die gegnerische Kommandozentrale trägt die Marke herz', () => {
    const w = mission({ start: { player: 'keine', enemy: 'basis' }, objectives: [goal({ type: 'dead', tag: 'herz' })] });
    steps(w);
    expect(w.state.winner).toBeNull();
    w.kill(mine(w, 1, 'kommando')[0]!, 0);
    steps(w);
    expect(w.state.winner).toBe(0);
  });
});

describe('Orte', () => {
  it('Marker und Bedingung mit demselben Ort meinen denselben Punkt, auch im Fels', () => {
    const probe = mission({}), { blocked } = probe.state.map;
    let at: [number, number] | null = null;
    for (let v = -50; v <= 50 && !at; v += 2) for (let u = -40; u <= 40; u += 2) { const p = uv(u, v); if (blocked[Math.floor(p.z / 2.5) * 64 + Math.floor(p.x / 2.5)]) { at = [u, v]; break; } }
    const w = mission({ objectives: [goal({ type: 'hold', at: at!, r: 2, seconds: 1 }, { marker: { at: [at![0], at![1]], r: 2 } }), NEVER] });
    const m = w.state.mission!.objectives[0]!.marker!, u = mine(w, 0, 'spaeher')[0]!;
    expect(solidAt(w, m)).toBe(false);
    u.x = m.x; u.z = m.z;
    run(w, 1.1);
    expect(status(w)).toBe('erfuellt');
  });
  it('Außenposten stehen überall auf gültigem Grund neben der Bahn und schneiden nichts ab', () => {
    for (let k = 0; k < 24; k++) {
      const at: [number, number] = [-60 + (k % 6) * 24, -75 + Math.floor(k / 6) * 50];
      const w = mission({ seed: 20 + k, place: [{ side: 0, kind: 'spaeher', at: [-60, 0] }, { side: 1, kind: 'fabrik', at }, { side: 1, kind: 'turm', at }] });
      const start = Math.floor(w.starts[0].z / 2.5) * 64 + Math.floor(w.starts[0].x / 2.5), reach = flood(w.nav.solid, start);
      let free = 0, seen = 0;
      for (let i = 0; i < 4096; i++) { if (!w.nav.solid[i]) free++; if (reach[i]) seen++; }
      expect(seen).toBe(free);
      expect(w.buildings.length).toBe(2);
      for (const b of w.buildings) for (let z = b.z - b.half + 1.25; z < b.z + b.half; z += 2.5) for (let x = b.x - b.half + 1.25; x < b.x + b.half; x += 2.5) {
        expect(w.state.map.blocked[Math.floor(z / 2.5) * 64 + Math.floor(x / 2.5)]).toBe(0);
        expect(lineDist(w.state.map.rail, x, z)).toBeGreaterThan(2);
      }
    }
  });
});
