import { atan2, hypot } from '../shared/mathe';
import type { BuildingKind, Difficulty, FactionId, Kind, Last, MissionState, ObjectiveState, Side, UnitKind, Vec2 } from '../shared/types';
import { TICK, isUnitKind, madeAt } from '../shared/data';
import type { Action, Bild, Blick, Condition, MissionDef, ObjectiveDef, Spot, Szene, WrackDef } from '../campaign/types';
import { wagenOrt } from '../shared/gleise';
import { SMALL, TILE, uv } from './map';
import type { Ent, World } from './world';

/** Marke, die die gegnerische Kommandozentrale von selbst bekommt */
export const HEART = 'herz';

/** übliche Kameraneigung und -drehung einer Szene */
const NEIGUNG: Bild['neigung'] & {} = [38, 38], GERADE: Bild['neigung'] & {} = [0, 0];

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

/** Marken der Gebäude, die ein Ziel zu übernehmen verlangt */
function beuteTags(def: MissionDef): Set<string> {
  const out = new Set<string>();
  const visit = (c: Condition): void => {
    if (c.type === 'all' || c.type === 'any') c.of.forEach(visit);
    else if (c.type === 'erobert') out.add(c.tag);
  };
  for (const o of def.objectives) visit(o.done);
  return out;
}

