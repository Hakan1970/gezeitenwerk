import * as THREE from 'three';
import type { GameMap, GameState } from '../shared/types';
import type { Shared } from './materials';

/** Neutrale Häuser und alles, was zum Ort gehört */
export class Stadt {
  readonly group = new THREE.Group();
  constructor(_map: GameMap, _sh: Shared, _state: GameState) {}
  draw(_state: GameState, _dt: number, _time: number, _vx0: number, _vx1: number, _vz0: number, _vz1: number): void {}
  dispose(): void {}
}
