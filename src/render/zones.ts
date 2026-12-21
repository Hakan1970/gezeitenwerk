import * as THREE from 'three';
import { heightAt, tileIndex } from '../shared/terrain';
import type { GameEvent, GameMap, GameState, PowerId, PowerZone } from '../shared/types';
import type { Army } from './army';
import { SHAPE, type Decals, type Effects } from './fx';
import { SUN } from './materials';

type PowerEvent = Extract<GameEvent, { type: 'power' }>;
/** Vorwarnzeit des Trommelfeuers in Sekunden; das Gebiet steht so lange schon vor seinem Beginn (from) in state.zones */
const WARNUNG = 3;
/** Ringfarbe je Fähigkeit, gegnerische Gebiete bekommen einen roten Innenring */
const FARBE: Record<PowerId, [number, number, number]> = {
  aufklaerung: [0.55, 0.88, 1], versorgung: [0.4, 1, 0.5], trommelfeuer: [1, 0.22, 0.12], mobilmachung: [1, 0.62, 0.25], flutwelle: [0.5, 0.85, 1], funkstoerung: [0.72, 0.42, 1],
};
const M = new THREE.Matrix4(), L = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Sichtbare Seite der Kommandofähigkeiten: Gebietsringe, Flugzeug, Kisten, Einschläge, Wellenfront */
export class Zonen {
  // laufende Wellenfront: Ursprung, Breite, Alter
  private wz = 0; private wx0 = 0; private wx1 = 0; private wt = 9;
  constructor(private readonly map: GameMap, private readonly army: Army, private readonly dec: Decals, private readonly fx: Effects) {}

  draw(state: GameState, dt: number, time: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    const level = state.tide.level;
    for (let i = 0; i < state.zones.length; i++) {
      const z = state.zones[i]!, pad = z.r + 12; if (state.time > z.until || z.r <= 0) continue;
      // Fremde Gebiete sieht man dort, wo man hinsieht. Vor Trommelfeuer wird immer gewarnt.
      const sicht = state.fog[tileIndex(this.map, z.x, z.z)] === 2;
      if (z.side === 1 && !sicht && z.power !== 'trommelfeuer') continue;
      if (z.x < vx0 - pad || z.x > vx1 + pad || z.z < vz0 - pad || z.z > vz1 + pad) continue;
      this.zone(z, state, level, dt, time);
    }
    if (this.wt < 5) this.welle(state, dt, time, vz0, vz1);
  }

