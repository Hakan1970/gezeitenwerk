import * as THREE from 'three';
import { BLOCKS, BLOCK_SPEED, DIVE, DRONES, blockDelay, blockRun, drillAt, lanePoint } from '../shared/superwaffen';
import { heightAt, tileIndex } from '../shared/terrain';
import { isSuper } from '../shared/data';
import type { Fire, GameEvent, GameMap, GameState, PowerId, PowerZone } from '../shared/types';
import type { Army } from './army';
import { SHAPE, type Decals, type Effects } from './fx';
import { SUN } from './materials';

import { gegner } from '../shared/seite';
type PowerEvent = Extract<GameEvent, { type: 'power' }>;
/** Vorwarnzeit des Trommelfeuers in Sekunden; das Gebiet steht so lange schon vor seinem Beginn (from) in state.zones */
const WARNUNG = 3;
/** Dasselbe für die Fähigkeiten aus Generalspunkten, wie ANFLUG in src/sim/powers.ts */
const VORLAUF: Partial<Record<PowerId, number>> = { trommelfeuer: WARNUNG, absetzung: 2.5, minensperre: 2.5, ausbruch: 2.5, grubengas: 1.5, tiefflug: 2.5, kurzschluss: 2 };
/** Tiefflug: halbe Länge des Streifens, Dauer, Abstand der Flieger, wie in src/sim/powers.ts */
const STREIFEN = 14, UEBERFLUG = 1.4, REIHE = 4.2;
/** Ringfarbe je Fähigkeit, gegnerische Gebiete bekommen einen roten Innenring */
const FARBE: Record<PowerId, [number, number, number]> = {
  aufklaerung: [0.55, 0.88, 1], versorgung: [0.4, 1, 0.5], trommelfeuer: [1, 0.22, 0.12], bergung: [1, 0.66, 0.2], konvoi: [0.95, 0.9, 0.6], funkstoerung: [0.72, 0.42, 1],
  absetzung: [0.35, 0.95, 0.85], minensperre: [1, 0.78, 0.2], ausbruch: [1, 0.55, 0.25], grubengas: [0.62, 0.95, 0.2], tiefflug: [0.86, 0.5, 1], kurzschluss: [0.45, 0.75, 1.3],
  steinschlag: [1, 0.62, 0.2], grubenbruch: [1, 0.4, 0.14], frachtschwarm: [0.86, 0.5, 1],
};
const M = new THREE.Matrix4(), L = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
const GRAU = [1, 1, 1];
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Sichtbare Seite der Kommandofähigkeiten: Gebietsringe, Flugzeug, Kisten, Einschläge, Bergung, Konvoi */
export class Zonen {
  /** Drohnen im Sturzflug und wie viele ihren Schwarm schon verlassen haben */
  private sturz: { t: number; x: number; z: number; shot: boolean; w: number; tint: number[] }[] = [];
  private weg = new Map<number, number>();

  constructor(private readonly map: GameMap, private readonly army: Army, private readonly dec: Decals, private readonly fx: Effects) {}

  draw(state: GameState, dt: number, time: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    this.stuerzen(dt);
    for (let i = 0; i < state.zones.length; i++) {
      const z = state.zones[i]!, pad = z.r + 12; if (state.time > z.until || z.r <= 0) continue;
      if (z.strike) { this.schlag(z, state, dt, time, vx0, vx1, vz0, vz1); continue; }
      // Fremde Gebiete sieht man dort, wo man hinsieht. Vor Trommelfeuer wird immer gewarnt.
      const sicht = state.fog[tileIndex(this.map, z.x, z.z)] === 2;
      if (z.side === gegner && !sicht && z.power !== 'trommelfeuer' && z.power !== 'tiefflug') continue;
      if (z.x < vx0 - pad || z.x > vx1 + pad || z.z < vz0 - pad || z.z > vz1 + pad) continue;
      this.zone(z, state, dt, time);
    }
    for (const f of state.fires) {
      if (f.x < vx0 - f.r || f.x > vx1 + f.r || f.z < vz0 - f.r || f.z > vz1 + f.r || state.time > f.until || state.fog[tileIndex(this.map, f.x, f.z)] !== 2) continue;
      this.brand(f, state, dt, time);
    }
  }

