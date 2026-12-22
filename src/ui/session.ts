import type { UI } from '../shared/types';
import type { Mode, SaveRecord, Slot } from './saves';

/** Was eine laufende Partie über den Vertrag UIContext hinaus vom Bildschirmfluss braucht */
export interface Session {
  mode: Mode;
  /** false, wenn der Speicher fehlt oder voll ist */
  save(s: Slot): boolean;
  load(r: SaveRecord, s: Slot): void;
  /** direkt zur nächsten Mission bzw. zum Ausgang der Kampagne */
  mission(id: string): void;
  outro(chapter: string): void;
}
export interface GameUI extends UI {
  /** Zurück-Taste: true, wenn die Partie sie selbst verbraucht hat (Pause öffnen) */
  back(): boolean;
  notify(text: string): void;
}
