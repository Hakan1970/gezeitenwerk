import type { BuildingKind, FactionId, Kind, MapKind, PowerId, UnitKind } from './types';

export const TICK = 1 / 20;
export const MIN_ZOOM = 22;
export const MAX_ZOOM = 75;

export interface FactionDef {
  name: string;
  /** "Du hast … geschlagen" */
  accusative: string;
  color: string;
  info: string;
  /** Faktoren auf Lebenspunkte und Preis der Fahrzeuge (Förderlaster und Baufahrzeug ausgenommen) */
  fahrzeugHp: number;
  fahrzeugCost: number;
  /** Tempofaktor aller Einheiten */
  speed: number;
  /** Pioniere können Wracks bergen */
  salvage: boolean;
  /** ein Satz zum Spielstil für die Auswahl */
  style: string;
  /** im freien Spiel verfügbare Einheiten; in Missionen gilt mission.allowed */
  units: UnitKind[];
  powers: PowerId[];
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
  /** getarnt im Stand; Gegner sehen die Einheit erst aus STEALTH_SIGHT oder kurz nach einem Schuss */
  stealth?: 'stand';
  /** legt gegnerische Gebäude in diesem Umkreis lahm */
  jam?: number;
  /** Lebenspunkte je Sekunde und Reichweite ab Zielrand */
  repair?: { rate: number; range: number };
  /** errichtet Gebäude */
  builder?: boolean;
}
/** power: positiv = Erzeugung, negativ = Verbrauch */
export interface BuildingDef extends Def { power: number; footprint: number }

