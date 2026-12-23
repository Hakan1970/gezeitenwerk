/** Computer gegen Computer auf einer Karte je Paarung; liefert Prüfsummen. Läuft in Node und in jedem Browser, siehe e2e/gleichlauf.mjs. */
import { TICK } from '../src/shared/data';
import type { FactionId, MapKind, NewGameOptions, WetterArt } from '../src/shared/types';
import { Computer } from '../src/sim/ai';
import { makeRng } from '../src/sim/rng';
import { World } from '../src/sim/world';

const PARTIEN: [FactionId, FactionId, MapKind, WetterArt, number][] = [
  ['halmark', 'varnholt', 'paesse', 'klar', 3], ['thalvor', 'halmark', 'oase', 'sandsturm', 5], ['varnholt', 'thalvor', 'hochgebirge', 'schneesturm', 8],
  ['thalvor', 'varnholt', 'stadt', 'nebel', 13], ['halmark', 'thalvor', 'revier', 'klar', 21], ['varnholt', 'halmark', 'schlucht', 'klar', 34], ['thalvor', 'halmark', 'pfanne', 'klar', 55],
];
export function partien(minuten: number, anzahl = PARTIEN.length): string[] {
  return PARTIEN.slice(0, anzahl).map(([player, enemy, map, wetter, seed], i) => {
    const opts: NewGameOptions = { seed, difficulty: 'normal', duell: true, player, enemy, map, wetter, big: i % 2 === 0, jahreszeit: 'herbst', tageszeit: 'mittag' };
    const w = new World(opts), ki = ([0, 1] as const).map((s) => new Computer(w, s, 'schwer', makeRng(seed * 7 + s)));
    const summen: number[] = [];
    for (let t = 0; t < (minuten * 60) / TICK && w.state.winner === null; t++) {
      if (t % 1200 === 0) summen.push(w.pruefsumme());
      for (const k of ki) k.step();
      w.step(); if (t % 200 === 0) w.drainEvents();
    }
    summen.push(w.pruefsumme());
    return `${map} ${player}-${enemy}: ${summen.map((s) => s.toString(16)).join(' ')}`;
  });
}
