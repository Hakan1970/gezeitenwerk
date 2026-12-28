import type { Entity, GameState } from '../shared/types';
import { isUnitKind, UNITS } from '../shared/data';
import { ich } from '../shared/seite';

/** Kennung der Scheinwerfergläser in der Maske (geo.ts); liegt zwischen den Gelenken (bis 0.18) und den Kettengliedern (ab 0.19) */
export const SCHEINWERFER = 0.185;
/** Stufen, in denen die Helligkeit im Blaukanal der Instanzfarbe steckt */
export const STUFEN_LICHT = 8;

/**
 * Wie hell die Scheinwerfer eines Fahrzeugs bei diesem Bedarf (Licht.lampen, 0..1) brennen.
 * Jeder Fahrer schaltet etwas früher oder später, beim Aufziehen wie beim Abziehen an derselben Schwelle.
 */
export function scheinwerferAn(id: number, bedarf: number): number {
  const ab = 0.15 + 0.35 * ((id * 0.618034) % 1), k = Math.min(Math.max((bedarf - ab) / 0.04, 0), 1);
  return k * (0.6 + 0.4 * bedarf);
}

/** Dasselbe für ein Fahrzeug oder die Taschenlampe eines Trupps. In der Nachtfahrt entscheidet auf der eigenen Seite allein der Schalter, Flieger haben keine. */
export function lichtVon(e: Entity, st: GameState, bedarf: number): number {
  if (!isUnitKind(e.kind) || UNITS[e.kind].armor === 'luft') return 0;
  const schalter = st.mission?.licht;
  if (!schalter) return scheinwerferAn(e.id, bedarf);
  return e.side === ich ? (schalter.an ? 1 : 0) : scheinwerferAn(e.id, Math.max(bedarf, 0.55));
}

/** Welcher Mann eines Trupps die Taschenlampe trägt, -1 = keiner. Es ist der vorderste, denn Verluste trifft es von hinten. Scharfschützen haben Nachtsichtgeräte, Getarnte lassen sie aus, sonst verriete das Licht sie. */
export function lampentraeger(maenner: number, scharf: boolean, getarnt: boolean): number { return getarnt || scharf || maenner < 1 ? -1 : 0; }
