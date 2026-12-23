import type { Command, CommandResult, DuellGame, Game, Side } from '../shared/types';
import { sauber, type Nachricht } from './nachricht';

/** Schritte der Simulation je Zug: 2 mal 50 Millisekunden */
export const ZUG = 2;
const ZUG_MS = 100;
/** alle so viele Züge vergleichen beide Geräte ihren Stand */
const PRUEFUNG = 20;
/** Vorlauf in Zügen: So viel später gilt ein Befehl, damit er rechtzeitig beim anderen ist */
const VORLAUF_MIN = 2, VORLAUF_MAX = 12;

/**
 * Beide Geräte rechnen dieselbe Partie und tauschen nur Befehle aus. Ein Zug wird erst gerechnet, wenn die
 * Befehle beider Seiten dafür da sind. Nach außen sieht das aus wie eine normale Partie, nur dass Befehle
 * ein paar Zehntelsekunden später wirken. Jede Seite wählt ihren Vorlauf selbst, passend zur Leitung.
 */
export class Gleichtakt implements Game {
  readonly state;
  private readonly zuege: [Command[][], Command[][]] = [[], []];
  private wartend: Command[] = [];
  private readonly summen: [Map<number, number>, Map<number, number>] = [new Map(), new Map()];
  /** Laufzeit hin und zurück in Millisekunden, geglättet, und ihre Schwankung */
  private rtt = 120;
  private jitter = 30;
  /** Zug, in dem der andere vermutlich gerade steht, samt Zeitpunkt der Meldung */
  private fremd = { zug: 0, um: 0 };
  /** Ein eigener Befehl ging nicht mehr, etwa weil das Salz inzwischen fehlt */
  onFehler: (grund: string) => void = () => {};
  onEntzweit: () => void = () => {};
  entzweit = false;

  constructor(readonly spiel: DuellGame, readonly ich: Side, readonly nr: number, private readonly sende: (m: Nachricht) => void, private readonly jetzt: () => number = () => performance.now()) {
    this.state = spiel.state;
    spiel.ansicht(ich);
    this.fremd.um = jetzt();
    this.schicke();
  }

  private get zug(): number { return Math.floor(this.state.tick / ZUG); }
  private get andere(): Side { return this.ich === 0 ? 1 : 0; }
  get vorlauf(): number { return Math.min(VORLAUF_MAX, Math.max(VORLAUF_MIN, Math.ceil((this.rtt / 2 + this.jitter * 2 + 20) / ZUG_MS) + 1)); }

  /** Sind für den nächsten Schritt alle Befehle da? */
  bereit(): boolean {
    if (this.entzweit) return false;
    return this.state.winner !== null || this.state.tick % ZUG !== 0 || (this.zuege[0].length > this.zug && this.zuege[1].length > this.zug);
  }

  /** Eigene Züge bis zum Vorlauf hinausschicken; wartende Befehle kommen in den ersten */
  private schicke(): void {
    const meine = this.zuege[this.ich], bis = this.zug + this.vorlauf;
    while (meine.length <= bis) {
      const c = this.wartend; this.wartend = [];
      meine.push(c);
      this.sende({ t: 'zug', nr: this.nr, n: meine.length - 1, a: this.zug, c });
    }
  }

  step(): void {
    if (!this.bereit()) return;
    if (this.state.tick % ZUG === 0 && this.state.winner === null) {
      const n = this.zug;
      if (n % PRUEFUNG === 0) { const s = this.spiel.pruefsumme(); this.summen[this.ich].set(n, s); this.sende({ t: 'summe', nr: this.nr, n, s }); this.vergleiche(n); }
      // Reihenfolge auf beiden Geräten gleich: erst der Gastgeber, dann der Gast
      for (const side of [0, 1] as const) for (const c of this.zuege[side][n]!) {
        let r: CommandResult;
        try { r = this.spiel.command(side, c); } catch { r = { ok: false, reason: 'Das ging nicht.' }; }
        if (!r.ok && side === this.ich) this.onFehler(r.reason);
      }
    }
    this.spiel.step();
    if (this.state.tick % ZUG === 0 && this.state.winner === null) this.schicke();
  }

