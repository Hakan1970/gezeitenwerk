import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { BUILDINGS, isUnitKind } from '../src/shared/data';
import { breit, hoch, ueberstand } from '../src/render/massstab';
import type { BuildingKind, Kind } from '../src/shared/types';

const ORDNER = new URL('../src/render/modelle/', import.meta.url);
const modelle = readdirSync(ORDNER).filter((f) => f.endsWith('.bin')).map((f) => {
  const b = inflateSync(readFileSync(new URL(f, ORDNER))), k = JSON.parse(b.subarray(4, 4 + b.readUInt32LE(0)).toString()) as { art: string; mass: [number, number, number]; hoch: number };
  return { name: f.slice(0, -4), volk: f.split('_')[0]!, kind: f.slice(f.indexOf('_') + 1, -4) as Kind, ...k };
});
const von = (volk: string, kind: Kind) => modelle.find((m) => m.volk === volk && m.kind === kind)!;

describe('Größenverhältnisse', () => {
  it('lassen zwischen zwei Gebäuden die Gasse frei', () => {
    // Die Gasse ist 2 m breit, jede Seite darf davon höchstens ihre Hälfte bedecken, ausgenommen die flachen Rampen der Werke
    for (const m of modelle) if (!isUnitKind(m.kind) && m.kind in BUILDINGS) {
      const weit = Math.max(ueberstand(m.kind as BuildingKind, m.mass[0]), ueberstand(m.kind as BuildingKind, m.mass[2]));
      expect(weit, m.name).toBeLessThan(m.kind === 'fabrik' || m.kind === 'flugplatz' ? 1.25 : 1);
    }
  });
  it('machen Menschen kleiner als Fahrzeuge und Fahrzeuge kleiner als Häuser', () => {
    for (const volk of ['halmark', 'varnholt', 'thalvor']) {
      const mann = von(volk, 'schuetzen'), panzer = von(volk, 'panzer'), kaserne = von(volk, 'kaserne'), zentrale = von(volk, 'kommando');
      const lang = panzer.mass[2] * breit('panzer'), gross = mann.hoch * breit('schuetzen');
      expect(lang / gross).toBeGreaterThan(2.7);
      expect((Math.max(kaserne.mass[0], kaserne.mass[2]) * breit('kaserne')) / lang).toBeGreaterThan(1.45);
      expect((Math.max(zentrale.mass[0], zentrale.mass[2]) * breit('kommando')) / lang).toBeGreaterThan(2.4);
      expect((kaserne.hoch * hoch('kaserne')) / gross).toBeGreaterThan(2.4);
    }
  });
});
