import type { BuildingKind, Difficulty, Side, UnitKind, Vec2 } from '../shared/types';
import { BUILDINGS, TICK, UNITS } from '../shared/data';
import { N, SIZE, TILE } from './map';
import type { Rng } from './rng';
import type { Ent, World } from './world';

/** Ertragsfaktor des Computers */
export const INCOME: Record<Difficulty, number> = { leicht: 0.7, normal: 1, schwer: 1.3 };

interface Config {
  /** Sekunden zwischen zwei Überlegungen */
  think: number;
  /** frühester Aufbruch der ersten Welle */
  first: number;
  /** Abstand der Wellen */
  gap: number;
  wave: number;
  grow: number;
  maxWave: number;
  guard: number;
  /** Obergrenze der Armee, wächst mit der Zeit */
  army: (t: number) => number;
  haulers: number;
  /** Ausbauzeiten in Sekunden, ab denen das n-te Gebäude erwünscht ist */
  salzwerk: number[];
  kaserne: number[];
  fabrik: number[];
  turm: number[];
  queue: number;
  retreat: boolean;
  /** ab wann er Bastionen baut */
  bastion: number;
}

const CONFIG: Record<Difficulty, Config> = {
  leicht: {
    think: 2, first: 290, gap: 110, wave: 3, grow: 1, maxWave: 12, guard: 3, army: (t) => 4 + t / 60, haulers: 5,
    salzwerk: [0], kaserne: [35], fabrik: [75], turm: [120, 400], queue: 1, retreat: false, bastion: Infinity,
  },
  normal: {
    think: 1, first: 205, gap: 105, wave: 4, grow: 2, maxWave: 24, guard: 2, army: (t) => 5 + t / 32, haulers: 7,
    salzwerk: [0, 170], kaserne: [10], fabrik: [25, 330], turm: [75, 170, 300, 480], queue: 2, retreat: true, bastion: 600,
  },
  schwer: {
    think: 0.5, first: 150, gap: 75, wave: 6, grow: 4, maxWave: 36, guard: 3, army: (t) => 8 + t / 15, haulers: 12,
    salzwerk: [0, 110, 360], kaserne: [5, 400], fabrik: [12, 135, 330], turm: [70, 140, 240, 380, 540], queue: 2, retreat: true, bastion: 400,
  },
};

/** Anteil der Trupps an der Armee, gemessen in load() */
const TRUPPS = 0.4;
/** So viel zählt eine Einheit für Armeegröße und Wellen: Trupps sind billiger und schwächer als Fahrzeuge */
const load = (kind: UnitKind): number => (UNITS[kind].armor === 'trupp' ? 0.5 : 1);
/** so lange erinnert er sich an gesehene Einheiten */
const MEMORY = 150;

interface Wave { ids: Set<number>; size: number; stage: Vec2 | null; since: number; target: Vec2 | null }

/**
 * Computergegner. Er befiehlt ausschließlich über World.command() und kennt nur,
 * was seine Seite gesehen hat, dazu den Startpunkt des Menschen.
 */
export class Computer {
  private cfg: Config;
  private next = 1;
  private nextWave: number;
  private waves = 0;
  private active: Wave[] = [];
  private known = new Map<number, { x: number; z: number; kind: string }>();
  /** gesehene bewaffnete Einheiten des Menschen, mit Zeitpunkt */
  private foes = new Map<number, { t: number; kind: UnitKind }>();
  /** wann jede 16-m-Zelle zuletzt gesehen wurde */
  private seen = new Float32Array(100).fill(-1);
  private scout = -1;
  private nextScout = 45;
  private lastDefend = -99;
  private home: Vec2;
  private enemy: Vec2;
  private front: Vec2;
  private noSite = new Map<BuildingKind, number>();

  constructor(private w: World, private side: Side, level: Difficulty, private rng: Rng) {
    this.cfg = CONFIG[level];
    this.nextWave = this.cfg.first;
    if (level === 'leicht') this.nextScout = 330;
    this.home = w.starts[side];
    this.enemy = w.starts[side === 0 ? 1 : 0];
    this.front = this.toward(this.home, this.enemy, 19);
  }

  /** Missionszeit, zu der er eingeschaltet wurde: Ausbau und Wellen zählen ab hier */
  private since = 0;
  private awake = false;
  wake(t: number): void {
    if (this.awake || t <= 0) return;
    this.since = t;
    this.nextWave += t; this.nextScout += t;
  }

