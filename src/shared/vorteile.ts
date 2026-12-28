/**
 * Generalspunkte. Wer im Gefecht Einheiten und Gebäude des Gegners zerstört, sammelt Ruhm und steigt im Rang; jeder Rang bringt Punkte,
 * und jeder Punkt kauft einen Vorteil. Jedes Volk hat eine eigene Tafel, jeder Kommandant dazu einen Vorteil, den nur er kennt.
 * In Missionen gibt es sie nicht, deren Stärke steht im Drehbuch.
 */
import type { Boost } from './data';
import type { ChefId, FactionId, PlayerState, PowerId, TechId, UnitKind, VorteilId } from './types';

/** Ruhm bis zum Rang (Salzwert der zerstörten Gegner) und Punkte, die er bringt. Der erste Punkt ist von Anfang an da. */
export const RANG_AB = [0, 1200, 3000, 5500, 9000], RANG_PUNKTE = [1, 1, 2, 1, 2];
export const RAENGE = ['Hauptmann', 'Major', 'Oberst', 'General', 'Marschall'];
export const RANG_MAX = RANG_AB.length;

export interface VorteilDef {
  /** Rang, ab dem man ihn nehmen kann */ rang: 1 | 3 | 5;
  name: string; info: string;
  /** Was jede Stufe bringt, ein kurzer Satz je Stufe */ stufen: string[];
  volk: FactionId; chef?: ChefId;
  /** schaltet eine Fähigkeit frei */ power?: PowerId;
  /** wirkt wie Forschung, je Stufe einmal */ boost?: Partial<Record<TechId, Partial<Boost>>>;
  /** neue Einheiten dieser Arten kommen mit mindestens diesem Dienstgrad */ vet?: { kinds: UnitKind[]; rank: number };
  /** Faktoren auf Preise, je Stufe einmal */ preis?: Partial<Record<UnitKind, number>>;
  /** Anteil vom Wert jedes Abschusses, der als Salz zurückkommt, je Stufe */ beute?: number[];
}

