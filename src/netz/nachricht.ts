import { VORTEILE } from '../shared/vorteile';
import { AUFSAETZE, BUILDINGS, CHEFS, FACTIONS, JAHRESZEITEN, MAPS, POWERS, SAVE_VERSION, TAGESZEITEN, TECH_IDS, UNITS, WETTER } from '../shared/data';
import type { ChefId, Command, FactionId, NewGameOptions, Vec2 } from '../shared/types';

/** Fassung des Spiels: Nur wer dieselbe hat, rechnet dieselbe Partie */
export const FASSUNG = `${SAVE_VERSION}-${__BAU__}`;

/** Alles, was zwischen den beiden Geräten hin- und hergeht */
export type Nachricht =
  /** Gast meldet sich; wer weist ihn nach einem Abbruch wieder aus */
  | { t: 'hallo'; v: string; wer: string }
  /** Raum passt nicht: andere Fassung oder schon besetzt */
  | { t: 'nein'; grund: 'fassung' | 'voll' }
  /** Karte, Volk und Kommandant des Gastgebers */
  | { t: 'raum'; opts: NewGameOptions }
  /** Volk und Kommandant des Gastes */
  | { t: 'wahl'; volk: FactionId; chef: ChefId; bereit: boolean }
  | { t: 'start'; opts: NewGameOptions; nr: number }
  /** Zug n einer Seite; a = Zug, in dem der Absender gerade steht */
  | { t: 'zug'; nr: number; n: number; a: number; c: Command[] }
  /** Prüfsumme zu Beginn von Zug n */
  | { t: 'summe'; nr: number; n: number; s: number }
  /** nach einem Abbruch: Züge ab n noch einmal schicken */
  | { t: 'ab'; nr: number; n: number }
  | { t: 'auf'; nr: number }
  | { t: 'revanche'; nr: number }
  | { t: 'ping'; z: number }
  | { t: 'pong'; z: number }
  | { t: 'tschuess' };

