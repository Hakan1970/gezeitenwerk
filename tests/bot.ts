/**
 * Test-Bot: spielt über game.command() wie ein durchschnittlicher Mensch. Er sieht nur, was der Nebel
 * freigibt, denkt alle 1,5 Sekunden und liest aus den Ziel-Bedingungen, was zu tun ist.
 *
 * Benutzung:
 *   playMission(id, stufe)              spielt eine Mission zu Ende (höchstens limit Spielsekunden) und liefert
 *                                       { won, time, goals, lost }; goals nennt den Stand jedes bekannten Ziels
 *   playMission(id, stufe, 1800, true)  dasselbe, ohne einen Finger zu rühren
 *   new Bot(game).step()                nach jedem game.step() aufrufen, auch im freien Spiel
 * Alle Missionen prüft tests/campaign.test.ts, eine einzelne:
 *   npx vitest run tests/campaign.test.ts -t erste-ebbe
 *
 * Gebäude, deren Verlust (fail: dead) ein Pflichtziel scheitern lässt, deckt er mit Türmen und der Truppe.
 *
 * Er kennt keine einzelne Mission. Er baut und bildet nur aus, was Game.requirement zulässt, und erfüllt Pflichtziele der Arten
 * mined, have, dead, inZone, hold und time; optionale Ziele nur, soweit es sich ergibt. Damit er ein dead-Ziel
 * ohne Umweg findet, braucht es einen marker. Zu begleitende Einheiten (inZone mit tag) führt er nur als
 * Förderlaster hinter der Truppe her, andere laufen in der Truppe mit.
 */
import type { Condition, MissionDef } from '../src/campaign/types';
import { missionById } from '../src/campaign/missions';
import { BUILDINGS, POWERS, TICK, UNITS, costOf, isUnitKind } from '../src/shared/data';
import { tileIndex } from '../src/shared/terrain';
import type { BuildingKind, Difficulty, Entity, Game, Kind, UnitKind, Vec2 } from '../src/shared/types';
import { createGame } from '../src/sim';
import { uv } from '../src/sim/map';

const THINK = 30;
const dist = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const mean = (es: Vec2[]): Vec2 => ({ x: es.reduce((s, e) => s + e.x, 0) / es.length, z: es.reduce((s, e) => s + e.z, 0) / es.length });
const cost = (es: Entity[]): number => es.reduce((s, e) => s + UNITS[e.kind as UnitKind].cost, 0);
const armed = (e: Entity): boolean => (e.isBuilding ? e.kind === 'turm' : UNITS[e.kind as UnitKind].weapon !== undefined);
const idsOf = (es: Entity[]): number[] => es.map((e) => e.id);

/** Einzelbedingungen eines Ziels, all und any aufgelöst */
export const leaves = (c: Condition): Condition[] => (c.type === 'all' || c.type === 'any' ? c.of.flatMap(leaves) : [c]);

type Goal = { at: Vec2; base: boolean; carry?: Kind; hold?: boolean } | null;

export class Bot {
  private def: MissionDef | null;
  private seen = new Map<number, Vec2 & { kind: Kind }>();
  private attacking = false;
  private peak = 0;
  private stage: Vec2 | null = null;
  private stageKey = '';
  private stageSince = 0;
  private pickNo = 0;
  /** gesehene bewaffnete Einheiten des Gegners */
  private met = new Map<number, UnitKind>();

  /** Ohne Mission baut er nur aus und hält seine Basis */
  constructor(private g: Game) { this.def = g.state.mission ? missionById(g.state.mission.id)! : null; }

  private of(side: 0 | 1, f: (e: Entity) => boolean = () => true): Entity[] {
    return [...this.g.state.entities.values()].filter((e) => e.side === side && f(e));
  }
  private visible(e: Vec2): boolean { return this.g.state.fog[tileIndex(this.g.state.map, e.x, e.z)] === 2; }

