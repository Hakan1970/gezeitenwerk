import { describe, expect, it } from 'vitest';
import { SAVE_VERSION } from '../src/shared/data';
import type { Game, NewGameOptions, SaveGame } from '../src/shared/types';
import { createGame, loadGame } from '../src/sim';
import type { World } from '../src/sim/world';
import { CHAPTERS } from '../src/campaign/missions';
import { rival } from './duel';

/** Alles, was das Spiel ausmacht: sichtbarer Zustand samt Innenleben der Einheiten */
const digest = (g: Game): string => {
  const w = g as World, s = g.state;
  return JSON.stringify([
    s.time, s.tick, s.players, s.zones, [...s.wrecks.values()], s.winner, s.factions, s.mission, [...s.fog], [...s.salts.values()],
    [...w.units, ...w.buildings].map((e) => ({ ...e, riders: e.riders.map((r) => ({ ...r, host: e.id })) })), g.save(),
  ]);
};
const play = (opts: NewGameOptions, seconds: number): Game => {
  const g = createGame(opts), bot = rival(g as World, 'normal');
  while (g.state.time < seconds && g.state.winner === null) { g.step(); bot.step(); }
  return g;
};
const copy = (s: SaveGame): SaveGame => JSON.parse(JSON.stringify(s)) as SaveGame;

describe('Speichern und Laden', () => {
  it('freies Spiel auf eigenem Gelände: das Gelände bleibt nach dem Laden gleich', () => {
    const a = play({ seed: 4, difficulty: 'normal', player: 'thalvor', enemy: 'halmark', map: 'schlucht' }, 60), b = loadGame(copy(a.save()))!;
    expect(b.state.map.kind).toBe('schlucht');
    expect(digest(b)).toBe(digest(a));
  }, 30000);
  // aus jeder Kampagne eine Mission; ein zweiter Computer führt die Seite des Menschen, seine Befehle stehen im Protokoll
  for (const [mission, at] of CHAPTERS.map((c, i) => [c.missions[i % c.missions.length]!.id, [60, 75, 150][i % 3]!] as const)) {
    it(`${mission}: nach ${at} s gespeichert, geladen und weitergespielt ergibt dasselbe`, () => {
      const a = play({ seed: 1, difficulty: 'normal', mission }, at);
      expect(a.state.winner).toBeNull();
      const save = copy(a.save());
      expect(save.log.length).toBeGreaterThan(0);
      const b = loadGame(save)!;
      expect(b).not.toBeNull();
      expect(b.drainEvents()).toEqual([]);
      expect(digest(b)).toBe(digest(a));
      const ba = rival(a as World, 'normal'), bb = rival(b as World, 'normal');
      for (let i = 0; i < 1200; i++) { a.step(); ba.step(); b.step(); bb.step(); }
      expect(digest(b)).toBe(digest(a));
    }, 30000);
  }
  it('freies Spiel mit Fähigkeiten und Tarnung lässt sich nachrechnen', () => {
    const g = createGame({ seed: 7, difficulty: 'schwer', player: 'halmark', enemy: 'thalvor', big: true }), bot = rival(g as World, 'schwer'), used = new Set<string>();
    let hidden = 0;
    while (g.state.time < 640 && g.state.winner === null) {
      g.step(); bot.step();
      for (const e of g.drainEvents()) if (e.type === 'power') used.add(`${e.side}`);
      for (const e of g.state.entities.values()) if (e.hidden) hidden++;
    }
    expect([...used].sort()).toEqual(['0', '1']);
    expect(hidden).toBeGreaterThan(0);
    const b = loadGame(copy(g.save()))!;
    expect(digest(b)).toBe(digest(g));
    for (let i = 0; i < 600; i++) { g.step(); b.step(); }
    expect(digest(b)).toBe(digest(g));
  }, 30000);
  it('Protokoll enthält nur angenommene Befehle des Menschen und ist vom Aufrufer unabhängig', () => {
    const g = createGame({ seed: 4, difficulty: 'schwer' });
    const ids = [...g.state.entities.values()].filter((e) => e.side === 0 && e.kind === 'spaeher').map((e) => e.id);
    g.command(0, { type: 'attack', ids, targetId: 99999 });
    g.command(0, { type: 'move', ids, to: { x: 60, z: 90 } });
    ids.length = 0;
    for (let i = 0; i < 4000; i++) g.step();
    const s = g.save();
    expect(s.log.length).toBe(1);
    expect(s.log[0]!.cmd).toMatchObject({ type: 'move', to: { x: 60, z: 90 } });
    expect((s.log[0]!.cmd as { ids: number[] }).ids.length).toBe(2);
    expect(digest(loadGame(copy(s))!)).toBe(digest(g));
  }, 30000);
  it('auch entschiedene Partien lassen sich laden', () => {
    const g = createGame({ seed: 4, difficulty: 'schwer' });
    while (g.state.winner === null) g.step();
    expect(loadGame(copy(g.save()))!.state.winner).toBe(1);
  }, 30000);
  it('lehnt falsche Version und kaputte Daten ab', () => {
    const g = createGame({ seed: 2, difficulty: 'leicht', mission: CHAPTERS[0]!.missions[0]!.id });
    g.command(0, { type: 'weiter' });
    const id = [...g.state.entities.values()].find((e) => e.side === 0 && !e.isBuilding)!.id;
    for (let i = 0; i < 100; i++) g.step();
    g.command(0, { type: 'stop', ids: [id] });
    const good = copy(g.save());
    expect(loadGame(good)).not.toBeNull();
    const bad: unknown[] = [
      null, {}, 'x', { ...good, version: SAVE_VERSION + 1 }, { ...good, tick: -1 }, { ...good, tick: 1e12 }, { ...good, tick: 50 },
      { ...good, log: null }, { ...good, log: [null] }, { ...good, opts: { ...good.opts, mission: 'gibt-es-nicht' } },
      { ...good, opts: { ...good.opts, difficulty: 'x' } }, { ...good, opts: {} },
      { ...good, log: [{ tick: 100, side: 0, cmd: { type: 'stop', ids: [98765] } }] },
      { ...good, log: [{ tick: 100, side: 0, cmd: { type: 'quatsch' } }] },
    ];
    for (const b of bad) expect(loadGame(b as SaveGame)).toBeNull();
  });
  it('rund 20 Minuten Spielzeit laden in vertretbarer Zeit', () => {
    const g = play({ seed: 4, difficulty: 'normal', big: true }, 1200), s = copy(g.save());
    expect(g.state.time).toBeGreaterThan(1000); // je nach Balance fällt die Entscheidung kurz vor dem Ende
    let l!: Game, ms = Infinity;
    // zweimal messen: die Testdateien laufen parallel und stören einander
    for (let i = 0; i < 2; i++) { const t0 = performance.now(); l = loadGame(s)!; ms = Math.min(ms, performance.now() - t0); }
    console.log(`Laden nach 20 min: ${ms.toFixed(0)} ms, ${s.log.length} Befehle, ${l.state.entities.size} Einheiten und Gebäude`);
    expect(digest(l)).toBe(digest(g));
    expect(ms).toBeLessThan(6000); // Reserve für langsame CI-Rechner
  }, 30000);
});
