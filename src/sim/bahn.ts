import type { GameMap, Vec2, WagenArt, Zug } from '../shared/types';
import { TICK } from '../shared/data';
import { LAWINE_DAUER, LAWINE_WARNUNG, WAGEN, bahn, laenge, ortAuf, wagenOrt, zugStrecke } from '../shared/gleise';
import type { MissionDef } from '../campaign/types';
import { TILE, lineDist } from './map';
import { smooth, type SaltSpot } from './kartenwerkzeug';
import type { World } from './world';

/** Beschleunigen und Bremsen in m/s² */
const ANZUG = 1.6, BREMSE = 2.2;
/** Abstand des Abstellgleises vom Hauptgleis und Länge der Weiche */
const ABSTAND = 6.5, WEICHE = 20;

/** Abstellgleise der Mission trassieren: Gelände ebnen, Fels und Salz räumen. Muss vor der Wegsuche geschehen. */
export function legeGleise(map: GameMap, defs: NonNullable<MissionDef['gleise']>, salts: SaltSpot[]): void {
  map.gleise = [];
  const m = map.n + 1;
  for (const d of defs) {
    const richtung = d.richtung ?? 1, line = bahn(map, richtung), ab = d.ab * laenge(line), punkte: Vec2[] = [];
    for (let k = 0; k <= d.laenge; k += 2) {
      const o = ortAuf(line, ab + k), q = ABSTAND * smooth(k / WEICHE) * d.seite;
      punkte.push({ x: o.x - Math.cos(o.heading) * q, z: o.z + Math.sin(o.heading) * q });
    }
    map.gleise.push({ id: d.id, ab, richtung, punkte, an: false });
    for (let iz = 1; iz < map.n; iz++) for (let ix = 1; ix < map.n; ix++) {
      const k = 1 - smooth((lineDist(punkte, ix * TILE, iz * TILE) - 3) / 4), i = iz * m + ix;
      if (k > 0) map.heights[i] = map.heights[i]! + (0.35 - map.heights[i]!) * k;
    }
    for (let iz = 1; iz < map.n - 1; iz++) for (let ix = 1; ix < map.n - 1; ix++) {
      if (lineDist(punkte, (ix + 0.5) * TILE, (iz + 0.5) * TILE) < 3) map.blocked[iz * map.n + ix] = 0;
    }
    map.rocks = map.rocks.filter((r) => lineDist(punkte, r.x, r.z) > 3.5 + r.r);
    for (let i = salts.length - 1; i >= 0; i--) if (lineDist(punkte, salts[i]!.x, salts[i]!.z) < 4) salts.splice(i, 1);
  }
}

/** Tal unter der Bahn ausheben: flach genug, dass Fahrzeuge hinunter und wieder herauf kommen */
export function graebeTal(map: GameMap, d: NonNullable<MissionDef['viadukt']>): void {
  const lang = laenge(map.rail), von = d.von * lang, bis = d.bis * lang, m = map.n + 1, a = ortAuf(map.rail, von), b = ortAuf(map.rail, bis);
  map.viadukt = { von, bis, tief: d.tief };
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
  for (let iz = 1; iz < map.n; iz++) for (let ix = 1; ix < map.n; ix++) {
    // 0 an beiden Widerlagern, 1 in der Talmitte
    const t = ((ix * TILE - a.x) * dx + (iz * TILE - a.z) * dz) / l / l, i = iz * m + ix;
    if (t <= 0 || t >= 1) continue;
    map.heights[i] = map.heights[i]! - d.tief * smooth(Math.min(t, 1 - t) / 0.42);
  }
}

/** Züge und Lawinen einer Mission */
export class Bahn {
  private ziele = new Map<string, { tempo: number; bis: number | null }>();
  /** Züge, die ihr Ziel erreicht oder die Karte verlassen haben */
  readonly da = new Set<string>();
  readonly schrott = new Set<string>();
  /** Durchfahrten je Zug und wer gerade auf die Rückkehr wartet */
  readonly runden = new Map<string, number>();
  private kreise = new Map<string, number>();
  private warten: { t: number; z: Zug; tempo: number }[] = [];
  private salve: { t: number; x: number; z: number }[] = [];

  constructor(private w: World) {}

  strecke(z: Zug): Vec2[] { return zugStrecke(this.w.state.map, z); }
  /** Länge der Bahnlinie in Metern */
  get lang(): number { return laenge(this.w.state.map.rail); }
  zug(id: string): Zug | undefined { return this.w.state.zuege.find((z) => z.id === id); }

