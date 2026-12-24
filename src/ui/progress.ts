import { ALLE, BEWEISE, CHAPTERS, FINALE, GENERALE, MISSIONS, missionById, type ChapterDef } from '../campaign/missions';
import { EPILOG } from '../campaign/epilog';
import type { MissionDef } from '../campaign/types';
import type { MissionState } from '../shared/types';
import { mmss } from './dom';

/** Kampagnenfortschritt, getrennt von den Spielständen. Einmal verdiente Auszeichnungen bleiben. */
export interface Medals { done: boolean; extra: boolean; par: boolean; /** beste Zeit in Sekunden */ best: number }
interface Progress { missions: Record<string, Medals>; intros: string[]; /** Id der zuletzt gespielten Kampagne */ last: string | null; /** Ergebnisse je Mission, die spätere Missionen kennen sollen; gilt der letzte Sieg */ merke: Record<string, string[]> }
const KEY = 'gezeitenwerk.kampagne.v2';
// Der Fortschritt der alten, durchgehenden Kampagne passt zu keiner der neuen Missionen
try { localStorage.removeItem('gezeitenwerk.kampagne.v1'); } catch { /* privater Modus */ }

function load(): Progress {
  const p: Progress = { missions: {}, intros: [], last: null, merke: {} };
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Progress>;
    for (const [id, m] of Object.entries(r.missions ?? {})) if (m?.done === true) p.missions[id] = { done: true, extra: m.extra === true, par: m.par === true, best: Number(m.best) || 0 };
    for (const [id, l] of Object.entries(r.merke ?? {})) if (Array.isArray(l)) p.merke[id] = l.filter(x => typeof x === 'string');
    if (Array.isArray(r.intros)) p.intros = r.intros.filter(x => typeof x === 'string');
    if (ALLE.some(c => c.id === r.last)) p.last = r.last!;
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
  const c = chapterOf(id), ms = c.missions, i = ms.findIndex(m => m.id === id);
  if (c === FINALE && !finaleOffen()) return 'gesperrt';
  return i <= 0 || progress.missions[ms[i - 1]!.id] ? 'offen' : 'gesperrt';
}
export const doneIn = (c: ChapterDef): number => c.missions.filter(m => progress.missions[m.id]).length;
export const finished = (c: ChapterDef): boolean => c.missions.length > 0 && doneIn(c) === c.missions.length;
/** alle drei Hauptkampagnen durchgespielt: Die gemeinsame Schlussszene ist frei */
export const allesGeschafft = (): boolean => CHAPTERS.every(finished);
/** Geschichten der Kommandanten, deren Beweisstück gefunden ist */
export const beweise = (): ChapterDef[] => GENERALE.filter(finished);
/** alle Beweisstücke gefunden: Die geheime letzte Mission ist frei */
export const finaleOffen = (): boolean => beweise().length >= BEWEISE;
/** zuletzt gespielte Kampagne, sonst die erste */
export const lastChapter = (): ChapterDef => ALLE.find(c => c.id === progress.last) ?? CHAPTERS[0]!;
/** merkt sich die Kampagne, zu der diese Mission gehört */
export function playing(id: string): void { if (id === EPILOG.id) return; const c = chapterOf(id).id; if (progress.last !== c) { progress.last = c; store(); } }
/** erste noch offene Mission der Kampagne, sonst ihre letzte */
export const currentMission = (c: ChapterDef = lastChapter()): MissionDef => c.missions.find(m => lockOf(m.id) === 'offen') ?? c.missions[c.missions.length - 1] ?? MISSIONS[0]!;
export const chapterOf = (id: string): ChapterDef => ALLE.find(c => c.missions.some(m => m.id === id)) ?? CHAPTERS[0]!;
export const hasExtras = (m: MissionDef): boolean => m.objectives.some(o => o.optional);

export const introSeen = (chapter: string): boolean => progress.intros.includes(chapter);
export function sawIntro(chapter: string): void { if (!introSeen(chapter)) { progress.intros.push(chapter); store(); } }
export function resetProgress(): void { progress = { missions: {}, intros: [], last: null, merke: {} }; store(); }

/** Was frühere Missionen derselben Kampagne hinterlassen haben */
export function folgenVor(id: string): string[] {
  const ms = chapterOf(id).missions;
  return [...new Set(ms.slice(0, Math.max(0, ms.findIndex(m => m.id === id))).flatMap(m => progress.merke[m.id] ?? []))];
}

/** Sieg eintragen; liefert die Auszeichnungen dieser Partie */
export function recordWin(id: string, time: number, state: MissionState | null): Medals {
  const def = missionById(id)!, extras = def.objectives.filter(o => o.optional);
  const now: Medals = {
    done: true, par: time <= def.par, best: time,
    extra: extras.length > 0 && extras.every(o => state?.objectives.find(x => x.id === o.id)?.status === 'erfuellt'),
  };
  const old = progress.missions[id];
  progress.missions[id] = old ? { done: true, extra: old.extra || now.extra, par: old.par || now.par, best: old.best ? Math.min(old.best, time) : time } : now;
  progress.merke[id] = [...(state?.merke ?? [])];
  store();
  return now;
}
/** Beschriftete Auszeichnungen einer Mission */
export const medalList = (m: MissionDef, got: Medals | undefined): { icon: 'ziel' | 'neben' | 'uhr'; text: string; on: boolean }[] => [
  { icon: 'ziel', text: 'Geschafft', on: !!got?.done },
  ...(hasExtras(m) ? [{ icon: 'neben' as const, text: 'Alle Nebenziele', on: !!got?.extra }] : []),
  { icon: 'uhr', text: `In ${mmss(m.par)}`, on: !!got?.par },
];
