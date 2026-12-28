import { Color, ShaderChunk, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PHONG, STIMMUNG } from '../src/render/materials';
import { WETTER, lichtFuer } from '../src/render/wetter';
import type { Jahreszeit, Tageszeit, WetterArt } from '../src/shared/types';

const TAGE: Tageszeit[] = ['morgen', 'mittag', 'abend', 'nacht'], JAHRE: Jahreszeit[] = ['fruehling', 'sommer', 'herbst', 'winter'], ARTEN: WetterArt[] = ['klar', 'nebel', 'schneesturm', 'sandsturm'];
const licht = (tageszeit: Tageszeit, jahreszeit: Jahreszeit = 'sommer', wetter: WetterArt = 'klar', staerke = 0) => lichtFuer({ tageszeit, jahreszeit, wetter, staerke });
const hell = (c: Color) => c.r * 0.3 + c.g * 0.55 + c.b * 0.15;

describe('Licht', () => {
  it('lässt den Sommerabend bei klarem Himmel genau wie er war', () => {
    const l = licht('abend');
    expect(l.sonne.toArray()).toEqual(new Vector3(-0.82, 0.4, -0.34).normalize().toArray());
    expect([l.farbe.getHex(), l.himmel.getHex(), l.boden.getHex()]).toEqual([0xffa452, 0x7ea6f0, 0x8a5548]);
    expect([l.kraft, l.umgebung, l.gegen, l.belichtung, l.fenster, l.schatten, l.weich, l.glanz, l.lampen, l.dichte]).toEqual([6.2, 1.15, 0.5, 1.08, 0.9, 1, 1, 1, 0, 0]);
    expect(l.dunst.toArray()).toEqual([0.03, 0.032, 0.042]); expect(l.ferne.toArray()).toEqual([0.7, 0.42, 0.26]);
  });
  it('dreht die Schatten mit der Tageszeit', () => {
    expect(licht('morgen').sonne.x).toBeGreaterThan(0.5); expect(licht('abend').sonne.x).toBeLessThan(-0.5);
    expect(licht('mittag').sonne.y).toBeGreaterThan(0.85);
    for (const t of TAGE) for (const j of JAHRE) { const s = licht(t, j).sonne; expect(s.length()).toBeCloseTo(1); expect(s.y).toBeGreaterThan(0.33); }
  });
  it('stellt die Sonne im Winter tiefer', () => { for (const t of TAGE) expect(licht(t, 'winter').sonne.y).toBeLessThan(licht(t).sonne.y); });
  it('lässt nachts Fenster und Scheinwerfer leuchten', () => {
    expect(licht('nacht').fenster).toBeGreaterThan(licht('abend').fenster); expect(licht('nacht').lampen).toBe(1);
    const n = licht('nacht'); expect(hell(n.farbe) * n.kraft).toBeLessThan(hell(licht('abend').farbe) * licht('abend').kraft * 0.6);
  });
  it('blendet Wetter stetig ein, dreht nie die Schatten und verdeckt höchstens 45 %', () => {
    for (const w of ARTEN.slice(1)) for (const t of TAGE) {
      const klar = licht(t); expect(licht(t, 'sommer', w, 0)).toEqual(klar);
      let vor = klar;
      for (let k = 0.05; k <= 1.001; k += 0.05) {
        const l = licht(t, 'sommer', w, k);
        expect(l.sonne.toArray()).toEqual(klar.sonne.toArray()); expect(l.dichte).toBeGreaterThan(vor.dichte); expect(l.dichte).toBeLessThanOrEqual(0.45);
        expect(Math.abs(l.kraft - vor.kraft)).toBeLessThan(klar.kraft * 0.05); expect(l.farbe.toArray().every((v) => v >= 0)).toBe(true);
        vor = l;
      }
    }
    for (const w of Object.values(WETTER)) expect(w.dichte).toBeLessThanOrEqual(0.45);
  });
  it('hellt Aufgedecktes nur nachts auf', () => { for (const t of TAGE) expect(licht(t).nacht).toBe(t === 'nacht' ? 1 : 0); });
  it('kennt jede Tageszeit', () => expect(Object.keys(STIMMUNG).sort()).toEqual([...TAGE].sort()));
});

describe('Schatten', () => {
  // Nach einem Update von three.js könnte die Ersetzung ins Leere laufen, das Spiel wäre dann nur unbemerkt langsamer
  it('spart in Licht und Schatten die meisten Abfragen', () => expect(ShaderChunk.shadowmap_pars_fragment).toContain('if (shadow < 0.5 || shadow > 4.5)'));
});

describe('Glanz', () => {
  // Auch diese Ersetzung könnte nach einem Update von three.js ins Leere laufen
  it('rechnet den Sonnenglanz nach Rauheit', () => { expect(PHONG).toContain('* gwSchlick('); expect(PHONG).not.toMatch(/\+= irradiance \* BRDF_BlinnPhong/); });
});
