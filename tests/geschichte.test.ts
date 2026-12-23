import { describe, expect, it } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { sprechtexte } from '../src/campaign/sprechtext';

const ordner = new URL('../src/render/ton/geschichte/', import.meta.url);
const liste: Record<string, Record<string, [number, number, number]>> = JSON.parse(readFileSync(new URL('geschichte.json', ordner), 'utf8'));
const zeilen = sprechtexte();

// Fehlt hier etwas, wurde ein Text geändert oder neu geschrieben: tools/ton/geschichte.py nennt, was noch aufzunehmen ist
describe('Gesprochene Geschichte', () => {
  it('jeder Satz hat eine Aufnahme im Paket seiner Mission', () => {
    expect(zeilen.filter(z => !liste[z.paket]?.[z.id]).map(z => `${z.paket}, ${z.sprecher}: ${z.text}`)).toEqual([]);
  });
  it('in Zwischensequenzen ist jeder Satz fertig, bevor der nächste beginnt', () => {
    expect(zeilen.filter(z => z.platz && (liste[z.paket]?.[z.id]?.[2] ?? 0) > z.platz).map(z => `${z.paket}: ${liste[z.paket]![z.id]![2]} s in ${z.platz} s: ${z.text}`)).toEqual([]);
  });
  it('die Pakete sind vollständig, und nichts Überholtes liegt noch darin', () => {
    for (const [paket, l] of Object.entries(liste)) {
      const soll = new Set(zeilen.filter(z => z.paket === paket).map(z => z.id));
      expect(Object.keys(l).filter(id => !soll.has(id)), paket).toEqual([]);
      const ende = Math.max(...Object.values(l).map(([von, lang]) => von + lang));
      expect(statSync(new URL(`${paket}.bin`, ordner)).size, paket).toBe(ende);
      for (const [id, [, , dauer]] of Object.entries(l)) expect(dauer, `${paket} ${id}`).toBeGreaterThan(0.2);
    }
  });
});
