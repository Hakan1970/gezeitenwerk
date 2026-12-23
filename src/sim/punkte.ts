import { hypot } from '../shared/mathe';
import type { ResourcePoint, Side } from '../shared/types';
import { ERZ_RABATT, FRACHT_SALZ, FRACHT_TAKT, KOHLE_STROM, PUNKT_ZEIT, TICK, WASSER_HEILT } from '../shared/data';
import type { Ent, World } from './world';

/** alle so viele Schritte wird gezählt */
const TAKT = 5, DT = TAKT * TICK;
/** Sichtweite an einem eigenen Punkt */
const BLICK = 13;
/** Verlassen fällt der Stand mit diesem Anteil des Einnahmetempos zurück */
const RUECKFALL = 0.4;
/** Sekunden ohne Treffer, ab denen Wasser heilt */
const RUHE = 5;

/** nimmt diese Einheit Rohstoffpunkte ein? */
export const nimmtEin = (u: Ent): boolean => !u.dead && !u.air && u.kind !== 'laster' && u.kind !== 'bauwagen';

/**
 * Rohstoffpunkte: Einnahme und Wirkung. Gehört der Punkt dem Gegner, füllt sich der Stand zweimal:
 * erst wird er herrenlos, dann wechselt er den Besitzer.
 */
export class Punkte {
  /** Zeitpunkt der nächsten Lieferung je Frachtlager */
  private lieferung = new Map<number, number>();
  /** wem ein herrenloser Punkt zuletzt gehörte */
  private zuletzt = new Map<number, Side>();

  constructor(private w: World) {}

  /** Punkte der Karte übernehmen */
  setzen(): void {
    this.w.state.points = this.w.state.map.points.map((p) => ({ id: this.w.newId(), art: p.art, x: p.x, z: p.z, r: p.r, side: null, von: null, stand: 0, streit: false }));
  }

  /** so viele Punkte dieser Art hält die Seite */
  private zahl(side: Side, art: ResourcePoint['art']): number {
    let n = 0;
    for (const p of this.w.state.points) if (p.side === side && p.art === art) n++;
    return n;
  }
  strom(side: Side): number { return this.zahl(side, 'kohle') * KOHLE_STROM; }

  /** eigene Punkte geben etwas Sicht */
  blick(side: Side, zeigen: (x: number, z: number, r: number) => void): void {
    for (const p of this.w.state.points) if (p.side === side) zeigen(p.x, p.z, BLICK);
  }

  step(): void {
    const { w } = this, st = w.state;
    if (!st.points.length || st.tick % TAKT !== 3) return;
    for (const p of st.points) {
      const da = [false, false];
      for (const u of w.units) if (!da[u.side] && nimmtEin(u) && hypot(u.x - p.x, u.z - p.z) <= p.r) da[u.side] = true;
      this.einnehmen(p, da[0]!, da[1]!);
      if (p.art === 'fracht' && p.side !== null && st.time >= this.lieferung.get(p.id)!) {
        this.lieferung.set(p.id, this.lieferung.get(p.id)! + FRACHT_TAKT);
        const o = st.players[p.side];
        o.salt += FRACHT_SALZ; o.stats.mined += FRACHT_SALZ;
        w.emit({ type: 'deposit', side: p.side, amount: FRACHT_SALZ, x: p.x, z: p.z });
      }
    }
    this.heilen();
  }

  private einnehmen(p: ResourcePoint, a: boolean, b: boolean): void {
    p.streit = a && b;
    if (p.streit) return;
    const side: Side | null = a ? 0 : b ? 1 : null, step = DT / PUNKT_ZEIT;
    if (side === null || side === p.side || (p.von !== null && p.von !== side)) {
      // niemand da, der Besitzer selbst oder jemand anderes als der, der begonnen hatte
      p.stand = Math.max(0, p.stand - step * (side === null ? RUECKFALL : 2));
      if (p.stand < 1e-9) { p.stand = 0; p.von = null; }
      return;
    }
    p.von = side;
    p.stand = Math.min(1, p.stand + step);
    if (p.stand < 1 - 1e-9) return;
    p.stand = 0;
    if (p.side !== null) { this.zuletzt.set(p.id, p.side); p.side = null; }
    else {
      const alt = this.zuletzt.get(p.id);
      p.side = side; p.von = null;
      this.lieferung.set(p.id, this.w.state.time + FRACHT_TAKT);
      this.w.emit({ type: 'punkt', id: p.id, art: p.art, side, vorher: alt === undefined || alt === side ? null : alt, x: p.x, z: p.z });
    }
    for (const s of [0, 1] as const) this.w.state.players[s].rabatt = 1 - ERZ_RABATT * this.zahl(s, 'erz');
    this.w.recount();
  }

  /** Wasser: alle eigenen Einheiten erholen sich außerhalb des Kampfes, auch die an Bord */
  private heilen(): void {
    const { w } = this, now = w.state.time, rate = [this.zahl(0, 'wasser') * WASSER_HEILT * DT, this.zahl(1, 'wasser') * WASSER_HEILT * DT];
    if (!rate[0] && !rate[1]) return;
    const heil = (u: Ent, treffer: number): void => { if (!u.dead && u.hp < u.maxHp && now - treffer > RUHE) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * rate[u.side]!); };
    for (const u of w.units) { heil(u, u.lastHit); for (const r of u.riders) heil(r, u.lastHit); }
    for (const b of w.buildings) for (const r of b.riders) heil(r, b.lastHit);
  }

  /** Liegt die Grundfläche mit halber Kantenlänge half in einem Punkt? */
  imWeg(x: number, z: number, half: number): boolean {
    return this.w.state.map.points.some((p) => hypot(Math.max(Math.abs(p.x - x) - half, 0), Math.max(Math.abs(p.z - z) - half, 0)) < p.r);
  }
}
