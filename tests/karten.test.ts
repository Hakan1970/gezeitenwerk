import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { heightAt, tileIndex } from '../src/shared/terrain';
import type { MapKind } from '../src/shared/types';
import { engstellen, mitHaeusern, zweiZugaenge } from '../src/sim/karten';
import { BIG, flood, generateMap, lineDist, SMALL, uv, type World0 } from '../src/sim/map';

const ART = { oase: 'wasser', hochgebirge: 'kohle', revier: 'erz', stadt: 'fracht' } as const;
const HAEUSER = { oase: [4, 6, 4, 6], hochgebirge: [2, 4, 2, 4], revier: [4, 8, 4, 8], stadt: [14, 22, 24, 40] } as const;
const NEU = Object.keys(ART) as (keyof typeof ART)[];
const summe = (w: World0): number => w.salts.reduce((a, s) => a + s.amount, 0);

function pruefe(w: World0, kind: keyof typeof ART): void {
  const { map, starts, salts } = w, { n, size, tile } = map, m = n + 1, nn = n * n, big = n === BIG;
  expect(map.kind).toBe(kind); expect(map.rail).toEqual([]);
  // --- Symmetrie ---
  for (let i = 0; i < m * m; i++) if (map.heights[i] !== map.heights[m * m - 1 - i]) throw new Error(`Höhe ${i}`);
  for (let i = 0; i < nn; i++) if (map.blocked[i] !== map.blocked[nn - 1 - i]) throw new Error(`Kachel ${i}`);
  const gespiegelt = <T extends { x: number; z: number }>(l: readonly T[], gleich: (a: T, b: T) => boolean): void => {
    for (const a of l) if (!l.some((b) => Math.hypot(a.x + b.x - size, a.z + b.z - size) < 1e-6 && gleich(a, b))) throw new Error('ohne Spiegelbild: ' + JSON.stringify(a));
  };
  gespiegelt(salts, (a, b) => a.amount === b.amount);
  gespiegelt(map.points, (a, b) => a.r === b.r);
  gespiegelt(map.water, (a, b) => a.r === b.r && a.y === b.y);
  gespiegelt(map.houses, (a, b) => a !== b && a.w === b.w && a.d === b.d && a.etagen === b.etagen);
  for (const r of map.roads) {
    const da = map.roads.some((o) => o.length === r.length && (r.every((p, i) => Math.hypot(p.x + o[i]!.x - size, p.z + o[i]!.z - size) < 1e-6) || r.every((p, i) => Math.hypot(p.x + o[r.length - 1 - i]!.x - size, p.z + o[r.length - 1 - i]!.z - size) < 1e-6)));
    if (!da) throw new Error('Straße ohne Spiegelbild');
  }

  // --- Erreichbarkeit, Häuser und Wasser stehen im Weg, Wege mindestens drei Kacheln breit ---
  const sperre = mitHaeusern(map), fat = engstellen(sperre, n), t0 = tileIndex(map, starts[0].x, starts[0].z);
  const reach = flood(sperre, t0, n), breit = flood(fat, t0, n);
  expect(breit[tileIndex(map, starts[1].x, starts[1].z)]).toBe(1);
  for (let i = 0; i < nn; i++) if (!sperre[i] && !reach[i]) throw new Error(`Tasche ${i}`);
  for (const s of salts) {
    const t = tileIndex(map, s.x, s.z);
    expect(reach[t]).toBe(1);
    expect([-1, 0, 1].some((a) => [-1, 0, 1].some((b) => breit[t + a * n + b]))).toBe(true);
    for (const p of map.points) expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeGreaterThan(p.r + 6);
  }

  // --- Rohstoffpunkte ---
  expect(map.points.length).toBe(big ? 3 : 1);
  expect(map.points[0]).toMatchObject({ x: size / 2, z: size / 2 });
  for (const p of map.points) {
    expect(p.art).toBe(ART[kind]);
    expect(p.r).toBeGreaterThanOrEqual(7); expect(p.r).toBeLessThanOrEqual(8);
    expect(Math.hypot(p.x - starts[0].x, p.z - starts[0].z)).toBeCloseTo(Math.hypot(p.x - starts[1].x, p.z - starts[1].z), 9);
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < nn; i++) {
      const x = ((i % n) + 0.5) * tile, z = (Math.floor(i / n) + 0.5) * tile;
      if (Math.hypot(x - p.x, z - p.z) > p.r) continue;
      expect(sperre[i]).toBe(0);
      const h = heightAt(map, x, z); lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    expect(hi - lo).toBeLessThan(0.7);
    expect(zweiZugaenge(map, fat, p, starts[0])).toBe(true);
  }

  // --- Wasser ---
  expect(map.water.length).toBe(kind !== 'oase' ? 0 : big ? 4 : 2);
  for (const t of map.water) {
    expect(Math.min(...map.points.map((p) => Math.hypot(p.x - t.x, p.z - t.z) - p.r - t.r))).toBeLessThan(4);
    for (let i = 0; i < nn; i++) if (Math.hypot(((i % n) + 0.5) * tile - t.x, (Math.floor(i / n) + 0.5) * tile - t.z) < t.r) expect(map.blocked[i]).toBe(1);
    expect(heightAt(map, t.x, t.z)).toBeLessThan(t.y - 0.3);
    for (let a = 0; a < 6.28; a += 0.4) {
      const ufer = heightAt(map, t.x + Math.cos(a) * (t.r + 2.5), t.z + Math.sin(a) * (t.r + 2.5)) - t.y;
      expect(ufer).toBeGreaterThan(0); expect(ufer).toBeLessThan(0.5);
    }
    for (const r of map.rocks) expect(Math.hypot(r.x - t.x, r.z - t.z)).toBeGreaterThan(t.r);
  }

  // --- Häuser ---
  const [a, b, c, d] = HAEUSER[kind];
  expect(map.houses.length).toBeGreaterThanOrEqual(big ? c : a); expect(map.houses.length).toBeLessThanOrEqual(big ? d : b);
  map.houses.forEach((h, i) => {
    expect([h.w, h.d]).toEqual([5, 5]);
    expect(Number.isInteger(h.x / tile) && Number.isInteger(h.z / tile)).toBe(true);
    expect(h.etagen).toBeGreaterThanOrEqual(1); expect(h.etagen).toBeLessThanOrEqual(4);
    const ix = h.x / tile, iz = h.z / tile, y = map.heights[iz * m + ix]!;
    for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) expect(map.heights[(iz + z) * m + ix + x]!).toBeCloseTo(y, 5);
    for (let z = -1; z <= 0; z++) for (let x = -1; x <= 0; x++) expect(map.blocked[(iz + z) * n + ix + x]).toBe(0);
    for (const s of starts) expect(Math.hypot(h.x - s.x, h.z - s.z)).toBeGreaterThan(34);
    for (const p of map.points) expect(Math.hypot(Math.max(Math.abs(p.x - h.x) - 2.5, 0), Math.max(Math.abs(p.z - h.z) - 2.5, 0))).toBeGreaterThan(p.r);
    for (const o of map.houses.slice(i + 1)) expect(Math.max(Math.abs(o.x - h.x), Math.abs(o.z - h.z)) - 5).toBeGreaterThanOrEqual(2 * tile);
  });

  // --- Straßen: unverbaut, in der Stadt außerdem eben ---
  expect(map.roads.length).toBeGreaterThan(0);
  for (const r of map.roads) for (let k = 1; k < r.length; k++) {
    const p = r[k - 1]!, q = r[k]!, l = Math.hypot(q.x - p.x, q.z - p.z);
    for (let e = 0; e <= l; e += 1) {
      const x = p.x + ((q.x - p.x) * e) / l, z = p.z + ((q.z - p.z) * e) / l;
      if (sperre[tileIndex(map, x, z)]) throw new Error(`Straße gesperrt bei ${x.toFixed(1)}/${z.toFixed(1)}`);
      if (kind === 'stadt' && e + 1 <= l) expect(Math.abs(heightAt(map, x, z) - heightAt(map, x + (q.x - p.x) / l, z + (q.z - p.z) / l))).toBeLessThan(0.12);
    }
  }
  if (kind === 'stadt') for (const s of salts) for (const r of map.roads) expect(lineDist(r, s.x, s.z)).toBeGreaterThan(4);

  // keine freie Gerade von Basis zu Basis
  const u0 = (size / 2 - 32.5) * Math.SQRT2;
  let zu = false;
  for (let u = -u0; u <= u0; u++) { const p = uv(u, 0, size); if (sperre[tileIndex(map, p.x, p.z)]) zu = true; }
  expect(zu).toBe(true);
}

