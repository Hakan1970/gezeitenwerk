import { powerPreis, powerUmkreis, vorteilBoost, vorteilPreis, vorteilSperre } from '../shared/vorteile';
import { AUSBAU, BUILDINGS, KAPER_HP, KAPER_ZEIT, kaperbar, FACTIONS, POWERS, TECH_COST, UNITS, boostOf, SEATS, buildsKind, costOf, defOf, isSuper, isUnitKind, liftOf, isJet, isSonderbau, madeAt, unitsOf, type Werk } from '../shared/data';
import { missionById } from '../campaign/missions';
import { heightAt, tileIndex } from '../shared/terrain';
import type { AufsatzId, Funk, BuildingKind, Command, Entity, FactionId, House, Kind, PowerId, ResourcePoint, SaltNode, Side, TechId, VorteilId, UIContext, UnitKind, Vec2, Wreck } from '../shared/types';
import type { Cam } from './camera';
import { clamp, mmss, vibrate } from './dom';
import { bekannt } from './umwelt';

import { hoch, TOP } from '../render/massstab';
import { gegner, ich } from '../shared/seite';
export type Mode = 'normal' | 'attack' | 'rally' | 'repair' | 'enter';
export interface Pick { own: Entity | null; ownB: Entity | null; enemy: Entity | null; salt: SaltNode | null; wreck: Wreck | null; /** Haus ohne Besatzung, auch zerschossen */ house: House | null }
export type Notify = (text: string, kind?: 'info' | 'warn' | 'alarm', at?: Vec2) => void;

/** Ein Transport-Lkw kämpft mit, sobald Trupps auf der Ladefläche sind */
export const armed = (e: Entity): boolean => !!UNITS[e.kind as UnitKind]?.weapon || (e.kind === 'lkw' && e.aboard > 0);
export const foot = (e: Entity): boolean => !e.isBuilding && UNITS[e.kind as UnitKind].armor === 'trupp';
export const mender = (e: Entity): boolean => !!UNITS[e.kind as UnitKind]?.repair;
/** übernimmt schwer beschädigte Fahrzeuge */
export const kaperer = (e: Entity): boolean => e.kind in KAPER_ZEIT || e.kind === 'agentin';
/** legt auch heile Fahrzeuge lahm */
const agentin = (e: Entity): boolean => e.kind === 'agentin';
/** Kann diese Besatzung das Fahrzeug übernehmen und besser machen? Wie umsteigen() in der Simulation. */
const steigtUm = (u: Entity, t: Entity): boolean => u.kind === 'besatzung' && !t.isBuilding && !foot(t) && !!UNITS[t.kind as UnitKind].weapon && t.kind !== 'sprenger' && t.rank < u.rank && !(t.alt && isJet(t.kind));
/** erobern Gebäude: Pioniere aus der Nähe, die Agentin aus der Ferne. Bergen und an Missionsorten arbeiten können nur Pioniere. */
export const eroberer = (e: Entity): boolean => e.kind === 'pioniere' || e.kind === 'agentin';
export const pionier = (e: Entity): boolean => e.kind === 'pioniere';
export const damaged = (e: Entity): boolean => e.side === ich && e.kind !== 'haus' && e.progress >= 1 && e.hp < e.maxHp - 0.5;
/** Baufahrzeug */
export const builder = (e: Entity): boolean => !!UNITS[e.kind as UnitKind]?.builder;
/** Unbewaffnete Begleiter: Pioniere und Störwagen. Sie greifen nie an, laufen aber mit. */
export const support = (e: Entity): boolean => !e.isBuilding && !armed(e) && e.kind !== 'laster' && !builder(e);
/** Abstand der Begleiter beim gezielten Angriff; Störwagen müssen so nah heran, dass ihr Feld wirkt */
const ESCORT = 18;
const escortAt = (e: Entity): number => { const j = UNITS[e.kind as UnitKind].jam; return j ? j - 3 : ESCORT; };
/** Farbe der Zielvorschau */
const AIM_COLOR: Partial<Record<PowerId, string>> = { aufklaerung: '#6bcfba', absetzung: '#5cf0d8', minensperre: '#ffc83c', ausbruch: '#ff9440', grubengas: '#a4f03c', tiefflug: '#d58cff', kurzschluss: '#7cc0ff', versorgung: '#9fdc8c', trommelfeuer: '#ff7a57', bergung: '#d9a066', funkstoerung: '#f0b549', steinschlag: '#ff9d3c', grubenbruch: '#ff7a3c', frachtschwarm: '#d58cff' };
export interface Aim { x: number; z: number; r: number; color: string; heading?: number }
type Held = { kind: BuildingKind; x: number; z: number; ok: boolean; dir: number };

/** Auswahl, Befehle und Bauplatz. Kennt kein HUD, nur Rückrufe. */
export class Controller {
  readonly selected = new Set<number>();
  readonly view: { selected: ReadonlySet<number>; hoverId: number | null; ghost: Held | null; aim: Aim | null };
  /** Fähigkeit, für die gerade ein Zielgebiet gewählt wird */
  aiming: PowerId | null = null;
  mode: Mode = 'normal';
  /** Schalter auf dem Handy bleibt an, Taste A gilt einmal */
  sticky = false;
  touch = matchMedia('(pointer: coarse)').matches;
  ghostReason = '';
  lastAlert: Vec2 | null = null;
  notify: Notify = () => {};
  /** Auswahl/Modus geändert: HUD sofort auffrischen */
  changed: () => void = () => {};
  did = { harvest: false, attack: false, power: false, trained: new Set<UnitKind>() };
  private groups = new Map<number, number[]>();
  private lastGroup = { n: -1, t: 0 };
  private idleAt = 0;
  private crewAt = 0;
  private plans: { kind: BuildingKind; x: number; z: number }[] = [];

  constructor(readonly ctx: UIContext, readonly cam: Cam) {
    this.view = { selected: this.selected, hoverId: null, ghost: null, aim: null };
  }
  get state() { return this.ctx.game.state; }
  get faction(): FactionId { return this.state.factions[ich]; }
  /** Preis für das eigene Volk */
  cost(k: Kind): number { return isUnitKind(k) ? costOf(this.faction, k, this.state.players[ich].rabatt, this.state.chefs[ich], vorteilPreis(this.state.players[ich].vorteile, k)) : BUILDINGS[k].cost; }
  /** Einheiten, die es in dieser Partie geben kann: erst die des Volks, in Missionen dahinter nur dort erlaubte */
  roster(): UnitKind[] {
    const own = this.ownUnits(), m = this.state.mission;
    if (m) return [...own, ...m.allowed.units.filter(k => !own.includes(k))];
    // erobert: Kasernen und Werke bilden weiter die Einheiten ihres alten Volks aus
    const more = (Object.keys(UNITS) as UnitKind[]).filter(k => !own.includes(k) && this.foreign(k));
    return more.length ? [...own, ...more] : own;
  }