  step(): void {
    const { g } = this, st = g.state;
    if (st.winner !== null || st.tick % THINK !== 1) return;
    for (const b of this.of(1, (e) => e.isBuilding && this.visible(e))) this.seen.set(b.id, { x: b.x, z: b.z, kind: b.kind });
    for (const [id, p] of this.seen) if (!st.entities.has(id) && this.visible(p)) this.seen.delete(id);
    for (const f of this.of(1, (e) => !e.isBuilding && armed(e) && this.visible(e))) this.met.set(f.id, f.kind as UnitKind);
    for (const id of this.met.keys()) if (!st.entities.has(id)) this.met.delete(id);
    const goals = this.openGoals();
    if (this.of(0, (e) => e.isBuilding).length) this.economy(goals);
    this.army(goals);
  }

  private openGoals(): { conds: Condition[]; optional: boolean; marker: Vec2 | null }[] {
    const { def } = this;
    if (!def) return [{ conds: [{ type: 'time', at: Infinity }], optional: false, marker: null }];
    return this.g.state.mission!.objectives.filter((o) => o.status === 'offen').map((o) => ({
      conds: leaves(def.objectives.find((d) => d.id === o.id)!.done), optional: o.optional, marker: o.marker,
    }));
  }

  /**
   * Eigene Gebäude, deren Verlust ein Pflichtziel scheitern lässt. Darf er welche verlieren, gibt er die auf,
   * die am weitesten von der Basis weg stehen, statt alle halb zu schützen.
   */
  private posts(): Entity[] {
    const { def, g } = this, out: Entity[] = [], own = this.of(0, (e) => e.isBuilding), home = own.find((b) => b.kind === 'kommando');
    if (!def || !home) return out;
    for (const o of g.state.mission!.objectives) {
      const fail = o.status === 'offen' && !o.optional ? def.objectives.find((d) => d.id === o.id)!.fail : undefined;
      for (const c of fail ? leaves(fail) : []) if (c.type === 'dead') {
        const place = def.place.filter((p) => p.side === 0 && p.tag === c.tag && !isUnitKind(p.kind));
        const total = place.reduce((n, p) => n + (p.count ?? 1), 0), alive = new Set<Entity>();
        for (const p of place) for (const b of own) if (b.kind === p.kind && dist(b, uv(...p.at)) < 8) alive.add(b);
        const need = total - (c.count ?? total) + 1;
        out.push(...[...alive].sort((a, b) => dist(a, home) - dist(b, home)).slice(0, Math.max(0, need)));
      }
    }
    return out;
  }

  // --- Aufbau ---

  /** Anteil der Fahrzeuge an den gesehenen Gegnern (nach Kosten) */
  private vehicles(): number {
    let all = 0, v = 0;
    for (const k of this.met.values()) { all += UNITS[k].cost; if (UNITS[k].armor === 'fahrzeug') v += UNITS[k].cost; }
    return all ? v / all : 0.6;
  }

