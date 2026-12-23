import { EPILOG } from '../campaign/epilog';
import { SAVE_VERSION } from '../shared/data';
import type { GameEvent, GameState, NewGameOptions, SaveGame } from '../shared/types';

/**
 * Checkpoints der Kampagnen. Ein Stand ist das Befehlsprotokoll (siehe SaveGame), ein früherer Punkt derselben
 * Partie also nur dessen Anfang: Je Mission liegt ein Protokoll im Speicher, dazu die Punkte darin.
 */
export interface Checkpoint {
  /** Schritt und Länge des Protokolls bis dahin */
  tick: number; n: number;
  /** Missionsuhr in Sekunden */
  uhr: number;
  text: string;
}
export interface CheckpointRecord { at: number; save: SaveGame; /** älteste zuerst, nie leer */ punkte: Checkpoint[] }

/** so viele Punkte je Mission und so viele Missionen bleiben liegen */
const PUNKTE = 6, MISSIONEN = 4;
/** Sekunden zwischen zwei Punkten */
const ABSTAND = 30;
/** Ohne neues Ziel kommt nach dieser Zeit ein Zwischenstand, aber nur nach etwas Ruhe */
const SPAETESTENS = 240, RUHE = 12;
const PRE = 'gezeitenwerk.checkpoint.';

// ---- Wann gesichert wird --------------------------------------------------------

/** Achtet in einer Mission auf wichtige Stellen */
export class Wegmarken {
  private zuletzt: number;
  private angriff = -Infinity;
  private offen: { text: string; rang: number } | null = null;
  private frage = false;

  constructor(st: GameState) { this.zuletzt = st.time; }

  /** Nach jedem Bild aufrufen; liefert die Beschriftung, wenn jetzt ein Checkpoint fällig ist */
  pruefe(events: readonly GameEvent[], st: GameState): string | null {
    const m = st.mission;
    if (!m || m.id === EPILOG.id) return null;
    for (const e of events) {
      if (e.type === 'underAttack' && e.side === 0) this.angriff = st.time;
      else if (e.type === 'objective' && e.status !== 'gescheitert') {
        const o = m.objectives.find((x) => x.id === e.id);
        if (o) this.merke(e.status === 'erfuellt' ? `Erfüllt: ${o.text}` : `Neues Ziel: ${o.text}`, e.status === 'erfuellt' ? 2 : o.optional ? 0 : 1);
      }
    }
    if (this.frage && !m.frage) this.merke('Nach deiner Entscheidung', 3);
    this.frage = !!m.frage;
    // Nie mitten in einer Szene oder vor einer offenen Frage, und nie, wenn schon alles verloren ist
    if (st.winner !== null || m.szene || m.frage || m.objectives.some((o) => !o.optional && o.status === 'gescheitert')) return null;
    const her = st.time - this.zuletzt;
    if (her < ABSTAND) return null;
    const text = this.offen?.text ?? (her >= SPAETESTENS && st.time - this.angriff >= RUHE ? 'Zwischenstand' : null);
    if (text) { this.zuletzt = st.time; this.offen = null; }
    return text;
  }
  private merke(text: string, rang: number): void { if (rang > 0 && rang >= (this.offen?.rang ?? 0)) this.offen = { text, rang }; }
}

// ---- Speicher -------------------------------------------------------------------

export function readCheckpoints(mission: string): CheckpointRecord | null {
  try {
    const r = JSON.parse(localStorage.getItem(PRE + mission) ?? 'null') as CheckpointRecord | null, g = r?.save;
    if (!r || !g || g.version !== SAVE_VERSION || g.opts?.mission !== mission || !Array.isArray(g.log) || !Array.isArray(r.punkte)) return null;
    const punkte = r.punkte.filter((p) => Number.isInteger(p.tick) && Number.isInteger(p.n) && p.n <= g.log.length && p.tick <= g.tick && typeof p.text === 'string');
    return punkte.length ? { ...r, punkte } : null;
  } catch { return null; }
}
export function clearCheckpoints(mission: string): void { try { localStorage.removeItem(PRE + mission); } catch { /* privater Modus */ } }
export function clearAllCheckpoints(): void { try { for (const k of schluessel()) localStorage.removeItem(k); } catch { /* privater Modus */ } }
const schluessel = (): string[] => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).filter((k) => k.startsWith(PRE));

/** Punkte des alten Stands, die auch auf dem Weg des neuen liegen */
function gemeinsam(alt: CheckpointRecord | null, neu: SaveGame): Checkpoint[] {
  if (!alt || JSON.stringify(alt.save.opts) !== JSON.stringify(neu.opts)) return [];
  const a = alt.save.log, b = neu.log;
  let n = 0;
  while (n < a.length && n < b.length && JSON.stringify(a[n]) === JSON.stringify(b[n])) n++;
  return alt.punkte.filter((p) => p.n <= n && p.tick < neu.tick && (b[p.n]?.tick ?? Infinity) >= p.tick);
}

/** Neuen Punkt ablegen; false, wenn der Speicher fehlt oder voll ist */
export function writeCheckpoint(save: SaveGame, uhr: number, text: string): boolean {
  const id = save.opts.mission;
  if (!id) return false;
  const punkte = [...gemeinsam(readCheckpoints(id), save), { tick: save.tick, n: save.log.length, uhr, text }].slice(-PUNKTE);
  const rec = JSON.stringify({ at: Date.now(), save, punkte } satisfies CheckpointRecord);
  const lege = (): boolean => { try { localStorage.setItem(PRE + id, rec); return true; } catch { return false; } };
  // Nur die zuletzt gespielten Missionen behalten; ist der Speicher voll, weichen auch diese
  if (!raeume(id, MISSIONEN - 1)) return false;
  return lege() || (raeume(id, 0) && lege());
}
function raeume(ausser: string, bleiben: number): boolean {
  try {
    const alter = (k: string): number => { try { return Number(JSON.parse(localStorage.getItem(k)!).at) || 0; } catch { return 0; } };
    const andere = schluessel().filter((k) => k !== PRE + ausser);
    if (andere.length > bleiben) for (const { k } of andere.map((k) => ({ k, at: alter(k) })).sort((a, b) => b.at - a.at).slice(bleiben)) localStorage.removeItem(k);
    return true;
  } catch { return false; }
}

/** Spielstand genau an diesem Punkt */
export const saveAt = (r: CheckpointRecord, p: Checkpoint): SaveGame => ({ ...r.save, tick: p.tick, log: r.save.log.slice(0, p.n) });

/** Gehört der Stand zum selben Anlauf: gleiche Mission und gleiche Schwierigkeit? */
export const passt = (r: CheckpointRecord | null, o: NewGameOptions): r is CheckpointRecord => !!r && r.save.opts.difficulty === o.difficulty;
