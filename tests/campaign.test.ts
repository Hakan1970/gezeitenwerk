import { afterEach, describe, expect, it } from 'vitest';
import type { Condition, MissionDef, Spot } from '../src/campaign/types';
import { EPILOG } from '../src/campaign/epilog';
import { ALLE, BEWEISE, CHAPTERS, GENERALE, MISSIONS, missionById } from '../src/campaign/missions';
import { CHEFS, FACTIONS, isUnitKind, unitsOf } from '../src/shared/data';
import type { Difficulty, Vec2 } from '../src/shared/types';
import { flood } from '../src/sim/map';
import type { MissionRun } from '../src/sim/mission';
import { World } from '../src/sim/world';
import { leaves, playMission } from './bot';
import { run } from './helpers';

/** Vitest meldet sich zwischendurch beim Hauptprozess und gibt nach 60 Sekunden ohne Antwort auf; lange Rechnungen müssen ihn zu Wort kommen lassen */
const luft = (): Promise<void> => new Promise((ok) => setImmediate(ok));
afterEach(luft);

const LEVELS: Difficulty[] = ['leicht', 'normal', 'schwer'];
const conds = (m: MissionDef): Condition[] =>
  [...m.objectives.flatMap((o) => [o.done, ...(o.fail ? [o.fail] : [])]), ...m.triggers.map((t) => t.when)].flatMap(leaves);
const start = (m: MissionDef, difficulty: Difficulty = 'leicht'): World => new World({ seed: 1, difficulty, mission: m.id });
/** Missionen, in denen Nichtstun sicher verliert oder nie zum Ziel führt, sind alle; hier zählt vor allem Zeit und Verteidigung */
const timed = (m: MissionDef): boolean => m.objectives.some((o) => !o.optional && leaves(o.done).some((c) => c.type === 'time'));

it('Mission-Ids sind eindeutig', () => expect(new Set(MISSIONS.map((m) => m.id)).size).toBe(MISSIONS.length));

it('drei Kampagnen mit je vier Missionen, jede aus Sicht ihres Volks', () => {
  expect(CHAPTERS.map((c) => c.missions.length)).toEqual([4, 4, 4]);
  for (const c of CHAPTERS) for (const m of c.missions) { expect(m.player).toBe(c.player); if (m.id !== 'dreital' && m.id !== 'kraehenfels') expect(m.enemy).not.toBe(m.player); }
});
it('eigene Kampagnen der Kommandanten: drei Missionen, ihr Können und ein Beweisstück', () => {
  expect(new Set(ALLE.map((c) => c.id)).size).toBe(ALLE.length);
  expect(GENERALE.length).toBeLessThanOrEqual(BEWEISE);
  for (const c of GENERALE) {
    expect(CHEFS[c.chef!].volk).toBe(c.player);
    expect(c.beweis!.text.length).toBeGreaterThan(40);
    expect(c.missions).toHaveLength(3);
    for (const m of c.missions) {
      expect([m.player, m.chef]).toEqual([c.player, c.chef]);
      if (!['achtzehn-uhr', 'luftfracht', 'zweite-ausfertigung', 'kuendigung', 'lohnliste', 'sendeschluss'].includes(m.id)) expect(m.enemy).not.toBe(m.player);
      const w = start(m);
      expect(w.state.chefs).toEqual([c.chef, null]);
    }
  }
});
it('gegnerische Geschütztürme haben Strom, sonst blieben sie stumm', () => {
  for (const m of MISSIONS) { const w = start(m); if (w.buildings.some((b) => b.side === 1 && (b.kind === 'turm' || b.kind === 'mast'))) expect(w.lowPower(1), m.id).toBe(false); }
});
it('Dreital: die Blockwerke des Gegners laden trotz Strom nie', () => {
  const w = new World({ seed: 1, difficulty: 'leicht', mission: 'dreital' }), p = w.state.players[1].powers.find((q) => q.id === 'steinschlag')!, vorher = p.ready;
  run(w, 5);
  expect([p.paused, p.ready]).toEqual([true, vorher]);
});
it('Technik wächst: Lagezentrum ab der dritten Mission, Baufahrzeug überall, wo gebaut werden darf', () => {
  for (const c of ALLE) c.missions.forEach((m, i) => {
    const unlocked = m.triggers.flatMap((t) => t.actions).flatMap((a) => (a.type === 'unlock' ? a.kinds : []));
    if (i >= 2 && m.start.player === 'basis') expect(m.allowed.buildings).toContain('lage');
    if (m.start.player === 'basis' || m.allowed.units.length) expect(m.allowed.units).toContain('bauwagen');
    for (const k of [...m.allowed.units, ...unlocked]) if (isUnitKind(k)) expect(unitsOf(m.player, m.chef)).toContain(k);
    for (const p of m.place) if (isUnitKind(p.kind) && p.side === 1) expect(FACTIONS[m.enemy].units).toContain(p.kind);
    for (const a of m.triggers.flatMap((t) => t.actions)) if (a.type === 'spawn') for (const k of Object.keys(a.units)) {
      // Verbündete dürfen aus einem anderen Volk kommen
      if (a.side === 1) expect(FACTIONS[m.enemy].units).toContain(k);
    }
  });
});
it('die Texte passen zum Hochland und zur Schreibweise', () => {
  const text = JSON.stringify(ALLE);
  expect(text.match(/\b(Watt|Ebbe|Flut|Küste|Meer|Deich|Gezeiten|Muschel|Koralle|Schleuse|Sperrwerk)\w*/gi)).toBeNull();
  expect(text.match(/[–—\u{1F300}-\u{1FAFF}]/gu)).toBeNull();
});

