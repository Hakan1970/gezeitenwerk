import type { BuildingKind, FactionId, Kind, UnitKind } from './types';

export const TICK = 1 / 20;
export const MIN_ZOOM = 22;
export const MAX_ZOOM = 75;

export interface FactionDef {
  name: string;
  /** "Du hast … geschlagen" */
  accusative: string;
  color: string;
  info: string;
  /** Tempofaktor im Wasser, ersetzt WADE_FACTOR */
  wade: number;
  /** Faktor auf die Lebenspunkte der Einheiten */
  hp: number;
}

export interface WeaponDef { damage: number; range: number; minRange?: number; cooldown: number; splash?: number; vsBuilding: number }
export interface Def {
  name: string;
  /** ein kurzer Satz für Tooltips */
  info: string;
  cost: number;
  /** Bau-/Produktionszeit in Sekunden */
  time: number;
  hp: number;
  radius: number;
  sight: number;
  weapon?: WeaponDef;
}
export interface UnitDef extends Def {
  speed: number; from: 'leuchtfeuer' | 'werft'; capacity?: number;
  /** Lebenspunkte je Sekunde und Reichweite ab Zielrand */
  repair?: { rate: number; range: number };
}
/** power: positiv = Erzeugung, negativ = Verbrauch */
export interface BuildingDef extends Def { power: number; footprint: number }

export const UNITS: Record<UnitKind, UnitDef> = {
  sammler: { name: 'Sammler', info: 'Erntet Salz und bringt es zum Salzwerk.', cost: 300, time: 9, hp: 260, radius: 1.3, sight: 16, speed: 7, from: 'leuchtfeuer', capacity: 60 },
  laeufer: { name: 'Strandläufer', info: 'Schnell und günstig. Watet ohne Tempoverlust.', cost: 120, time: 5, hp: 110, radius: 0.8, sight: 24, speed: 11, from: 'werft', weapon: { damage: 9, range: 13, cooldown: 0.5, vsBuilding: 0.5 } },
  krabbe: { name: 'Panzerkrabbe', info: 'Robuste Frontlinie gegen alles am Boden.', cost: 320, time: 10, hp: 420, radius: 1.5, sight: 20, speed: 6.5, from: 'werft', weapon: { damage: 38, range: 16, cooldown: 1.5, splash: 1.5, vsBuilding: 1 } },
  reiher: { name: 'Reiher', info: 'Schießt sehr weit, ist aber zerbrechlich.', cost: 450, time: 14, hp: 150, radius: 1.3, sight: 22, speed: 5.5, from: 'werft', weapon: { damage: 75, range: 32, minRange: 9, cooldown: 4, splash: 3.5, vsBuilding: 1.8 } },
  flicker: { name: 'Flicker', info: 'Repariert Maschinen und Gebäude in der Nähe. Unbewaffnet.', cost: 250, time: 9, hp: 200, radius: 1.1, sight: 20, speed: 8, from: 'werft', repair: { rate: 14, range: 5 } },
  koloss: { name: 'Koloss', info: 'Langsamer Riese mit schwerem Geschütz. Bricht jede Stellung.', cost: 1100, time: 30, hp: 1500, radius: 2.3, sight: 22, speed: 4.2, from: 'werft', weapon: { damage: 110, range: 19, cooldown: 2.6, splash: 3, vsBuilding: 1.5 } },
};

export const BUILDINGS: Record<BuildingKind, BuildingDef> = {
  leuchtfeuer: { name: 'Leuchtfeuer', info: 'Herz der Basis. Fällt es mit allen Gebäuden, ist die Partie verloren.', cost: 2000, time: 60, hp: 5000, radius: 4, sight: 30, power: 20, footprint: 4 },
  muehle: { name: 'Gezeitenmühle', info: 'Liefert Strom für die Basis.', cost: 250, time: 9, hp: 1000, radius: 2.4, sight: 14, power: 40, footprint: 2 },
  salzwerk: { name: 'Salzwerk', info: 'Nimmt Salz an. Ein Sammler ist inklusive.', cost: 600, time: 15, hp: 1900, radius: 3.2, sight: 16, power: -15, footprint: 3 },
  werft: { name: 'Werft', info: 'Baut Kampfmaschinen.', cost: 500, time: 14, hp: 2100, radius: 3.4, sight: 16, power: -20, footprint: 3 },
  turm: { name: 'Harpunenturm', info: 'Verteidigt die Umgebung. Braucht Strom.', cost: 350, time: 10, hp: 1100, radius: 1.8, sight: 24, power: -15, footprint: 2, weapon: { damage: 42, range: 21, cooldown: 1.2, vsBuilding: 1 } },
};

export const BUILD_ORDER: BuildingKind[] = ['muehle', 'salzwerk', 'werft', 'turm'];
export const isUnitKind = (k: Kind): k is UnitKind => k in UNITS;
export const defOf = (k: Kind): UnitDef | BuildingDef => (isUnitKind(k) ? UNITS[k] : BUILDINGS[k]);

export const START_SALT = 1500;
export const UNIT_CAP = 60;
/** Gebäude müssen so nah an einem eigenen fertigen Gebäude stehen */
export const BUILD_RANGE = 24;
/** Gebäude dürfen nur auf Boden stehen, der bei Flut trocken bleibt */
export const TIDE_LOW = -1.5;
export const TIDE_HIGH = 1.2;
export const TIDE_SECONDS = { ebbe: 75, steigt: 12, flut: 30, faellt: 12 } as const;
/** Tempo im Wasser (außer Strandläufer) */
export const WADE_FACTOR = 0.55;

export const FACTIONS: Record<FactionId, FactionDef> = {
  lotsen: { name: 'Lotsen', accusative: 'die Lotsen', color: '#2fc6b5', info: 'Hüten die Leuchtfeuer der Küste.', wade: WADE_FACTOR, hp: 1 },
  rostbund: { name: 'Rostbund', accusative: 'den Rostbund', color: '#e2573b', info: 'Schürft Salz, bis nichts mehr übrig ist.', wade: WADE_FACTOR, hp: 1 },
  tiefenchor: { name: 'Tiefenchor', accusative: 'den Tiefenchor', color: '#9a6cf0', info: 'Maschinen aus der Tiefe. Im Wasser so schnell wie an Land, dafür zerbrechlicher.', wade: 1, hp: 0.85 },
};

/** Bei jeder Änderung an Regeln, Werten, Karten oder Missionen erhöhen: alte Spielstände passen dann nicht mehr. */
export const SAVE_VERSION = 1;
