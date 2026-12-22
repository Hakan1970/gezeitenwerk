import type { BuildingKind, Difficulty, Kind, MissionState, ObjectiveState, Side, UnitKind, Vec2 } from '../shared/types';
import { TICK, isUnitKind } from '../shared/data';
import type { Action, Condition, MissionDef, ObjectiveDef, Spot } from '../campaign/types';
import { SMALL, TILE, uv } from './map';
import type { Ent, World } from './world';

/** Marke, die die gegnerische Kommandozentrale von selbst bekommt */
export const HEART = 'herz';

/** Faktor auf die Anzahl gegnerischer Einheiten in place und spawn */
const FOES: Record<Difficulty, number> = { leicht: 1, normal: 1.25, schwer: 1.8 };

/** Marken, deren Verluste eine Bedingung einzeln zählt: ihre Anzahl darf sich nicht ändern */
function countedTags(def: MissionDef): Set<string> {
  const out = new Set<string>();
  const visit = (c: Condition): void => {
    if (c.type === 'all' || c.type === 'any') c.of.forEach(visit);
    else if (c.type === 'dead' && c.count !== undefined) out.add(c.tag);
  };
  for (const o of def.objectives) { visit(o.done); if (o.fail) visit(o.fail); }
  for (const t of def.triggers) visit(t.when);
  return out;
}

interface Goal { def: ObjectiveDef; state: ObjectiveState; known: boolean }

/**
 * Führt eine MissionDef aus: setzt die Aufstellung, prüft jeden Schritt Ziele und Auslöser
 * und entscheidet über Sieg und Niederlage. Kennt keine einzelne Mission.
 */
export class MissionRun {
  readonly state: MissionState;
  private goals: Goal[];
  /** Auslöser, die schon gefeuert haben, mit Zeitpunkt */
  private fired = new Map<string, number>();
  /** Ids aller Einheiten und Gebäude, die eine Marke je getragen haben */
  private tags = new Map<string, number[]>();
  /** Seite beim Auftritt: ein übernommenes Gebäude zählt für seinen alten Besitzer als verloren */
  private owner = new Map<number, Side>();
  /** gehaltene Sekunden je hold-Bedingung und der Schritt, in dem zuletzt gezählt wurde */
  private holds = new Map<Condition, { t: number; tick: number }>();
  private spots = new Map<string, Vec2>();
  private counted: Set<string>;

  constructor(private w: World, readonly def: MissionDef) {
    this.counted = countedTags(def);
    this.goals = def.objectives.map((o) => ({
      def: o, known: !o.hidden,
      state: { id: o.id, text: o.text, optional: o.optional === true, status: 'offen', progress: null, timeLeft: null, marker: null },
    }));
    this.state = { id: def.id, objectives: [], allowed: { buildings: [...def.allowed.buildings], units: [...def.allowed.units] } };

    for (const b of w.buildings) if (b.side === 1 && b.kind === 'kommando') this.mark(HEART, b);
    // erst alle Gebäude, damit keine Einheit darunter landet
    for (const p of def.place) if (!isUnitKind(p.kind)) {
      for (let i = 0; i < (p.count ?? 1); i++) this.mark(p.tag, w.placeBuilding(p.kind, p.side, this.spot(p.at)));
    }
    // die Startbasis hat ihre Einheiten schon aufgestellt: beiseite rücken, wo jetzt ein Gebäude steht
    for (const u of w.units) if (w.nav.isSolid(u.x, u.z)) {
      const t = w.nav.nearestFree(u.x, u.z, w.nav.mainComp());
      u.x = u.px = u.ox = w.nav.centerX(t); u.z = u.pz = u.oz = w.nav.centerZ(t); u.eject = false;
    }
    for (const p of def.place) if (isUnitKind(p.kind)) {
      const at = this.spot(p.at), n = this.strength(p.side, p.count ?? 1, p.tag);
      for (let i = 0; i < n; i++) {
        const u = w.placeUnit(p.kind, p.side, at.x, at.z);
        if (p.order) u.script = p.order;
        this.mark(p.tag, u);
      }
    }
    for (const g of this.goals) g.state.marker = this.marker(g.def);
    this.list();
    this.refresh();
  }

