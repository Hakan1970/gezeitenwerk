import { powerPreis, powerStufe, powerUmkreis } from '../shared/vorteile';
import { atan2, sin, cos, hypot } from '../shared/mathe';
import type { CommandResult, PowerId, PowerZone, Side, UnitKind, Vec2, SuperId } from '../shared/types';
import { BUILDINGS, POWERS, SUPER_FASTER, SUPER_LEAST, TICK, isSuper } from '../shared/data';
import { Superwaffen } from './superwaffen';
import { makeRng, type Rng } from './rng';
import { CONVOY, type World } from './world';

/** Sekunden zwischen Ankündigung und erstem Einschlag */
const WARNING = 3;
/** Trommelfeuer: Granaten je Sekunde und Wirkung einer Granate */
const SHELLS = 4;
const SHELL = { damage: 66, splash: 4, vsBuilding: 1.5, vsTruppe: 0.8 };
/** Feldversorgung: Lebenspunkte je Sekunde und Einheit */
const HEAL = 18;
/** Vorwarnung der Fähigkeiten aus Generalspunkten in Sekunden */
const ANFLUG: Partial<Record<PowerId, number>> = { absetzung: 2.5, minensperre: 2.5, ausbruch: 2.5, grubengas: 1.5, tiefflug: 2.5, kurzschluss: 2 };
/** Wer kommt, je Stufe */
const TRUPPE: Partial<Record<PowerId, UnitKind[][]>> = {
  absetzung: [['schuetzen', 'raketen'], ['schuetzen', 'raketen', 'schuetzen'], ['schuetzen', 'raketen', 'schuetzen', 'elite']],
  ausbruch: [['kumpel', 'sturm'], ['kumpel', 'kumpel', 'sturm'], ['kumpel', 'kumpel', 'sturm', 'sturm', 'sturm']],
};
/** Grubengas: Lebenspunkte je Sekunde und Trupp */
const GAS = 13;
/** Tiefflug: halbe Länge des Streifens, Dauer des Überflugs, Abstand zweier Flieger, Wirkung eines Feuerstoßes */
export const STREIFEN = 14, UEBERFLUG = 1.4, REIHE = 4.2;
const STOSS = { damage: 46, splash: 2.4, vsBuilding: 0.7, vsTruppe: 1.1 }, STOESSE = 14;
const OK: CommandResult = { ok: true };
const no = (reason: string): CommandResult => ({ ok: false, reason });

/** Kommandofähigkeiten: Voraussetzungen, Wartezeiten und Wirkungsgebiete beider Seiten */
export class Powers {
  private rng: Rng;
  private nextShell = new Map<number, number>();

  private supers: Superwaffen;

  schlag(side: Side, power: SuperId, von: Vec2, at: Vec2): void { this.supers.schlag(side, power, von, at); }

  constructor(private w: World, seed: number) { this.rng = makeRng(seed ^ 0x3c6f); this.supers = new Superwaffen(w, seed); }

  /** Warum die Seite gerade gar keine Fähigkeiten nutzen kann, oder null */
  private barrier(side: Side): string | null {
    const { w } = this;
    if (side === 0 && w.state.mission && !w.state.mission.allowed.buildings.includes('lage')) return 'Das steht dir in dieser Mission nicht zur Verfügung.';
    return w.owns(side, 'lage') ? null : `Dafür brauchst du ein ${BUILDINGS.lage.name}.`;
  }

  step(): void {
    const { w } = this, st = w.state;
    for (const side of [0, 1] as const) {
      const locked = this.barrier(side) !== null;
      // ohne Lagezentrum steht auch die Wartezeit still
      for (const p of st.players[side].powers) if (!isSuper(p.id)) { p.locked = locked; if (!locked && p.ready > 0) p.ready = Math.max(0, p.ready - TICK); }
      this.supers.charge(side);
    }
    this.supers.step();
    if (!st.zones.length) return;
    for (const z of st.zones) if (st.time >= z.from) {
      if (z.power === 'versorgung') this.supply(z);
      else if (z.power === 'bergung') this.clear(z);
      else if (z.power === 'trommelfeuer') this.bombard(z);
      else if (z.power === 'tiefflug') this.strafe(z);
      else if (z.power === 'grubengas') this.gas(z);
      else if (z.power in ANFLUG && !this.nextShell.has(z.id)) { this.nextShell.set(z.id, z.from); this.land(z); }
    }
    if (st.zones.some((z) => st.time >= z.until)) {
      st.zones = st.zones.filter((z) => st.time < z.until);
      for (const id of this.nextShell.keys()) if (!st.zones.some((z) => z.id === id)) this.nextShell.delete(id);
    }
  }

