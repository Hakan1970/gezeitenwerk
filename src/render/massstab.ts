/**
 * Größenverhältnisse im Bild. Nur Darstellung: Radien, Bauplätze, Reichweiten und Spielstände kennen diese Zahlen nicht.
 * Maß der Welt sind die Häuser und die Bahn: Ein Stockwerk ist 2,2 m hoch, eine Haustür 1,65 m. Ein Mann ist darin 1,25 m groß, ein Kampfpanzer 3,7 m lang.
 */
import { BUILDINGS, UNITS, isUnitKind } from '../shared/data';
import type { BuildingKind, Kind } from '../shared/types';

/** Soldaten; das Modell ist 1,9 m groß */
export const MANN = 0.66;
/** Abstand der Männer im Trupp */
export const REIHE = 0.78;
/** Weg eines Soldaten für zwei Schritte, in Metern. Etwas länger als die Beinschwingung, sonst trippeln die kleinen Männer; Bild und Trittgeräusch nehmen denselben Wert */
export const SCHRITT = 1.9;
export const WAGEN_MASS = 0.74;
const LUFT = 0.8;

/** Gebäude in der Breite. Zwischen zwei Bauplätzen bleibt immer eine Kachel (2 m) frei, davon darf jedes Haus nur einen kleinen Teil bedecken. */
const BREIT: Partial<Record<BuildingKind, number>> = {
  kommando: 1.14, kraftwerk: 1.16, kaserne: 1.17, lage: 1.17, salzwerk: 1.1, turm: 1.08, bunker: 1.1, stollen: 1.07, mast: 1.15, hubplatz: 1.04, blockwerk: 1.06, grubenkopf: 1.1, schwarmhof: 1.02, zoll: 1.08, tiefschacht: 1.08, kontor: 1.08,
};
/** Zuschlag in der Höhe: Wo der Platz in der Breite fehlt, wächst das Haus nach oben */
const HOCH: Partial<Record<BuildingKind, number>> = { fabrik: 1.2, geschuetz: 1.15, schmiede: 1.1, flugplatz: 1.12, kommando: 1.1, kaserne: 1.14, salzwerk: 1.1, kraftwerk: 1.06, lage: 1.06, hubplatz: 1.05, stollen: 1.08, schwarmhof: 1.08 };

/** Maßstab in der Breite, bei Fahrzeugen und Fliegern in alle Richtungen */
export const breit = (k: Kind): number => (!isUnitKind(k) ? BREIT[k] ?? 1 : UNITS[k].armor === 'trupp' ? MANN : UNITS[k].armor === 'luft' ? LUFT : WAGEN_MASS);
export const hoch = (k: Kind): number => (isUnitKind(k) ? breit(k) : breit(k) * (HOCH[k] ?? 1));
/** Halbe Breite im Bild für Ringe, Rauch und Flammen; angetippt wird weiter mit dem Radius der Simulation */
export const umfang = (k: Kind, radius: number): number => radius * (!isUnitKind(k) ? breit(k) : UNITS[k].armor === 'trupp' ? REIHE : breit(k));
/** ragt ein Gebäude über den Bauplatz, in Metern je Seite; geprüft in tests/massstab.test.ts */
export const ueberstand = (k: BuildingKind, seite: number): number => (seite * breit(k)) / 2 - BUILDINGS[k].footprint;