  /** Einheiten des eigenen Volks unter dem gewählten Kommandanten */
  ownUnits(): UnitKind[] { return unitsOf(this.faction, this.state.chefs[ich]); }
  /** Einheiten, die ein Gebäude dieses Volks beherrscht; ein erobertes kennt weiter die seines alten Kommandanten */
  private unitsAt(f: FactionId): UnitKind[] { return unitsOf(f, this.state.chefs[this.state.factions.indexOf(f)] ?? null); }
  /** Das Gebäude, das diese Einheit hier baut: eines, das schon steht, sonst das erste, das man errichten darf */
  workOf(k: UnitKind): Werk {
    const all: Werk[] = [UNITS[k].from, ...(UNITS[k].auch ?? [])];
    for (const s of ['fertig', 'im Bau'] as const) { const b = all.find(w => this.standing(w) === s); if (b) return b; }
    return all.find(w => w === 'kommando' || this.mayBuild(w)) ?? all[0]!;
  }

  /** Gibt es ein erobertes Gebäude, das diese fremde Einheit ausbildet? */
  private foreign(k: UnitKind): boolean {
    for (const e of this.state.entities.values()) if (e.side === ich && e.volk && e.volk !== this.faction && madeAt(k, e.kind) && this.unitsAt(e.volk).includes(k)) return true;
    return false;
  }

  // ---- Lesen -------------------------------------------------------------
  seen(e: Entity): boolean {
    if (e.side === ich) return true;
    if (e.hidden) return false;
    const f = this.state.fog[tileIndex(this.state.map, e.x, e.z)]!;
    // Ob jemand in einem Haus steckt, sieht man nur, solange es in Sicht ist
    return e.isBuilding && e.kind !== 'haus' ? f >= 1 : f === 2;
  }
  // ---- Rohstoffpunkte ------------------------------------------------------
  private owners = new Map<number, Side | null>();
  private pointAt = 0;
  /** Besitzer eines Punkts, soweit der Spieler ihn kennt */
  owner(p: ResourcePoint): Side | null { return this.owners.get(p.id) ?? null; }
  /** Kenntnis über die Punkte auffrischen; liefert eigene, die gerade verloren gingen */
  scout(): ResourcePoint[] {
    const { map, fog, points } = this.state, lost: ResourcePoint[] = [];
    for (const p of points) {
      const had = this.owner(p), now = bekannt(had, p, fog[tileIndex(map, p.x, p.z)] === 2);
      if (now === had) continue;
      this.owners.set(p.id, now); if (had === ich) lost.push(p);
    }
    return lost;
  }
  nextPoint(): void { const l = this.state.points, p = l[this.pointAt++ % l.length]; if (p) { this.ctx.sound.ui('click'); this.cam.goTo(p); } }
  list(): Entity[] {
    const out: Entity[] = [];
    for (const id of this.selected) { const e = this.state.entities.get(id); if (e) out.push(e); }
    return out;
  }
  units(): Entity[] { return this.list().filter(e => e.side === ich && !e.isBuilding); }
  /** gewählte eigene Gebäude; mehrere sind immer von derselben Art und fertig, siehe select() */
  buildings(): Entity[] { const l = this.list(); return l.every(e => e.side === ich && e.isBuilding) ? l : []; }
  /** das gewählte Gebäude, bei einer Gruppe das erste */
  building(): Entity | null { return this.buildings()[0] ?? null; }
  producer(): Entity | null { const b = this.building(); return b && b.progress >= 1 && this.trainables(b).length ? b : null; }
  own(f: (e: Entity) => boolean): Entity[] { const o: Entity[] = []; for (const e of this.state.entities.values()) if (e.side === ich && f(e)) o.push(e); return o; }
  project(e: { x: number; z: number; radius?: number; kind?: Kind; alt?: number }): { x: number; y: number; r: number; visible: boolean } {
    const y = heightAt(this.state.map, e.x, e.z) + liftOf(e), r = e.radius ?? 1.6, R = this.ctx.renderer;
    const p = R.worldToScreen(e.x, y + r * 0.6, e.z), q = R.worldToScreen(e.x + r, y + r * 0.6, e.z), q2 = R.worldToScreen(e.x, y + r * 0.6, e.z + r);
    return { x: p.x, y: p.y, r: Math.max(Math.hypot(q.x - p.x, q.y - p.y), Math.hypot(q2.x - p.x, q2.y - p.y)), visible: p.visible };
  }

  /** Bildpunkt knapp über dem Dach, für Zeichen über Gebäuden */
  dach(e: Entity): { x: number; y: number; visible: boolean } { return this.ctx.renderer.worldToScreen(e.x, heightAt(this.state.map, e.x, e.z) + TOP[e.kind] * hoch(e.kind), e.z); }