interface Goal { def: ObjectiveDef; state: ObjectiveState; known: boolean; /** nicht gewählter Weg, zählt nicht mehr */ fort: boolean; /** Missionsuhr beim Bekanntwerden */ seit: number }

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
  /** angesparte Bruchteile einer Einheit für die Zuschläge auf mittel und schwer, siehe strength() */
  private rest = { mittel: 0, schwer: 0 };
  private beute: Set<string>;
  /** Arbeitssekunden je arbeit-Bedingung und der Schritt, in dem zuletzt gezählt wurde */
  private werk = new Map<Condition, { t: number; tick: number }>();
  private antwort = new Map<string, number>();
  private vorgabe = 0;
  private gesehen = new Set<string>();
  private laufend: Szene | null = null;
  /** wer durch einen Ausgang gegangen ist */
  private fort = new Set<number>();
  private ausgaenge: { tag: string; at: Vec2; r: number }[] = [];
  /** Sekunden, die ein Frachtlaster schon neben dem Zug lädt */
  private laden = new Map<number, number>();
  private pendeln = true;
  private luft = 1;
  /** Marken der Missionswracks und wie viele Wracks der Mensch schon geborgen hat, '' = insgesamt */
  private schrott = new Map<number, string>();
  private bergung = new Map<string, number>();
  /** gewonnen, nur die Schlussszene läuft noch */
  private fertig = false;

  constructor(private w: World, readonly def: MissionDef) {
    this.counted = countedTags(def);
    this.beute = beuteTags(def);
    this.goals = def.objectives.map((o) => ({
      def: o, known: !o.hidden, fort: false, seit: 0,
      state: { id: o.id, text: o.text, optional: o.optional === true, status: 'offen', progress: null, timeLeft: null, marker: null, eingang: null },
    }));
    this.state = { id: def.id, objectives: [], allowed: { buildings: [...def.allowed.buildings], units: [...def.allowed.units] },
      uhr: 0, szene: null, frage: null, wache: def.schleichen ? { r: def.schleichen.r, stand: 0, alarm: false } : null,
      rauschen: def.sender === undefined ? null : 0, ohneKarte: def.ohneKarte === true, ruhe: false, merke: [],
      fracht: def.fracht ? { heim: 0, rest: 0 } : null, grube: null, zugbasis: def.zugbasis ? { zug: def.zugbasis.zug, r: def.zugbasis.r } : null, gleisbruch: [],
      licht: def.licht ? { an: false } : null, eis: null, viadukt: def.viadukt ? { hp: def.viadukt.hp, maxHp: def.viadukt.hp } : null,
      weichen: (def.weichen ?? []).map((q) => { const p = this.spot(q.at); return { gleis: q.gleis, x: p.x, z: p.z, r: q.r, an: false }; }) };

    for (const b of w.buildings) if (b.side === 1 && b.kind === 'kommando') this.mark(HEART, b);
    // erst alle Gebäude, damit keine Einheit darunter landet
    for (const p of def.place) if (!isUnitKind(p.kind)) {
      for (let i = 0; i < (p.count ?? 1); i++) { const b = w.placeBuilding(p.kind, p.side, this.spot(p.at)); if (p.schutz) b.schutz = true; if (p.tracht) b.tracht = p.tracht; this.mark(p.tag, b); }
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
        this.dress(u, p);
        if (p.zaeh !== undefined) u.hp = u.maxHp = Math.round(u.maxHp * p.zaeh);
        this.mark(p.tag, u);
      }
    }
    for (const k of def.wracks ?? []) this.wrack(k);
    if (def.grube) {
      const schaechte = def.grube.schaechte.map((s, i) => ({ name: s.name, id: this.tags.get(s.tag)![0]!, rest: s.leute, von: s.leute, an: i < def.grube!.zugleich, luft: 1, aus: false }));
      this.state.grube = { schaechte, zugleich: def.grube.zugleich, strom: true, gerettet: 0, gesamt: schaechte.reduce((n, s) => n + s.von, 0) };
    }
    for (const g of this.goals) {
      const m = g.state.marker = this.marker(g.def), e = g.def.eingang;
      if (m && e) g.state.eingang = { x: m.x + e.dx, z: m.z + e.dz, winkel: (e.grad * Math.PI) / 180 };
    }
    if (def.licht) this.leuchten(false);
    this.list();
    this.refresh();
  }

  /** nach dem Aufbau der Welt: Szene vor dem ersten Befehl */
  begin(): void { if (this.def.anfang !== undefined) this.zeige(this.def.anfang); }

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
          const x = (i % SMALL + 0.5) * TILE, z = (Math.floor(i / SMALL) + 0.5) * TILE, d = hypot(x - o.x, z - o.z);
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
    const { w } = this, m = this.state;
    if (w.state.tick % 20 === 0) this.lead();
    if (this.laufend) { this.kamera(); return; }
    m.uhr += TICK;
    if (m.wache && !m.wache.alarm) this.spaehen(m.wache);
    else if (m.wache && this.def.schleichen?.vergessen !== undefined) this.abblasen(m.wache, this.def.schleichen.vergessen);
    if (m.rauschen !== null) this.rauschen();
    if (m.eis) this.brechen(m.eis);
    for (const q of m.weichen) this.stellen(q);
    for (const [a, b] of this.gefechte) this.scheingefecht(a, b);
    if (m.viadukt && !m.ruhe) this.w.bahn.feuer(this.brueckenorte ??= w.bahn.bruecke(), (d) => { m.viadukt!.hp = Math.max(0, m.viadukt!.hp - d); });
    if (!this.schuss) this.schuss = w.units.some((u) => u.side === 0 && u.cool > 0);
    if (m.fracht) this.frachten(m.fracht, this.def.fracht!);
    if (m.grube) this.heben(m.grube, this.def.grube!);
    if (this.def.zugbasis && w.state.tick % 10 === 0) this.versorgen(this.def.zugbasis);
    for (const a of this.ausgaenge) for (const e of this.group(a.tag)) if (hypot(e.x - a.at.x, e.z - a.at.z) <= a.r) { this.fort.add(e.id); w.kill(e, null); }
    if (m.frage) { m.frage.rest = Math.max(0, m.frage.rest - TICK); if (m.frage.rest <= 1e-6) this.antworten(this.vorgabe); }

    // Ziele und Auslöser hängen voneinander ab: wiederholen, bis sich in diesem Schritt nichts mehr ändert
    for (let changed = true; changed;) {
      changed = this.checkGoals();
      if (this.lost()) { w.end(1); break; }
      for (const t of this.def.triggers) {
        if (this.fired.has(t.id) || !this.test(t.when)) continue;
        this.fired.set(t.id, m.uhr);
        for (const a of t.actions) this.act(a);
        changed = true;
      }
    }
    this.refresh();
    if (w.state.winner !== null || !this.goals.every((g) => g.state.optional || g.fort || g.state.status === 'erfuellt')) return;
    while (this.checkGoals());
    this.refresh();
    m.frage = null;
    this.fertig = true;
    if (this.def.schluss !== undefined) this.zeige(this.def.schluss); else w.end(0);
  }

  // ------------------------------------------------------------------ Entscheidungen und Zwischensequenzen

  antworten(wahl: number): boolean {
    const f = this.state.frage;
    if (!f || !Number.isInteger(wahl) || wahl < 0 || wahl >= f.optionen.length) return false;
    this.antwort.set(f.id, wahl);
    this.state.frage = null;
    return true;
  }
  /** Szene überspringen: Ihre Aktionen sind schon zu Beginn geschehen, die Lage ist also dieselbe */
  weiter(): boolean {
    if (!this.laufend) return false;
    this.schliessen();
    return true;
  }

  private zeige(id: string): void {
    const s = this.def.szenen?.find((x) => x.id === id);
    if (!s) throw new Error(`Unbekannte Szene: ${id}`);
    this.laufend = s;
    for (const a of s.aktionen ?? []) this.act(a);
    this.state.szene = { id, t: -TICK, dauer: s.bilder.reduce((n, b) => n + b.dauer, 0), x: 0, z: 0, dist: 40, neigung: 50, drehung: 0, winkel: 38, schnitt: -1, zeile: null };
    this.kamera();
  }
  private schliessen(): void {
    this.gesehen.add(this.laufend!.id);
    this.laufend = null; this.state.szene = null;
    if (this.fertig) this.w.end(0);
  }

  private kamera(): void {
    const s = this.laufend!, k = this.state.szene!;
    k.t += TICK;
    if (k.t >= k.dauer - 1e-6) { this.schliessen(); return; }
    let i = 0, t = k.t;
    while (i < s.bilder.length - 1 && t >= s.bilder[i]!.dauer) t -= s.bilder[i++]!.dauer;
    const b = s.bilder[i]!, f = Math.min(Math.max(t / b.dauer, 0), 1), q = f * f * (3 - 2 * f), mix = ([x, y]: readonly [number, number]): number => x + (y - x) * q;
    const a = this.blick(b.blick), z = b.nach === undefined ? a : this.blick(b.nach);
    k.x = mix([a.x, z.x]); k.z = mix([a.z, z.z]);
    k.dist = mix(b.dist); k.neigung = mix(b.neigung ?? NEIGUNG); k.drehung = mix(b.drehung ?? GERADE); k.winkel = b.winkel ?? 38;
    k.schnitt = i;
    let zeile: Szene['zeilen'][number] | null = null;
    for (const l of s.zeilen) if (k.t >= l.ab - 1e-6) zeile = l;
    if (!zeile) k.zeile = null;
    else if (k.zeile?.text !== zeile.text) k.zeile = { speaker: zeile.speaker, text: zeile.text, falsch: zeile.falsch === true };
  }
  private blick(b: Blick): Vec2 {
    if (Array.isArray(b)) return this.spot(b);
    if ('zug' in b) return this.w.bahn.ort(b.zug, b.versatz) ?? this.spot([0, 0]);
    const es = this.group(b.tag);
    return es.length ? { x: es.reduce((n, e) => n + e.x, 0) / es.length, z: es.reduce((n, e) => n + e.z, 0) / es.length } : this.spot([0, 0]);
  }

  // ------------------------------------------------------------------ Wracks

  private wrack(k: WrackDef): void {
    const id = this.w.addWreck(k.kind, k.side ?? 1, this.spot(k.at), k.salz ?? (k.flicken === undefined ? 150 : 250), k.flicken);
    if (k.tag !== undefined) this.schrott.set(id, k.tag);
  }
  /** Der Mensch hat dieses Wrack geborgen oder geflickt */
  geborgen(id: number): void {
    for (const tag of ['', this.schrott.get(id)]) if (tag !== undefined) this.bergung.set(tag, (this.bergung.get(tag) ?? 0) + 1);
  }

  // ------------------------------------------------------------------ Schleichen

  private spaehen(k: NonNullable<MissionState['wache']>): void {
    const { w } = this, je = TICK / (this.def.schleichen?.sekunden ?? 1.5);
    let wer: Ent | null = null, laut = false;
    for (const g of w.units) {
      if (g.side !== 1 || g.dead || !g.weapon) continue;
      // Ein Schuss auf eine Wache fällt nur auf, wenn eine zweite in der Nähe steht
      if (w.state.time - g.lastHit < 1 && w.units.some((o) => o !== g && o.side === 1 && !o.dead && hypot(o.x - g.x, o.z - g.z) < 13)) { laut = true; wer = g; }
      for (const u of w.units) if (u.side === 0 && !u.dead && !u.hidden && hypot(u.x - g.x, u.z - g.z) <= k.r && w.nav.clear(g.x, g.z, u.x, u.z, 0, false)) wer = u;
    }
    k.stand = Math.min(1, Math.max(0, k.stand + (wer ? je * (laut ? 2 : 1) : -je * 0.6)));
    if (k.stand >= 1 && wer) this.alarm(wer);
  }
  /** Wer gerade auf der Jagd ist, mit seinem Posten davor */
  private jagd = new Map<number, { x: number; z: number; script: Ent['script'] }>();
  private ruhig = 0;
  private abblasen(k: NonNullable<MissionState['wache']>, nach: number): void {
    const us = [...this.jagd].flatMap(([id, p]) => { const u = this.w.ent(id); return u && !u.dead ? [{ u, p }] : []; });
    const sicht = us.some(({ u }) => this.w.units.some((o) => o.side === 0 && !o.dead && hypot(o.x - u.x, o.z - u.z) < k.r * 2));
    this.ruhig = sicht ? 0 : this.ruhig + TICK;
    if (this.ruhig < nach) return;
    for (const { u, p } of us) { u.script = p.script; u.scriptTo = null; u.ox = p.x; u.oz = p.z; this.w.moveGroup([u], p.x, p.z, false); }
    this.jagd.clear();
    k.alarm = false; k.stand = 0.5;
  }
  private alarm(bei: Vec2): void {
    const k = this.state.wache;
    if (!k || k.alarm) return;
    k.stand = 1; k.alarm = true;
    this.w.emit({ type: 'alarm', x: bei.x, z: bei.z });
    const us = this.w.units.filter((u) => u.side === 1 && !u.dead && u.weapon && !u.schutz && hypot(u.x - bei.x, u.z - bei.z) < (this.def.schleichen?.vergessen === undefined ? 45 : 30));
    this.ruhig = 0;
    for (const u of us) { this.jagd.set(u.id, { x: u.x, z: u.z, script: u.script }); u.script = 'angriff'; u.scriptTo = null; }
    if (us.length) this.w.moveGroup(us, bei.x, bei.z, true);
  }
  private rauschen(): void {
    let d = Infinity;
    for (const s of this.group(this.def.sender!)) for (const u of this.w.units) if (u.side === 0) d = Math.min(d, hypot(u.x - s.x, u.z - s.z));
    this.state.rauschen = d === Infinity ? 0 : Math.min(1, Math.max(0, 1 - (d - 12) / 90));
  }

  // ------------------------------------------------------------------ Licht, Eis, Weichen, fremde Schlacht, Brücke

  private brueckenorte: Vec2[] | null = null;
  private gefechte: [string, string][] = [];
  private schuss = false;

  leuchten(an: boolean): boolean {
    const { licht, wache } = this.state, d = this.def.licht;
    if (!licht || !d) return false;
    licht.an = an;
    for (const u of this.w.units) if (u.side === 0) {
      if (!this.tempo.has(u.id)) this.tempo.set(u.id, u.speed);
      u.speed = this.tempo.get(u.id)! * (an ? d.schnell : d.langsam);
    }
    if (wache && this.def.schleichen) wache.r = this.def.schleichen.r * (an ? 1.6 : 1);
    return true;
  }

  private brechen(e: NonNullable<MissionState['eis']>): void {
    const us = this.w.units.filter((u) => u.side === 0 && !u.dead && !u.air && !u.trupp && hypot(u.x - e.x, u.z - e.z) < e.r);
    let nah: Ent | null = null, bd = 9;
    for (const a of us) for (const b of us) if (a.id < b.id) { const d = hypot(a.x - b.x, a.z - b.z); if (d < bd) { bd = d; nah = b; } }
    e.riss = Math.max(0, e.riss + (nah ? TICK / 7 : -TICK / 12));
    if (e.riss < 1 || !nah) return;
    e.riss = 0.4;
    this.w.emit({ type: 'eisbruch', x: nah.x, z: nah.z });
    this.w.kill(nah, 1);
  }

  private stellen(q: MissionState['weichen'][number]): void {
    const da = (side: Side): boolean => this.w.units.some((u) => u.side === side && !u.dead && !u.air && (side === 0 || (u.weapon !== undefined && !u.schutz)) && hypot(u.x - q.x, u.z - q.z) <= q.r);
    q.an = da(0) && !da(1);
    for (const g of this.w.state.map.gleise ?? []) if (g.id === q.gleis) g.an = q.an;
  }

  private scheingefecht(a: string, b: string): void {
    if (this.state.wache?.alarm || this.state.ruhe) return;
    const A = this.group(a), B = this.group(b);
    for (const [us, them] of [[A, B], [B, A]] as const) for (const u of us) {
      if (!u.weapon || u.cool > 0) continue;
      const t = them.filter((o) => hypot(o.x - u.x, o.z - u.z) < Math.max(u.weapon!.range * 1.8, 50)), o = t[(u.id + this.w.state.tick) % Math.max(t.length, 1)];
      if (!o) continue;
      u.cool = u.weapon.cooldown * 1.5; u.aim = atan2(o.x - u.x, o.z - u.z);
      if (u.trupp && !u.walking) u.heading = u.aim;
      const q = this.w.state.tick % 7 - 3;
      this.w.emit({ type: 'shot', from: u.id, to: -1, kind: u.kind, x: u.x, z: u.z, tx: o.x + q * 0.7, tz: o.z - q * 0.5 });
    }
  }

  /** Eine Drohne des Schwarms ist durchgekommen */
  drohne(side: Side, x: number, z: number, r: number): void {
    const v = this.state.viadukt;
    if (v && side === 1 && this.w.bahn.bruecke().some((o) => hypot(o.x - x, o.z - z) < r)) v.hp = Math.max(0, v.hp - v.maxHp * 0.011);
  }

  // ------------------------------------------------------------------ Fracht, Grube, Zug als Basis

  private frachten(f: NonNullable<MissionState['fracht']>, d: NonNullable<MissionDef['fracht']>): void {
    const { w } = this, z = w.bahn.zug(d.zug), heim = this.spot(d.heim);
    f.rest = z ? z.wagen.filter((a) => a === 'luefter').length : 0;
    for (const u of this.group(d.tag)) {
      if (u.last === 'luefter') {
        if (hypot(u.x - heim.x, u.z - heim.z) > d.r) { if (w.isIdle(u) && u.idle > 6) w.moveGroup([u], heim.x, heim.z, false); continue; }
        u.last = null; u.speed = this.tempo.get(u.id)!; f.heim++;
        const k = this.pendeln && f.rest > 0 ? this.wagen(d.zug, u) : null;
        if (k) w.moveGroup([u], k.x, k.z, false);
        continue;
      }
      const k = f.rest > 0 && !u.walking ? this.wagen(d.zug, u) : null;
      if (!k || hypot(k.x - u.x, k.z - u.z) > 9) { this.laden.delete(u.id); continue; }
      const t = (this.laden.get(u.id) ?? 0) + TICK;
      this.laden.set(u.id, t);
      if ((w.state.tick + u.id) % 14 === 0) w.emit({ type: 'repair', from: u.id, to: -1, x: u.x, z: u.z, tx: k.x, tz: k.z });
      if (t < d.sekunden) continue;
      this.laden.delete(u.id);
      z!.wagen[k.i] = 'leer'; f.rest--;
      this.tempo.set(u.id, u.speed);
      u.last = 'luefter'; u.speed *= 0.62;
      w.moveGroup([u], heim.x, heim.z, false);
    }
  }
  private tempo = new Map<number, number>();
  /** nächster Wagen, auf dem noch ein Lüfter steht */
  private wagen(id: string, u: Vec2): { x: number; z: number; i: number } | null {
    const z = this.w.bahn.zug(id);
    if (!z) return null;
    const line = this.w.bahn.strecke(z);
    let best: { x: number; z: number; i: number } | null = null, bd = Infinity;
    z.wagen.forEach((a, i) => {
      if (a !== 'luefter') return;
      const o = wagenOrt(line, z.s, i), d = hypot(o.x - u.x, o.z - u.z);
      if (d < bd) { bd = d; best = { x: o.x, z: o.z, i }; }
    });
    return best;
  }

  private heben(g: NonNullable<MissionState['grube']>, d: NonNullable<MissionDef['grube']>): void {
    g.strom = this.taken(d.umspannwerk) > 0;
    for (const s of g.schaechte) {
      if (s.aus) continue;
      const b = this.w.ent(s.id), an = s.an && g.strom && !!b;
      s.luft = Math.min(1, Math.max(0, s.luft + (an ? 2 : g.strom ? -1 : -0.5) * TICK / (d.luft * this.luft)));
      if (an) { const n = Math.min(s.rest, d.jeSekunde * TICK); s.rest -= n; g.gerettet += n; if (s.rest <= 1e-6) { g.gerettet = g.gesamt - g.schaechte.reduce((q, o) => q + (o === s ? 0 : o.rest), 0); s.rest = 0; } }
      // ein leerer Schacht braucht weder Strom noch Luft
      if (s.rest === 0) { s.an = false; s.luft = 1; continue; }
      if (b && s.luft > 0) continue;
      s.aus = true; s.an = false; s.luft = 0;
      const offen = g.schaechte.filter((o) => !o.aus);
      for (const o of offen) o.rest += s.rest / offen.length;
      if (offen.length) s.rest = 0;
    }
  }
  /** Strom auf einen Schacht legen; sind schon genug an, geht der mit der meisten Luft aus */
  schalte(nr: number): boolean {
    const g = this.state.grube, s = g?.schaechte[nr];
    if (!g || !s || s.aus || s.rest <= 0) return false;
    if (s.an) { s.an = false; return true; }
    const an = g.schaechte.filter((o) => o.an);
    if (an.length >= g.zugleich) an.sort((a, b) => b.luft - a.luft)[0]!.an = false;
    s.an = true;
    return true;
  }

  private versorgen(d: NonNullable<MissionDef['zugbasis']>): void {
    const { w } = this, z = w.bahn.zug(d.zug);
    if (!z || z.kaputt) return;
    const line = w.bahn.strecke(z), orte = z.wagen.map((_, i) => wagenOrt(line, z.s, i));
    for (const u of w.units) {
      if (u.side !== 0 || u.dead || u.hp >= u.maxHp || w.state.time - u.lastHit < 2) continue;
      const o = orte.find((q) => hypot(q.x - u.x, q.z - u.z) <= d.r);
      if (!o) continue;
      u.hp = Math.min(u.maxHp, u.hp + u.maxHp * d.anteil * TICK * 10);
      if ((w.state.tick / 10 + u.id) % 3 === 0) w.emit({ type: 'repair', from: -1, to: u.id, x: o.x, z: o.z, tx: u.x, tz: u.z });
    }
  }

  // ------------------------------------------------------------------ Ziele

  private checkGoals(): boolean {
    let changed = false;
    for (const g of this.goals) {
      if (!g.known || g.fort || g.state.status !== 'offen') continue;
      // beide immer prüfen, damit Haltezeiten in jedem Schritt weiterlaufen
      const done = this.test(g.def.done), failed = (g.def.fail !== undefined && this.test(g.def.fail)) || (g.def.frist !== undefined && this.state.uhr >= g.seit + g.def.frist - 1e-6);
      if (!done && !failed) continue;
      g.state.status = done ? 'erfuellt' : 'gescheitert';
      this.w.emit({ type: 'objective', id: g.def.id, status: g.state.status });
      changed = true;
    }
    return changed;
  }

  private lost(): boolean {
    if (this.goals.some((g) => !g.state.optional && g.state.status === 'gescheitert')) return true;
    const bauten = this.w.buildings.filter((e) => e.side === 0), truppe = this.truppe().some(([u]) => u.side === 0);
    // Ein übernommenes Missionsgebäude, das nichts ausbilden kann, ist keine Basis: Allein damit ginge es nie zu Ende
    const basis = bauten.some((e) => !e.beute || this.state.allowed.units.some((k) => madeAt(k, e.kind)));
    if (this.def.start.player === 'basis') return !basis && !(bauten.length > 0 && truppe);
    // Ohne Startbasis zählen die Einheiten; eine unterwegs gegründete Basis hält die Mission am Leben, solange sie ausbilden darf
    return !truppe && !(this.state.allowed.units.length > 0 && basis);
  }

  /** Alle Einheiten mit ihrem Standort, auch die in Häusern und Fahrzeugen: Die stehen nicht in der Liste der Welt */
  private truppe(): [Ent, Ent][] {
    const an = (o: Ent): [Ent, Ent][] => o.riders.map((u) => [u, o]);
    return [...this.w.units.flatMap((u): [Ent, Ent][] => [[u, u], ...an(u)]), ...this.w.buildings.flatMap(an)];
  }

  private list(): void { this.state.objectives = this.goals.filter((g) => g.known && !g.fort).map((g) => g.state); }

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
      if (g.def.done.type === 'erobert') s.marker = this.marker(g.def);
      if (g.def.clock !== undefined) s.timeLeft = Math.max(0, g.def.clock - this.state.uhr);
      else if (g.def.frist !== undefined) s.timeLeft = Math.max(0, g.seit + g.def.frist - this.state.uhr);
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
      case 'arbeit': return [this.werk.get(c)?.t ?? 0, c.seconds];
      case 'erobert': return many(this.taken(c.tag), c.count ?? this.tags.get(c.tag)?.length ?? 0);
      case 'angekommen': return many(this.angekommen(c.tag), c.count);
      case 'fracht': return c.unterwegs ? null : [this.state.fracht?.heim ?? 0, c.count];
      case 'geborgen': return many(this.bergung.get(c.tag ?? '') ?? 0, c.count);
      case 'gerettet': return [this.state.grube?.gerettet ?? 0, c.count];
      // „drei kommen an und keiner bleibt zurück“: gezählt wird die Ankunft
      case 'all': { const an = c.of.find((o) => o.type === 'angekommen'); if (an) return this.count(an); }
      // „bis zum Ende und keiner entkommt“ lässt sich nicht zählen
      if (c.of.some((o) => o.type === 'not')) return null;
      // „bis alle anderen Ziele erfüllt sind“: Die Zahl stünde sonst hinter etwas ganz anderem
      if (c.of.every((o) => o.type === 'objective')) return null;
      return c.of.length === 1 ? this.count(c.of[0]!) : many(c.of.filter((o) => this.test(o)).length, c.of.length);
      default: return null;
    }
  }

  /** Zielgebiet; ist das Ziel eine Marke, deren Gebäude verrückt wurden, wandert es mit */
  private marker(def: ObjectiveDef): ObjectiveState['marker'] {
    if (!def.marker) return null;
    const p = this.spot(def.marker.at), r = def.marker.r;
    if (def.done.type === 'dead') {
      const bs = (this.tags.get(def.done.tag) ?? []).map((id) => this.w.ent(id)!).filter((e) => e.isBuilding);
      if (bs.length && bs.some((b) => hypot(b.x - p.x, b.z - p.z) > r)) {
        const x = bs.reduce((s, b) => s + b.x, 0) / bs.length, z = bs.reduce((s, b) => s + b.z, 0) / bs.length;
        return { x, z, r: Math.max(r, ...bs.map((b) => hypot(b.x - x, b.z - z) + b.radius)) };
      }
    }
    // Bei mehreren Gebäuden zeigt die Markierung auf eines, das noch dem Gegner gehört
    if (def.done.type === 'erobert') {
      const b = this.group(def.done.tag).find((e) => e.isBuilding && e.side === 1);
      if (b && hypot(b.x - p.x, b.z - p.z) > r) return { x: b.x, z: b.z, r };
    }
    return { x: p.x, z: p.z, r };
  }

  // ------------------------------------------------------------------ Bedingungen

  private test(c: Condition): boolean {
    const { w } = this, now = this.state.uhr + 1e-6;
    switch (c.type) {
      case 'time': return now >= c.at;
      case 'after': { const t = this.fired.get(c.trigger); return t !== undefined && now >= t + c.seconds; }
      case 'objective': return this.goals.some((g) => g.def.id === c.id && g.state.status === c.status);
      case 'mined': return w.state.players[0].stats.mined >= c.amount;
      case 'have': return this.owned(c) >= c.count;
      case 'dead': { const all = this.tags.get(c.tag)?.length ?? 0; return all > 0 && this.fallen(c.tag) >= (c.count ?? all); }
      case 'inZone': return this.inside(this.spot(c.at), c.r, c.side ?? 0, c.tag) >= c.count;
      case 'hold': return this.held(c);
      case 'arbeit': return this.gearbeitet(c);
      case 'erobert': { const all = this.tags.get(c.tag)?.length ?? 0; return all > 0 && this.taken(c.tag) >= (c.count ?? all); }
      case 'wahl': return this.antwort.get(c.frage) === c.wahl;
      case 'zug': {
        const z = w.bahn.zug(c.id);
        if (c.ist === 'ziel') return w.bahn.da.has(c.id);
        if (c.ist === 'kaputt') return w.bahn.schrott.has(c.id);
        return z !== undefined && (c.ist === 'neben' ? z.gleis !== null : z.v < 0.05);
      }
      case 'zugbei': { const z = w.bahn.zug(c.id); return (!z && w.bahn.da.has(c.id)) || (z !== undefined && z.s >= c.ab * w.bahn.lang); }
      case 'zugschaden': { const z = w.bahn.zug(c.id); return z !== undefined && z.maxHp > 0 && z.hp <= c.unter * z.maxHp; }
      case 'alarm': return this.state.wache?.alarm === true;
      case 'folge': return w.folgen.includes(c.id);
      case 'ruinen': { let n = 0; for (const h of w.state.houses.values()) if (h.ruine) n++; return n >= c.count; }
      case 'szene': return this.gesehen.has(c.id);
      case 'angekommen': return this.angekommen(c.tag) >= c.count;
      case 'fracht': return (c.unterwegs ? this.group(this.def.fracht!.tag).filter((e) => e.last === 'luefter').length : this.state.fracht!.heim) >= c.count;
      case 'geborgen': return (this.bergung.get(c.tag ?? '') ?? 0) >= c.count;
      case 'gerettet': return (this.state.grube?.gerettet ?? 0) >= c.count - 1e-6;
      case 'schachtaus': return (this.state.grube?.schaechte.filter((s) => s.aus).length ?? 0) >= c.count;
      case 'gleisheil': return this.state.gleisbruch.some((g) => g.id === c.id && g.heil);
      case 'runden': return (w.bahn.runden.get(c.id) ?? 0) >= c.count;
      case 'viadukt': return this.state.viadukt !== null && this.state.viadukt.hp <= c.unter * this.state.viadukt.maxHp;
      case 'geschossen': return this.schuss;
      case 'not': return !this.test(c.of);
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
      const near = (e: Ent): boolean => hypot(e.x - p.x, e.z - p.z) <= c.r;
      const clear = w.units.some((u) => u.side === 0 && near(u))
        && !w.units.some((u) => u.side === 1 && u.weapon && near(u)) && !w.buildings.some((b) => b.side === 1 && b.weapon && near(b));
      h.t = clear ? h.t + TICK : 0;
      h.tick = tick;
    }
    return h.t >= c.seconds - 1e-6;
  }

  /** Steht die Einheit an einem offenen Arbeitsort? Dann läuft sie nicht von selbst weg, um anderswo zu reparieren. */
  amWerk(u: Ent): boolean {
    return u.side === 0 && this.goals.some((g) => {
      const c = g.def.done;
      if (c.type !== 'arbeit' || c.kind !== u.kind || !g.known || g.fort || g.state.status !== 'offen') return false;
      const p = this.spot(c.at);
      return hypot(u.x - p.x, u.z - p.z) <= c.r;
    });
  }

  private gearbeitet(c: Condition & { type: 'arbeit' }): boolean {
    const { w } = this, tick = w.state.tick, p = this.spot(c.at);
    let h = this.werk.get(c);
    if (!h) this.werk.set(c, (h = { t: 0, tick: -1 }));
    if (h.tick !== tick) {
      h.tick = tick;
      let n = 0;
      for (const u of w.units) if (u.side === 0 && u.kind === c.kind && !u.walking && hypot(u.x - p.x, u.z - p.z) <= c.r) {
        n++;
        if (!u.air && (tick + u.id) % 10 === 0) w.emit({ type: 'repair', from: u.id, to: -1, x: u.x, z: u.z, tx: p.x, tz: p.z });
      }
      h.t = Math.min(c.seconds, h.t + TICK * Math.min(n, 3));
    }
    return h.t >= c.seconds - 1e-6;
  }
  private group(tag: string): Ent[] { return (this.tags.get(tag) ?? []).map((id) => this.w.ent(id)).filter((e): e is Ent => e !== undefined && !e.dead); }
  private angekommen(tag: string): number { return (this.tags.get(tag) ?? []).filter((id) => this.fort.has(id)).length; }
  private taken(tag: string): number { return this.group(tag).filter((e) => e.isBuilding && e.side === 0).length; }

  private owned(c: Condition & { type: 'have' }): number {
    const { kind, side = 0 } = c, p = c.at && this.spot(c.at), r = c.r ?? 14;
    let n = 0;
    for (const [e, ort] of isUnitKind(kind) ? this.truppe() : this.w.buildings.map((b): [Ent, Ent] => [b, b])) {
      if (e.side === side && e.kind === kind && e.progress >= 1 && (!p || hypot(ort.x - p.x, ort.z - p.z) <= r)) n++;
    }
    return n;
  }

  private fallen(tag: string): number {
    let n = 0;
    for (const id of this.tags.get(tag) ?? []) if (this.w.ent(id)?.side !== this.owner.get(id) && !this.w.carried(id) && !this.fort.has(id)) n++;
    return n;
  }

  private inside(p: Vec2, r: number, side: Side, tag?: string): number {
    const ids = tag === undefined ? null : this.tags.get(tag) ?? [];
    let n = 0;
    for (const u of this.w.units) if (u.side === side && hypot(u.x - p.x, u.z - p.z) <= r && (!ids || ids.includes(u.id))) n++;
    return n;
  }

  // ------------------------------------------------------------------ Aktionen

  private dress(u: Ent, p: { order?: 'angriff' | 'posten' | 'streife'; route?: Spot[]; schutz?: boolean; look?: Side; last?: Last; tracht?: FactionId }): void {
    if (p.order) u.script = p.order;
    if (p.route) u.route = p.route.map((s) => this.spot(s));
    if (p.schutz) u.schutz = true;
    if (p.look !== undefined) u.look = p.look;
    if (p.tracht) u.tracht = p.tracht;
    if (p.last) { u.last = p.last; u.fuhre = true; }
  }
  private mark(tag: string | undefined, e: Ent): void {
    if (tag === undefined) return;
    this.owner.set(e.id, e.side);
    if (tag === this.def.fracht?.tag) e.fuhre = true;
    if (e.isBuilding && this.beute.has(tag)) e.beute = true;
    const l = this.tags.get(tag);
    if (l) l.push(e.id); else this.tags.set(tag, [e.id]);
  }

  /** Anzahl nach Schwierigkeit; eigene Einheiten, Einzelstücke und einzeln gezählte Marken bleiben, wie sie sind */
  private strength(side: Side, n: number, tag?: string): number {
    if (side === 0 || n <= 1 || (tag !== undefined && this.counted.has(tag))) return n;
    const stufe = this.w.difficulty, neu = this.w.zuschlag ? this.def.zuschlag : undefined, ueblich = (d: Difficulty): number => Math.max(n, Math.floor(n * FOES[d] + 0.5));
    if (!neu || stufe === 'leicht') return ueblich(stufe);
    const mittel = neu.mittel === undefined ? ueblich('normal') : n + this.dazu('mittel', n * neu.mittel);
    if (stufe === 'normal') return mittel;
    // schwer baut auf mittel auf und ist deshalb nie leichter
    return neu.schwer === undefined ? Math.max(mittel, ueblich('schwer')) : mittel + this.dazu('schwer', n * neu.schwer);
  }
  /** ganze Einheiten aus einem Zuschlag; der Bruchteil wandert in die nächste Gruppe */
  private dazu(stufe: 'mittel' | 'schwer', mehr: number): number {
    const summe = this.rest[stufe] + mehr, ganz = Math.floor(summe + 1e-9);
    this.rest[stufe] = summe - ganz;
    return ganz;
  }

  private act(a: Action): void {
    const { w } = this;
    switch (a.type) {
      case 'radio': w.emit({ type: 'radio', speaker: a.speaker, text: a.text, ...(a.falsch ? { falsch: true } : {}) }); return;
      case 'reveal': {
        const g = this.goals.find((o) => o.def.id === a.objective);
        if (!g || g.known) return;
        g.known = true; g.seit = this.state.uhr;
        this.list();
        w.emit({ type: 'objective', id: g.def.id, status: 'neu' });
        return;
      }
      case 'entfaellt': {
        const g = this.goals.find((o) => o.def.id === a.objective);
        if (g) g.fort = true;
        this.list();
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
      case 'scout': { const p = this.spot(a.at); w.scoutArea(p.x, p.z, a.r); return; }
      case 'szene': this.zeige(a.id); return;
      case 'frage': this.vorgabe = a.sonst; this.state.frage = { id: a.id, text: a.text, optionen: [...a.optionen], rest: a.zeit, von: a.zeit }; return;
      case 'zug': {
        const z = w.bahn.stelle(a.id, a.wagen, a.ab, a.richtung ?? 1, a.hp ?? 0, a.licht !== false);
        if (a.gleis !== undefined) z.gleis = a.gleis;
        if (a.runde !== undefined) w.bahn.kreisen(a.id, a.runde);
        if (a.tempo) { z.v = a.tempo; w.bahn.fahre(a.id, a.tempo, a.bis ?? null); }
        return;
      }
      case 'fahr': {
        w.bahn.fahre(a.id, a.tempo, a.bis ?? null);
        const z = w.bahn.zug(a.id);
        if (z && a.hp !== undefined) z.hp = z.maxHp = a.hp;
        return;
      }
      case 'zugweg': w.bahn.weg(a.id); return;
      case 'weiche': for (const g of w.state.map.gleise ?? []) if (g.id === a.gleis) g.an = a.an; return;
      case 'lawine': w.bahn.lawine(this.spot(a.von), this.spot(a.nach), a.r); return;
      case 'gefecht': this.gefechte.push([a.a, a.b]); return;
      case 'eis': { const p = this.spot(a.at); this.state.eis = { x: p.x, z: p.z, r: a.r, riss: 0 }; return; }
      case 'viaduktschaden': { const v = this.state.viadukt; if (v) v.hp = Math.max(0, v.hp - v.maxHp * a.anteil); return; }
      case 'sammeln': {
        const p = this.spot(a.at), frei = a.ausser === undefined ? [] : this.tags.get(a.ausser) ?? [];
        for (const u of w.units) {
          if (u.side !== 0 || u.dead || frei.includes(u.id)) continue;
          w.finish(u);
          if (hypot(u.x - p.x, u.z - p.z) > a.r) w.setze(u, p.x, p.z);
        }
        return;
      }
      case 'ruhe': this.state.ruhe = a.an; return;
      case 'seite':
        for (const e of this.group(a.tag)) { w.ueberlaufen(e, a.side); this.owner.set(e.id, a.side); if (!e.isBuilding && a.side === 1) e.script = 'angriff'; }
        return;
      case 'weg': for (const e of this.group(a.tag)) w.kill(e, null); return;
      case 'schutz': for (const e of this.group(a.tag)) e.schutz = a.an; return;
      case 'merke': if (!this.state.merke.includes(a.id)) this.state.merke.push(a.id); return;
      case 'schlag': w.schlag(a.side, a.power, this.spot(a.von), this.spot(a.at)); return;
      case 'wache': {
        if (a.modus === 'aus') this.state.wache = null;
        else if (a.modus === 'neu') { this.state.wache = this.def.schleichen ? { r: this.def.schleichen.r, stand: 0, alarm: false } : null; if (this.state.licht) this.leuchten(this.state.licht.an); }
        else { const u = w.units.find((o) => o.side === 0); if (u) this.alarm(u); }
        return;
      }
      case 'baue': { const b = w.placeBuilding(a.kind, a.side, this.spot(a.at)); if (a.schutz) b.schutz = true; this.mark(a.tag, b); return; }
      case 'ausgang': this.ausgaenge.push({ tag: a.tag, at: this.spot(a.at), r: a.r }); return;
      case 'wrack': this.wrack(a); return;
      case 'luft': this.luft = a.faktor; return;
      case 'pendeln': this.pendeln = a.an; return;
      case 'gleisbruch': this.state.gleisbruch.push({ id: a.id, ab: a.ab, heil: false }); return;
      case 'gleisheil': { const g = this.state.gleisbruch.find((o) => o.id === a.id); if (g) g.heil = true; return; }
      case 'beschuss': { const p = this.spot(a.at); w.bahn.beschuss(p, a.r, a.n, a.sekunden); }
    }
  }

  private reinforce(a: Action & { type: 'spawn' }): void {
    const at = this.spot(a.at), us: Ent[] = [];
    for (const [kind, n] of Object.entries(a.units) as [UnitKind, number][]) for (let i = 0, m = this.strength(a.side, n, a.tag); i < m; i++) {
      const u = this.w.placeUnit(kind, a.side, at.x, at.z);
      this.mark(a.tag, u);
      us.push(u);
    }
    for (const u of us) this.dress(u, a);
    if (!us.length || !a.order || a.order !== 'angriff') return;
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
        const d = base && e.kind === 'kommando' ? -1 : hypot(e.x - from.x, e.z - from.z);
        if (d < bd) { bd = d; best = e; }
      }
      if (best) break;
    }
    return best && { x: best.x, z: best.z };
  }

  /** Angreifer ohne Aufgabe: am festen Ziel Stellung beziehen, sonst das nächste Opfer suchen */
  private lead(): void {
    for (const u of this.w.units) if (u.script === 'streife' && u.route.length && !u.dead && this.w.isIdle(u)) {
      const p = u.route[u.station++ % u.route.length]!;
      this.w.moveGroup([u], p.x, p.z, false);
    }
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
