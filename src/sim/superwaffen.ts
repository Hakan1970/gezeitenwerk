import { sin, cos, atan2, hypot } from '../shared/mathe';
import type { PowerZone, Side, SuperId, Vec2 } from '../shared/types';
import { BUILDINGS, POWERS, TICK } from '../shared/data';
import { BLOCKS, BLOCK_FLIGHT, BLOCK_R, DIVE, DRILL_MIN, DRILL_SPEED, DRONES, LANE, SWARM_FLIGHT, blockRun, lanePoint } from '../shared/superwaffen';
import { makeRng, type Rng } from './rng';
import type { Ent, World } from './world';

/** Steinschlag: Schaden je Block, einmal je Ziel; nach so vielen Gebäuden zerspringt ein Block */
const BLOCK = { unit: 300, trupp: 200, building: 700, smash: 3 };
/** Grubenbruch: Schaden in der Mitte, am Rand bleibt rim davon; hold = Sekunden, die Fahrzeuge und Trupps festsitzen */
const PIT = { unit: 260, trupp: 120, building: 3300, rim: 0.6, hold: 8 };
/** So viel nimmt jeder Pioniertrupp im Zielgebiet dem Einbruch, höchstens SHORE_MAX */
const SHORE = 0.2, SHORE_MAX = 0.6;
const DRONE = { damage: 90, splash: 2.2, vsBuilding: 2, vsTruppe: 0.7 };
/** Abschüsse je Sekunde, die eine Einheit in Reichweite des Gebiets schafft; höchstens SHOT_MAX aller Drohnen */
const GUNS: Partial<Record<string, number>> = { flak: 0.55, raketen: 0.18, turm: 0.2 }, SHOT_MAX = 0.75;

/** Superwaffen beider Seiten: Aufladen am Bauwerk, Auslösen und Wirkung */
export class Superwaffen {
  private rng: Rng;
  private frei = new Set<number>();
  /** Steinschlag: je Zone die Treffer "Block:Ziel" und die Zahl zerstörter Gebäude je Block */
  private rolled = new Map<number, { hit: Set<string>; smashed: number[] }>();
  private swarms = new Map<number, { next: number; sent: number; shot: number; guns: number }>();
  private dives: { t: number; side: Side; target: number | null; x: number; z: number }[] = [];

  constructor(private w: World, seed: number) { this.rng = makeRng(seed ^ 0x51ab); }

  /** Warum das Bauwerk gerade nicht lädt und nicht auslöst, oder null */
  stalled(side: Side, id: SuperId): string | null {
    const site = POWERS[id].site!, b = this.w.owns(side, site), name = BUILDINGS[site].name;
    if (!b) return `Dafür brauchst du das Gebäude „${name}“.`;
    if (b.jammed) return `${name}: vom Gegner gestört.`;
    return this.w.lowPower(side) ? `${name}: zu wenig Strom.` : null;
  }

  /** Countdown weiterzählen; ohne Bauwerk beginnt er von vorn */
  charge(side: Side): void {
    for (const p of this.w.state.players[side].powers) {
      const def = POWERS[p.id];
      if (!def.site) continue;
      const id = p.id as SuperId;
      p.locked = !this.w.owns(side, def.site);
      if (p.locked) { p.ready = p.span = def.cooldown; p.paused = false; continue; }
      // In Missionen schlägt der Gegner nur nach Drehbuch zu, sein Bauwerk lädt auch mit Strom nicht
      p.paused = this.stalled(side, id) !== null || (side === 1 && !!this.w.mission);
      if (p.paused || p.ready <= 0) continue;
      const before = p.ready;
      p.ready = Math.max(0, p.ready - TICK);
      if (p.ready < 1e-6) p.ready = 0;
      for (const left of [60, 10, 0]) if (before > left && p.ready <= left) this.w.emit({ type: 'countdown', side, power: id, left });
    }
  }