export const UNITS: Record<UnitKind, UnitDef> = {
  bauwagen: { name: 'Baufahrzeug', info: 'Fährt zum Bauplatz und errichtet dort Gebäude. Mehrere bauen schneller.', cost: 500, time: 14, hp: 420, radius: 1.5, sight: 18, speed: 6, from: 'kommando', armor: 'fahrzeug', builder: true },
  laster: { name: 'Förderlaster', info: 'Baut Salz ab und bringt es zum Salzwerk.', cost: 300, time: 9, hp: 260, radius: 1.3, sight: 16, speed: 7, from: 'kommando', armor: 'fahrzeug', capacity: 60 },
  schuetzen: { name: 'Schützentrupp', info: 'Vier Soldaten mit Gewehren. Günstig und stark gegen andere Trupps.', cost: 100, time: 5, hp: 140, radius: 1.1, sight: 20, speed: 5.5, from: 'kaserne', armor: 'trupp', weapon: { damage: 3, range: 13, cooldown: 0.4, vsBuilding: 0.9, vsTruppe: 3.7 } },
  raketen: { name: 'Raketentrupp', info: 'Drei Soldaten mit Panzerabwehr. Gefährlich für Fahrzeuge, schwach gegen Trupps.', cost: 200, time: 8, hp: 120, radius: 1.1, sight: 20, speed: 5, from: 'kaserne', armor: 'trupp', weapon: { damage: 60, range: 18, cooldown: 1.9, vsBuilding: 0.9, vsTruppe: 0.3 } },
  pioniere: { name: 'Pioniere', info: 'Reparieren Fahrzeuge und Gebäude und versorgen Trupps. Unbewaffnet.', cost: 250, time: 9, hp: 160, radius: 1.1, sight: 20, speed: 6.5, from: 'kaserne', armor: 'trupp', repair: { rate: 14, range: 5 } },
  scharf: { name: 'Scharfschützen', info: 'Zwei Schützen mit großer Reichweite. Im Stand getarnt, gegen Fahrzeuge fast wirkungslos.', cost: 260, time: 11, hp: 90, radius: 0.9, sight: 28, speed: 5, from: 'kaserne', needs: ['lage'], armor: 'trupp', stealth: 'stand', weapon: { damage: 16, range: 26, cooldown: 2.4, vsBuilding: 0.1, vsTruppe: 5 } },
  sturm: { name: 'Sturmtrupp', info: 'Fünf Soldaten mit schweren Westen und Sprengladungen. Zäh und gefährlich für Gebäude.', cost: 240, time: 8, hp: 220, radius: 1.2, sight: 18, speed: 5.2, from: 'kaserne', armor: 'trupp', weapon: { damage: 14, range: 9, cooldown: 0.7, vsBuilding: 2.2, vsTruppe: 1.3 } },
  saboteure: { name: 'Saboteure', info: 'Kleiner Trupp mit Sprengladungen. Im Stand getarnt, gefährlich für Gebäude.', cost: 220, time: 9, hp: 170, radius: 1, sight: 20, speed: 6, from: 'kaserne', needs: ['lage'], armor: 'trupp', stealth: 'stand', weapon: { damage: 32, range: 10, cooldown: 1.2, vsBuilding: 2.5, vsTruppe: 1.4 } },
  moerser: { name: 'Mörserwagen', info: 'Günstiges Steilfeuer auf mittlere Entfernung. Stark gegen Trupps in Gruppen.', cost: 280, time: 9, hp: 190, radius: 1.4, sight: 20, speed: 6, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 30, range: 24, minRange: 7, cooldown: 2.6, splash: 3, vsBuilding: 1, vsTruppe: 1.4 } },
  geleit: { name: 'Geleitwagen', info: 'Schneller Radpanzer mit Maschinenkanone. Schützt Konvois und jagt Förderlaster.', cost: 200, time: 7, hp: 270, radius: 1.4, sight: 24, speed: 10.5, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 12, range: 13, cooldown: 0.6, vsBuilding: 0.6, vsTruppe: 2.6 } },
  stoerer: { name: 'Störwagen', info: 'Legt gegnerische Gebäude und Geschütztürme in der Nähe lahm. Unbewaffnet.', cost: 350, time: 14, hp: 240, radius: 1.4, sight: 22, speed: 6, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', jam: 18 },
  spaeher: { name: 'Spähwagen', info: 'Schneller Geländewagen mit Maschinengewehr.', cost: 150, time: 6, hp: 150, radius: 1.1, sight: 26, speed: 11, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 9, range: 13, cooldown: 0.5, vsBuilding: 0.5, vsTruppe: 2 } },
  panzer: { name: 'Kampfpanzer', info: 'Rückgrat der Truppe. Stark gegen Fahrzeuge und Gebäude.', cost: 350, time: 11, hp: 440, radius: 1.6, sight: 20, speed: 6.5, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 40, range: 16, cooldown: 1.5, splash: 1.5, vsBuilding: 1, vsTruppe: 0.7 } },
  haubitze: { name: 'Panzerhaubitze', info: 'Schießt sehr weit, ist aus der Nähe aber wehrlos.', cost: 420, time: 13, hp: 190, radius: 1.5, sight: 22, speed: 5.5, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', weapon: { damage: 75, range: 32, minRange: 9, cooldown: 4, splash: 3.5, vsBuilding: 1.8 } },
  bastion: { name: 'Bastion', info: 'Überschwerer Panzer. Langsam, bricht aber jede Stellung.', cost: 1100, time: 30, hp: 1500, radius: 2.3, sight: 22, speed: 4.2, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', weapon: { damage: 110, range: 19, cooldown: 2.6, splash: 3, vsBuilding: 1.5, vsTruppe: 0.8 } },
};

export const BUILDINGS: Record<BuildingKind, BuildingDef> = {
  kommando: { name: 'Kommandozentrale', info: 'Herz der Basis. Bildet Baufahrzeuge und Förderlaster aus und nimmt notfalls Salz an.', cost: 2000, time: 60, hp: 5000, radius: 4, sight: 30, power: 20, footprint: 4 },
  kraftwerk: { name: 'Kraftwerk', info: 'Liefert Strom für die Basis.', cost: 250, time: 9, hp: 1000, radius: 2.4, sight: 14, power: 40, footprint: 2 },
  salzwerk: { name: 'Salzwerk', info: 'Nimmt Salz an. Ein Förderlaster ist inklusive.', cost: 600, time: 15, hp: 1900, radius: 3.2, sight: 16, power: -15, footprint: 3 },
  kaserne: { name: 'Kaserne', info: 'Bildet Trupps aus.', cost: 300, time: 10, hp: 1500, radius: 2.4, sight: 16, power: -10, footprint: 2 },
  fabrik: { name: 'Fahrzeugwerk', info: 'Baut Kampffahrzeuge.', cost: 500, time: 14, hp: 2100, radius: 3.4, sight: 16, power: -20, footprint: 3, needs: ['kaserne'] },
  lage: { name: 'Lagezentrum', info: 'Schaltet schwere Einheiten und die Kommandofähigkeiten frei.', cost: 800, time: 20, hp: 1400, radius: 2.4, sight: 20, power: -20, footprint: 2, needs: ['fabrik'] },
  turm: { name: 'Geschützturm', info: 'Verteidigt die Umgebung. Braucht Strom.', cost: 350, time: 10, hp: 1100, radius: 1.8, sight: 24, power: -15, footprint: 2, weapon: { damage: 42, range: 21, cooldown: 1.2, vsBuilding: 1 } },
};

/** kommando zuletzt: teuer, aber so lässt sich eine zweite Basis gründen */
export const BUILD_ORDER: BuildingKind[] = ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm', 'kommando'];
export const isUnitKind = (k: Kind): k is UnitKind => k in UNITS;
export const defOf = (k: Kind): UnitDef | BuildingDef => (isUnitKind(k) ? UNITS[k] : BUILDINGS[k]);

export const MAPS: Record<MapKind, { name: string; info: string }> = {
  paesse: { name: 'Gebirgspässe', info: 'Zwei Gebirgszüge mit mehreren Pässen. Ausgewogen, gut zum Verteidigen.' },
  pfanne: { name: 'Offene Salzpfanne', info: 'Weites, flaches Land mit wenigen Felsen und mehr Salz in der Mitte. Schnelle Angriffe von allen Seiten.' },
  schlucht: { name: 'Enge Schlucht', info: 'Dicke Felsmassive mit nur zwei versetzten Durchgängen je Seite. Wer die Engstellen hält, bestimmt das Gefecht.' },
};

export const START_SALT = 1500;
export const UNIT_CAP = 60;
/** Jedes weitere Baufahrzeug am selben Bau steuert diesen Anteil bei */
export const EXTRA_BUILDER = 0.5;
/** Baufahrzeuge je Seite zu Beginn einer Partie mit Basis */
export const START_BUILDERS = 2;
/** So viel wächst auf einem Salzfeld je Minute nach, als Anteil seiner vollen Menge */
export const SALT_REGROW = 0.05;
/** Anteil des Preises, der im Wrack eines Fahrzeugs steckt, und dessen Liegezeit */
export const WRECK_SHARE = 0.35;
export const WRECK_SECONDS = 90;

export const FACTIONS: Record<FactionId, FactionDef> = {
  halmark: { name: 'Halmark', accusative: 'die Halmark', color: '#2fc6b5', info: 'Grenzland am Gebirge. Seine Garnisonen halten die Pässe.', fahrzeugHp: 1, fahrzeugCost: 1, speed: 1, salvage: false,
    style: 'Stellungen, Späher und Reichweite. Geschütztürme schießen weiter.',
    units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'scharf', 'spaeher', 'panzer', 'haubitze'],
    powers: ['aufklaerung', 'trommelfeuer'], turmRange: 1.2 },
  varnholt: { name: 'Varnholt', accusative: 'Varnholt', color: '#e2573b', info: 'Bergbaustaat, dessen Gruben ohne die Bahn stillstehen.', fahrzeugHp: 1.24, fahrzeugCost: 1.2, speed: 0.95, salvage: true,
    style: 'Wenige, schwere Fahrzeuge. Pioniere bergen Wracks und gewinnen daraus Salz.',
    units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'sturm', 'moerser', 'panzer', 'bastion'],
    powers: ['versorgung', 'bergung'], turmRange: 1 },
  thalvor: { name: 'Thalvor', accusative: 'Thalvor', color: '#9a6cf0', info: 'Logistikkonzern mit eigenem Werkschutz. Ihm gehören die Züge.', fahrzeugHp: 0.88, fahrzeugCost: 1, speed: 1.1, salvage: false,
    style: 'Tempo und Störfunk. Konvois bringen Nachschub, die Fahrzeuge halten weniger aus.',
    units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'saboteure', 'geleit', 'panzer', 'stoerer'],
    powers: ['konvoi', 'funkstoerung'], turmRange: 1 },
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
  bergung: { name: 'Großbergung', info: 'Räumt alle Wracks in einem Gebiet und schreibt ihr Salz gut.', cost: 50, cooldown: 100, r: 16, seconds: 3 },
  konvoi: { name: 'Nachschubkonvoi', info: 'Zwei Geleitwagen und ein beladener Förderlaster fahren vom Kartenrand zur Basis.', cost: 400, cooldown: 160, r: 0, seconds: 0 },
  funkstoerung: { name: 'Funkstörung', info: 'Legt gegnerische Gebäude in einem Gebiet lahm.', cost: 300, cooldown: 130, r: 13, seconds: 15 },
};

/** Preis einer Einheit für ein Volk */
export const costOf = (f: FactionId, k: UnitKind): number => {
  const d = UNITS[k];
  const kampf = d.armor === 'fahrzeug' && !d.builder && !d.capacity;
  return Math.round((d.cost * (kampf ? FACTIONS[f].fahrzeugCost : 1)) / 5) * 5;
};

/** Bei jeder Änderung an Regeln, Werten, Karten oder Missionen erhöhen: alte Spielstände passen dann nicht mehr. */
export const SAVE_VERSION = 4;
