import { describe, expect, it } from 'vitest';
import { JAHRESZEITEN, TAGESZEITEN, wetterFuer } from '../src/shared/data';
import type { Jahreszeit } from '../src/shared/types';
import { makeRng } from '../src/sim/rng';
import { saveTitle, type SaveRecord } from '../src/ui/saves';
import { settings } from '../src/ui/settings';
import { allesWuerfeln, bekannt, JAHRE, KARTEN, passend, punktMeldung, wetterMeldung, wetterWahl, wuerfeln } from '../src/ui/umwelt';

const offen = { tageszeit: 'zufall', jahreszeit: 'zufall', wetter: 'zufall' } as const;

describe('Umwelt im Gefechtsmenü', () => {
  it('Voreinstellung ist der goldene Abend, Jahreszeit und Wetter sind Zufall', () => {
    expect(settings).toMatchObject({ map: 'paesse', ...offen, tageszeit: 'abend' });
  });
  it('würfelt feste, zueinander passende Werte und bei gleichem Zufall dasselbe', () => {
    const rng = makeRng(7);
    for (const map of KARTEN) for (let i = 0; i < 200; i++) {
      const u = wuerfeln({ map, ...offen }, rng);
      expect(u.map).toBe(map);
      expect(TAGESZEITEN[u.tageszeit]).toBeTruthy(); expect(JAHRESZEITEN[u.jahreszeit]).toBeTruthy();
      expect(wetterFuer(map, u.jahreszeit)).toContain(u.wetter);
    }
    expect(wuerfeln({ map: 'oase', ...offen }, makeRng(3))).toEqual(wuerfeln({ map: 'oase', ...offen }, makeRng(3)));
  });
  it('bleibt etwa bei jedem dritten Wurf klar, auf jeder Landschaft', () => {
    for (const map of KARTEN) {
      const rng = makeRng(11); let klar = 0;
      for (let i = 0; i < 3000; i++) if (wuerfeln({ map, ...offen }, rng).wetter === 'klar') klar++;
      expect(klar / 3000).toBeGreaterThan(0.29); expect(klar / 3000).toBeLessThan(0.38);
    }
  });
  it('feste Wünsche bleiben, die offene Jahreszeit richtet sich nach dem Wetter', () => {
    const rng = makeRng(5);
    for (let i = 0; i < 100; i++) {
      expect(wuerfeln({ map: 'paesse', tageszeit: 'nacht', jahreszeit: 'zufall', wetter: 'schneesturm' }, rng)).toEqual({ map: 'paesse', tageszeit: 'nacht', jahreszeit: 'winter', wetter: 'schneesturm' });
      expect(wuerfeln({ map: 'oase', tageszeit: 'zufall', jahreszeit: 'sommer', wetter: 'schneesturm' }, rng).wetter).not.toBe('schneesturm');
    }
  });
  it('kommt mit Randwerten des Zufalls zurecht', () => {
    for (const z of [0, 0.999999, 1]) { const u = allesWuerfeln(() => z); expect(wetterFuer(u.map, u.jahreszeit)).toContain(u.wetter); }
  });
  it('bietet nur passendes Wetter an, Unpassendes wird Zufall', () => {
    expect(wetterWahl('oase', 'winter')).toEqual(['klar', 'sandsturm']);
    expect(wetterWahl('stadt', 'zufall')).toEqual(['klar', 'nebel', 'schneesturm']);
    expect(passend('oase', 'zufall', 'nebel')).toBe('zufall');
    expect(passend('stadt', 'winter', 'schneesturm')).toBe('schneesturm');
    for (const m of KARTEN) for (const j of [...JAHRE, 'zufall'] as (Jahreszeit | 'zufall')[]) expect(wetterWahl(m, j)).toContain('klar');
  });
});

describe('Anzeige in der Partie', () => {
  it('verrät den Besitzer eines Punkts im Nebel nicht', () => {
    expect(bekannt(null, { side: 1 }, false)).toBe(null);
    expect(bekannt(null, { side: 1 }, true)).toBe(1);
    expect(bekannt(1, { side: null }, false)).toBe(1);
    expect(bekannt(null, { side: 0 }, false)).toBe(0);
    expect(bekannt(0, { side: 1 }, false)).toBe(1); // den eigenen Verlust merkt man
  });
  it('schreibt ganze Sätze', () => {
    expect(wetterMeldung('sandsturm', true)).toBe('Ein Sandsturm zieht auf. Alle sehen weniger weit.');
    expect(wetterMeldung('schneesturm', false)).toBe('Der Sturm lässt nach.');
    expect(wetterMeldung('nebel', true)).toBe('Nebel zieht auf. Alle sehen weniger weit.');
    expect(punktMeldung('wasser', 0)).toContain('Oase');
  });
  it('nennt im Spielstand die Landschaft, ältere Stände bleiben lesbar', () => {
    const rec = (opts: object): SaveRecord => ({ at: 0, mode: 'gefecht', time: 0, save: { version: 1, opts: { seed: 1, difficulty: 'leicht', ...opts }, tick: 0, log: [] } });
    expect(saveTitle(rec({ map: 'oase', player: 'thalvor', enemy: 'halmark' }))).toBe('Gefecht, Wüste mit Oase: Thalvor gegen Halmark');
    expect(saveTitle(rec({}))).toBe('Gefecht: Halmark gegen Varnholt');
  });
});
