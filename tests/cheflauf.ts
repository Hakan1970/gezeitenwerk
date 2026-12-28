// Kommandanten messen: npx vite-node tests/cheflauf.ts <chef> [partien] [karte] [saat]. Der Kommandant spielt abwechselnd beide Seiten gegen die zwei anderen Völker ohne Kommandanten.
import { CHEFS } from '../src/shared/data';
import type { ChefId, FactionId, MapKind } from '../src/shared/types';
import { duel } from './duel';

const [, , id = 'thoma', n = '4', karte = 'paesse', saat = '301'] = process.argv, chef = id as ChefId, volk = CHEFS[chef].volk, eigen = CHEFS[chef].mit?.at(-1) ?? '';
let sieg = 0, nieder = 0, offen = 0, gebaut = 0; const zeiten: number[] = [];
for (const gegner of (['halmark', 'varnholt', 'thalvor'] as FactionId[]).filter((f) => f !== volk)) for (let i = 0; i < Number(n); i++) {
  const seite = i % 2, d = seite ? duel(gegner, volk, Number(saat) + i, 'normal', 2700, karte as MapKind, true, { enemyChef: chef }) : duel(volk, gegner, Number(saat) + i, 'normal', 2700, karte as MapKind, true, { chef });
  if (d.winner === null) offen++; else if (d.winner === seite) sieg++; else nieder++;
  gebaut += d.trained[seite as 0 | 1][eigen] ?? 0; zeiten.push(d.time / 60);
}
console.log(`${id} ${karte}: ${sieg}:${nieder}, offen ${offen}, ${eigen} je Partie ${(gebaut / zeiten.length).toFixed(1)}, Mitte ${zeiten.sort((a, b) => a - b)[zeiten.length >> 1]!.toFixed(1)} min`);
