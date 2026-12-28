import type { Gleichtakt } from '../netz/gleichtakt';
import type { Sitzung } from '../netz/sitzung';
import type { UI } from '../shared/types';
import type { Checkpoint, CheckpointRecord } from './checkpoints';
import type { Mode, SaveRecord, Slot } from './saves';

/** Was eine laufende Partie über den Vertrag UIContext hinaus vom Bildschirmfluss braucht */
export interface Session {
  mode: Mode | 'duell';
  /** nur im Mehrspieler */
  duell?: { sitzung: Sitzung; takt: Gleichtakt; /** zurück in den Raum, eine laufende Partie gilt als aufgegeben */ raus(): void };
  /** false, wenn der Speicher fehlt oder voll ist */
  save(s: Slot): boolean;
  /** true, solange ein automatischer Stand einer anderen Partie Vorrang hat und diese hier nicht gesichert wird */
  fremd?(): boolean;
  load(r: SaveRecord, s: Slot): void;
  /** Checkpoints dieser Mission auf derselben Schwierigkeit; null ohne */
  checkpoints(): CheckpointRecord | null;
  /** ab diesem Checkpoint weiterspielen */
  ab(r: CheckpointRecord, p: Checkpoint): void;
  /** direkt zur nächsten Mission bzw. zum Ausgang der Kampagne */
  mission(id: string): void;
  outro(chapter: string): void;
}
export interface GameUI extends UI {
  /** Zurück-Taste: true, wenn die Partie sie selbst verbraucht hat (Pause öffnen) */
  back(): boolean;
  notify(text: string, kind?: 'info' | 'warn'): void;
}