  /** Kartenachsen zu Weltmetern, auf die nächste begehbare Stelle gerückt. Gleicher Ort, gleicher Punkt. */
  spot(at: Spot): Vec2 {
    const key = `${at[0]}|${at[1]}`;
    let p = this.spots.get(key);
    if (!p) {
      p = uv(at[0], at[1]);
      const { blocked } = this.w.state.map, max = SMALL * TILE - TILE / 2;
      p.x = Math.min(Math.max(p.x, TILE / 2), max); p.z = Math.min(Math.max(p.z, TILE / 2), max);
      // Alles, was nicht Fels ist, hängt zusammen (siehe map.ts). Gebäude zählen nicht: sie kommen und gehen.
      if (blocked[Math.floor(p.z / TILE) * SMALL + Math.floor(p.x / TILE)]) {
        let bd = Infinity;
        const o = p;
        for (let i = 0; i < SMALL * SMALL; i++) if (!blocked[i]) {
          const x = (i % SMALL + 0.5) * TILE, z = (Math.floor(i / SMALL) + 0.5) * TILE, d = Math.hypot(x - o.x, z - o.z);
          if (d < bd) { bd = d; p = { x, z }; }
        }
      }
      this.spots.set(key, p);
    }
    return p;
  }

  allows(kind: Kind): boolean {
    return isUnitKind(kind) ? this.state.allowed.units.includes(kind) : this.state.allowed.buildings.includes(kind);
  }

  step(): void {
    const { w } = this;
    if (w.state.tick % 20 === 0) this.lead();

    // Ziele und Auslöser hängen voneinander ab: wiederholen, bis sich in diesem Schritt nichts mehr ändert
    for (let changed = true; changed;) {
      changed = this.checkGoals();
      if (this.lost()) { w.end(1); break; }
      for (const t of this.def.triggers) {
        if (this.fired.has(t.id) || !this.test(t.when)) continue;
        this.fired.set(t.id, w.state.time);
        for (const a of t.actions) this.act(a);
        changed = true;
      }
    }
    this.refresh();
    if (w.state.winner !== null || !this.goals.every((g) => g.state.optional || g.state.status === 'erfuellt')) return;
    while (this.checkGoals());
    this.refresh();
    w.end(0);
  }

  // ------------------------------------------------------------------ Ziele

  private checkGoals(): boolean {
    let changed = false;
    for (const g of this.goals) {
      if (!g.known || g.state.status !== 'offen') continue;
      // beide immer prüfen, damit Haltezeiten in jedem Schritt weiterlaufen
      const done = this.test(g.def.done), failed = g.def.fail !== undefined && this.test(g.def.fail);
      if (!done && !failed) continue;
      g.state.status = done ? 'erfuellt' : 'gescheitert';
      this.w.emit({ type: 'objective', id: g.def.id, status: g.state.status });
      changed = true;
    }
    return changed;
  }

  private lost(): boolean {
    if (this.goals.some((g) => !g.state.optional && g.state.status === 'gescheitert')) return true;
    const mine = (es: Ent[]): boolean => es.some((e) => e.side === 0);
    if (this.def.start.player === 'basis') return !mine(this.w.buildings);
    // Ohne Startbasis zählen die Einheiten; eine unterwegs gegründete Basis hält die Mission am Leben, solange sie ausbilden darf
    return !mine(this.w.units) && !(this.state.allowed.units.length > 0 && mine(this.w.buildings));
  }

  private list(): void { this.state.objectives = this.goals.filter((g) => g.known).map((g) => g.state); }

  /** Zähler und Uhren für die Anzeige */
  private refresh(): void {
    for (const g of this.goals) {
      if (!g.known) continue;
      const s = g.state;
      if (s.status !== 'offen') {
        s.timeLeft = null;
        if (s.progress && s.status === 'erfuellt') s.progress.now = s.progress.goal;
        continue;
      }
      if (g.def.clock !== undefined) s.timeLeft = Math.max(0, g.def.clock - this.w.state.time);
      const p = this.count(g.def.done);
      if (!p) s.progress = null;
      else {
        const now = Math.min(Math.floor(p[0] + 1e-6), p[1]);
        if (s.progress) { s.progress.now = now; s.progress.goal = p[1]; } else s.progress = { now, goal: p[1] };
      }
    }
  }

