import { describe, expect, it } from 'vitest';
import type { Condition, MissionDef, Spot } from '../src/campaign/types';
import { MISSIONS } from '../src/campaign/missions';
import type { Difficulty, Vec2 } from '../src/shared/types';
import { flood } from '../src/sim/map';
import type { MissionRun } from '../src/sim/mission';
import { World } from '../src/sim/world';
import { leaves, playMission } from './bot';
import { run } from './helpers';

const LEVELS: Difficulty[] = ['leicht', 'normal', 'schwer'];
const conds = (m: MissionDef): Condition[] =>
  [...m.objectives.flatMap((o) => [o.done, ...(o.fail ? [o.fail] : [])]), ...m.triggers.map((t) => t.when)].flatMap(leaves);
const start = (m: MissionDef, difficulty: Difficulty = 'leicht'): World => new World({ seed: 1, difficulty, mission: m.id });
/** Missionen, in denen Nichtstun sicher verliert oder nie zum Ziel führt, sind alle; hier zählt vor allem Zeit und Verteidigung */
const timed = (m: MissionDef): boolean => m.objectives.some((o) => !o.optional && leaves(o.done).some((c) => c.type === 'time'));

it('Mission-Ids sind eindeutig', () => expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length));

describe.each(MISSIONS.map((m) => [m.id, m] as const))('Mission %s', (_, m) => {
  it('verweist nur auf vorhandene Ziele, Auslöser und Marken', () => {
    const goals = m.objectives.map((o) => o.id), triggers = m.triggers.map((t) => t.id), acts = m.triggers.flatMap((t) => t.actions);
    expect(new Set(goals).size).toBe(goals.length);
    expect(new Set(triggers).size).toBe(triggers.length);
    const tags = new Set<string | undefined>([...m.place.map((p) => p.tag), ...acts.map((a) => (a.type === 'spawn' ? a.tag : undefined))]);
    if (m.start.enemy === 'basis') tags.add('herz');
    for (const c of conds(m)) {
      if (c.type === 'objective') expect(goals).toContain(c.id);
      if (c.type === 'after') expect(triggers).toContain(c.trigger);
      if (c.type === 'dead' || (c.type === 'inZone' && c.tag !== undefined)) expect([...tags]).toContain(c.tag);
    }
    const revealed = acts.flatMap((a) => (a.type === 'reveal' ? [a.objective] : []));
    for (const r of revealed) expect(goals).toContain(r);
    for (const o of m.objectives) if (o.hidden) expect(revealed).toContain(o.id);
    expect(m.objectives.some((o) => !o.optional)).toBe(true);
  });

  it('alle Orte, Marker und Gebäude sind erreichbar', () => {
    const w = start(m), spot = (s: Spot): Vec2 => (w as unknown as { mission: MissionRun }).mission.spot(s);
    const tile = (p: Vec2): number => Math.floor(p.z / 2.5) * 64 + Math.floor(p.x / 2.5);
    const reach = flood(w.nav.solid, tile(w.units.find((u) => u.side === 0)!));
    const near = (p: Vec2, r: number): boolean => reach.some((v, t) => v === 1 && Math.hypot((t % 64 + 0.5) * 2.5 - p.x, (Math.floor(t / 64) + 0.5) * 2.5 - p.z) <= r);
    for (const u of w.units) expect(reach[tile(u)]).toBe(1);
    for (const b of w.buildings) expect(near(b, b.half * 1.5 + 2.5)).toBe(true);
    for (const c of conds(m)) if (c.type === 'inZone' || c.type === 'hold') expect(near(spot(c.at), c.r)).toBe(true);
    for (const o of m.objectives) if (o.marker) {
      expect(near(spot(o.marker.at), o.marker.r)).toBe(true);
      for (const c of leaves(o.done)) if ((c.type === 'inZone' || c.type === 'hold') && String(c.at) === String(o.marker.at)) {
        const s = w.state.mission!.objectives.find((x) => x.id === o.id)?.marker;
        if (s) expect({ x: s.x, z: s.z }).toEqual(spot(c.at));
      }
    }
    for (const a of m.triggers.flatMap((t) => t.actions)) if (a.type === 'spawn' || a.type === 'scout' || a.type === 'focus') expect(near(spot(a.at), 12)).toBe(true);
  });

  it.each(LEVELS)('startet auf Stufe %s fehlerfrei', (level) => {
    const w = start(m, level);
    expect(w.state.mission!.objectives.length).toBeGreaterThan(0);
    run(w, 90);
    expect(w.state.winner).not.toBe(0);
    for (const e of w.state.entities.values()) expect(Number.isFinite(e.x + e.z + e.hp)).toBe(true);
  });

  it(`${timed(m) ? 'Untätigkeit verliert' : 'Untätigkeit gewinnt nicht'}`, () => {
    const r = playMission(m.id, 'leicht', 1800, true);
    expect(r.won).toBe(false);
  }, 60000);

  it('der Test-Bot gewinnt auf leicht', () => {
    const r = playMission(m.id, 'leicht');
    console.log(`Bot ${m.id}: ${r.won ? 'Sieg' : 'NIEDERLAGE'} nach ${r.time} s (Zielzeit ${m.par} s), ${r.lost} Verluste, ${JSON.stringify(r.goals)}`);
    expect(r.won).toBe(true);
  }, 60000);
});