  /** Liegt der Punkt in einem laufenden Gebiet dieser Fähigkeit? */
  covers(side: Side, power: PowerId, x: number, z: number, margin = 0): boolean {
    for (const o of this.w.state.zones) if (o.side === side && o.power === power && hypot(o.x - x, o.z - z) - margin <= o.r) return true;
    return false;
  }

  use(side: Side, power: PowerId, at?: Vec2): CommandResult {
    const { w } = this, st = w.state, p = st.players[side], slot = p.powers.find((o) => o.id === power), def = POWERS[power];
    if (!slot) return no('Diese Fähigkeit hat dein Volk nicht.');
    const why = isSuper(power) ? this.supers.stalled(side, power) : this.barrier(side);
    if (why) return no(why);
    if (slot.ready > 0) return no(`${def.name}: erst in ${Math.ceil(slot.ready)} Sekunden wieder bereit.`);
    if (def.r > 0 && (!at || !(at.x >= 0 && at.z >= 0 && at.x <= w.size && at.z <= w.size))) return no('Wähle ein Ziel auf der Karte.');
    const v = p.vorteile, preis = powerPreis(v, power, def.cost), st4 = powerStufe(v, power);
    if (p.salt < preis) return no('Nicht genug Salz.');
    const home = w.owns(side, 'kommando');
    if (power === 'konvoi') {
      if (!home) return no(`Dafür brauchst du eine ${BUILDINGS.kommando.name}.`);
      if (w.crew(side) + CONVOY.length + st4 > p.unitCap) return no('Einheitenlimit erreicht.');
    }
    const truppe = TRUPPE[power]?.[st4 - 1];
    if (truppe && w.crew(side) + truppe.length > p.unitCap) return no('Einheitenlimit erreicht.');
    if (power === 'bergung' && ![...st.wrecks.values()].some((k) => hypot(k.x - at!.x, k.z - at!.z) <= def.r && w.tileSeen(side, k.x, k.z))) return no('Dort liegen keine Wracks.');
    if (isSuper(power)) {
      slot.ready = slot.span = Math.max(SUPER_LEAST, (slot.span ?? def.cooldown) - SUPER_FASTER);
      this.supers.launch(side, power, at!);
      w.emit({ type: 'power', side, power, x: at!.x, z: at!.z });
      return OK;
    }
    p.salt -= preis;
    const boost = w.boosts[side].versorgung;
    slot.ready = def.cooldown * boost.cooldown;
    let c = def.r > 0 ? at! : home ?? w.owns(side, 'lage')!;
    if (power === 'konvoi') c = w.convoy(side, st4);
    else {
      const from = st.time + (power === 'trommelfeuer' ? WARNING : ANFLUG[power] ?? 0);
      st.zones.push({ id: w.newId(), power, side, x: c.x, z: c.z, r: def.r * boost.area * powerUmkreis(v, power), from, until: from + def.seconds, ...(st4 ? { stufe: st4 } : {}), ...(power === 'tiefflug' ? { kurs: atan2(c.x - (home?.x ?? w.size / 2), c.z - (home?.z ?? w.size / 2)) } : {}) });
      if (power === 'aufklaerung') w.refreshFog(side);
    }
    w.emit({ type: 'power', side, power, x: c.x, z: c.z });
    return OK;
  }

  /** Bergungstrupps räumen das Gebiet von innen nach außen */
  private clear(z: PowerZone): void {
    const { w } = this, r = z.r * Math.min(1, (w.state.time - z.from) / (z.until - z.from - 0.25));
    for (const k of w.state.wrecks.values()) if (hypot(k.x - z.x, k.z - z.z) <= r) w.collect(z.side, k);
  }