  /** Zählerstand einer Bedingung; null, wenn ein Zähler nichts aussagt */
  private count(c: Condition): [number, number] | null {
    const many = (now: number, goal: number): [number, number] | null => (goal > 1 ? [now, goal] : null);
    switch (c.type) {
      case 'mined': return [this.w.state.players[0].stats.mined, c.amount];
      case 'have': return many(this.owned(c), c.count);
      case 'dead': return many(this.fallen(c.tag), c.count ?? this.tags.get(c.tag)?.length ?? 0);
      case 'inZone': return many(this.inside(this.spot(c.at), c.r, c.side ?? 0, c.tag), c.count);
      case 'hold': return [this.holds.get(c)?.t ?? 0, c.seconds];
      case 'all': return c.of.length === 1 ? this.count(c.of[0]!) : many(c.of.filter((o) => this.test(o)).length, c.of.length);
      default: return null;
    }
  }

  /** Zielgebiet; ist das Ziel eine Marke, deren Gebäude verrückt wurden, wandert es mit */
  private marker(def: ObjectiveDef): ObjectiveState['marker'] {
    if (!def.marker) return null;
    const p = this.spot(def.marker.at), r = def.marker.r;
    if (def.done.type === 'dead') {
      const bs = (this.tags.get(def.done.tag) ?? []).map((id) => this.w.ent(id)!).filter((e) => e.isBuilding);
      if (bs.length && bs.some((b) => Math.hypot(b.x - p.x, b.z - p.z) > r)) {
        const x = bs.reduce((s, b) => s + b.x, 0) / bs.length, z = bs.reduce((s, b) => s + b.z, 0) / bs.length;
        return { x, z, r: Math.max(r, ...bs.map((b) => Math.hypot(b.x - x, b.z - z) + b.radius)) };
      }
    }
    return { x: p.x, z: p.z, r };
  }

  // ------------------------------------------------------------------ Bedingungen

  private test(c: Condition): boolean {
    const { w } = this, now = w.state.time + 1e-6;
    switch (c.type) {
      case 'time': return now >= c.at;
      case 'after': { const t = this.fired.get(c.trigger); return t !== undefined && now >= t + c.seconds; }
      case 'objective': return this.goals.some((g) => g.def.id === c.id && g.state.status === c.status);
      case 'mined': return w.state.players[0].stats.mined >= c.amount;
      case 'have': return this.owned(c) >= c.count;
      case 'dead': { const all = this.tags.get(c.tag)?.length ?? 0; return all > 0 && this.fallen(c.tag) >= (c.count ?? all); }
      case 'inZone': return this.inside(this.spot(c.at), c.r, c.side ?? 0, c.tag) >= c.count;
      case 'hold': return this.held(c);
      // nicht vorzeitig abbrechen: jede Haltezeit muss in jedem Schritt gezählt werden
      case 'all': return c.of.map((o) => this.test(o)).every(Boolean);
      case 'any': return c.of.map((o) => this.test(o)).some(Boolean);
    }
  }

  private held(c: Condition & { type: 'hold' }): boolean {
    const { w } = this, tick = w.state.tick;
    let h = this.holds.get(c);
    if (!h) { h = { t: 0, tick: -1 }; this.holds.set(c, h); }
    if (h.tick !== tick) {
      const p = this.spot(c.at);
      const near = (e: Ent): boolean => Math.hypot(e.x - p.x, e.z - p.z) <= c.r;
      const clear = w.units.some((u) => u.side === 0 && near(u))
        && !w.units.some((u) => u.side === 1 && u.weapon && near(u)) && !w.buildings.some((b) => b.side === 1 && b.weapon && near(b));
      h.t = clear ? h.t + TICK : 0;
      h.tick = tick;
    }
    return h.t >= c.seconds - 1e-6;
  }

  private owned(c: Condition & { type: 'have' }): number {
    const { kind, side = 0 } = c, p = c.at && this.spot(c.at), r = c.r ?? 14;
    let n = 0;
    for (const e of isUnitKind(kind) ? this.w.units : this.w.buildings) {
      if (e.side === side && e.kind === kind && e.progress >= 1 && (!p || Math.hypot(e.x - p.x, e.z - p.z) <= r)) n++;
    }
    return n;
  }

  private fallen(tag: string): number {
    let n = 0;
    for (const id of this.tags.get(tag) ?? []) if (this.w.ent(id)?.side !== this.owner.get(id) && !this.w.carried(id)) n++;
    return n;
  }

  private inside(p: Vec2, r: number, side: Side, tag?: string): number {
    const ids = tag === undefined ? null : this.tags.get(tag) ?? [];
    let n = 0;
    for (const u of this.w.units) if (u.side === side && Math.hypot(u.x - p.x, u.z - p.z) <= r && (!ids || ids.includes(u.id))) n++;
    return n;
  }