  step(): void {
    const t = this.w.state.time;
    this.awake = true;
    if (t < this.next) return;
    this.next = t + this.cfg.think - TICK / 2;
    this.look();
    this.build(t - this.since);
    this.train(t - this.since);
    this.fight(t);
  }

  private toward(a: Vec2, b: Vec2, d: number): Vec2 {
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: a.x + ((b.x - a.x) / l) * d, z: a.z + ((b.z - a.z) / l) * d };
  }

  // --- Wahrnehmung ---

  private look(): void {
    const { w, side } = this, t = w.state.time;
    for (const b of w.buildings) if (b.side !== side && w.visible(side, b)) this.known.set(b.id, { x: b.x, z: b.z, kind: b.kind });
    for (const [id, k] of this.known) if (!w.state.entities.has(id) && w.tileSeen(side, k.x, k.z) === 2) this.known.delete(id);
    for (const u of w.units) if (u.side !== side && u.weapon && w.visible(side, u)) this.foes.set(u.id, { t, kind: u.kind as UnitKind });
    for (const [id, f] of this.foes) if (t - f.t > MEMORY || !w.state.entities.has(id)) this.foes.delete(id);
    for (let i = 0; i < 100; i++) if (w.tileSeen(side, (i % 10) * 16 + 8, Math.floor(i / 10) * 16 + 8) === 2) this.seen[i] = t;
  }

  private visibleFoes(at: Vec2, r: number): number {
    let n = 0;
    for (const u of this.w.units) if (u.side !== this.side && u.weapon && Math.hypot(u.x - at.x, u.z - at.z) < r && this.w.visible(this.side, u)) n += UNITS[u.kind as UnitKind].cost;
    return n;
  }

  /** Anteil schwerer Fahrzeuge an der gesehenen Armee des Menschen (nach Kosten); ohne Erkenntnisse die Hälfte */
  private heavy(): number {
    let all = 0, big = 0;
    for (const f of this.foes.values()) {
      const c = UNITS[f.kind].cost;
      all += c;
      if (UNITS[f.kind].armor === 'fahrzeug' && f.kind !== 'spaeher') big += c;
    }
    return all < 400 ? 0.5 : big / all;
  }

  // --- Wirtschaft ---

  private count(kind: string): number {
    let n = 0;
    for (const b of this.w.buildings) if (b.side === this.side && b.kind === kind) n++;
    return n;
  }

  private build(t: number): void {
    const { w, side, cfg } = this, p = w.state.players[side];
    let margin = 0;
    for (const b of w.buildings) if (b.side === side) margin += BUILDINGS[b.kind as BuildingKind].power;
    const due = (list: number[]): number => { let n = 0; for (const s of list) if (t >= s) n++; return n; };
    const plan: BuildingKind[] = [];
    if (margin < 0) plan.push('kraftwerk');
    if (!this.count('salzwerk')) plan.push('salzwerk');
    if (!this.count('kaserne') && t >= cfg.kaserne[0]!) plan.push('kaserne');
    if (!this.count('fabrik') && t >= cfg.fabrik[0]!) plan.push('fabrik');
    if (this.count('salzwerk') < due(cfg.salzwerk)) plan.push('salzwerk');
    if (this.count('turm') < due(cfg.turm)) plan.push('turm');
    if (this.count('fabrik') < due(cfg.fabrik)) plan.push('fabrik');
    if (this.count('kaserne') < due(cfg.kaserne)) plan.push('kaserne');
    for (let kind of plan) {
      if (kind !== 'kraftwerk' && margin + BUILDINGS[kind].power < 0) kind = 'kraftwerk';
      if ((this.noSite.get(kind) ?? -99) > t - 25) continue;
      this.saving = BUILDINGS[kind].cost;
      if (p.salt < BUILDINGS[kind].cost) return;
      const at = this.site(kind);
      if (!at) { this.noSite.set(kind, t); continue; }
      w.command(side, { type: 'build', kind, at });
      this.saving = 0;
      return;
    }
    this.saving = 0;
  }
  private saving = 0;

  private site(kind: BuildingKind): Vec2 | null {
    const { w, side } = this;
    let best: Vec2 | null = null, bs = Infinity;
    const salts = w.salts().filter((s) => s.amount > 200 && w.tileSeen(side, s.x, s.z));
    const mine = w.buildings.filter((b) => b.side === side);
    const works = mine.filter((b) => b.kind === 'salzwerk'), towers = mine.filter((b) => b.kind === 'turm');
    for (let i = 0; i < N * N; i += 1) {
      const at = { x: (i % N) * TILE, z: Math.floor(i / N) * TILE };
      if ((i + Math.floor(i / N)) % 2 || Math.hypot(at.x - this.home.x, at.z - this.home.z) > 62) continue;
      const dHome = Math.hypot(at.x - this.home.x, at.z - this.home.z);
      let s: number;
      if (kind === 'salzwerk') {
        // möglichst nah an ein Feld, das noch kein Salzwerk hat
        s = 60;
        for (const n of salts) {
          let covered = 0;
          for (const b of works) if (Math.hypot(b.x - n.x, b.z - n.z) < 28) covered = 40;
          s = Math.min(s, Math.hypot(n.x - at.x, n.z - at.z) + covered);
        }
      } else if (kind === 'turm') {
        s = Math.hypot(at.x - this.front.x, at.z - this.front.z);
        for (const b of towers) s += Math.max(0, 16 - Math.hypot(b.x - at.x, b.z - at.z)) * 2;
      } else if (kind === 'fabrik' || kind === 'kaserne') s = Math.abs(dHome - 15) + Math.hypot(at.x - this.front.x, at.z - this.front.z) * 0.4;
      else s = Math.abs(dHome - 17) + Math.max(0, 40 - Math.hypot(at.x - this.front.x, at.z - this.front.z)) * 0.5;
      if (s < bs && w.canPlace(side, kind, at).ok) { bs = s; best = at; }
    }
    return best;
  }

  private pick: Partial<Record<'kaserne' | 'fabrik', UnitKind>> = {};
  private choose(from: 'kaserne' | 'fabrik', t: number, army: number): UnitKind {
    const { w, side } = this, r = this.rng(), heavy = this.heavy();
    const own = (kind: UnitKind): number => { let n = 0; for (const u of w.units) if (u.side === side && u.kind === kind && !u.script) n++; return n; };
    if (from === 'kaserne') {
      if (t > 240 && r > 0.8 && army >= 5 && own('pioniere') < 1 + Math.floor(army / 10)) return 'pioniere';
      // gegen Panzer Raketen, gegen Trupps Gewehre
      return this.rng() < 0.15 + 0.65 * heavy ? 'raketen' : 'schuetzen';
    }
    if (t > this.cfg.bastion && r < 0.2 && army >= 8 && own('bastion') < 3) return 'bastion';
    const scouts = 0.45 - 0.35 * heavy;
    if (t < 120) return r < scouts + 0.15 ? 'spaeher' : 'panzer';
    return r < scouts ? 'spaeher' : r < 0.8 ? 'panzer' : 'haubitze';
  }

  private train(t: number): void {
    const { w, side, cfg } = this, p = w.state.players[side];
    let haulers = 0, army = 0, trupps = 0;
    const tally = (kind: UnitKind): void => {
      if (kind === 'laster') { haulers++; return; }
      army += load(kind);
      if (UNITS[kind].armor === 'trupp') trupps += load(kind);
    };
    for (const u of w.units) if (u.side === side && !u.script) tally(u.kind as UnitKind);
    for (const b of w.buildings) if (b.side === side) for (const q of b.queue) tally(q.kind);
    const want = Math.min(cfg.haulers, this.count('salzwerk') * 4, 2 + Math.floor(t / (cfg.retreat ? 22 : 40)));
    const fabrik = w.buildings.some((b) => b.side === side && b.kind === 'fabrik' && b.progress >= 1);
    for (const b of w.buildings) {
      if (b.side !== side || b.progress < 1) continue;
      if (b.kind === 'kommando' && haulers < want && !b.queue.length && p.salt >= UNITS.laster.cost + (this.count('fabrik') ? 0 : this.saving)) {
        if (w.command(side, { type: 'train', buildingId: b.id, kind: 'laster' }).ok) haulers++;
      }
      const from = b.kind;
      if (from !== 'fabrik' && from !== 'kaserne') continue;
      if (!b.rally) w.command(side, { type: 'rally', buildingId: b.id, to: this.front });
      // wer für ein Gebäude spart, stellt die Produktion nicht ganz ein
      const reserve = army < 3 ? 0 : this.saving + (cfg.retreat && haulers < want ? UNITS.laster.cost : 0);
      while (b.queue.length < cfg.queue && army < cfg.army(t)) {
        // Trupps sind schnell ausgebildet: sie dürfen den Fahrzeugen nicht alle Plätze wegnehmen
        if (from === 'kaserne' && trupps >= Math.max(1, army * (fabrik ? TRUPPS : 0.6))) break;
        // Wahl merken, sonst gewinnt beim Sparen immer die billigste Einheit
        const kind = this.pick[from] ??= this.choose(from, t, army);
        if (p.salt < UNITS[kind].cost + reserve || !w.command(side, { type: 'train', buildingId: b.id, kind }).ok) break;
        delete this.pick[from];
        tally(kind);
      }
    }
  }

  // --- Kampf ---

  private fight(t: number): void {
    const { w, side, cfg } = this;
    const away = new Set<number>();
    for (const a of this.active) for (const id of a.ids) { if (w.state.entities.has(id)) away.add(id); else a.ids.delete(id); }
    this.active = this.active.filter((a) => a.ids.size > 0);
    const home: Ent[] = [];
    for (const u of w.units) if (u.side === side && u.kind !== 'laster' && !u.script && !away.has(u.id) && u.id !== this.scout) home.push(u);

    this.sendScout(t, home);

    // Verteidigung: letzter Treffer an der Basis oder Feinde in Sichtweite der Gebäude
    let threat: Vec2 | null = null;
    const al = w.alarm[side];
    if (t - al.t < 6 && Math.hypot(al.x - this.home.x, al.z - this.home.z) < 70) threat = al;
    if (!threat) for (const u of w.units) {
      if (u.side === side || !u.weapon || !w.visible(side, u)) continue;
      if (w.buildings.some((b) => b.side === side && Math.hypot(b.x - u.x, b.z - u.z) < 32)) { threat = u; break; }
    }
    if (threat) {
      if (cfg.retreat && this.active.length) {
        // Basis schwächer als der Angreifer: ausgerückte Wellen zurückholen
        let own = 0;
        for (const u of home) own += UNITS[u.kind as UnitKind].cost;
        if (this.visibleFoes(threat, 34) > own * 0.8) {
          for (const a of this.active) for (const id of a.ids) { const u = w.ent(id); if (u) home.push(u); }
          this.active = [];
          this.lastDefend = -99;
        }
      }
      if (t - this.lastDefend > 4 && home.length) {
        this.lastDefend = t;
        const ids = home.filter((u) => u.targetId === null).map((u) => u.id);
        if (ids.length) w.command(side, { type: 'move', ids, to: { x: threat.x, z: threat.z }, attackMove: true });
      }
    } else if (this.lastDefend > 0 && t - this.lastDefend > 10) {
      this.lastDefend = -99;
      const ids = home.map((u) => u.id);
      if (ids.length) w.command(side, { type: 'move', ids, to: this.front, attackMove: true });
    }

    // Angriffswellen
    if (t >= this.nextWave && !threat) {
      const size = Math.min(cfg.maxWave, cfg.wave + cfg.grow * this.waves);
      let ready = -(this.waves ? cfg.guard : 0);
      for (const u of home) ready += load(u.kind as UnitKind);
      if (ready >= size || (t > this.nextWave + 45 && ready >= Math.max(2, size * 0.5))) {
        const ids: number[] = [];
        let room = cfg.retreat ? Math.max(size, Math.floor(ready * 0.7)) : size;
        for (const u of home) { if (room <= 0) break; ids.push(u.id); room -= load(u.kind as UnitKind); }
        const target = this.pickTarget(this.home);
        const stage = this.toward(this.home, target, 48);
        w.command(side, { type: 'move', ids, to: stage, attackMove: true });
        this.active.push({ ids: new Set(ids), size: ids.length, stage, since: t, target: null });
        this.waves++;
        this.nextWave = t + cfg.gap;
      }
    }
    for (const a of this.active) this.lead(a, t);
  }

  private lead(a: Wave, t: number): void {
    const { w, side, cfg } = this;
    const us: Ent[] = [];
    let x = 0, z = 0;
    for (const id of a.ids) { const u = w.ent(id); if (u) { us.push(u); x += u.x; z += u.z; } }
    if (!us.length) return;
    const mid = { x: x / us.length, z: z / us.length };
    if (a.stage) {
      // sammeln, damit die Welle geschlossen ankommt
      const waiting = us.filter((u) => !w.isIdle(u)).length;
      if (waiting > us.length * 0.25 && t - a.since < 32) return;
      a.stage = null;
    } else if (cfg.retreat && a.size >= 5 && us.length <= a.size * 0.5) {
      let own = 0;
      for (const u of us) own += UNITS[u.kind as UnitKind].cost;
      if (this.visibleFoes(mid, 34) > own * 1.4) {
        w.command(side, { type: 'move', ids: us.map((u) => u.id), to: this.front });
        a.ids.clear();
        return;
      }
    }
    const idle = us.filter((u) => w.isIdle(u));
    const there = a.target && Math.hypot(mid.x - a.target.x, mid.z - a.target.z) < 12;
    if (!a.target || idle.length > us.length * 0.6 || there) {
      const target = this.pickTarget(mid);
      const ids = (a.target && !there ? idle : us.filter((u) => u.targetId === null)).map((u) => u.id);
      a.target = target;
      if (ids.length) w.command(side, { type: 'move', ids, to: target, attackMove: true });
    }
  }

  /** Bekanntes Gebäude in der Nähe, sonst Startpunkt des Menschen, sonst die am längsten unbeobachtete Gegend */
  private pickTarget(from: Vec2): Vec2 {
    let best: Vec2 | null = null, bs = Infinity;
    for (const k of this.known.values()) {
      const s = Math.hypot(k.x - from.x, k.z - from.z) + (k.kind === 'turm' ? 12 : 0);
      if (s < bs) { bs = s; best = { x: k.x, z: k.z }; }
    }
    if (best) return best;
    const { w, side } = this;
    if (w.tileSeen(side, this.enemy.x, this.enemy.z) !== 2 && this.seenAt(this.enemy) < w.state.time - 60) return this.enemy;
    let cell = 0;
    for (let i = 0; i < 100; i++) {
      const x = (i % 10) * 16 + 8, z = Math.floor(i / 10) * 16 + 8;
      if (x > SIZE - 4 || z > SIZE - 4 || w.state.map.blocked[Math.floor(z / TILE) * N + Math.floor(x / TILE)]) continue;
      const s = this.seen[i]! + Math.hypot(x - this.enemy.x, z - this.enemy.z) * 1.5;
      if (s < bs) { bs = s; cell = i; }
    }
    return { x: (cell % 10) * 16 + 8, z: Math.floor(cell / 10) * 16 + 8 };
  }
  private seenAt(p: Vec2): number { return this.seen[Math.min(Math.floor(p.z / 16), 9) * 10 + Math.min(Math.floor(p.x / 16), 9)]!; }

  private sendScout(t: number, home: Ent[]): void {
    const { w, side } = this, s = w.ent(this.scout);
    if (!s) {
      this.scout = -1;
      if (t < this.nextScout) return;
      const i = home.findIndex((u) => u.kind === 'spaeher');
      if (i < 0) return;
      this.scout = home[i]!.id;
      home.splice(i, 1);
      this.nextScout = t + 170;
      return;
    }
    if (!w.isIdle(s)) return;
    // Salzfelder und unbekannte Zellen abfahren, die Menschenbasis nur am Rand streifen
    let cell = -1, bs = Infinity;
    for (let i = 0; i < 100; i++) {
      const x = (i % 10) * 16 + 8, z = Math.floor(i / 10) * 16 + 8;
      const dE = Math.hypot(x - this.enemy.x, z - this.enemy.z);
      if (dE < 62 || w.state.map.blocked[Math.floor(z / TILE) * N + Math.floor(x / TILE)]) continue;
      const v = this.seen[i]! + Math.hypot(x - s.x, z - s.z) * 0.8;
      if (v < bs) { bs = v; cell = i; }
    }
    if (cell >= 0) w.command(side, { type: 'move', ids: [s.id], to: { x: (cell % 10) * 16 + 8, z: Math.floor(cell / 10) * 16 + 8 } });
  }
}
