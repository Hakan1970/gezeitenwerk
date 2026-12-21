import type { BuildingKind, FactionId, Kind, PowerId, UnitKind } from './types';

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
  /** ein Satz zum Spielstil für die Auswahl */
  style: string;
  /** im freien Spiel verfügbare Einheiten; in Missionen gilt mission.allowed */
  units: UnitKind[];
  powers: PowerId[];
  /** Kostenfaktor auf Trupps */
  truppCost: number;
  /** Reichweitenfaktor der Geschütztürme */
  turmRange: number;
}

export interface WeaponDef { damage: number; range: number; minRange?: number; cooldown: number; splash?: number; vsBuilding: number; /** Faktor gegen Trupps, sonst 1 */ vsTruppe?: number }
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
  /** Tech-Baum: diese Gebäude müssen fertig stehen. In Missionen zählen nur dort erlaubte Gebäude. */
  needs?: BuildingKind[];
}
export interface UnitDef extends Def {
  /** Trupp: mehrere Soldaten, die sich eine Lebensleiste teilen */
  armor: 'trupp' | 'fahrzeug';
  speed: number; from: 'kommando' | 'kaserne' | 'fabrik'; capacity?: number;
  /** Lebenspunkte je Sekunde und Reichweite ab Zielrand */
  /** fährt im Wasser ohne Tempoverlust, unabhängig vom Volk */
  amphib?: boolean;
  /** getarnt im Stand bzw. im Wasser; Gegner sehen die Einheit erst aus STEALTH_SIGHT oder kurz nach einem Schuss */
  stealth?: 'stand' | 'wasser';
  /** legt gegnerische Gebäude in diesem Umkreis lahm */
  jam?: number;
  repair?: { rate: number; range: number };
}
/** power: positiv = Erzeugung, negativ = Verbrauch */
export interface BuildingDef extends Def { power: number; footprint: number }