  pick(sx: number, sy: number, minR: number): Pick {
    const res: Pick = { own: null, ownB: null, enemy: null, salt: null, wreck: null, house: null };
    let bo = 1, bb = 1, be = 1, bs = 1, bw = 1, bh = 1;
    let zuB = Infinity, zuE = Infinity, daneben = false; // Abstand zu Gebäude und Einheit; Einheit nur dank des Fingerspielraums getroffen
    for (const e of this.state.entities.values()) {
      if (!this.seen(e)) continue;
      const p = this.project(e);
      if (!p.visible) continue;
      // Bereits gewählte Einheiten enger fassen, damit kurze Wege daneben möglich bleiben
      const min = e.side === ich && this.selected.has(e.id) ? minR * 0.6 : minR;
      const weg = Math.hypot(p.x - sx, p.y - sy), s = weg / Math.max(p.r * (e.isBuilding ? 1 : 1.25), min);
      if (e.side === gegner) { const v = e.isBuilding ? s * 1.2 : s; if (s < 1 && v < be) { be = v; res.enemy = e; } }
      else if (e.isBuilding) { if (s < bb) { bb = s; zuB = weg; res.ownB = e; } }
      else if (s < bo) { bo = s; zuE = weg; daneben = weg > p.r * 1.25; res.own = e; }
    }
    // Am kleinen Handy ist der Fingerspielraum so groß wie ein Gebäude: Wer dessen Mitte trifft, meint nicht die Einheit daneben
    if (daneben && zuB < zuE) res.own = null;
    // Baufahrzeuge stehen dicht an der Baustelle: Wer näher an ihr tippt, meint sie und nicht das Fahrzeug daneben
    if (res.own && builder(res.own) && res.ownB && res.ownB.progress < 1 && bb < bo && this.crew().length) res.own = null;
    for (const n of this.state.salts.values()) {
      if (n.amount <= 0 || !this.state.fog[tileIndex(this.state.map, n.x, n.z)]) continue;
      const p = this.project(n);
      const s = Math.hypot(p.x - sx, p.y - sy) / Math.max(p.r * 1.2, minR);
      if (p.visible && s < bs) { bs = s; res.salt = n; }
    }
    if (this.salvages) for (const w of this.wrecks()) {
      const p = this.project({ x: w.x, z: w.z, radius: 1.8 }), s = Math.hypot(p.x - sx, p.y - sy) / Math.max(p.r, minR);
      if (p.visible && s < bw) { bw = s; res.wreck = w; }
    }
    if (this.units().some(foot)) for (const o of this.state.houses.values()) {
      const e = this.state.entities.get(o.id);
      if ((e && this.seen(e)) || !this.state.fog[tileIndex(this.state.map, o.x, o.z)]) continue;
      const s = this.houseHit(o, sx, sy);
      if (s < bh) { bh = s; res.house = o; }
    }
    return res;
  }
  /** Abstand eines Bildpunkts zur Hausachse vom Boden bis unters Dach, 1 = Rand. So trifft auch ein Tipp aufs Dach. */
  private houseHit(o: House, sx: number, sy: number): number {
    const p = this.project({ x: o.x, z: o.z, radius: Math.min(o.w, o.d) / 2 });
    if (!p.visible) return Infinity;
    const q = this.ctx.renderer.worldToScreen(o.x, heightAt(this.state.map, o.x, o.z) + (o.ruine ? 1 : o.etagen * 2.6), o.z), dx = q.x - p.x, dy = q.y - p.y;
    const t = clamp(((sx - p.x) * dx + (sy - p.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    return Math.hypot(sx - p.x - dx * t, sy - p.y - dy * t) / Math.max(p.r, 12);
  }

  // ---- Baufahrzeuge und Wracks ---------------------------------------------
  /** Kann das eigene Volk Wracks bergen? */
  get salvages(): boolean { return FACTIONS[this.faction].salvage; }
  /** sichtbare Wracks, in denen noch Salz steckt */
  wrecks(): Wreck[] {
    const { map, fog, wrecks } = this.state, out: Wreck[] = [];
    for (const w of wrecks.values()) if (w.salt > 0 && fog[tileIndex(map, w.x, w.z)] === 2) out.push(w);
    return out;
  }
  builders(): Entity[] { return this.own(builder); }
  /** Steht herum und kann sofort los */
  freeBuilders(): Entity[] { return this.own(e => builder(e) && e.state === 'idle'); }
  /** nur Baufahrzeuge gewählt: dann gehören die Gebäudekarten zur Auswahl */
  crew(): Entity[] { const u = this.units(); return u.length && u.every(builder) ? u : []; }
  /** Angefangene Bauten, an denen niemand arbeitet und zu denen niemand unterwegs ist */
  resting(): Entity[] {
    const busy = new Set<number>();
    for (const e of this.state.entities.values()) if (e.side === ich && e.state === 'build' && builder(e) && e.targetId !== null) busy.add(e.targetId);
    return this.own(e => e.isBuilding && e.progress < 1 && !busy.has(e.id));
  }
  /** Bauplätze, zu denen das Baufahrzeug noch fährt. kind fehlt nach dem Laden, denn das Baufahrzeug verrät nur das Ziel. */
  planned(): { x: number; z: number; kind?: BuildingKind }[] {
    const ask = this.ctx.game;
    this.plans = this.plans.filter(p => { const r = ask.canPlace(ich, p.kind, p); return !r.ok && r.reason.includes('geplant'); });
    const out: { x: number; z: number; kind?: BuildingKind }[] = [...this.plans];
    for (const e of this.builders()) if (e.state === 'build' && e.targetId === null && e.goal && !out.some(p => Math.hypot(p.x - e.goal!.x, p.z - e.goal!.z) < 1)) out.push({ x: e.goal.x, z: e.goal.z });
    return out;
  }
  /** Wer baut: die gewählten Baufahrzeuge, sonst das nächste freie. Sind alle beschäftigt, hängt das nächste den Bau hinten an. */
  private sendable(at: Vec2): Entity[] {
    const chosen = this.units().filter(builder);
    if (chosen.length) return chosen;
    const far = (e: Entity) => Math.hypot(e.x - at.x, e.z - at.z);
    const pool = this.builders().sort((a, b) => far(a) - far(b));
    const best = pool.find(e => e.state === 'idle') ?? pool.find(e => e.state !== 'build') ?? pool[0];
    return best ? [best] : [];
  }
  /** Satz, wenn es kein Baufahrzeug gibt; leer, wenn eines da ist */
  whyNoBuilder(): string {
    const all = this.builders(), name = UNITS.bauwagen.name, from = BUILDINGS[UNITS.bauwagen.from].name;
    if (all.length) return '';
    if (!this.mayTrain('bauwagen')) return `Zum Bauen brauchst du ein ${name}. In dieser Mission bekommst du kein neues.`;
    if (this.own(e => e.queue.some(q => q.kind === 'bauwagen')).length) return `Dein neues ${name} ist gleich fertig.`;
    if (this.standing(UNITS.bauwagen.from as BuildingKind) !== 'fertig') return `Zum Bauen brauchst du ein ${name}. Ohne das Gebäude „${from}“ bekommst du kein neues.`;
    return `Zum Bauen brauchst du ein ${name}. Du bildest es im Gebäude „${from}“ aus.`;
  }
  /** An einer angefangenen Baustelle weiterarbeiten lassen */
  resume(site: Entity): boolean {
    const crew = this.sendable(site), ids = crew.map(e => e.id);
    if (!ids.length) { this.fail(this.whyNoBuilder()); return false; }
    if (!this.send({ type: 'construct', ids, targetId: site.id })) return false;
    this.ordered(site, 'repair', 'bau'); return true;
  }
  /** Springt reihum zu den untätigen Baufahrzeugen, sonst zu irgendeinem */
  nextBuilder(): void {
    const free = this.freeBuilders(), l = free.length ? free : this.builders();
    if (!l.length) { this.fail(this.whyNoBuilder()); return; }
    const e = l[this.crewAt++ % l.length]!;
    this.select([e.id]); this.cam.goTo(e);
    if (!free.length) this.notify('Alle Baufahrzeuge sind bei der Arbeit.');
  }

  // ---- Auswahl -----------------------------------------------------------
  select(ids: Iterable<number>, add = false, quiet = false): void {
    if (!add) this.selected.clear();
    for (const id of ids) this.selected.add(id);
    // Gemischt gilt: Einheiten vor Gebäuden, Eigene vor Fremden. Gebäude bilden nur mit ihresgleichen eine Gruppe.
    const l = this.list();
    if (l.length > 1) {
      const u = l.filter(e => e.side === ich && !e.isBuilding);
      const z = l[l.length - 1]!, keep = u.length ? u : z.side === ich && z.progress >= 1 ? l.filter(e => e.side === ich && e.kind === z.kind && e.progress >= 1) : [z];
      if (keep.length !== l.length) { this.selected.clear(); keep.forEach(e => this.selected.add(e.id)); }
    }
    this.mode = 'normal'; this.sticky = false;
    if (this.selected.size && !quiet) { this.ctx.sound.ui('select'); this.say('wahl'); }
    this.changed();
  }
  toggle(id: number): void {
    if (this.selected.has(id)) { this.selected.delete(id); this.changed(); } else this.select([id], true);
  }
  /** Alle derselben Art: Einheiten im Bild, Gebäude auf der ganzen Karte. Baustellen bleiben für sich. */
  selectKind(e: Entity, add = false): void {
    this.select(!e.isBuilding ? this.onScreen(e.kind) : e.progress < 1 ? [e.id] : [...this.own(o => o.kind === e.kind && o.progress >= 1 && o.id !== e.id).map(o => o.id), e.id], add);
  }
  clear(): void { if (this.selected.size) this.select([]); }
  /** Tote und im Nebel verschwundene Ziele entfernen */
  prune(): void {
    let c = false;
    for (const id of this.selected) { const e = this.state.entities.get(id); if (!e || !this.seen(e) || (e.side !== ich && this.selected.size > 1)) { this.selected.delete(id); c = true; } }
    if (c) this.changed();
  }
  onScreen(kind: Kind): number[] {
    return this.own(e => { if (e.kind !== kind) return false; const p = this.project(e); return p.visible && p.x > -10 && p.y > -10 && p.x < innerWidth + 10 && p.y < innerHeight + 10; }).map(e => e.id);
  }
  box(x0: number, y0: number, x1: number, y1: number, add: boolean): number {
    const l = Math.min(x0, x1), r = Math.max(x0, x1), t = Math.min(y0, y1), b = Math.max(y0, y1);
    const ids = this.own(e => { if (e.isBuilding) return false; const p = this.project(e); return p.visible && p.x >= l && p.x <= r && p.y >= t && p.y <= b; }).map(e => e.id);
    if (ids.length || !add) this.select(ids, add);
    return ids.length;
  }
  army(): void {
    // Pioniere und Störwagen gehören dazu, aber allein sind sie keine Armee
    const a = this.own(e => armed(e) || support(e));
    if (!a.some(armed)) { this.notify('Du hast noch keine Kampftruppen.'); return; }
    const same = a.length === this.selected.size && a.every(e => this.selected.has(e.id));
    this.select(a.map(e => e.id));
    if (same) this.centre(a);
  }
  idleHarvesters(): Entity[] { return this.own(e => e.kind === 'laster' && e.state === 'idle'); }
  nextIdle(): void {
    let l = this.idleHarvesters();
    const free = l.length > 0;
    if (!free) l = this.own(e => e.kind === 'laster');
    if (!l.length) { this.notify(`Kein ${UNITS.laster.name} vorhanden. Bestelle einen neuen im Gebäude „${BUILDINGS[UNITS.laster.from].name}“.`); return; }
    const e = l[this.idleAt++ % l.length]!;
    this.select([e.id]); this.cam.goTo(e);
    if (free) return;
    this.notify('Alle Laster sind bei der Arbeit.');
  }
  home(): void {
    const b = this.own(e => e.kind === 'kommando')[0] ?? (this.state.mission && !this.mayBuild('kraftwerk') ? this.units()[0] : undefined) ?? this.own(e => e.isBuilding && e.kind !== 'haus')[0] ?? this.own(() => true)[0];
    if (b) this.cam.goTo(b);
  }
  centre(l: Entity[]): void { if (l.length) this.cam.goTo({ x: l.reduce((s, e) => s + e.x, 0) / l.length, z: l.reduce((s, e) => s + e.z, 0) / l.length }); }
  /** lebende Einheiten der Gruppe n (1..9) */
  group(n: number): Entity[] {
    const ids = this.groups.get(n);
    if (!ids) return [];
    const out: Entity[] = [];
    for (const id of ids) { const e = this.state.entities.get(id); if (e) out.push(e); }
    if (!out.length) this.groups.delete(n); else if (out.length !== ids.length) this.groups.set(n, out.map(e => e.id));
    return out;
  }
  setGroup(n: number): void {
    const u = this.units().map(e => e.id);
    if (!u.length) { this.fail('Wähle zuerst Einheiten für die Gruppe.'); return; }
    this.groups.set(n, u); this.notify(`Gruppe ${n} gespeichert.`); this.ctx.sound.ui('click'); this.changed();
  }
  recall(n: number): void {
    const ids = this.group(n).map(e => e.id);
    if (!ids.length) {
      if (this.touch) this.notify(`Gruppe ${n} ist leer. Einheiten wählen, dann hier lange drücken.`);
      return;
    }
    this.select(ids);
    const t = performance.now();
    if (this.lastGroup.n === n && t - this.lastGroup.t < 400) this.centre(this.list());
    this.lastGroup = { n, t };
  }
  jumpAlert(): void { if (this.lastAlert) this.cam.goTo(this.lastAlert); else this.home(); }

  // ---- Befehle -----------------------------------------------------------
  send(cmd: Command): boolean {
    const r = this.ctx.game.command(ich, cmd);
    if (!r.ok) { this.fail(r.reason); return false; }
    return true;
  }
  fail(reason: string): void { this.ctx.sound.ui('error'); this.notify(reason, 'warn'); if (this.touch) vibrate([20, 40, 20]); }
  private ordered(at: Vec2, c: 'move' | 'attack' | 'harvest' | 'repair', funk?: Funk): void {
    this.ctx.renderer.ping(at, c); this.ctx.sound.ui('order');
    this.say(funk ?? (c === 'attack' ? 'feuer' : c === 'harvest' ? 'salz' : c === 'repair' ? 'werkzeug' : 'los'));
  }
  /** Die häufigste eigene Truppenart der Auswahl meldet sich am Funk */
  private say(what: Funk): void {
    const n = new Map<UnitKind, number>(); for (const e of this.units()) n.set(e.kind as UnitKind, (n.get(e.kind as UnitKind) ?? 0) + 1);
    const k = [...n].sort((a, b) => b[1] - a[1])[0]?.[0]; if (k) this.ctx.sound.say(what, k, this.state.factions[ich]);
  }
  setMode(m: Mode, sticky = false): void {
    this.cancelPlacing();
    this.mode = this.mode === m ? 'normal' : m; this.sticky = sticky && this.mode !== 'normal';
    this.ctx.sound.ui('click'); this.changed();
  }
  stop(): void { const ids = this.units().map(e => e.id); if (ids.length && this.send({ type: 'stop', ids })) this.ctx.sound.ui('order'); }

  /** Kontextbefehl an einem Bildschirmpunkt. Wahr, wenn etwas befohlen wurde. */
  order(sx: number, sy: number, p: Pick): boolean {
    // Auf Geschützte schießt niemand: Der Befehl gilt dann dem Boden darunter
    if (p.enemy?.schutz && (this.mode === 'attack' || !this.canCapture(p))) {
      // Sonst sieht es aus, als reagierten die Pioniere nicht
      if (p.enemy.isBuilding && this.mode !== 'attack' && this.units().some(pionier)) {
        const ziel = this.state.mission?.objectives.find(o => !o.optional && o.status === 'offen');
        this.notify(`Dieses Gebäude musst du nicht übernehmen.${ziel ? ` Dein Ziel: ${ziel.text}.` : ''}`);
        if (this.mode === 'repair') { this.mode = 'normal'; this.changed(); return true; }
      }
      p = { ...p, enemy: null };
    }
    const g = this.ctx.renderer.screenToGround(sx, sy);
    const prod = this.producer();
    if (prod) {
      const at = p.salt ?? g;
      if (at && this.buildings().map(b => this.send({ type: 'rally', buildingId: b.id, to: { x: at.x, z: at.z } })).some(Boolean)) this.ordered(at, 'move');
      if (this.mode === 'rally') { this.mode = 'normal'; this.changed(); }
      return true;
    }
    const us = this.units();
    if (!us.length) return false;
    const ids = (l: Entity[]) => l.map(e => e.id);
    const fighters = us.filter(armed), carriers = us.filter(e => e.kind === 'laster');
    const patient = this.patient(p, sx, sy), menders = patient ? us.filter(e => mender(e) && e.id !== patient.id) : [];
    const am = this.mode === 'attack' && fighters.length > 0;
    if (this.canCapture(p) && !am) {
      const t = p.enemy!, crew = us.filter(t.isBuilding ? eroberer : kaperer);
      if (this.send({ type: 'capture', ids: ids(crew), targetId: t.id })) this.ordered(t, 'repair', 'erobern');
      const rest = t.schutz ? us.filter(e => !crew.includes(e)) : [];
      if (rest.length && this.mode === 'normal') this.send({ type: 'move', ids: ids(rest), to: { x: t.x, z: t.z } });
      if (this.mode === 'repair') { this.mode = 'normal'; this.changed(); }
      return true;
    }
    const werk = g && !am && (this.mode === 'repair' ? !patient : this.mode === 'normal' && !p.enemy && !p.wreck && !patient) ? this.werkplatz(g) : null;
    if (werk) {
      const crew = us.filter(pionier), rest = us.filter(e => !pionier(e));
      if (this.send({ type: 'move', ids: ids(crew), to: { x: werk.x, z: werk.z } })) {
        this.ordered(werk, 'repair');
        this.notify('Pioniere arbeiten hier, solange sie im Kreis stehen.');
      }
      if (rest.length && this.mode === 'normal') this.send({ type: 'move', ids: ids(rest), to: g! });
      if (this.mode === 'repair') { this.mode = 'normal'; this.changed(); }
      return true;
    }
    if (this.mode === 'repair') {
      if (!patient) { this.fail(us.some(mender) ? 'Hier ist nichts zu reparieren und nichts zu übernehmen.' : 'Übernehmen lassen sich nur schwer beschädigte gegnerische Fahrzeuge.'); return true; }
      if (!menders.length) { this.fail('Eine Einheit kann sich nicht selbst reparieren.'); return true; }
      if (this.send({ type: 'repair', ids: ids(menders), targetId: patient.id })) this.ordered(patient, 'repair');
      this.mode = 'normal'; this.changed();
      return true;
    }
    const host = this.host(p), house = !p.enemy && !host && !am && us.some(foot) ? p.house : null;
    if (house && this.settle(house, us)) return true;
    if (this.mode === 'enter' || (host && !am && !(patient && menders.length))) {
      if (!host) { this.fail('Trupps können nur in Transportfahrzeuge und Gebäude, und nur solange Platz ist.'); return true; }
      if (this.send({ type: 'enter', ids: ids(us.filter(foot)), targetId: host.id })) this.ordered(host, 'move');
      if (this.mode === 'enter') { this.mode = 'normal'; this.changed(); }
      return true;
    }
    let ok = false;
    const crew = us.filter(builder), site = p.ownB && p.ownB.progress < 1 ? p.ownB : null;
    const salvors = p.wreck && this.salvages ? us.filter(pionier) : [];
    if (p.enemy && fighters.length) {
      ok = this.send({ type: 'attack', ids: ids(fighters), targetId: p.enemy.id });
      if (ok) { this.escort(us.filter(support), p.enemy); this.ordered(p.enemy, 'attack'); this.did.attack = true; }
    } else if (patient && menders.length && !am) {
      ok = this.send({ type: 'repair', ids: ids(menders), targetId: patient.id });
      if (ok) this.ordered(patient, 'repair');
    } else if (site && crew.length && !am) {
      ok = this.send({ type: 'construct', ids: ids(crew), targetId: site.id });
      if (ok) this.ordered(site, 'repair', 'bau');
      const rest = us.filter(e => !builder(e));
      if (rest.length) this.send({ type: 'move', ids: ids(rest), to: { x: site.x, z: site.z } });
    } else if (p.wreck && salvors.length && !am) {
      const w = p.wreck;
      ok = this.send({ type: 'salvage', ids: ids(salvors), wreckId: w.id });
      if (ok) { this.ordered(w, 'harvest', 'bergen'); if (this.touch) this.notify(`Pioniere bergen: ${defOf(w.kind).name}, ${Math.round(w.salt)} Salz.`); }
      const rest = us.filter(e => e.kind !== 'pioniere');
      if (rest.length) this.send({ type: 'move', ids: ids(rest), to: { x: w.x, z: w.z } });
    } else if (p.salt && carriers.length && !am) {
      ok = this.send({ type: 'harvest', ids: ids(carriers), saltId: p.salt.id });
      if (ok) { this.ordered(p.salt, 'harvest'); this.did.harvest = true; }
      const rest = us.filter(e => e.kind !== 'laster');
      if (rest.length) this.send({ type: 'move', ids: ids(rest), to: { x: p.salt.x, z: p.salt.z } });
    } else if (g) {
      ok = this.send({ type: 'move', ids: ids(us), to: g, attackMove: am || undefined });
      if (ok && !am && this.werkplatz(g, false)) this.notify('Hier können nur Pioniere arbeiten. Drücke beim Ziel auf „Pioniere schicken“.');
      if (ok) { this.ordered(g, am ? 'attack' : 'move'); if (am) this.did.attack = true; }
    }
    if (am && !this.sticky) { this.mode = 'normal'; this.changed(); }
    return true;
  }

  /** Verlangt dieses offene Ziel Pioniere: Arbeit an einem Ort oder ein Gebäude zum Übernehmen? */
  private auftrag(id: string): { art: 'arbeit' } | { art: 'erobert'; beute: Entity[] } | null {
    const ms = this.state.mission, o = ms?.objectives.find(q => q.id === id), d = ms && missionById(ms.id)?.objectives.find(q => q.id === id)?.done;
    if (!o?.marker || o.status !== 'offen' || !d) return null;
    if (d.type === 'arbeit') return d.kind === 'pioniere' ? { art: 'arbeit' } : null;
    if (d.type !== 'erobert') return null;
    const beute = [...this.state.entities.values()].filter(e => e.beute && e.side === gegner), m = o.marker;
    return { art: 'erobert', beute: beute.sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z)) };
  }
  fuerPioniere(id: string): boolean { return this.auftrag(id) !== null; }
  /** Knopf am Ziel: alle Pioniere wählen und an die Arbeit schicken */
  schickePioniere(id: string): void {
    const a = this.auftrag(id), m = this.state.mission?.objectives.find(o => o.id === id)?.marker; if (!a || !m) return;
    const crew = this.own(pionier);
    if (!crew.length) { this.fail(this.mayTrain('pioniere') ? 'Du hast keine Pioniere. Bilde in der Kaserne welche aus.' : 'Du hast gerade keine Pioniere.'); return; }
    this.select(crew.map(e => e.id));
    const ids = crew.map(e => e.id), t = a.art === 'erobert' ? a.beute.find(e => this.seen(e)) : undefined;
    const ok = t ? this.send({ type: 'capture', ids, targetId: t.id }) : this.send({ type: 'move', ids, to: { x: m.x, z: m.z } });
    if (!ok) return;
    this.ordered(t ?? m, 'repair', t ? 'erobern' : undefined);
    this.notify(t ? 'Pioniere übernehmen das Gebäude. Halte ihnen den Rücken frei.' : a.art === 'arbeit' ? 'Pioniere arbeiten hier, solange sie im Kreis stehen.' : 'Pioniere gehen zum Ziel.');
  }

  /** Offenes Missionsziel an dieser Stelle, an dem gewählte Pioniere arbeiten sollen */
  werkplatz(g: Vec2, mitPionieren = true): { x: number; z: number; r: number } | null {
    const ms = this.state.mission;
    if (!ms || (mitPionieren && !this.units().some(pionier))) return null;
    const def = missionById(ms.id);
    for (const o of ms.objectives) {
      const m = o.marker, d = def?.objectives.find(q => q.id === o.id)?.done;
      if (m && o.status === 'offen' && d?.type === 'arbeit' && d.kind === 'pioniere' && Math.hypot(g.x - m.x, g.z - m.z) <= m.r + 1) return m;
    }
    return null;
  }

  /** Neutrales Haus besetzen: die nächsten Trupps gehen hinein, der Rest rückt nach. Falsch bei Ruinen, dann gilt der Laufbefehl. */
  private settle(o: House, us: Entity[]): boolean {
    if (o.ruine) {
      const hint = 'Dieses Haus ist zerschossen.';
      if (this.mode === 'enter') { this.fail(hint); return true; }
      this.notify(hint); return false;
    }
    const far = (e: Entity) => Math.hypot(e.x - o.x, e.z - o.z), crew = us.filter(foot).sort((a, b) => far(a) - far(b)).slice(0, SEATS.haus ?? 2);
    if (this.send({ type: 'enter', ids: crew.map(e => e.id), targetId: o.id })) {
      this.ordered(o, 'move');
      const rest = us.filter(e => !crew.includes(e));
      if (rest.length && this.mode !== 'enter') this.ctx.game.command(ich, { type: 'move', ids: rest.map(e => e.id), to: { x: o.x, z: o.z } });
    }
    if (this.mode === 'enter') { this.mode = 'normal'; this.changed(); }
    return true;
  }

  /** beschädigtes eigenes Ziel unter dem Zeiger; Einheiten vor Gebäuden */
  private patient(p: Pick, sx: number, sy: number): Entity | null {
    if (p.own && damaged(p.own)) return p.own;
    if (p.ownB && damaged(p.ownB)) return p.ownB;
    if (this.mode !== 'repair') return null;
    // Im Reparaturmodus darf auch eine gesunde Einheit davorstehen
    let best: Entity | null = null, bd = 40;
    for (const e of this.own(damaged)) { const q = this.project(e), d = Math.hypot(q.x - sx, q.y - sy) - q.r; if (q.visible && d < bd) { bd = d; best = e; } }
    return best;
  }
  /** Hat die Auswahl unter dem Zeiger etwas zu reparieren? */
  canRepair(p: Pick): boolean {
    if (p.enemy) return false;
    const t = p.own && damaged(p.own) ? p.own : p.ownB && damaged(p.ownB) ? p.ownB : null;
    return !!t && this.units().some(e => mender(e) && e.id !== t.id);
  }
  /** Eigener Transport-Lkw, eigenes Fluggerät oder Gebäude unter dem Zeiger, in dem noch Platz für die gewählten Trupps ist */
  host(p: Pick): Entity | null {
    const t = [p.own, p.ownB].find(e => e && e.progress >= 1 && e.seats > e.aboard) ?? (p.own && this.units().some(e => steigtUm(e, p.own!)) ? p.own : null);
    return t && !p.enemy && this.units().some(e => foot(e) && e.id !== t.id) ? t : null;
  }
  /** Haus unter dem Zeiger, das die gewählten Trupps besetzen können */
  canSettle(p: Pick): boolean { return !!p.house && !p.house.ruine && !p.enemy && !p.own && this.units().some(foot); }
  /** Knopf und Taste G: wer jemanden an Bord hat, lässt ihn aussteigen, sonst wird ein Ziel zum Einsteigen gewählt */
  hop(): void {
    const full = this.list().filter(e => e.side === ich && e.aboard > 0);
    if (full.length) { if (this.send({ type: 'leave', ids: full.map(e => e.id) })) this.ctx.sound.ui('order'); }
    else if (this.units().some(foot)) this.setMode('enter');
  }
  /** Nur Unbewaffnete gewählt, darunter Pioniere, und unter dem Zeiger steht ein fertiges gegnerisches Gebäude oder ein schwer beschädigtes Fahrzeug. Bewaffnete greifen beim einfachen Rechtsklick an, sie übernehmen nur über den Knopf. Auf Missionsziele unter Schutz schießt niemand: Dort übernehmen Pioniere auch aus einer gemischten Auswahl. */
  canCapture(p: Pick): boolean {
    const t = p.enemy, us = this.units(), knopf = this.mode === 'repair';
    if (!t) return false;
    if (t.schutz) return t.beute && t.progress >= 1 && us.some(eroberer);
    if (!knopf && us.some(armed)) return false;
    if (t.isBuilding) return t.kind !== 'haus' && t.kind !== 'minen' && t.progress >= 1 && us.some(eroberer);
    return kaperbar(t.kind) && us.some(kaperer) && (knopf || t.hp <= t.maxHp * KAPER_HP || us.some(agentin));
  }
  /** Nur Pioniere gewählt und das Ziel ist beschädigt: Antippen repariert, statt neu zu wählen */
  wantsRepair(p: Pick): boolean {
    const us = this.units(), t = p.own ?? p.ownB;
    return us.length > 0 && us.every(mender) && !!t && damaged(t) && us.some(e => e.id !== t.id);
  }
  /** Nur Baufahrzeuge gewählt und das Ziel ist eine eigene Baustelle: Antippen baut weiter, statt neu zu wählen */
  wantsBuild(p: Pick): boolean { return !p.own && !!p.ownB && p.ownB.progress < 1 && this.crew().length > 0; }
  /** Kann die Auswahl das Wrack unter dem Zeiger bergen? */
  canSalvage(p: Pick): boolean { return !!p.wreck && !p.enemy && !p.own && !p.ownB && this.units().some(pionier); }
  /** Unbewaffnete folgen den Angreifern mit Abstand */
  private escort(us: Entity[], at: Vec2): void {
    for (const d of new Set(us.map(escortAt))) this.follow(us.filter(e => escortAt(e) === d), at, d);
  }
  private follow(us: Entity[], at: Vec2, gap: number): void {
    const far = us.filter(e => Math.hypot(e.x - at.x, e.z - at.z) > gap + (gap < ESCORT ? 0 : 4));
    if (!far.length) return;
    const x = far.reduce((s, e) => s + e.x, 0) / far.length - at.x, z = far.reduce((s, e) => s + e.z, 0) / far.length - at.z, l = Math.hypot(x, z) || 1;
    this.ctx.game.command(ich, { type: 'move', ids: far.map(e => e.id), to: { x: at.x + (x / l) * gap, z: at.z + (z / l) * gap } });
  }

  // ---- Mission -----------------------------------------------------------
  mayBuild(k: BuildingKind): boolean { const m = this.state.mission; return m ? m.allowed.buildings.includes(k) : buildsKind(this.faction, k); }
  mayTrain(k: UnitKind): boolean { const m = this.state.mission; return m ? m.allowed.units.includes(k) : this.ownUnits().includes(k) || this.foreign(k); }

  /** Tech-Baum: was noch fehlt; need ist das nächste Gebäude auf dem Weg dorthin */
  lock(k: Kind): { why: string; need: Kind | null } {
    const def = isUnitKind(k) ? UNITS[k] : BUILDINGS[k], work = isUnitKind(k) ? this.workOf(k) : null, chain: BuildingKind[] = [...(work ? [work] : []), ...(def.needs ?? [])];
    const need = chain.find(b => this.standing(b) !== 'fertig' && (b === 'kommando' || this.mayBuild(b))) ?? null, why = this.ctx.game.requirement(ich, k);
    if (need && need === work) return { why: this.standing(need) === 'im Bau' ? `Das Gebäude „${BUILDINGS[need].name}“ ist noch im Bau.` : `Dir fehlt das Gebäude „${BUILDINGS[need].name}“.`, need };
    if (why) return { why, need };
    if (!isUnitKind(k) && !this.builders().length) return { why: this.whyNoBuilder(), need: 'bauwagen' };
    return { why: '', need: null };
  }

  // ---- Forschung ----------------------------------------------------------
  whyNotResearch(t: TechId): string {
    const p = this.state.players[ich], why = this.ctx.game.researchBlock(ich, t);
    return why ?? (p.salt < TECH_COST[p.tech[t]]! ? `Es fehlen ${Math.ceil(TECH_COST[p.tech[t]]! - p.salt)} Salz.` : '');
  }
  /** nächste Stufe beginnen; auf die laufende Forschung getippt bricht sie ab */
  research(t: TechId): void {
    const run = this.state.players[ich].research;
    if (this.send(run?.tech === t ? { type: 'cancelResearch' } : { type: 'research', tech: t })) this.ctx.sound.ui('queue');
    this.changed();
  }

  /** Aufsatz montieren; auf den laufenden getippt bricht die Montage ab */
  montiere(id: number, a: AufsatzId): void {
    const e = this.state.entities.get(id);
    if (this.send({ type: 'aufsatz', id, aufsatz: e?.aufsatz === a && e.montage < 1 ? null : a })) this.ctx.sound.ui('queue');
    this.changed();
  }

  /** Gebäude ausbauen, in einer Gruppe so viele, wie das Salz reicht; läuft der Ausbau überall schon, bricht der Druck ihn ab */
  extend(ids: number[]): void {
    const l = ids.map(id => this.state.entities.get(id)).filter((b): b is Entity => !!b && !!AUSBAU[b.kind as BuildingKind] && b.ausbau !== 1), open = l.filter(b => b.ausbau === null);
    let n = 0;
    for (const b of open.length ? open : l) {
      if (n && open.length && this.state.players[ich].salt < AUSBAU[b.kind as BuildingKind]!.cost) break;
      if (!this.send({ type: open.length ? 'upgrade' : 'cancelUpgrade', buildingId: b.id })) break;
      n++;
    }
    if (n) this.ctx.sound.ui('queue');
    this.changed();
  }

  // ---- Kommandofähigkeiten -------------------------------------------------
  power(id: PowerId) { return this.state.players[ich].powers.find(p => p.id === id); }
  /** Preis einer Fähigkeit, Generalspunkte können ihn senken */
  powerCost(id: PowerId): number { return powerPreis(this.state.players[ich].vorteile, id, POWERS[id].cost); }
  /** Generalspunkt für diesen Vorteil ausgeben */
  nimm(id: VorteilId): void {
    const why = this.whyNotVorteil(id); if (why) { this.fail(why); return; }
    if (this.send({ type: 'vorteil', id })) this.changed();
  }
  whyNotVorteil(id: VorteilId): string { const p = this.state.players[ich]; return p.rang ? vorteilSperre(p, this.faction, this.state.chefs[ich], id) ?? '' : 'Generalspunkte gibt es nur im Gefecht.'; }
  /** Warum die Fähigkeit gerade nicht geht; leer, wenn sie bereit ist */
  whyNotPower(id: PowerId): string {
    const p = this.power(id), miss = this.powerCost(id) - this.state.players[ich].salt, lage = BUILDINGS.lage.name;
    if (!p) return 'Dein Volk hat diese Fähigkeit nicht.';
    if (isSuper(id)) {
      const site = BUILDINGS[POWERS[id].site!].name;
      if (p.locked) return `Dafür brauchst du das Gebäude „${site}“.`;
      if (p.paused) return `Der Countdown steht: „${site}“ ist gestört oder hat zu wenig Strom.`;
      return p.ready > 0 ? `Bereit in ${mmss(p.ready)}.` : '';
    }
    if (p.locked) return this.standing('lage') === 'im Bau' ? `Das Gebäude „${lage}“ ist noch im Bau.` : this.mayBuild('lage') && this.standing('lage') === 'fehlt' ? `Dafür brauchst du das Gebäude „${lage}“.` : 'In dieser Mission steht die Fähigkeit nicht zur Verfügung.';
    if (p.ready > 0) return `Bereit in ${mmss(p.ready)}.`;
    return miss > 0 ? `Es fehlen ${Math.ceil(miss)} Salz.` : '';
  }
  /** Fähigkeit auslösen oder, wenn sie ein Gebiet braucht, das Ziel wählen lassen */
  usePower(id: PowerId): void {
    if (this.aiming === id) { this.cancelPlacing(); return; }
    const why = this.whyNotPower(id), r = POWERS[id].r * (isSuper(id) ? 1 : boostOf('versorgung', this.state.players[ich].tech.versorgung, this.faction, this.state.chefs[ich], vorteilBoost(this.state.players[ich].vorteile, 'versorgung')).area * powerUmkreis(this.state.players[ich].vorteile, id));
    if (why) { this.fail(why); return; }
    if (!r) { if (this.send({ type: 'power', power: id })) this.fired(id); return; }
    this.view.ghost = null; this.mode = 'normal'; this.sticky = false;
    const c = this.ctx.renderer.screenToGround(innerWidth / 2, (innerHeight - this.cam.inset) * 0.45) ?? this.ctx.renderer.camera;
    this.aiming = id; this.view.aim = { x: c.x, z: c.z, r, color: AIM_COLOR[id] ?? '#f0b549' };
    this.cam.atLeast(r * 2.4);
    this.moveAim(c); this.ctx.sound.ui('click'); this.changed();
  }
  moveAim(p: Vec2 | null): void {
    const a = this.view.aim, s = this.state.map.size;
    if (a && p) { a.x = clamp(p.x, 0, s); a.z = clamp(p.z, 0, s); }
    // Der Steinschlag rollt immer vom Blockwerk weg
    const from = a && this.aiming === 'steinschlag' ? this.own(e => e.kind === 'blockwerk' && e.progress >= 1)[0] : undefined;
    if (a && from) a.heading = Math.atan2(a.x - from.x, a.z - from.z);
  }
  /** Was liegt im Kreis der Großbergung? */
  aimHaul(): { count: number; salt: number } {
    const a = this.view.aim, l = a ? this.wrecks().filter(w => Math.hypot(w.x - a.x, w.z - a.z) <= a.r) : [];
    return { count: l.length, salt: Math.round(l.reduce((s, w) => s + w.salt, 0)) };
  }
  confirmAim(): boolean {
    const a = this.view.aim, id = this.aiming;
    if (!a || !id || !this.send({ type: 'power', power: id, at: { x: a.x, z: a.z } })) return false;
    this.cancelPlacing(); this.fired(id);
    return true;
  }
  private fired(id: PowerId): void { this.did.power = true; this.ctx.sound.ui('place'); if (this.touch) vibrate(25); this.notify(`${POWERS[id].name} ist ausgelöst.`); this.changed(); }

  /** Warum diese Einheit gerade nicht ausgebildet werden kann; leer, wenn es geht */
  whyNotTrain(kind: UnitKind, at?: number[]): string {
    const p = this.state.players[ich];
    let queued = 0, room = false;
    for (const e of this.state.entities.values()) if (e.side === ich && e.isBuilding) {
      queued += e.queue.length;
      if (!this.trains(e, kind)) continue;
      if (e.progress >= 1 && e.queue.length < 5 && (!at || at.includes(e.id))) room = true;
    }
    const lock = this.lock(kind).why;
    if (lock) return lock;
    if (p.unitCount + queued >= p.unitCap) return `Truppengrenze von ${p.unitCap} Einheiten erreicht.`;
    if (!room) return 'Die Warteschlange ist voll.';
    const miss = this.cost(kind) - p.salt;
    return miss > 0 ? `Es fehlen ${Math.ceil(miss)} Salz.` : '';
  }
  /** was dieses Gebäude in dieser Partie ausbilden darf */
  trainables(b: Entity): UnitKind[] { return this.roster().filter(u => this.trains(b, u) && this.mayTrain(u)); }
  private trains(b: Entity, k: UnitKind): boolean { return madeAt(k, b.kind) && (!!this.state.mission || this.ownUnits().includes(k) || (!!b.volk && this.unitsAt(b.volk).includes(k))); }
  /** Steht ein eigenes Gebäude dieser Art? */
  standing(kind: BuildingKind): 'fertig' | 'im Bau' | 'fehlt' {
    let open = false;
    for (const e of this.state.entities.values()) if (e.side === ich && e.kind === kind) { if (e.progress >= 1) return 'fertig'; open = true; }
    return open ? 'im Bau' : 'fehlt';
  }
  whyNotBuild(kind: BuildingKind): string {
    const lock = this.lock(kind).why;
    if (lock) return lock;
    if (isSonderbau(kind) && this.standing(kind) !== 'fehlt') return 'Davon kann es nur eines geben.';
    const miss = BUILDINGS[kind].cost - this.state.players[ich].salt;
    return miss > 0 ? `Es fehlen ${Math.ceil(miss)} Salz.` : this.whyNoBuilder();
  }

  /** at: Gebäude zur Wahl; den Auftrag bekommt das mit der kürzesten Warteschlange */
  train(kind: UnitKind, at?: number[]): void {
    if (!this.mayTrain(kind)) return;
    const b = this.own(e => this.trains(e, kind) && e.progress >= 1 && (!at || at.includes(e.id))).sort((a, z) => a.queue.length - z.queue.length)[0];
    const why = this.whyNotTrain(kind, at);
    if (!b || why) { this.fail(why || 'Dieses Gebäude gibt es nicht mehr.'); return; }
    if (this.send({ type: 'train', buildingId: b.id, kind })) { this.did.trained.add(kind); this.ctx.sound.ui('queue'); }
  }

  // ---- Bauplatz ----------------------------------------------------------
  snap(kind: BuildingKind, p: Vec2): Vec2 {
    const { tile, size } = this.state.map, f = BUILDINGS[kind].footprint, off = f % 2 ? 0.5 : 0, m = (f / 2) * tile;
    const s = (v: number) => clamp((f % 2 ? Math.floor(v / tile) : Math.round(v / tile)) * tile + off * tile, m, size - m);
    return { x: s(p.x), z: s(p.z) };
  }
  startPlacing(kind: BuildingKind, at?: Vec2 | null): void {
    if (!this.mayBuild(kind)) return;
    const why = this.whyNotBuild(kind);
    if (why) { this.fail(why); return; }
    this.mode = 'normal';
    let p = at ?? this.ctx.renderer.screenToGround(innerWidth / 2, innerHeight * 0.45) ?? this.ctx.renderer.camera;
    if (this.touch) {
      const near = this.findSpot(kind, p, 12);
      this.cam.atLeast(44);
      if (near) { p = near; const q = this.project(near), frei = innerHeight - this.cam.inset; if (q.y < frei * 0.25 || q.y > frei * 0.72 || q.x < 60 || q.x > innerWidth - 60) this.cam.goTo(near); }
      else {
        const home = this.own(e => e.isBuilding && e.kind !== 'haus' && e.progress >= 1).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
        const s = home && this.findSpot(kind, home, 14);
        if (s) { p = s; this.cam.goTo(s); }
      }
    }
    this.view.aim = null; this.aiming = null;
    this.view.ghost = { kind, x: 0, z: 0, ok: false, dir: 0 };
    this.moveGhost(p);
    this.ctx.sound.ui('click'); this.changed();
  }
  private findSpot(kind: BuildingKind, c: Vec2, rings: number): Vec2 | null {
    const t = this.state.map.tile;
    for (let r = 0; r <= rings; r++) {
      let best: Vec2 | null = null, bd = Infinity;
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const p = this.snap(kind, { x: c.x + i * t, z: c.z + j * t }), d = Math.hypot(i, j) - j * 0.35; // lieber davor als hinter Gebäuden versteckt
        if (d < bd && this.ctx.game.canPlace(ich, kind, p).ok) { best = p; bd = d; }
      }
      if (best) return best;
    }
    return null;
  }
  moveGhost(p: Vec2 | null): void {
    const g = this.view.ghost;
    if (!g || !p) return;
    const s = this.snap(g.kind, p);
    if (s.x === g.x && s.z === g.z) return;
    g.x = s.x; g.z = s.z; this.checkGhost();
  }
  /** Vorschau um Viertelschritte drehen; der Bau beginnt erst mit der Bestätigung */
  turn(steps: number): void {
    const g = this.view.ghost;
    if (!g) return;
    g.dir = (((g.dir + steps) % 4) + 4) % 4;
    this.ctx.sound.ui('tab'); if (this.touch) vibrate(15); this.changed();
  }
  checkGhost(): void {
    const g = this.view.ghost;
    if (!g) return;
    const r = this.ctx.game.canPlace(ich, g.kind, { x: g.x, z: g.z });
    g.ok = r.ok; this.ghostReason = r.ok ? '' : r.reason;
  }
  confirmPlace(again = false): boolean {
    const g = this.view.ghost;
    if (!g) return false;
    const team = this.sendable(g), crew = team.map(e => e.id), later = team.length > 0 && team.every(e => e.state === 'build');
    if (!crew.length) { this.fail(this.whyNoBuilder()); return false; }
    if (!this.send({ type: 'build', ids: crew, kind: g.kind, at: { x: g.x, z: g.z }, dir: g.dir })) return false;
    this.ctx.sound.ui('place'); this.ctx.sound.say('bau', 'bauwagen', this.state.factions[ich]); if (this.touch) vibrate(25);
    this.plans.push({ kind: g.kind, x: g.x, z: g.z });
    if (later && !again) this.notify(`Vorgemerkt: ${BUILDINGS[g.kind].name}. Das Baufahrzeug macht erst seinen Bau fertig.`);
    if (again && this.state.players[ich].salt >= BUILDINGS[g.kind].cost) this.checkGhost(); else this.cancelPlacing();
    return true;
  }
  /** Bauplatz oder Zielwahl verlassen */
  cancelPlacing(): void { if (this.placing) { this.view.ghost = null; this.view.aim = null; this.aiming = null; this.ghostReason = ''; this.changed(); } }

  // Bauplatz und Zielgebiet werden gleich bedient
  /** was gerade am Zeiger hängt, mit Radius in Metern */
  get placing(): { x: number; z: number; radius: number } | null { const g = this.view.ghost, a = this.view.aim; return g ? { x: g.x, z: g.z, radius: 3 } : a ? { x: a.x, z: a.z, radius: a.r } : null; }
  movePlacing(p: Vec2 | null): void { if (this.view.aim) this.moveAim(p); else this.moveGhost(p); }
  confirmPlacing(again = false): boolean { return this.view.aim ? this.confirmAim() : this.confirmPlace(again); }
}

