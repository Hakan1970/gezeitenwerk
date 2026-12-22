import { describe, expect, it } from 'vitest';
import { STUFEN, Takt } from '../src/render/takt';

/** Gerät, das je Stufe eine feste Bildrate schafft */
function lauf(rate: (stufe: number) => number, sek: number, start = 0): { stufe: number; wechsel: number } {
  const t = new Takt(); let stufe = start, wechsel = 0;
  for (let s = 0; s < sek;) {
    const dt = 1 / rate(stufe), d = t.schritt(dt), neu = Math.min(Math.max(stufe + d, start), STUFEN.length - 1);
    if (neu !== stufe) { stufe = neu; wechsel++; }
    s += dt;
  }
  return { stufe, wechsel };
}

describe('Bildrate', () => {
  it('lässt schnelle Geräte auf der gewählten Stufe', () => expect(lauf(() => 60, 120)).toEqual({ stufe: 0, wechsel: 0 }));
  it('wird einfacher, bis es flüssig läuft', () => expect(lauf((s) => 25 + s * 10, 60).stufe).toBe(2));
  it('pendelt nicht ständig zwischen zwei Stufen', () => expect(lauf((s) => (s < 3 ? 30 : 60), 600).wechsel).toBeLessThan(14));
  it('erholt sich nach einer großen Schlacht', () => {
    const t = new Takt(); let stufe = 0;
    for (let i = 0; i < 25 * 14; i++) stufe = Math.max(stufe + t.schritt(1 / 25), 0);
    expect(stufe).toBeGreaterThan(1);
    for (let i = 0; i < 60 * 150; i++) stufe = Math.max(stufe + t.schritt(1 / 60), 0);
    expect(stufe).toBe(0);
  });
  it('behält auf jeder Stufe Schatten', () => { for (const s of STUFEN) expect(s.schatten).toBeGreaterThan(0); });
  it('nimmt das Wetter mit jeder Stufe zurück, zuletzt bleibt nur Dunst', () => {
    STUFEN.forEach((s, i) => { if (i) expect(s.wetter).toBeLessThanOrEqual(STUFEN[i - 1]!.wetter); });
    expect(STUFEN[0]!.wetter).toBe(1); expect(STUFEN[STUFEN.length - 1]!.wetter).toBe(0);
  });
});
