import { hypot } from '../shared/mathe';
import type { Difficulty, House, ResourcePoint, Side, UnitKind, Vec2 } from '../shared/types';
import { UNITS } from '../shared/data';
import { abstand } from './haeuser';
import { nimmtEin } from './punkte';
import type { Ent, World } from './world';

interface Stufe {
  /** ab wann er Trupps zu Rohstoffpunkten schickt */
  ab: number;
  /** so viele Trupps gleichzeitig und Pause zwischen zwei Aufbrüchen */
  zuege: number; pause: number;
  /** Einheiten je Trupp ohne bekannte Gegner und höchstens */
  klein: number; gross: number;
  /** höchster Anteil der freien Truppen, der dafür unterwegs sein darf */
  anteil: number;
  /** so viele Punkte bewacht je eine Einheit, so viele Häuser sind dabei besetzt */
  wachen: number; haeuser: number;
}
const STUFEN: Record<Difficulty, Stufe> = {
  leicht: { ab: 150, zuege: 1, pause: 60, klein: 1, gross: 2, anteil: 0.3, wachen: 0, haeuser: 0 },
  normal: { ab: 45, zuege: 1, pause: 40, klein: 2, gross: 4, anteil: 0.25, wachen: 2, haeuser: 1 },
  schwer: { ab: 10, zuege: 3, pause: 8, klein: 2, gross: 6, anteil: 0.4, wachen: 4, haeuser: 2 },
};
/** Langsame und kostbare Einheiten bleiben bei der Armee */
const NICHT: ReadonlySet<UnitKind> = new Set<UnitKind>(['haubitze', 'moerser', 'stoerer', 'pioniere', 'bastion', 'scharf', 'flak', 'flakburg', 'belagerer', 'werfer', 'schlacke', 'bohrer', 'transport', 'kundschafter', 'frachter', 'jet', 'abfang', 'raketer']);
/** so weit steht ein Haus höchstens vom Punkt weg, damit die Wache darin ihn deckt */
const NAHE = 16;
/** Sekunden, nach denen ein Trupp aufgibt, und Wartezeit bis zum nächsten Anlauf */
const GEDULD = 100, SCHEU = 60;
const dist = (a: Vec2, b: Vec2): number => hypot(a.x - b.x, a.z - b.z);
const preis = (us: readonly Ent[]): number => us.reduce((n, u) => n + UNITS[u.kind as UnitKind].cost, 0);

interface Zug { ids: number[]; punkt: ResourcePoint; seit: number }

/** Was der Computer abseits der Hauptarmee tut: Rohstoffpunkte einnehmen, zurückerobern und bewachen. Ohne Punkte tut er nichts. */
export class Aussen {
  private readonly s: Stufe;
  private zuege: Zug[] = [];
  private naechster: number;
  /** Wache je Punkt; haus, wenn sie dort in einem Haus steckt oder dorthin unterwegs ist */
  private wachen = new Map<number, { id: number; haus: House | null; seit: number }>();
  /** Punkte, an denen er gescheitert ist, und bis wann er sie meidet */
  private scheu = new Map<number, number>();

  constructor(private w: World, private side: Side, level: Difficulty, private home: Vec2, private sammeln: Vec2, private feinde: (at: Vec2, r: number) => number) {
    this.s = STUFEN[level];
    this.naechster = this.s.ab;
  }

  /** Einheiten mit Auftrag aus der Liste der freien streichen */
  abziehen(frei: Ent[]): void {
    if (!this.zuege.length && !this.wachen.size) return;
    const vergeben = new Set([...this.zuege.flatMap((z) => z.ids), ...[...this.wachen.values()].map((o) => o.id)]);
    for (let i = frei.length - 1; i >= 0; i--) if (vergeben.has(frei[i]!.id)) frei.splice(i, 1);
  }

  /** Nimmt sich aus frei die Einheiten, die er braucht; ruhig = die Basis wird nicht angegriffen */
  step(t: number, frei: Ent[], ruhig: boolean): void {
    if (!this.w.state.points.length) return;
    this.wachenPruefen(t);
    this.zuege = this.zuege.filter((z) => this.fuehren(z, t));
    if (!ruhig || t < this.naechster || this.zuege.length >= this.s.zuege) return;
    this.aufbrechen(t, frei);
  }

  private lebende(ids: number[]): Ent[] { return ids.map((id) => this.w.ent(id)).filter((u): u is Ent => !!u && !u.dead && u.side === this.side); }

  /** Lohnendster Punkt, der noch nicht gehalten und nicht schon angesteuert wird; eigene zählen, sobald der Gegner sie nimmt */
  private ziel(von: Vec2, t: number): ResourcePoint | null {
    let best: ResourcePoint | null = null, bs = Infinity;
    for (const p of this.w.state.points) {
      const bedroht = p.side === this.side && p.von !== null && p.von !== this.side;
      if ((p.side === this.side && !bedroht) || (this.scheu.get(p.id) ?? 0) > t || this.zuege.some((z) => z.punkt === p)) continue;
      const s = dist(p, von) + dist(p, this.home) * 0.5 - (bedroht ? 40 : 0) + this.feinde(p, 22) * 0.05;
      if (s < bs) { bs = s; best = p; }
    }
    return best;
  }

