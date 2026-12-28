import type { AufsatzId, ChefId, ErtragKind, HeldId, BuildingKind, Difficulty, FactionId, Jahreszeit, Kind, MapKind, PowerId, Rohstoff, SonderbauKind, SuperId, Tageszeit, TechId, UnitKind, WetterArt } from './types';

export const TICK = 1 / 20;
export const MIN_ZOOM = 18;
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

export interface WeaponDef { damage: number; range: number; minRange?: number; cooldown: number; splash?: number; vsBuilding: number; /** Faktor gegen Trupps, sonst 1 */ vsTruppe?: number; /** Faktor gegen fliegende Ziele; ohne Angabe erreicht die Waffe sie nicht */ air?: number }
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
/** Gebäude, die Einheiten hervorbringen */
export type Werk = 'kommando' | 'salzwerk' | 'kaserne' | 'fabrik' | 'flugplatz' | 'hubplatz' | 'geschuetz' | 'schmiede';
export interface UnitDef extends Def {
  /** Trupp: mehrere Soldaten, die sich eine Lebensleiste teilen */
  armor: 'trupp' | 'fahrzeug' | 'luft';
  speed: number; from: Werk; /** weitere Gebäude, die sie bauen, wenn ein Kommandant sie mitbringt */ auch?: Werk[]; capacity?: number;
  /** getarnt nur im Stand oder auch unterwegs; Gegner sehen die Einheit erst aus STEALTH_SIGHT oder kurz nach einem Schuss */
  stealth?: 'stand' | 'immer';
  /** legt gegnerische Gebäude in diesem Umkreis lahm */
  jam?: number;
  /** Lebenspunkte je Sekunde und Reichweite ab Zielrand; nur: versorgt allein Trupps bzw. alles außer Trupps */
  repair?: { rate: number; range: number; nur?: 'trupp' | 'technik' };
  /** gegnerische Ziele in diesem Umkreis nehmen mehr Schaden, siehe MARK_BONUS */
  mark?: number;
  /** errichtet Gebäude */
  builder?: boolean;
}
/** So viele Trupps passen hinein. Aus Gebäuden und aus dem Transport-Lkw schießen sie mit, in der Luft fahren sie nur mit. */
export const SEATS: Partial<Record<Kind, number>> = { lkw: 4, krad: 1, rollbunker: 3, habicht: 3, maulwurf: 4, kommando: 4, kaserne: 3, fabrik: 2, lage: 2, salzwerk: 2, bunker: 3, stollen: 6, haus: 2, transport: 3, frachter: 3 };
/** Fahrzeuge übernehmen: höchstens dieser Anteil der Lebenspunkte darf übrig sein, und so viele Sekunden braucht ein Trupp dafür */
/** Helden: je Volk einer, höchstens einer zugleich */
export const HELDEN: Record<FactionId, HeldId> = { halmark: 'schuetzin', varnholt: 'sprengmeister', thalvor: 'agentin' };
export const isHeld = (k: Kind): k is HeldId => k === 'schuetzin' || k === 'sprengmeister' || k === 'agentin';
/** Helden und die Kumpelschar erholen sich außerhalb des Kampfes: Anteil der Lebenspunkte je Sekunde */
export const ERHOLT: Partial<Record<Kind, number>> = { schuetzin: 0.012, sprengmeister: 0.012, agentin: 0.012, kumpel: 0.03, zwilling: 0.008 };
/** Schildwache: so weit reicht ihr Schutz für Trupps, und dieser Anteil vom Schaden bleibt übrig */
export const SCHILD_R = 8, SCHILD = 0.75;
/** Rauschwagen: so lange steht ein getroffenes Fahrzeug */
export const RAUSCH = 6;
/** Flickenpanzer: Anteil der Lebenspunkte je Abschuss und Faktor auf seine Erfahrung */
export const FLICK = 0.3, FLICK_XP = 3;
/** So lange steht ein Fahrzeug ohne Fahrer still, und so lange braucht der Held bis zum nächsten Mal */
export const LAHM = 14, LAHM_PAUSE: Partial<Record<Kind, number>> = { schuetzin: 20, agentin: 14 };
/** Sprengmeister: Zündzeit, Pause bis zur nächsten Ladung und ihre Wirkung */
export const LADUNG_ZEIT = 4, LADUNG_PAUSE = 25, LADUNG = { damage: 900, splash: 5, vsBuilding: 1.3, vsTruppe: 0.8 };
/** Agentin: Reichweite ihres Geräts, Sekunden bis zum Diebstahl, Beute und Pause danach */
export const FERNGRIFF = 13, RAUB_ZEIT = 4, RAUB_SALZ = 300, RAUB_PAUSE = 45;
/** Frachtmakler: Salz je Sekunde, solange er steht, und Sekunden, bis er nach dem Laufen wieder verdient */
export const MAKLER_SALZ = 0.8, MAKLER_RUHE = 2;
/** Aus zerstörten Fahrzeugen mit Dienstgrad rettet sich im Gefecht die Besatzung und steigt von selbst ins nächste eigene Fahrzeug in diesem Umkreis */
export const UMSTIEG = 22;
export const KAPER_HP = 0.4, KAPER_ZEIT: Partial<Record<UnitKind, number>> = { pioniere: 4, elite: 2 };
/** Lässt sich diese Art Fahrzeug übernehmen? In Fluggeräte kommt niemand hinein, und im Sprengkarren sitzt niemand. */
export const kaperbar = (k: Kind): boolean => isUnitKind(k) && UNITS[k].armor === 'fahrzeug' && k !== 'sprenger';
/** Ausräuchern: so viel treibt ein Treffer dieser Waffe die Trupps im Gebäude zum Ausgang (bei 1 flüchten alle), was davon ohne neue Treffer je Sekunde abklingt, und so lange kommt danach niemand hinein */
export const AUSTREIBEN: Partial<Record<Kind, number>> = { brand: 0.12, schlacke: 0.35, moerser: 0.25, haubitze: 0.35, belagerer: 0.7, werfer: 0.13 }, AUSTREIBEN_RUHE = 0.1, AUSTREIBEN_SPERRE = 10;
/** Im Felsbunker wirkt das nur halb so stark */
export const BUNKER_DICHT = 0.5;
/** Flugzeuge mit Stellplatz: starten vom Flugplatz und kehren nach jedem Einsatz dorthin zurück. Zahl der Schüsse je Flug, beim Frachter 0 */
export const JETS: Partial<Record<Kind, number>> = { jet: 2, kraehe: 2, abfang: 6, raketer: 6, frachter: 0 };
export const isJet = (k: Kind): boolean => JETS[k] !== undefined;
/** Frachtflugzeug: Salz je Versorgungsflug und Sekunden am Boden zwischen zwei Flügen */
export const FLUG_SALZ = 120, FLUG_PAUSE = 12;
/** Raketenwerfer: Raketen je Salve und Sekunden bis zur nächsten */
export const WERFER_SALVE = 8, WERFER_PAUSE = 11;
/** Sekunden zum Nachladen, Stellplätze je Flugplatz und deren Lage zur Gebäudemitte */
export const RELOAD = 14, PADS: readonly (readonly [number, number])[] = [[-3.7, -0.5], [-1.25, -0.5], [1.2, -0.5], [3.65, -0.5]];
/** Anteil der Lebenspunkte je Sekunde, den ein Flugplatz an gelandeten Jagdbombern und wartenden Hubschraubern repariert */
export const AIR_REPAIR = 0.04;
/** Anteil des Schadens an einem besetzten Gebäude, der einen Trupp darin trifft */
export const GARRISON_HIT = 0.5;
/** Spätes Einkommen: alle ERTRAG_TAKT Sekunden Salz. je: Zuschlag für jeden gehaltenen Rohstoffpunkt, wuchs: Zuschlag für jede Minute seit dem Bau, höchstens bis max. */
export const ERTRAG_TAKT = 10, ERTRAG_MAX = 4;
export const ERTRAG: Record<ErtragKind, { salz: number; je?: number; wuchs?: number; max?: number }> = { zoll: { salz: 24, je: 5 }, tiefschacht: { salz: 30 }, kontor: { salz: 20, wuchs: 2, max: 32 } };
export const isErtrag = (k: Kind): k is ErtragKind => k in ERTRAG;
/** power: positiv = Erzeugung, negativ = Verbrauch */
export interface BuildingDef extends Def { power: number; footprint: number; /** Störmast: Umkreis, in dem Gegner schwächer treffen und Getarnte auffallen */ stoer?: number; /** nur dieses Volk baut es */ volk?: FactionId }
/** Mehr Schaden an Zielen, die eine Drohne markiert; Anteil des Schadens, den Gegner im Umkreis eines Störmasts noch anrichten */
export const MARK_BONUS = 1.15, STOER_DAMAGE = 0.75;
/** Minenfeld: Ladungen, Auslöseabstand und Wirkung einer Mine */
export const MINES = 4, MINE_REACH = 2.4, MINE_SHELL = { damage: 150, splash: 3, vsBuilding: 0, vsTruppe: 0.9 };
/** Brennende Fläche: Dauer in Sekunden, Schaden je Sekunde an Trupps, Fahrzeugen und Gebäuden */
export const FIRE_SECONDS = 9, FIRE_TRUPP = 19, FIRE_FAHRZEUG = 6, FIRE_GEBAEUDE = 12;