  launch(side: Side, power: SuperId, at: Vec2): void { const b = this.w.owns(side, POWERS[power].site!)!; this.los(side, power, b, at, b.heading); }
  /** Mission: Schlag ohne Bauwerk auf der Karte; er lässt sich nicht mehr abbrechen */
  schlag(side: Side, power: SuperId, von: Vec2, at: Vec2): void { this.frei.add(this.los(side, power, von, at, 0)); }

  private los(side: Side, power: SuperId, b: Vec2, at: Vec2, sonst: number): number {
    const { w } = this, now = w.state.time, def = POWERS[power], id = w.newId();
    const dist = hypot(at.x - b.x, at.z - b.z), heading = dist > 0.1 ? atan2(at.x - b.x, at.z - b.z) : sonst;
    const wait = power === 'steinschlag' ? BLOCK_FLIGHT : power === 'grubenbruch' ? Math.max(DRILL_MIN, dist / DRILL_SPEED) : SWARM_FLIGHT, from = now + wait;
    const reach: number[] = [];
    if (power === 'steinschlag') for (let i = 0; i < BLOCKS; i++) reach.push(this.clearRun(at, heading, i));
    w.state.zones.push({ id, power, side, x: at.x, z: at.z, r: def.r, from, until: from + def.seconds, strike: { start: now, ox: b.x, oz: b.z, heading, reach } });
    return id;
  }

  /** So weit rollt ein Block, bis Fels ihn aufhält. Fels vor dem Aufschlagpunkt zählt nicht, der Block kommt von oben. */
  private clearRun(at: Vec2, heading: number, i: number): number {
    const { map } = this.w.state, blocked = (d: number): boolean => {
      const p = lanePoint(at.x, at.z, heading, i, d), x = Math.floor(p.x / map.tile), z = Math.floor(p.z / map.tile);
      return x < 0 || z < 0 || x >= map.n || z >= map.n || map.blocked[z * map.n + x] === 1;
    };
    if (blocked(0)) return 0;
    let d = 0;
    while (d < LANE * 2 && !blocked(d + 0.5)) d += 0.5;
    return d;
  }

  step(): void {
    const { w } = this, now = w.state.time;
    for (const z of w.state.zones) {
      if (z.power === 'steinschlag') { if (now >= z.from) this.roll(z); }
      else if (z.power === 'grubenbruch') this.dig(z);
      else if (z.power === 'frachtschwarm' && now >= z.from) this.swarm(z);
    }
    if (this.dives.length) {
      for (const d of this.dives) {
        const t = w.ent(d.target);
        if (t && !t.dead) { d.x = t.x; d.z = t.z; }
        if (now >= d.t) w.blast(d.side, d.x, d.z, DRONE, false);
      }
      this.dives = this.dives.filter((d) => now < d.t);
    }
    for (const m of [this.rolled, this.swarms]) for (const id of m.keys()) if (!w.state.zones.some((z) => z.id === id)) m.delete(id);
  }

  private roll(z: PowerZone): void {
    const { w } = this, now = w.state.time;
    let mem = this.rolled.get(z.id);
    if (!mem) this.rolled.set(z.id, (mem = { hit: new Set(), smashed: Array.from({ length: BLOCKS }, () => 0) }));
    for (let i = 0; i < BLOCKS; i++) {
      const d = blockRun(z, i, now), reach = z.strike!.reach;
      // liegt schon still, oder ist noch in der Luft
      if (d <= 0 || d >= reach[i]!) continue;
      const p = lanePoint(z.x, z.z, z.strike!.heading, i, d);
      for (const list of [w.units, w.buildings]) for (const e of list) {
        if (e.dead || e.flying) continue;
        const near = e.isBuilding ? hypot(Math.max(Math.abs(p.x - e.x) - e.half, 0), Math.max(Math.abs(p.z - e.z) - e.half, 0)) : hypot(p.x - e.x, p.z - e.z) - e.radius;
        const key = `${i}:${e.id}`;
        if (near > BLOCK_R || mem.hit.has(key)) continue;
        mem.hit.add(key);
        w.strike(z.side, e, e.isBuilding ? BLOCK.building : e.trupp ? BLOCK.trupp : BLOCK.unit);
        if (!e.isBuilding) continue;
        w.emit({ type: 'hit', x: p.x, z: p.z, splash: 3 });
        if (++mem.smashed[i]! >= BLOCK.smash) { reach[i] = d; break; }
      }
    }
  }