  private aufbrechen(t: number, frei: Ent[]): void {
    const { s } = this, p = this.ziel(this.home, t);
    if (!p) return;
    const passend = frei.filter((u) => u.weapon && !NICHT.has(u.kind as UnitKind) && nimmtEin(u) && this.w.isIdle(u));
    const wehr = this.feinde(p, 24), unterwegs = this.zuege.reduce((n, z) => n + z.ids.length, 0);
    const darf = Math.min(s.gross, Math.ceil((frei.length + unterwegs) * s.anteil) - unterwegs);
    passend.sort((a, b) => dist(a, p) + UNITS[a.kind as UnitKind].cost * 0.12 - dist(b, p) - UNITS[b.kind as UnitKind].cost * 0.12 || a.id - b.id);
    const us: Ent[] = [];
    for (const u of passend) { if (us.length >= darf || (us.length >= s.klein && preis(us) > wehr * 1.3)) break; us.push(u); }
    // lieber warten als eine zu schwache Handvoll verheizen
    if (!us.length || preis(us) < wehr * 0.9) return;
    for (const u of us) frei.splice(frei.indexOf(u), 1);
    this.naechster = t + s.pause;
    this.zuege.push({ ids: us.map((u) => u.id), punkt: p, seit: t });
    this.los(us, p);
  }

  private los(us: Ent[], p: Vec2): void { this.w.command(this.side, { type: 'move', ids: us.map((u) => u.id), to: { x: p.x, z: p.z }, attackMove: true }); }

  /** false = Auftrag beendet, die Einheiten gehören wieder zur Armee */
  private fuehren(z: Zug, t: number): boolean {
    const us = this.lebende(z.ids), p = z.punkt;
    z.ids = us.map((u) => u.id);
    if (!us.length) { this.scheu.set(p.id, t + SCHEU); return false; }
    const mid = { x: us.reduce((n, u) => n + u.x, 0) / us.length, z: us.reduce((n, u) => n + u.z, 0) / us.length };
    if (this.feinde(mid, 26) > preis(us) * 2 || t - z.seit > GEDULD * Math.max(1, this.w.size / 160)) {
      this.scheu.set(p.id, t + SCHEU);
      this.heim(us);
      return false;
    }
    if (p.side === this.side && p.von === null) {
      if (this.feinde(p, 24)) return true;
      const rest = this.wache(p, us, t), next = rest.length ? this.ziel(p, t) : null;
      z.ids = rest.map((u) => u.id);
      // gleich weiter, wenn der nächste Punkt frei und nicht weiter weg ist als die Basis
      if (next && next.side === null && !this.feinde(next, 22) && dist(next, p) < Math.max(60, dist(p, this.home))) { z.punkt = next; z.seit = t; this.los(rest, next); return true; }
      this.heim(rest);
      return false;
    }
    const steht = us.filter((u) => this.w.isIdle(u) && dist(u, p) > p.r * 0.7);
    if (steht.length) this.los(steht, p);
    return true;
  }

  private heim(us: Ent[]): void { if (us.length) this.los(us, this.sammeln); }

  /** Eine Einheit bleibt am Punkt, Schützen und Raketentrupps gern in einem Haus daneben */
  private wache(p: ResourcePoint, us: Ent[], t: number): Ent[] {
    if (this.wachen.has(p.id) || this.wachen.size >= this.s.wachen) return us;
    const { w, side } = this, taugt = (u: Ent): boolean => u.kind === 'schuetzen' || u.kind === 'raketen';
    const u = us.find(taugt) ?? us.reduce((a, b) => (UNITS[b.kind as UnitKind].cost < UNITS[a.kind as UnitKind].cost ? b : a));
    let haus: House | null = null, bd = NAHE;
    if (taugt(u) && [...this.wachen.values()].filter((o) => o.haus).length < this.s.haeuser) for (const h of w.state.houses.values()) {
      const d = abstand(h, p.x, p.z);
      if (d < bd && !w.haeuser.sperre(h, side)) { bd = d; haus = h; }
    }
    if (haus && !w.command(side, { type: 'enter', ids: [u.id], targetId: haus.id }).ok) haus = null;
    this.wachen.set(p.id, { id: u.id, haus, seit: t });
    return us.filter((o) => o !== u);
  }

  /** Wachen verlorener oder ruhiger Posten ablösen */
  private wachenPruefen(t: number): void {
    const { w, side } = this;
    for (const [pid, o] of this.wachen) {
      const p = w.state.points.find((q) => q.id === pid)!, u = w.ent(o.id), drin = o.haus !== null && (w.ent(o.haus.id)?.riders.some((r) => r.id === o.id) ?? false);
      if (!drin && (!u || u.dead)) { this.wachen.delete(pid); continue; }
      // Verlorener Punkt: aus dem Haus und zurück in den Kreis. Kommt niemand mehr durch, holt ihn später ein Trupp zurück.
      if (p.side === side || t - o.seit < 5 || (u && !w.isIdle(u))) continue;
      if (drin) {
        if (this.feinde(p, 24)) continue;
        w.command(side, { type: 'leave', ids: [o.haus!.id] });
        // Alle im Haus steigen mit aus, also müssen auch die anderen wieder hinein
        for (const k of this.wachen.values()) if (k.haus === o.haus) k.haus = null;
      }
      o.haus = null; o.seit = t;
      const v = w.ent(o.id);
      if (v) this.los([v], p);
    }
  }
}
