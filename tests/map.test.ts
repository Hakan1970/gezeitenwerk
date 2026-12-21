import { describe, expect, it } from 'vitest';
import { flood, generateMap } from '../src/sim/map';
import { heightAt, tileIndex } from '../src/shared/terrain';
import { TIDE_HIGH } from '../src/shared/data';

describe('Karte', () => {
  for (const seed of [0, 1, 2, 3, 17, 42, 999, 123456, -5, 2 ** 31]) {
    it(`Seed ${seed}: punktsymmetrisch, verbunden, trockene Basen`, () => {
      const { map, starts, salts } = generateMap(seed);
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
      expect(heightAt(map, starts[0].x, starts[0].z)).toBeGreaterThan(TIDE_HIGH + 0.4);
      let low = 0;
      for (let i = 0; i < m * m; i++) if (map.heights[i]! < TIDE_HIGH) low++;
      expect(low / (m * m)).toBeGreaterThan(0.25);
      for (const r of map.rocks) expect(map.blocked[tileIndex(map, r.x, r.z)]).toBe(1);
    });
  }
  it('verschiedene Seeds geben verschiedene Karten', () => {
    expect(generateMap(1).map.heights).not.toEqual(generateMap(2).map.heights);
  });
});
