import type { ChefId, Difficulty, FactionId, Jahreszeit, MapKind, Quality, Tageszeit, WetterArt } from '../shared/types';
import { CHEFS, chefsOf } from '../shared/data';
import { JAHRE, KARTEN, passend, ZEITEN, type Zufall } from './umwelt';

export interface Settings { volume: number; music: number; /** Erzähler, Figuren und Funksprüche */ voice: number; quality: Quality; speed: number; edge: boolean; difficulty: Difficulty; /** große Gefechtskarten */ big: boolean; coachDone: boolean; /** zuletzt gewählte Völker im Gefecht, immer verschieden */ player: FactionId; enemy: FactionId; /** je Volk zuletzt gewählter Kommandant, als eigener und als Gegner */ chefs: Record<FactionId, ChefId>; foeChefs: Record<FactionId, ChefId | Zufall>; /** zuletzt gewählter Kartentyp im Gefecht */ map: MapKind; /** Umwelt im Gefecht, „zufall“ würfelt beim Start */ tageszeit: Tageszeit | Zufall; jahreszeit: Jahreszeit | Zufall; wetter: WetterArt | Zufall }
const NATIONS: FactionId[] = ['halmark', 'varnholt', 'thalvor'];
/** Für jedes Volk ein Kommandant, der auch zu ihm gehört */
const jeVolk = <T extends string>(roh: unknown, sonst: (f: FactionId) => T): Record<FactionId, ChefId | T> => Object.fromEntries(NATIONS.map(f => {
  const c = roh && typeof roh === 'object' ? (roh as Record<string, unknown>)[f] : undefined;
  return [f, typeof c === 'string' && Object.hasOwn(CHEFS, c) && CHEFS[c as ChefId].volk === f ? c : sonst(f)];
})) as Record<FactionId, ChefId | T>;
const KEY = 'gezeitenwerk.v1';
const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const base: Settings = { volume: 0.6, music: 0.5, voice: 0.8, quality: coarse ? 'mittel' : 'hoch', speed: 1, edge: true, difficulty: 'leicht', big: true, coachDone: false, player: 'halmark', enemy: 'varnholt', chefs: jeVolk(null, f => chefsOf(f)[0]!), foeChefs: jeVolk(null, () => 'zufall'), map: 'paesse', tageszeit: 'abend', jahreszeit: 'zufall', wetter: 'zufall' };

function load(): Settings {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>;
    const player = NATIONS.find(f => f === r.player) ?? base.player;
    const map = KARTEN.find(m => m === r.map) ?? base.map, jahreszeit = JAHRE.find(j => j === r.jahreszeit) ?? 'zufall';
    return {
      volume: typeof r.volume === 'number' && r.volume >= 0 && r.volume <= 1 ? r.volume : base.volume,
      music: typeof r.music === 'number' && r.music >= 0 && r.music <= 1 ? r.music : base.music,
      voice: typeof r.voice === 'number' && r.voice >= 0 && r.voice <= 1 ? r.voice : base.voice,
      quality: r.quality && ['niedrig', 'mittel', 'hoch'].includes(r.quality) ? r.quality : base.quality,
      speed: r.speed && [1, 1.5, 2].includes(r.speed) ? r.speed : 1,
      edge: r.edge !== false,
      difficulty: r.difficulty && ['leicht', 'normal', 'schwer'].includes(r.difficulty) ? r.difficulty : 'leicht',
      coachDone: r.coachDone === true,
      player, enemy: NATIONS.find(f => f === r.enemy && f !== player) ?? NATIONS.find(f => f === base.enemy && f !== player) ?? 'halmark',
      chefs: jeVolk(r.chefs, f => chefsOf(f)[0]!), foeChefs: jeVolk(r.foeChefs, () => 'zufall'),
      big: r.big !== false,
      map, jahreszeit, tageszeit: ZEITEN.find(t => t === r.tageszeit) ?? (r.tageszeit === 'zufall' ? 'zufall' : base.tageszeit), wetter: passend(map, jahreszeit, r.wetter ?? 'zufall'),
    };
  } catch { return { ...base }; }
}
export const settings: Settings = load();
export function save(p: Partial<Settings>): void {
  Object.assign(settings, p);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* privater Modus */ }
}
