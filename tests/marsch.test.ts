import { describe, expect, it } from 'vitest';
import type { UnitKind } from '../src/shared/types';
import { World } from '../src/sim/world';

function feld(): { w: World; x: number; z: number } {
  // größte freie Fläche der Karte suchen
  for (let seed = 1; seed < 60; seed++) {
    const w = new World({ seed, difficulty: 'leicht', map: 'pfanne', big: true } as never), m = w.state.map; w.setAi(false);
    const alle = [...w.state.entities.values()], frei = (x: number, z: number): boolean => { if (alle.some((e) => e.x > x - 22 && e.x < x + 70 && Math.abs(e.z - z) < 24)) return false; for (let i = -10; i <= 58; i += 2) for (let k = -10; k <= 10; k += 2) if (m.blocked[Math.floor((z + k) / m.tile) * m.n + Math.floor((x + i) / m.tile)] !== 0) return false; return true; };
    for (let z = 14; z < m.size - 14; z += 4) for (let x = 14; x < m.size - 62; x += 4) if (frei(x, z)) return { w, x, z };
  }
  throw new Error('kein freies Feld');
}
const stelle = (w: World, k: UnitKind, x: number, z: number) => w.addUnit(k, 0, x, z);

describe('Marsch', () => {
  it('hält eine gemischte Gruppe zusammen', () => {
    const { w, x, z } = feld(), us = (['spaeher', 'panzer', 'haubitze', 'schuetzen'] as UnitKind[]).map((k, i) => stelle(w, k, x, z - 6 + i * 4));
    w.command(0, { type: 'move', ids: us.map((u) => u.id), to: { x: x + 46, z } });
    let weit = 0;
    for (let i = 0; i < 20 * 5; i++) { w.step(); const l = us.map((u) => u.x); weit = Math.max(weit, Math.max(...l) - Math.min(...l)); }
    expect(weit).toBeLessThan(16);
    const langsam = Math.min(...us.map((u) => u.speed)); let t = 5;
    while (us.some((u) => u.walking) && t < 90) { w.step(); t += 1 / 20; }
    expect(t).toBeLessThan((60 / langsam) * 1.25);
    for (const u of us) expect(Math.hypot(u.x - x - 46, u.z - z)).toBeLessThan(9);
  });
  it('fährt um stehende Kameraden herum, ohne sie wegzuschieben', () => {
    const { w, x, z } = feld(), steht = stelle(w, 'panzer', x + 20, z), u = stelle(w, 'panzer', x, z), p = { x: steht.x, z: steht.z };
    w.command(0, { type: 'move', ids: [u.id], to: { x: x + 42, z } });
    let t = 0; while (u.walking && t < 90) { w.step(); t += 1 / 20; }
    expect(t).toBeLessThan((42 / u.speed) * 1.2 + 2);
    expect(Math.hypot(u.x - x - 42, u.z - z)).toBeLessThan(2);
    expect(Math.hypot(steht.x - p.x, steht.z - p.z)).toBeLessThan(0.8);
  });
  it('lässt Einzelne mit vollem Tempo fahren', () => {
    const { w, x, z } = feld(), u = stelle(w, 'spaeher', x, z);
    w.command(0, { type: 'move', ids: [u.id], to: { x: x + 40, z } });
    for (let i = 0; i < 40; i++) w.step();
    expect(u.zug).toBe(0); expect(u.vel).toBeGreaterThan(u.speed * 0.9);
  });
});