const FLIEGER: UnitKind[] = ['heli', 'jet', 'kraehe', 'abfang', 'raketer', 'frachter'];
export const VORTEILE: Record<VorteilId, VorteilDef> = {
  // Halmark
  gebirgsdrill: { volk: 'halmark', rang: 1, name: 'Gebirgsdrill', info: 'Neue Trupps haben schon einen Winter am Pass hinter sich.', stufen: ['Trupps aus der Kaserne kommen erfahren'],
    vet: { kinds: ['schuetzen', 'raketen', 'scharf', 'sanitaeter', 'pioniere'], rank: 1 } },
  spaehkette: { volk: 'halmark', rang: 1, name: 'Späherkette', info: 'Beobachter auf jedem Grat.', stufen: ['Aufklärungsflug kostet nichts und deckt ein 40 % größeres Gebiet auf'] },
  salve: { volk: 'halmark', rang: 3, name: 'Geschlossene Salve', info: 'Jede Batterie im Tal schießt mit.', stufen: ['Trommelfeuer: 40 % mehr Granaten', '80 % mehr Granaten', '120 % mehr Granaten'] },
  absetzung: { volk: 'halmark', rang: 3, name: 'Absetzung', info: 'Gebirgsjäger springen über dem Ziel ab.', stufen: ['Zwei Trupps', 'Drei Trupps', 'Vier Trupps, einer davon Elite'], power: 'absetzung' },
  minensperre: { volk: 'halmark', rang: 3, name: 'Minensperre', info: 'Ein Flugzeug legt Minenfelder, wo der Gegner durchmuss.', stufen: ['Zwei Minenfelder'], power: 'minensperre' },
  richtmeister: { volk: 'halmark', rang: 5, name: 'Richtmeister', info: 'Nur die Besten kommen an die schweren Rohre.', stufen: ['Haubitzen, Raketenwerfer und Belagerungsgeschütze kommen als Veteranen'],
    vet: { kinds: ['haubitze', 'werfer', 'belagerer'], rank: 2 } },
  // Varnholt
  meisterbrief: { volk: 'varnholt', rang: 1, name: 'Meisterbrief', info: 'Am Steuer sitzt nur, wer den Panzer selbst geschweißt hat.', stufen: ['Kampfpanzer und Mörserwagen kommen erfahren'],
    vet: { kinds: ['panzer', 'moerser'], rank: 1 } },
  schrottpraemie: { volk: 'varnholt', rang: 1, name: 'Schrottprämie', info: 'Die Grube zahlt für jeden Abschuss.', stufen: ['5 % vom Wert jedes Abschusses als Salz', '10 %', '18 %'], beute: [0.05, 0.1, 0.18] },
  flickzeug: { volk: 'varnholt', rang: 3, name: 'Großes Flickzeug', info: 'Schweißbrenner für jede Kolonne.', stufen: ['Feldversorgung heilt 50 % schneller und repariert auch Gebäude', '100 % schneller', '150 % schneller'] },
  ausbruch: { volk: 'varnholt', rang: 3, name: 'Stollenausbruch', info: 'Bergleute graben sich hinter der Front aus dem Boden.', stufen: ['Eine Kumpelschar und ein Sturmtrupp', 'Zwei Scharen und ein Sturmtrupp', 'Zwei Scharen und drei Sturmtrupps'], power: 'ausbruch' },
  grubengas: { volk: 'varnholt', rang: 3, name: 'Grubengas', info: 'Giftige Wetter steigen aus dem Boden. Trifft auch eigene Trupps.', stufen: ['Eine Gaswolke, in der Trupps rasch umkommen'], power: 'grubengas' },
  hochofen: { volk: 'varnholt', rang: 5, name: 'Meister der Schmiede', info: 'Die Grubenschmiede liefert nur noch Meisterstücke.', stufen: ['Bastion, Bohrpanzer, Flakburg und Schlackenwagen kommen als Veteranen'],
    vet: { kinds: ['bastion', 'bohrer', 'flakburg', 'schlacke'], rank: 2 } },
  // Thalvor
  vielflieger: { volk: 'thalvor', rang: 1, name: 'Vielflieger', info: 'Piloten mit zehntausend Flugstunden.', stufen: ['Hubschrauber und Flugzeuge kommen erfahren'], vet: { kinds: FLIEGER, rank: 1 } },
  dividende: { volk: 'thalvor', rang: 1, name: 'Kriegsdividende', info: 'Der Konzern schüttet aus.', stufen: ['20 Salz jede Minute', '40 Salz jede Minute', '60 Salz jede Minute'], boost: { versorgung: { income: 1 / 3 } } },
  tiefflug: { volk: 'thalvor', rang: 3, name: 'Tiefflug', info: 'Jagdflieger beschießen einen Streifen quer durch das Ziel.', stufen: ['Ein Flieger', 'Zwei Flieger', 'Drei Flieger'], power: 'tiefflug' },
  grossauftrag: { volk: 'thalvor', rang: 3, name: 'Großauftrag', info: 'Der Konvoi fährt nicht mehr allein.', stufen: ['Nachschubkonvoi mit einem Kampfpanzer dazu', 'Mit zwei Kampfpanzern dazu'] },
  kurzschluss: { volk: 'thalvor', rang: 5, name: 'Kurzschluss', info: 'Ein Impuls legt im Umkreis alles lahm, was Strom braucht, auch Eigenes.', stufen: ['Fahrzeuge und Gebäude stehen 14 Sekunden still'], power: 'kurzschluss' },
  // Kommandanten
  eisernewacht: { volk: 'halmark', chef: 'thoma', rang: 3, name: 'Eiserne Wacht', info: 'Hinter jeder Mauer steht ein Maurer.', stufen: ['Gebäude reparieren sich außerhalb des Kampfes selbst'], boost: { gebaeude: { regen: 0.01 } } },
  rotorstaffel: { volk: 'halmark', chef: 'rabenau', rang: 3, name: 'Rotorstaffel', info: 'Seine Piloten kennen jeden Pfad von oben.', stufen: ['Hubschrauber kosten 20 % weniger und kommen erfahren'],
    preis: { heli: 0.8, transport: 0.8, kundschafter: 0.8 }, vet: { kinds: ['heli', 'transport', 'kundschafter'], rank: 1 } },
  schussfolge: { volk: 'halmark', chef: 'vessin', rang: 5, name: 'Schussfolge', info: 'Die nächste Bahn ist berechnet, bevor die erste endet.', stufen: ['Fahrzeuge schießen 12 % schneller'], boost: { fahrzeuge: { rate: 1.12 } } },
  doppelplatten: { volk: 'varnholt', chef: 'stahr', rang: 5, name: 'Doppelte Platten', info: 'Noch eine Lage Stahl schadet nie.', stufen: ['Fahrzeuge halten 14 % mehr aus'], boost: { fahrzeuge: { hp: 1.14 } } },
  altestollen: { volk: 'varnholt', chef: 'flinz', rang: 3, name: 'Alte Wege', info: 'Sie weiß, wo man im Dunkeln schneller ist.', stufen: ['Trupps laufen 15 % schneller, in Gebäuden bekommen sie 40 % weniger ab'], boost: { trupps: { speed: 1.15 }, spezial: { garrison: 0.6 } } },
  zweitesleben: { volk: 'varnholt', chef: 'krahl', rang: 3, name: 'Zweites Leben', info: 'Was noch rollt, wird im Fahren geflickt.', stufen: ['Fahrzeuge reparieren sich außerhalb des Kampfes, Wracks bringen 25 % mehr Salz'], boost: { fahrzeuge: { regen: 0.008 }, versorgung: { salvage: 1.25 } } },
  expressfracht: { volk: 'thalvor', chef: 'serrano', rang: 3, name: 'Expressfracht', info: 'Lieferung noch vor der Bestellung.', stufen: ['Alle Gebäude bilden 15 % schneller aus, Flugzeuge kosten weitere 10 % weniger'],
    boost: { gebaeude: { production: 1.15 } }, preis: Object.fromEntries(FLIEGER.map((k) => [k, 0.9])) },
  handgeld: { volk: 'thalvor', chef: 'aydar', rang: 3, name: 'Handgeld', info: 'Wer gut zahlt, bekommt die Besten.', stufen: ['Söldner und Schützentrupps kommen einen Dienstgrad höher, Trupps halten 10 % mehr aus'],
    boost: { trupps: { hp: 1.1 } }, vet: { kinds: ['schuetzen', 'soeldner'], rank: 2 } },
  totenstille: { volk: 'thalvor', chef: 'lindqvist', rang: 5, name: 'Totenstille', info: 'Wo sie sendet, hört niemand mehr etwas.', stufen: ['Fähigkeiten sind 25 % schneller bereit und wirken in einem 20 % größeren Umkreis'], boost: { versorgung: { cooldown: 0.75, area: 1.2 } } },
};
export const VORTEIL_IDS = Object.keys(VORTEILE) as VorteilId[];
/** Die Tafel eines Volks: erst die Vorteile des Volks nach Rang, dann der des Kommandanten */
export const vorteileVon = (f: FactionId, chef: ChefId | null = null): VorteilId[] => VORTEIL_IDS.filter((v) => VORTEILE[v].volk === f && (!VORTEILE[v].chef || VORTEILE[v].chef === chef));