  private economy(goals: ReturnType<Bot['openGoals']>): void {
    const { g } = this, st = g.state, p = st.players[0], t = st.time, may = (k: Kind): boolean => g.requirement(0, k) === null, price = (k: UnitKind): number => costOf(st.factions[0], k);
    const n = (k: Kind): number => this.of(0, (e) => e.kind === k).length
      + this.of(0, (e) => e.isBuilding).reduce((s, b) => s + b.queue.filter((q) => q.kind === k).length, 0);
    const siege = goals.some((o) => !o.optional && o.conds.some((c) => c.type === 'time'));
    const want = new Map<Kind, number>();
    for (const o of goals) for (const c of o.conds) if (c.type === 'have' && (c.side ?? 0) === 0 && (!o.optional || p.salt > (isUnitKind(c.kind) ? UNITS[c.kind] : BUILDINGS[c.kind]).cost + 400)) want.set(c.kind, c.count);

    // Gebäude: Strom, Kaserne, Fahrzeugwerk, Salz, Türme
    let power = 0;
    for (const b of this.of(0, (e) => e.isBuilding)) power += BUILDINGS[b.kind as BuildingKind].power;
    const plan: BuildingKind[] = [];
    if (power < 0) plan.push('kraftwerk');
    if (!n('kaserne')) plan.push('kaserne');
    if (!n('fabrik')) plan.push('fabrik');
    if (!n('salzwerk')) plan.push('salzwerk');
    for (const [k, c] of want) if (!isUnitKind(k) && n(k) < c) plan.push(k);
    const posts = this.posts();
    if (n('turm') < posts.length * 2 || n('turm') < (siege ? 1 + Math.floor(t / 90) : t > 150 ? 1 : 0) && n('turm') < 5 + posts.length) plan.push('turm');
    if (t > 100 && n('salzwerk') < 2) plan.push('salzwerk');
    if (t > 240 && n('fabrik') < 2 && p.salt > 900) plan.push('fabrik');
    if (t > 300 && !n('lage') && may('lage')) plan.push('lage');
    let saving = 0;
    for (let k of plan) {
      if (k !== 'kraftwerk' && power + BUILDINGS[k].power < 0) k = 'kraftwerk';
      if (!may(k)) continue;
      if (p.salt < BUILDINGS[k].cost) { saving = BUILDINGS[k].cost; break; }
      const at = this.site(k);
      if (at && g.command(0, { type: 'build', kind: k, at }).ok) break;
    }

    // Einheiten
    const lf = this.of(0, (e) => e.kind === 'kommando')[0];
    const haulers = Math.min(8, 3 + n('salzwerk') * 2);
    if (lf && !lf.queue.length && n('laster') < haulers && may('laster')) g.command(0, { type: 'train', buildingId: lf.id, kind: 'laster' });
    const force = this.of(0, (e) => !e.isBuilding && armed(e)), fighters = force.length;
    const foot = cost(force.filter((e) => UNITS[e.kind as UnitKind].armor === 'trupp')), v = this.vehicles();
    const wheels = (Object.keys(UNITS) as UnitKind[]).some((k) => UNITS[k].from === 'fabrik' && UNITS[k].weapon && may(k)) && n('fabrik') > 0;
    const mixes: Record<'kaserne' | 'fabrik', UnitKind[]> = {
      kaserne: v > 0.7 ? ['raketen', 'raketen', 'schuetzen', 'pioniere'] : v < 0.35 ? ['schuetzen', 'schuetzen', 'raketen', 'pioniere'] : ['schuetzen', 'raketen', 'pioniere'],
      fabrik: v < 0.35 ? ['panzer', 'spaeher', 'spaeher', 'panzer', 'haubitze'] : ['panzer', 'panzer', 'spaeher', 'panzer', 'haubitze'],
    };
    // Besonderheiten der Völker nur im freien Spiel, Missionen erlauben sie nicht
    if (!this.def) { mixes.kaserne.push('scharf', 'sturm', 'taucher'); mixes.fabrik.push('moerser', 'gleiter', 'stoerer', 'bastion'); }
    for (const w of this.of(0, (e) => (e.kind === 'fabrik' || e.kind === 'kaserne') && e.progress >= 1)) {
      if (w.queue.length >= 2) continue;
      const from = w.kind as 'fabrik' | 'kaserne', mix = mixes[from];
      let kind: UnitKind | undefined;
      for (const [k, c] of want) if (isUnitKind(k) && UNITS[k].from === from && may(k) && n(k) < c) kind = k;
      // Trupps ergänzen die Fahrzeuge, solange es welche gibt
      if (!kind && from === 'kaserne' && wheels && fighters >= 4 && foot > cost(force) * 0.35 && n('pioniere')) continue;
      if (!kind) for (let i = 0; i < mix.length && !kind; i++) {
        const k = mix[(this.pickNo + i) % mix.length]!;
        if (may(k) && (k !== 'pioniere' || (fighters >= 3 && n('pioniere') < 1 + fighters / 8))) { kind = k; this.pickNo += i; }
      }
      if (!kind || (saving && fighters >= 4 && p.salt < saving + price(kind))) continue;
      if (g.command(0, { type: 'train', buildingId: w.id, kind }).ok) this.pickNo++;
    }
    // Fähigkeiten: vor die eigene Truppe, sobald es sich ergibt
    for (const o of p.powers) if (!o.locked && o.ready <= 0 && force.length && p.salt > POWERS[o.id].cost + 200) g.command(0, { type: 'power', power: o.id, at: mean(force) });
  }

