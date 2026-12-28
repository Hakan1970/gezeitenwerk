import { describe, expect, it } from 'vitest';
import { MOTOR, WAFFE } from '../src/render/sound';
import { dauer } from '../src/render/ton';
import EFFEKTE from '../src/render/ton/effekte.json';
import { JETS, UNITS } from '../src/shared/data';
import type { UnitKind } from '../src/shared/types';

const EINHEITEN = Object.keys(UNITS) as UnitKind[];

describe('Geräusche', () => {
  it('gibt jeder bewaffneten Einheit einen eigenen Schuss', () => {
    // Der Sprengkarren zündet sich selbst, der Knall kommt mit dem Einschlag; der Funkstoß des Rauschwagens entsteht ohne Aufnahme
    for (const k of EINHEITEN) if (UNITS[k].weapon && k !== 'sprenger' && k !== 'rausch') expect(WAFFE[k], k).toBeDefined();
    for (const w of Object.values(WAFFE)) { expect(w.g).toBeGreaterThan(0); for (const n of w.n) expect(EFFEKTE).toHaveProperty(n); }
  });
  it('lässt nichts, was fliegt, auf Ketten fahren', () => {
    for (const k of EINHEITEN) if (UNITS[k].armor === 'luft') expect(MOTOR[k], k).toMatch(/rotor|duese|propeller|drohne/); else expect(MOTOR[k] ?? 'ketten', k).toMatch(/raeder|ketten/);
    for (const k of Object.keys(JETS) as UnitKind[]) expect(MOTOR[k], k).toMatch(/duese|propeller/);
  });
  it('legt die Aufnahmen ohne Überlappung hintereinander', () => {
    let ende = 0;
    for (const [n, [von, laenge]] of Object.entries(EFFEKTE) as [string, [number, number]][]) { expect(von, n).toBeGreaterThanOrEqual(ende); expect(laenge, n).toBeGreaterThan(0.1); expect(laenge, n).toBeLessThan(9); ende = von + laenge; }
    expect(dauer('panzer1')).toBeCloseTo(EFFEKTE.panzer1[1]!);
  });
});