describe('Weiße Lampen: Stollen freiräumen', () => {
  const graben = (): World => {
    const w = start(missionById('weisse-lampen')!), ziel = (id: string) => w.state.mission!.objectives.find((o) => o.id === id);
    let los = false;
    for (let i = 0; i < 200 && !ziel('graben'); i++) {
      if (w.state.mission!.szene) w.command(0, { type: 'weiter' });
      const n = ziel('nordpass')?.marker;
      if (n && !los) los = w.command(0, { type: 'move', ids: w.units.filter((u) => u.side === 0).map((u) => u.id), to: n }).ok;
      run(w, 1);
    }
    while (w.state.mission!.szene) { w.command(0, { type: 'weiter' }); w.step(); }
    return w;
  };
  const leute = (w: World) => w.units.filter((u) => u.side === 0 && u.kind === 'pioniere' && !u.dead);
  it('sind alle Pioniere gefallen, kommen einmal zwei neue; fallen auch die, ist das Ziel gescheitert', () => {
    const w = graben(), ziel = () => w.state.mission!.objectives.find((o) => o.id === 'graben')!;
    for (const u of leute(w)) w.kill(u, 1);
    run(w, 4);
    expect(leute(w)).toHaveLength(2);
    expect(w.command(0, { type: 'move', ids: leute(w).map((u) => u.id), to: ziel().marker! }).ok).toBe(true);
    run(w, 14);
    expect(ziel().progress!.now).toBeGreaterThan(5);
    for (const u of leute(w)) w.kill(u, 1);
    run(w, 1);
    expect(w.state.winner).toBe(1);
  });
  it('mit lebenden Pionieren kommt kein Ersatz', () => {
    const w = graben(), n = leute(w).length;
    run(w, 6);
    expect(leute(w)).toHaveLength(n);
  });
});