  stelle(id: string, wagen: WagenArt[], ab: number, richtung: 1 | -1, hp: number, licht: boolean): Zug {
    this.w.state.zuege = this.w.state.zuege.filter((z) => z.id !== id);
    this.da.delete(id); this.schrott.delete(id); this.ziele.delete(id);
    const s = ab * this.lang, z: Zug = { id, wagen: [...wagen], s, ps: s, v: 0, richtung, gleis: null, hp, maxHp: hp, licht, kaputt: false };
    this.w.state.zuege.push(z);
    return z;
  }
  kreisen(id: string, pause: number): void { this.kreise.set(id, pause); }
  fahre(id: string, tempo: number, bis: number | null): void {
    this.da.delete(id);
    this.ziele.set(id, { tempo, bis: bis === null ? null : bis * this.lang });
  }
  weg(id: string): void { this.w.state.zuege = this.w.state.zuege.filter((z) => z.id !== id); this.ziele.delete(id); }

  /** Punkt versatz Meter hinter der Zugspitze */
  ort(id: string, versatz = 0): Vec2 | null {
    const z = this.zug(id);
    return z ? ortAuf(this.strecke(z), z.s - versatz) : null;
  }

  step(): void {
    const { state } = this.w;
    for (const z of [...state.zuege]) this.fahr(z);
    for (const o of [...this.warten]) if (state.time >= o.t) {
      this.warten.splice(this.warten.indexOf(o), 1);
      const z = this.stelle(o.z.id, o.z.wagen, 0, o.z.richtung === 1 ? -1 : 1, o.z.maxHp, o.z.licht);
      z.hp = o.z.hp; z.v = o.tempo;
      this.fahre(z.id, o.tempo, null);
    }
    for (const l of state.lawinen) this.rutsche(l);
    while (this.salve.length && this.salve[0]!.t <= state.time) { const h = this.salve.shift()!; this.w.emit({ type: 'hit', x: h.x, z: h.z, splash: 3 }); }
  }

  private fahr(z: Zug): void {
    const { state } = this.w, ziel = this.ziele.get(z.id), line = this.strecke(z), lang = laenge(line);
    z.ps = z.s;
    let want = z.kaputt || !ziel ? 0 : ziel.tempo;
    // auf dem Abstellgleis steht am Ende ein Prellbock
    const halt = z.gleis !== null ? lang - 3 : ziel?.bis ?? null;
    if (halt !== null) want = Math.min(want, Math.sqrt(Math.max(0, 2 * BREMSE * (halt - z.s))));
    if (z.v < want) z.v = Math.min(want, z.v + ANZUG * TICK);
    // vor einem Haltepunkt darf er nicht darüber hinausrutschen
    else z.v = Math.max(want, z.v - (halt !== null && want < 12 ? 60 : BREMSE) * TICK);
    const vorher = z.s;
    z.s += z.v * TICK;
    if (halt !== null && halt - z.s < 0.3) { z.v = 0; if (ziel && !this.da.has(z.id)) this.da.add(z.id); }
    if (z.gleis === null) for (const g of state.map.gleise ?? []) if (g.an && g.richtung === z.richtung && vorher < g.ab && z.s >= g.ab) { z.gleis = g.id; break; }
    if (z.s - z.wagen.length * WAGEN > lang + 4) {
      const pause = this.kreise.get(z.id);
      this.runden.set(z.id, (this.runden.get(z.id) ?? 0) + 1);
      if (pause !== undefined && ziel) this.warten.push({ t: state.time + pause, z, tempo: ziel.tempo }); else this.da.add(z.id);
      this.weg(z.id);
      return;
    }
    if (z.v > 0.3) this.raeume(z, line);
    if (z.maxHp > 0 && !z.kaputt) this.unterFeuer(z, line);
  }