  private dig(z: PowerZone): void {
    const { w } = this, now = w.state.time;
    if (now < z.from) {
      const b = w.owns(z.side, 'grubenkopf');
      if (this.frei.has(z.id)) return;
      if (b && !b.jammed) return;
      z.until = now;
      w.emit({ type: 'aborted', side: z.side, power: 'grubenbruch', x: z.x, z: z.z });
      return;
    }
    // genau ein Takt: der Einbruch
    if (now - z.from >= TICK - 1e-6) return;
    let crews = 0;
    for (const u of w.units) if (u.side !== z.side && u.kind === 'pioniere' && !u.dead && hypot(u.x - z.x, u.z - z.z) <= z.r + 2) crews++;
    const held = 1 - Math.min(crews * SHORE, SHORE_MAX);
    w.emit({ type: 'collapse', x: z.x, z: z.z, r: z.r });
    for (const list of [w.units, w.buildings]) for (const e of list) {
      if (e.dead || e.flying) continue;
      const d = Math.max(hypot(e.x - z.x, e.z - z.z) - (e.isBuilding ? e.half : 0), 0);
      if (d > z.r) continue;
      if (!e.isBuilding) e.heldUntil = now + PIT.hold;
      w.strike(z.side, e, (e.isBuilding ? PIT.building : e.trupp ? PIT.trupp : PIT.unit) * (1 - (1 - PIT.rim) * (d / z.r)) * held);
    }
  }

  private swarm(z: PowerZone): void {
    const { w } = this, now = w.state.time;
    let s = this.swarms.get(z.id);
    if (!s) this.swarms.set(z.id, (s = { next: z.from, sent: 0, shot: 0, guns: 0 }));
    for (const list of [w.units, w.buildings]) for (const e of list) {
      const rate = GUNS[e.kind];
      if (!rate || e.side === z.side || e.dead || e.progress < 1 || e.jammed || (e.isBuilding && w.lowPower(e.side))) continue;
      if (hypot(e.x - z.x, e.z - z.z) <= z.r + (e.weapon?.range ?? 0) * 0.5) s.guns += rate * TICK;
    }
    const every = (POWERS.frachtschwarm.seconds - DIVE * 2) / DRONES;
    while (s.sent < DRONES && s.next <= now) {
      s.next += every; s.sent++;
      const t = this.prey(z), a = this.rng() * Math.PI * 2, d = Math.sqrt(this.rng()) * z.r;
      const x = t ? t.x : z.x + sin(a) * d, y = t ? t.z : z.z + cos(a) * d;
      const shot = s.guns >= 1 && s.shot < DRONES * SHOT_MAX;
      if (shot) { s.guns--; s.shot++; }
      w.emit({ type: 'drone', x, z: y, shot });
      if (!shot) w.mission?.drohne(z.side, z.x, z.z, z.r);
      if (!shot) this.dives.push({ t: now + DIVE, side: z.side, target: t ? t.id : null, x, z: y });
    }
    // Abschüsse lassen sich nicht ansparen
    s.guns = Math.min(s.guns, 3);
  }

  /** Jede Drohne wählt ein Ziel im Gebiet; Fahrzeuge und Geschütztürme ziehen sie stärker an */
  private prey(z: PowerZone): Ent | null {
    const all: Ent[] = [];
    let sum = 0;
    const weight = (e: Ent): number => (e.isBuilding ? (e.weapon ? 3 : 2) : e.trupp ? 1 : 2);
    for (const list of [this.w.units, this.w.buildings]) for (const e of list) {
      if (e.side === z.side || e.dead || e.flying || hypot(e.x - z.x, e.z - z.z) > z.r) continue;
      all.push(e); sum += weight(e);
    }
    let r = this.rng() * sum;
    for (const e of all) if ((r -= weight(e)) < 0) return e;
    return null;
  }
}
