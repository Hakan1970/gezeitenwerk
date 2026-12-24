import type { DuellGame, Game, NewGameOptions, SaveGame } from '../shared/types';
import { SAVE_VERSION } from '../shared/data';
import { World } from './world';

export { snapBuild } from './world';

/** Längste Partie, die wir noch nachrechnen: zwölf Stunden */
const MAX_TICKS = 20 * 3600 * 12;

export function createGame(opts: NewGameOptions): Game {
  return new World(opts.mission === undefined ? opts : { ...opts, zuschlag: true });
}

export const createDuell = (opts: NewGameOptions): DuellGame => new World({ ...opts, duell: true, mission: undefined });

/** Spielstand nachrechnen; null bei falscher Version oder kaputten Daten */
export function loadGame(save: SaveGame): Game | null {
  try {
    if (save.version !== SAVE_VERSION || !Array.isArray(save.log)) return null;
    if (!Number.isInteger(save.tick) || save.tick < 0 || save.tick > MAX_TICKS) return null;
    if (!Number.isFinite(save.opts.seed) || !['leicht', 'normal', 'schwer'].includes(save.opts.difficulty)) return null;
    const w = new World(structuredClone(save.opts));
    let i = 0;
    for (;;) {
      const now = w.state.tick;
      for (; i < save.log.length && save.log[i]!.tick === now; i++) {
        const { side, cmd } = save.log[i]!;
        // Protokolliert wird nur, was geklappt hat. Klappt es jetzt nicht, passt der Stand nicht zum Spiel.
        if ((side !== 0 && !save.opts.duell) || !w.command(side, cmd).ok) return null;
      }
      if (now >= save.tick) break;
      w.step();
      if (w.state.tick === now) return null; // schon entschieden, bevor der Stand erreicht ist
    }
    if (i !== save.log.length) return null;
    w.drainEvents();
    return w;
  } catch {
    return null;
  }
}
