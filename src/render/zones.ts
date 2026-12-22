import * as THREE from 'three';
import { heightAt, tileIndex } from '../shared/terrain';
import type { Fire, GameEvent, GameMap, GameState, PowerId, PowerZone } from '../shared/types';
import type { Army } from './army';
import { SHAPE, type Decals, type Effects } from './fx';
import { SUN } from './materials';

type PowerEvent = Extract<GameEvent, { type: 'power' }>;
/** Vorwarnzeit des Trommelfeuers in Sekunden; das Gebiet steht so lange schon vor seinem Beginn (from) in state.zones */
const WARNUNG = 3;
/** Ringfarbe je Fähigkeit, gegnerische Gebiete bekommen einen roten Innenring */
const FARBE: Record<PowerId, [number, number, number]> = {
  aufklaerung: [0.55, 0.88, 1], versorgung: [0.4, 1, 0.5], trommelfeuer: [1, 0.22, 0.12], bergung: [1, 0.66, 0.2], konvoi: [0.95, 0.9, 0.6], funkstoerung: [0.72, 0.42, 1],
};
const M = new THREE.Matrix4(), L = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Sichtbare Seite der Kommandofähigkeiten: Gebietsringe, Flugzeug, Kisten, Einschläge, Bergung, Konvoi */
export class Zonen {
  constructor(private readonly map: GameMap, private readonly army: Army, private readonly dec: Decals, private readonly fx: Effects) {}

  draw(state: GameState, dt: number, time: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    for (let i = 0; i < state.zones.length; i++) {
      const z = state.zones[i]!, pad = z.r + 12; if (state.time > z.until || z.r <= 0) continue;
      // Fremde Gebiete sieht man dort, wo man hinsieht. Vor Trommelfeuer wird immer gewarnt.
      const sicht = state.fog[tileIndex(this.map, z.x, z.z)] === 2;
      if (z.side === 1 && !sicht && z.power !== 'trommelfeuer') continue;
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
    const [r, g, b] = FARBE[z.power], t = state.time - z.from + (z.power === 'trommelfeuer' ? WARNUNG : 0), rest = z.until - state.time, d = this.dec, a = Math.min(t * 4, 1) * Math.min(rest * 1.5, 1);
    if (z.side === 1) this.army.circle(z.x, z.z, z.r * 0.95, -time * 2, 1, 0.2, 0.12, 0.5 * a, 0.45);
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
    if (e.side === 1 && !seen) return;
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