  private site(kind: BuildingKind): Vec2 | null {
    const { g } = this, map = g.state.map, own = this.of(0, (e) => e.isBuilding), towers = own.filter((b) => b.kind === 'turm');
    // Türme zuerst dorthin, wo ein geschütztes Gebäude die wenigsten hat
    const cover = (p: Entity): number => towers.filter((b) => dist(b, p) < 18).length;
    const post = this.posts().filter((p) => cover(p) < 2).sort((a, b) => cover(a) - cover(b))[0];
    const home = own.find((b) => b.kind === 'kommando') ?? own[0]!, mid = { x: map.size / 2, z: map.size / 2 };
    const salts = [...g.state.salts.values()].filter((s) => s.amount > 200 && g.state.fog[tileIndex(map, s.x, s.z)]);
    let best: Vec2 | null = null, bs = Infinity;
    for (let z = map.tile; z < map.size; z += map.tile) for (let x = map.tile; x < map.size; x += map.tile) {
      const at = { x, z };
      if (!own.some((b) => dist(b, at) <= 24)) continue;
      let s = Math.abs(dist(at, home) - 14);
      if (kind === 'turm' && post) s = Math.abs(dist(at, post) - 8) + dist(at, mid) * 0.05;
      else if (kind === 'turm') s = Math.abs(dist(at, home) - 18) + dist(at, mid) * 0.5 + own.filter((b) => b.kind === 'turm').reduce((a, b) => a + Math.max(0, 12 - dist(b, at)), 0);
      if (kind === 'salzwerk') s = Math.min(...salts.map((n) => dist(n, at) + (own.some((b) => b.kind === 'salzwerk' && dist(b, n) < 26) ? 30 : 0)), 999);
      if (s < bs && g.canPlace(0, kind, at).ok) { bs = s; best = at; }
    }
    return best;
  }

  // --- Truppen ---

  /** Was die Armee als Nächstes tun soll, aus den offenen Pflichtzielen gelesen */
  private objective(goals: ReturnType<Bot['openGoals']>, from: Vec2): Goal {
    const options: NonNullable<Goal>[] = [];
    for (const o of goals) if (!o.optional) for (const c of o.conds) {
      if (c.type === 'dead') {
        const base = this.def!.start.enemy === 'basis';
        if (o.marker) options.push({ at: o.marker, base });
        else {
          const known = [...this.seen.values()].sort((a, b) => dist(a, from) - dist(b, from))[0];
          options.push({ at: known ?? uv(69, 0), base });
        }
      } else if (c.type === 'inZone' && (c.side ?? 0) === 0) {
        options.push({ at: o.marker ?? uv(...c.at), base: false, carry: this.def!.place.find((p) => p.side === 0 && c.tag !== undefined && p.tag === c.tag)?.kind });
      } else if (c.type === 'hold') options.push({ at: o.marker ?? uv(...c.at), base: false, hold: true });
    }
    return options.sort((a, b) => dist(a.at, from) - dist(b.at, from))[0] ?? null;
  }

