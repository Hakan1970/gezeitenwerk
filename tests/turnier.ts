/**
 * Turnier Computer gegen Computer, um die Völker auszubalancieren. Kein Teil der Testsuite.
 *   npx vite-node tests/turnier.ts <Volk A> <Volk B> [Karten = 12] [Stufe = normal] [erste Karte = 1] [Gelände = paesse] [Wetter = klar] [Tageszeit = abend]
 * Die Jahreszeit richtet sich nach dem Wetter. Jede Karte wird mit getauschten Seiten zweimal gespielt.
 */
import { BUILDINGS, defOf, FACTIONS, JAHRESZEITEN, UNITS, wetterFuer } from '../src/shared/data';
import type { Difficulty, FactionId, Jahreszeit, MapKind, Tageszeit, Kind, WetterArt } from '../src/shared/types';
import { duel } from './duel';

const [a, b, maps = '12', level = 'normal', first = '1', land = 'paesse', wetter = 'klar', tageszeit = 'abend'] = process.argv.slice(process.argv.findIndex((x) => x in FACTIONS)) as [FactionId, FactionId, string?, Difficulty?, string?, MapKind?, WetterArt?, Tageszeit?];
const jahreszeit = (Object.keys(JAHRESZEITEN) as Jahreszeit[]).find((z) => wetterFuer(land, z).includes(wetter));
if (!jahreszeit) throw new Error(`${wetter} gibt es auf ${land} nicht`);
const wins = { a: 0, b: 0, offen: 0, links: 0 }, times: number[] = [], sum: [Record<string, number>, Record<string, number>] = [{}, {}], powers: Record<string, number> = {}, halten = [0, 0], orte = { wechsel: 0, haeuser: 0, ruinen: 0 }, bau: [Record<string, number>, Record<string, number>] = [{}, {}], salz = [0, 0];
for (let seed = +first; seed < +first + +maps; seed++) for (const swap of [false, true]) {
  const d = swap ? duel(b, a, seed, level, 2700, land, true, { wetter, jahreszeit, tageszeit }) : duel(a, b, seed, level, 2700, land, true, { wetter, jahreszeit, tageszeit }), won = d.winner === null ? 'offen' : (d.winner === 0) !== swap ? 'a' : 'b';
  wins[won]++; if (d.winner === 0) wins.links++;
  times.push(d.time / 60);
  d.trained.forEach((t, s) => { for (const k in t) { const o = sum[swap ? 1 - s : s]!; o[k] = (o[k] ?? 0) + t[k]!; } });
  d.gebaut.forEach((t, s) => { for (const k in t) { const o = bau[swap ? 1 - s : s]!; o[k] = (o[k] ?? 0) + t[k]!; } salz[swap ? 1 - s : s]! += d.salz[s]! / d.time * 60; });
  halten[swap ? 1 : 0]! += d.punkte[0] / d.time; halten[swap ? 0 : 1]! += d.punkte[1] / d.time;
  orte.wechsel += d.wechsel; orte.haeuser += (d.haeuser[0] + d.haeuser[1]) / d.time; orte.ruinen += d.ruinen;
  for (const k in d.powers) powers[k] = (powers[k] ?? 0) + d.powers[k]!;
}
times.sort((x, y) => x - y);
const n = times.length, avg = (o: Record<string, number>): string => Object.entries(o).filter(([k]) => k in UNITS || k in BUILDINGS).sort().map(([k, v]) => `${defOf(k as Kind).name} ${(v / n).toFixed(1)}`).join(', ');
console.log(`${a} ${wins.a} : ${wins.b} ${b}, offen ${wins.offen}, links gewinnt ${wins.links}/${n} | Minuten min ${times[0]!.toFixed(1)}, Viertel ${times[n >> 2]!.toFixed(1)}, Mitte ${times[n >> 1]!.toFixed(1)}, Dreiviertel ${times[(n * 3) >> 2]!.toFixed(1)}, max ${times[n - 1]!.toFixed(1)}`);
console.log(`  ${a}: ${avg(sum[0])}\n  ${b}: ${avg(sum[1])}\n  Fähigkeiten je Partie: ${Object.entries(powers).map(([k, v]) => `${k} ${(v / n).toFixed(1)}`).join(', ')}`);
console.log(`  Gebäude ${a}: ${avg(bau[0])}\n  Gebäude ${b}: ${avg(bau[1])}\n  Salz je Minute ${(salz[0]! / n).toFixed(0)} : ${(salz[1]! / n).toFixed(0)}`);
if (orte.wechsel) console.log(`  Punkte im Schnitt gehalten ${(halten[0]! / n).toFixed(2)} : ${(halten[1]! / n).toFixed(2)}, je Partie ${(orte.wechsel / n).toFixed(1)} Einnahmen, ${(orte.haeuser / n).toFixed(2)} besetzte Häuser im Schnitt, ${(orte.ruinen / n).toFixed(1)} Ruinen`);