  private zone(z: PowerZone, state: GameState, level: number, dt: number, time: number): void {
    const [r, g, b] = FARBE[z.power], t = state.time - z.from + (z.power === 'trommelfeuer' ? WARNUNG : 0), rest = z.until - state.time, d = this.dec, a = Math.min(t * 4, 1) * Math.min(rest * 1.5, 1);
    if (z.side === 1) this.army.circle(z.x, z.z, z.r * 0.95, level, -time * 2, 1, 0.2, 0.12, 0.5 * a, 0.45);
    if (z.power === 'aufklaerung') {
      this.army.circle(z.x, z.z, z.r, level, time * 2, r, g, b, 0.8 * a);
      this.flugzeug(z, t, rest, level, time);
    } else if (z.power === 'versorgung') {
      this.army.circle(z.x, z.z, z.r, level, time, r, g, b, 0.95 * a, 0.75);
      const puls = (t * 0.6) % 1; this.army.circle(z.x, z.z, z.r * (0.25 + 0.7 * puls), level, 0, r, g, b, 0.45 * a * (1 - puls), 0.5);
      const c = this.army.tints[z.side]!;
      for (let i = 0; i < 4; i++) { // Kisten fallen nacheinander vom Laster
        const w = i * 1.9 + z.id, x = z.x + Math.sin(w) * (0.7 + (i % 2) * 0.9), q = z.z + Math.cos(w) * (0.7 + (i % 2) * 0.9), k = Math.min(Math.max(t * 2.2 - i * 0.35, 0), 1); if (k <= 0) continue;
        const s = rest < 0.5 ? Math.max(rest * 2, 0.01) : 1; S.setScalar(s * (i % 2 ? 1 : 1.25));
        this.army.parts.kiste.push(M.compose(P.set(x, Math.max(heightAt(this.map, x, q), level - 0.2) + 5 * (1 - k) * (1 - k), q), Q.setFromEuler(EU.set(0, w * 2.3, 0)), S), c, 1);
      }
      if (Math.random() < dt * 14) { const w = rand(0, 6.28), q = Math.sqrt(Math.random()) * z.r, x = z.x + Math.sin(w) * q, y = z.z + Math.cos(w) * q; this.fx.part(x, Math.max(heightAt(this.map, x, y), level) + 0.3, y, 0, 1.5, 0, 1.1, 0.16, 0.05, 0.45, 1, 0.5, 0.9, 0.7, 0); }
    } else if (z.power === 'trommelfeuer') {
      const warn = t < WARNUNG, puls = 0.5 + 0.5 * Math.sin(t * (warn ? 9 + t * 4 : 5));
      this.army.circle(z.x, z.z, z.r, level, time, r, g, b, warn ? 0.6 + 0.4 * puls : 0.55 * Math.min(rest * 1.5, 1), warn ? 0.95 : 0.6);
      if (warn) { // der innere Ring schließt sich bis zum ersten Einschlag
        const k = t / WARNUNG; this.army.circle(z.x, z.z, Math.max(z.r * (1 - k), 0.8), level, 0, 1, 0.75, 0.3, 0.9, 0.6);
        d.onGround(SHAPE.feuer, z.x, z.z, 2.6, 0, level, r, g, b, 0.55 + 0.45 * puls);
        for (let i = 0; i < 4; i++) { const w = 0.785 + i * 1.571, s = Math.sin(w), c = Math.cos(w); d.onGround(SHAPE.chevron, z.x + s * z.r * 0.7, z.z + c * z.r * 0.7, 1.4, w + Math.PI, level, r, g, b, 0.5 + 0.5 * puls); }
      }
    } else if (z.power === 'funkstoerung') {
      const n = Math.round(z.r * 2.4);
      for (let i = 0; i < n; i++) { // zerhackter Ring: jedes Stück flackert für sich
        const f = Math.sin(time * 13 + i * 12.9898) * 43.7, k = f - Math.floor(f), w = (i / n) * 6.2832, q = z.r + (k - 0.5) * 0.9;
        d.onGround(SHAPE.dash, z.x + Math.sin(w) * q, z.z + Math.cos(w) * q, 0.74 * this.army.strich, w + Math.PI / 2 + (k - 0.5) * 0.7, level, r + 0.2 * k, g + 0.3 * k, b, (0.4 + 0.6 * k) * a);
      }
      const p = (time * 0.7) % 1; d.onGround(SHAPE.wave, z.x, z.z, 1 + 3 * p, 0, level, r, g, b, 0.8 * (1 - p) * a); d.onGround(SHAPE.wave, z.x, z.z, 1 + 3 * ((p + 0.5) % 1), 0, level, r, g, b, 0.8 * (1 - ((p + 0.5) % 1)) * a);
      if (Math.random() < dt * 9) { const w = rand(0, 6.28), q = Math.sqrt(Math.random()) * z.r, x = z.x + Math.sin(w) * q, y = z.z + Math.cos(w) * q; this.fx.zisch(x, Math.max(heightAt(this.map, x, y), level) + rand(0.2, 1.8), y); }
    }
  }

  /** Bahn: spiralt aus der Ferne ein, kreist über dem Gebiet und zieht wieder ab */
  private bahn(z: PowerZone, t: number, rest: number): void {
    const w = z.id + t * 0.62, weit = z.r * 0.55 + Math.max(2.6 - t, 0) * 17 + Math.max(2.6 - rest, 0) * 17;
    P.set(z.x + Math.sin(w) * weit, 0, z.z + Math.cos(w) * weit);
  }
  private flugzeug(z: PowerZone, t: number, rest: number, level: number, time: number): void {
    this.bahn(z, t + 0.05, rest - 0.05); const nx = P.x, nz = P.z; this.bahn(z, t, rest);
    const x = P.x, q = P.z, kurs = Math.atan2(nx - x, nz - q), h = Math.max(heightAt(this.map, z.x, z.z), level) + 9.5, c = this.army.tints[z.side]!;
    M.compose(P.set(x, h + Math.sin(time * 1.3) * 0.2, q), Q.setFromEuler(EU.set(0, kurs, t < 2.4 || rest < 2.4 ? -0.05 : -0.3, 'YXZ')), S.set(1, 1, 1));
    this.army.parts.flieger.push(M, c, 1);
    L.compose(P.set(0, 0, -0.95), Q.setFromEuler(EU.set(0, 0, time * 40)), S.set(1.35, 1.35, 1.35));
    this.army.parts.propeller.push(M.multiply(L), c, 1);
    // Schatten dort, wohin die Sonne ihn wirft; auch ohne Schattenkarte da
    const k = 9.5 / SUN.y, sx = x - SUN.x * k, sz = q - SUN.z * k;
    this.dec.onGround(SHAPE.flieger, sx, sz, 3.6, kurs, level, 0.12, 0.1, 0.12, 0.42);
  }