  /** Brennende Fläche: Glut am Boden, züngelnde Flammen, darüber dunkler Rauch. Viele Brände teilen sich die Teilchen. */
  private brand(f: Fire, state: GameState, dt: number, time: number): void {
    const a = Math.min((state.time - f.from) * 5, 1) * Math.min((f.until - state.time) * 0.6, 1), d = this.dec, teil = Math.min(1, 10 / state.fires.length) * this.fx.budget;
    d.onGround(SHAPE.disc, f.x, f.z, f.r * 1.15, 0, 0.13, 0.09, 0.07, 0.75 * a);
    d.onGround(SHAPE.glow, f.x, f.z, f.r * 1.7, 0, 1, 0.42, 0.1, (0.5 + 0.12 * Math.sin(time * 9 + f.id) + 0.08 * Math.sin(time * 23 + f.id * 2)) * a);
    for (let n = dt * 24 * f.r * a * teil; n > 0; n--) {
      if (Math.random() > n) break;
      const w = rand(0, 6.28), q = Math.sqrt(Math.random()) * f.r * 0.85, x = f.x + Math.sin(w) * q, z = f.z + Math.cos(w) * q, k = 1 - (q / f.r) * 0.45;
      this.fx.part(x, heightAt(this.map, x, z) + 0.25, z, rand(-0.2, 0.4), rand(1.4, 2.8) * k, rand(-0.2, 0.2), rand(0.4, 0.8), 0.85 * k, 0.2, 1, rand(0.36, 0.6), 0.09, 0.9, 0.45, 0);
    }
    if (Math.random() < dt * 3.2 * a * teil) this.fx.smoke(f.x + rand(-0.6, 0.6) * f.r, heightAt(this.map, f.x, f.z) + 1.3, f.z + rand(-0.6, 0.6) * f.r, 1.2, 0.85);
    if (Math.random() < dt * 1.5 * a * teil) this.fx.spark(f.x + rand(-0.5, 0.5) * f.r, heightAt(this.map, f.x, f.z) + 0.4, f.z + rand(-0.5, 0.5) * f.r, 1, 3);
  }