type Stufen = PlayerState['vorteile'];
export const stufe = (v: Stufen, id: VorteilId): number => v[id] ?? 0;
/** Zuschläge auf einen Forschungszweig, eine Zeile je genommene Stufe */
export const vorteilBoost = (v: Stufen, t: TechId): Partial<Boost>[] => (Object.keys(v) as VorteilId[]).flatMap((id) => { const b = VORTEILE[id].boost?.[t]; return b ? Array.from({ length: stufe(v, id) }, () => b) : []; });
/** Faktor auf den Preis einer Einheit */
export const vorteilPreis = (v: Stufen, k: UnitKind): number => (Object.keys(v) as VorteilId[]).reduce((n, id) => n * (VORTEILE[id].preis?.[k] ?? 1), 1);
/** Dienstgrad, mit dem diese Einheit mindestens kommt */
export const vorteilRang = (v: Stufen, k: UnitKind): number => (Object.keys(v) as VorteilId[]).reduce((n, id) => { const o = VORTEILE[id].vet; return o?.kinds.includes(k) ? Math.max(n, o.rank) : n; }, 0);
/** Anteil vom Wert eines Abschusses, der als Salz zurückkommt */
export const vorteilBeute = (v: Stufen): number => (Object.keys(v) as VorteilId[]).reduce((n, id) => n + (VORTEILE[id].beute?.[stufe(v, id) - 1] ?? 0), 0);
/** Stufe, mit der eine Fähigkeit wirkt: freigeschaltete ab 1, die des Volks 0, solange niemand sie verbessert hat */
const BESSER: Partial<Record<PowerId, VorteilId>> = { aufklaerung: 'spaehkette', trommelfeuer: 'salve', versorgung: 'flickzeug', konvoi: 'grossauftrag', absetzung: 'absetzung', minensperre: 'minensperre', ausbruch: 'ausbruch', grubengas: 'grubengas', tiefflug: 'tiefflug', kurzschluss: 'kurzschluss' };
export const powerStufe = (v: Stufen, p: PowerId): number => { const id = BESSER[p]; return id ? stufe(v, id) : 0; };
/** Der Aufklärungsflug kostet mit der Späherkette nichts mehr */
export const powerPreis = (v: Stufen, p: PowerId, cost: number): number => (p === 'aufklaerung' && powerStufe(v, p) ? 0 : cost);
export const powerUmkreis = (v: Stufen, p: PowerId): number => (p === 'aufklaerung' && powerStufe(v, p) ? 1.4 : 1);

/** Warum dieser Vorteil gerade nicht zu haben ist, oder null */
export function vorteilSperre(p: Pick<PlayerState, 'rang' | 'punkte' | 'vorteile'>, f: FactionId, chef: ChefId | null, id: VorteilId): string | null {
  const d = VORTEILE[id];
  if (!d || !vorteileVon(f, chef).includes(id)) return 'Diesen Vorteil gibt es hier nicht.';
  if (stufe(p.vorteile, id) >= d.stufen.length) return 'Schon vollständig genommen.';
  if (p.rang < d.rang) return `Erst ab Rang ${d.rang}: ${RAENGE[d.rang - 1]}.`;
  return p.punkte > 0 ? null : 'Kein Generalspunkt übrig. Punkte gibt es für jeden neuen Rang.';
}
/** Fortschritt zum nächsten Rang, 0 bis 1; auf dem höchsten Rang 1 */
export const rangFortschritt = (p: Pick<PlayerState, 'rang' | 'ruhm'>): number => (p.rang >= RANG_MAX ? 1 : Math.min((p.ruhm - RANG_AB[p.rang - 1]!) / (RANG_AB[p.rang]! - RANG_AB[p.rang - 1]!), 1));
