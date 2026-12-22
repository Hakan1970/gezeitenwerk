import { describe, expect, it } from 'vitest';
import { AUSBAU, BUILDINGS } from '../src/shared/data';
import { loadGame } from '../src/sim';
import { World } from '../src/sim/world';
import { mine, run, site } from './helpers';

const reason = (r: { ok: boolean; reason?: string }): string => r.reason ?? '';
const OPTS = { seed: 5, difficulty: 'normal' as const };
const start = (): World => { const w = new World(OPTS); w.setAi(false); w.state.players[0].salt = 9000; return w; };
const crew = (w: World): number[] => mine(w, 0, 'bauwagen').map((u) => u.id);
const put = (w: World, kind: 'kaserne' | 'kraftwerk' | 'turm', dir?: number) => {
  const had = new Set(mine(w, 0, kind).map((b) => b.id));
  expect(w.command(0, { type: 'build', ids: crew(w), kind, at: site(w, kind), dir }).ok).toBe(true);
  run(w, 90);
  const b = mine(w, 0, kind).find((e) => !had.has(e.id))!;
  expect(b.progress).toBe(1);
  return b;
};

describe('Gebäude drehen', () => {
  it('übernimmt die Ausrichtung, ohne Angabe bleibt die Vorderseite vorn', () => {
    const w = start();
    expect(put(w, 'kaserne', 5).dir).toBe(1);
    expect(put(w, 'kraftwerk').dir).toBe(0);
  });
  it('lässt neue Einheiten durch die Vorderseite heraus', () => {
    for (const dir of [0, 1, 2, 3]) {
      const w = start(), b = put(w, 'kaserne', dir), had = new Set(mine(w, 0, 'schuetzen').map((u) => u.id)), a = (dir * Math.PI) / 2;
      w.command(0, { type: 'train', buildingId: b.id, kind: 'schuetzen' });
      let u;
      for (let i = 0; i < 400 && !u; i++) { w.step(); u = mine(w, 0, 'schuetzen').find((e) => !had.has(e.id)); }
      expect((u!.x - b.x) * Math.sin(a) + (u!.z - b.z) * Math.cos(a)).toBeGreaterThan(b.half);
    }
  });
});

describe('Ausbau', () => {
  it('Kraftwerk liefert danach mehr Strom, kostet Salz und geht nur einmal', () => {
    const w = start(), b = mine(w, 0, 'kraftwerk')[0]!, p = w.state.players[0], made = p.powerMade, d = AUSBAU.kraftwerk!;
    expect(w.command(0, { type: 'upgrade', buildingId: b.id }).ok).toBe(true);
    expect(p.salt).toBe(9000 - d.cost);
    expect(reason(w.command(0, { type: 'upgrade', buildingId: b.id }))).toContain('läuft schon');
    run(w, d.time + 1);
    expect(p.powerMade).toBe(made + d.power!);
    expect(reason(w.command(0, { type: 'upgrade', buildingId: b.id }))).toContain('schon ausgebaut');
  });
  it('Abbruch gibt das Salz zurück, andere Gebäude haben keinen Ausbau', () => {
    const w = start(), b = mine(w, 0, 'kraftwerk')[0]!;
    w.command(0, { type: 'upgrade', buildingId: b.id });
    expect(w.command(0, { type: 'cancelUpgrade', buildingId: b.id }).ok).toBe(true);
    expect([w.state.players[0].salt, b.ausbau]).toEqual([9000, null]);
    expect(reason(w.command(0, { type: 'upgrade', buildingId: mine(w, 0, 'kommando')[0]!.id }))).toContain('nicht ausbauen');
  });
  it('Turm schießt danach weiter und härter', () => {
    const w = start();
    put(w, 'kaserne'); const b = put(w, 'turm'), { range, damage } = b.weapon!;
    w.command(0, { type: 'upgrade', buildingId: b.id }); run(w, AUSBAU.turm!.time + 1);
    expect(b.weapon!.range).toBeCloseTo(range * AUSBAU.turm!.range!); expect(b.weapon!.damage).toBeCloseTo(damage * AUSBAU.turm!.damage!);
    expect(BUILDINGS.turm.weapon!.range).toBeLessThan(b.weapon!.range);
  });
  it('steht im Spielstand', () => {
    const w = new World(OPTS), b = mine(w, 0, 'kraftwerk')[0]!;
    expect(w.command(0, { type: 'build', ids: crew(w), kind: 'kaserne', at: site(w, 'kaserne'), dir: 3 }).ok).toBe(true);
    w.command(0, { type: 'upgrade', buildingId: b.id }); run(w, 40);
    const l = loadGame(JSON.parse(JSON.stringify(w.save())))!;
    const own = [...l.state.entities.values()].filter((e) => e.side === 0);
    expect(own.find((e) => e.kind === 'kaserne')!.dir).toBe(3);
    expect(own.find((e) => e.kind === 'kraftwerk')!.ausbau).toBe(1);
  });
});
