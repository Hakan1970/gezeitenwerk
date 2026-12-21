import { CHAPTERS, MISSIONS, missionById, type ChapterDef } from '../campaign/missions';
import type { MissionDef } from '../campaign/types';
import type { MissionState } from '../shared/types';
import { mmss } from './dom';

/** Kampagnenfortschritt, getrennt von den Spielständen. Einmal verdiente Auszeichnungen bleiben. */
export interface Medals { done: boolean; extra: boolean; par: boolean; /** beste Zeit in Sekunden */ best: number }
interface Progress { missions: Record<string, Medals>; intros: string[] }
const KEY = 'gezeitenwerk.kampagne.v1';

function load(): Progress {
  const p: Progress = { missions: {}, intros: [] };
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Progress>;
    for (const [id, m] of Object.entries(r.missions ?? {})) if (m?.done === true) p.missions[id] = { done: true, extra: m.extra === true, par: m.par === true, best: Number(m.best) || 0 };
    if (Array.isArray(r.intros)) p.intros = r.intros.filter(x => typeof x === 'string');
  } catch { /* privater Modus oder kaputter Eintrag */ }
  return p;
}
let progress = load();
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(progress)); } catch { /* gilt dann nur für diesen Besuch */ } };

export const medals = (id: string): Medals | undefined => progress.missions[id];
export const anyProgress = (): boolean => Object.keys(progress.missions).length > 0;
export type MissionLock = 'gesperrt' | 'offen' | 'geschafft';
export function lockOf(id: string): MissionLock {
  if (progress.missions[id]) return 'geschafft';
  const i = MISSIONS.findIndex(m => m.id === id);
  return i === 0 || progress.missions[MISSIONS[i - 1]!.id] ? 'offen' : 'gesperrt';
}
/** erste noch offene Mission, sonst die letzte */
export const currentMission = (): MissionDef => MISSIONS.find(m => lockOf(m.id) === 'offen') ?? MISSIONS[MISSIONS.length - 1]!;
export const chapterOf = (id: string): ChapterDef => CHAPTERS.find(c => c.missions.some(m => m.id === id)) ?? CHAPTERS[0]!;
export const hasExtras = (m: MissionDef): boolean => m.objectives.some(o => o.optional);

export const introSeen = (chapter: string): boolean => progress.intros.includes(chapter);
export function sawIntro(chapter: string): void { if (!introSeen(chapter)) { progress.intros.push(chapter); store(); } }
export function resetProgress(): void { progress = { missions: {}, intros: [] }; store(); }

/** Sieg eintragen; liefert die Auszeichnungen dieser Partie */
export function recordWin(id: string, time: number, state: MissionState | null): Medals {
  const def = missionById(id)!, extras = def.objectives.filter(o => o.optional);
  const now: Medals = {
    done: true, par: time <= def.par, best: time,
    extra: extras.length > 0 && extras.every(o => state?.objectives.find(x => x.id === o.id)?.status === 'erfuellt'),
  };
  const old = progress.missions[id];
  progress.missions[id] = old ? { done: true, extra: old.extra || now.extra, par: old.par || now.par, best: old.best ? Math.min(old.best, time) : time } : now;
  store();
  return now;
}
/** Beschriftete Auszeichnungen einer Mission */
export const medalList = (m: MissionDef, got: Medals | undefined): { icon: 'ziel' | 'neben' | 'uhr'; text: string; on: boolean }[] => [
  { icon: 'ziel', text: 'Geschafft', on: !!got?.done },
  ...(hasExtras(m) ? [{ icon: 'neben' as const, text: 'Alle Nebenziele', on: !!got?.extra }] : []),
  { icon: 'uhr', text: `In ${mmss(m.par)}`, on: !!got?.par },
];