export const UNITS: Record<UnitKind, UnitDef> = {
  bauwagen: { name: 'Baufahrzeug', info: 'Fährt zum Bauplatz und errichtet dort Gebäude. Mehrere bauen schneller.', cost: 500, time: 14, hp: 420, radius: 1.5, sight: 18, speed: 6, from: 'kommando', armor: 'fahrzeug', builder: true },
  laster: { name: 'Förderlaster', info: 'Baut Salz ab und bringt es zum Salzwerk.', cost: 300, time: 9, hp: 260, radius: 1.3, sight: 16, speed: 7, from: 'salzwerk', armor: 'fahrzeug', capacity: 60 },
  schuetzen: { name: 'Schützentrupp', info: 'Vier Soldaten mit Gewehren. Günstig und stark gegen andere Trupps.', cost: 100, time: 5, hp: 140, radius: 1.1, sight: 20, speed: 5.5, from: 'kaserne', armor: 'trupp', weapon: { damage: 3, range: 13, cooldown: 0.4, vsBuilding: 0.9, vsTruppe: 3.7, air: 0.8 } },
  raketen: { name: 'Raketentrupp', info: 'Drei Soldaten mit Panzerabwehr. Gefährlich für Fahrzeuge und Hubschrauber, schwach gegen Trupps.', cost: 200, time: 8, hp: 120, radius: 1.1, sight: 20, speed: 5, from: 'kaserne', armor: 'trupp', weapon: { damage: 60, range: 18, cooldown: 1.9, vsBuilding: 0.9, vsTruppe: 0.3, air: 1 } },
  pioniere: { name: 'Pioniere', info: 'Reparieren, versorgen Trupps und übernehmen gegnerische Gebäude und schwer beschädigte Fahrzeuge. Unbewaffnet.', cost: 250, time: 9, hp: 160, radius: 1.1, sight: 20, speed: 6.5, from: 'kaserne', armor: 'trupp', repair: { rate: 14, range: 5 } },
  scharf: { name: 'Scharfschützen', info: 'Zwei Schützen mit großer Reichweite. Im Stand getarnt, gegen Fahrzeuge fast wirkungslos.', cost: 260, time: 11, hp: 90, radius: 0.9, sight: 28, speed: 5, from: 'kaserne', needs: ['lage'], armor: 'trupp', stealth: 'stand', weapon: { damage: 16, range: 26, cooldown: 2.4, vsBuilding: 0.1, vsTruppe: 5 } },
  sturm: { name: 'Sturmtrupp', info: 'Fünf Soldaten mit schweren Westen und Sprengladungen. Zäh und gefährlich für Gebäude.', cost: 240, time: 8, hp: 220, radius: 1.2, sight: 18, speed: 5.2, from: 'kaserne', armor: 'trupp', weapon: { damage: 14, range: 9, cooldown: 0.7, vsBuilding: 2.2, vsTruppe: 1.3 } },
  saboteure: { name: 'Saboteure', info: 'Kleiner Trupp mit Sprengladungen. Im Stand getarnt, gefährlich für Gebäude.', cost: 220, time: 9, hp: 170, radius: 1, sight: 20, speed: 6, from: 'kaserne', needs: ['lage'], armor: 'trupp', stealth: 'stand', weapon: { damage: 32, range: 10, cooldown: 1.2, vsBuilding: 2.5, vsTruppe: 1.4 } },
  moerser: { name: 'Mörserwagen', info: 'Günstiges Steilfeuer auf mittlere Entfernung. Stark gegen Trupps in Gruppen.', cost: 280, time: 9, hp: 190, radius: 1.4, sight: 20, speed: 6, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 30, range: 24, minRange: 7, cooldown: 2.6, splash: 3, vsBuilding: 1, vsTruppe: 1.4 } },
  geleit: { name: 'Geleitwagen', info: 'Schneller Radpanzer mit Maschinenkanone. Schützt Konvois und jagt Förderlaster.', cost: 200, time: 7, hp: 290, radius: 1.4, sight: 24, speed: 10.5, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 12, range: 13, cooldown: 0.6, vsBuilding: 0.6, vsTruppe: 2.6, air: 1 } },
  stoerer: { name: 'Störwagen', info: 'Legt gegnerische Gebäude und Geschütztürme in der Nähe lahm und lenkt Raketen von eigenen Einheiten ab. Unbewaffnet.', cost: 350, time: 14, hp: 240, radius: 1.4, sight: 22, speed: 6, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', jam: 18 },
  spaeher: { name: 'Spähwagen', info: 'Schneller Geländewagen mit Maschinengewehr.', cost: 150, time: 6, hp: 165, radius: 1.1, sight: 26, speed: 11, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 11, range: 13, cooldown: 0.5, vsBuilding: 0.5, vsTruppe: 1.7, air: 0.8 } },
  panzer: { name: 'Kampfpanzer', info: 'Rückgrat der Truppe. Stark gegen Fahrzeuge und Gebäude, überrollt Trupps.', cost: 350, time: 11, hp: 440, radius: 1.6, sight: 20, speed: 6.5, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 40, range: 16, cooldown: 1.5, splash: 1.5, vsBuilding: 1, vsTruppe: 0.7 } },
  haubitze: { name: 'Panzerhaubitze', info: 'Schießt sehr weit, ist aus der Nähe aber wehrlos.', cost: 420, time: 13, hp: 190, radius: 1.5, sight: 22, speed: 5.5, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', weapon: { damage: 75, range: 32, minRange: 9, cooldown: 4, splash: 3.5, vsBuilding: 1.8 } },
  bastion: { name: 'Bastion', info: 'Überschwerer Panzer. Langsam, bricht aber jede Stellung.', cost: 1100, time: 30, hp: 1500, radius: 2.3, sight: 22, speed: 4.2, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', weapon: { damage: 110, range: 19, cooldown: 2.6, splash: 3, vsBuilding: 1.5, vsTruppe: 0.8 } },
  flak: { name: 'Flakpanzer', info: 'Schnellfeuer gegen alles, was fliegt. Gegen Bodenziele schwach.', cost: 260, time: 9, hp: 250, radius: 1.4, sight: 26, speed: 7.5, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 5, range: 22, cooldown: 0.3, vsBuilding: 0.3, vsTruppe: 1.5, air: 4 } },
  heli: { name: 'Kampfhubschrauber', info: 'Fliegt über Fels und Schluchten, jagt Fahrzeuge. Wird auf seinem Platz repariert.', cost: 550, time: 16, hp: 240, radius: 1.7, sight: 24, speed: 12, from: 'flugplatz', auch: ['hubplatz', 'schmiede'], armor: 'luft', weapon: { damage: 22, range: 15, cooldown: 0.75, splash: 1, vsBuilding: 0.6, vsTruppe: 1.1, air: 0.5 } },
  jet: { name: 'Jagdbomber', info: 'Zwei schwere Raketen gegen Gebäude, danach lädt er am Flugplatz nach. Im Anflug schwer zu treffen. Braucht einen Stellplatz.', cost: 700, time: 22, hp: 310, radius: 1.5, sight: 26, speed: 24, from: 'flugplatz', needs: ['lage'], armor: 'luft', weapon: { damage: 170, range: 15, cooldown: 0.4, splash: 3.5, vsBuilding: 1.3, vsTruppe: 0.8 } },
  werkstatt: { name: 'Rüstwagen', info: 'Fahrende Werkstatt: repariert Fahrzeuge und Gebäude in der Nähe von selbst. Unbewaffnet.', cost: 300, time: 10, hp: 260, radius: 1.4, sight: 18, speed: 7, from: 'fabrik', armor: 'fahrzeug', repair: { rate: 24, range: 6, nur: 'technik' } },
  sanitaeter: { name: 'Sanitäter', info: 'Versorgen verwundete Trupps in der Nähe von selbst. Unbewaffnet.', cost: 180, time: 7, hp: 110, radius: 0.9, sight: 18, speed: 6.5, from: 'kaserne', armor: 'trupp', repair: { rate: 15, range: 6, nur: 'trupp' } },
  jaeger: { name: 'Jagdpanzer', info: 'Flacher Panzer ohne Turm. Im Stand getarnt, trifft Fahrzeuge schwer und aus großer Entfernung. Schwach gegen Trupps und Gebäude.', cost: 300, time: 10, hp: 400, radius: 1.5, sight: 24, speed: 6, from: 'fabrik', armor: 'fahrzeug', stealth: 'stand', weapon: { damage: 72, range: 22, cooldown: 2.6, vsBuilding: 0.4, vsTruppe: 0.4 } },
  brand: { name: 'Brandtrupp', info: 'Drei Soldaten mit Flammenwerfern. Setzen den Boden in Brand und treiben Trupps aus Gebäuden. Sehr kurze Reichweite.', cost: 220, time: 8, hp: 190, radius: 1.1, sight: 18, speed: 5.4, from: 'kaserne', armor: 'trupp', weapon: { damage: 9, range: 7.5, cooldown: 0.4, vsBuilding: 2.2, vsTruppe: 1.9 } },
  sprenger: { name: 'Sprengkarren', info: 'Ferngelenkter Kettenkarren voller Sprengstoff. Sieht für Gegner bis kurz vor dem Ziel aus wie ein Förderlaster. Fährt ins Ziel und zündet. Wird er vorher getroffen, geht er dort hoch.', cost: 260, time: 9, hp: 230, radius: 1.2, sight: 14, speed: 8.5, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', weapon: { damage: 380, range: 2.4, cooldown: 1, splash: 5, vsBuilding: 1.7, vsTruppe: 0.8 } },
  drohne: { name: 'Spähdrohne', info: 'Kleines Flugzeug ohne Besatzung. Markiert Gegner unter sich, die dadurch 15 % mehr Schaden nehmen, und findet Getarnte. Unbewaffnet.', cost: 180, time: 8, hp: 80, radius: 1, sight: 30, speed: 13, from: 'fabrik', armor: 'luft', mark: 13 },
  soeldner: { name: 'Söldnertrupp', info: 'Vier Profis mit Sturmgewehren und Panzerfäusten. Von Anfang an erfahren, gut gegen alles, aber teuer.', cost: 380, time: 11, hp: 230, radius: 1.1, sight: 22, speed: 6, from: 'kaserne', needs: ['lage'], armor: 'trupp', weapon: { damage: 22, range: 16, cooldown: 0.75, vsBuilding: 0.9, vsTruppe: 1.5, air: 1 } },
  elite: { name: 'Elitetrupp', info: 'Vier handverlesene Soldaten, stark gegen alles. Übernehmen schwer beschädigte gegnerische Fahrzeuge doppelt so schnell wie Pioniere. Sehr teuer.', cost: 600, time: 18, hp: 300, radius: 1.1, sight: 24, speed: 6.3, from: 'kaserne', needs: ['lage'], armor: 'trupp', weapon: { damage: 27, range: 17, cooldown: 0.7, vsBuilding: 1, vsTruppe: 1.6, air: 1 } },
  lkw: { name: 'Transport-Lkw', info: 'Vier Trupps fahren mit und schießen von der Ladefläche. Schwach gepanzert: Wird er zerstört, steigen die Überlebenden verletzt aus.', cost: 220, time: 8, hp: 280, radius: 1.5, sight: 20, speed: 8.5, from: 'fabrik', armor: 'fahrzeug' },
  abfang: { name: 'Abfangjäger', info: 'Schnellstes Flugzeug. Holt alles vom Himmel, gegen Panzer und Gebäude fast wirkungslos. Startet von selbst, wenn Flieger der Basis zu nahe kommen.', cost: 450, time: 15, hp: 200, radius: 1.4, sight: 30, speed: 28, from: 'flugplatz', armor: 'luft', weapon: { damage: 16, range: 16, cooldown: 0.25, vsBuilding: 0.2, vsTruppe: 1.6, air: 2.6 } },
  raketer: { name: 'Raketenflieger', info: 'Feuert sechs kleine Raketen auf Fahrzeugkolonnen. Langsamer als andere Flugzeuge, gegen Gebäude schwach.', cost: 600, time: 18, hp: 380, radius: 1.5, sight: 26, speed: 19, from: 'flugplatz', armor: 'luft', weapon: { damage: 60, range: 15, cooldown: 0.22, splash: 2.5, vsBuilding: 0.45, vsTruppe: 0.8 } },
  frachter: { name: 'Frachtflugzeug', info: 'Holt von selbst Salz über den Kartenrand. Trägt drei Trupps und setzt sie überall per Fallschirm ab. Unbewaffnet, leichte Beute für Flugabwehr.', cost: 500, time: 18, hp: 420, radius: 1.9, sight: 22, speed: 16, from: 'flugplatz', armor: 'luft' },
  transport: { name: 'Transporthubschrauber', info: 'Bringt drei Trupps über Berge hinweg. Türschütze gegen Trupps, gegen Panzer wehrlos.', cost: 380, time: 13, hp: 340, radius: 1.8, sight: 22, speed: 11, from: 'hubplatz', armor: 'luft', weapon: { damage: 9, range: 13, cooldown: 0.4, vsBuilding: 0.2, vsTruppe: 1.5 } },
  kundschafter: { name: 'Aufklärungshubschrauber', info: 'Klein und schnell. Sieht am weitesten, findet Getarnte und markiert Gegner für die eigene Artillerie. Unbewaffnet.', cost: 260, time: 10, hp: 130, radius: 1.2, sight: 36, speed: 15, from: 'hubplatz', armor: 'luft', mark: 15 },
  belagerer: { name: 'Belagerungsgeschütz', info: 'Schießt weiter als alles andere am Boden und zerlegt Gebäude. Sehr langsam, aus der Nähe wehrlos.', cost: 750, time: 24, hp: 300, radius: 1.9, sight: 22, speed: 3.8, from: 'geschuetz', armor: 'fahrzeug', weapon: { damage: 190, range: 44, minRange: 14, cooldown: 6, splash: 4.5, vsBuilding: 1.8, vsTruppe: 0.8 } },
  werfer: { name: 'Raketenwerfer', info: 'Acht Raketen auf einen Schlag über eine große Fläche. Danach lädt er lange nach und ist ein leichtes Ziel.', cost: 500, time: 17, hp: 280, radius: 1.6, sight: 22, speed: 6.5, from: 'geschuetz', armor: 'fahrzeug', weapon: { damage: 38, range: 30, minRange: 9, cooldown: 0.25, splash: 4, vsBuilding: 0.8, vsTruppe: 1.2 } },
  bohrer: { name: 'Bohrpanzer', info: 'Umgebaute Vortriebsmaschine. Frisst sich durch Gebäude und Panzer, muss dafür aber ganz nah heran.', cost: 800, time: 22, hp: 950, radius: 2.1, sight: 20, speed: 5.2, from: 'schmiede', armor: 'fahrzeug', weapon: { damage: 62, range: 3.5, cooldown: 0.6, vsBuilding: 1.9, vsTruppe: 0.6 } },
  flakburg: { name: 'Flakburg', info: 'Vier schwere Rohre auf einem Muldenkipper. Beherrscht den Himmel weit im Umkreis und hält auch Trupps nieder. Gegen Panzer schwach.', cost: 520, time: 16, hp: 620, radius: 2, sight: 30, speed: 5, from: 'schmiede', armor: 'fahrzeug', weapon: { damage: 8, range: 28, cooldown: 0.24, vsBuilding: 0.3, vsTruppe: 1.1, air: 3.2 } },
  besatzung: { name: 'Besatzung', info: 'Hat sich aus einem zerstörten Fahrzeug gerettet. Steigt in ein eigenes Fahrzeug um und bringt ihm ihren Dienstgrad mit.', cost: 80, time: 5, hp: 70, radius: 0.6, sight: 18, speed: 5.5, from: 'fabrik', armor: 'trupp', weapon: { damage: 4, range: 10, cooldown: 0.6, vsBuilding: 0.3, vsTruppe: 1.6 } },
  kraehe: { name: 'Nebelkrähe', info: 'Tarnkappenbomber mit zwei Gleitbomben. Im Flug unsichtbar, bis er wirft oder ihm jemand zu nahe kommt. Braucht einen Stellplatz.', cost: 800, time: 24, hp: 230, radius: 1.5, sight: 26, speed: 21, from: 'flugplatz', needs: ['lage'], armor: 'luft', stealth: 'immer', weapon: { damage: 190, range: 13, cooldown: 0.5, splash: 3, vsBuilding: 1.4, vsTruppe: 0.7 } },
  makler: { name: 'Frachtmakler', info: 'Handelt über Funk mit Frachtraum und verdient Salz, solange er steht. Zwei passen geschützt ins Lagezentrum. Unbewaffnet.', cost: 300, time: 12, hp: 90, radius: 0.8, sight: 16, speed: 5.5, from: 'kaserne', needs: ['lage'], armor: 'trupp' },
  kumpel: { name: 'Kumpelschar', info: 'Acht wütende Bergleute mit allem, was die Grube hergibt. Wer fällt, wird außerhalb des Kampfes nach und nach ersetzt.', cost: 320, time: 12, hp: 340, radius: 1.6, sight: 18, speed: 5.8, from: 'kaserne', needs: ['lage'], armor: 'trupp', weapon: { damage: 9, range: 10, cooldown: 0.35, vsBuilding: 1, vsTruppe: 1.5, air: 0.4 } },
  krad: { name: 'Kradtrupp', info: 'Geländemotorrad mit Beiwagen und Maschinengewehr, das schnellste Fahrzeug am Boden. Ein Trupp fährt mit und schießt unterwegs.', cost: 170, time: 6, hp: 160, radius: 1, sight: 26, speed: 13, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 9, range: 12, cooldown: 0.5, vsBuilding: 0.4, vsTruppe: 1.7, air: 0.6 } },
  schuetzin: { name: 'Silja Krogh', info: 'Meisterschützin, nur einmal vorhanden. Schaltet alle 20 Sekunden den Fahrer eines Fahrzeugs aus: Es steht still, und jeder Pioniertrupp kann es übernehmen. Im Stand getarnt.', cost: 600, time: 22, hp: 170, radius: 0.6, sight: 30, speed: 6.2, from: 'kaserne', needs: ['lage'], armor: 'trupp', stealth: 'stand', weapon: { damage: 32, range: 28, cooldown: 1.8, vsBuilding: 0.1, vsTruppe: 5 } },
  sprengmeister: { name: 'Bruno Esch', info: 'Sprengmeister, nur einmal vorhanden. Legt auf Befehl alle 25 Sekunden eine schwere Ladung an ein Gebäude und mäht Trupps mit dem Trommelgewehr nieder.', cost: 600, time: 22, hp: 260, radius: 0.6, sight: 22, speed: 6.2, from: 'kaserne', needs: ['lage'], armor: 'trupp', weapon: { damage: 13, range: 14, cooldown: 0.25, vsBuilding: 0.4, vsTruppe: 2.2, air: 0.6 } },
  agentin: { name: 'Mirea Voss', info: 'Agentin, nur einmal vorhanden und auch im Laufen getarnt. Übernimmt Gebäude aus der Ferne, legt Fahrzeuge lahm und stiehlt Salz aus Salzwerk, Zentrale und Handelsgebäuden. Unbewaffnet.', cost: 600, time: 22, hp: 150, radius: 0.6, sight: 24, speed: 6.6, from: 'kaserne', needs: ['lage'], armor: 'trupp', stealth: 'immer' },
  rollbunker: { name: 'Rollbunker', info: 'Fahrender Unterstand mit Maschinengewehr. Drei Trupps schießen aus seinen Scharten und sind darin gut geschützt. Nur bei Ragna Thoma.', cost: 420, time: 14, hp: 640, radius: 1.8, sight: 20, speed: 4.8, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', weapon: { damage: 10, range: 14, cooldown: 0.5, vsBuilding: 0.4, vsTruppe: 1.9, air: 0.6 } },
  habicht: { name: 'Habicht', info: 'Gepanzerter Sturmhubschrauber. Drei Trupps fliegen mit und schießen aus der Luft, dazu zwei Bordkanonen. Nur bei Till Rabenau.', cost: 650, time: 18, hp: 400, radius: 1.8, sight: 24, speed: 11, from: 'hubplatz', needs: ['lage'], armor: 'luft', weapon: { damage: 13, range: 14, cooldown: 0.4, vsBuilding: 0.5, vsTruppe: 1.5, air: 0.6 } },
  lanze: { name: 'Fernlanze', info: 'Startet eine einzelne schwere Rakete, die weiter fliegt als alles andere. Braucht jemanden, der das Ziel sieht, und lädt lange nach. Nur bei Edda Vessin.', cost: 900, time: 26, hp: 260, radius: 1.8, sight: 20, speed: 4.6, from: 'geschuetz', needs: ['lage'], armor: 'fahrzeug', weapon: { damage: 420, range: 60, minRange: 18, cooldown: 15, splash: 6, vsBuilding: 1.6, vsTruppe: 0.7 } },
  zwilling: { name: 'Zwillingspanzer', info: 'Zwei Rohre, doppelte Platten. Schwerer als der Kampfpanzer, leichter als die Bastion, und die Besatzung schweißt nach dem Gefecht selbst. Nur bei Gerold Stahr.', cost: 620, time: 18, hp: 820, radius: 1.9, sight: 20, speed: 5.4, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', weapon: { damage: 42, range: 16.5, cooldown: 0.9, splash: 1.6, vsBuilding: 1.1, vsTruppe: 0.7 } },
  maulwurf: { name: 'Maulwurf', info: 'Gräbt sich dicht unter der Oberfläche voran und bleibt dabei unsichtbar, bis Gegner fast darauf stehen. Bringt vier Trupps hinter die Front. Unbewaffnet. Nur bei Mara Flinz.', cost: 350, time: 13, hp: 420, radius: 1.6, sight: 16, speed: 6.4, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', stealth: 'immer' },
  flicken: { name: 'Flickenpanzer', info: 'Aus Wracks zusammengeschweißt und billig. Schweißt sich nach jedem Abschuss neue Teile an: Das heilt ihn, und er steigt dreimal so schnell im Dienstgrad. Nur bei Odo Krahl.', cost: 280, time: 8, hp: 320, radius: 1.5, sight: 20, speed: 7, from: 'fabrik', armor: 'fahrzeug', weapon: { damage: 32, range: 15, cooldown: 1.4, splash: 1.2, vsBuilding: 1, vsTruppe: 0.9 } },
  hornisse: { name: 'Hornisse', info: 'Kleine Kampfdrohne ohne Besatzung. Billig, wendig und im Schwarm gefährlich, hält aber fast nichts aus. Braucht keinen Stellplatz. Nur bei Livia Serrano.', cost: 230, time: 7, hp: 110, radius: 1, sight: 22, speed: 14, from: 'flugplatz', armor: 'luft', weapon: { damage: 9, range: 12, cooldown: 0.4, vsBuilding: 0.5, vsTruppe: 1.4, air: 1 } },
  schild: { name: 'Schildwache', info: 'Vier Mann hinter schweren Schilden. Trupps im Umkreis von 8 Metern nehmen 25 % weniger Schaden. Nur bei Cem Aydar.', cost: 340, time: 11, hp: 400, radius: 1.2, sight: 18, speed: 4.8, from: 'kaserne', needs: ['lage'], armor: 'trupp', weapon: { damage: 10, range: 10, cooldown: 0.4, vsBuilding: 0.6, vsTruppe: 1.8 } },
  rausch: { name: 'Rauschwagen', info: 'Richtet einen Funkstoß auf ein Fahrzeug, das danach 6 Sekunden stillsteht. Gegen Trupps wirkungslos, Gebäude knistern nur. Nur bei Iva Lindqvist.', cost: 480, time: 15, hp: 280, radius: 1.5, sight: 24, speed: 6.2, from: 'fabrik', needs: ['lage'], armor: 'fahrzeug', weapon: { damage: 14, range: 20, cooldown: 5, vsBuilding: 0.5, vsTruppe: 0.2 } },
  schlacke: { name: 'Schlackenwagen', info: 'Schleudert glühende Schlacke, die am Boden weiterbrennt. Sperrt Wege und räuchert Stellungen aus, trifft Fahrende kaum.', cost: 480, time: 15, hp: 420, radius: 1.8, sight: 22, speed: 5, from: 'schmiede', armor: 'fahrzeug', weapon: { damage: 38, range: 24, minRange: 6, cooldown: 4, splash: 3.5, vsBuilding: 1.4, vsTruppe: 1.2 } },
};

export const BUILDINGS: Record<BuildingKind, BuildingDef> = {
  kommando: { name: 'Kommandozentrale', info: 'Herz der Basis. Bildet Baufahrzeuge aus und nimmt notfalls Salz an.', cost: 2000, time: 60, hp: 5000, radius: 4, sight: 30, power: 20, footprint: 4 },
  kraftwerk: { name: 'Kraftwerk', info: 'Liefert Strom für die Basis.', cost: 250, time: 9, hp: 1000, radius: 2.4, sight: 14, power: 40, footprint: 2 },
  salzwerk: { name: 'Salzwerk', info: 'Nimmt Salz an und baut Förderlaster. Der erste ist inklusive.', cost: 600, time: 15, hp: 1900, radius: 3.2, sight: 16, power: -15, footprint: 3 },
  kaserne: { name: 'Kaserne', info: 'Bildet Trupps aus.', cost: 300, time: 10, hp: 1500, radius: 2.4, sight: 16, power: -10, footprint: 2 },
  fabrik: { name: 'Fahrzeugwerk', info: 'Baut Kampffahrzeuge.', cost: 500, time: 14, hp: 2100, radius: 3.4, sight: 16, power: -20, footprint: 3, needs: ['kaserne'] },
  lage: { name: 'Lagezentrum', info: 'Schaltet schwere Einheiten und die Kommandofähigkeiten frei. Hier wird geforscht.', cost: 800, time: 20, hp: 1400, radius: 2.4, sight: 20, power: -20, footprint: 2, needs: ['fabrik'] },
  turm: { name: 'Geschützturm', info: 'Verteidigt die Umgebung, trifft Hubschrauber aber schlecht. Braucht Strom.', cost: 350, time: 10, hp: 1100, radius: 1.8, sight: 24, power: -15, footprint: 2, weapon: { damage: 42, range: 21, cooldown: 1.2, vsBuilding: 1, air: 0.6 } },
  flakturm: { name: 'Flakturm', info: 'Holt Hubschrauber und Flugzeuge weit im Umkreis herunter. Gegen Panzer und Gebäude fast wirkungslos. Braucht Strom.', cost: 300, time: 10, hp: 950, radius: 1.8, sight: 28, power: -10, footprint: 2, needs: ['kaserne'], weapon: { damage: 6, range: 27, cooldown: 0.3, vsBuilding: 0.2, vsTruppe: 0.8, air: 4 } },
  attrappe: { name: 'Turmattrappe', info: 'Sieht für Gegner aus wie ein Geschützturm und zieht ihr Feuer auf sich. Schießt nicht, braucht keinen Strom und hält wenig aus.', cost: 80, time: 4, hp: 420, radius: 1.8, sight: 14, power: 0, footprint: 2, needs: ['kaserne'], volk: 'thalvor' },
  bunker: { name: 'Felsbunker', info: 'Drei Trupps schießen aus sicherer Deckung. Hält sehr viel aus und braucht keinen Strom.', cost: 300, time: 10, hp: 1700, radius: 2.2, sight: 20, power: 0, footprint: 2, needs: ['kaserne'], volk: 'halmark' },
  minen: { name: 'Minenfeld', info: 'Vier versteckte Minen gegen alles, was darüberfährt. Gegner sehen sie erst aus der Nähe, eigene Einheiten kommen gefahrlos durch.', cost: 150, time: 6, hp: 120, radius: 2, sight: 6, power: 0, footprint: 2, needs: ['kaserne'], volk: 'halmark' },
  stollen: { name: 'Stolleneingang', info: 'Alle Eingänge sind unter Tage verbunden: Trupps gehen am einen hinein und kommen am anderen heraus. Platz für sechs.', cost: 300, time: 10, hp: 1500, radius: 2.4, sight: 16, power: 0, footprint: 2, needs: ['kaserne'], volk: 'varnholt' },
  mast: { name: 'Störmast', info: 'Stört die Zielgeräte: Gegner im Umkreis richten 25 % weniger Schaden an, Getarnte fallen auf. Braucht Strom.', cost: 350, time: 11, hp: 900, radius: 1.8, sight: 24, power: -15, footprint: 2, needs: ['fabrik'], stoer: 19, volk: 'thalvor' },
  flugplatz: { volk: 'thalvor', name: 'Flugplatz', info: 'Baut Flugzeuge und Kampfhubschrauber. Vier Stellplätze zum Nachladen und Reparieren.', cost: 800, time: 20, hp: 1900, radius: 4, sight: 22, power: -25, footprint: 4, needs: ['fabrik'] },
  hubplatz: { volk: 'halmark', name: 'Hubschrauberplatz', info: 'Baut Transport- und Aufklärungshubschrauber und repariert sie.', cost: 450, time: 14, hp: 1300, radius: 3, sight: 20, power: -20, footprint: 3, needs: ['fabrik'] },
  geschuetz: { volk: 'halmark', name: 'Geschützwerkstatt', info: 'Baut Raketenwerfer und Belagerungsgeschütze, die weiter schießen als jeder Turm.', cost: 650, time: 18, hp: 1800, radius: 3.4, sight: 18, power: -25, footprint: 4, needs: ['lage'] },
  schmiede: { volk: 'varnholt', name: 'Grubenschmiede', info: 'Rüstet Bergbaumaschinen um: Bohrpanzer, Flakburg und Schlackenwagen.', cost: 650, time: 18, hp: 2300, radius: 3.4, sight: 18, power: -25, footprint: 4, needs: ['fabrik'] },
  zoll: { volk: 'halmark', name: 'Zollstation', info: 'Kassiert alle 10 Sekunden 24 Salz Wegzoll und 5 weitere für jeden gehaltenen Rohstoffpunkt. Höchstens vier.', cost: 900, time: 24, hp: 1500, radius: 3.2, sight: 18, power: -15, footprint: 3, needs: ['lage'] },
  tiefschacht: { volk: 'varnholt', name: 'Tiefschacht', info: 'Fördert alle 10 Sekunden 30 Salz aus einer Sohle, die nie versiegt. Höchstens vier.', cost: 900, time: 24, hp: 1900, radius: 3.2, sight: 16, power: -25, footprint: 3, needs: ['lage'] },
  kontor: { volk: 'thalvor', name: 'Handelskontor', info: 'Bringt alle 10 Sekunden 20 Salz. Mit jeder Minute wächst die Kundschaft und der Ertrag, bis auf 32 Salz. Höchstens vier.', cost: 900, time: 24, hp: 1250, radius: 3.2, sight: 18, power: -20, footprint: 3, needs: ['lage'] },
  haus: { name: 'Wohnhaus', info: 'Zwei Trupps können sich darin verschanzen und herausschießen. Feuer und Artillerie treiben sie hinaus.', cost: 0, time: 1, hp: 900, radius: 2.6, sight: 18, power: 0, footprint: 2 },
  blockwerk: { name: 'Blockwerk', info: 'Schleudert Granitblöcke aus dem Gebirge, die eine Schneise durch die Gegnerbasis rollen. Der Gegner sieht das Bauwerk und seinen Countdown.', cost: 1500, time: 40, hp: 2600, radius: 4, sight: 18, power: -40, footprint: 4, needs: ['lage'], volk: 'halmark' },
  grubenkopf: { name: 'Grubenkopf', info: 'Schickt eine Vortriebsmaschine unter das Ziel und lässt den Boden einbrechen. Der Gegner sieht das Bauwerk und seinen Countdown.', cost: 1500, time: 40, hp: 2600, radius: 4, sight: 18, power: -40, footprint: 4, needs: ['lage'], volk: 'varnholt' },
  schwarmhof: { name: 'Schwarmhof', info: 'Startet einen Schwarm Lieferdrohnen mit Sprengladung in ein großes Gebiet. Der Gegner sieht das Bauwerk und seinen Countdown.', cost: 1500, time: 40, hp: 2600, radius: 4, sight: 18, power: -40, footprint: 4, needs: ['lage'], volk: 'thalvor' },
};

/** Ausbau eines einzelnen Gebäudes, einmal je Gebäude. power: zusätzlicher Strom, range und damage: Faktor auf die Waffe */
export interface AusbauDef { name: string; /** Wirkung in zwei, drei Wörtern für die Karte */ kurz: string; info: string; cost: number; time: number; power?: number; range?: number; damage?: number }
/** Wer hier ein Gebäude einträgt, bekommt die Ausbaukarte in dessen Auswahl von selbst */
export const AUSBAU: Partial<Record<BuildingKind, AusbauDef>> = {
  kraftwerk: { name: 'Zweite Turbine', kurz: '+20 Strom', info: 'Dieses Kraftwerk liefert 20 Strom mehr.', cost: 150, time: 12, power: 20 },
  turm: { name: 'Feuerleitgerät', kurz: 'Weiter, härter', info: 'Dieser Turm schießt ein Zehntel weiter und trifft ein Fünftel härter.', cost: 200, time: 12, range: 1.1, damage: 1.2 },
};
/**
 * Aufsätze: Jedes Fahrzeug dieser Arten trägt höchstens einen, montiert wird unterwegs und nur im Gefecht.
 * hp, speed, damage: Faktoren; seats: Trupps, die aus dem Fahrzeug mitschießen; regen: Anteil der Lebenspunkte je Sekunde außerhalb des Kampfes;
 * waffe: zweite Waffe, die von selbst schießt, und nach welcher Art sie klingt und aussieht; horn: Umkreis, in dem eigene Einheiten schneller schießen
 */
export interface AufsatzDef { name: string; kurz: string; info: string; cost: number; time: number; hp?: number; speed?: number; damage?: number; seats?: number; regen?: number; waffe?: { art: UnitKind; w: WeaponDef }; horn?: number }
export const AUFSAETZE: Record<AufsatzId, AufsatzDef> = {
  flakkranz: { name: 'Flakkranz', kurz: 'Gegen Flieger', info: 'Zwillingsflak auf dem Heck. Schießt von selbst auf alles, was fliegt, und hält Trupps nieder.', cost: 250, time: 10, waffe: { art: 'flak', w: { damage: 4, range: 21, cooldown: 0.3, vsBuilding: 0.1, vsTruppe: 1.4, air: 4 } } },
  scharten: { name: 'Schartenkasten', kurz: 'Platz für 2 Trupps', info: 'Gepanzerter Kasten auf dem Heck. Zwei Trupps fahren mit und schießen daraus.', cost: 200, time: 10, seats: 2 },
  signalhorn: { name: 'Signalhorn', kurz: 'Alle schießen schneller', info: 'Das Horn der alten Schachtanlagen. Eigene Einheiten im Umkreis von 11 Metern schießen 12 % schneller.', cost: 300, time: 10, horn: 11 },
  geschuetzkorb: { name: 'Geschützkorb', kurz: 'Mehr Feuerkraft', info: 'Schwere Türkanonen auf beiden Seiten: zweieinhalbfacher Schaden.', cost: 180, time: 9, damage: 2.5 },
  panzerwanne: { name: 'Panzerwanne', kurz: 'Hält mehr aus', info: 'Platten unter Rumpf und Kabine: 50 % mehr Lebenspunkte, dafür 8 % langsamer.', cost: 160, time: 9, hp: 1.5, speed: 0.92 },
  flickdrohne: { name: 'Flickdrohne', kurz: 'Repariert von selbst', info: 'Kleine Drohne, die den Panzer außerhalb des Kampfes laufend repariert.', cost: 100, time: 8, regen: 0.02 },
  schussdrohne: { name: 'Schussdrohne', kurz: 'Zweite Waffe', info: 'Kleine Drohne mit Maschinengewehr. Schießt von selbst, am besten auf Trupps.', cost: 120, time: 8, waffe: { art: 'hornisse', w: { damage: 4, range: 15, cooldown: 0.4, vsBuilding: 0.3, vsTruppe: 2.4, air: 1 } } },
};
export const AUFSATZ: Partial<Record<Kind, readonly AufsatzId[]>> = { bastion: ['flakkranz', 'scharten', 'signalhorn'], transport: ['geschuetzkorb', 'panzerwanne'], panzer: ['flickdrohne', 'schussdrohne'] };
/** Welche Aufsätze gibt es für diese Art bei diesem Volk? Die Drohnen am Kampfpanzer baut nur Thalvor. */
export const aufsaetzeVon = (k: Kind, f: FactionId): readonly AufsatzId[] => (k === 'panzer' && f !== 'thalvor' ? [] : AUFSATZ[k] ?? []);
/** Signalhorn und Zusammenhalt: Faktor auf die Schussfolge */
export const HORN = 1.12, ZUSAMMENHALT = 1.12;
/** Zusammenhalt (nur Varnholt): so viele weitere eigene Trupps müssen in diesem Umkreis stehen */
export const HALT_ZAHL = 3, HALT_R = 8;
/** Störwagen: eigene Einheiten in diesem Umkreis trifft von Raketen nur dieser Anteil des Schadens */
export const ABLENK_R = 11, ABLENK = 0.6;
export const RAKETE: ReadonlySet<Kind> = new Set<Kind>(['raketen', 'raketer', 'jet', 'heli', 'werfer', 'lanze']);
/** Jagdbomber im Anflug mit Raketen an Bord: so viel Schaden kommt noch an */
export const ANFLUG = 0.65;
/** So sehen Gegner diese Arten, bis sie ihnen auf MASKE_SICHT nahe kommen */
export const MASKE: Partial<Record<Kind, Kind>> = { sprenger: 'laster', attrappe: 'turm' };
export const MASKE_SICHT = 10;
/** Blickrichtung zu einer Ausrichtung in Vierteldrehungen, gezählt wie Entity.heading */
export const dirAngle = (dir: number): number => (dir * Math.PI) / 2;

/** kommando zuletzt: teuer, aber so lässt sich eine zweite Basis gründen */
export const BUILD_ORDER: BuildingKind[] = ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm', 'flakturm', 'bunker', 'minen', 'stollen', 'mast', 'attrappe', 'flugplatz', 'hubplatz', 'geschuetz', 'schmiede', 'zoll', 'tiefschacht', 'kontor', 'kommando', 'blockwerk', 'grubenkopf', 'schwarmhof'];
/** Reiseflughöhe in Metern, nur für Darstellung und Bedienung; die Regeln kennen nur Entity.alt */
export const liftOf = (e: { kind?: Kind; alt?: number }): number => (e.alt ?? 0) * (!e.kind || !isUnitKind(e.kind) || UNITS[e.kind].armor !== 'luft' ? 0 : isJet(e.kind) ? 8.5 : e.kind === 'drohne' || e.kind === 'kundschafter' ? 7 : 6);
export const isUnitKind = (k: Kind): k is UnitKind => k in UNITS;
export const defOf = (k: Kind): UnitDef | BuildingDef => (isUnitKind(k) ? UNITS[k] : BUILDINGS[k]);

export const MAPS: Record<MapKind, { name: string; info: string }> = {
  paesse: { name: 'Gebirgspässe', info: 'Zwei Gebirgszüge mit mehreren Pässen. Ausgewogen, gut zum Verteidigen.' },
  pfanne: { name: 'Offene Salzpfanne', info: 'Weites, flaches Land mit wenigen Felsen und mehr Salz in der Mitte. Schnelle Angriffe von allen Seiten.' },
  schlucht: { name: 'Enge Schlucht', info: 'Dicke Felsmassive mit nur zwei versetzten Durchgängen je Seite. Wer die Engstellen hält, bestimmt das Gefecht.' },
  oase: { name: 'Wüste mit Oase', info: 'Dünen und Tafelberge. Wer die Oase hält, hat Wasser, und alle eigenen Truppen erholen sich.' },
  hochgebirge: { name: 'Verschneites Hochgebirge', info: 'Schroffe Kämme und Schneefelder. Die Kohlengruben liefern Strom für die Basis.' },
  revier: { name: 'Altes Bergbaurevier', info: 'Halden, Tagebaue und Fördertürme. Erz macht Kampffahrzeuge günstiger.' },
  stadt: { name: 'Handelsstadt', info: 'Straßen und Häuser, in denen sich Trupps verschanzen. Die Frachtlager bringen laufend Nachschub.' },
};
/** Um so viel weiter decken Bodenfahrzeuge nachts mit Scheinwerfern auf, für alle Seiten gleich */
export const SCHEINWERFER_SICHT = 1.25;
export const TAGESZEITEN: Record<Tageszeit, string> = { morgen: 'Morgen', mittag: 'Mittag', abend: 'Abend', nacht: 'Nacht' };
export const JAHRESZEITEN: Record<Jahreszeit, string> = { fruehling: 'Frühling', sommer: 'Sommer', herbst: 'Herbst', winter: 'Winter' };
export const WETTER: Record<WetterArt, { name: string; info: string; /** Sichtfaktor auf dem Höhepunkt, für beide Seiten gleich */ sicht: number }> = {
  klar: { name: 'Klar', info: 'Freie Sicht die ganze Partie.', sicht: 1 },
  nebel: { name: 'Nebel', info: 'Nebelbänke ziehen auf und ab und verkürzen die Sicht für beide Seiten.', sicht: 0.65 },
  schneesturm: { name: 'Schneesturm', info: 'Schneestürme ziehen auf und ab und verkürzen die Sicht für beide Seiten.', sicht: 0.55 },
  sandsturm: { name: 'Sandsturm', info: 'Sandstürme ziehen auf und ab und verkürzen die Sicht für beide Seiten.', sicht: 0.55 },
};
/** Welches Wetter zu Landschaft und Jahreszeit passt, klar geht immer */
export function wetterFuer(map: MapKind, zeit: Jahreszeit): WetterArt[] {
  if (map === 'oase') return ['klar', 'sandsturm'];
  if (map === 'hochgebirge') return zeit === 'sommer' ? ['klar', 'nebel'] : ['klar', 'nebel', 'schneesturm'];
  if (zeit === 'winter') return ['klar', 'nebel', 'schneesturm'];
  if (map === 'revier' || map === 'stadt') return ['klar', 'nebel'];
  return zeit === 'sommer' ? ['klar', 'sandsturm'] : ['klar', 'nebel', 'sandsturm'];
}
/** Anteil des Bodens unter Schnee, 0..1 */
export const schneeAuf = (map: MapKind, zeit: Jahreszeit): number => (map === 'oase' ? 0 : map === 'hochgebirge' ? { fruehling: 0.6, sommer: 0.3, herbst: 0.7, winter: 1 }[zeit] : zeit === 'winter' ? 0.85 : 0);

/** Besondere Rohstoffe: für jedes Volk dieselbe Wirkung, je gehaltenem Punkt */
export const ROHSTOFFE: Record<Rohstoff, { name: string; ort: string; info: string; farbe: string }> = {
  wasser: { name: 'Wasser', ort: 'Oase', info: 'Alle eigenen Einheiten erholen sich außerhalb des Kampfes.', farbe: '#58c4e8' },
  kohle: { name: 'Kohle', ort: 'Kohlengrube', info: 'Mehr Strom für die Basis.', farbe: '#b9b2a6' },
  erz: { name: 'Erz', ort: 'Erzgrube', info: 'Kampffahrzeuge kosten weniger.', farbe: '#e08a4a' },
  fracht: { name: 'Fracht', ort: 'Frachtlager', info: 'Regelmäßig trifft eine Lieferung Salz ein.', farbe: '#e6c65a' },
};
/** Sekunden bis zur Einnahme, wenn nur eine Seite im Kreis steht */
export const PUNKT_ZEIT = 8;
/** Anteil der Lebenspunkte je Sekunde, Strom, Preisnachlass, Salz je Lieferung und Abstand der Lieferungen in Sekunden; je Punkt */
export const WASSER_HEILT = 0.002, KOHLE_STROM = 20, ERZ_RABATT = 0.05, FRACHT_SALZ = 50, FRACHT_TAKT = 45;


/** Faktor auf die Salzmenge der Karte je Schwierigkeit, gilt für beide Seiten */
export const RICH: Record<Difficulty, number> = { leicht: 1.25, normal: 0.9, schwer: 0.65 };
/** Im Gefecht auf Schwer holt der Computer mehr aus jeder Ladung, sonst zahlt sich sein großer Fuhrpark bei knappem Salz nicht aus */
export const HARD_YIELD = 1.25;
/** Sekunden, die ein Pioniertrupp zum Übernehmen braucht; jeder weitere (höchstens CAPTURE_CREW) hilft halb so viel mit */
export const CAPTURE_TIME: Record<BuildingKind, number> = { kommando: 24, kraftwerk: 10, salzwerk: 10, kaserne: 12, fabrik: 14, lage: 14, turm: 10, flakturm: 10, attrappe: 6, flugplatz: 16, bunker: 10, minen: 5, stollen: 10, mast: 10, hubplatz: 14, geschuetz: 14, schmiede: 14, zoll: 12, tiefschacht: 12, kontor: 12, blockwerk: 20, grubenkopf: 20, schwarmhof: 20, haus: 10 };
export const CAPTURE_CREW = 3;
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
  halmark: { name: 'Halmark', accusative: 'die Halmark', color: '#2fc6b5', info: 'Grenzland am Gebirge. Seine Garnisonen halten die Pässe.', fahrzeugHp: 1.07, fahrzeugCost: 0.95, speed: 1, salvage: false,
    style: 'Stellungen und schwere Artillerie: Bunker, Minen, Geschützwerkstatt. In der Luft nur Transport und Aufklärung.',
    units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'sanitaeter', 'scharf', 'spaeher', 'panzer', 'jaeger', 'haubitze', 'flak', 'werkstatt', 'lkw', 'elite', 'krad', 'schuetzin', 'transport', 'kundschafter', 'werfer', 'belagerer'],
    powers: ['aufklaerung', 'trommelfeuer', 'steinschlag'], turmRange: 1.2 },
  varnholt: { name: 'Varnholt', accusative: 'Varnholt', color: '#e2573b', info: 'Bergbaustaat, dessen Gruben ohne die Bahn stillstehen.', fahrzeugHp: 1.2, fahrzeugCost: 1.04, speed: 0.95, salvage: true,
    style: 'Schwere Fahrzeuge, Feuer und Sprengstoff, Spezialpanzer aus der Grubenschmiede. Fliegt nicht, hat aber die stärkste Flugabwehr.',
    units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'sanitaeter', 'sturm', 'brand', 'moerser', 'panzer', 'sprenger', 'bastion', 'flak', 'werkstatt', 'lkw', 'elite', 'kumpel', 'sprengmeister', 'bohrer', 'flakburg', 'schlacke'],
    powers: ['versorgung', 'bergung', 'grubenbruch'], turmRange: 1 },
  thalvor: { name: 'Thalvor', accusative: 'Thalvor', color: '#9a6cf0', info: 'Logistikkonzern mit eigenem Werkschutz. Ihm gehören die Züge.', fahrzeugHp: 0.86, fahrzeugCost: 1, speed: 1.1, salvage: false,
    style: 'Tempo, Störfunk und als einziges Volk ein voller Flugplatz. Die Fahrzeuge halten weniger aus.',
    units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'pioniere', 'sanitaeter', 'saboteure', 'soeldner', 'geleit', 'panzer', 'stoerer', 'drohne', 'flak', 'werkstatt', 'lkw', 'elite', 'makler', 'agentin', 'heli', 'abfang', 'raketer', 'jet', 'kraehe', 'frachter'],
    powers: ['konvoi', 'funkstoerung', 'frachtschwarm'], turmRange: 1 },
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
  /** nur Superwaffen: Bauwerk, das sie auflädt; ihre Wartezeit beginnt voll, wenn es fertig ist, und von vorn, wenn es fällt */
  site?: SonderbauKind;
  /** nur Superwaffen: was dagegen hilft */
  counter?: string;
}
/**
 * Ladezeit jeder Superwaffe in Sekunden, für alle Völker gleich; Forschung ändert daran nichts. Jede weitere Ladung
 * desselben Bauwerks geht um SUPER_FASTER schneller, bis SUPER_LEAST: so enden auch festgefahrene Partien.
 */