  private zone(z: PowerZone, state: GameState, dt: number, time: number): void {
    const [r, g, b] = FARBE[z.power], vor = VORLAUF[z.power] ?? 0, t = state.time - z.from + vor, rest = z.until - state.time, d = this.dec, a = Math.min(t * 4, 1) * Math.min(rest * 1.5, 1);
    if (z.side === gegner) this.army.circle(z.x, z.z, z.r * 0.95, -time * 2, 1, 0.2, 0.12, 0.5 * a, 0.45);
    if (z.power === 'aufklaerung') {
      this.army.circle(z.x, z.z, z.r, time * 2, r, g, b, 0.8 * a);
      this.flugzeug(z, t, rest, time);
    } else if (z.power === 'versorgung') {
      this.army.circle(z.x, z.z, z.r, time, r, g, b, 0.95 * a, 0.75);
      const puls = (t * 0.6) % 1; this.army.circle(z.x, z.z, z.r * (0.25 + 0.7 * puls), 0, r, g, b, 0.45 * a * (1 - puls), 0.5);
      const c = this.army.tints[z.side]!;
      for (let i = 0; i < 4; i++) { // Kisten fallen nacheinander vom Laster
        const w = i * 1.9 + z.id, x = z.x + Math.sin(w) * (0.7 + (i % 2) * 0.9), q = z.z + Math.cos(w) * (0.7 + (i % 2) * 0.9), k = Math.min(Math.max(t * 2.2 - i * 0.35, 0), 1); if (k <= 0) continue;
        const s = rest < 0.5 ? Math.max(rest * 2, 0.01) : 1; S.setScalar(s * (i % 2 ? 1 : 1.25));
        this.army.parts.kiste.push(M.compose(P.set(x, Math.max(heightAt(this.map, x, q) - 0.2) + 5 * (1 - k) * (1 - k), q), Q.setFromEuler(EU.set(0, w * 2.3, 0)), S), c, 1);
      }
      if (Math.random() < dt * 14) { const w = rand(0, 6.28), q = Math.sqrt(Math.random()) * z.r, x = z.x + Math.sin(w) * q, y = z.z + Math.cos(w) * q; this.fx.part(x, Math.max(heightAt(this.map, x, y)) + 0.3, y, 0, 1.5, 0, 1.1, 0.16, 0.05, 0.45, 1, 0.5, 0.9, 0.7, 0); }
    } else if (z.power === 'bergung') {
      // Suchring läuft nach außen; über jedem Wrack darin sprühen Funken, das Salz steigt als heller Staub auf
      const k = Math.min(t / Math.max(z.until - z.from, 0.1), 1);
      this.army.circle(z.x, z.z, z.r, time * 2, r, g, b, 0.9 * a); this.army.circle(z.x, z.z, Math.max(z.r * k, 0.6), -time * 4, 1, 0.9, 0.6, 0.7 * a, 0.5);
      for (const w of state.wrecks.values()) if (Math.hypot(w.x - z.x, w.z - z.z) < z.r && Math.random() < dt * 9) this.fx.schneiden(w.x + rand(-1, 1), heightAt(this.map, w.x, w.z) + rand(0.4, 1.3), w.z + rand(-1, 1));
      if (Math.random() < dt * 22) { const w = rand(0, 6.28), q = Math.sqrt(Math.random()) * z.r * k, x = z.x + Math.sin(w) * q, y = z.z + Math.cos(w) * q; this.fx.part(x, heightAt(this.map, x, y) + 0.3, y, 0, 2.2, 0, 1, 0.18, 0.05, 1, 0.92, 0.75, 0.9, 0.6, 0); }
    } else if (z.power === 'trommelfeuer') {
      const warn = t < WARNUNG, puls = 0.5 + 0.5 * Math.sin(t * (warn ? 9 + t * 4 : 5));
      this.army.circle(z.x, z.z, z.r, time, r, g, b, warn ? 0.6 + 0.4 * puls : 0.55 * Math.min(rest * 1.5, 1), warn ? 0.95 : 0.6);
      if (warn) { // der innere Ring schließt sich bis zum ersten Einschlag
        const k = t / WARNUNG; this.army.circle(z.x, z.z, Math.max(z.r * (1 - k), 0.8), 0, 1, 0.75, 0.3, 0.9, 0.6);
        d.onGround(SHAPE.feuer, z.x, z.z, 2.6, 0, r, g, b, 0.55 + 0.45 * puls);
        for (let i = 0; i < 4; i++) { const w = 0.785 + i * 1.571, s = Math.sin(w), c = Math.cos(w); d.onGround(SHAPE.chevron, z.x + s * z.r * 0.7, z.z + c * z.r * 0.7, 1.4, w + Math.PI, r, g, b, 0.5 + 0.5 * puls); }
      }
    } else if (z.power === 'absetzung' || z.power === 'minensperre') {
      // Ein Flugzeug zieht über das Ziel; Trupps und Minen kommen, wenn es genau darüber ist
      this.army.circle(z.x, z.z, z.r, time * 2, r, g, b, 0.85 * a);
      if (t < vor) for (let i = 0; i < 2; i++) d.onGround(SHAPE.wave, z.x, z.z, z.r * (1 - ((t * 0.8 + i * 0.5) % 1)) + 0.4, 0, r, g, b, 0.5 * a);
      this.ueberflug(z, z.x, z.z, z.id * 1.7, (t - vor) * 19, 11, time);
    } else if (z.power === 'ausbruch') {
      // Der Boden bebt und wölbt sich, dann bricht die Mannschaft durch
      const k = Math.min(t / vor, 1);
      this.army.circle(z.x, z.z, z.r, -time, r, g, b, 0.8 * a);
      d.onGround(SHAPE.disc, z.x, z.z, 0.8 + 2.4 * k, 0, 0.1, 0.07, 0.05, 0.85 * Math.min(rest, 1));
      d.onGround(SHAPE.glow, z.x, z.z, 1 + 3 * k, 0, 1, 0.42, 0.12, 0.5 * a * k);
      if (Math.random() < dt * (t < vor ? 10 + 22 * k : 5)) { const w = rand(0, 6.28), q = rand(0, 2.6) * k + 0.3, x = z.x + Math.sin(w) * q, y = z.z + Math.cos(w) * q, h = heightAt(this.map, x, y); this.fx.dust(x, h, y, 1.6 + k); if (t < vor && Math.random() < 0.4) this.fx.debris(x, h + 0.3, y, 1, 2, 0.35); }
    } else if (z.power === 'grubengas') {
      // Träge grünliche Schwaden dicht am Boden
      this.army.circle(z.x, z.z, z.r, time * 0.6, r, g, b, 0.8 * a, 0.7);
      d.onGround(SHAPE.disc, z.x, z.z, z.r, 0, 0.36, 0.46, 0.08, 0.3 * a);
      for (let n = dt * 34 * a * this.fx.budget; n > 0; n--) {
        if (Math.random() > n) break;
        const w = rand(0, 6.28), q = Math.sqrt(Math.random()) * z.r * 0.92, x = z.x + Math.sin(w) * q, y = z.z + Math.cos(w) * q;
        this.fx.part(x, heightAt(this.map, x, y) + rand(0.2, 0.7), y, rand(-0.5, 0.5), rand(0.12, 0.4), rand(-0.5, 0.5), rand(2, 3.4), 1, 2.7, rand(0.5, 0.62), rand(0.66, 0.76), 0.16, 0.34, 0.05, 0);
      }
    } else if (z.power === 'tiefflug') {
      // Leuchtender Streifen als Warnung, dann ziehen die Flieger mit Dauerfeuer darüber
      const w = z.kurs ?? 0, s = Math.sin(w), c = Math.cos(w), n = z.stufe ?? 1, breit = ((n - 1) / 2) * REIHE + 1.8, u = (t - vor) / UEBERFLUG, puls = 0.55 + 0.45 * Math.sin(time * 12), an = t < vor ? puls : Math.min(Math.max(1.4 - u, 0), 1) * 0.5;
      if (an > 0) for (let l = -STREIFEN; l <= STREIFEN; l += 2) for (const q of [-breit, breit]) d.onGround(SHAPE.dash, z.x + s * l + c * q, z.z + c * l - s * q, 0.8 * this.army.strich, w, r, g, b, 0.9 * an);
      if (t < vor) for (let i = -1; i <= 1; i++) d.onGround(SHAPE.pfeil, z.x + s * (i * 7 + ((time * 5) % 3)), z.z + c * (i * 7 + ((time * 5) % 3)), 1.3, w, r, g, b, 0.7 * puls);
      for (let i = 0; i < n; i++) {
        const q = (i - (n - 1) / 2) * REIHE, l = (u * 2 - 1) * STREIFEN - 7, fx = z.x + c * q, fz = z.z - s * q;
        this.ueberflug(z, fx, fz, w, l, 7.5 + i * 0.4, time);
        if (u > 0 && u < 1) for (let k = 0; k < 2; k++) {
          const f = Math.random(), x = fx + s * (l + 1.5 + 5.5 * f), y = fz + c * (l + 1.5 + 5.5 * f), h = heightAt(this.map, fx + s * (l + 7), fz + c * (l + 7)) + 7 * (1 - f);
          this.fx.part(x, h, y, s * 40, -48, c * 40, 0.07, 0.2, 0.08, 1, 0.75, 0.35, 1, 0.9, 0);
        }
      }
    } else if (z.power === 'kurzschluss') {
      if (t < vor) { // Ladung zieht sich zusammen
        const k = t / vor; this.army.circle(z.x, z.z, Math.max(z.r * (1 - k), 0.7), time * 5, r, g, b, 0.9, 0.9); this.army.circle(z.x, z.z, z.r, 0, r, g, b, 0.45, 0.5);
        d.onGround(SHAPE.glow, z.x, z.z, 1 + 2.5 * k, 0, r, g, b, 0.4 + 0.5 * k);
      } else {
        const e = t - vor; if (e < 0.7) { d.onGround(SHAPE.wave, z.x, z.z, 1 + (z.r / 0.7) * e, 0, r, g, b, 1.2 * (1 - e / 0.7)); d.onGround(SHAPE.glow, z.x, z.z, z.r * 1.2, 0, r, g, b, 1 - e / 0.7); }
        this.army.circle(z.x, z.z, z.r, time * 0.5, r, g, b, 0.45 * a, 0.45);
        if (Math.random() < dt * 14) { const w = rand(0, 6.28), q = Math.sqrt(Math.random()) * z.r, x = z.x + Math.sin(w) * q, y = z.z + Math.cos(w) * q; this.fx.zisch(x, heightAt(this.map, x, y) + rand(0.1, 1.4), y); }
      }
    } else if (z.power === 'funkstoerung') {
      const n = Math.round(z.r * 2.4);
      for (let i = 0; i < n; i++) { // zerhackter Ring: jedes Stück flackert für sich
        const f = Math.sin(time * 13 + i * 12.9898) * 43.7, k = f - Math.floor(f), w = (i / n) * 6.2832, q = z.r + (k - 0.5) * 0.9;
        d.onGround(SHAPE.dash, z.x + Math.sin(w) * q, z.z + Math.cos(w) * q, 0.74 * this.army.strich, w + Math.PI / 2 + (k - 0.5) * 0.7, r + 0.2 * k, g + 0.3 * k, b, (0.4 + 0.6 * k) * a);
      }
      const p = (time * 0.7) % 1; d.onGround(SHAPE.wave, z.x, z.z, 1 + 3 * p, 0, r, g, b, 0.8 * (1 - p) * a); d.onGround(SHAPE.wave, z.x, z.z, 1 + 3 * ((p + 0.5) % 1), 0, r, g, b, 0.8 * (1 - ((p + 0.5) % 1)) * a);
      if (Math.random() < dt * 9) { const w = rand(0, 6.28), q = Math.sqrt(Math.random()) * z.r, x = z.x + Math.sin(w) * q, y = z.z + Math.cos(w) * q; this.fx.zisch(x, Math.max(heightAt(this.map, x, y)) + rand(0.2, 1.8), y); }
    }
  }

