/**
 * Turnier Computer gegen Computer, um die Völker auszubalancieren. Kein Teil der Testsuite.
 *   npx vite-node tests/turnier.ts <Volk A> <Volk B> [Karten = 12] [Stufe = normal] [erste Karte = 1] [Gelände = paesse]
 * Jede Karte wird mit getauschten Seiten zweimal gespielt.
 */
import { FACTIONS, UNITS } from '../src/shared/data';
import type { Difficulty, FactionId, MapKind, UnitKind } from '../src/shared/types';
import { duel } from './duel';

const [a, b, maps = '12', level = 'normal', first = '1', land = 'paesse'] = process.argv.slice(process.argv.findIndex((x) => x in FACTIONS)) as [FactionId, FactionId, string?, Difficulty?, string?, MapKind?];
const wins = { a: 0, b: 0, offen: 0, links: 0 }, times: number[] = [], sum: [Record<string, number>, Record<string, number>] = [{}, {}], powers: Record<string, number> = {};
for (let seed = +first; seed < +first + +maps; seed++) for (const swap of [false, true]) {
  const d = swap ? duel(b, a, seed, level, 2700, land) : duel(a, b, seed, level, 2700, land), won = d.winner === null ? 'offen' : (d.winner === 0) !== swap ? 'a' : 'b';
  wins[won]++; if (d.winner === 0) wins.links++;
  times.push(d.time / 60);
  d.trained.forEach((t, s) => { for (const k in t) { const o = sum[swap ? 1 - s : s]!; o[k] = (o[k] ?? 0) + t[k]!; } });
  for (const k in d.powers) powers[k] = (powers[k] ?? 0) + d.powers[k]!;
}
times.sort((x, y) => x - y);
const n = times.length, avg = (o: Record<string, number>): string => Object.entries(o).filter(([k]) => k in UNITS).sort().map(([k, v]) => `${UNITS[k as UnitKind].name} ${(v / n).toFixed(1)}`).join(', ');
console.log(`${a} ${wins.a} : ${wins.b} ${b}, offen ${wins.offen}, links gewinnt ${wins.links}/${n} | Minuten min ${times[0]!.toFixed(1)}, Viertel ${times[n >> 2]!.toFixed(1)}, Mitte ${times[n >> 1]!.toFixed(1)}, Dreiviertel ${times[(n * 3) >> 2]!.toFixed(1)}, max ${times[n - 1]!.toFixed(1)}`);
console.log(`  ${a}: ${avg(sum[0])}\n  ${b}: ${avg(sum[1])}\n  Fähigkeiten je Partie: ${Object.entries(powers).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(', ')}`);
