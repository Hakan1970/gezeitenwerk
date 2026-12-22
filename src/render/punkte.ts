import * as THREE from 'three';
import type { GameMap, GameState } from '../shared/types';
import type { Army } from './army';
import type { Decals, Effects } from './fx';
import type { Shared } from './materials';

/** Umkämpfte Rohstoffpunkte: Oase, Grube, Frachtlager */
export class Punkte {
  readonly group = new THREE.Group();
  constructor(_map: GameMap, _sh: Shared, _state: GameState, _army: Army, _dec: Decals, _fx: Effects) {}
  draw(_state: GameState, _dt: number, _time: number, _vx0: number, _vx1: number, _vz0: number, _vz1: number): void {}
  dispose(): void {}
}