  // ---- Superwaffen. Ihr Zielgebiet sehen immer beide Seiten.

  private schlag(z: PowerZone, state: GameState, dt: number, time: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    const now = state.time, s = z.strike!, [r, g, b] = FARBE[z.power], warn = now < z.from, puls = 0.5 + 0.5 * Math.sin(time * 7), k = Math.min((now - s.start) / (z.from - s.start), 1), rest = Math.min((z.until - now) * 1.5, 1);
    const bild = (x: number, q: number, pad = 6): boolean => x > vx0 - pad && x < vx1 + pad && q > vz0 - pad && q < vz1 + pad;
    if (z.power === 'steinschlag') {
      this.army.bahn(z.x, z.z, s.heading, time * 3, r, g, b, (warn ? 0.6 + 0.4 * puls : 0.35) * rest);
      for (let i = 0; i < BLOCKS; i++) {
        const auf = lanePoint(z.x, z.z, s.heading, i, 0), land = z.from + blockDelay(i), los = s.start + i * 0.35, wurf = 1.15 + ((i * 5) % 4) * 0.1;
        if (now < land) {
          const f = (now - los) / (land - los); if (f < 0) continue;
          const x = s.ox + (auf.x - s.ox) * f, q = s.oz + (auf.z - s.oz) * f; if (!bild(x, q, 40)) continue;
          const h = Math.max(heightAt(this.map, auf.x, auf.z)) + 6 * (1 - f) + 4 * 34 * f * (1 - f) + 1;
          this.brocken(x, h, q, s.heading, time * 3 + i, wurf);
          if (Math.random() < dt * 14) this.fx.dust(x, h - 0.4, q, 1.4);
          this.dec.onGround(SHAPE.disc, auf.x, auf.z, 0.6 + 1.5 * f, 0, 0.1, 0.08, 0.06, 0.55 * f);
          continue;
        }
        const d = blockRun(z, i, now), p = lanePoint(z.x, z.z, s.heading, i, d); if (!bild(p.x, p.z)) continue;
        const y = heightAt(this.map, p.x, p.z), rollt = d < s.reach[i]!, sink = Math.max(1 - (z.until - now) / 1.2, 0) * 2.2, hop = rollt ? Math.abs(Math.sin(d * 0.55 + i)) * 0.35 : 0;
        this.brocken(p.x, y + 1.15 * wurf + hop - sink, p.z, s.heading, (d / 1.15) + i, wurf);
        if (now - land < 0.12) { this.fx.explode(p.x, p.z, 1.3); }
        if (rollt && Math.random() < dt * 26) { this.fx.dust(p.x + rand(-1, 1), y, p.z + rand(-1, 1), 3); if (Math.random() < 0.35) this.dec.timed(SHAPE.disc, p.x, p.z, 1.2, 1.3, 9, 0.24, 0.18, 0.14, 0.5); }
        if (rollt) this.fx.bump(p.x, p.z, dt * 0.5 * (BLOCK_SPEED / 9));
      }
    } else if (z.power === 'grubenbruch') {
      if (warn) {
        this.army.circle(z.x, z.z, z.r, time * 2, r, g, b, 0.6 + 0.4 * puls, 0.95); this.army.circle(z.x, z.z, Math.max(z.r * (1 - k), 0.8), 0, 1, 0.75, 0.3, 0.9, 0.6);
        for (let i = 0; i < 4; i++) { const w = 0.785 + i * 1.571; this.dec.onGround(SHAPE.chevron, z.x + Math.sin(w) * z.r * 0.72, z.z + Math.cos(w) * z.r * 0.72, 1.5, w + Math.PI, r, g, b, 0.5 + 0.5 * puls); }
        // Die Maschine wirft über Tage eine Furche auf
        const p = drillAt(z, now); if (!bild(p.x, p.z)) return;
        const y = Math.max(heightAt(this.map, p.x, p.z));
        for (let n = Math.random() < dt * 40 ? 2 : 0; n > 0; n--) this.fx.dust(p.x + rand(-1.4, 1.4), y, p.z + rand(-1.4, 1.4), 2.8);
        if (Math.random() < dt * 9) this.dec.timed(SHAPE.disc, p.x + rand(-0.4, 0.4), p.z + rand(-0.4, 0.4), 1.3, 1.7, 14, 0.22, 0.15, 0.1, 0.6);
        if (Math.random() < dt * 7) this.fx.debris(p.x, y, p.z, 1, z.side, 0.5);
        this.dec.onGround(SHAPE.wave, p.x, p.z, 1 + 2.6 * ((time * 1.4) % 1), 0, r, g, b, 0.8 * (1 - ((time * 1.4) % 1)));
        this.fx.bump(p.x, p.z, dt * 0.45);
      } else {
        // Einbruch: dunkler Trichter, aus dem noch Staub steigt
        const auf = Math.min((now - z.from) * 2.5, 1); this.dec.onGround(SHAPE.disc, z.x, z.z, z.r * auf, 0, 0.09, 0.06, 0.05, 0.85 * rest); this.dec.onGround(SHAPE.disc, z.x, z.z, z.r * 0.62 * auf, 0, 0.03, 0.02, 0.02, 0.85 * rest);
        this.army.circle(z.x, z.z, z.r * auf, 0, 0.75, 0.52, 0.36, 0.6 * rest, 0.9);
        if (bild(z.x, z.z, z.r) && Math.random() < dt * 24) { const w = rand(0, 6.28), q = Math.sqrt(Math.random()) * z.r; this.fx.dust(z.x + Math.sin(w) * q, heightAt(this.map, z.x, z.z), z.z + Math.cos(w) * q, 3.4); }
      }
    } else {
      this.army.circle(z.x, z.z, z.r, time * 2, r, g, b, (warn ? 0.6 + 0.4 * puls : 0.6) * rest, 0.9);
      if (warn) this.army.circle(z.x, z.z, Math.max(z.r * (1 - k), 0.8), 0, 1, 0.75, 0.3, 0.8, 0.6);
      const c = this.army.tints[z.side]!, noch = DRONES - (this.weg.get(z.id) ?? 0), boden = Math.max(heightAt(this.map, z.x, z.z));
      for (let i = 0; i < noch; i++) {
        // Schwarm: zieht als langer Zug an und kreist dann in Lagen über dem Gebiet
        const f = Math.min(Math.max((now - s.start - i * 0.06) / (z.from - s.start - DRONES * 0.06), 0), 1), e = f * f * (3 - 2 * f), w = i * 2.4 + time * (0.5 + (i % 3) * 0.12), weit = z.r * (0.25 + 0.6 * ((i * 0.618) % 1));
        const kx = z.x + Math.sin(w) * weit, kz = z.z + Math.cos(w) * weit, x = s.ox + (kx - s.ox) * e + Math.sin(i * 5.1) * 3 * Math.sin(f * Math.PI), q = s.oz + (kz - s.oz) * e + Math.cos(i * 3.7) * 3 * Math.sin(f * Math.PI);
        if (!bild(x, q, 14)) continue;
        this.drohne(x, boden + Math.min(f * 9, 1) * (6.5 + (i % 5) * 0.8) + Math.sin(time * 2 + i) * 0.25, q, f < 1 ? s.heading : w + Math.PI / 2, 0.22, c);
      }
    }
  }
  private brocken(x: number, y: number, z: number, heading: number, dreh: number, mass: number): void {
    this.army.parts.brocken.push(M.compose(P.set(x, y, z), Q.setFromEuler(EU.set(dreh, heading, 0, 'YXZ')), S.setScalar(mass * 1.25)), GRAU, 1);
  }
  private drohne(x: number, y: number, z: number, kurs: number, neig: number, tint: number[]): void {
    this.army.parts.frachtdrohne.push(M.compose(P.set(x, y, z), Q.setFromEuler(EU.set(neig, kurs, 0, 'YXZ')), S.setScalar(1.15)), tint, 1);
  }

