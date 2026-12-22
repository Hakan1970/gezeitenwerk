/**
 * Beschreibung einer Mission als reine Daten. Die Simulation führt sie aus (src/sim/mission.ts),
 * die Bedienung zeigt Briefing und Karte daraus an. Kein DOM, kein three.js.
 */
import type { BuildingKind, Difficulty, FactionId, Kind, Side, SpeakerId, UnitKind } from '../shared/types';

/**
 * Ort in Kartenachsen: u läuft von der Basis des Menschen (-69) zur Basis des Gegners (+69),
 * v quer dazu, [0, 0] ist die Kartenmitte. Die Simulation rückt den Ort auf die nächste freie Stelle.
 */
export type Spot = [u: number, v: number];

export type Condition =
  /** Sekunden seit Missionsbeginn */
  | { type: 'time'; at: number }
  /** Sekunden seit ein Auslöser gefeuert hat */
  | { type: 'after'; trigger: string; seconds: number }
  | { type: 'objective'; id: string; status: 'erfuellt' | 'gescheitert' }
  /** vom Menschen insgesamt abgeliefertes Salz */
  | { type: 'mined'; amount: number }
  /** so viele fertige Einheiten oder Gebäude dieser Art besitzt die Seite (sonst 0) gerade; mit at und r zählen nur die in diesem Gebiet */
  | { type: 'have'; kind: Kind; count: number; side?: Side; at?: Spot; r?: number }
  /** mindestens count (sonst alle) mit dieser Marke sind zerstört; gilt erst, wenn es sie gab */
  | { type: 'dead'; tag: string; count?: number }
  /** count Einheiten der Seite (sonst 0) stehen im Gebiet; mit tag nur diese */
  | { type: 'inZone'; at: Spot; r: number; count: number; side?: Side; tag?: string }
  /** Mensch steht seconds lang ununterbrochen im Gebiet, ohne bewaffnete Gegner darin */
  | { type: 'hold'; at: Spot; r: number; seconds: number }
  | { type: 'all' | 'any'; of: Condition[] };

export type Action =
  | { type: 'radio'; speaker: SpeakerId; text: string }
  /** bisher verdecktes Ziel bekannt machen */
  | { type: 'reveal'; objective: string }
  | {
      type: 'spawn'; side: Side; units: Partial<Record<UnitKind, number>>; at: Spot; tag?: string;
      /** angriff: Angriffsmarsch zu to (sonst zur Basis bzw. nächsten Einheit des Menschen); posten: Stellung halten */
      order?: 'angriff' | 'posten'; to?: Spot;
    }
  /** alle Einheiten mit dieser Marke fahren zu einem Ort und halten dort Stellung */
  | { type: 'send'; tag: string; to: Spot }
  | { type: 'unlock'; kinds: Kind[] }
  | { type: 'salt'; amount: number }
  /** Computergegner beginnt zu bauen und anzugreifen */
  | { type: 'ai'; on: boolean }
  | { type: 'focus'; at: Spot }
  /** Gebiet dauerhaft aufdecken */
  | { type: 'scout'; at: Spot; r: number };

export interface Trigger { id: string; when: Condition; actions: Action[] }

export interface ObjectiveDef {
  id: string;
  text: string;
  optional?: boolean;
  /** erst durch die Aktion reveal sichtbar und prüfbar */
  hidden?: boolean;
  done: Condition;
  /** scheitert ein Pflichtziel, ist die Mission verloren */
  fail?: Condition;
  /** diesen Zeitpunkt (Missionssekunden) als Uhr anzeigen */
  clock?: number;
  marker?: { at: Spot; r: number };
}

export interface Placement { side: Side; kind: Kind; at: Spot; count?: number; tag?: string; order?: 'posten' }

export interface MissionDef {
  id: string;
  title: string;
  region: string;
  /** Lage auf der Kampagnenkarte, 0..100 in beiden Achsen, Ursprung links oben */
  mapPos: { x: number; y: number };
  /** ein Satz für die Kampagnenkarte */
  teaser: string;
  briefing: { speaker: SpeakerId; text: string }[];
  /** ein bis drei kurze Hinweise */
  tips: string[];
  debriefing: { speaker: SpeakerId; text: string }[];
  /** Zielzeit in Sekunden für die dritte Auszeichnung */
  par: number;
  seed: number;
  /** Volk des Menschen; zugleich die Kampagne, zu der die Mission gehört */
  player: FactionId;
  enemy: FactionId;
  /** basis: übliche Startbasis; keine: nur, was unter place steht */
  start: { player: 'basis' | 'keine'; enemy: 'basis' | 'keine' };
  salt: number;
  ai: { on: boolean; level?: Partial<Record<Difficulty, Difficulty>> };
  allowed: { buildings: BuildingKind[]; units: UnitKind[] };
  place: Placement[];
  objectives: ObjectiveDef[];
  triggers: Trigger[];
}