  /** Wer auf den Schienen steht, springt zur Seite */
  private raeume(z: Zug, line: Vec2[]): void {
    for (const u of this.w.units) {
      if (u.dead || u.air) continue;
      for (let i = 0; i < z.wagen.length; i++) {
        const o = wagenOrt(line, z.s, i), dx = u.x - o.x, dz = u.z - o.z;
        if (Math.abs(dx) > 7 || Math.abs(dz) > 7) continue;
        const sin = Math.sin(o.heading), cos = Math.cos(o.heading), quer = dx * cos - dz * sin, entlang = dx * sin + dz * cos, frei = 1.7 + u.radius;
        if (Math.abs(entlang) > WAGEN / 2 + 1.5 || Math.abs(quer) >= frei) continue;
        const s = (quer >= 0 ? 1 : -1) * Math.min(frei - Math.abs(quer), 16 * TICK), x = u.x + cos * s, y = u.z - sin * s;
        if (!this.w.nav.isSolid(x, y)) { u.x = x; u.z = y; }
        break;
      }
    }
  }

  /** Gegner ohne besseres Ziel schießen auf den Zug */
  private unterFeuer(z: Zug, line: Vec2[]): void { this.feuer(z.wagen.map((_, i) => wagenOrt(line, z.s, i)), (d) => this.schaden(z, d)); }
  /** Punkte der Brücke, die beschossen werden können */
  bruecke(): Vec2[] {
    const v = this.w.state.map.viadukt, out: Vec2[] = [];
    if (v) for (let s = v.von + 3; s < v.bis; s += 6) out.push(ortAuf(this.w.state.map.rail, s));
    return out;
  }
  feuer(orte: Vec2[], schaden: (d: number) => void): void {
    if (this.w.ruhe) return;
    for (const u of this.w.units) {
      if (u.side !== 1 || u.dead || !u.weapon || u.air || u.cool > 0 || u.targetId !== null || u.schutz) continue;
      for (const o of orte) {
        const d = Math.hypot(o.x - u.x, o.z - u.z);
        if (d > u.weapon.range) continue;
        u.cool = u.weapon.cooldown; u.aim = Math.atan2(o.x - u.x, o.z - u.z);
        if (u.trupp) u.heading = u.aim;
        this.w.emit({ type: 'shot', from: u.id, to: -1, kind: u.kind, x: u.x, z: u.z, tx: o.x, tz: o.z });
        schaden(u.weapon.damage);
        break;
      }
    }
  }
  schaden(z: Zug, dmg: number): void {
    z.hp = Math.max(0, z.hp - dmg);
    if (z.hp <= 0) this.entgleise(z);
  }
  entgleise(z: Zug): void {
    if (z.kaputt) return;
    z.kaputt = true; z.v = 0; this.schrott.add(z.id);
    const o = ortAuf(this.strecke(z), z.s);
    this.w.emit({ type: 'entgleist', zug: z.id, x: o.x, z: o.z });
  }

  // ------------------------------------------------------------------ Lawine

  /** Einschläge ohne Schaden, gleichmäßig über Zeit und Fläche verteilt */
  beschuss(p: Vec2, r: number, n: number, sekunden: number): void {
    for (let i = 0; i < n; i++) {
      const a = i * 2.399963, d = r * Math.sqrt((i + 0.5) / n);
      this.salve.push({ t: this.w.state.time + (sekunden * i) / n, x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d });
    }
    this.salve.sort((a, b) => a.t - b.t);
  }

  lawine(von: Vec2, nach: Vec2, r: number): void {
    const id = this.w.newId(), ab = this.w.state.time + LAWINE_WARNUNG;
    this.w.state.lawinen.push({ id, x: von.x, z: von.z, tx: nach.x, tz: nach.z, r, ab });
    this.w.emit({ type: 'lawine', id, x: von.x, z: von.z, tx: nach.x, tz: nach.z, r });
  }

  private rutsche(l: World['state']['lawinen'][number]): void {
    const t = (this.w.state.time - l.ab) / LAWINE_DAUER;
    if (t < 0 || t >= 1 + TICK / LAWINE_DAUER) return;
    const dx = l.tx - l.x, dz = l.tz - l.z, lang = Math.hypot(dx, dz) || 1, front = Math.min(t, 1) * (lang + l.r) - l.r * 0.5;
    const drin = (x: number, z: number, rand: number): boolean => {
      const s = ((x - l.x) * dx + (z - l.z) * dz) / lang, q = Math.abs((x - l.x) * dz - (z - l.z) * dx) / lang;
      return s > -l.r - rand && s < front + rand && s < lang + rand && q < l.r + rand;
    };
    for (const list of [this.w.units, this.w.buildings]) for (const e of list) if (!e.dead && !e.flying && drin(e.x, e.z, 0)) this.w.kill(e, null);
    if (t >= 1) this.w.verschuette((x, z) => drin(x, z, -0.6));
  }
}