  // ------------------------------------------------------------------ Aktionen

  private mark(tag: string | undefined, e: Ent): void {
    if (tag === undefined) return;
    this.owner.set(e.id, e.side);
    const l = this.tags.get(tag);
    if (l) l.push(e.id); else this.tags.set(tag, [e.id]);
  }

  /** Anzahl nach Schwierigkeit; eigene Einheiten, Einzelstücke und einzeln gezählte Marken bleiben, wie sie sind */
  private strength(side: Side, n: number, tag?: string): number {
    if (side === 0 || n <= 1 || (tag !== undefined && this.counted.has(tag))) return n;
    return Math.max(n, Math.floor(n * FOES[this.w.difficulty] + 0.5));
  }

  private act(a: Action): void {
    const { w } = this;
    switch (a.type) {
      case 'radio': w.emit({ type: 'radio', speaker: a.speaker, text: a.text }); return;
      case 'reveal': {
        const g = this.goals.find((o) => o.def.id === a.objective);
        if (!g || g.known) return;
        g.known = true;
        this.list();
        w.emit({ type: 'objective', id: g.def.id, status: 'neu' });
        return;
      }
      case 'spawn': this.reinforce(a); return;
      case 'send': {
        const us = (this.tags.get(a.tag) ?? []).map((id) => w.ent(id)).filter((e): e is Ent => e !== undefined && !e.isBuilding), to = this.spot(a.to);
        for (const u of us) { u.script = 'angriff'; u.scriptTo = to; }
        if (us.length) w.moveGroup(us, to.x, to.z, false);
        return;
      }
      case 'unlock':
        for (const kind of a.kinds) {
          if (this.allows(kind)) continue;
          if (isUnitKind(kind)) this.state.allowed.units.push(kind); else this.state.allowed.buildings.push(kind as BuildingKind);
          w.emit({ type: 'unlock', kind });
        }
        return;
      case 'salt': w.state.players[0].salt = Math.max(0, w.state.players[0].salt + a.amount); return;
      case 'ai': w.setAi(a.on); return;
      case 'focus': { const p = this.spot(a.at); w.emit({ type: 'focus', x: p.x, z: p.z }); return; }
      case 'scout': { const p = this.spot(a.at); w.scoutArea(p.x, p.z, a.r); }
    }
  }

  private reinforce(a: Action & { type: 'spawn' }): void {
    const at = this.spot(a.at), us: Ent[] = [];
    for (const [kind, n] of Object.entries(a.units) as [UnitKind, number][]) for (let i = 0, m = this.strength(a.side, n, a.tag); i < m; i++) {
      const u = this.w.placeUnit(kind, a.side, at.x, at.z);
      this.mark(a.tag, u);
      us.push(u);
    }
    if (!us.length || !a.order) return;
    for (const u of us) u.script = a.order;
    if (a.order === 'posten') return;
    const to = a.to ? this.spot(a.to) : this.prey(a.side, at, true);
    if (a.to) for (const u of us) u.scriptTo = to;
    if (to) this.w.moveGroup(us, to.x, to.z, true);
  }

  /** Angriffsziel: die Basis der Gegenseite, sonst ihr nächstes Gebäude bzw. ihre nächste Einheit */
  private prey(side: Side, from: Vec2, base: boolean): Vec2 | null {
    let best: Ent | null = null, bd = Infinity;
    for (const list of [this.w.buildings, this.w.units]) {
      for (const e of list) {
        if (e.side === side) continue;
        const d = base && e.kind === 'kommando' ? -1 : Math.hypot(e.x - from.x, e.z - from.z);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) break;
    }
    return best && { x: best.x, z: best.z };
  }

  /** Angreifer ohne Aufgabe: am festen Ziel Stellung beziehen, sonst das nächste Opfer suchen */
  private lead(): void {
    for (const side of [0, 1] as const) {
      const idle: Ent[] = [];
      for (const u of this.w.units) {
        if (u.side !== side || u.script !== 'angriff' || !this.w.isIdle(u)) continue;
        if (u.scriptTo) { u.script = 'posten'; u.ox = u.x; u.oz = u.z; } else idle.push(u);
      }
      const to = idle.length ? this.prey(side, idle[0]!, false) : null;
      if (to) this.w.moveGroup(idle, to.x, to.z, true);
    }
  }
}