  /** Eine Drohne verlässt den Schwarm: entweder sie erreicht ihr Ziel, oder die Flugabwehr holt sie vorher herunter */
  drone(e: Extract<GameEvent, { type: 'drone' }>, state: GameState): void {
    const z = state.zones.find((o) => o.power === 'frachtschwarm' && Math.hypot(o.x - e.x, o.z - e.z) <= o.r + 1 && state.time >= o.from); if (!z) return;
    for (const id of this.weg.keys()) if (!state.zones.some((o) => o.id === id)) this.weg.delete(id);
    this.weg.set(z.id, (this.weg.get(z.id) ?? 0) + 1);
    this.sturz.push({ t: 0, x: e.x, z: e.z, shot: e.shot, w: rand(0, 6.28), tint: this.army.tints[z.side]! });
  }
  private stuerzen(dt: number): void {
    if (!this.sturz.length) return;
    for (const o of this.sturz) {
      o.t += dt; const f = o.t / DIVE, g = Math.max(heightAt(this.map, o.x, o.z)), x = o.x + Math.sin(o.w) * 7 * (1 - f), z = o.z + Math.cos(o.w) * 7 * (1 - f), h = g + 8 * (1 - f * f) + 0.5;
      if (o.shot && f > 0.45) { this.fx.explode(x, z, 0.6, h - g); this.fx.spark(x, h, z, 6, 5); o.t = 9; continue; }
      if (f < 1) this.drohne(x, h, z, o.w + Math.PI, 0.9, o.tint);
      if (Math.random() < dt * 20) this.fx.part(x, h, z, 0, 0.3, 0, 0.5, 0.15, 0.5, 0.6, 0.56, 0.62, 0.4, 0, 0);
    }
    this.sturz = this.sturz.filter((o) => o.t < DIVE);
  }
  /** Der Boden bricht ein: Staubring, Erdbrocken, Nachbeben */
  einbruch(x: number, z: number, r: number): void {
    const y = heightAt(this.map, x, z);
    for (let i = 0; i < 46; i++) { const w = i * 0.137 * 2, q = r * rand(0.5, 1); this.fx.part(x + Math.sin(w) * q, y + 0.3, z + Math.cos(w) * q, Math.sin(w) * 3, rand(2, 6), Math.cos(w) * 3, rand(1.6, 2.8), 1.2, 4.2, 0.46, 0.35, 0.26, 0.55, 0, -0.6); }
    this.fx.debris(x, y + 0.5, z, 22, 0, 1.5);
    this.dec.timed(SHAPE.wave, x, z, r * 0.4, r * 1.9, 1.2, 0.9, 0.7, 0.5, 0.7); this.dec.timed(SHAPE.disc, x, z, r * 0.9, r, 40, 0.13, 0.09, 0.07, 0.7);
    for (let i = 0; i < 5; i++) this.fx.later(x + rand(-r, r) * 0.6, z + rand(-r, r) * 0.6, 0.2 + i * 0.28, 1.2, 0);
    this.fx.bump(x, z, 0.8);
  }

