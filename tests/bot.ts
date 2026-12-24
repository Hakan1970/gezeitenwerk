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
 *   npx vitest run tests/campaign.test.ts -t weisse-pfanne
 *
 * Gebaut wird mit Baufahrzeugen: je freies Fahrzeug ein Auftrag, liegen gebliebene Rohbauten setzt er fort. Fehlt eine
 * erlaubte Kommandozentrale, gründet er zuerst die Basis.
 *
 * Gebäude, deren Verlust (fail: dead) ein Pflichtziel scheitern lässt, deckt er mit Türmen und der Truppe.
 *
 * Wracks, die ein geborgen-Ziel meint, holen seine Pioniere; an einen arbeit-Ort schickt er die verlangte Art, auch Hubschrauber.
 *
 * Er kennt keine einzelne Mission. Er baut und bildet nur aus, was Game.requirement zulässt, und erfüllt Pflichtziele der Arten
 * mined, have (auch mit Ort), dead, inZone, hold und time; optionale Ziele nur, soweit es sich ergibt. Damit er ein dead-Ziel
 * ohne Umweg findet, braucht es einen marker. Zu begleitende Einheiten (inZone mit tag) führt er nur als
 * Förderlaster hinter der Truppe her, andere laufen in der Truppe mit.
 */
import type { Condition, MissionDef } from '../src/campaign/types';
import { ortAuf, wagenOrt, zugStrecke } from '../src/shared/gleise';
import { missionById } from '../src/campaign/missions';
import { BUILDINGS, FACTIONS, POWERS, TICK, UNITS, costOf, isUnitKind, madeAt } from '../src/shared/data';
import { tileIndex } from '../src/shared/terrain';
import type { BuildingKind, Difficulty, Entity, Game, Kind, UnitKind, Vec2 } from '../src/shared/types';
import { createGame, snapBuild } from '../src/sim';
import { uv } from '../src/sim/map';

