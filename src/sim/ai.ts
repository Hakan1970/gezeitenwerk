import { sin, cos, atan2, hypot } from '../shared/mathe';
import { VORTEILE, powerPreis, vorteileVon, vorteilSperre } from '../shared/vorteile';
import type { VorteilId, BuildingKind, Difficulty, FactionId, PowerId, Side, SonderbauKind, SuperId, TechId, UnitKind, Vec2 } from '../shared/types';
import { type Werk, aufsaetzeVon, AUSBAU, BUILDINGS, CHEFS, FACTIONS, POWERS, JETS, SPEZIAL, TECH_COST, TICK, UNITS, isJet, isSuper, isSonderbau, ERTRAG, HELDEN, isErtrag, isHeld } from '../shared/data';
import { LANE, LANE_HALF, laneCoords } from '../shared/superwaffen';
import { Aussen } from './aussen';
import { TILE } from './map';
import type { Rng } from './rng';
import { CONVOY, type Ent, type World } from './world';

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
  /** so viele Baufahrzeuge hält er vor */
  builders: number;
  /** Ausbauzeiten in Sekunden, ab denen das n-te Gebäude erwünscht ist */
  salzwerk: number[];
  kaserne: number[];
  fabrik: number[];
  turm: number[];
  lage: number[];
  flugplatz: number[];
  /** Geschützwerkstatt oder Grubenschmiede */
  werk: number[];
  /** Gebäude für das späte Einkommen */
  ertrag: number[];
  /** Höchstzahl an Kampfhubschraubern und an Flugzeugen für Angriffe */
  air: [heli: number, jet: number];
  /** Salz je Sekunde, das er für das nächste Flugzeug beiseitelegt */
  fund: number;
  /** Mindestabstand zwischen zwei Kommandofähigkeiten */
  power: number;
  queue: number;
  retreat: boolean;
  /** Forschung: höchste Stufe und Sekunden Pause zwischen zwei Stufen */
  tech: { max: number; gap: number };
  /** ab wann er Bastionen baut */
  bastion: number;
  /** ab wann er auf das Bauwerk seiner Superwaffe spart, und Salz je Sekunde, das er dafür beiseitelegt */
  sonder: [from: number, fund: number];
}

const CONFIG: Record<Difficulty, Config> = {
  leicht: {
    think: 2, first: 290, gap: 110, wave: 3, grow: 1, maxWave: 12, guard: 3, army: (t) => 4 + t / 60, haulers: 5, builders: 2,
    salzwerk: [0], kaserne: [35], fabrik: [75], turm: [120, 400], lage: [420], flugplatz: [], werk: [600], ertrag: [1100], air: [0, 0], fund: 0, power: 200, queue: 1, retreat: false, tech: { max: 1, gap: 150 }, bastion: Infinity, sonder: [1200, 1.5],
  },
  normal: {
    think: 1, first: 205, gap: 105, wave: 4, grow: 2, maxWave: 24, guard: 2, army: (t) => 5 + t / 32, haulers: 7, builders: 2,
    salzwerk: [0, 170], kaserne: [10], fabrik: [25, 330], turm: [75, 170, 300, 480], lage: [230], flugplatz: [190], werk: [170], ertrag: [540, 840, 1140], air: [2, 2], fund: 6, power: 45, queue: 2, retreat: true, tech: { max: 3, gap: 60 }, bastion: 600, sonder: [660, 4],
  },
  schwer: {
    think: 0.5, first: 150, gap: 75, wave: 6, grow: 4, maxWave: 36, guard: 3, army: (t) => 8 + t / 15, haulers: 12, builders: 3,
    salzwerk: [0, 110, 360], kaserne: [5, 400], fabrik: [12, 135, 330], turm: [70, 140, 240, 380, 540], lage: [160], flugplatz: [150, 800], werk: [130, 900], ertrag: [400, 560, 760, 980], air: [6, 4], fund: 12, power: 15, queue: 2, retreat: true, tech: { max: 4, gap: 20 }, bastion: 400, sonder: [540, 7],
  },
};

/**
 * Eigenheiten der Völker: Anteil der Trupps an der Armee, gemessen in load(), Faktoren auf Wellengröße, Armee
 * und Wellenabstand; turm rückt die Ausbauzeiten der Türme vor (unter 1) oder zurück; pioniere kommen zur üblichen Zahl dazu
 */