describe('Neue Landschaften', () => {
  for (const kind of NEU) for (const n of [SMALL, BIG]) {
    it(`${kind} ${n}: Regeln halten für viele Seeds`, () => {
      for (const seed of [0, 1, 2, 3, 17, 42, 999, 123456, -5, 2 ** 31, ...Array.from({ length: Number(process.env.KARTEN_SEEDS ?? 10) }, (_, k) => 5000 + k)]) {
        const w = generateMap(seed, kind, n, 0.9);
        try { pruefe(w, kind); } catch (e) { throw new Error(`Seed ${seed}: ${(e as Error).message}`); }
      }
    }, 600_000);
  }
  it('Salzsumme wie auf den alten Karten', () => {
    for (const n of [SMALL, BIG]) for (const rich of [0.65, 0.9, 1.25, null]) {
      const soll = summe(generateMap(4, 'paesse', n, rich));
      for (const kind of NEU) expect(Math.abs(summe(generateMap(4, kind, n, rich)) / soll - 1)).toBeLessThan(0.15);
    }
  });
  it('gleicher Seed gleiche Karte, anderer Seed andere Karte', () => {
    for (const kind of NEU) {
      expect(generateMap(8, kind)).toEqual(generateMap(8, kind));
      expect(generateMap(8, kind).map.blocked).not.toEqual(generateMap(9, kind).map.blocked);
    }
  });
});

describe('Alte Karten', () => {
  // Missionen hängen an diesen Karten: Höhen, Sperren und Salz müssen in jedem Browser bitgenau so bleiben
  it.each([
    ['paesse', 64, null, 1, '21ed5b6b7fec1175'],
    ['paesse', 64, null, 42, '1a276069e536771e'],
    ['paesse', 96, 0.9, 7, '85e6284b5999540f'],
    ['pfanne', 64, 0.9, 3, '93370b04075cac51'],
    ['pfanne', 96, 1.25, 42, '5b7d27dbb0e8bb29'],
    ['schlucht', 64, 0.65, 17, '1595a7613fecf484'],
    ['schlucht', 96, 0.9, 999, 'fe7430b55318fb89'],
  ] as [MapKind, number, number | null, number, string][])('%s %i, Salz %s, Seed %i unverändert', (kind, n, rich, seed, soll) => {
    const w = generateMap(seed, kind, n, rich), h = createHash('sha256');
    h.update(new Uint8Array(w.map.heights.buffer)); h.update(w.map.blocked); h.update(JSON.stringify(w.salts));
    expect(h.digest('hex').slice(0, 16)).toBe(soll);
    expect([w.map.roads, w.map.water, w.map.points, w.map.houses]).toEqual([[], [], [], []]);
  });
});
