import { describe, expect, it } from 'vitest';
import { lampentraeger, lichtVon, scheinwerferAn } from '../src/render/scheinwerfer';
import { lichtFuer } from '../src/render/wetter';
import type { Entity, GameState, Tageszeit, WetterArt } from '../src/shared/types';

const IDS = Array.from({ length: 200 }, (_, i) => i + 1);
const an = (tageszeit: Tageszeit, wetter: WetterArt, staerke: number) => {
  const l = lichtFuer({ tageszeit, jahreszeit: 'sommer', wetter, staerke }).lampen; return IDS.filter((id) => scheinwerferAn(id, l) > 0).length;
};

describe('Scheinwerfer', () => {
  it('bleiben bei klarem Tag aus und brennen nachts immer', () => {
    for (const t of ['morgen', 'mittag', 'abend'] as const) expect(an(t, 'klar', 0)).toBe(0);
    for (const k of [0, 0.5, 1]) expect(an('nacht', 'nebel', k)).toBe(IDS.length);
  });
  it('gehen bei jedem Unwetter an und danach wieder aus', () => {
    for (const w of ['nebel', 'schneesturm', 'sandsturm'] as const) for (const t of ['morgen', 'mittag', 'abend'] as const) {
      expect(an(t, w, 0.1)).toBe(0); expect(an(t, w, 1)).toBe(IDS.length); expect(an(t, w, 0)).toBe(0);
    }
  });
  it('schalten nicht alle im selben Augenblick', () => { const n = an('mittag', 'nebel', 0.4); expect(n).toBeGreaterThan(20); expect(n).toBeLessThan(180); });
  it('folgen in der Nachtfahrt bei eigenen Wagen dem Schalter', () => {
    const e = (kind: string, side = 0) => ({ id: 3, kind, side }) as unknown as Entity, st = (an: boolean) => ({ mission: { licht: { an } } }) as unknown as GameState;
    expect(lichtVon(e('laster'), st(false), 1)).toBe(0); expect(lichtVon(e('laster'), st(true), 0)).toBe(1); expect(lichtVon(e('geleit', 1), st(false), 0)).toBeGreaterThan(0);
    expect(lichtVon(e('drohne'), st(true), 1)).toBe(0); expect(lichtVon(e('kraftwerk'), st(true), 1)).toBe(0);
  });
  it('geben je Trupp einem Mann eine Taschenlampe, solange einer steht', () => {
    for (const n of [1, 2, 4]) expect(lampentraeger(n, false, false)).toBe(0);
    expect(lampentraeger(0, false, false)).toBe(-1); expect(lampentraeger(4, false, true)).toBe(-1);
    expect(lampentraeger(2, true, false)).toBe(-1); // Scharfschützen haben Nachtsichtgeräte
  });
});