export const SUPER_CHARGE = 270, SUPER_FASTER = 45, SUPER_LEAST = 135;
export const POWERS: Record<PowerId, PowerDef> = {
  aufklaerung: { name: 'Aufklärungsflug', info: 'Deckt ein Gebiet auf und enttarnt alles darin.', cost: 100, cooldown: 70, r: 22, seconds: 20 },
  versorgung: { name: 'Feldversorgung', info: 'Repariert Fahrzeuge und versorgt Trupps in einem Gebiet.', cost: 300, cooldown: 120, r: 12, seconds: 12 },
  trommelfeuer: { name: 'Trommelfeuer', info: 'Nach drei Sekunden Vorwarnung schlagen Granaten in einem Gebiet ein.', cost: 400, cooldown: 150, r: 11, seconds: 7 },
  bergung: { name: 'Großbergung', info: 'Räumt alle Wracks in einem Gebiet und schreibt ihr Salz gut.', cost: 50, cooldown: 100, r: 16, seconds: 3 },
  konvoi: { name: 'Nachschubkonvoi', info: 'Zwei Geleitwagen und ein beladener Förderlaster fahren vom Kartenrand zur Basis.', cost: 500, cooldown: 200, r: 0, seconds: 0 },
  funkstoerung: { name: 'Funkstörung', info: 'Legt gegnerische Gebäude in einem Gebiet lahm.', cost: 300, cooldown: 130, r: 13, seconds: 15 },
  absetzung: { name: 'Absetzung', info: 'Trupps springen über dem Ziel ab.', cost: 0, cooldown: 240, r: 6, seconds: 4 },
  minensperre: { name: 'Minensperre', info: 'Legt zwei Minenfelder am Ziel.', cost: 0, cooldown: 200, r: 7, seconds: 3 },
  ausbruch: { name: 'Stollenausbruch', info: 'Bergleute graben sich am Ziel aus dem Boden.', cost: 0, cooldown: 240, r: 5, seconds: 4 },
  grubengas: { name: 'Grubengas', info: 'Eine Gaswolke, in der Trupps rasch umkommen. Trifft auch eigene.', cost: 0, cooldown: 220, r: 10, seconds: 16 },
  tiefflug: { name: 'Tiefflug', info: 'Jagdflieger beschießen einen Streifen quer durch das Ziel.', cost: 0, cooldown: 200, r: 9, seconds: 5 },
  kurzschluss: { name: 'Kurzschluss', info: 'Legt nach zwei Sekunden Fahrzeuge und Gebäude im Umkreis lahm, auch eigene.', cost: 0, cooldown: 270, r: 13, seconds: 14 },
  steinschlag: { name: 'Steinschlag', info: 'Sieben Granitblöcke schlagen auf und rollen vom Blockwerk weg geradeaus durch alles hindurch.', cost: 0, cooldown: SUPER_CHARGE, r: 26, seconds: 8, site: 'blockwerk', counter: 'Fels und Gebirge halten die Blöcke auf. Truppen weichen zur Seite aus.' },
  grubenbruch: { name: 'Grubenbruch', info: 'Eine Vortriebsmaschine gräbt sich zum Ziel. Dort bricht der Boden ein und hält Truppen fest.', cost: 0, cooldown: SUPER_CHARGE, r: 14, seconds: 8, site: 'grubenkopf', counter: 'Pioniere im Zielgebiet stützen den Boden ab. Fällt oder stockt der Grubenkopf, bleibt die Maschine stecken.' },
  frachtschwarm: { name: 'Frachtschwarm', info: 'Vierzig Drohnen suchen sich in einem großen Gebiet einzeln ihre Ziele.', cost: 0, cooldown: SUPER_CHARGE, r: 22, seconds: 15, site: 'schwarmhof', counter: 'Flakpanzer und Raketentrupps schießen Drohnen ab.' },
};
export const isSuper = (p: PowerId): p is SuperId => POWERS[p].site !== undefined;
/** Darf dieses Volk das Gebäude überhaupt bauen? */
/** Kleine eigene Gebäude einzelner Völker, beliebig viele; dazu kommt je Volk ein Sonderbau für die Superwaffe */
export const SPEZIAL: ReadonlySet<BuildingKind> = new Set<BuildingKind>(['bunker', 'minen', 'stollen', 'mast', 'flakturm', 'attrappe', 'flugplatz', 'hubplatz', 'geschuetz', 'schmiede', 'zoll', 'tiefschacht', 'kontor']);
/** Bauwerk einer Superwaffe: nur eines zur gleichen Zeit */
export const isSonderbau = (k: Kind): boolean => !isUnitKind(k) && BUILDINGS[k].volk !== undefined && !SPEZIAL.has(k);
export const buildsKind = (f: FactionId, k: BuildingKind): boolean => (BUILDINGS[k].volk ?? f) === f;