  /** Einschlag des Trommelfeuers: Granate von oben, größerer Knall. false = kein Trommelfeuer an dieser Stelle */
  einschlag(state: GameState, x: number, z: number, splash: number, level: number, seen: boolean): boolean {
    if (splash <= 0) return false;
    for (const q of state.zones) {
      if (q.power !== 'trommelfeuer' || state.time < q.from - 0.2 || Math.hypot(x - q.x, z - q.z) > q.r + 1.5) continue;
      if (this.fx.hit(x, z, splash, level, false)) return true; // gehört zu einem Geschoss im Flug
      if (seen) {
        const y = Math.max(heightAt(this.map, x, z), level);
        for (let i = 0; i < 7; i++) this.fx.part(x + i * 0.32, y + 0.6 + i * 1.3, z + i * 0.12, 0, 0, 0, 0.1 + i * 0.012, 0.34 - i * 0.03, 0.1, 1, 0.72, 0.36, 0.95 - i * 0.1, 0.9, 0);
        this.fx.explode(x, z, 1.7, level);
      }
      return true;
    }
    return false;
  }

  /** Einmalige Zeichen beim Auslösen */
  power(e: PowerEvent, state: GameState, seen: boolean, vx0: number, vx1: number, vz0: number): void {
    if (e.power === 'flutwelle') { this.wt = 0; this.wz = vz0 - 4; this.wx0 = vx0 - 4; this.wx1 = vx1 + 4; return; }
    if (e.side === 1 && !seen) return;
    const [r, g, b] = FARBE[e.power], d = this.dec;
    d.timed(SHAPE.wave, e.x, e.z, 1, 5, 0.7, r, g, b, 0.8);
    if (e.power !== 'mobilmachung') return;
    // Antreten: Staub, drei Ringe, Signalrauch in der Farbe des Volks
    const c = this.army.farbe[e.side]!, y = heightAt(this.map, e.x, e.z);
    for (let i = 0; i < 3; i++) d.timed(SHAPE.tarn, e.x, e.z, 2 + i * 1.6, 5 + i * 2.4, 1 + i * 0.4, r, g, b, 0.7);
    for (let i = 0; i < 16; i++) { const w = i * 0.393; this.fx.dust(e.x + Math.sin(w) * 5, y, e.z + Math.cos(w) * 5, 2); }
    for (let i = 0; i < 12; i++) this.fx.part(e.x + rand(-0.4, 0.4), y + 1 + i * 0.3, e.z + 5 + rand(-0.4, 0.4), 0.5, 1.8, 0, 2.2 + i * 0.1, 0.5, 1.8, c[0]!, c[1]!, c[2]!, 0.5, 0, 0);
  }

  /** Wellenfront: ein Schaumstreifen läuft von oben durch das Bild, aber nur dort, wo die Flut hinkommt */
  private welle(state: GameState, dt: number, time: number, vz0: number, vz1: number): void {
    this.wt += dt; const t = this.wt, lang = Math.max(vz1 - vz0, 40), level = state.tide.level, hoch = Math.max(state.tide.high, level), a = Math.min((5 - t) * 1.2, 1);
    for (let reihe = 0; reihe < 2; reihe++) for (let x = this.wx0; x < this.wx1; x += 3.4) {
      const z = this.wz + t * (lang / 4.2) - reihe * 5 + Math.sin(x * 0.17 + time * 0.8) * 1.6; if (z < vz0 - 4 || z > vz1 + 4) continue;
      const h = heightAt(this.map, Math.min(Math.max(x, 0), this.map.size), Math.min(Math.max(z, 0), this.map.size)); if (h > hoch) continue;
      this.dec.put(SHAPE.gischt, x, Math.max(h, level) + 0.25, z, 2.7 - reihe * 0.7, 0, 0, 0, 0.92, 0.98, 1, (reihe ? 0.5 : 0.95) * a);
      if (!reihe && Math.random() < dt * 2.2) this.fx.splash(x + rand(-1, 1), Math.max(h, level) + 0.3, z + 0.8, 1.2);
    }
  }
}