/** Ohne 0, O, 1 und I, damit man den Code auch am Telefon durchsagen kann */
const ZEICHEN = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LAENGE = 6;
export function neuerCode(): string {
  // 256 ist ein Vielfaches von 32, darum sind alle Zeichen gleich wahrscheinlich
  return [...crypto.getRandomValues(new Uint8Array(CODE_LAENGE))].map(b => ZEICHEN[b % ZEICHEN.length]).join('');
}
/** Eingabe auf gültige Zeichen kürzen */
export const codeAus = (s: string): string => [...s.toUpperCase()].filter(c => ZEICHEN.includes(c)).join('').slice(0, CODE_LAENGE);
export const einladung = (code: string): string => `${location.origin}${location.pathname}#raum=${code}`;
export const codeAusHash = (hash: string): string | null => { const c = codeAus(/^#raum=([^&]*)/.exec(hash)?.[1] ?? ''); return c.length === CODE_LAENGE ? c : null; };

// ---- Prüfen ------------------------------------------------------------------
// Was der andere schickt, kann falsch oder böswillig sein. Beide Seiten prüfen gleich, sonst liefen die Partien auseinander.
const hat = (o: object, k: unknown): k is string => typeof k === 'string' && Object.hasOwn(o, k);
const ganz = (v: unknown): v is number => Number.isInteger(v) && Math.abs(v as number) < 1e9;
const ort = (v: unknown): Vec2 | null => { const p = v as Vec2 | null; return p && typeof p === 'object' && Number.isFinite(p.x) && Number.isFinite(p.z) && Math.abs(p.x) < 1e4 && Math.abs(p.z) < 1e4 ? { x: p.x, z: p.z } : null; };

/** Nur bekannte Befehle mit gültigen Feldern, sonst null */
export function sauber(roh: unknown): Command | null {
  if (!roh || typeof roh !== 'object') return null;
  const c = roh as Record<string, unknown>, bid = c.buildingId, ziel = c.targetId;
  const ids = Array.isArray(c.ids) && c.ids.length <= 400 && c.ids.every(ganz) ? c.ids.slice() as number[] : null;
  switch (c.type) {
    case 'move': { const to = ort(c.to); return ids && to ? { type: 'move', ids, to, ...(c.attackMove === true ? { attackMove: true } : {}) } : null; }
    case 'attack': case 'repair': case 'enter': case 'capture': case 'construct': return ids && ganz(ziel) ? { type: c.type, ids, targetId: ziel } : null;
    case 'harvest': return ids && ganz(c.saltId) ? { type: 'harvest', ids, saltId: c.saltId } : null;
    case 'salvage': return ids && ganz(c.wreckId) ? { type: 'salvage', ids, wreckId: c.wreckId } : null;
    case 'leave': case 'stop': return ids ? { type: c.type, ids } : null;
    case 'build': { const at = ort(c.at); return ids && at && hat(BUILDINGS, c.kind) ? { type: 'build', ids, kind: c.kind as keyof typeof BUILDINGS, at, ...(ganz(c.dir) && c.dir >= 0 && c.dir < 4 ? { dir: c.dir } : {}) } : null; }
    case 'train': return ganz(bid) && hat(UNITS, c.kind) ? { type: 'train', buildingId: bid, kind: c.kind as keyof typeof UNITS } : null;
    case 'cancelTrain': return ganz(bid) && ganz(c.index) && c.index >= 0 ? { type: 'cancelTrain', buildingId: bid, index: c.index } : null;
    case 'rally': { const to = ort(c.to); return ganz(bid) && to ? { type: 'rally', buildingId: bid, to } : null; }
    case 'sell': case 'upgrade': case 'cancelUpgrade': return ganz(bid) ? { type: c.type, buildingId: bid } : null;
    case 'aufsatz': return ganz(c.id) && (c.aufsatz === null || hat(AUFSAETZE, c.aufsatz)) ? { type: 'aufsatz', id: c.id, aufsatz: c.aufsatz as keyof typeof AUFSAETZE | null } : null;
    case 'research': { const tech = TECH_IDS.find(t => t === c.tech); return tech ? { type: 'research', tech } : null; }
    case 'vorteil': return hat(VORTEILE, c.id) ? { type: 'vorteil', id: c.id as keyof typeof VORTEILE } : null;
    case 'cancelResearch': return { type: 'cancelResearch' };
    case 'power': { if (!hat(POWERS, c.power)) return null; const at = c.at === undefined ? undefined : ort(c.at); return at === null ? null : { type: 'power', power: c.power as keyof typeof POWERS, ...(at ? { at } : {}) }; }
    default: return null; // alles andere gibt es nur in Missionen
  }
}

/** Volk mit passendem Kommandanten */
export const passt = (volk: unknown, chef: unknown): boolean => hat(FACTIONS, volk) && hat(CHEFS, chef) && CHEFS[chef as ChefId].volk === volk;

/** Partie aus der Nachricht des Gastgebers; null, wenn etwas nicht stimmt. Ohne Gegner, solange der Gast noch wählt. */
export function sauberePartie(roh: unknown, mitGast: boolean): NewGameOptions | null {
  if (!roh || typeof roh !== 'object') return null;
  const o = roh as Record<string, unknown>;
  if (!ganz(o.seed) || o.seed < 1 || !hat(MAPS, o.map) || !passt(o.player, o.chef) || !hat(TAGESZEITEN, o.tageszeit) || !hat(JAHRESZEITEN, o.jahreszeit) || !hat(WETTER, o.wetter)) return null;
  if (mitGast && (!passt(o.enemy, o.enemyChef) || o.enemy === o.player)) return null;
  return {
    seed: o.seed, difficulty: 'normal', duell: true, big: o.big === true, map: o.map, tageszeit: o.tageszeit, jahreszeit: o.jahreszeit, wetter: o.wetter, player: o.player, chef: o.chef,
    ...(mitGast ? { enemy: o.enemy, enemyChef: o.enemyChef } : {}),
  } as NewGameOptions;
}
