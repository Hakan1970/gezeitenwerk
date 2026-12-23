import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FERN, gefechtVon, grundVon, mischung, ortVon, rufeVon, type Ort } from '../src/render/umgebung';
import LAENGE from '../src/render/ton/umgebung/laenge.json';
import RUFE from '../src/render/ton/umgebung/rufe.json';
import type { GameState } from '../src/shared/types';

const KARTEN = ['paesse', 'pfanne', 'schlucht', 'oase', 'hochgebirge', 'revier', 'stadt'], ZEITEN = ['morgen', 'mittag', 'abend', 'nacht'];
const JAHR = ['fruehling', 'sommer', 'herbst', 'winter'], WETTER = ['klar', 'nebel', 'schneesturm', 'sandsturm'];
const ort = (o: Partial<Ort> = {}): Ort => ({ karte: 'paesse', tageszeit: 'abend', jahreszeit: 'sommer', wetter: 'klar', staerke: 0, ...o });
const alle: Ort[] = KARTEN.flatMap(karte => ZEITEN.flatMap(tageszeit => JAHR.flatMap(jahreszeit => WETTER.flatMap(wetter => [0, 0.5, 1].map(staerke => ({ karte, tageszeit, jahreszeit, wetter, staerke }))))));

describe('Umgebungsklänge', () => {
  it('kennt zu jedem Klang eine Datei und bleibt überall in den Grenzen', () => {
    for (const n of Object.keys(LAENGE)) expect(existsSync(`src/render/ton/umgebung/${n}.mp3`), n).toBe(true);
    for (const o of alle) {
      const m = mischung(o);
      for (const [n, v] of Object.entries(m.betten)) { expect(LAENGE).toHaveProperty(n); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThan(0.4); }
      expect(m.wind).toBeGreaterThan(0.1); expect(m.wind).toBeLessThan(3); expect(m.dumpf).toBeGreaterThanOrEqual(0); expect(m.dumpf).toBeLessThanOrEqual(1);
      for (const n of Object.keys({ ...rufeVon(o), ...gefechtVon(o) })) expect(RUFE).toHaveProperty(n);
    }
  });
  it('spielt ohne Angaben einen klaren Sommerabend', () => {
    expect(ortVon({ map: { kind: 'schlucht' } } as unknown as GameState)).toEqual(ort({ karte: 'schlucht' }));
  });
  it('unterscheidet Tag und Nacht', () => {
    const nacht = mischung(ort({ tageszeit: 'nacht' })).betten, morgen = mischung(ort({ tageszeit: 'morgen' })).betten;
    expect(nacht.grillen).toBeGreaterThan(0); expect(nacht.voegel).toBeUndefined(); expect(morgen.voegel).toBeGreaterThan(0); expect(morgen.grillen).toBeUndefined();
  });
  it('lässt Stürme mit ihrer Stärke anschwellen und die Tiere verstummen', () => {
    for (const [wetter, bett, karte] of [['sandsturm', 'sandwind', 'oase'], ['schneesturm', 'schneesturm', 'hochgebirge']] as const) {
      const v = [0, 0.3, 0.6, 1].map(staerke => mischung(ort({ karte, wetter, staerke })).betten[bett] ?? 0);
      for (let i = 1; i < v.length; i++) expect(v[i]).toBeGreaterThan(v[i - 1]!);
      const o = ort({ karte, wetter, staerke: 1, tageszeit: 'nacht' }); expect(mischung(o).betten.grillen ?? 0).toBe(0); expect(rufeVon(o)).toEqual({});
    }
  });
  it('gibt jedem Gelände einen eigenen Grundklang, über den der Sturm hinweggeht', () => {
    for (const karte of KARTEN) {
      const [n] = grundVon(ort({ karte })); expect(mischung(ort({ karte })).betten[n], karte).toBeGreaterThan(0.03);
      expect(mischung(ort({ karte, wetter: 'sandsturm', staerke: 1 })).betten[n], karte).toBe(0);
    }
    expect(new Set(['paesse', 'schlucht', 'pfanne', 'hochgebirge', 'stadt'].map(karte => grundVon(ort({ karte }))[0])).size).toBe(5);
  });
  it('lässt das ferne Gefecht überall leise grollen, im Sturm ohne Flugzeuge', () => {
    for (const o of alle) { const f = mischung(o).betten.front!; expect(f).toBeGreaterThan(0.01); expect(f).toBeLessThan(0.13); }
    for (const n of Object.keys(gefechtVon(ort())) as (keyof typeof FERN)[]) expect(FERN[n], n).toBeLessThan(0.15);
    const sturm = gefechtVon(ort({ wetter: 'sandsturm', staerke: 1 })); expect(sturm).toHaveProperty('artillerie1'); expect(sturm).not.toHaveProperty('jetfern'); expect(sturm).not.toHaveProperty('helifern');
  });
  it('benutzt jeden aufgenommenen Klang', () => {
    const da = new Set(alle.flatMap(o => [...Object.keys(mischung(o).betten), ...Object.keys(rufeVon(o)), ...Object.keys(gefechtVon(o))]));
    for (const n of [...Object.keys(LAENGE), ...Object.keys(RUFE)]) if (!['bach', 'foerder', 'lager'].includes(n)) expect(da, n).toContain(n);
  });
  it('dämpft bei Nebel die Ferne und den Wind', () => {
    const klar = mischung(ort()), nebel = mischung(ort({ wetter: 'nebel', staerke: 1 }));
    expect(klar.dumpf).toBe(0); expect(nebel.dumpf).toBe(1); expect(nebel.wind).toBeLessThan(klar.wind);
  });
});
