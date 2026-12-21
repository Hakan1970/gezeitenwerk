import type { Difficulty, FactionId, Quality } from '../shared/types';

export interface Settings { volume: number; quality: Quality; speed: number; edge: boolean; difficulty: Difficulty; coachDone: boolean; /** zuletzt gewählter Gegner im Gefecht */ enemy: FactionId }
const KEY = 'gezeitenwerk.v1';
const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const base: Settings = { volume: 0.6, quality: coarse ? 'mittel' : 'hoch', speed: 1, edge: true, difficulty: 'leicht', coachDone: false, enemy: 'rostbund' };

function load(): Settings {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    return {
      volume: typeof r.volume === 'number' && r.volume >= 0 && r.volume <= 1 ? r.volume : base.volume,
      quality: r.quality && ['niedrig', 'mittel', 'hoch'].includes(r.quality) ? r.quality : base.quality,
      speed: r.speed && [1, 1.5, 2].includes(r.speed) ? r.speed : 1,
      edge: r.edge !== false,
      difficulty: r.difficulty && ['leicht', 'normal', 'schwer'].includes(r.difficulty) ? r.difficulty : 'leicht',
      coachDone: r.coachDone === true,
      enemy: r.enemy === 'tiefenchor' ? r.enemy : 'rostbund',
    };
  } catch { return { ...base }; }
}
export const settings: Settings = load();
export function save(p: Partial<Settings>): void {
  Object.assign(settings, p);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* privater Modus */ }
}