  private supply(z: PowerZone): void {
    const k = 1 + 0.5 * (z.stufe ?? 0);
    if (z.stufe) for (const b of this.w.buildings) if (b.side === z.side && !b.dead && b.kind !== 'haus' && b.progress >= 1 && b.hp < b.maxHp && hypot(b.x - z.x, b.z - z.z) <= z.r) b.hp = Math.min(b.maxHp, b.hp + HEAL * k * TICK);
    for (const u of this.w.units) {
      if (u.side === z.side && !u.dead && u.hp < u.maxHp && hypot(u.x - z.x, u.z - z.z) <= z.r) u.hp = Math.min(u.maxHp, u.hp + HEAL * k * TICK);
    }
  }

  /** Granaten gleichmäßig über die Fläche streuen; sie treffen beide Seiten */
  private bombard(z: PowerZone): void {
    const { w } = this;
    let next = this.nextShell.get(z.id) ?? z.from;
    while (next <= w.state.time && next < z.until) {
      const a = this.rng() * Math.PI * 2, d = Math.sqrt(this.rng()) * z.r;
      w.blast(z.side, z.x + sin(a) * d, z.z + cos(a) * d, SHELL);
      next += 1 / (SHELLS * (1 + 0.4 * (z.stufe ?? 0)));
    }
    this.nextShell.set(z.id, next);
  }

  /** Steht das Gebäude in einem Kurzschluss? Der Impuls trifft beide Seiten. */
  kurz(b: { x: number; z: number; radius: number }): boolean {
    const { zones, time } = this.w.state;
    for (const o of zones) if (o.power === 'kurzschluss' && time >= o.from && hypot(o.x - b.x, o.z - b.z) - b.radius <= o.r) return true;
    return false;
  }

  /** Was nach dem Anflug einmal geschieht */
  private land(z: PowerZone): void {
    const { w } = this;
    if (z.power === 'minensperre') {
      const home = w.owns(z.side, 'kommando') ?? w.owns(z.side, 'lage'), a = home ? atan2(z.x - home.x, z.z - home.z) : 0;
      for (const k of [-1, 1]) w.placeBuilding('minen', z.side, { x: z.x + cos(a) * 4 * k, z: z.z - sin(a) * 4 * k });
      return;
    }
    if (z.power === 'kurzschluss') {
      for (const u of w.units) {
        if (u.dead || u.trupp || hypot(u.x - z.x, u.z - z.z) > z.r) continue;
        if (u.kind === 'drohne') w.kill(u, z.side);
        else if (!u.air) w.lege(u);
        else if (u.flying) { u.hp -= u.maxHp * 0.4; u.lastHit = w.state.time; if (u.hp <= 0) w.kill(u, z.side); }
      }
      return;
    }
    const wer = TRUPPE[z.power]?.[(z.stufe ?? 1) - 1]; if (!wer) return;
    const ids = wer.map((kind, i) => {
      const a = i * 2.4, d = i ? 3.2 : 0, u = w.placeUnit(kind, z.side, z.x + sin(a) * d, z.z + cos(a) * d);
      w.state.players[z.side].stats.built++;
      return u.id;
    });
    if (z.power === 'absetzung') w.emit({ type: 'absprung', ids, x: z.x, z: z.z });
  }

  /** Grubengas: Trupps im Freien ersticken, gleich welcher Seite */
  private gas(z: PowerZone): void {
    const { w } = this;
    for (const u of w.units) {
      if (u.dead || !u.trupp || hypot(u.x - z.x, u.z - z.z) > z.r) continue;
      u.hp -= GAS * TICK; u.lastHit = w.state.time;
      if (u.hp <= 0) w.kill(u, z.side);
    }
  }

  /** Bordkanonen ziehen einen Streifen durch das Ziel, je Flieger eine Spur */
  private strafe(z: PowerZone): void {
    const { w } = this, a = z.kurs ?? 0, n = z.stufe ?? 1, takt = UEBERFLUG / STOESSE;
    let next = this.nextShell.get(z.id) ?? z.from;
    while (next <= w.state.time && next < z.from + UEBERFLUG - 1e-9) {
      const l = -STREIFEN + ((next - z.from) / UEBERFLUG) * STREIFEN * 2;
      for (let i = 0; i < n; i++) {
        const q = (i - (n - 1) / 2) * REIHE + (this.rng() - 0.5) * 1.2;
        w.blast(z.side, z.x + sin(a) * l + cos(a) * q, z.z + cos(a) * l - sin(a) * q, STOSS);
      }
      next += takt;
    }
    this.nextShell.set(z.id, next);
  }
}