  private army(goals: ReturnType<Bot['openGoals']>): void {
    const { g } = this, st = g.state;
    const men = this.of(0, (e) => !e.isBuilding && e.kind !== 'laster'), own = this.of(0, (e) => e.isBuilding);
    const fighters = men.filter(armed), haulers = this.of(0, (e) => e.kind === 'laster');
    const foes = this.of(1, (e) => !e.isBuilding && armed(e) && this.visible(e));
    if (!fighters.length) {
      // letzter Ausweg ohne Kämpfer: mit dem Rest zum Ziel laufen
      const o = this.objective(goals, men[0] ?? haulers[0] ?? { x: 0, z: 0 });
      if (!own.length && o && st.tick % (THINK * 4) === 1) g.command(0, { type: 'move', ids: idsOf([...men, ...haulers]), to: o.at });
      return;
    }
    const c = mean(fighters), goal = this.objective(goals, c);

    // Schutz geht vor: Gegner nahe der Basis bzw. des Zugs
    const posts = this.posts(), base = own.find((b) => b.kind === 'kommando');
    const wards = posts.length ? own.filter((b) => posts.some((p) => dist(p, b) < 24) || (base && dist(base, b) < 40)) : own.length ? own : goal?.carry ? haulers.filter((h) => dist(h, c) < 60) : [];
    const threat = foes.filter((f) => wards.some((w) => dist(w, f) < (own.length ? 34 : 20))).sort((a, b) => dist(a, c) - dist(b, c))[0];
    if (threat && (!this.attacking || cost(foes.filter((f) => dist(f, threat) < 25)) > 500)) {
      const free = men.filter((u) => u.state === 'idle' || (u.state === 'move' && u.goal && dist(u.goal, threat) > 14));
      this.go(free, threat);
      this.stage = null;
      if (goal?.carry) this.halt(haulers);
      return;
    }

    // zu schützende Gebäude: beim entferntesten warten, die näheren deckt die Basis
    const front = posts.length ? this.toward(posts[posts.length - 1]!, { x: st.map.size / 2, z: st.map.size / 2 }, 7) : own.length ? this.toward(own.find((b) => b.kind === 'kommando') ?? own[0]!, { x: st.map.size / 2, z: st.map.size / 2 }, 20) : c;
    const might = cost(fighters);
    if (own.length && goal) {
      const guess = cost(foes.filter((f) => dist(f, goal.at) < 30)) * 1.6;
      if (!this.attacking && might >= Math.max(goal.base ? 4000 : 1400, guess)) { this.attacking = true; this.peak = might; }
      this.peak = Math.max(this.peak, might);
      if (this.attacking && might < this.peak * 0.35) { this.attacking = false; this.stage = null; g.command(0, { type: 'move', ids: idsOf(men), to: front }); return; }
    }
    if (!goal || (own.length && !this.attacking)) {
      this.go(men.filter((u) => u.state === 'idle' && dist(u, front) > 14), front);
      return;
    }
    // Nachschub sammelt sich zu Hause und stößt gruppenweise dazu
    const main = own.length ? men.filter((u) => dist(u, c) < 45 || dist(u, front) > 25) : men;
    const late = men.filter((u) => !main.includes(u));
    if (cost(late) >= 900) this.go(late, c);
    this.advance(main, goal, haulers, foes);
  }

