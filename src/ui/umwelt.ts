import { JAHRESZEITEN, MAPS, ROHSTOFFE, TAGESZEITEN, WETTER, wetterFuer } from '../shared/data';
import type { Jahreszeit, MapKind, ResourcePoint, Rohstoff, Side, Tageszeit, Umwelt, WetterArt } from '../shared/types';
import type { IconName } from './icons';

import { ich } from '../shared/seite';
export type Zufall = 'zufall';
/** Auswahl im Gefechtsmenü; „zufall“ wird erst beim Start aufgelöst */
export interface UmweltWahl { map: MapKind; tageszeit: Tageszeit | Zufall; jahreszeit: Jahreszeit | Zufall; wetter: WetterArt | Zufall }
export interface UmweltFest { map: MapKind; tageszeit: Tageszeit; jahreszeit: Jahreszeit; wetter: WetterArt }

export const KARTEN = Object.keys(MAPS) as MapKind[];
export const ZEITEN = Object.keys(TAGESZEITEN) as Tageszeit[];
export const JAHRE = Object.keys(JAHRESZEITEN) as Jahreszeit[];
const ARTEN = Object.keys(WETTER) as WetterArt[];
/** Anteil der Partien bei klarem Himmel, wenn das Wetter gewürfelt wird */
export const KLAR = 1 / 3;

const eins = <T>(l: readonly T[], zufall: () => number): T => l[Math.min(Math.floor(zufall() * l.length), l.length - 1)]!;

/** Welches Wetter man wählen darf. Ist die Jahreszeit noch offen, zählt alles, was in irgendeiner vorkommt. */
export const wetterWahl = (map: MapKind, zeit: Jahreszeit | Zufall): WetterArt[] =>
  (zeit === 'zufall' ? ARTEN.filter(w => JAHRE.some(j => wetterFuer(map, j).includes(w))) : wetterFuer(map, zeit));

/** Unpassendes Wetter fällt auf Zufall zurück */
export const passend = (map: MapKind, zeit: Jahreszeit | Zufall, w: WetterArt | Zufall): WetterArt | Zufall =>
  (w !== 'zufall' && wetterWahl(map, zeit).includes(w) ? w : 'zufall');

/** Löst jedes „Zufall“ in einen festen Wert auf. Rein: derselbe Zufall ergibt dasselbe. */
export function wuerfeln(w: UmweltWahl, zufall: () => number): UmweltFest {
  const wunsch = passend(w.map, w.jahreszeit, w.wetter);
  const tageszeit = w.tageszeit === 'zufall' ? eins(ZEITEN, zufall) : w.tageszeit;
  // Festes Wetter bei offener Jahreszeit: nur Jahreszeiten, in denen es vorkommt
  const jahreszeit = w.jahreszeit === 'zufall' ? eins(JAHRE.filter(j => wunsch === 'zufall' || wetterFuer(w.map, j).includes(wunsch)), zufall) : w.jahreszeit;
  if (wunsch !== 'zufall') return { map: w.map, tageszeit, jahreszeit, wetter: wunsch };
  const rauh = wetterFuer(w.map, jahreszeit).filter(a => a !== 'klar');
  return { map: w.map, tageszeit, jahreszeit, wetter: !rauh.length || zufall() < KLAR ? 'klar' : eins(rauh, zufall) };
}
/** Alles neu, auch die Landschaft */
export const allesWuerfeln = (zufall: () => number): UmweltFest =>
  wuerfeln({ map: eins(KARTEN, zufall), tageszeit: 'zufall', jahreszeit: 'zufall', wetter: 'zufall' }, zufall);

// ---- Texte --------------------------------------------------------------------
export const umweltName = (u: { tageszeit: Tageszeit; jahreszeit: Jahreszeit }): string => `${TAGESZEITEN[u.tageszeit]} im ${JAHRESZEITEN[u.jahreszeit]}`;
export const wetterMeldung = (art: WetterArt, auf: boolean): string =>
  (art === 'klar' ? '' : art === 'nebel' ? (auf ? 'Nebel zieht auf. Alle sehen weniger weit.' : 'Der Nebel lichtet sich.')
    : auf ? `Ein ${WETTER[art].name} zieht auf. Alle sehen weniger weit.` : 'Der Sturm lässt nach.');
/** Zieht es gerade? Darunter gilt der Himmel als klar. */
export const stuermt = (u: Umwelt): boolean => u.wetter !== 'klar' && u.staerke > 0.15;
export const punktMeldung = (art: Rohstoff, side: Side): string =>
  (side === ich ? `Eingenommen: ${ROHSTOFFE[art].ort}. ${ROHSTOFFE[art].info}` : `Der Gegner hat einen Punkt eingenommen: ${ROHSTOFFE[art].ort}.`);
export const verlustMeldung = (art: Rohstoff): string => `Du hast einen Punkt verloren: ${ROHSTOFFE[art].ort}.`;

// ---- Zeichen ------------------------------------------------------------------
export const zeitIcon = (t: Tageszeit): IconName => t;
export const jahrIcon = (j: Jahreszeit): IconName => j;
export const wetterIcon = (w: WetterArt): IconName => w;
export const rohstoffIcon = (r: Rohstoff): IconName => r;
export const landIcon = (m: MapKind): IconName => `land_${m}` as const;

// ---- Was der Spieler über Rohstoffpunkte weiß -----------------------------------
/**
 * Besitzer eines Punkts, wie Seite 0 ihn kennt. Im Nebel bleibt der letzte Stand stehen.
 * Den Verlust eines eigenen Punkts merkt man immer, denn seine Wirkung hört auf.
 */
export const bekannt = (vorher: Side | null, p: Pick<ResourcePoint, 'side'>, sichtbar: boolean): Side | null =>
  (sichtbar || p.side === ich || vorher === ich ? p.side : vorher);
