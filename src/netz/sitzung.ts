import { chefsOf, FACTIONS } from '../shared/data';
import type { ChefId, FactionId, NewGameOptions, Side } from '../shared/types';
import type { Gleichtakt } from './gleichtakt';
import type { Leitung, Stoerung } from './leitung';
import { FASSUNG, passt, sauberePartie, type Nachricht } from './nachricht';

export interface Wahl { volk: FactionId; chef: ChefId; bereit: boolean }
export type Schluss = 'fassung' | 'voll' | 'zu' | 'browser';

/** Ein Raum für zwei, vom Einladen bis zur Revanche. Weiß nichts von der Oberfläche, sie hört über onAendern und onStart zu. */
export class Sitzung {
  readonly seite: Side;
  /** nur beim Gastgeber, sobald der Raum erreichbar ist */
  code: string | null = null;
  offen = false;
  stoerung: Stoerung | null = null;
  /** Der Raum ist endgültig zu */
  schluss: Schluss | null = null;
  /** Karte und Gastgeber; beim Gast erst, wenn die Verbindung steht */
  raum: NewGameOptions | null;
  /** Volk und Kommandant des Gastes; beim Gastgeber null, solange niemand da ist */
  gast: Wahl | null = null;
  /** laufende Partie */
  partie: { opts: NewGameOptions; nr: number } | null = null;
  revanche = { ich: false, er: false };
  onAendern: () => void = () => {};
  onStart: (opts: NewGameOptions) => void = () => {};
  private takt: Gleichtakt | null = null;
  private post: Nachricht[] = [];
  private nr = 0;
  private zu = false;

  /** raum: eigene Einstellungen als Gastgeber, null als Gast. wer weist den Gast nach einem Abbruch wieder aus. */
  constructor(private readonly leitung: Leitung, raum: NewGameOptions | null, private readonly wer = '', private readonly wunsch?: { volk: FactionId; chef(f: FactionId): ChefId }) {
    this.raum = raum; this.seite = raum ? 0 : 1;
    leitung.hoere({
      code: c => { this.code = c; this.stoerung = null; this.onAendern(); },
      offen: () => {
        this.offen = true; this.stoerung = null;
        if (this.seite === 1) leitung.sende({ t: 'hallo', v: FASSUNG, wer: this.wer });
        this.takt?.nachholen();
        this.onAendern();
      },
      weg: () => { this.offen = false; if (this.gast && !this.partie) { this.gast.bereit = false; if (this.seite === 0) this.gast = null; } this.onAendern(); },
      stoerung: s => { this.stoerung = s; if (s === 'browser') this.schluss = 'browser'; this.onAendern(); },
      nachricht: m => this.empfange(m),
    });
  }

  private empfange(m: Nachricht): void {
    switch (m.t) {
      case 'ping': this.leitung.sende({ t: 'pong', z: m.z }); return;
      case 'pong': this.takt?.empfange(m); return;
      case 'zug': case 'summe': case 'ab': case 'auf':
        // Züge, die vor dem Laden der Karte eintreffen, warten
        if (this.takt) this.takt.empfange(m); else if (this.partie && m.nr === this.partie.nr && this.post.length < 5000) this.post.push(m);
        return;
      case 'hallo':
        if (this.seite !== 0) return;
        if (m.v !== FASSUNG) { this.leitung.sende({ t: 'nein', grund: 'fassung' }); this.stoerung = null; return; }
        this.leitung.sende({ t: 'raum', opts: this.raum! });
        // Der Gast war nur kurz weg: Er bekommt den Start noch einmal, falls er ihn verpasst hat
        if (this.partie) this.leitung.sende({ t: 'start', ...this.partie });
        break;
      case 'nein': if (this.seite === 1) { this.schluss = m.grund === 'fassung' ? 'fassung' : 'voll'; this.leitung.schliesse(); } break;
      case 'raum': {
        const o = this.seite === 1 ? sauberePartie(m.opts, false) : null; if (!o) return;
        this.raum = o;
        const frei = (f: FactionId | undefined) => f && f !== o.player;
        const volk = [this.gast?.volk, this.wunsch?.volk, ...Object.keys(FACTIONS) as FactionId[]].find(frei)!;
        if (this.gast?.volk !== volk) this.gast = { volk, chef: this.wunsch?.chef(volk) ?? chefsOf(volk)[0]!, bereit: false };
        this.melde();
        break;
      }
      case 'wahl':
        if (this.seite !== 0 || !passt(m.volk, m.chef) || m.volk === this.raum!.player) return;
        this.gast = { volk: m.volk, chef: m.chef, bereit: m.bereit === true };
        break;
      case 'start': {
        const o = this.seite === 1 ? sauberePartie(m.opts, true) : null;
        if (!o || !Number.isInteger(m.nr) || m.nr <= this.nr) return;
        this.beginne(o, m.nr);
        return;
      }
      case 'revanche': if (this.partie?.nr === m.nr) { this.revanche.er = true; this.nochmal(); } break;
      case 'tschuess':
        if (this.seite === 1) { this.schluss = 'zu'; this.offen = false; this.leitung.schliesse(); }
        else { this.offen = false; this.gast = null; }
        this.takt?.aufgegeben();
        break;
      default: return;
    }
    this.onAendern();
  }