/** kennt der Computer nur im freien Gefecht, die Missionen sind ohne sie ausgewogen */
const NEU: ReadonlySet<UnitKind> = new Set<UnitKind>(['rollbunker', 'habicht', 'lanze', 'zwilling', 'maulwurf', 'flicken', 'hornisse', 'schild', 'rausch', 'werkstatt', 'sanitaeter', 'jaeger', 'brand', 'sprenger', 'drohne', 'soeldner', 'heli', 'jet', 'abfang', 'raketer', 'frachter', 'transport', 'kundschafter', 'belagerer', 'werfer', 'bohrer', 'flakburg', 'schlacke', 'lkw', 'elite', 'kraehe', 'makler', 'kumpel', 'krad', 'schuetzin', 'sprengmeister', 'agentin']);
/** Gebäude, aus denen er Kampftruppen holt */
const WERKE: ReadonlySet<string> = new Set<Werk>(['kaserne', 'fabrik', 'flugplatz', 'hubplatz', 'geschuetz', 'schmiede']);
/** Zieht nicht mit der Truppe: Flugzeuge haben eigene Einsätze, Transporthubschrauber und Lkw holen Trupps ab */
const apart = (k: string): boolean => isJet(k as UnitKind) || k === 'transport' || k === 'lkw' || k === 'maulwurf' || k === 'makler' || k === 'agentin';
const STYLE: Record<FactionId, { trupps: number; wave: number; army: number; gap: number; turm: number; pioniere: number }> = {
  halmark: { trupps: 0.32, wave: 1, army: 1, gap: 1, turm: 0.75, pioniere: 0 },
  varnholt: { trupps: 0.35, wave: 1.2, army: 1, gap: 1, turm: 1, pioniere: 1 },
  thalvor: { trupps: 0.25, wave: 1, army: 1, gap: 0.9, turm: 0.9, pioniere: 0 },
};
/** Reihenfolge der Forschung: was zum Volk passt, kommt zuerst */
/** Reihenfolge, in der der Computer Generalspunkte ausgibt; vorn steht der Vorteil des höchsten Rangs */
const WUNSCH: Record<FactionId, VorteilId[]> = {
  halmark: ['richtmeister', 'gebirgsdrill', 'salve', 'absetzung', 'minensperre', 'spaehkette'],
  varnholt: ['hochofen', 'meisterbrief', 'ausbruch', 'schrottpraemie', 'grubengas', 'flickzeug'],
  thalvor: ['kurzschluss', 'dividende', 'tiefflug', 'grossauftrag', 'vielflieger'],
};
const RESEARCH: Record<FactionId, TechId[]> = { halmark: ['trupps', 'fahrzeuge', 'gebaeude', 'spezial', 'versorgung'], varnholt: ['fahrzeuge', 'trupps', 'spezial', 'versorgung', 'gebaeude'], thalvor: ['fahrzeuge', 'versorgung', 'trupps', 'spezial', 'gebaeude'] };
/** schnell und leicht: Raketen lohnen gegen sie kaum */
const FAST: ReadonlySet<UnitKind> = new Set<UnitKind>(['spaeher', 'geleit', 'krad']);
/** So viel zählt eine Einheit für Armeegröße und Wellen: Trupps und leichte Fahrzeuge sind billiger und schwächer als Panzer */
const load = (kind: UnitKind): number => (kind === 'makler' || kind === 'agentin' || kind === 'besatzung' ? 0 : isHeld(kind) || kind === 'kumpel' ? 1 : UNITS[kind].armor === 'trupp' || FAST.has(kind) || kind === 'hornisse' ? 0.5 : kind === 'moerser' ? 0.8 : kind === 'frachter' || kind === 'transport' || kind === 'lkw' || kind === 'maulwurf' || kind === 'kundschafter' ? 0 : 1);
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
  private seen: Float32Array;
  /** 16-m-Zellen je Kante */
  private readonly k: number;
  /** Weg zum Gegner gegenüber der kleinen Karte: Wellen sind auf großen Karten stärker und sammeln weiter vorn */
  private readonly far: number;
  private scout = -1;
  private nextScout = 45;
  private lastDefend = -99;
  private home: Vec2;
  private enemy: Vec2;
  private front: Vec2;
  private noSite = new Map<BuildingKind, number>();
  private fac: FactionId;
  private nextPower = 0;
  /** Überfall der Geleitwagen auf Förderlaster */
  private raid = { ids: new Set<number>(), size: 0, since: 0, via: null as Vec2 | null };
  private nextRaid = 170;
  /** wo zuletzt ein Förderlaster des Gegners zu sehen war */
  private prey: { t: number; x: number; z: number } | null = null;
  /** Salz, das er für eine gerade lohnende Fähigkeit zurücklegt */
  private hoard = 0;
  /** Forschung: Salz, das er dafür zurücklegt, und frühester Zeitpunkt der nächsten Stufe */
  private grant = 0;
  private nextTech = 0;
  /** Trupps an Rohstoffpunkten */
  private aussen: Aussen;

  constructor(private w: World, private side: Side, level: Difficulty, private rng: Rng) {
    this.far = Math.sqrt(Math.max(1, w.size / 160));
    this.k = Math.ceil(w.size / 16); this.seen = new Float32Array(this.k * this.k).fill(-1);
    this.fac = w.state.factions[side];
    const c = CONFIG[level], style = STYLE[this.fac];
    this.cfg = { ...c, maxWave: Math.round(c.maxWave * style.wave), wave: Math.round(c.wave * style.wave), gap: c.gap * style.gap, turm: c.turm.map((s) => s * style.turm), army: (t) => c.army(t) * style.army };
    this.nextWave = this.cfg.first;
    if (level === 'leicht') this.nextScout = 330;
    this.home = w.starts[side];
    this.enemy = w.starts[side === 0 ? 1 : 0];
    this.front = this.toward(this.home, this.enemy, 19);
    this.aussen = new Aussen(w, side, level, this.home, this.front, (at, r) => this.visibleFoes(at, r));
  }

  /** Missionszeit, zu der er eingeschaltet wurde: Ausbau und Wellen zählen ab hier */
  private since = 0;
  private awake = false;
  wake(t: number): void {
    if (this.awake || t <= 0) return;
    this.since = t;
    this.nextWave += t; this.nextScout += t; this.nextRaid += t;
  }

  step(): void {
    const t = this.w.state.time;
    this.awake = true;
    if (t < this.next) return;
    this.next = t + this.cfg.think - TICK / 2;
    this.look();
    this.powers(t);
    this.build(t - this.since);
    this.research(t);
    this.train(t - this.since);
    this.fight(t);
    this.recover();
    this.seize();
    this.garrison(t);
    if (this.sent && t - this.sent.t > 40) {
      const ids = this.sent.ids.filter((id) => { const u = this.w.ent(id); return !!u && !u.dead; });
      if (ids.length) this.w.command(this.side, { type: 'stop', ids });
      this.sent = null;
    }
    this.sorties(t);
    this.airlift(t);
    this.besondere();
  }

  private toward(a: Vec2, b: Vec2, d: number): Vec2 {
    const l = hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: a.x + ((b.x - a.x) / l) * d, z: a.z + ((b.z - a.z) / l) * d };
  }

  // --- Wahrnehmung ---

  private look(): void {
    const { w, side } = this, t = w.state.time;
    for (const b of w.buildings) if (b.side !== side && w.visible(side, b)) this.known.set(b.id, { x: b.x, z: b.z, kind: b.maske ?? b.kind });
    for (const id of this.known.keys()) if (w.ent(id)?.side === side) this.known.delete(id);
    for (const [id, k] of this.known) if (!w.state.entities.has(id) && w.tileSeen(side, k.x, k.z) === 2) this.known.delete(id);
    for (const u of w.units) if (u.side !== side && u.weapon && w.visible(side, u)) this.foes.set(u.id, { t, kind: u.kind as UnitKind });
    for (const u of w.units) if (u.side !== side && u.kind === 'laster' && w.visible(side, u)) this.prey = { t, x: u.x, z: u.z };
    for (const [id, p] of this.works) if (!w.state.entities.has(id)) { this.works.delete(id); if (hypot(p.x - this.home.x, p.z - this.home.z) > 45) this.lostAt.push({ x: p.x, z: p.z, t }); }
    for (const b of w.buildings) if (b.side === side && b.kind === 'salzwerk') this.works.set(b.id, { x: b.x, z: b.z });
    for (const [id, f] of this.foes) if (t - f.t > MEMORY || !w.state.entities.has(id)) this.foes.delete(id);
    for (let i = 0; i < this.seen.length; i++) if (w.tileSeen(side, (i % this.k) * 16 + 8, Math.floor(i / this.k) * 16 + 8) === 2) this.seen[i] = t;
  }

  /** Kampfwert der sichtbaren Gegner; Jagdbomber sind gleich wieder weg und zählen nicht */
  private visibleFoes(at: Vec2, r: number): number {
    let n = 0;
    for (const u of this.w.units) if (u.side !== this.side && u.weapon && !isJet(u.kind) && hypot(u.x - at.x, u.z - at.z) < r && this.w.visible(this.side, u)) n += UNITS[u.kind as UnitKind].cost;
    return n;
  }

  /** Anteil schwerer Fahrzeuge an der gesehenen Armee des Menschen (nach Kosten); ohne Erkenntnisse die Hälfte */
  private heavy(): number {
    let all = 0, big = 0;
    for (const f of this.foes.values()) {
      const c = UNITS[f.kind].cost;
      all += c;
      if (UNITS[f.kind].armor === 'fahrzeug' && !FAST.has(f.kind)) big += c;
    }
    return all < 400 ? 0.5 : big / all;
  }

  // --- Wirtschaft ---

  private count(kind: string): number {
    let n = 0;
    for (const b of this.w.buildings) if (b.side === this.side && b.kind === kind) n++;
    for (const p of this.w.planned(this.side)) if (p.kind === kind) n++;
    return n;
  }

  /** Baufahrzeuge ohne Missionsauftrag */
  private builders(): Ent[] { return this.w.units.filter((u) => u.side === this.side && u.kind === 'bauwagen' && !u.dead && !u.script); }

  /** Ist der Ort für ein Baufahrzeug zu gefährlich? Eigene Kämpfer in der Nähe wiegen Gegner auf. */
  private risky(at: Vec2): boolean {
    const foes = this.visibleFoes(at, 26);
    if (!foes) return false;
    let own = 0;
    for (const u of this.w.units) if (u.side === this.side && u.weapon && hypot(u.x - at.x, u.z - at.z) < 26) own += UNITS[u.kind as UnitKind].cost;
    return foes > own * 1.2;
  }

  /** Baufahrzeuge zurückziehen, abgebrochene Bauten fortsetzen und bei laufenden helfen */
  private crewWork(): Ent[] {
    const { w, side, cfg } = this, all = this.builders(), free: Ent[] = [];
    for (const u of all) {
      const far = hypot(u.x - this.home.x, u.z - this.home.z) > 16;
      const spot = u.jobs[0] ?? u;
      if (cfg.retreat && far && (this.risky(u) || this.risky(spot))) {
        if (!u.goal || u.jobs.length) w.command(side, { type: 'move', ids: [u.id], to: this.toward(this.home, this.enemy, -9) });
      } else if (!u.jobs.length) free.push(u);
    }
    const open = w.buildings.filter((b) => b.side === side && b.progress < 1 && !b.dead && !(cfg.retreat && this.risky(b)));
    const take = (b: Ent): void => {
      let k = 0;
      free.forEach((u, i) => { if (hypot(u.x - b.x, u.z - b.z) < hypot(free[k]!.x - b.x, free[k]!.z - b.z)) k = i; });
      if (w.command(side, { type: 'construct', ids: [free[k]!.id], targetId: b.id }).ok) free.splice(k, 1);
    };
    for (const b of open) if (free.length && !all.some((u) => u.jobs.some((p) => p.site === b))) take(b);
    return free;
  }

  private build(t: number): void {
    const { w, side, cfg } = this, p = w.state.players[side], free = this.crewWork(), site = this.superSite();
    this.saving = 0;
    // Für die Superwaffe wächst nach und nach eine Rücklage; ohne Lagezentrum oder in Missionen gibt es keine
    if (w.state.mission || t < cfg.sonder[0] || !w.owns(side, 'lage') || this.count(site)) { this.vault = 0; this.vaultAt = t; }
    else { this.vault = Math.min(BUILDINGS[site].cost, this.vault + (t - this.vaultAt) * cfg.sonder[1]); this.vaultAt = t; }
    this.extend(); this.montiere();
    // ohne freies Baufahrzeug gibt es nichts zu planen und nichts zu sparen
    if (!free.length) return;
    let margin = 0;
    for (const b of w.buildings) if (b.side === side) margin += BUILDINGS[b.kind as BuildingKind].power + (b.ausbau !== null ? AUSBAU[b.kind as BuildingKind]?.power ?? 0 : 0);
    for (const b of w.planned(side)) margin += BUILDINGS[b.kind].power;
    const due = (list: number[]): number => { let n = 0; for (const s of list) if (t >= s) n++; return n; };
    const plan: BuildingKind[] = [];
    // eine verlorene Kommandozentrale zuerst ersetzen, aber nicht zum Stillstand sparen
    if (!this.count('kommando') && (p.salt >= BUILDINGS.kommando.cost || this.count('fabrik'))) plan.push('kommando');
    if (margin < 0) plan.push('kraftwerk');
    if (!this.count('salzwerk')) plan.push('salzwerk');
    if (!this.count('kaserne') && t >= cfg.kaserne[0]!) plan.push('kaserne');
    if (!this.count('fabrik') && t >= cfg.fabrik[0]!) plan.push('fabrik');
    if (this.count('salzwerk') < Math.max(due(cfg.salzwerk), this.dry(t) ? 3 : 0)) plan.push('salzwerk');
    // Erst die Kerntruppe, dann das Werk für die Waffen, die nur sein Volk hat. In Missionen bleibt es beim Drehbuch
    if (!w.state.mission && this.troops >= 4 && this.count('turm')) {
      // Wessen eigene Einheit vom Hubschrauberplatz kommt, der baut ihn in jeder zweiten Partie zuerst
      const chef = w.state.chefs[side], luft = !!chef && !!CHEFS[chef].mit?.some((k) => UNITS[k].from === 'hubplatz');
      const werk: BuildingKind = this.fac === 'halmark' ? (luft && (this.luftZuerst ??= this.rng() < 0.5) ? 'hubplatz' : 'geschuetz') : this.fac === 'varnholt' ? 'schmiede' : 'flugplatz';
      if (this.count(werk) < due(this.fac === 'thalvor' ? cfg.flugplatz : cfg.werk) && !w.requirement(side, werk)) plan.push(werk);
      const zweit = werk === 'hubplatz' ? 'geschuetz' : 'hubplatz';
      if (this.fac === 'halmark' && this.count(werk) && !this.count(zweit) && due(cfg.flugplatz)) plan.push(zweit);
    }
    // Spätes Einkommen, wenn die Truppe steht
    const markt = (Object.keys(ERTRAG) as BuildingKind[]).find((k) => BUILDINGS[k].volk === this.fac)!;
    if (!w.state.mission && this.troops >= 6 && this.count(markt) < due(cfg.ertrag)) plan.push(markt);
    if (this.count('turm') < due(cfg.turm)) plan.push('turm');
    // Flaktürme, sobald der Gegner fliegt
    if (!w.state.mission && this.airborne() > 0.05 && this.count('flakturm') < Math.min(cfg.turm.length - 1, 1 + Math.floor(this.airborne() * 6))) plan.push('flakturm');
    // Spezialgebäude seines Volks; in Missionen steht nur, was das Drehbuch vorsieht
    if (!w.state.mission) {
      const n = due(cfg.turm);
      if (this.fac === 'halmark') { if (this.count('bunker') < Math.min(2, Math.floor(n * 0.5)) && this.troops >= 6) plan.push('bunker'); if (t > 240 && this.troops >= 7 && this.count('minen') < Math.ceil(n * 0.5)) plan.push('minen'); }
      if (this.fac === 'thalvor' && this.count('mast') < Math.min(2, Math.floor(n / 2))) plan.push('mast');
      if (this.fac === 'thalvor' && n >= 2 && this.troops >= 6 && this.count('attrappe') < Math.min(2, n - 1)) plan.push('attrappe');
    }
    if (this.count('fabrik') < due(cfg.fabrik)) plan.push('fabrik');
    if (this.count('kaserne') < due(cfg.kaserne)) plan.push('kaserne');
    if (this.count('lage') < due(cfg.lage)) plan.splice(margin < 0 ? 1 : 0, 0, 'lage');
    if (this.vault && p.salt >= BUILDINGS[site].cost) plan.unshift(site);
    for (let kind of plan) {
      if (w.requirement(side, kind)) continue;
      if (kind !== 'kraftwerk' && margin + BUILDINGS[kind].power < 0) kind = 'kraftwerk';
      if ((this.noSite.get(kind) ?? -99) > t - 25) continue;
      this.saving = BUILDINGS[kind].cost;
      // Strom, Salz und Zentrale gehen an die Rücklage für Superwaffe und eigene Waffen, alles andere nicht
      if (p.salt < BUILDINGS[kind].cost + (kind === site || kind === 'kraftwerk' || kind === 'salzwerk' || kind === 'kommando' || isErtrag(kind) ? 0 : Math.max(this.vault, this.wing))) return;
      const at = this.site(kind, t);
      if (!at) { this.noSite.set(kind, t); continue; }
      const u = free.reduce((a, b) => (hypot(a.x - at.x, a.z - at.z) <= hypot(b.x - at.x, b.z - at.z) ? a : b));
      if (w.command(side, { type: 'build', ids: [u.id], kind, at }).ok) {
        free.splice(free.indexOf(u), 1);
        if (hypot(at.x - this.home.x, at.z - this.home.z) > 45) this.outpost = { at, until: w.state.time + 60, sent: false };
      }
      this.saving = 0;
      break;
    }
    // Wer nichts Eigenes zu tun hat, hilft beim nächstgelegenen Bau
    if (cfg.retreat) for (const u of free) {
      const b = w.buildings.filter((o) => o.side === side && o.progress < 1 && o.progress < 0.7 && hypot(o.x - u.x, o.z - u.z) < 45 && !this.risky(o))[0];
      if (b) w.command(side, { type: 'construct', ids: [u.id], targetId: b.id });
    }
    // Ohne Gebäude und ohne Salz ist nichts mehr zu retten: letzter Vorstoß statt Versteckspiel
    if (!w.buildings.some((b) => b.side === side && b.kind !== 'haus') && p.salt < BUILDINGS.kraftwerk.cost) for (const u of free) if (w.isIdle(u)) w.command(side, { type: 'move', ids: [u.id], to: this.enemy });
  }
  /** Gebäude ausbauen, eins nach dem anderen und nur aus dem Überschuss. In Missionen bleibt die Stärke beim Drehbuch. */
  private extend(): void {
    const { w, side, cfg } = this;
    if (w.state.mission || cfg.tech.max < 2 || w.state.players[side].salt < 1200 + this.vault || !w.buildings.some((b) => b.side === side && b.kind === 'lage' && b.progress >= 1)) return;
    const own = w.buildings.filter((b) => b.side === side && b.progress >= 1 && !b.dead && AUSBAU[b.kind as BuildingKind]);
    if (own.some((b) => b.ausbau !== null && b.ausbau < 1)) return;
    const b = own.find((o) => o.ausbau === null);
    if (b) w.command(side, { type: 'upgrade', buildingId: b.id });
  }

  /** Aufsätze für schwere Fahrzeuge, eins nach dem anderen und nur aus dem Überschuss */
  private montiere(): void {
    const { w, side } = this, salz = w.state.players[side].salt;
    if (w.state.mission || this.cfg.tech.max < 2 || salz < 600 + this.vault) return;
    const u = w.units.find((o) => o.side === side && !o.dead && !o.aufsatz && aufsaetzeVon(o.kind, this.fac).length > 0 && (o.kind !== 'panzer' || o.rank > 0 || salz > 1200 + this.vault));
    if (!u) return;
    const luft = this.airborne() > 0.05, aufsatz = u.kind === 'bastion' ? (luft ? 'flakkranz' : 'signalhorn') : u.kind === 'transport' ? 'geschuetzkorb' : this.heavy() > 0.5 ? 'flickdrohne' : 'schussdrohne';
    w.command(side, { type: 'aufsatz', id: u.id, aufsatz });
  }

  /** Rücklage für das Bauwerk der Superwaffe */
  private vault = 0;
  private vaultAt = 0;
  private superId(): SuperId { return FACTIONS[this.fac].powers.find(isSuper)!; }
  private superSite(): SonderbauKind { return POWERS[this.superId()].site!; }
  /** Steht die Superwaffe des Gegners? Ihr Bauwerk ist für beide Seiten immer in Sicht. */
  private threatSite(kind?: SonderbauKind): Ent | undefined {
    return this.w.buildings.find((b) => b.side !== this.side && !b.dead && b.progress >= 1 && (kind ? b.kind === kind : isSonderbau(b.kind)));
  }
  /** Baustelle abseits der Basis, die ein paar Kämpfer decken sollen */
  private outpost: { at: Vec2; until: number; sent: boolean } | null = null;

  /** Geht das Salz rund um die eigenen Salzwerke zur Neige? */
  private dry(t: number): boolean {
    if (t < 240) return false;
    const works = this.w.buildings.filter((b) => b.side === this.side && b.kind === 'salzwerk');
    let left = 0;
    for (const s of this.w.salts()) if (works.some((b) => hypot(b.x - s.x, b.z - s.z) < 30)) left += s.amount;
    return left < 3000;
  }
  private saving = 0;

  private site(kind: BuildingKind, t: number): Vec2 | null {
    const { w, side } = this;
    let best: Vec2 | null = null, bs = Infinity;
    // weiter hinaus geht er nur für ein Salzwerk am mittleren Salz
    const reach = kind === 'salzwerk' && t > 200 ? Math.max(88, this.w.size * 0.5) : 62;
    const salts = w.salts().filter((s) => s.amount > 200 && w.tileSeen(side, s.x, s.z));
    const mine = w.buildings.filter((b) => b.side === side);
    const works = mine.filter((b) => b.kind === 'salzwerk'), towers = mine.filter((b) => b.kind === 'turm' || SPEZIAL.has(b.kind as BuildingKind));
    for (let i = 0; i < this.w.n * this.w.n; i += 1) {
      const at = { x: (i % this.w.n) * TILE, z: Math.floor(i / this.w.n) * TILE };
      if ((i + Math.floor(i / this.w.n)) % 2 || hypot(at.x - this.home.x, at.z - this.home.z) > reach) continue;
      const dHome = hypot(at.x - this.home.x, at.z - this.home.z);
      let s: number;
      if (kind === 'salzwerk') {
        // möglichst nah an ein Feld, das noch kein Salzwerk hat
        s = 60;
        for (const n of salts) {
          let covered = 0;
          for (const b of works) if (hypot(b.x - n.x, b.z - n.z) < 28) covered = 40;
          s = Math.min(s, hypot(n.x - at.x, n.z - at.z) + covered + hypot(n.x - this.home.x, n.z - this.home.z) * 0.15);
        }
        if (s >= bs || (dHome > 45 && this.risky(at))) continue;
        if (this.lostAt.some((o) => w.state.time - o.t < 240 && hypot(o.x - at.x, o.z - at.z) < 25)) continue;
      } else if (kind === 'turm' || (SPEZIAL.has(kind) && !isErtrag(kind))) {
        // Minen liegen ein Stück vor der Stellung, der Störmast dahinter
        const v = this.toward(this.front, this.enemy, kind === 'minen' ? 9 : kind === 'mast' || kind === 'flakturm' ? -7 : kind === 'attrappe' ? 6 : 0);
        s = hypot(at.x - v.x, at.z - v.z);
        for (const b of towers) s += Math.max(0, 16 - hypot(b.x - at.x, b.z - at.z)) * 2;
      } else if (kind === 'fabrik' || kind === 'kaserne') s = Math.abs(dHome - 15) + hypot(at.x - this.front.x, at.z - this.front.z) * 0.4;
      else s = Math.abs(dHome - 17) + Math.max(0, 40 - hypot(at.x - this.front.x, at.z - this.front.z)) * 0.5;
      if (s < bs && w.canPlace(side, kind, at).ok) { bs = s; best = at; }
    }
    return best;
  }

  /** Außenposten, die er verloren hat: dort baut er eine Weile nicht wieder */
  private lostAt: { x: number; z: number; t: number }[] = [];
  private works = new Map<number, Vec2>();

  /** Anteil fliegender Einheiten an dem, was er vom Gegner gesehen hat (nach Kosten) */
  private airborne(): number {
    let all = 0, air = 0;
    for (const f of this.foes.values()) { const c = UNITS[f.kind].cost; all += c; if (UNITS[f.kind].armor === 'luft') air += c; }
    return all ? air / all : 0;
  }

  /** Salz, das er für das nächste Flugzeug zurücklegt */
  private wing = 0;
  private lastWing = 0;
  /** Armeestärke bei der letzten Bestellrunde */
  private troops = 0;
  private nextSortie = 0;
  /** Flugzeuge fliegen gemeinsam. Jagdbomber räumen einer Welle die Geschütztürme aus dem Weg, sonst treffen sie Fabriken und Lagezentrum; Raketenflieger jagen Fahrzeuge. Abfangjäger steigen von selbst auf. */
  private sorties(t: number): void {
    const { w, side, cfg } = this;
    if (t < this.nextSortie) return;
    const jets = w.units.filter((u) => u.side === side && (u.kind === 'jet' || u.kind === 'raketer' || u.kind === 'kraehe') && !u.dead && !u.script), ready = jets.filter((u) => u.parked && u.ammo === JETS[u.kind] && u.hp > u.maxHp * 0.7 && w.isIdle(u));
    if (ready.length < 2) return;
    // Geschütztürme und Flugabwehr rund um ein Ziel schrecken ab
    const abwehr = (x: number, z: number): number => {
      let n = 0;
      for (const k of this.known.values()) if (k.kind === 'turm' && hypot(k.x - x, k.z - z) < 22) n += 1;
      for (const f of w.units) if (f.side !== side && !f.dead && (f.kind === 'flak' || f.kind === 'flakburg') && hypot(f.x - x, f.z - z) < 26 && w.visible(side, f)) n += f.kind === 'flak' ? 1 : 1.6;
      return n;
    };
    const hunters = ready.filter((u) => u.kind === 'raketer'), bombers = ready.filter((u) => u.kind !== 'raketer');
    let flown = false;
    if (hunters.length) {
      // das wertvollste sichtbare Fahrzeug, um das keine Flugabwehr steht
      let best: Ent | undefined, bs = 60;
      for (const o of w.units) {
        if (o.side === side || o.dead || o.trupp || o.flying || !w.visible(side, o)) continue;
        const v = (UNITS[o.kind as UnitKind].cost * (0.8 + this.rng() * 0.4)) / (1 + abwehr(o.x, o.z));
        if (v > bs) { bs = v; best = o; }
      }
      if (best) flown = w.command(side, { type: 'attack', ids: hunters.map((u) => u.id), targetId: best.id }).ok;
    }
    const worth: Partial<Record<string, number>> = { turm: 30, flugplatz: 28, hubplatz: 24, geschuetz: 30, schmiede: 30, fabrik: 28, lage: 26, kaserne: 20, kraftwerk: 20, salzwerk: 14, kommando: 12, blockwerk: 62, grubenkopf: 62, schwarmhof: 62, zoll: 27, tiefschacht: 27, kontor: 27 };
    let best = -1, bs = -Infinity;
    for (const [id, k] of this.known) {
      let s = (worth[k.kind] ?? 10) + this.rng() * 14 - hypot(k.x - this.home.x, k.z - this.home.z) * 0.05;
      for (const a of this.active) { const at = a.target ?? a.stage; if (at && hypot(at.x - k.x, at.z - k.z) < 34) s += k.kind === 'turm' ? 30 : 8; }
      s -= abwehr(k.x, k.z) * 11;
      if (s > bs) { bs = s; best = id; }
    }
    const goes = bombers;
    if (best >= 0 && goes.length) {
      if (w.command(side, { type: 'attack', ids: goes.map((u) => u.id), targetId: best }).ok) flown = true; else this.known.delete(best);
    }
    if (flown) { this.nextSortie = t + (cfg.tech.max > 3 ? 20 : 32); this.sent = { t, ids: (flown ? ready : goes).map((u) => u.id) }; }
  }

  /** Vorstoß: Trupps steigen in Frachtflugzeug, Transporthubschrauber oder Lkw und werden neben einem abgelegenen Gebäude abgesetzt. Vom Lkw schießen sie schon unterwegs. */
  private lift: { id: number; crew: number[]; at: Vec2; target: Vec2; t: number; off: boolean } | null = null;
  private nextLift = 0;
  private airlift(t: number): void {
    const { w, side, lift } = this;
    if (w.state.mission || !this.cfg.retreat) return;
    if (lift) {
      const c = w.ent(lift.id), crew = lift.crew.map((id) => w.ent(id)).filter((u): u is Ent => !!u && !u.dead);
      if (!lift.off) {
        const aboard = c?.aboard ?? 0;
        if (!c || c.dead || c.side !== side || (t - lift.t > 30 && !aboard)) { this.lift = null; return; }
        if (aboard < lift.crew.length && t - lift.t < 30) return;
        if (w.command(side, { type: 'move', ids: [c.id], to: lift.at, attackMove: c.kind === 'lkw' }).ok) { lift.off = true; lift.t = t; } else this.lift = null;
        return;
      }
      // Hubschrauber setzen selbst ab; das Flugzeug wirft über dem Ziel ab
      const lkw = (c?.kind === 'lkw' || c?.kind === 'maulwurf'), spaet = t - lift.t >= (lkw ? 100 : 60);
      if (c && !c.dead && c.aboard && (lkw || !spaet)) {
        if (!isJet(c.kind) && (spaet || hypot(c.x - lift.at.x, c.z - lift.at.z) < (lkw ? 8 : 5) || c.hp < c.maxHp * (lkw ? 0.55 : 0.35)) && w.command(side, { type: 'leave', ids: [c.id] }).ok) w.command(side, { type: 'move', ids: [c.id], to: this.home });
        return;
      }
      if (crew.length) w.command(side, { type: 'move', ids: crew.map((u) => u.id), to: lift.target, attackMove: true });
      this.lift = null; this.nextLift = t + 70;
      return;
    }
    if (t < this.nextLift || t < 240) return;
    const c = w.units.find((u) => u.side === side && !u.dead && !u.script && (u.kind === 'transport' || u.kind === 'lkw' || u.kind === 'maulwurf' || (u.kind === 'frachter' && u.parked)) && w.isIdle(u) && u.hp > u.maxHp * 0.7);
    if (!c) return;
    const busy = new Set<number>(this.raid.ids);
    for (const a of this.active) for (const id of a.ids) busy.add(id);
    const crew = w.units.filter((u) => u.side === side && u.trupp && !u.script && u.weapon && !busy.has(u.id) && u.id !== this.scout && w.isIdle(u) && hypot(u.x - c.x, u.z - c.z) < 45).sort((a, b) => hypot(a.x - c.x, a.z - c.z) - hypot(b.x - c.x, b.z - c.z) || a.id - b.id).slice(0, c.kind === 'lkw' || c.kind === 'maulwurf' ? 4 : 2);
    if (crew.length < (c.kind === 'lkw' || c.kind === 'maulwurf' ? 3 : 2)) return;
    let target: Vec2 | null = null, bs = -Infinity;
    for (const k of this.known.values()) {
      let s = (k.kind === 'salzwerk' ? 30 : k.kind === 'kraftwerk' ? 26 : k.kind === 'turm' || k.kind === 'minen' || k.kind === 'bunker' ? -40 : 12) + this.rng() * 10;
      for (const o of this.known.values()) if ((o.kind === 'turm' || o.kind === 'bunker') && hypot(o.x - k.x, o.z - k.z) < 26) s -= 18;
      if (s > bs) { bs = s; target = { x: k.x, z: k.z }; }
    }
    if (!target || bs < 0) return;
    // auf der Seite absetzen, die der Mitte der gegnerischen Basis abgewandt ist
    const dx = target.x - this.enemy.x, dz = target.z - this.enemy.z, l = hypot(dx, dz) || 1, m = w.size - 6;
    const at = { x: Math.min(m, Math.max(6, target.x + (dx / l) * 11)), z: Math.min(m, Math.max(6, target.z + (dz / l) * 11)) };
    if (w.command(side, { type: 'enter', ids: crew.map((u) => u.id), targetId: c.id }).ok) this.lift = { id: c.id, crew: crew.map((u) => u.id), at, target, t, off: false };
    else this.nextLift = t + 15;
  }
  /** Ein Angriff gilt sonst, bis das Ziel fällt: nach zwei Anflügen sucht er sich ein neues */
  private sent: { t: number; ids: number[] } | null = null;

  /** so viele hat er davon, samt denen in Arbeit */
  private aloft(...kinds: UnitKind[]): number {
    let n = 0;
    for (const u of this.w.units) if (u.side === this.side && kinds.includes(u.kind as UnitKind) && !u.script) n++;
    for (const b of this.w.buildings) if (b.side === this.side) for (const q of b.queue) if (kinds.includes(q.kind)) n++;
    return n;
  }

  /** Flugabwehr nur gegen gesehene Flugzeuge, dann aber vor allem anderen */
  private needsFlak(army: number): boolean {
    const air = this.airborne(), swarm = this.threatSite('schwarmhof') ? 2 : 0;
    if (!air && !swarm) return false;
    const n = this.aloft('flak') + this.aloft('flakburg') * 2 + this.aloft('abfang') * 0.7;
    return n < (air ? 1 + Math.floor(Math.min(0.4, air) * army * 0.8) : 0) + swarm;
  }

  private pick: Partial<Record<Werk, UnitKind>> = {};
  private luftZuerst: boolean | undefined;
  /** ab wann er sich den nächsten Elitetrupp leistet */
  private nextElite = 0;
  /** ab wann er seinen Helden (wieder) ausbildet */
  private nextHeld = 0; private nextBastion = 0; private nextMakler = 0;
  private choose(from: Werk, t: number, army: number): UnitKind {
    const { w, side, fac } = this, heavy = this.heavy(), air = this.airborne();
    const own = (kind: UnitKind): number => { let n = 0; for (const u of w.units) if (u.side === side && u.kind === kind && !u.script) n++; return n; };
    /** Gewichtete Wahl unter dem, was gerade geht */
    const draw = (mix: Partial<Record<UnitKind, number>>, last: UnitKind): UnitKind => {
      const can = (Object.entries(mix) as [UnitKind, number][]).filter(([k, v]) => v > 0 && !(NEU.has(k) && w.state.mission) && !w.requirement(side, k));
      let r = this.rng() * can.reduce((n, [, v]) => n + v, 0);
      for (const [k, v] of can) if ((r -= v) < 0) return k;
      return last;
    };
    // Die eigene Einheit des Kommandanten soll man in jeder Partie sehen: eine davon hält er sich, sobald ein paar Truppen stehen
    const chef = w.state.chefs[side], eigen = chef && !w.state.mission ? CHEFS[chef].mit?.at(-1) : undefined;
    if (eigen && UNITS[eigen].from === from && army >= 3 && own(eigen) < 1 && !w.requirement(side, eigen) && this.rng() < 0.7) return eigen;
    const [helis, planes] = this.cfg.air, attack = this.aloft('jet', 'raketer', 'kraehe');
    if (from === 'flugplatz') return draw({
      frachter: this.aloft('frachter') < (attack ? 2 : 1) ? (attack ? 0.3 : 0.6) : 0,
      abfang: this.aloft('abfang') < Math.ceil(air * 5) ? 0.4 + 2 * air : 0,
      raketer: attack < planes ? 0.2 + 0.7 * heavy : 0, jet: attack < planes ? 0.4 : 0, kraehe: attack < planes && t > 420 ? 0.3 : 0, heli: this.aloft('heli') < helis ? 0.6 : 0, hornisse: this.aloft('hornisse') < helis * 2 ? 0.9 : 0,
    }, 'heli');
    if (from === 'hubplatz') return draw({ kundschafter: own('kundschafter') < 1 ? 1 : 0, transport: own('transport') < 1 ? 0.8 : 0, heli: this.aloft('heli') < helis ? 1.2 : 0, habicht: this.aloft('habicht') < 2 ? 1.6 : 0 }, 'kundschafter');
    if (from === 'geschuetz') return draw({ werfer: own('werfer') < 1 + army / 9 ? 0.65 : 0, belagerer: army >= 8 && own('belagerer') < 1 + army / 16 ? 0.4 : 0, lanze: army >= 4 && own('lanze') < 1 + army / 14 ? 0.8 : 0 }, 'werfer');
    if (from === 'schmiede') return draw({ bohrer: own('bohrer') < 1 + army / 9 ? 0.55 : 0, schlacke: own('schlacke') < 1 + army / 12 ? 0.35 : 0, heli: this.aloft('heli') < helis ? 0.4 : 0 }, 'bohrer');
    if (from === 'kaserne') {
      if (t > 240 && this.rng() > 0.8 && army >= 5 && own('pioniere') < 1 + STYLE[fac].pioniere + Math.floor(army / 10) + (this.threatSite('grubenkopf') ? 2 : 0)) return 'pioniere';
      // gegen Panzer Raketen, gegen Trupps Gewehre
      const raketen = Math.min(0.85, 0.15 + 0.65 * heavy + 0.5 * air);
      return draw({
        raketen, schuetzen: 1 - raketen,
        scharf: own('scharf') < 1 + army / 8 ? 0.45 - 0.3 * heavy : 0,
        sturm: 0.35,
        saboteure: own('saboteure') < 1 + army / 5 ? 0.45 : 0,
        brand: own('brand') < 1 + army / 7 ? 0.35 : 0,
        soeldner: t > 240 ? 0.45 : 0,
        kumpel: t > 240 ? 0.4 : 0,
        schild: army >= 3 && own('schild') < 1 + army / 8 ? 0.55 : 0,
        sanitaeter: army >= 8 && own('sanitaeter') < 1 ? 0.35 : 0,
      }, 'schuetzen');
    }
    const light = 0.45 - 0.35 * heavy, werkstatt = army >= 9 && own('werkstatt') < 1 + Math.floor(army / 25) ? 0.25 : 0, lkw = this.cfg.retreat && army >= 7 && own('lkw') < 1 ? 0.35 : 0;
    if (fac === 'varnholt') return draw({ panzer: 0.6, zwilling: army >= 2 ? 0.6 : 0, flicken: 0.6, maulwurf: army >= 5 && own('maulwurf') < 1 ? 0.6 : 0, moerser: t < 120 ? 0.2 : light, bastion: this.w.state.mission && t > this.cfg.bastion && army >= 8 && own('bastion') < 3 ? 0.25 : 0, sprenger: army >= 6 && own('sprenger') < 3 ? 0.35 : 0, werkstatt, lkw }, 'panzer');
    if (fac === 'thalvor') return draw({ panzer: 0.55, rausch: army >= 3 && own('rausch') < 1 + army / 10 ? 0.6 : 0, geleit: light + 0.1, stoerer: army >= 6 && own('stoerer') < (army > 15 ? 2 : 1) ? 0.4 : 0, drohne: army >= 3 && own('drohne') < (army > 15 ? 2 : 1) ? 0.3 : 0, werkstatt, lkw }, 'panzer');
    return draw({ panzer: t < 120 ? 0.85 - light : 0.8 - light, spaeher: t < 120 ? light + 0.15 : light * 0.4, krad: light * 0.5, haubitze: 0.3, jaeger: t < 180 ? 0 : 0.1 + 0.3 * heavy, rollbunker: army >= 2 && own('rollbunker') < 1 + army / 9 ? 0.7 : 0, werkstatt, lkw }, 'panzer');
  }

  /** Im freien Spiel eine Stufe nach der anderen; in Missionen bleibt der Gegner, wie die Mission ihn stellt */
  private research(t: number): void {
    const { w, side, cfg } = this, p = w.state.players[side];
    this.grant = 0;
    if (w.state.mission || p.research || t < this.nextTech || !w.owns(side, 'lage')) return;
    // immer den am wenigsten erforschten Zweig, bei Gleichstand den wichtigeren
    const tech = RESEARCH[this.fac].reduce((a, b) => (p.tech[b] < p.tech[a] ? b : a));
    if (p.tech[tech] >= cfg.tech.max || w.researchBlock(side, tech)) return;
    const cost = TECH_COST[p.tech[tech]]!;
    if (p.salt < cost + this.saving + this.wing + this.vault) { this.grant = cost; return; }
    if (w.command(side, { type: 'research', tech }).ok) this.nextTech = t + cfg.tech.gap;
  }

  private train(t: number): void {
    const { w, side, cfg } = this, p = w.state.players[side];
    let haulers = 0, army = 0, trupps = 0, builders = 0;
    const tally = (kind: UnitKind): void => {
      if (kind === 'laster') { haulers++; return; }
      if (kind === 'bauwagen') { builders++; return; }
      army += load(kind);
      if (UNITS[kind].armor === 'trupp') trupps += load(kind);
    };
    for (const u of w.units) if (u.side === side && !u.script) tally(u.kind as UnitKind);
    for (const b of w.buildings) if (b.side === side) for (const q of b.queue) tally(q.kind);
    this.troops = army;
    // Flugzeuge muss er sich mit mehr Salz verdienen, nicht auf Kosten der Bodentruppen
    const want = Math.min(cfg.haulers + (this.count('flugplatz') ? 3 : 0) + (cfg.retreat && !w.state.mission && t > 420 ? 4 : 0), this.count('salzwerk') * 4, 2 + Math.floor(t / (cfg.retreat ? 22 : 40)));
    // Flugzeuge und schwere Waffen sind teuer: steht ein Spezialwerk leer, wächst dafür nach und nach eine Rücklage, damit die Bodentruppen nicht stocken
    const soll: Partial<Record<Werk, boolean>> = {
      flugplatz: this.aloft('heli') < cfg.air[0] || this.aloft('jet', 'raketer', 'kraehe') < cfg.air[1] || this.aloft('frachter') < 1,
      hubplatz: this.aloft('kundschafter') < 1 || this.aloft('transport') < 1 || (this.aloft('habicht') < 2 && !w.requirement(side, 'habicht')) || (this.aloft('heli') < cfg.air[0] && !w.requirement(side, 'heli')),
      geschuetz: this.aloft('werfer') < 1 + army / 9 || this.aloft('belagerer') < 1 + army / 16,
      schmiede: this.aloft('bohrer') < 1 + army / 9 || this.aloft('schlacke') < 1 + army / 12,
    };
    const leer = army >= 3 ? w.buildings.find((b) => b.side === side && b.progress >= 1 && !b.queue.length && soll[b.kind as Werk]) : undefined, next = leer && this.pick[leer.kind as Werk];
    this.wing = next ? Math.min(w.price(side, next), Math.max(0, t - this.lastWing) * cfg.fund) : 0;
    const fabrik = w.buildings.some((b) => b.side === side && b.kind === 'fabrik' && b.progress >= 1);
    for (const b of w.buildings) {
      if (b.side !== side || b.progress < 1) continue;
      // verlorene Baufahrzeuge gehen vor
      if (b.kind === 'kommando' && builders < Math.min(cfg.builders, t > 200 ? 9 : 2) && b.queue.length < 2 && p.salt >= UNITS.bauwagen.cost * (builders ? 1.5 : 1)) {
        if (w.command(side, { type: 'train', buildingId: b.id, kind: 'bauwagen' }).ok) builders++;
      }
      if (b.kind === 'salzwerk' && haulers < want && !b.queue.length && p.salt >= UNITS.laster.cost + (this.count('fabrik') ? 0 : this.saving)) {
        if (w.command(side, { type: 'train', buildingId: b.id, kind: 'laster' }).ok) haulers++;
      }
      if (!WERKE.has(b.kind)) continue;
      const from = b.kind as Werk;
      if (soll[from] === false && !(from === 'schmiede' && this.needsFlak(army))) continue;
      if (!b.rally) w.command(side, { type: 'rally', buildingId: b.id, to: this.front });
      // wer für ein Gebäude spart, stellt die Produktion nicht ganz ein
      // Das Werk mit den eigenen Waffen geht dabei vor
      const reserve = !builders && this.count('kommando') ? UNITS.bauwagen.cost : army < 3 ? 0 : this.vault * (from in soll ? 0.85 : 1) + (from in soll ? 60 : this.wing + Math.max(this.saving, this.hoard, army < cfg.army(t) * 0.5 ? 0 : this.grant) + (cfg.retreat && haulers < want ? UNITS.laster.cost : 0));
      // Ein Flakpanzer darf auch über die geplante Armeestärke und an den Rücklagen vorbei
      const flak = from === 'schmiede' ? 'flakburg' : 'flak';
      if ((from === 'schmiede' || (from === 'fabrik' && !this.count('schmiede'))) && builders && b.queue.length < cfg.queue && this.needsFlak(army) && !w.requirement(side, flak, b) && w.command(side, { type: 'train', buildingId: b.id, kind: flak }).ok) { tally(flak); continue; }
      if (soll[from] === false) continue;
      // Ab und zu ein Elitetrupp, auch an den Rücklagen vorbei: im normalen Betrieb käme er nie an die Reihe
      if (from === 'kaserne' && !w.state.mission && cfg.retreat && builders && army >= 5 && t > 360 && t >= this.nextElite && this.pick.fabrik !== 'bastion' && !b.queue.length && this.aloft('elite') < 1 + Math.floor(army / 16) && w.command(side, { type: 'train', buildingId: b.id, kind: 'elite' }).ok) { tally('elite'); this.nextElite = t + 240; continue; }
      if (from === 'kaserne' && !w.state.mission && cfg.retreat && builders && army >= 6 && t > 400 && t >= this.nextHeld && this.pick.fabrik !== 'bastion' && !b.queue.length && w.command(side, { type: 'train', buildingId: b.id, kind: HELDEN[this.fac] }).ok) { tally(HELDEN[this.fac]); this.nextHeld = t + 200; continue; }
      // Frachtmakler kämpfen nicht: Sie kommen nach eigener Uhr, sonst verliert die Wahl der Truppe Plätze
      if (from === 'kaserne' && this.fac === 'thalvor' && !w.state.mission && cfg.retreat && builders && army >= 5 && t > 330 && t >= this.nextMakler && !b.queue.length && this.aloft('makler') < cfg.ertrag.length * 2 - 2 && w.command(side, { type: 'train', buildingId: b.id, kind: 'makler' }).ok) { tally('makler'); this.nextMakler = t + 75; continue; }
      // Die Bastion kommt nach eigener Uhr: Beim Losen verlor sie fast immer gegen die billigeren Panzer. Wie Elitetrupp und Helden geht sie an den Rücklagen vorbei
      if (from === 'fabrik' && this.fac === 'varnholt' && !w.state.mission && t > cfg.bastion && t >= this.nextBastion && army >= 8 && this.aloft('bastion') < 3 && !w.requirement(side, 'bastion', b)) this.pick.fabrik = 'bastion';
      while (b.queue.length < cfg.queue && army < cfg.army(t) * (from in soll ? 1.3 : 1)) {
        // Trupps sind schnell ausgebildet: sie dürfen den Fahrzeugen nicht alle Plätze wegnehmen
        if (from === 'kaserne' && trupps >= Math.max(1, army * (fabrik ? STYLE[this.fac].trupps : 0.6))) break;
        // Wahl merken (außer sie ist hinfällig, weil das Lagezentrum fiel), sonst gewinnt beim Sparen immer die billigste Einheit
        if (this.pick[from] && w.requirement(side, this.pick[from])) delete this.pick[from];
        // Auf eine Bastion wird gespart, sonst kaufen Kaserne und Schmiede ihr das Salz weg und das Werk steht still
        const spar = (from === 'kaserne' || from === 'schmiede') && army >= 8 && this.pick.fabrik === 'bastion' ? w.price(side, 'bastion') : 0;
        const kind = this.pick[from] ??= this.choose(from, t, army);
        if (p.salt < w.price(side, kind) + (kind === 'bastion' && !w.state.mission ? 0 : reserve) + spar || !w.command(side, { type: 'train', buildingId: b.id, kind }).ok) break;
        delete this.pick[from];
        if (kind === 'bastion') this.nextBastion = t + 240;
        tally(kind);
        if (from in soll) { this.lastWing = t; break; }
      }
    }
  }

  // --- Kampf ---

  private fight(t: number): void {
    const { w, side, cfg } = this;
    const away = new Set<number>();
    for (const a of this.active) for (const id of a.ids) { if (w.ent(id)?.side === side) away.add(id); else a.ids.delete(id); }
    this.active = this.active.filter((a) => a.ids.size > 0);
    const home: Ent[] = [];
    for (const u of w.units) if (u.side === side && u.kind !== 'laster' && u.kind !== 'bauwagen' && !apart(u.kind) && !this.lift?.crew.includes(u.id) && !u.script && !away.has(u.id) && u.id !== this.scout && !this.raid.ids.has(u.id)) home.push(u);

    this.aussen.abziehen(home);
    this.sendScout(t, home);
    this.harass(t, home);

    // Verteidigung: letzter Treffer an der Basis oder Feinde in Sichtweite der Gebäude
    let threat: Vec2 | null = null;
    const crew = this.builders();
    const al = w.alarm[side];
    if (t - al.t < 6 && hypot(al.x - this.home.x, al.z - this.home.z) < 70) threat = al;
    if (!threat) for (const u of w.units) {
      if (u.side === side || !u.armed || isJet(u.kind) || !w.visible(side, u)) continue;
      if (w.buildings.some((b) => b.side === side && b.kind !== 'haus' && hypot(b.x - u.x, b.z - u.z) < 32) || crew.some((b) => hypot(b.x - u.x, b.z - u.z) < 22)) { threat = u; break; }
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

    this.aussen.step(t, home, !threat);

    // Deckung für eine Baustelle abseits der Basis
    const post = this.outpost;
    if (post && t > post.until) this.outpost = null;
    else if (post && !post.sent && !threat && cfg.retreat) {
      post.sent = true;
      const ids = home.filter((u) => u.weapon).sort((a, b) => hypot(a.x - post.at.x, a.z - post.at.z) - hypot(b.x - post.at.x, b.z - post.at.z) || a.id - b.id).slice(0, 4).map((u) => u.id);
      if (ids.length) w.command(side, { type: 'move', ids, to: this.toward(post.at, this.enemy, 7), attackMove: true });
    }

    // Angriffswellen
    if (t >= this.nextWave && !threat) {
      const size = Math.min(cfg.maxWave, (cfg.wave + cfg.grow * this.waves) * this.far);
      let ready = -(this.waves ? cfg.guard : 0);
      for (const u of home) ready += load(u.kind as UnitKind);
      if (ready >= size || (t > this.nextWave + 45 && ready >= Math.max(2, size * 0.5)) || (!w.state.mission && t > this.nextWave + 180 && ready >= Math.max(4, size * (t < 600 ? 0.3 : 0.4)))) {
        const ids: number[] = [];
        // Zieht sich die Partie hin, wirft er mehr in die Waagschale
        let room = cfg.retreat ? Math.max(size, Math.floor(ready * (w.state.mission || t < 1200 ? 0.7 : 0.9))) : size;
        // Hubschrauber gehören in den Angriff, Flakpanzer decken ihn
        const rank = (u: Ent): number => (u.kind === 'heli' ? 0 : u.kind === 'flak' || u.kind === 'flakburg' ? 1 : 2);
        for (const u of cfg.retreat ? [...home].sort((a, b) => rank(a) - rank(b) || a.id - b.id) : home) { if (room <= 0) break; ids.push(u.id); room -= load(u.kind as UnitKind); }
        const target = this.pickTarget(this.home);
        const stage = this.toward(this.home, target, 48 * this.far * this.far);
        w.command(side, { type: 'move', ids, to: stage, attackMove: true });
        this.active.push({ ids: new Set(ids), size: ids.length, stage, since: t, target: null });
        this.waves++;
        this.nextWave = t + cfg.gap;
      }
    }
    for (const a of this.active) this.lead(a, t);
  }

  /** Thalvor schickt Geleitwagen zu den Förderlastern des Gegners und zieht sie zurück, sobald es eng wird */
  private harass(t: number, home: Ent[]): void {
    const { w, side, cfg, raid } = this;
    const gang = [...raid.ids].map((id) => w.ent(id)).filter((u): u is Ent => u !== undefined && !u.dead && u.side === side);
    if (!gang.length) {
      raid.ids.clear();
      const fast = home.filter((u) => u.kind === 'geleit' || u.kind === 'krad').slice(0, cfg.retreat ? 5 : 2);
      if (t < this.nextRaid || fast.length < (cfg.retreat ? 3 : 2)) return;
      for (const u of fast) { raid.ids.add(u.id); home.splice(home.indexOf(u), 1); }
      raid.size = fast.length; raid.since = t;
      // außen herum: quer zur Hauptachse liegt eine Kartenecke, dort stehen selten Türme
      raid.via = this.rng() < 0.5 ? { x: 28, z: 28 } : { x: this.w.size - 28, z: this.w.size - 28 };
      w.command(side, { type: 'move', ids: [...raid.ids], to: raid.via });
      return;
    }
    const mid = { x: gang.reduce((n, u) => n + u.x, 0) / gang.length, z: gang.reduce((n, u) => n + u.z, 0) / gang.length }, ids = gang.map((u) => u.id);
    let danger = this.visibleFoes(mid, 26);
    for (const b of w.buildings) if (b.side !== side && b.weapon && !b.jammed && hypot(b.x - mid.x, b.z - mid.z) < 24 && w.visible(side, b)) danger += BUILDINGS.turm.cost;
    if (gang.length * 2 <= raid.size || t - raid.since > 90 || danger > gang.length * UNITS.geleit.cost * (raid.via ? 1.2 : 2)) {
      raid.ids.clear();
      this.nextRaid = t + (cfg.retreat ? 60 : 180);
      w.command(side, { type: 'move', ids, to: this.front });
      return;
    }
    if (raid.via) {
      if (hypot(mid.x - raid.via.x, mid.z - raid.via.z) > 12 && !gang.every((u) => w.isIdle(u))) return;
      raid.via = null;
      w.command(side, { type: 'move', ids, to: this.raidSpot(t) });
      return;
    }
    let best: Ent | null = null, bd = 40;
    for (const u of w.units) if (u.side !== side && u.kind === 'laster' && !u.dead && w.visible(side, u)) { const d = hypot(u.x - mid.x, u.z - mid.z); if (d < bd) { bd = d; best = u; } }
    if (best) { if (gang.some((u) => u.targetId === null || w.ent(u.targetId)?.kind !== 'laster')) w.command(side, { type: 'attack', ids, targetId: best.id }); }
    else if (gang.every((u) => w.isIdle(u))) w.command(side, { type: 'move', ids, to: this.raidSpot(t) });
  }

  /** Letzter gesehener Förderlaster, sonst das Salzfeld hinter der gegnerischen Basis: die Karte ist spiegelgleich */
  private raidSpot(t: number): Vec2 {
    const { w, home } = this;
    if (this.prey && t - this.prey.t < 90) return { x: this.prey.x, z: this.prey.z };
    let best: Vec2 = home, bd = Infinity;
    for (const s of w.salts()) { const d = hypot(s.x - home.x, s.z - home.z); if (d < bd) { bd = d; best = s; } }
    return { x: this.w.size - best.x, z: this.w.size - best.z };
  }

  /** Makler verdienen im Lagezentrum oder zu Hause, die Agentin stiehlt, der Sprengmeister geht an Gebäude */
  private besondere(): void {
    const { w, side } = this;
    if (w.state.mission) return;
    const now = w.state.time, near = (a: Vec2, b: Vec2): number => hypot(a.x - b.x, a.z - b.z);
    for (const u of w.units) {
      if (u.side !== side || u.dead || u.script) continue;
      if (u.kind === 'makler' && w.isIdle(u)) {
        const l = w.buildings.find((b) => b.side === side && b.kind === 'lage' && b.progress >= 1 && !b.dead && b.aboard < b.seats && !w.qualmt(b.id));
        if (l && w.command(side, { type: 'enter', ids: [u.id], targetId: l.id }).ok) continue;
        const back = this.toward(this.home, this.enemy, -7);
        if (near(u, back) > 14) w.command(side, { type: 'move', ids: [u.id], to: back });
      } else if (u.kind === 'sprengmeister' && u.kniff <= now && u.state !== 'capture' && !(u.targetId !== null && w.ent(u.targetId)?.isBuilding && u.state === 'attack' && !u.chasing)) {
        let best: Ent | undefined, bs = 24;
        for (const b of w.buildings) {
          if (b.side === side || b.dead || b.kind === 'haus' || b.kind === 'minen' || !w.visible(side, b)) continue;
          const s = near(u, b) - (b.weapon ? 6 : 0);
          if (s < bs) { bs = s; best = b; }
        }
        if (best) w.command(side, { type: 'attack', ids: [u.id], targetId: best.id });
      } else if (u.kind === 'agentin' && w.isIdle(u)) {
        if (u.kniff > now) { if (near(u, this.home) > 40) w.command(side, { type: 'move', ids: [u.id], to: this.front }); continue; }
        let best = -1, bs = Infinity;
        for (const [id, k] of this.known) {
          if (k.kind !== 'salzwerk' && !isErtrag(k.kind as BuildingKind)) continue;
          if (near(k, u) < bs) { bs = near(k, u); best = id; }
        }
        if (best >= 0) w.command(side, { type: 'capture', ids: [u.id], targetId: best });
      }
    }
  }

  private nextGuard = 60;
  /** Ein paar Trupps besetzen die Zentrale: sie schießen aus der Deckung und niemand kann sie übernehmen */
  private garrison(t: number): void {
    const { w, side, cfg } = this;
    if (!cfg.retreat || w.state.mission || t < this.nextGuard) return;
    this.nextGuard = t + 20;
    const bunker = w.buildings.find((b) => b.side === side && b.kind === 'bunker' && b.progress >= 1 && !b.dead && b.aboard < 2);
    const hq = bunker ?? w.buildings.find((b) => b.side === side && b.kind === 'kommando' && b.progress >= 1 && !b.dead);
    if (!hq || (!bunker && (hq.aboard >= (cfg.tech.max > 3 ? 2 : 1) || this.count('lage') < 1))) return;
    const u = w.units.find((o) => o.side === side && (o.kind === 'schuetzen' || o.kind === 'raketen') && !o.script && !o.dead && w.isIdle(o) && hypot(o.x - hq.x, o.z - hq.z) < 40);
    if (u) w.command(side, { type: 'enter', ids: [u.id], targetId: hq.id });
  }

  /** Pioniere, die mit einer Welle mitlaufen, übernehmen Gebäude, sobald dort niemand mehr kämpft */
  private seize(): void {
    const { w, side } = this;
    if (w.state.mission) return;
    this.kapern();
    for (const u of w.units) {
      if (u.side !== side || u.kind !== 'pioniere' || u.script || u.dead || u.state === 'capture') continue;
      let best: Ent | null = null, bd = 30;
      for (const b of w.buildings) {
        if (b.side === side || b.dead || b.progress < 1 || b.kind === 'turm' || b.kind === 'haus' || !w.visible(side, b)) continue;
        const d = hypot(b.x - u.x, b.z - u.z);
        if (d < bd && !this.risky(b)) { bd = d; best = b; }
      }
      if (best) w.command(side, { type: 'capture', ids: [u.id], targetId: best.id });
    }
  }

  /** Pioniere und Elitetrupps greifen sich angeschlagene Fahrzeuge in ihrer Nähe, wenn sich der Tausch lohnt */
  private kapern(): void {
    const { w, side } = this, vergeben = new Set<number>();
    for (const u of w.units) if (u.side === side && u.state === 'capture' && u.targetId !== null) vergeben.add(u.targetId);
    for (const u of w.units) {
      if (u.side !== side || (u.kind !== 'pioniere' && u.kind !== 'elite') || u.script || u.dead || u.state === 'capture' || u.state === 'enter') continue;
      const wert = UNITS[u.kind].cost * (u.hp / u.maxHp) * (u.kind === 'elite' ? 0.55 : 1);
      let best: Ent | null = null, bd = u.kind === 'elite' ? 20 : 14;
      for (const o of w.units) {
        if (o.side === side || o.dead || o.trupp || o.air || vergeben.has(o.id) || UNITS[o.kind as UnitKind].cost < wert || w.kaperSperre(o) || !w.visible(side, o)) continue;
        const d = hypot(o.x - u.x, o.z - u.z);
        if (d < bd) { bd = d; best = o; }
      }
      if (best && w.command(side, { type: 'capture', ids: [u.id], targetId: best.id }).ok) vergeben.add(best.id);
    }
  }

  /** Freie Pioniere schlachten Wracks aus, wenn kein Gegner daneben steht */
  private recover(): void {
    const { w, side } = this;
    if (!FACTIONS[this.fac].salvage || !w.state.wrecks.size) return;
    const taken = new Set<number>();
    for (const u of w.units) if (u.side === side && u.state === 'salvage' && u.wreckId !== null) taken.add(u.wreckId);
    const near = (a: Vec2, b: Vec2): number => hypot(a.x - b.x, a.z - b.z);
    for (const u of w.units) {
      if (u.side !== side || u.kind !== 'pioniere' || u.script || u.dead || u.state === 'salvage' || u.state === 'repair' || u.state === 'capture') continue;
      // wer in der Basis steht, fährt weiter hinaus als wer mit einer Welle marschiert
      const range = near(u, this.home) < 45 ? 60 : 16;
      let best: number | null = null, bs = Infinity;
      for (const k of w.state.wrecks.values()) {
        const d = near(k, u), s = d - k.salt * 0.1;
        if (d > range || s >= bs || taken.has(k.id) || w.tileSeen(side, k.x, k.z) !== 2 || this.risky(k)) continue;
        bs = s; best = k.id;
      }
      if (best !== null && w.command(side, { type: 'salvage', ids: [u.id], wreckId: best }).ok) taken.add(best);
    }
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
      if (waiting > us.length * 0.25 && t - a.since < 32 * this.far * this.far) return;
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
    const there = a.target && hypot(mid.x - a.target.x, mid.z - a.target.z) < 12;
    if (!a.target || idle.length > us.length * 0.6 || there) {
      const target = this.pickTarget(mid);
      const ids = (a.target && !there ? idle : us.filter((u) => u.targetId === null)).map((u) => u.id);
      a.target = target;
      if (ids.length) w.command(side, { type: 'move', ids, to: target, attackMove: true });
    }
  }

  // --- Kommandofähigkeiten ---

  /** Generalspunkte ausgeben: der erste Wunsch, der gerade geht. Auf der leichten Stufe bleibt die Hälfte liegen. */
  private punkte(): void {
    const { w, side } = this, p = w.state.players[side];
    if (!p.punkte || (!this.cfg.retreat && p.punkte + Object.keys(p.vorteile).length * 2 < p.rang)) return;
    const f = this.fac, chef = w.state.chefs[side], eigen = vorteileVon(f, chef).filter((v) => VORTEILE[v].chef), hoch = p.rang >= 5 ? 0 : 1;
    // Für einen Vorteil des höchsten Rangs wird nicht gespart: bis dahin vergeht zu viel Zeit
    const liste = [...eigen, ...WUNSCH[f].slice(hoch)];
    // erst von jedem eine Stufe, dann ausbauen
    for (const id of [...liste.filter((v) => !p.vorteile[v]), ...liste]) if (!vorteilSperre(p, f, chef, id) && w.command(side, { type: 'vorteil', id }).ok) return;
  }

  private powers(t: number): void {
    const { w, side, cfg } = this, p = w.state.players[side];
    this.punkte();
    if (cfg.retreat) { this.dodge(); this.brace(); }
    this.hoard = 0;
    // Die Superwaffe wartet nicht auf die Pause zwischen den Fähigkeiten
    const id = this.superId(), shot = p.powers.find((o) => o.id === id);
    if (shot && !shot.locked && !shot.paused && shot.ready <= 0) {
      const at = this.bullseye(id);
      // Gleich danach rückt die nächste Welle in die Lücke
      if (at && w.command(side, { type: 'power', power: id, at }).ok) this.nextWave = Math.min(this.nextWave, t + 10);
    }
    if (t < this.nextPower) return;
    for (const o of p.powers) {
      if (o.locked || o.ready > 0 || isSuper(o.id)) continue;
      const at = this.occasion(o.id, t);
      if (!at) continue;
      if (p.salt < powerPreis(p.vorteile, o.id, POWERS[o.id].cost)) { this.hoard = POWERS[o.id].cost; continue; }
      if (!w.command(side, { type: 'power', power: o.id, at }).ok) continue;
      this.nextPower = t + cfg.power;
      return;
    }
  }

  /** Wo sich die Fähigkeit gerade lohnt, sonst null. Fähigkeiten ohne Ziel liefern die eigene Basis. */
  private occasion(power: PowerId, t: number): Vec2 | null {
    const { w, side } = this, r = POWERS[power].r;
    const mine = w.units.filter((u) => u.side === side && !u.dead), marching = this.active.filter((a) => !a.stage);
    /** bester Mittelpunkt unter den Kandidaten; worth bewertet, was im Gebiet liegt */
    const best = <T extends Vec2>(spots: readonly T[], least: number, worth: (at: T) => number): Vec2 | null => {
      let top: Vec2 | null = null, v = least;
      for (const s of spots) { const n = worth(s); if (n >= v) { v = n; top = { x: s.x, z: s.z }; } }
      return top;
    };
    const near = (a: Vec2, b: Vec2, d: number): boolean => hypot(a.x - b.x, a.z - b.z) <= d;
    switch (power) {
      case 'aufklaerung': {
        // vor dem Angriff das Ziel für die Haubitzen aufdecken oder verborgene Schützen suchen
        for (const a of marching) if (a.target && mine.some((u) => u.kind === 'haubitze' && a.ids.has(u.id)) && w.tileSeen(side, a.target.x, a.target.z) !== 2 && mine.some((u) => a.ids.has(u.id) && near(u, a.target!, 45))) return a.target;
        const al = w.alarm[side];
        return t - al.t < 3 && !this.visibleFoes(al, 30) ? this.toward(al, this.enemy, 14) : null;
      }
      case 'versorgung': {
        const hurt = mine.filter((u) => u.hp < u.maxHp * 0.8);
        return best(hurt, 400, (at) => hurt.reduce((n, u) => n + (near(u, at, r - 1) ? Math.min(u.maxHp - u.hp, 200) : 0), 0));
      }
      case 'trommelfeuer': {
        const foes = [...w.units, ...w.buildings].filter((e) => e.side !== side && !e.dead && !e.air && w.visible(side, e));
        return best(foes, 650, (at) => {
          let n = 0;
          for (const e of foes) if (near(e, at, r - 1)) n += e.isBuilding ? (e.weapon ? 350 : e.kind === 'haus' ? 250 : 150) : UNITS[e.kind as UnitKind].cost * (e.walking ? 0.3 : 1);
          for (const u of mine) if (near(u, at, r + 2)) n -= UNITS[u.kind as UnitKind].cost;
          return n;
        });
      }
      case 'bergung': {
        const ks = [...w.state.wrecks.values()].filter((k) => w.tileSeen(side, k.x, k.z) === 2);
        return best(ks, 220, (at) => ks.reduce((n, k) => n + (near(k, at, r) ? k.salt : 0), 0));
      }
      case 'konvoi': return w.crew(side) + CONVOY.length <= w.state.players[side].unitCap ? this.home : null;
      case 'funkstoerung': {
        const foes = w.buildings.filter((b) => b.side !== side && b.kind !== 'haus' && !b.dead && b.progress >= 1 && !b.jammed && w.visible(side, b));
        return best(foes, 2, (at) => {
          if (mine.filter((u) => u.weapon && near(u, at, 30)).length < 3) return 0;
          return foes.reduce((n, b) => n + (near(b, at, r) ? (b.weapon ? 2 : b.queue.length ? 1 : 0) : 0), 0);
        });
      }
      case 'absetzung': case 'ausbruch': {
        // hinter die Front, wo kaum jemand steht: ein teures Gebäude ohne Turm daneben
        const foes = [...this.known.values()].filter((k) => k.kind !== 'turm' && k.kind !== 'minen');
        if (w.crew(side) + 5 > w.state.players[side].unitCap || !marching.length) return null;
        const still = best(foes, 200, (at) => BUILDINGS[at.kind as BuildingKind].cost - [...this.known.values()].reduce((n, k) => n + (k.kind === 'turm' && near(k, at, 16) ? 500 : 0), 0) - w.units.reduce((n, u) => n + (u.side !== side && !u.dead && u.weapon && near(u, at, 16) && w.visible(side, u) ? 150 : 0), 0));
        if (still) return still;
        // sonst verstärken sie die Welle, die gerade am Ziel kämpft
        const front = marching.find((a) => a.target && mine.filter((u) => a.ids.has(u.id) && near(u, a.target!, 26)).length >= 3);
        return front?.target ?? null;
      }
      case 'minensperre': {
        const al = w.alarm[side];
        return t - al.t < 6 ? this.toward(this.home, al, Math.max(hypot(al.x - this.home.x, al.z - this.home.z) - 4, 0)) : null;
      }
      case 'grubengas': case 'tiefflug': case 'kurzschluss': {
        const foes = [...w.units, ...w.buildings].filter((e) => e.side !== side && !e.dead && !e.air && e.kind !== 'haus' && w.visible(side, e)), gas = power === 'grubengas', kurz = power === 'kurzschluss';
        const wert = (e: (typeof foes)[number]): number => (gas ? (e.trupp ? UNITS[e.kind as UnitKind].cost : 0) : kurz ? (e.trupp ? 0 : e.isBuilding ? (e.weapon ? 350 : 60) : UNITS[e.kind as UnitKind].cost) : e.isBuilding ? (e.weapon ? 200 : 80) : UNITS[e.kind as UnitKind].cost * (e.walking ? 0.4 : 1));
        return best(foes, gas ? 380 : kurz ? 1100 : 520, (at) => {
          let n = 0;
          for (const e of foes) if (near(e, at, r - 1)) n += wert(e);
          for (const u of mine) if (near(u, at, r + 1) && (gas ? u.trupp : !kurz || !u.trupp)) n -= UNITS[u.kind as UnitKind].cost;
          return n;
        });
      }
      // Superwaffen: siehe bullseye
      case 'steinschlag': case 'grubenbruch': case 'frachtschwarm': return null;
    }
  }

  /** Lohnendster Punkt für die eigene Superwaffe: bekannte Gebäude und sichtbare Truppen, eigene Leute zählen dagegen */
  private bullseye(power: SuperId): Vec2 | null {
    const { w, side } = this, r = POWERS[power].r, from = w.owns(side, POWERS[power].site!);
    if (!from) return null;
    const goals: { x: number; z: number; v: number }[] = [];
    for (const [id, k] of this.known) { const b = w.ent(id); goals.push({ x: k.x, z: k.z, v: BUILDINGS[k.kind as BuildingKind].cost * (b?.kind === 'turm' ? 1.3 : 1) }); }
    for (const u of w.units) {
      if (u.dead || u.air) continue;
      const cost = UNITS[u.kind as UnitKind].cost;
      if (u.side === side) { if (power !== 'frachtschwarm') goals.push({ x: u.x, z: u.z, v: -cost }); }
      else if (w.visible(side, u)) goals.push({ x: u.x, z: u.z, v: cost * (u.walking ? 0.15 : 0.5) });
    }
    let best: Vec2 | null = null, top = 900;
    for (const at of this.known.values()) {
      const heading = atan2(at.x - from.x, at.z - from.z);
      let n = 0;
      for (const g of goals) {
        if (power === 'steinschlag') { const c = laneCoords(at.x, at.z, heading, g); if (Math.abs(c.along) < LANE && Math.abs(c.across) < LANE_HALF) n += g.v; }
        else if (hypot(g.x - at.x, g.z - at.z) < r) n += g.v;
      }
      if (n > top) { top = n; best = { x: at.x, z: at.z }; }
    }
    return best;
  }

  /** Vor angekündigten Superwaffen räumen Truppen das Gebiet, Pioniere und Flakpanzer rücken ein, wo sie helfen */
  private brace(): void {
    const { w, side } = this;
    for (const z of w.state.zones) {
      if (!z.strike || w.state.time > z.from + 4) continue;
      const foe = z.side !== side, lane = z.power === 'steinschlag', help: UnitKind | null = !foe ? null : z.power === 'grubenbruch' ? 'pioniere' : z.power === 'frachtschwarm' ? 'flak' : null;
      if (help) {
        const crew = w.units.filter((u) => u.side === side && u.kind === help && !u.script && !u.dead && u.state !== 'capture' && hypot(u.x - z.x, u.z - z.z) < 70);
        const late = crew.filter((u) => hypot(u.x - z.x, u.z - z.z) > z.r - 2 && !(u.goal && hypot(u.goal.x - z.x, u.goal.z - z.z) < z.r));
        if (late.length) w.command(side, { type: 'move', ids: late.slice(0, 4).map((u) => u.id), to: { x: z.x, z: z.z } });
      }
      // Drohnen suchen sich ihre Ziele selbst, weglaufen lohnt nicht
      if (z.power === 'frachtschwarm') continue;
      for (const u of w.units) {
        if (u.side !== side || u.script || u.dead || u.air || u.kind === help || u.host) continue;
        const inside = (p: Vec2, pad: number): boolean => {
          if (!lane) return hypot(p.x - z.x, p.z - z.z) < z.r + pad;
          const c = laneCoords(z.x, z.z, z.strike!.heading, p);
          return Math.abs(c.along) < LANE + pad && Math.abs(c.across) < LANE_HALF + pad;
        };
        if (!inside(u, 1.5) || (u.goal && !inside(u.goal, 1.5))) continue;
        let to: Vec2;
        if (lane) {
          const h = z.strike!.heading, c = laneCoords(z.x, z.z, h, u), k = (c.across < 0 ? -1 : 1) * (LANE_HALF + 5) - c.across;
          to = { x: u.x + cos(h) * k, z: u.z - sin(h) * k };
        } else {
          const d = hypot(u.x - z.x, u.z - z.z), k = (z.r + 6) / (d || 1);
          to = d ? { x: z.x + (u.x - z.x) * k, z: z.z + (u.z - z.z) * k } : this.home;
        }
        w.command(side, { type: 'move', ids: [u.id], to });
      }
    }
  }

  /** Angekündigtem Trommelfeuer ausweichen */
  private dodge(): void {
    const { w, side } = this;
    for (const z of w.state.zones) {
      if (z.power !== 'trommelfeuer' && z.power !== 'tiefflug' && z.power !== 'grubengas' && !(z.power === 'kurzschluss' && w.state.time < z.from)) continue;
      for (const u of w.units) {
        const d = hypot(u.x - z.x, u.z - z.z);
        if (u.side !== side || u.script || u.air || (z.power === 'grubengas' && !u.trupp) || (z.power === 'kurzschluss' && u.trupp) || d > z.r + 1 || (u.goal && hypot(u.goal.x - z.x, u.goal.z - z.z) > z.r + 2)) continue;
        const k = (z.r + 6) / (d || 1);
        w.command(side, { type: 'move', ids: [u.id], to: d ? { x: z.x + (u.x - z.x) * k, z: z.z + (u.z - z.z) * k } : this.home });
      }
    }
  }

  /** Bekanntes Gebäude in der Nähe, sonst Startpunkt des Menschen, sonst die am längsten unbeobachtete Gegend */
  private pickTarget(from: Vec2): Vec2 {
    let best: Vec2 | null = null, bs = Infinity;
    for (const k of this.known.values()) {
      const s = hypot(k.x - from.x, k.z - from.z) + (k.kind === 'turm' ? 12 : k.kind === 'haus' ? 40 : 0) - (isSonderbau(k.kind as BuildingKind) ? 40 : 0);
      if (s < bs) { bs = s; best = { x: k.x, z: k.z }; }
    }
    if (best) return best;
    const { w, side } = this;
    if (w.tileSeen(side, this.enemy.x, this.enemy.z) !== 2 && this.seenAt(this.enemy) < w.state.time - 60) return this.enemy;
    let cell = 0;
    for (let i = 0; i < this.seen.length; i++) {
      const x = (i % this.k) * 16 + 8, z = Math.floor(i / this.k) * 16 + 8;
      if (x > this.w.size - 4 || z > this.w.size - 4 || w.state.map.blocked[Math.floor(z / TILE) * this.w.n + Math.floor(x / TILE)]) continue;
      const s = this.seen[i]! + hypot(x - this.enemy.x, z - this.enemy.z) * 1.5;
      if (s < bs) { bs = s; cell = i; }
    }
    return { x: (cell % this.k) * 16 + 8, z: Math.floor(cell / this.k) * 16 + 8 };
  }
  private seenAt(p: Vec2): number { return this.seen[Math.min(Math.floor(p.z / 16), this.k - 1) * this.k + Math.min(Math.floor(p.x / 16), this.k - 1)]!; }

  private sendScout(t: number, home: Ent[]): void {
    const { w, side } = this, s = w.ent(this.scout);
    if (!s || s.side !== side) {
      this.scout = -1;
      if (t < this.nextScout) return;
      // Spähwagen oder, wer keine hat, die schnellste billige Einheit
      let i = -1;
      home.forEach((u, k) => { if (u.weapon && UNITS[u.kind as UnitKind].cost <= 250 && (i < 0 || u.speed > home[i]!.speed)) i = k; });
      if (i < 0) return;
      this.scout = home[i]!.id;
      home.splice(i, 1);
      this.nextScout = t + 170;
      return;
    }
    if (!w.isIdle(s)) return;
    // Salzfelder und unbekannte Zellen abfahren, die Menschenbasis nur am Rand streifen
    let cell = -1, bs = Infinity;
    for (let i = 0; i < this.seen.length; i++) {
      const x = (i % this.k) * 16 + 8, z = Math.floor(i / this.k) * 16 + 8;
      const dE = hypot(x - this.enemy.x, z - this.enemy.z);
      if (dE < 62 || w.state.map.blocked[Math.floor(z / TILE) * this.w.n + Math.floor(x / TILE)]) continue;
      const v = this.seen[i]! + hypot(x - s.x, z - s.z) * 0.8;
      if (v < bs) { bs = v; cell = i; }
    }
    if (cell >= 0) w.command(side, { type: 'move', ids: [s.id], to: { x: (cell % this.k) * 16 + 8, z: Math.floor(cell / this.k) * 16 + 8 } });
  }
}