  /** Geradeausflug über (x, z) in Richtung kurs; l = Weg seit dem Ziel, vorher negativ */
  private ueberflug(z: PowerZone, x: number, q: number, kurs: number, l: number, hoch: number, time: number): void {
    if (Math.abs(l) > 60) return;
    const c = this.army.tints[z.side]!, px = x + Math.sin(kurs) * l, pz = q + Math.cos(kurs) * l, h = Math.max(heightAt(this.map, z.x, z.z)) + hoch;
    M.compose(P.set(px, h, pz), Q.setFromEuler(EU.set(0.02, kurs, Math.sin(time * 1.7 + x) * 0.05, 'YXZ')), S.set(1, 1, 1));
    this.army.parts.flieger.push(M, c, 1);
    L.compose(P.set(0, 0, -0.95), Q.setFromEuler(EU.set(0, 0, time * 40)), S.set(1.35, 1.35, 1.35));
    this.army.parts.propeller.push(M.multiply(L), c, 1);
    const k = hoch / SUN.y; this.dec.onGround(SHAPE.flieger, px - SUN.x * k, pz - SUN.z * k, 3.6, kurs, 0.12, 0.1, 0.12, 0.42);
  }

  /** Bahn: spiralt aus der Ferne ein, kreist über dem Gebiet und zieht wieder ab */
  private bahn(z: PowerZone, t: number, rest: number): void {
    const w = z.id + t * 0.62, weit = z.r * 0.55 + Math.max(2.6 - t, 0) * 17 + Math.max(2.6 - rest, 0) * 17;
    P.set(z.x + Math.sin(w) * weit, 0, z.z + Math.cos(w) * weit);
  }
  private flugzeug(z: PowerZone, t: number, rest: number, time: number): void {
    this.bahn(z, t + 0.05, rest - 0.05); const nx = P.x, nz = P.z; this.bahn(z, t, rest);
    const x = P.x, q = P.z, kurs = Math.atan2(nx - x, nz - q), h = Math.max(heightAt(this.map, z.x, z.z)) + 9.5, c = this.army.tints[z.side]!;
    M.compose(P.set(x, h + Math.sin(time * 1.3) * 0.2, q), Q.setFromEuler(EU.set(0, kurs, t < 2.4 || rest < 2.4 ? -0.05 : -0.3, 'YXZ')), S.set(1, 1, 1));
    this.army.parts.flieger.push(M, c, 1);
    L.compose(P.set(0, 0, -0.95), Q.setFromEuler(EU.set(0, 0, time * 40)), S.set(1.35, 1.35, 1.35));
    this.army.parts.propeller.push(M.multiply(L), c, 1);
    // Schatten dort, wohin die Sonne ihn wirft; auch ohne Schattenkarte da
    const k = 9.5 / SUN.y, sx = x - SUN.x * k, sz = q - SUN.z * k;
    this.dec.onGround(SHAPE.flieger, sx, sz, 3.6, kurs, 0.12, 0.1, 0.12, 0.42);
  }