export const UNITS: Record<UnitKind, UnitDef> = {
  laster: { name: 'Förderlaster', info: 'Baut Salz ab und bringt es zum Salzwerk.', cost: 300, time: 9, hp: 260, radius: 1.3, sight: 16, speed: 7, from: 'kommando', armor: 'fahrzeug', capacity: 60 },
  schuetzen: { name: 'Schützentrupp', info: 'Vier Soldaten mit Gewehren. Günstig und stark gegen andere Trupps.', cost: 100, time: 5, hp: 140, radius: 1.1, sight: 20, speed: 5.5, from: 'kaserne', armor: 'trupp', weapon: { damage: 3, range: 13, cooldown: 0.4, vsBuilding: 0.9, vsTruppe: 3.7 } },
  raketen: { name: 'Raketentrupp', info: 'Drei Soldaten mit Panzerabwehr. Gefährlich für Fahrzeuge, schwach gegen Trupps.', cost: 200, time: 8, hp: 120, radius: 1.1, sight: 20, speed: 5, from: 'kaserne', armor: 'trupp', weapon: { damage: 60, range: 18, cooldown: 1.9, vsBuilding: 0.9, vsTruppe: 0.3 } },
  pioniere: { name: 'Pioniere', info: 'Reparieren Fahrzeuge und Gebäude und versorgen Trupps. Unbewaffnet.', cost: 250, time: 9, hp: 160, radius: 1.1, sight: 20, speed: 6.5, from: 'kaserne', armor: 'trupp', repair: { rate: 14, range: 5 } },
  scharf: { name: 'Scharfschützen', info: 'Zwei Schützen mit großer Reichweite. Im Stand getarnt, gegen Fahrzeuge fast wirkungslos.', cost: 300, time: 11, hp: 80, radius: 0.9, sight: 28, speed: 5, from: 'kaserne', needs: ['lage'], armor: 'trupp', stealth: 'stand', weapon: { damage: 16, range: 26, cooldown: 2.4, vsBuilding: 0.1, vsTruppe: 5 } },
  sturm: { name: 'Sturmtrupp', info: 'Fünf Soldaten mit schweren Westen und Sprengladungen. Zäh und gefährlich für Gebäude.', cost: 220, time: 8, hp: 260, radius: 1.2, sight: 18, speed: 5.2, from: 'kaserne', armor: 'trupp', weapon: { damage: 14, range: 9, cooldown: 0.7, vsBuilding: 2.2, vsTruppe: 1.3 } },
  taucher: { name: 'Kampfschwimmer', info: 'Im Wasser getarnt und schnell. Sprengt Gebäude am Ufer.', cost: 260, time: 10, hp: 120, radius: 1, sight: 20, speed: 6, from: 'kaserne', needs: ['lage'], armor: 'trupp', amphib: true, stealth: 'wasser', weapon: { damage: 30, range: 8, cooldown: 1.2, vsBuilding: 2.5, vsTruppe: 0.8 } },
  moerser: { name: 'Mörserwagen', info: 'Günstiges Steilfeuer auf mittlere Entfernung. Stark gegen Trupps in Gruppen.', cost: 280, time: 9, hp: 190, radius: 1.4, sight: 20, speed: 6, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 34, range: 24, minRange: 7, cooldown: 2.6, splash: 3, vsBuilding: 1, vsTruppe: 1.4 } },
  gleiter: { name: 'Luftkissenboot', info: 'Sehr schnell, auch über Wasser. Ideal für Überfälle auf Förderlaster.', cost: 220, time: 7, hp: 170, radius: 1.4, sight: 24, speed: 11.5, from: 'fabrik', armor: 'fahrzeug', amphib: true, weapon: { damage: 14, range: 13, cooldown: 0.6, vsBuilding: 0.6, vsTruppe: 1.2 } },
  stoerer: { name: 'Störwagen', info: 'Legt gegnerische Gebäude und Geschütztürme in der Nähe lahm. Unbewaffnet.', cost: 500, time: 15, hp: 200, radius: 1.4, sight: 22, speed: 6, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', amphib: true, jam: 18 },
  spaeher: { name: 'Spähwagen', info: 'Schneller Geländewagen mit Maschinengewehr. Fährt ohne Tempoverlust durchs Wasser.', cost: 150, time: 6, hp: 130, radius: 1.1, sight: 26, speed: 11, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 9, range: 13, cooldown: 0.5, vsBuilding: 0.5, vsTruppe: 2 } },
  panzer: { name: 'Kampfpanzer', info: 'Rückgrat der Truppe. Stark gegen Fahrzeuge und Gebäude.', cost: 350, time: 11, hp: 440, radius: 1.6, sight: 20, speed: 6.5, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 40, range: 16, cooldown: 1.5, splash: 1.5, vsBuilding: 1, vsTruppe: 0.7 } },
  haubitze: { name: 'Panzerhaubitze', info: 'Schießt sehr weit, ist aus der Nähe aber wehrlos.', cost: 450, time: 14, hp: 170, radius: 1.5, sight: 22, speed: 5.5, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', weapon: { damage: 75, range: 32, minRange: 9, cooldown: 4, splash: 3.5, vsBuilding: 1.8 } },
  bastion: { name: 'Bastion', info: 'Überschwerer Panzer. Langsam, bricht aber jede Stellung.', cost: 1100, time: 30, hp: 1500, radius: 2.3, sight: 22, speed: 4.2, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', weapon: { damage: 110, range: 19, cooldown: 2.6, splash: 3, vsBuilding: 1.5, vsTruppe: 0.8 } },
};

export const BUILDINGS: Record<BuildingKind, BuildingDef> = {
  kommando: { name: 'Kommandozentrale', info: 'Herz der Basis. Sind alle Gebäude zerstört, ist die Partie verloren.', cost: 2000, time: 60, hp: 5000, radius: 4, sight: 30, power: 20, footprint: 4 },
  kraftwerk: { name: 'Gezeitenkraftwerk', info: 'Liefert Strom für die Basis.', cost: 250, time: 9, hp: 1000, radius: 2.4, sight: 14, power: 40, footprint: 2 },
  salzwerk: { name: 'Salzwerk', info: 'Nimmt Salz an. Ein Förderlaster ist inklusive.', cost: 600, time: 15, hp: 1900, radius: 3.2, sight: 16, power: -15, footprint: 3 },
  kaserne: { name: 'Kaserne', info: 'Bildet Trupps aus.', cost: 300, time: 10, hp: 1500, radius: 2.4, sight: 16, power: -10, footprint: 2 },
  fabrik: { name: 'Fahrzeugwerk', info: 'Baut Kampffahrzeuge.', cost: 500, time: 14, hp: 2100, radius: 3.4, sight: 16, power: -20, footprint: 3, needs: ['kaserne'] },
  lage: { name: 'Lagezentrum', info: 'Schaltet schwere Einheiten und die Kommandofähigkeiten frei.', cost: 800, time: 20, hp: 1400, radius: 2.4, sight: 20, power: -20, footprint: 2, needs: ['fabrik'] },
  turm: { name: 'Geschützturm', info: 'Verteidigt die Umgebung. Braucht Strom.', cost: 350, time: 10, hp: 1100, radius: 1.8, sight: 24, power: -15, footprint: 2, weapon: { damage: 42, range: 21, cooldown: 1.2, vsBuilding: 1 } },
};

export const BUILD_ORDER: BuildingKind[] = ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm'];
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
/** Tempo im Wasser (außer Spähwagen) */
export const WADE_FACTOR = 0.55;

export const FACTIONS: Record<FactionId, FactionDef> = {
  halmark: { name: 'Halmark', accusative: 'die Halmark', color: '#2fc6b5', info: 'Kleine Küstenrepublik mit gut ausgebildeter Küstenwehr.', wade: WADE_FACTOR, hp: 1,
    style: 'Aufklärung und Reichweite. Geschütztürme schießen weiter.',
    units: ['laster', 'schuetzen', 'raketen', 'pioniere', 'scharf', 'spaeher', 'panzer', 'haubitze'],
    powers: ['aufklaerung', 'versorgung'], truppCost: 1, turmRange: 1.15 },
  varnholt: { name: 'Varnholt', accusative: 'Varnholt', color: '#e2573b', info: 'Bergbauland im Hinterland, das um seine letzten Salzgruben kämpft.', wade: WADE_FACTOR, hp: 1,
    style: 'Masse und Panzerung. Trupps sind günstiger, dafür fehlt ein schneller Späher.',
    units: ['laster', 'schuetzen', 'raketen', 'pioniere', 'sturm', 'moerser', 'panzer', 'bastion'],
    powers: ['trommelfeuer', 'mobilmachung'], truppCost: 0.8, turmRange: 1 },
  thalvor: { name: 'Thalvor', accusative: 'Thalvor', color: '#9a6cf0', info: 'Konzern mit eigener Truppe. Seine Amphibienfahrzeuge sind im Wasser so schnell wie an Land, dafür leichter gepanzert.', wade: 1, hp: 0.85,
    style: 'Tempo und Überfälle. Nutzt die Flut als Straße.',
    units: ['laster', 'schuetzen', 'raketen', 'pioniere', 'taucher', 'gleiter', 'panzer', 'stoerer'],
    powers: ['flutwelle', 'funkstoerung'], truppCost: 1, turmRange: 1 },
};


export const STEALTH_SIGHT = 8;

export interface PowerDef {
  name: string; info: string;
  cost: number;
  /** Sekunden bis zur nächsten Nutzung; die erste Wartezeit beginnt mit dem Lagezentrum und ist halb so lang */
  cooldown: number;
  /** Radius des Zielgebiets, 0 = wirkt ohne Ziel */
  r: number;
  /** Wirkdauer in Sekunden */
  seconds: number;
}
export const POWERS: Record<PowerId, PowerDef> = {
  aufklaerung: { name: 'Aufklärungsflug', info: 'Deckt ein Gebiet auf und enttarnt alles darin.', cost: 100, cooldown: 70, r: 22, seconds: 20 },
  versorgung: { name: 'Feldversorgung', info: 'Repariert Fahrzeuge und versorgt Trupps in einem Gebiet.', cost: 300, cooldown: 120, r: 12, seconds: 12 },
  trommelfeuer: { name: 'Trommelfeuer', info: 'Nach drei Sekunden Vorwarnung schlagen Granaten in einem Gebiet ein.', cost: 400, cooldown: 150, r: 11, seconds: 7 },
  mobilmachung: { name: 'Mobilmachung', info: 'Drei Schützentrupps treten sofort an der Kommandozentrale an.', cost: 200, cooldown: 120, r: 0, seconds: 0 },
  flutwelle: { name: 'Schleusen auf', info: 'Holt die Flut sofort, oder verlängert sie um 25 Sekunden.', cost: 250, cooldown: 160, r: 0, seconds: 25 },
  funkstoerung: { name: 'Funkstörung', info: 'Legt gegnerische Gebäude in einem Gebiet lahm.', cost: 300, cooldown: 130, r: 13, seconds: 15 },
};

/** Preis einer Einheit für ein Volk */
export const costOf = (f: FactionId, k: UnitKind): number => Math.round((UNITS[k].cost * (UNITS[k].armor === 'trupp' ? FACTIONS[f].truppCost : 1)) / 5) * 5;

/** Bei jeder Änderung an Regeln, Werten, Karten oder Missionen erhöhen: alte Spielstände passen dann nicht mehr. */
export const SAVE_VERSION = 3;
