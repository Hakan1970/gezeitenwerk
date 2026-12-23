import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as M from '../src/shared/mathe';

describe('Rechnen ohne Unterschiede zwischen Browsern', () => {
  it('Simulation benutzt keine Funktion, deren letzte Stelle vom Browser abhängt', () => {
    const verboten = /\bMath\.(?!abs|ceil|floor|imul|max|min|PI|round|sign|sqrt|SQRT1_2|SQRT2|trunc|fround)\w+|\*\*|\bDate\.now|\bperformance\.|localeCompare|toLocale|\bIntl\./;
    for (const dir of ['src/sim', 'src/shared', 'src/campaign']) for (const f of readdirSync(dir)) {
      const zeilen = readFileSync(`${dir}/${f}`, 'utf8').split('\n');
      zeilen.forEach((z, i) => { if (!/^\s*(\/?\*\*?|\/\/)/.test(z)) expect(verboten.test(z.replace(/\/\*\*/g, '')), `${dir}/${f}:${i + 1} ${z.trim().slice(0, 120)}`).toBe(false); });
      if (!f.startsWith('mathe')) expect(zeilen.some((z) => /Math\.random/.test(z)), f).toBe(false);
    }
  });
  it('eigene Funktionen sind genau', () => {
    for (let i = -4000; i < 4000; i++) {
      const x = i * 0.0137, y = Math.cos(i) * 3;
      expect(M.sin(x)).toBeCloseTo(Math.sin(x), 13); expect(M.cos(x)).toBeCloseTo(Math.cos(x), 13);
      expect(M.atan2(y, x)).toBeCloseTo(Math.atan2(y, x), 13); expect(M.tanh(y)).toBeCloseTo(Math.tanh(y), 13); expect(M.hypot(x, y)).toBeCloseTo(Math.hypot(x, y), 12);
    }
    for (const [y, x] of [[0, 0], [-0, 0], [0, -1], [-0, -1], [1, 0], [-1, 0], [0, 1]] as const) expect(M.atan2(y, x)).toBe(Math.atan2(y, x));
  });
});