  private vergleiche(n: number): void {
    const a = this.summen[0].get(n), b = this.summen[1].get(n);
    if (a === undefined || b === undefined) return;
    this.summen[0].delete(n); this.summen[1].delete(n);
    if (a !== b && !this.entzweit) { this.entzweit = true; this.onEntzweit(); }
  }

  /** Tempo der eigenen Uhr: Wer zurückliegt, holt auf, wer vorausläuft, wartet ein wenig */
  tempo(): number {
    const d = this.fremd.zug + Math.min((this.jetzt() - this.fremd.um) / ZUG_MS, 3) - this.state.tick / ZUG;
    return d > 30 ? 4 : d > 8 ? 2 : d > 1.5 ? 1.15 : d < -1.5 ? 0.92 : 1;
  }

  /** Nachricht des anderen zu dieser Partie */
  empfange(m: Nachricht): void {
    if (m.t === 'pong') {
      const r = Date.now() - m.z;
      if (r >= 0 && r < 5000) { this.jitter += (Math.abs(r - this.rtt) - this.jitter) * 0.2; this.rtt += (r - this.rtt) * 0.25; }
    } else if (!('nr' in m) || m.nr !== this.nr) return;
    else if (m.t === 'zug') {
      const l = this.zuege[this.andere];
      // Doppelte kommen nach einem Abbruch vor; Lücken gibt es nicht, die Leitung hält die Reihenfolge
      if (m.n !== l.length || !Array.isArray(m.c)) return;
      l.push(m.c.slice(0, 200).map(sauber).filter(c => c !== null));
      if (Number.isFinite(m.a)) this.fremd = { zug: m.a + this.rtt / 2 / ZUG_MS, um: this.jetzt() };
    } else if (m.t === 'summe') { if (Number.isInteger(m.n)) { this.summen[this.andere].set(m.n, m.s); this.vergleiche(m.n); } }
    else if (m.t === 'ab') { if (Number.isInteger(m.n) && m.n >= 0) this.zuege[this.ich].slice(m.n).forEach((c, i) => this.sende({ t: 'zug', nr: this.nr, n: m.n + i, a: this.zug, c })); }
    else if (m.t === 'auf' && !this.entzweit) this.spiel.aufgeben(this.andere);
  }
  /** nach einem Abbruch: fehlende Züge des anderen anfordern */
  nachholen(): void { this.sende({ t: 'ab', nr: this.nr, n: this.zuege[this.andere].length }); }

  /** Befehl vormerken; ob er klappt, zeigt sich erst im Zug. Die Bedienung hat ihn schon geprüft. */
  command(side: Side, cmd: Command): CommandResult {
    if (side !== this.ich) return { ok: false, reason: 'Das gehört dir nicht.' };
    if (this.state.winner !== null) return { ok: false, reason: 'Die Partie ist vorbei.' };
    // Der eigene Befehl geht durch dieselbe Prüfung wie beim anderen, damit beide dasselbe ausführen
    const c = sauber(cmd);
    if (!c) return { ok: false, reason: 'Das geht hier nicht.' };
    this.wartend.push(c);
    return { ok: true };
  }
  aufgeben(): void { if (this.state.winner === null && !this.entzweit) { this.sende({ t: 'auf', nr: this.nr }); this.spiel.aufgeben(this.ich); } }

  /** Der andere hat die Partie verlassen */
  aufgegeben(): void { this.spiel.aufgeben(this.andere); }

  requirement: Game['requirement'] = (s, k) => this.spiel.requirement(s, k);
  researchBlock: Game['researchBlock'] = (s, t) => this.spiel.researchBlock(s, t);
  canPlace: Game['canPlace'] = (s, k, at) => this.spiel.canPlace(s, k, at);
  drainEvents: Game['drainEvents'] = () => this.spiel.drainEvents();
  save: Game['save'] = () => this.spiel.save();
}
