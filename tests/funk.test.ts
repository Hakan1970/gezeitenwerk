import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { FACTIONS, UNITS } from '../src/shared/data';
import type { FactionId } from '../src/shared/types';
import { spruch } from '../src/render/ton';

/** Für sie fehlen noch eigene Aufnahmen: Sie leihen sich Sprüche (LEIHE in ton.ts). Wer sie aufnimmt, streicht sie hier. */
const GELIEHEN = ['elite', 'lkw'];
const liste = (v: FactionId): Record<string, [number, number]> => JSON.parse(readFileSync(new URL(`../src/render/ton/stimmen-${v}.json`, import.meta.url), 'utf8'));

describe('Funksprüche', () => {
  it.each(Object.keys(FACTIONS) as FactionId[])('%s: jede Einheit und jede Lage hat eigene Sprüche', v => {
    const da = new Set(Object.keys(liste(v)).map(k => k.replace(/\d+$/, '')));
    const soll = FACTIONS[v].units.flatMap(k => [`${k}_wahl`, `${k}_los`, ...(UNITS[k].weapon && k !== 'pioniere' ? [`${k}_feuer`] : [])]);
    soll.push('laster_salz', 'laster_beschuss', 'bauwagen_bau', 'bauwagen_werkzeug', 'werkstatt_werkzeug', 'sanitaeter_werkzeug', 'pioniere_werkzeug', 'pioniere_bergen', 'pioniere_erobern');
    for (const l of ['fertig', 'forschung', 'einheit', 'angriff', 'basis', 'verloren', 'erobert', 'weg', 'sieg', 'niederlage']) soll.push(`lage_${l}`);
    expect(soll.filter(k => !da.has(GELIEHEN.includes(k.split('_')[0]!) ? spruch(v, k) : k))).toEqual([]);
  });
  it.each(Object.keys(FACTIONS) as FactionId[])('%s: Sprüche sind kurz und überlappen nicht', v => {
    let ende = 0;
    for (const [k, [von, dauer]] of Object.entries(liste(v))) { expect(von, k).toBeGreaterThanOrEqual(ende); expect(dauer, k).toBeGreaterThan(0.4); expect(dauer, k).toBeLessThan(4.5); ende = von + dauer; }
  });
});
