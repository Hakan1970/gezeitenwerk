import type { Game, NewGameOptions } from '../shared/types';
import { World } from './world';

export { snapBuild } from './world';

export function createGame(opts: NewGameOptions): Game {
  return new World(opts);
}
