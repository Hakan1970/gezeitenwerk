import type { Difficulty, FactionId, MapKind, Quality } from '../shared/types';

export interface Settings { volume: number; music: number; quality: Quality; speed: number; edge: boolean; difficulty: Difficulty; /** große Gefechtskarten */ big: boolean; coachDone: boolean; /** zuletzt gewählte Völker im Gefecht, immer verschieden */ player: FactionId; enemy: FactionId; /** zuletzt gewählter Kartentyp im Gefecht */ map: MapKind }
const NATIONS: FactionId[] = ['halmark', 'varnholt', 'thalvor'];
const KEY = 'gezeitenwerk.v1';
const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const base: Settings = { volume: 0.6, music: 0.5, quality: coarse ? 'mittel' : 'hoch', speed: 1, edge: true, difficulty: 'leicht', big: true, coachDone: false, player: 'halmark', enemy: 'varnholt', map: 'paesse' };

function load(): Settings {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    const player = NATIONS.find(f => f === r.player) ?? base.player;
    return {
      volume: typeof r.volume === 'number' && r.volume >= 0 && r.volume <= 1 ? r.volume : base.volume,
      music: typeof r.music === 'number' && r.music >= 0 && r.music <= 1 ? r.music : base.music,
      quality: r.quality && ['niedrig', 'mittel', 'hoch'].includes(r.quality) ? r.quality : base.quality,
      speed: r.speed && [1, 1.5, 2].includes(r.speed) ? r.speed : 1,
      edge: r.edge !== false,
      difficulty: r.difficulty && ['leicht', 'normal', 'schwer'].includes(r.difficulty) ? r.difficulty : 'leicht',
      coachDone: r.coachDone === true,
      player, enemy: NATIONS.find(f => f === r.enemy && f !== player) ?? NATIONS.find(f => f === base.enemy && f !== player) ?? 'halmark',
      big: r.big !== false,
      map: (['paesse', 'pfanne', 'schlucht'] as const).find(m => m === r.map) ?? 'paesse',
    };
  } catch { return { ...base }; }
}
export const settings: Settings = load();
export function save(p: Partial<Settings>): void {
  Object.assign(settings, p);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* privater Modus */ }
}