const THINK = 30;
const WERKE: BuildingKind[] = ['geschuetz', 'hubplatz', 'schmiede', 'flugplatz'];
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
  /** Bauaufträge, deren Fahrzeug noch unterwegs ist */
  private plans: { kind: BuildingKind; at: Vec2; ids: number[] }[] = [];
  /** eigene Gebäude mit Missionsmarke */
  private tagged = new Map<string, number[]>();
  /** Antwort auf jede Frage der Mission */
  wahl = 1;

  /** Ohne Mission baut er nur aus und hält seine Basis */
  constructor(private g: Game) {
    this.def = g.state.mission ? missionById(g.state.mission.id)! : null;
    const used = new Set<number>();
    for (const p of this.def?.place ?? []) if (p.side === 0 && p.tag && !isUnitKind(p.kind)) for (let i = 0; i < (p.count ?? 1); i++) {
      const at = uv(...p.at), b = this.of(0, (e) => e.kind === p.kind && !used.has(e.id)).sort((x, y) => dist(x, at) - dist(y, at))[0];
      if (b) { used.add(b.id); this.tagged.set(p.tag, [...(this.tagged.get(p.tag) ?? []), b.id]); }
    }
  }

  private of(side: 0 | 1, f: (e: Entity) => boolean = () => true): Entity[] {
    return [...this.g.state.entities.values()].filter((e) => e.side === side && f(e));
  }
  private visible(e: Vec2): boolean { return this.g.state.fog[tileIndex(this.g.state.map, e.x, e.z)] === 2; }

  step(): void {
    const { g } = this, st = g.state;
    if (st.winner !== null) return;
    if (st.mission?.szene) { g.command(0, { type: 'weiter' }); return; }
    if (st.mission?.frage) g.command(0, { type: 'antwort', wahl: this.wahl });
    if (st.mission?.licht && st.mission.wache && st.mission.licht.an !== st.mission.wache.alarm) g.command(0, { type: 'licht', an: st.mission.wache.alarm });
    if (st.mission?.wache && (!st.mission.wache.alarm || st.mission.licht)) { if (st.tick % 6 === 0) this.sneak(); return; }
    if (st.tick % THINK !== 1) return;
    for (const b of this.of(1, (e) => e.isBuilding && !e.schutz && this.visible(e))) this.seen.set(b.id, { x: b.x, z: b.z, kind: b.kind });
    for (const [id, p] of this.seen) if (!st.entities.has(id) && this.visible(p)) this.seen.delete(id);
    for (const f of this.of(1, (e) => !e.isBuilding && armed(e) && this.visible(e))) this.met.set(f.id, f.kind as UnitKind);
    for (const id of this.met.keys()) if (!st.entities.has(id)) this.met.delete(id);
    const goals = this.openGoals();
    if (this.based() || this.of(0, (e) => e.kind === 'bauwagen').length) this.economy(goals);
    else this.powers(goals);
    this.army(goals);
    this.crews(goals);
    this.hauls();
  }

  /** Frachtlaster zum Zug schicken, Schächte umschalten */
  private hauls(): void {
    const { g } = this, m = g.state.mission;
    if (m?.fracht && m.fracht.rest > 0 && this.openGoals().some((o) => !o.optional && o.conds.some((c) => c.type === 'fracht' && !c.unterwegs))) {
      const z = g.state.zuege.find((o) => o.id === this.def!.fracht!.zug)!, line = zugStrecke(g.state.map, z);
      for (const u of this.of(0, (e) => e.kind === 'laster' && (e as { fuhre?: boolean }).fuhre === true && e.last === null && e.state === 'idle')) {
        const w = z.wagen.map((a, i) => ({ a, at: wagenOrt(line, z.s, i) })).filter((q) => q.a === 'luefter').sort((p, q) => dist(p.at, u) - dist(q.at, u))[0];
        if (w && dist(w.at, u) > 8) g.command(0, { type: 'move', ids: [u.id], to: w.at });
      }
    }
    if (m?.grube) {
      const s = m.grube.schaechte, an = s.filter((o) => o.an), nr = s.findIndex((o) => !o.an && !o.aus && o.rest > 0 && (o.luft < 0.5 || an.length < m.grube!.zugleich));
      if (nr >= 0) g.command(0, { type: 'schacht', nr });
    }
  }

  /** Gebäude, die ein erobert-Ziel noch meint */
  private prizes(tag: string): Entity[] {
    const def = this.def!, all = [...def.place, ...def.triggers.flatMap((t) => t.actions).flatMap((a) => (a.type === 'baue' ? [a] : []))];
    return all.filter((p) => p.tag === tag).flatMap((p) => this.of(1, (e) => e.isBuilding && e.kind === p.kind && dist(e, uv(...p.at)) < 15).slice(0, 1));
  }

  /** Pioniere graben, reparieren und erobern, sobald die Truppe den Platz freigekämpft hat */
  private crews(goals: ReturnType<Bot['openGoals']>): void {
    const need = goals.filter((o) => !o.optional), wreck = need.find((o) => o.conds.some((c) => c.type === 'geborgen')), work = wreck ? [] : need.flatMap((o) => o.conds.filter((c) => c.type === 'arbeit'));
    const men = this.of(0, (e) => e.kind === (work[0]?.kind ?? 'pioniere'));
    if (!men.length) return;
    const foes = this.of(1, (e) => armed(e) && !e.schutz && this.visible(e));
    if (wreck) {
      // nur dorthin, wo die Truppe schon steht oder die Basis nah ist
      const { g } = this, taken = new Set<number>(), guard = [...this.of(0, (e) => !e.isBuilding && armed(e)), ...this.of(0, (e) => e.kind === 'kommando')];
      for (const u of men) if (u.state !== 'salvage') {
        const k = [...g.state.wrecks.values()].filter((o) => o.alt && !taken.has(o.id) && (!wreck.marker || dist(o, wreck.marker) < 8) && !foes.some((f) => dist(f, o) < 18) && (guard.filter((f) => dist(f, o) < 22).length >= Math.min(3, guard.length) || guard.some((f) => f.isBuilding && dist(f, o) < 34))).sort((a, b) => dist(a, u) - dist(b, u))[0];
        if (!k) continue;
        taken.add(k.id);
        if (!g.command(0, { type: 'salvage', ids: [u.id], wreckId: k.id }).ok) g.command(0, { type: 'move', ids: [u.id], to: { x: k.x, z: k.z } });
      }
      return;
    }
    if (work.length) {
      const c = work[0]!, at = uv(...c.at);
      // Gleise, Stollen und Verschüttete warten, bis dort niemand mehr schießt
      if (UNITS[c.kind].armor !== 'luft' && foes.some((f) => dist(f, at) < 18)) { const back = men.filter((u) => dist(u, at) < 24 && u.state !== 'move'), a = this.of(0, (e) => !e.isBuilding && armed(e)); if (back.length && a.length && dist(mean(a), at) > 14) this.g.command(0, { type: 'move', ids: idsOf(back), to: mean(a) }); return; }
      const far = men.filter((u) => dist(u, at) > c.r - 1.5 && !(u.goal && dist(u.goal, at) < 3));
      if (far.length && UNITS[c.kind].armor === 'luft') this.fliegen(far, at); else if (far.length) this.g.command(0, { type: 'move', ids: idsOf(far), to: at });
      return;
    }
    const free = men.filter((u) => u.state !== 'capture');
    for (const o of goals) if (!o.optional) for (const c of o.conds) if (c.type === 'erobert') {
      const t = this.prizes(c.tag).filter((b) => free.some((u) => dist(u, b) < 45) && !foes.some((f) => dist(f, b) < 15)).sort((a, b) => dist(a, free[0]!) - dist(b, free[0]!))[0];
      if (t && free.length) { this.g.command(0, { type: 'capture', ids: idsOf(free), targetId: t.id }); return; }
    }
  }

  /** Hubschrauber umfliegen jede Flugabwehr, die er kennt; geht es nur durch sie hindurch, warten sie auf die Truppe */
  private fliegen(us: Entity[], to: Vec2): void {
    const { map } = this.g.state, n = 32, s = map.size / n, abwehr = this.of(1, (e) => armed(e) && e.kind !== 'schuetzen' && this.visible(e) && !!UNITS[e.kind as UnitKind]?.weapon?.air);
    const mid = (t: number): Vec2 => ({ x: (t % n + 0.5) * s, z: (Math.floor(t / n) + 0.5) * s }), at = (p: Vec2): number => Math.min(n - 1, Math.floor(p.z / s)) * n + Math.min(n - 1, Math.floor(p.x / s));
    const teuer = Array.from({ length: n * n }, (_, t) => 1 + abwehr.filter((e) => dist(e, mid(t)) < UNITS[e.kind as UnitKind].weapon!.range + 3).length * 12);
    const D = new Float64Array(n * n).fill(Infinity), next = new Int32Array(n * n).fill(-1), open = new Set([at(to)]);
    D[at(to)] = 0;
    while (open.size) {
      let t = -1, b = Infinity;
      for (const o of open) if (D[o]! < b) { b = D[o]!; t = o; }
      open.delete(t);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const x = t % n + dx, v = t + dx + dz * n;
        if (x < 0 || x >= n || v < 0 || v >= n * n) continue;
        const c = b + teuer[v]! * Math.hypot(dx, dz);
        if (c < D[v]!) { D[v] = c; next[v] = t; open.add(v); }
      }
    }
    if (teuer[at(to)]! > 1) return;
    for (const u of us) {
      let t = at(u);
      for (let k = 0; k < 4 && next[t]! >= 0; k++) t = next[t]!;
      this.g.command(0, { type: 'move', ids: [u.id], to: t === at(to) ? to : mid(t) });
    }
  }

  /** Schleichen: Die gesuchten Einheiten gehen allein, mit Abstand hintereinander, und machen um die Kreise der Wachen einen Bogen */
  private sneak(): void {
    const { g } = this, st = g.state, map = st.map, n = map.n, r = st.mission!.wache!.r, eis = st.mission!.eis;
    const goal = this.openGoals().filter((o) => !o.optional).flatMap((o) => o.conds).find((c) => c.type === 'inZone' || c.type === 'angekommen');
    if (!goal) return;
    const exit = goal.type === 'angekommen' ? this.def!.triggers.flatMap((t) => t.actions).find((a) => a.type === 'ausgang' && a.tag === goal.tag) : undefined;
    const to = uv(...(goal.type === 'inZone' ? goal.at : exit?.type === 'ausgang' ? exit.at : [0, 0] as [number, number])), p = this.def!.place.find((q) => q.tag === goal.tag);
    const us = this.of(0, (e) => e.kind === p?.kind).slice(0, p?.count ?? 1);
    if (!us.length || (us.length > 1 && st.tick % 18)) return;
    const guards = this.of(1, (e) => !e.isBuilding && armed(e)), dread = (x: number, z: number): number => guards.reduce((s, f) => {
      const d = Math.min(dist(f, { x, z }), f.goal ? dist(this.toward(f, f.goal, Math.min(6, dist(f, f.goal))), { x, z }) : Infinity);
      return s + (d < r + 1 ? 400 : d < r + 6 ? 12 * (r + 6 - d) : 0);
    }, 0);
    const D = new Float64Array(n * n).fill(Infinity), next = new Int32Array(n * n).fill(-1), done = new Uint8Array(n * n);
    const start = tileIndex(map, to.x, to.z), own = new Set(us.map((u) => tileIndex(map, u.x, u.z))), offen = new Set(own), open = new Set([start]);
    const mid = (t: number): Vec2 => ({ x: (t % n + 0.5) * map.tile, z: (Math.floor(t / n) + 0.5) * map.tile });
    D[start] = 0;
    while (open.size && offen.size) {
      let t = -1, b = Infinity;
      for (const o of open) if (D[o]! < b) { b = D[o]!; t = o; }
      open.delete(t); offen.delete(t); done[t] = 1;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const x = t % n + dx, v = t + dx + dz * n;
        if (x < 0 || x >= n || v < 0 || v >= n * n || done[v] || (map.blocked[v] && !own.has(v))) continue;
        // bei einer Seite der Karte bleiben, statt zwischen zwei Lücken zu pendeln
        const m = mid(v), c = b + 1 + dread(m.x, m.z) + (!eis && m.x + m.z > map.size + 14 ? 40 : 0);
        if (c < D[v]!) { D[v] = c; next[v] = t; open.add(v); }
      }
    }
    const weg = (u: Entity): number => D[tileIndex(map, u.x, u.z)]!, halt = (u: Entity): void => { if (u.state === 'move') g.command(0, { type: 'stop', ids: [u.id] }); };
    us.sort((a, b) => weg(a) - weg(b)).forEach((u, i) => {
      // nur ein Fahrzeug zugleich auf dem Eis
      if (eis && Math.hypot(u.x - eis.x, u.z - eis.z) < eis.r + 9 && Math.hypot(u.x - eis.x, u.z - eis.z) > eis.r - 3 && us.slice(0, i).some((v) => Math.hypot(v.x - eis.x, v.z - eis.z) < eis.r + 2)) { halt(u); return; }
      let t = tileIndex(map, u.x, u.z), risk = 0;
      for (let k = 0; k < (us.length > 1 ? 5 : 3) && next[t]! >= 0; k++) t = next[t]!;
      risk = dread(mid(t).x, mid(t).z);
      // lieber stehen bleiben als in einen Kreis laufen
      const nah = Math.min(...guards.map((f) => dist(f, u)));
      if ((risk >= 400 && dread(u.x, u.z) < risk) || (nah < r + 2 && nah > 8 && us.length === 1)) {
        // kommt eine Wache näher, dorthin ausweichen, wo sie am wenigsten sieht
        let best = dread(u.x, u.z), aus: Vec2 | null = null;
        if (us.length > 1 && best > 0) for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8, q = { x: u.x + Math.sin(a) * 9, z: u.z + Math.cos(a) * 9 }, d = dread(q.x, q.z);
          if (d < best && !map.blocked[tileIndex(map, q.x, q.z)]) { best = d; aus = q; }
        }
        if (aus) g.command(0, { type: 'move', ids: [u.id], to: aus }); else halt(u);
      } else g.command(0, { type: 'move', ids: [u.id], to: mid(t) });
    });
  }

  /** Hat er eine Basis, die etwas ausbilden kann, oder nur abgestellte Gebäude? */
  private based(): boolean { return this.of(0, (e) => e.isBuilding && (e.kind === 'kommando' || e.kind === 'kaserne' || e.kind === 'fabrik')).length > 0; }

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
        const ids = this.tagged.get(c.tag);
        if (!ids) continue;
        const total = ids.length, alive = own.filter((b) => ids.includes(b.id));
        const need = total - (c.count ?? total) + 1;
        out.push(...alive.sort((a, b) => dist(a, home) - dist(b, home)).slice(0, Math.max(0, need)));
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
    const crew = this.of(0, (e) => e.kind === 'bauwagen');
    // Ein Auftrag endet, wenn der Bau steht oder kein Fahrzeug mehr daran arbeitet
    this.plans = this.plans.filter((q) => !this.of(0, (e) => e.kind === q.kind && dist(e, q.at) < 2).length && crew.some((u) => q.ids.includes(u.id) && u.state === 'build'));
    const n = (k: Kind): number => this.of(0, (e) => e.kind === k).length + this.plans.filter((q) => q.kind === k).length
      + this.of(0, (e) => e.isBuilding).reduce((s, b) => s + b.queue.filter((q) => q.kind === k).length, 0);
    const siege = goals.some((o) => !o.optional && o.conds.some((c) => c.type === 'time'));
    const want = new Map<Kind, number>();
    for (const o of goals) for (const c of o.conds) if (c.type === 'have' && (c.side ?? 0) === 0 && (!o.optional || p.salt > (isUnitKind(c.kind) ? UNITS[c.kind] : BUILDINGS[c.kind]).cost + 400)) want.set(c.kind, c.count);
    // Bauten an einem bestimmten Ort erst, wenn die Truppe dort steht
    const force = this.of(0, (e) => !e.isBuilding && armed(e)), spots = goals.flatMap((o) => o.conds.flatMap((c) => (c.type === 'have' && c.at && !isUnitKind(c.kind) ? [{ kind: c.kind, at: uv(...c.at), r: c.r ?? 14 }] : [])));
    for (const q of spots) want.delete(q.kind);

    // Gebäude: Strom, Kaserne, Fahrzeugwerk, Salz, Türme
    let power = 0;
    for (const b of this.of(0, (e) => e.isBuilding)) power += BUILDINGS[b.kind as BuildingKind].power;
    for (const q of this.plans) power += BUILDINGS[q.kind].power;
    const plan: BuildingKind[] = [];
    if (!n('kommando') && may('kommando')) plan.push('kommando');
    if (power < 0) plan.push('kraftwerk');
    if (!n('kaserne')) plan.push('kaserne');
    if (!n('fabrik')) plan.push('fabrik');
    if (!n('salzwerk')) plan.push('salzwerk');
    for (const [k, c] of want) if (!isUnitKind(k) && n(k) < c) plan.push(k);
    const posts = this.posts();
    if (n('turm') < posts.length * 2 || n('turm') < (siege ? 1 + Math.floor(t / 90) : t > 150 ? 1 : 0) && n('turm') < 5 + posts.length * 2) plan.push('turm');
    // Werkstätten für verlangte Einheiten, die weder Kaserne noch Fahrzeugwerk baut
    const special = [...want].filter(([k, c]) => isUnitKind(k) && n(k) < c && may(k) && !madeAt(k, 'kaserne') && !madeAt(k, 'fabrik')).map(([k]) => k as UnitKind);
    for (const k of [...want].filter(([k, c]) => isUnitKind(k) && n(k) < c).map(([k]) => k as UnitKind)) for (const b of WERKE) if (madeAt(k, b) && may(b) && !n(b) && !plan.includes(b)) plan.push(b);
    if (t > 100 && n('salzwerk') < 2) plan.push('salzwerk');
    if (t > 240 && n('fabrik') < 2 && p.salt > 900) plan.push('fabrik');
    if (t > 270 && !n('lage') && may('lage')) plan.push('lage');
    let saving = 0;
    const free = crew.filter((u) => u.state !== 'build'), nearest = (at: Vec2): Entity | undefined => [...free].sort((a, b) => dist(a, at) - dist(b, at))[0];
    const order = (kind: BuildingKind, at: Vec2, ids: number[]): boolean => {
      if (!g.command(0, { type: 'build', kind, at, ids }).ok) return false;
      this.plans.push({ kind, at: snapBuild(kind, at), ids });
      for (const id of ids) free.splice(free.findIndex((u) => u.id === id), 1);
      return true;
    };
    for (const b of this.of(0, (e) => e.isBuilding && e.progress < 1)) {
      const u = crew.some((c) => c.state === 'build' && c.targetId === b.id) ? undefined : nearest(b);
      if (u && g.command(0, { type: 'construct', ids: [u.id], targetId: b.id }).ok) free.splice(free.indexOf(u), 1);
    }
    for (const q of spots) if (!this.plans.some((o) => o.kind === q.kind && dist(o.at, q.at) < q.r) && free.length && p.salt >= BUILDINGS[q.kind].cost && force.filter((u) => dist(u, q.at) < 20).length >= Math.min(3, force.length)) {
      const at = this.siteNear(q.kind, q.at, q.r - 3);
      if (at) order(q.kind, at, [nearest(at)!.id]);
    }
    if (free.length) for (let k of plan) {
      if (k !== 'kraftwerk' && power + BUILDINGS[k].power < 0) k = 'kraftwerk';
      if (!may(k)) continue;
      if (p.salt < BUILDINGS[k].cost) { saving = BUILDINGS[k].cost; break; }
      const at = this.site(k);
      if (at && order(k, at, k === 'kommando' ? idsOf(free) : [nearest(at)!.id])) break;
    }

    // Einheiten
    const lf = this.of(0, (e) => e.kind === 'kommando')[0];
    const haulers = Math.min(8, 3 + n('salzwerk') * 2);
    if (lf && !lf.queue.length && n('bauwagen') < 2 && may('bauwagen')) g.command(0, { type: 'train', buildingId: lf.id, kind: 'bauwagen' });
    const sw = this.of(0, (e) => e.kind === 'salzwerk' && e.progress >= 1 && !e.queue.length)[0];
    if (sw && n('laster') < haulers && may('laster')) g.command(0, { type: 'train', buildingId: sw.id, kind: 'laster' });
    const fighters = force.length;
    for (const k of special) {
      const w = this.of(0, (e) => e.isBuilding && madeAt(k, e.kind) && e.progress >= 1 && e.queue.length < 1)[0];
      if (w && !g.command(0, { type: 'train', buildingId: w.id, kind: k }).ok && fighters >= 5) saving = Math.max(saving, price(k));
    }
    const foot = cost(force.filter((e) => UNITS[e.kind as UnitKind].armor === 'trupp')), v = this.vehicles();
    const wheels = (Object.keys(UNITS) as UnitKind[]).some((k) => UNITS[k].from === 'fabrik' && UNITS[k].weapon && may(k)) && n('fabrik') > 0;
    const mixes: Record<'kaserne' | 'fabrik', UnitKind[]> = {
      kaserne: v > 0.7 ? ['raketen', 'raketen', 'schuetzen', 'pioniere'] : v < 0.35 ? ['schuetzen', 'schuetzen', 'raketen', 'pioniere'] : ['schuetzen', 'raketen', 'pioniere'],
      fabrik: v < 0.35 ? ['panzer', 'spaeher', 'spaeher', 'panzer', 'haubitze'] : ['panzer', 'panzer', 'spaeher', 'panzer', 'haubitze'],
    };
    // Besonderheiten der Völker; was es nicht gibt oder noch nicht frei ist, überspringt er
    mixes.kaserne.push('scharf', 'sturm', 'saboteure'); mixes.fabrik.push('moerser', 'geleit', 'bastion');
    if (!this.def) mixes.fabrik.push('stoerer');
    for (const w of this.of(0, (e) => (e.kind === 'fabrik' || e.kind === 'kaserne') && e.progress >= 1)) {
      if (w.queue.length >= 2) continue;
      const from = w.kind as 'fabrik' | 'kaserne', mix = mixes[from];
      let kind: UnitKind | undefined;
      for (const [k, c] of want) if (isUnitKind(k) && UNITS[k].from === from && may(k) && n(k) < c) kind = k;
      // für verlangte Einheiten eines anderen Gebäudes Salz und Plätze frei halten
      if (!kind && fighters >= 6 && [...want].some(([k, c]) => isUnitKind(k) && UNITS[k].from !== from && may(k) && n(UNITS[k].from) && n(k) < c)) continue;
      // Trupps ergänzen die Fahrzeuge, solange es welche gibt
      if (!kind && from === 'kaserne' && wheels && fighters >= 4 && foot > cost(force) * 0.35 && n('pioniere')) continue;
      if (!kind) for (let i = 0; i < mix.length && !kind; i++) {
        const k = mix[(this.pickNo + i) % mix.length]!;
        if (may(k) && (k !== 'pioniere' || (fighters >= 3 && n('pioniere') < 1 + fighters / 8))) { kind = k; this.pickNo += i; }
      }
      if (!kind || (saving && fighters >= 4 && p.salt < saving + price(kind))) continue;
      if (g.command(0, { type: 'train', buildingId: w.id, kind }).ok) this.pickNo++;
    }
    this.powers(goals);
    // Wracks bergen, solange es ruhig ist
    if (FACTIONS[st.factions[0]].salvage && st.wrecks.size) for (const u of this.of(0, (e) => e.kind === 'pioniere' && e.state === 'idle')) {
      const k = [...st.wrecks.values()].filter((o) => dist(o, u) < 25).sort((a, b) => dist(a, u) - dist(b, u))[0];
      if (k) g.command(0, { type: 'salvage', ids: [u.id], wreckId: k.id });
    }
  }

  /** Fähigkeiten einsetzen, sobald sie sich lohnen */
  private powers(goals: ReturnType<Bot['openGoals']>): void {
    const { g } = this, st = g.state, p = st.players[0], force = this.of(0, (e) => !e.isBuilding && armed(e));
    if (!force.length) return;
    const c = mean(force), goal = this.objective(goals, c), foes = [...this.seen.values()].filter((b) => dist(b, c) < 34);
    for (const o of p.powers) {
      if (o.locked || o.ready > 0 || p.salt < POWERS[o.id].cost + (this.based() ? 200 : 0)) continue;
      const tower = foes.filter((b) => b.kind === 'turm').sort((a, b) => dist(a, c) - dist(b, c))[0], hurt = force.filter((u) => u.hp < u.maxHp * 0.6);
      const at = o.id === 'konvoi' ? c
        : o.id === 'aufklaerung' ? (goal && dist(goal.at, c) < 60 ? goal.at : null)
          : o.id === 'trommelfeuer' ? (tower && !force.some((u) => dist(u, tower) < POWERS.trommelfeuer.r + 3) ? tower : null)
            : o.id === 'funkstoerung' ? tower
              : o.id === 'versorgung' ? (hurt.length > 2 ? mean(hurt) : null)
                : [...st.wrecks.values()].find((k) => [...st.wrecks.values()].filter((q) => dist(q, k) < POWERS.bergung.r).length > 2);
      if (at) g.command(0, { type: 'power', power: o.id, at: { x: at.x, z: at.z } });
    }
  }

  /** erlaubter Bauplatz möglichst nah an einem Ort */
  private siteNear(kind: BuildingKind, to: Vec2, r: number): Vec2 | null {
    let best: Vec2 | null = null, bd = r;
    for (let z = this.g.state.map.tile; z < this.g.state.map.size; z += this.g.state.map.tile) for (let x = this.g.state.map.tile; x < this.g.state.map.size; x += this.g.state.map.tile) {
      const d = dist({ x, z }, to);
      if (d < bd && this.g.canPlace(0, kind, { x, z }).ok) { bd = d; best = { x, z }; }
    }
    return best;
  }

  private site(kind: BuildingKind): Vec2 | null {
    const { g } = this, map = g.state.map, own = this.of(0, (e) => e.isBuilding), towers = own.filter((b) => b.kind === 'turm');
    // Türme zuerst dorthin, wo ein geschütztes Gebäude die wenigsten hat
    const cover = (p: Entity): number => towers.filter((b) => dist(b, p) < 18).length;
    const post = this.posts().filter((p) => cover(p) < 2).sort((a, b) => cover(a) - cover(b))[0];
    if (!own.some((b) => b.kind === 'kommando') && kind === 'kommando') {
      const u = this.of(0, (e) => e.kind === 'bauwagen')[0]!;
      return this.siteNear(kind, uv(-69, 0), 20) ?? this.siteNear(kind, u, 25);
    }
    const home = own.find((b) => b.kind === 'kommando') ?? own[0];
    if (!home) return null;
    const mid = { x: map.size / 2, z: map.size / 2 };
    const salts = [...g.state.salts.values()].filter((s) => s.amount > 200 && g.state.fog[tileIndex(map, s.x, s.z)]);
    let best: Vec2 | null = null, bs = Infinity;
    for (let z = map.tile; z < map.size; z += map.tile) for (let x = map.tile; x < map.size; x += map.tile) {
      const at = { x, z };
      if (!own.some((b) => dist(b, at) <= 24) || (kind !== 'turm' && kind !== 'salzwerk' && dist(at, home) > 32)) continue;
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
      } else if (c.type === 'angekommen') {
        const a = this.def!.triggers.flatMap((t) => t.actions).find((q) => q.type === 'ausgang' && q.tag === c.tag);
        if (a?.type === 'ausgang') options.push({ at: uv(...a.at), base: false, carry: this.def!.place.find((p) => p.tag === c.tag)?.kind });
      } else if (c.type === 'geborgen') {
        const k = o.marker ? { x: o.marker.x, z: o.marker.z } : [...this.g.state.wrecks.values()].filter((q) => q.alt).sort((a, b) => dist(a, from) - dist(b, from))[0];
        if (k) options.push({ at: k, base: false, hold: true });
      } else if (c.type === 'arbeit') options.push({ at: uv(...c.at), base: false, hold: true });
      else if (c.type === 'fracht' && !c.unterwegs) options.push({ at: o.marker ?? uv(0, 0), base: false, hold: true });
      else if (c.type === 'not' && c.of.type === 'inZone' && c.of.r < 100) options.push({ at: uv(-60, 0), base: false });
      else if (c.type === 'zugbei' && o.marker) options.push({ at: o.marker, base: false, hold: true });
      else if (c.type === 'zug' && c.ist === 'ziel' && this.based()) {
        // dem Zug vorausfahren
        const z = this.g.state.zuege.find((q) => q.id === c.id);
        if (z) options.push({ at: ortAuf(zugStrecke(this.g.state.map, z), z.s + 14), base: false, hold: true });
      } else if (c.type === 'zug' && c.ist === 'neben' && this.g.state.mission!.weichen.length) options.push({ at: this.switchFor(c.id), base: false, hold: true });
      else if (c.type === 'hold') options.push({ at: o.marker ?? uv(...c.at), base: false, hold: true });
      else if (c.type === 'erobert') { const b = this.prizes(c.tag).sort((x, y) => dist(x, from) - dist(y, from))[0]; if (b) options.push({ at: b, base: false, hold: true }); }
      else if (c.type === 'have' && c.at) options.push({ at: uv(...c.at), base: false, hold: true });
    }
    return options.sort((a, b) => dist(a.at, from) - dist(b.at, from))[0] ?? null;
  }

  /** Weiche, die der Zug als Nächstes überfährt; ist er schon vorbei oder weg, kommt er von der anderen Seite zurück */
  private switchFor(id: string): Vec2 {
    const { map, zuege, mission } = this.g.state, z = zuege.find((q) => q.id === id), at = (richtung: number): Vec2 => mission!.weichen.find((q) => map.gleise!.find((g) => g.id === q.gleis)!.richtung === richtung)!;
    if (z) this.kurs = z.s < map.gleise!.find((g) => g.richtung === z.richtung)!.ab ? z.richtung : -z.richtung;
    return at(this.kurs);
  }
  private kurs = -1;

  private army(goals: ReturnType<Bot['openGoals']>): void {
    const { g } = this, st = g.state;
    const busy = new Set(goals.filter((o) => !o.optional).flatMap((o) => o.conds.flatMap((c) => (c.type === 'arbeit' ? [c.kind] : c.type === 'geborgen' ? ['pioniere'] : []))));
    const men = this.of(0, (e) => !e.isBuilding && e.kind !== 'laster' && e.kind !== 'bauwagen' && !busy.has(e.kind as UnitKind)), own = this.based() ? this.of(0, (e) => e.isBuilding) : [];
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
    const wards = posts.length ? own.filter((b) => posts.some((p) => dist(p, b) < 24) || (base && dist(base, b) < 40)) : own.length ? own : haulers.filter((h) => dist(h, c) < 60);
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
      const guess = (cost(foes.filter((f) => dist(f, goal.at) < 30)) + [...this.seen.values()].filter((b) => b.kind === 'turm' && dist(b, goal.at) < 24).length * 700) * 1.6;
      if (!this.attacking && might >= Math.max(goal.base ? 4000 : 1400, Math.min(guess, 9000))) { this.attacking = true; this.peak = might; }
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
/** ab: so viele Takte rührt sich der Bot am Anfang nicht; damit läuft dieselbe Mission jedes Mal etwas anders */
export function playMission(id: string, difficulty: Difficulty, limit = 2400, idle = false, folgen: string[] = [], wahl = 1, ab = 0): BotRun {
  const g = createGame({ seed: 1, difficulty, mission: id, folgen }), bot = new Bot(g);
  bot.wahl = wahl;
  while (g.state.winner === null && g.state.time < limit - TICK) { g.step(); if (!idle && g.state.tick > ab) bot.step(); }
  return {
    won: g.state.winner === 0, time: Math.round(g.state.time), lost: g.state.players[0].stats.lost,
    goals: Object.fromEntries(g.state.mission!.objectives.map((o) => [o.id, o.status])),
  };
}
