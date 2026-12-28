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
  kommando: 1.14, kraftwerk: 1.16, kaserne: 1.17, lage: 1.17, salzwerk: 1.1, turm: 1.08, flakturm: 1.08, attrappe: 1.08, bunker: 1.1, stollen: 1.07, mast: 1.15, hubplatz: 1.04, blockwerk: 1.06, grubenkopf: 1.1, schwarmhof: 1.02, zoll: 1.08, tiefschacht: 1.08, kontor: 1.08,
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
/** Oberkante der Modelle in Metern, vor dem Zuschlag aus hoch(); darüber stehen Balken und Zeichen */
export const TOP: Record<Kind, number> = { blockwerk: 7.4, grubenkopf: 10.4, schwarmhof: 8, flak: 3.2, heli: 3.0, jet: 2.4, flugplatz: 5.2, haus: 6, laster: 2.8, schuetzen: 2.5, raketen: 2.5, spaeher: 2.7, panzer: 2.7, haubitze: 3.0, pioniere: 2.5, bastion: 3.9, kommando: 8.4, kraftwerk: 5, salzwerk: 5.2, kaserne: 3.4, fabrik: 5.4, turm: 4.0, scharf: 2.4, sturm: 2.5, saboteure: 2.4, moerser: 2.8, geleit: 2.7, bauwagen: 4.2, stoerer: 4.6, lage: 5.6,
  abfang: 2.8, raketer: 2.6, frachter: 3.6, transport: 4, kundschafter: 3.4, belagerer: 3.9, werfer: 3.4, bohrer: 4, flakburg: 4.6, schlacke: 3.6, hubplatz: 4.6, geschuetz: 5.6, schmiede: 8.4,
  werkstatt: 3.6, sanitaeter: 2.5, jaeger: 2.4, brand: 2.5, sprenger: 2.4, drohne: 2, soeldner: 2.5, bunker: 3, flakturm: 4.4, attrappe: 4, minen: 1.1, stollen: 3.6, mast: 8, lkw: 3.2, elite: 2.5,
  rollbunker: 3.6, habicht: 4, lanze: 4, zwilling: 3.4, maulwurf: 3, flicken: 3.2, hornisse: 2.4, schild: 2.5, rausch: 3.6,
  besatzung: 2.5, kraehe: 2.6, makler: 2.5, kumpel: 2.5, krad: 2.8, schuetzin: 2.5, sprengmeister: 2.5, agentin: 2.5, zoll: 5, tiefschacht: 8.4, kontor: 5.4 };