/** Wirkung aller erforschten Stufen zusammen; Faktoren außer regen (Anteil der Lebenspunkte je Sekunde) und income (Salz je Sekunde) */
export interface Boost {
  damage: number; hp: number; range: number; speed: number; rate: number; regen: number;
  /** Schaden, den stehende Einheiten abbekommen */ dug: number;
  production: number; /** Türme und Fertigung laufen auch ohne genug Strom */ emergency: boolean;
  haul: number; power: number; cooldown: number; area: number; salvage: number; income: number;
  /** nur im Zweig spezial, damage gilt dort allein den eigenen Sonderwaffen des Volks (EIGEN) */
  mine: number; /** Schaden an Trupps in Gebäuden */ garrison: number; /** Minen je Sekunde, die von selbst nachgelegt werden */ refill: number;
  /** Dauer und Schaden von Bränden */ burn: number; fire: number; /** Heilung im Stollen, Anteil je Sekunde */ heal: number;
  /** Umkreis von Drohne und Störmast */ mark: number; stoer: number; /** zusätzlicher Schaden an markierten Zielen */ sign: number; /** Dienstgrade, die Söldner zusätzlich mitbringen */ vet: number;
}
export interface TechStep { name: string; info: string; add: Partial<Boost> }
export interface TechDef { name: string; info: string; steps: TechStep[]; /** Stufe 4 gehört jedem Volk allein */ last: Record<FactionId, TechStep>; /** Stufen 1 bis 3, wenn auch sie je Volk verschieden sind */ eigen?: Record<FactionId, TechStep[]> }
/** Endphase im Gefecht: ab dieser Sekunde nehmen Gebäude mehr Schaden, höchstens SIEGE_MAX-fach; der Zuwachs von 1 dauert SIEGE_STEP Sekunden */
export const SIEGE_FROM = 900, SIEGE_STEP = 300, SIEGE_MAX = 4;
export const TECH_IDS: TechId[] = ['trupps', 'fahrzeuge', 'gebaeude', 'versorgung', 'spezial'];
/** Sonderwaffen, die der Forschungszweig spezial stärkt */
export const EIGEN: ReadonlySet<Kind> = new Set<Kind>(['jaeger', 'brand', 'sprenger', 'soeldner']);
/** Preis und Forschungszeit in Sekunden je Stufe */
export const TECH_COST = [200, 350, 550, 900], TECH_TIME = [25, 35, 45, 60];
export const TECHS: Record<TechId, TechDef> = {
  trupps: { name: 'Soldaten', info: 'Alle Trupps, auch die im Feld.', steps: [
    { name: 'Bessere Munition', info: '15 % mehr Schaden.', add: { damage: 1.15 } },
    { name: 'Schutzwesten', info: '20 % mehr Lebenspunkte.', add: { hp: 1.2 } },
    { name: 'Zielfernrohre', info: '10 % mehr Reichweite.', add: { range: 1.1 } }],
    last: {
      halmark: { name: 'Feldbefestigung', info: 'Stehende Trupps erleiden 30 % weniger Schaden.', add: { dug: 0.7 } },
      varnholt: { name: 'Grubenwehr', info: 'Weitere 30 % mehr Lebenspunkte.', add: { hp: 1.3 } },
      thalvor: { name: 'Werksdrill', info: 'Trupps laufen und schießen 15 % schneller.', add: { speed: 1.15, rate: 1.15 } },
    } },
  fahrzeuge: { name: 'Fahrzeuge', info: 'Alle Fahrzeuge und Flugzeuge, auch die im Einsatz.', steps: [
    { name: 'Wuchtgeschosse', info: '12 % mehr Schaden.', add: { damage: 1.12 } },
    { name: 'Zusatzpanzerung', info: '15 % mehr Lebenspunkte.', add: { hp: 1.15 } },
    { name: 'Starke Motoren', info: '10 % mehr Tempo.', add: { speed: 1.1 } }],
    last: {
      halmark: { name: 'Feuerleitrechner', info: '12 % mehr Reichweite.', add: { range: 1.12 } },
      varnholt: { name: 'Bordwerkstatt', info: 'Fahrzeuge reparieren sich außerhalb des Kampfes selbst.', add: { regen: 0.015 } },
      thalvor: { name: 'Schnelllader', info: 'Fahrzeuge schießen 18 % schneller.', add: { rate: 1.18 } },
    } },
  gebaeude: { name: 'Gebäude', info: 'Alle Gebäude, auch die schon stehenden.', steps: [
    { name: 'Stahlbeton', info: '25 % mehr Lebenspunkte.', add: { hp: 1.25 } },
    { name: 'Schichtbetrieb', info: 'Alle Gebäude bilden Einheiten 20 % schneller aus.', add: { production: 1.2 } },
    { name: 'Schwere Geschütze', info: 'Geschütztürme richten 25 % mehr Schaden an.', add: { damage: 1.25 } }],
    last: {
      halmark: { name: 'Höhenradar', info: 'Geschütztürme schießen 15 % weiter.', add: { range: 1.15 } },
      varnholt: { name: 'Grubenstrom', info: 'Türme und Fertigung laufen auch bei Strommangel weiter.', add: { emergency: true } },
      thalvor: { name: 'Wartungsvertrag', info: 'Gebäude reparieren sich außerhalb des Kampfes selbst.', add: { regen: 0.01 } },
    } },
  versorgung: { name: 'Versorgung', info: 'Salz, Strom und Kommandofähigkeiten.', steps: [
    { name: 'Größere Kipper', info: 'Jede Ladung bringt 15 % mehr Salz.', add: { haul: 1.15 } },
    { name: 'Neue Turbinen', info: 'Kraftwerke liefern 25 % mehr Strom.', add: { power: 1.25 } },
    { name: 'Eingespielter Stab', info: 'Fähigkeiten sind 20 % schneller wieder bereit.', add: { cooldown: 0.8 } }],
    last: {
      halmark: { name: 'Vorgeschobene Beobachter', info: 'Fähigkeiten wirken in einem 25 % größeren Umkreis.', add: { area: 1.25 } },
      varnholt: { name: 'Schmelzöfen', info: 'Geborgene Wracks bringen 60 % mehr Salz.', add: { salvage: 1.6 } },
      thalvor: { name: 'Frachtverträge', info: 'Der Konzern überweist jede Sekunde 2 Salz.', add: { income: 2 } },
    } },
  spezial: { name: 'Eigene Waffen', info: 'Was nur dein Volk hat.', steps: [],
    eigen: {
      halmark: [
        { name: 'Doppelte Ladung', info: 'Minen richten 40 % mehr Schaden an.', add: { mine: 1.4 } },
        { name: 'Schießscharten', info: 'Trupps in Gebäuden bekommen nur noch halb so viel ab.', add: { garrison: 0.5 } },
        { name: 'Hartkern', info: 'Jagdpanzer richten 20 % mehr Schaden an.', add: { damage: 1.2 } }],
      varnholt: [
        { name: 'Zähes Brandöl', info: 'Flächen brennen 50 % länger.', add: { burn: 1.5 } },
        { name: 'Grubenlazarett', info: 'Trupps in den Stollen werden geheilt.', add: { heal: 0.04 } },
        { name: 'Schwere Ladung', info: 'Brandtrupps und Sprengkarren richten 20 % mehr Schaden an.', add: { damage: 1.2 } }],
      thalvor: [
        { name: 'Bessere Kameras', info: 'Drohnen markieren in einem 30 % größeren Umkreis.', add: { mark: 1.3 } },
        { name: 'Starke Sender', info: 'Störmasten wirken 25 % weiter.', add: { stoer: 1.25 } },
        { name: 'Gefahrenzulage', info: 'Söldner richten 20 % mehr Schaden an.', add: { damage: 1.2 } }],
    },
    last: {
      halmark: { name: 'Minenleger', info: 'Minenfelder legen alle 25 Sekunden eine Mine nach.', add: { refill: 1 / 25 } },
      varnholt: { name: 'Glutnester', info: 'Feuer richtet 50 % mehr Schaden an.', add: { fire: 1.5 } },
      thalvor: { name: 'Zielübertragung', info: 'Markierte Ziele nehmen weitere 10 % mehr Schaden. Neue Söldner kommen als Veteranen.', add: { sign: 0.1, vet: 1 } },
    } },
};
export const techStep = (t: TechId, tier: number, f: FactionId): TechStep => (tier >= 4 ? TECHS[t].last[f] : (TECHS[t].eigen?.[f] ?? TECHS[t].steps)[tier - 1]!);
export const boostOf = (t: TechId, tier: number, f: FactionId, chef: ChefId | null = null, mehr: Partial<Boost>[] = []): Boost => {
  const b: Boost = { damage: 1, hp: 1, range: 1, speed: 1, rate: 1, regen: 0, dug: 1, production: 1, emergency: false, haul: 1, power: 1, cooldown: 1, area: 1, salvage: 1, income: 0,
    mine: 1, garrison: 1, refill: 0, burn: 1, fire: 1, heal: 0, mark: 1, stoer: 1, sign: 0, vet: 0 };
  const adds = Array.from({ length: tier }, (_, i) => techStep(t, i + 1, f).add), own = chef && CHEFS[chef].boost[t];
  if (own) adds.push(own);
  adds.push(...mehr);
  for (const add of adds) {
    const { regen = 0, income = 0, refill = 0, heal = 0, sign = 0, vet = 0, emergency = false, ...mul } = add;
    b.regen += regen; b.income += income; b.refill += refill; b.heal += heal; b.sign += sign; b.vet += vet; b.emergency ||= emergency;
    for (const k of Object.keys(mul) as (keyof typeof mul)[]) b[k] *= mul[k]!;
  }
  return b;
};
export const techOf = (k: Kind): TechId => (!isUnitKind(k) ? 'gebaeude' : UNITS[k].armor === 'trupp' ? 'trupps' : 'fahrzeuge');