describe('Die letzte Schicht: ohne Pioniere geht es nicht weiter', () => {
  const leute = (w: World) => w.units.filter((u) => u.side === 0 && u.kind === 'pioniere' && !u.dead);
  it('sind alle Pioniere gefallen, kommen einmal zwei neue; fallen auch die, ist die Mission verloren', () => {
    const w = start(missionById('letzte-schicht')!);
    w.step();
    while (w.state.mission!.szene) { w.command(0, { type: 'weiter' }); w.step(); }
    run(w, 3);
    expect(leute(w)).toHaveLength(2);
    for (const u of leute(w)) w.kill(u, 1);
    run(w, 1);
    expect(leute(w)).toHaveLength(2);
    expect(w.state.winner).toBeNull();
    for (const u of leute(w)) w.kill(u, 1);
    run(w, 1);
    expect(w.state.winner).toBe(1);
  });
});

describe.each(MISSIONS.map((m) => [m.id, m] as const))('Mission %s', (_, m) => {
  it('verweist nur auf vorhandene Ziele, Auslöser und Marken', () => {
    const goals = m.objectives.map((o) => o.id), triggers = m.triggers.map((t) => t.id), acts = [...m.triggers.flatMap((t) => t.actions), ...(m.szenen ?? []).flatMap((s) => s.aktionen ?? [])];
    expect(new Set(goals).size).toBe(goals.length);
    expect(new Set(triggers).size).toBe(triggers.length);
    const tags = new Set<string | undefined>([...m.place.map((p) => p.tag), ...acts.map((a) => (a.type === 'spawn' || a.type === 'baue' ? a.tag : undefined))]);
    if (m.start.enemy === 'basis') tags.add('herz');
    for (const c of conds(m)) {
      if (c.type === 'objective') expect(goals).toContain(c.id);
      if (c.type === 'after') expect(triggers).toContain(c.trigger);
      if (c.type === 'dead' && c.count !== undefined) {
        // ein Zähler darf nicht über das hinausgehen, was es je gibt
        const total = m.place.reduce((n, p) => n + (p.tag === c.tag ? p.count ?? 1 : 0), 0) + acts.reduce((n, a) => n + (a.type === 'spawn' && a.tag === c.tag ? Object.values(a.units).reduce((x, y) => x + y, 0) : 0), 0);
        expect(total).toBeGreaterThanOrEqual(c.count);
      }
      if (c.type === 'dead' || (c.type === 'inZone' && c.tag !== undefined)) expect([...tags]).toContain(c.tag);
    }
    for (const a of acts) if (a.type === 'send') expect([...tags]).toContain(a.tag);
    // Szenen, Züge und Weichen gibt es wirklich
    const szenen = (m.szenen ?? []).map((s) => s.id), zuege = acts.flatMap((a) => (a.type === 'zug' ? [a.id] : []));
    for (const id of [m.anfang, m.schluss, ...acts.flatMap((a) => (a.type === 'szene' ? [a.id] : []))]) if (id !== undefined) expect(szenen).toContain(id);
    expect(new Set([m.anfang, m.schluss, ...acts.flatMap((a) => (a.type === 'szene' ? [a.id] : []))].filter((x) => x !== undefined)).size).toBe(szenen.length);
    for (const c of conds(m)) if (c.type === 'zug' || c.type === 'zugbei' || c.type === 'zugschaden') expect(zuege).toContain(c.id);
    for (const a of acts) {
      if (a.type === 'fahr' || a.type === 'zugweg') expect(zuege).toContain(a.id);
      if (a.type === 'weiche') expect((m.gleise ?? []).map((g) => g.id)).toContain(a.gleis);
      if (a.type === 'seite' || a.type === 'weg' || a.type === 'schutz') expect([...tags]).toContain(a.tag);
    }
    for (const s of m.szenen ?? []) {
      const lang = s.bilder.reduce((n, b) => n + b.dauer, 0);
      expect(lang).toBeLessThanOrEqual(25);
      // jede Zeile lässt sich in Ruhe lesen
      s.zeilen.forEach((z, i) => expect((s.zeilen[i + 1]?.ab ?? lang) - z.ab).toBeGreaterThanOrEqual(Math.min(1.2 + z.text.length / 26, 5)));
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
    for (const c of conds(m)) {
      if (c.type === 'inZone' || c.type === 'hold') expect(near(spot(c.at), c.r)).toBe(true);
      if (c.type === 'have' && c.at) expect(near(spot(c.at), c.r ?? 14)).toBe(true);
    }
    for (const o of m.objectives) if (o.marker) {
      expect(near(spot(o.marker.at), o.marker.r)).toBe(true);
      for (const c of leaves(o.done)) if ((c.type === 'inZone' || c.type === 'hold') && String(c.at) === String(o.marker.at)) {
        const s = w.state.mission!.objectives.find((x) => x.id === o.id)?.marker;
        if (s) expect({ x: s.x, z: s.z }).toEqual(spot(c.at));
      }
    }
    for (const a of m.triggers.flatMap((t) => t.actions)) if (a.type === 'spawn' || a.type === 'scout' || a.type === 'focus') expect(near(spot(a.at), 12)).toBe(true);
    for (const a of m.triggers.flatMap((t) => t.actions)) {
      if (a.type === 'send' || (a.type === 'spawn' && a.to)) expect(near(spot(a.to!), 12)).toBe(true);
    }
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

it.each(MISSIONS.filter((m) => m.triggers.some((t) => t.actions.some((a) => a.type === 'frage'))).map((m) => m.id))('%s lässt sich auch mit der anderen Antwort gewinnen', (id) => {
  expect(playMission(id, 'leicht', 2400, false, [], 0).won).toBe(true);
}, 60000);

it('die gemeinsame Schlussszene läuft durch und endet von selbst', () => {
  expect(missionById(EPILOG.id)).toBe(EPILOG);
  const w = new World({ seed: EPILOG.seed, difficulty: 'leicht', mission: EPILOG.id }), s = EPILOG.szenen![0]!, lang = s.bilder.reduce((n, b) => n + b.dauer, 0);
  run(w, 2);
  expect(w.state.mission!.szene?.id).toBe('morgen');
  s.zeilen.forEach((z, i) => expect((s.zeilen[i + 1]?.ab ?? lang) - z.ab).toBeGreaterThanOrEqual(Math.min(1.2 + z.text.length / 26, 5)));
  run(w, lang);
  expect(w.state.winner).toBe(0);
});

it('auf normal gewinnt der Test-Bot mindestens zwei von drei Missionen', async () => {
  const runs: ({ id: string } & ReturnType<typeof playMission>)[] = [];
  for (const m of MISSIONS) { runs.push({ id: m.id, ...playMission(m.id, 'normal') }); await luft(); }
  console.log(runs.map((r) => `normal ${r.id}: ${r.won ? 'Sieg' : 'NIEDERLAGE'} nach ${r.time} s, ${r.lost} Verluste`).join('\n'));
  expect(runs.filter((r) => r.won).length).toBeGreaterThanOrEqual(Math.floor((MISSIONS.length * 2) / 3));
}, 240000);

it('jede Mission ist auf schwer zu schaffen: Der Test-Bot gewinnt spätestens im zwölften Versuch', async () => {
  const nie: string[] = [];
  for (const m of MISSIONS) {
    let versuch = 0;
    while (versuch < 12 && !playMission(m.id, 'schwer', 2400, false, [], versuch % 2, versuch * 17).won) { versuch++; await luft(); }
    if (versuch === 12) nie.push(m.id);
    await luft();
  }
  expect(nie).toEqual([]);
}, 240000);

it('schwer stellt nie weniger Gegner auf als mittel und mittel nie weniger als leicht', () => {
  for (const m of MISSIONS) {
    const n = LEVELS.map((difficulty) => new World({ seed: 1, difficulty, mission: m.id, zuschlag: true }).units.filter((u) => u.side === 1).length);
    expect(n, m.id).toEqual([...n].sort((a, b) => a - b));
  }
});
