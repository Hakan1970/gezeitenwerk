import { describe, expect, it } from 'vitest';
import { Bremse, STUFEN, Takt, auto } from '../src/render/takt';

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
  it('erkennt den Stromsparmodus: 30 Bilder fest, einfacher hilft nicht, also zurück zum schönen Bild', () => {
    const r = lauf(() => 30, 120, 2); expect(r.stufe).toBe(2); expect(r.wechsel).toBeLessThan(6);
  });
  it('wird auf einem schwachen Gerät trotzdem einfacher, auch wenn die Rate stufenweise springt', () => {
    // 60-Hz-Bildschirm: gezeigt wird nur 60, 30, 20 oder 15
    const last = [55, 45, 36, 28, 20, 14, 10]; expect(lauf((s) => 60 / Math.ceil(last[s]! / 16.7), 120, 2).stufe).toBeGreaterThan(3);
  });
  it('bleibt beim Stromsparen mit 30 Bildern auf der gewählten Stufe', () => {
    const t = new Takt(); t.neu(30); let sum = 0;
    for (let i = 0; i < 30 * 12; i++) sum += Math.abs(t.schritt(1 / 30));
    expect(sum).toBe(0);
  });
  it('nimmt nach dem Stromsparmodus wieder 60 zum Ziel', () => {
    const t = new Takt(); let stufe = 0;
    const lauf2 = (rate: number, sek: number) => { for (let i = 0; i < rate * sek; i++) stufe = Math.max(stufe + t.schritt(1 / rate), 0); };
    lauf2(30, 60); expect(stufe).toBe(0); lauf2(60, 5); lauf2(35, 10); expect(stufe).toBeGreaterThan(0);
  });
  it('beginnt auf schwachen Handys einfacher', () => { expect(auto(true, 4, 3).start).toBeGreaterThan(auto(true, 8, 8).start); expect(auto(false).start).toBe(0); });
  it('behält auf jeder Stufe Schatten', () => { for (const s of STUFEN) expect(s.schatten).toBeGreaterThan(0); });
  it('nimmt das Wetter mit jeder Stufe zurück, zuletzt bleibt nur Dunst', () => {
    STUFEN.forEach((s, i) => { if (i) expect(s.wetter).toBeLessThanOrEqual(STUFEN[i - 1]!.wetter); });
    expect(STUFEN[0]!.wetter).toBe(1); expect(STUFEN[STUFEN.length - 1]!.wetter).toBe(0);
  });
});

describe('Bremse', () => {
  /** gezeichnete Bilder je Sekunde und größte Abweichung im Abstand, nach dem Einschwingen */
  const zeige = (hz: number, grenze: number, last = 0): { fps: number; schwankung: number } => {
    const b = new Bremse(grenze), t: number[] = []; let frei = 0;
    for (let i = 0; i < hz * 4; i++) { const now = (i * 1000) / hz; if (now < frei) continue; if (b.dran(now)) { if (now > 2000) t.push(now); frei = now + last; } }
    const d = t.slice(1).map((x, i) => x - t[i]!); return { fps: Math.round(1000 / (d.reduce((a, x) => a + x, 0) / d.length)), schwankung: Math.max(...d) - Math.min(...d) };
  };
  it('lässt gleichmäßig Bilder aus', () => {
    for (const [hz, grenze, fps] of [[60, 60, 60], [90, 60, 90], [120, 60, 60], [144, 60, 72], [60, 30, 30], [90, 30, 30], [120, 30, 30], [120, 0, 120]] as const) {
      const r = zeige(hz, grenze); expect(r.fps).toBe(fps); expect(r.schwankung).toBeLessThan(0.01);
    }
  });
  it('bremst ein langsames Gerät nicht zusätzlich', () => expect(zeige(120, 60, 12).fps).toBe(60));
});
