import { describe, expect, it } from 'vitest';
import { BIG, flood, generateMap, RAIL_CLEAR, RIDGE, lineDist, uv } from '../src/sim/map';
import { RICH } from '../src/shared/data';
import { tileIndex } from '../src/shared/terrain';

describe('Karte', () => {
  for (const seed of [0, 1, 2, 3, 17, 42, 999, 123456, -5, 2 ** 31]) {
    it(`Seed ${seed}: punktsymmetrisch, verbunden, zwei bis drei Pässe, Bahn frei`, () => {
      const { map, starts, salts } = generateMap(seed), { rail } = map;
      const m = map.n + 1;
      for (let i = 0; i < m * m; i++) if (Math.abs(map.heights[i]! - map.heights[m * m - 1 - i]!) > 1e-5) throw new Error(`Höhe ${i}`);
      const nn = map.n * map.n;
      for (let i = 0; i < nn; i++) if (map.blocked[i] !== map.blocked[nn - 1 - i]) throw new Error(`Kachel ${i}`);
      const reach = flood(map.blocked, tileIndex(map, starts[0].x, starts[0].z));
      expect(reach[tileIndex(map, starts[1].x, starts[1].z)]).toBe(1);
      for (const s of salts) {
        expect(reach[tileIndex(map, s.x, s.z)]).toBe(1);
        expect(salts.some((o) => Math.hypot(o.x + s.x - map.size, o.z + s.z - map.size) < 1e-3)).toBe(true);
      }
      // Pässe: freie Lücken entlang des Gebirgszugs, breit genug für eine Truppe
      for (const u of [-RIDGE, RIDGE]) {
        const gaps: number[] = [];
        let run = 0;
        for (let v = -76; v <= 76; v += 0.5) {
          const p = uv(u, v);
          if (map.blocked[tileIndex(map, p.x, p.z)]) { if (run > 4) gaps.push(run); run = 0; } else run += 0.5;
        }
        expect(gaps.length).toBeGreaterThanOrEqual(2); expect(gaps.length).toBeLessThanOrEqual(3);
        expect(Math.max(...gaps)).toBeGreaterThan(12);
      }
      // Bahn: von Rand zu Rand, punktsymmetrisch und überall befahrbar
      for (const e of [rail[0]!, rail[rail.length - 1]!]) expect(Math.min(e.x, e.z, map.size - e.x, map.size - e.z)).toBeCloseTo(0, 6);
      rail.forEach((p, i) => { const o = rail[rail.length - 1 - i]!; expect(Math.hypot(p.x + o.x - map.size, p.z + o.z - map.size)).toBeLessThan(1e-6); });
      for (let i = 0; i < nn; i++) {
        const x = i % map.n, z = Math.floor(i / map.n);
        if (x > 0 && z > 0 && x < map.n - 1 && z < map.n - 1 && lineDist(rail, (x + 0.5) * map.tile, (z + 0.5) * map.tile) < RAIL_CLEAR) expect(map.blocked[i]).toBe(0);
      }
      // Salz: an den Basen und umkämpft im Bahntal
      const mid = salts.filter((s) => Math.abs((s.x - s.z) * Math.SQRT1_2) < RIDGE - 6);
      expect(mid.length).toBe(20);
      expect(salts.filter((s) => Math.hypot(s.x - starts[0].x, s.z - starts[0].z) < 32).length).toBe(6);
      for (const r of map.rocks) expect(map.blocked[tileIndex(map, r.x, r.z)]).toBe(1);
    });
  }
  for (const kind of ['pfanne', 'schlucht'] as const) for (const seed of [0, 1, 2, 3, 17, 42, 999, 9999]) {
    it(`${kind} ${seed}: punktsymmetrisch, verbunden, Bahn frei`, () => {
      const { map, starts, salts } = generateMap(seed, kind), m = map.n + 1, nn = map.n * map.n;
      expect(map.kind).toBe(kind);
      for (let i = 0; i < m * m; i++) if (Math.abs(map.heights[i]! - map.heights[m * m - 1 - i]!) > 1e-5) throw new Error(`Höhe ${i}`);
      const reach = flood(map.blocked, tileIndex(map, starts[0].x, starts[0].z));
      expect(reach[tileIndex(map, starts[1].x, starts[1].z)]).toBe(1);
      for (let i = 0; i < nn; i++) {
        if (map.blocked[i] !== map.blocked[nn - 1 - i]) throw new Error(`Kachel ${i}`);
        const x = i % map.n, z = Math.floor(i / map.n);
        if (x > 0 && z > 0 && x < map.n - 1 && z < map.n - 1 && lineDist(map.rail, (x + 0.5) * map.tile, (z + 0.5) * map.tile) < RAIL_CLEAR) expect(map.blocked[i]).toBe(0);
      }
      for (const s of salts) expect(reach[tileIndex(map, s.x, s.z)]).toBe(1);
      // die Pfanne ist deutlich offener als die Schlucht
      const free = map.blocked.reduce((a, b) => a + 1 - b, 0) / nn;
      if (kind === 'pfanne') expect(free).toBeGreaterThan(0.78); else expect(free).toBeLessThan(0.74);
    });
  }
  for (const kind of ['paesse', 'pfanne', 'schlucht'] as const) for (const seed of [1, 7, 42, 999, 9999]) {
    it(`groß, ${kind} ${seed}: punktsymmetrisch, verbunden, Bahn frei, mehr und kleinere Salzfelder`, () => {
      const { map, starts, salts } = generateMap(seed, kind, BIG, 1), m = map.n + 1, nn = map.n * map.n, small = generateMap(seed, kind);
      expect(map.size).toBe(240);
      for (let i = 0; i < m * m; i++) if (Math.abs(map.heights[i]! - map.heights[m * m - 1 - i]!) > 1e-5) throw new Error(`Höhe ${i}`);
      const reach = flood(map.blocked, tileIndex(map, starts[0].x, starts[0].z), map.n);
      expect(reach[tileIndex(map, starts[1].x, starts[1].z)]).toBe(1);
      for (let i = 0; i < nn; i++) {
        if (map.blocked[i] !== map.blocked[nn - 1 - i]) throw new Error(`Kachel ${i}`);
        const x = i % map.n, z = Math.floor(i / map.n);
        if (x > 0 && z > 0 && x < map.n - 1 && z < map.n - 1 && lineDist(map.rail, (x + 0.5) * map.tile, (z + 0.5) * map.tile) < RAIL_CLEAR) expect(map.blocked[i]).toBe(0);
      }
      for (const s of salts) expect(reach[tileIndex(map, s.x, s.z)]).toBe(1);
      expect(Math.hypot(starts[0].x - starts[1].x, starts[0].z - starts[1].z)).toBeGreaterThan(1.7 * Math.hypot(small.starts[0].x - small.starts[1].x, small.starts[0].z - small.starts[1].z));
      expect(Math.max(...salts.map((s) => s.amount))).toBeLessThan(Math.max(...small.salts.map((s) => s.amount)));
    });
  }
  it('Salz wird von Leicht über Mittel bis Schwer knapper, bei gleicher Karte', () => {
    const sum = (['leicht', 'normal', 'schwer'] as const).map((d) => generateMap(5, 'paesse', BIG, RICH[d]).salts.reduce((a, s) => a + s.amount, 0));
    expect(sum[1]!).toBeLessThan(sum[0]! * 0.85); expect(sum[2]!).toBeLessThan(sum[1]! * 0.85);
  });
  it('verschiedene Seeds geben verschiedene Karten', () => {
    expect(generateMap(1).map.heights).not.toEqual(generateMap(2).map.heights);
  });
});