/** Kommandanten im freien Spiel. Jeder stärkt seine Seite an einer Stelle und schwächt sie an einer anderen; die Wirkung kommt zur Forschung dazu. */
export interface ChefDef {
  volk: FactionId; name: string; beiname: string;
  /** ein Satz zur Person */ info: string;
  plus: string[]; minus: string[];
  boost: Partial<Record<TechId, Partial<Boost>>>;
  /** Faktoren auf Preise */ preis?: Partial<Record<UnitKind, number>>;
  /** Einheiten, die nur unter diesem Kommandanten dazukommen oder fehlen */ mit?: UnitKind[]; ohne?: UnitKind[];
}
export const CHEFS: Record<ChefId, ChefDef> = {
  thoma: { volk: 'halmark', name: 'Ragna Thoma', beiname: 'Die Mauer', info: 'Hat elf Winter lang denselben Pass gehalten.',
    plus: ['Gebäude halten 25 % mehr aus', 'Geschütztürme richten 25 % mehr Schaden an', 'Baut Rollbunker'], minus: ['Fahrzeuge sind 5 % langsamer'],
    boost: { gebaeude: { hp: 1.25, damage: 1.25 }, fahrzeuge: { speed: 0.95 } }, mit: ['rollbunker'] },
  rabenau: { volk: 'halmark', name: 'Till Rabenau', beiname: 'Der Jäger', info: 'Führt vom offenen Hubschrauber aus und kennt jeden Pfad.',
    plus: ['Baut Kampfhubschrauber und den Habicht', 'Trupps laufen 10 % schneller und halten 15 % mehr aus'], minus: ['Gebäude halten 15 % weniger aus', 'Keine Belagerungsgeschütze'],
    boost: { trupps: { speed: 1.1, hp: 1.15 }, gebaeude: { hp: 0.85 } }, mit: ['heli', 'habicht'], ohne: ['belagerer'] },
  vessin: { volk: 'halmark', name: 'Edda Vessin', beiname: 'Fernfeuer', info: 'Rechnet Flugbahnen im Kopf und sieht den Gegner selten aus der Nähe.',
    plus: ['Fahrzeuge schießen 15 % weiter', 'Geschütze und Raketenwerfer kosten 20 % weniger', 'Baut die Fernlanze'], minus: ['Fahrzeuge halten 8 % weniger aus', 'Keine Transporthubschrauber'],
    boost: { fahrzeuge: { range: 1.15, hp: 0.92 } }, preis: { haubitze: 0.8, werfer: 0.8, belagerer: 0.8 }, mit: ['lanze'], ohne: ['transport'] },
  stahr: { volk: 'varnholt', name: 'Gerold Stahr', beiname: 'Der Amboss', info: 'Kam vom Schmiedehammer zur Truppe und baut Panzer, wie andere Tresore bauen.',
    plus: ['Fahrzeuge halten 15 % mehr aus', 'Bohrpanzer und Bastion kosten 12 % weniger', 'Baut Zwillingspanzer'], minus: ['Fahrzeuge sind 12 % langsamer'],
    boost: { fahrzeuge: { hp: 1.15, speed: 0.88 } }, preis: { bohrer: 0.88, bastion: 0.88 }, mit: ['zwilling'] },
  flinz: { volk: 'varnholt', name: 'Mara Flinz', beiname: 'Unter Tage', info: 'Kennt die alten Stollen besser als jede Karte und traut nichts, was fliegt.',
    plus: ['Trupps halten 20 % mehr aus und schießen 10 % schneller', 'Flakpanzer und Flakburg kosten 30 % weniger', 'Baut den Maulwurf'], minus: ['Fahrzeuge halten 12 % weniger aus'],
    boost: { trupps: { hp: 1.2, rate: 1.1 }, fahrzeuge: { hp: 0.88 } }, preis: { flak: 0.7, flakburg: 0.7 }, mit: ['maulwurf'] },
  krahl: { volk: 'varnholt', name: 'Odo Krahl', beiname: 'Der Schrottmeister', info: 'Wirft nichts weg. Selbst abgestürzte Hubschrauber fliegen bei ihm wieder.',
    plus: ['Geborgene Wracks bringen 40 % mehr Salz, jede Ladung 5 % mehr', 'Baut geflickte Kampfhubschrauber in der Grubenschmiede und Flickenpanzer'], minus: ['Trupps richten 20 % weniger Schaden an', 'Keine Bastion'],
    boost: { versorgung: { haul: 1.05, salvage: 1.4 }, trupps: { damage: 0.8 } }, mit: ['heli', 'flicken'], ohne: ['bastion'] },
  serrano: { volk: 'thalvor', name: 'Livia Serrano', beiname: 'Eilzustellung', info: 'Leitete die Luftfracht des Konzerns. Pünktlichkeit ist für sie eine Waffe.',
    plus: ['Alle Flugzeuge kosten 15 % weniger', 'Alle Gebäude bilden 12 % schneller aus', 'Baut Hornissen'], minus: ['Trupps halten 15 % weniger aus', 'Keine Störwagen'],
    boost: { gebaeude: { production: 1.12 }, trupps: { hp: 0.85 } }, preis: { heli: 0.85, jet: 0.85, kraehe: 0.85, abfang: 0.85, raketer: 0.85, frachter: 0.85 }, mit: ['hornisse'], ohne: ['stoerer'] },
  aydar: { volk: 'thalvor', name: 'Cem Aydar', beiname: 'Werkschutz', info: 'Bezahlt gut und verlangt viel. Fliegen lässt er andere.',
    plus: ['Trupps halten 15 % mehr aus und schießen 10 % schneller', 'Söldner kosten 20 % weniger', 'Baut Schildwachen'], minus: ['Keine Jagdbomber, Raketenflieger und Nebelkrähen'],
    boost: { trupps: { hp: 1.15, rate: 1.1 } }, preis: { soeldner: 0.8 }, mit: ['schild'], ohne: ['jet', 'raketer', 'kraehe'] },
  lindqvist: { volk: 'thalvor', name: 'Iva Lindqvist', beiname: 'Rauschen', info: 'Hört jeden Funkspruch mit und sorgt dafür, dass der Gegner keinen mehr hört.',
    plus: ['Drohnen und Störmasten wirken 25 % weiter', 'Fähigkeiten sind 20 % schneller bereit', 'Baut Rauschwagen'], minus: ['Gebäude halten 20 % weniger aus', 'Keine Frachtflugzeuge'],
    boost: { spezial: { mark: 1.25, stoer: 1.25 }, versorgung: { cooldown: 0.8 }, gebaeude: { hp: 0.8 } }, mit: ['rausch'], ohne: ['frachter'] },
};
export const CHEF_IDS = Object.keys(CHEFS) as ChefId[];
export const chefsOf = (f: FactionId): ChefId[] => CHEF_IDS.filter((c) => CHEFS[c].volk === f);
/** Einheiten, die ein Volk unter diesem Kommandanten im freien Spiel bauen kann */
export const unitsOf = (f: FactionId, chef: ChefId | null = null): UnitKind[] => {
  const c = chef && CHEFS[chef]; return c ? [...FACTIONS[f].units.filter((k) => !c.ohne?.includes(k)), ...(c.mit ?? [])] : FACTIONS[f].units;
};
/** Baut dieses Gebäude die Einheit? */
export const madeAt = (k: UnitKind, b: Kind): boolean => UNITS[k].from === b || !!UNITS[k].auch?.includes(b as Werk);

/** Dienstgrade: nötiger Wert der Abschüsse als Vielfaches des eigenen Preises; je Grad mehr Schaden und Lebenspunkte, der höchste heilt sich */
export const RANKS = ['', 'Erfahren', 'Veteran', 'Elite'];
export const RANK_AT = [0, 1, 2.5, 5], RANK_BONUS = 0.1, RANK_REGEN = 0.01;

/** Preis einer Einheit für ein Volk; rabatt aus PlayerState.rabatt */
export const costOf = (f: FactionId, k: UnitKind, rabatt = 1, chef: ChefId | null = null, faktor = 1): number => {
  const d = UNITS[k];
  const kampf = d.armor !== 'trupp' && !d.builder && !d.capacity;
  return Math.round((d.cost * (kampf ? FACTIONS[f].fahrzeugCost * rabatt : 1) * ((chef && CHEFS[chef].preis?.[k]) || 1) * faktor) / 5) * 5;
};

/** Bei jeder Änderung an Regeln, Werten, Karten oder Missionen erhöhen: alte Spielstände passen dann nicht mehr. */
export const SAVE_VERSION = 34;