  /** In Etappen vorrücken, damit die Gruppe zusammenbleibt */
  private advance(men: Entity[], goal: NonNullable<Goal>, haulers: Entity[], foes: Entity[]): void {
    if (!men.length) return;
    const st = this.g.state, key = `${goal.at.x.toFixed(0)}|${goal.at.z.toFixed(0)}`, c = mean(men);
    if (key !== this.stageKey) { this.stageKey = key; this.stage = null; }
    const busy = men.some((u) => u.state === 'attack' || u.state === 'repair') || foes.some((f) => dist(f, c) < 26);
    const there = this.stage && men.filter((u) => dist(u, this.stage!) < 12).length >= men.length * 0.8;
    const waited = st.time - this.stageSince;
    if (!this.stage || (!busy && (there || waited > 30))) {
      this.stage = this.along(c, goal.at, 20);
      this.stageSince = st.time;
      this.go(men, this.stage);
    } else {
      // Zurückgebliebene nachholen, Gebäude am Ziel gezielt angreifen
      const idle = men.filter((u) => u.state === 'idle');
      const b = [...this.seen].filter(([, p]) => dist(p, goal.at) < 24).sort((x, y) => dist(x[1], c) - dist(y[1], c))[0];
      if (b && idle.length && dist(c, goal.at) < 40) this.g.command(0, { type: 'attack', ids: idsOf(idle.filter(armed)), targetId: b[0] });
      else this.go(idle.filter((u) => dist(u, this.stage!) > 12), this.stage);
    }
    if (!goal.carry) return;
    const cargo = haulers.filter((h) => h.kind === goal.carry);
    if (goal.carry !== 'laster') return;
    if (foes.some((f) => cargo.some((h) => dist(h, f) < 22))) return;
    const arrived = dist(c, goal.at) < 14 && !busy;
    const to = arrived ? goal.at : this.along(this.stage, mean(cargo), 16);
    if (arrived || dist(mean(cargo), c) > 22) this.g.command(0, { type: 'move', ids: idsOf(cargo.filter((h) => !h.goal || dist(h.goal, to) > 8)), to });
  }

  private halt(us: Entity[]): void {
    const ids = idsOf(us.filter((u) => u.state === 'move'));
    if (ids.length) this.g.command(0, { type: 'stop', ids });
  }
  private go(us: Entity[], to: Vec2): void {
    if (us.length) this.g.command(0, { type: 'move', ids: idsOf(us), to: { x: to.x, z: to.z }, attackMove: true });
  }
  private toward(a: Vec2, b: Vec2, d: number): Vec2 {
    const l = dist(a, b) || 1;
    return { x: a.x + ((b.x - a.x) / l) * d, z: a.z + ((b.z - a.z) / l) * d };
  }

  /** Punkt nach d Metern auf dem kürzesten Weg von a nach b (Breitensuche über freie Kacheln) */
  private along(a: Vec2, b: Vec2, d: number): Vec2 {
    const map = this.g.state.map, n = map.n, goal = tileIndex(map, a.x, a.z), start = tileIndex(map, b.x, b.z);
    const next = new Int32Array(n * n).fill(-1), q = [start];
    next[start] = start;
    for (let i = 0; i < q.length && next[goal] < 0; i++) {
      const t = q[i]!, x = t % n;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) {
        const u = t + dx + dz * n;
        if (x + dx < 0 || x + dx >= n || u < 0 || u >= n * n || next[u]! >= 0) continue;
        // Start und Ziel dürfen im Fels liegen (Schwerpunkt einer Gruppe)
        if (map.blocked[u] && u !== goal) continue;
        next[u] = t; q.push(u);
      }
    }
    if (next[goal]! < 0) return b;
    let t = goal, l = 0;
    const p = (i: number): Vec2 => ({ x: (i % n + 0.5) * map.tile, z: (Math.floor(i / n) + 0.5) * map.tile });
    while (t !== start && l < d) { const u = next[t]!; l += dist(p(t), p(u)); t = u; }
    return t === start ? b : p(t);
  }
}

export interface BotRun { won: boolean; time: number; goals: Record<string, string>; lost: number }
export function playMission(id: string, difficulty: Difficulty, limit = 2400, idle = false): BotRun {
  const g = createGame({ seed: 1, difficulty, mission: id }), bot = new Bot(g);
  while (g.state.winner === null && g.state.time < limit - TICK) { g.step(); if (!idle) bot.step(); }
  return {
    won: g.state.winner === 0, time: Math.round(g.state.time), lost: g.state.players[0].stats.lost,
    goals: Object.fromEntries(g.state.mission!.objectives.map((o) => [o.id, o.status])),
  };
}