  /** Gast: eigene Wahl an den Gastgeber */
  waehle(w: Partial<Wahl>): void { if (this.gast) { Object.assign(this.gast, w); this.melde(); this.onAendern(); } }
  private melde(): void { if (this.gast) this.leitung.sende({ t: 'wahl', volk: this.gast.volk, chef: this.gast.chef, bereit: this.gast.bereit }); }

  /** Gastgeber: Partie beginnen */
  starte(): void {
    if (this.seite !== 0 || !this.offen || !this.gast?.bereit) return;
    this.los({ ...this.raum!, enemy: this.gast.volk, enemyChef: this.gast.chef });
  }
  private los(opts: NewGameOptions): void {
    const nr = this.nr + 1;
    this.leitung.sende({ t: 'start', opts, nr });
    this.beginne(opts, nr);
  }
  private beginne(opts: NewGameOptions, nr: number): void {
    this.nr = nr; this.partie = { opts, nr }; this.takt = null; this.post = []; this.revanche = { ich: false, er: false };
    this.leitung.fest = true;
    if (this.gast) this.gast.bereit = false;
    this.onStart(opts);
  }

  /** Karte ist geladen: ab jetzt gehen die Züge an diese Partie */
  haenge(bau: (nr: number, sende: (m: Nachricht) => void) => Gleichtakt): Gleichtakt {
    const t = bau(this.partie!.nr, m => this.leitung.sende(m));
    this.takt = t;
    for (const m of this.post.splice(0)) t.empfange(m);
    // Was vor einem Abbruch verloren ging, kommt so auf jeden Fall noch
    if (this.offen) t.nachholen(); else if (this.seite === 1 ? this.schluss : !this.gast) t.aufgegeben();
    return t;
  }

  willRevanche(): void { if (!this.partie || this.revanche.ich) return; this.revanche.ich = true; this.leitung.sende({ t: 'revanche', nr: this.partie.nr }); this.nochmal(); this.onAendern(); }
  private nochmal(): void {
    if (this.seite !== 0 || !this.revanche.ich || !this.revanche.er || !this.partie) return;
    this.los({ ...this.partie.opts, seed: 1 + Math.floor(Math.random() * 9999) });
  }

  /** Partie verlassen; läuft sie noch, gilt sie als aufgegeben */
  verlasseSpiel(): void {
    this.takt?.aufgeben();
    this.takt = null; this.partie = null; this.post = []; this.leitung.fest = false;
    this.onAendern();
  }
  /** Raum schließen */
  ende(): void {
    if (this.zu) return;
    this.zu = true; this.onAendern = this.onStart = () => {};
    this.takt?.aufgeben(); this.takt = null;
    this.leitung.sende({ t: 'tschuess' }); this.leitung.schliesse();
  }
}