  /** Einschlag des Trommelfeuers: Granate von oben, größerer Knall. false = kein Trommelfeuer an dieser Stelle */
  einschlag(state: GameState, x: number, z: number, splash: number, seen: boolean): boolean {
    if (splash <= 0) return false;
    for (const q of state.zones) {
      if (q.power !== 'trommelfeuer' || state.time < q.from - 0.2 || Math.hypot(x - q.x, z - q.z) > q.r + 1.5) continue;
      if (this.fx.hit(x, z, splash, false)) return true; // gehört zu einem Geschoss im Flug
      if (seen) {
        const y = Math.max(heightAt(this.map, x, z));
        for (let i = 0; i < 7; i++) this.fx.part(x + i * 0.32, y + 0.6 + i * 1.3, z + i * 0.12, 0, 0, 0, 0.1 + i * 0.012, 0.34 - i * 0.03, 0.1, 1, 0.72, 0.36, 0.95 - i * 0.1, 0.9, 0);
        this.fx.explode(x, z, 1.7);
      }
      return true;
    }
    return false;
  }

  /** Einmalige Zeichen beim Auslösen */
  power(e: PowerEvent, state: GameState, seen: boolean): void {
    if (e.side === gegner && !seen && !isSuper(e.power)) return;
    const [r, g, b] = FARBE[e.power], d = this.dec, y = heightAt(this.map, e.x, e.z);
    d.timed(SHAPE.wave, e.x, e.z, 1, 5, 0.7, r, g, b, 0.8);
    if (e.power !== 'konvoi') return;
    // Konvoi: Staubfahne, Leitpfeile zur Kartenmitte und Signalrauch in der Farbe des Volks am Treffpunkt
    const c = this.army.farbe[e.side]!, m = state.map.size / 2, l = Math.hypot(m - e.x, m - e.z) || 1, dx = (m - e.x) / l, dz = (m - e.z) / l, w = Math.atan2(dx, dz);
    for (let i = 0; i < 4; i++) d.timed(SHAPE.pfeil, e.x + dx * (2 + i * 2.2), e.z + dz * (2 + i * 2.2), 1.1, 1.3, 1.6 + i * 0.35, r, g, b, 0.95, w);
    for (let i = 0; i < 18; i++) this.fx.dust(e.x + rand(-3, 3) - dx * i * 0.35, y, e.z + rand(-3, 3) - dz * i * 0.35, 2.6);
    for (let i = 0; i < 10; i++) this.fx.part(e.x + rand(-0.3, 0.3), y + 0.6 + i * 0.25, e.z + rand(-0.3, 0.3), 0.5, 1.7, 0, 2.2 + i * 0.12, 0.4, 1.7, c[0]!, c[1]!, c[2]!, 0.5, 0, 0);
  }
}
