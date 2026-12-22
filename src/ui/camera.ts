import { MAX_ZOOM, MIN_ZOOM } from '../shared/data';
import { heightAt } from '../shared/terrain';
import type { GameMap, Renderer, Vec2 } from '../shared/types';
import { clamp, reducedMotion } from './dom';

/**
 * Weiche Kamera. Rechnet Bildschirmpunkte über eine Homographie der Bodenebene um
 * (aus vier projizierten Punkten), damit Ziehen und Zoomen exakt am Finger klebt,
 * egal welche Neigung die Darstellung wählt.
 */
export class Cam {
  private inv: number[] | null = null;
  private vel: Vec2 = { x: 0, z: 0 };
  private keyVel: Vec2 = { x: 0, z: 0 };
  private glide: Vec2 | null = null;
  private zoomTo: number;
  private anchor: { x: number; y: number } | null = null;
  private trail: { t: number; x: number; z: number }[] = [];
  /** -1..1 in Bildschirmrichtung, von Tasten und Rand gesetzt */
  drive = { x: 0, y: 0 };
  /** Höhe der festen Leiste unten in CSS-Pixeln: angesprungene Orte landen in der Mitte des freien Felds */
  inset = 0;

  constructor(private r: Renderer, private map: GameMap, start: Vec2, dist: number) {
    r.camera.x = start.x; r.camera.z = start.z; r.camera.dist = dist;
    this.zoomTo = dist;
    this.clampCam();
  }

  /** Versatz Boden minus Kameraziel für einen Bildschirmpunkt (Ebene auf Zielhöhe) */
  rel(sx: number, sy: number): Vec2 {
    const m = this.ensure();
    const w = m[6]! * sx + m[7]! * sy + m[8]!;
    return { x: (m[0]! * sx + m[1]! * sy + m[2]!) / w, z: (m[3]! * sx + m[4]! * sy + m[5]!) / w };
  }

  private ensure(): number[] {
    if (this.inv) return this.inv;
    const c = this.r.camera, d = c.dist * 0.15, y = heightAt(this.map, c.x, c.z);
    const src: [number, number][] = [[-d, -d], [d, -d], [d, d], [-d, d]];
    const rows: number[][] = [];
    for (const [x, z] of src) {
      const p = this.r.worldToScreen(c.x + x, y, c.z + z);
      // Bildschirm -> Ebene direkt lösen
      rows.push([p.x, p.y, 1, 0, 0, 0, -x * p.x, -x * p.y, x], [0, 0, 0, p.x, p.y, 1, -z * p.x, -z * p.y, z]);
    }
    const s = solve(rows);
    if (s) return (this.inv = [...s, 1]);
    const k = c.dist / innerHeight; // Notlösung vor dem ersten Bild
    return [k, 0, (-k * innerWidth) / 2, 0, k * 1.4, (-k * 1.4 * innerHeight) / 2, 0, 0, 1];
  }

  /** Bodenpunkt unter dem Finger bleibt unter dem Finger */
  pan(x0: number, y0: number, x1: number, y1: number): void {
    const a = this.rel(x0, y0), b = this.rel(x1, y1), c = this.r.camera;
    const lim = c.dist; // Schutz nahe am Horizont
    c.x += clamp(a.x - b.x, -lim, lim); c.z += clamp(a.z - b.z, -lim, lim);
    this.glide = null;
    this.clampCam();
    const t = performance.now();
    this.trail.push({ t, x: c.x, z: c.z });
    while (this.trail.length > 2 && t - this.trail[0]!.t > 90) this.trail.shift();
  }
  grab(): void { this.vel.x = this.vel.z = 0; this.trail.length = 0; this.glide = null; }
  release(): void {
    const a = this.trail[0], b = this.trail[this.trail.length - 1];
    if (!a || !b || b.t - a.t < 8 || performance.now() - b.t > 70 || reducedMotion()) return;
    const k = 1000 / (b.t - a.t), max = this.r.camera.dist * 3;
    const vx = (b.x - a.x) * k, vz = (b.z - a.z) * k, l = Math.hypot(vx, vz), f = l > max ? max / l : 1;
    this.vel.x = vx * f; this.vel.z = vz * f;
  }

  /** sofort (Fingerzoom) */
  pinch(mx: number, my: number, factor: number): void {
    this.applyZoom(clamp(this.r.camera.dist * factor, MIN_ZOOM, MAX_ZOOM), mx, my);
    this.zoomTo = this.r.camera.dist;
  }
  /** weich (Mausrad) */
  wheel(x: number, y: number, factor: number): void {
    this.zoomTo = clamp(this.zoomTo * factor, MIN_ZOOM, MAX_ZOOM);
    this.anchor = { x, y };
    this.glide = null;
  }
  private applyZoom(dist: number, x: number, y: number): void {
    const c = this.r.camera, p = this.rel(x, y), k = 1 - dist / c.dist, lim = c.dist;
    c.x += clamp(p.x, -lim, lim) * k; c.z += clamp(p.z, -lim, lim) * k;
    c.dist = dist;
    if (this.inv) for (let i = 0; i < 6; i++) this.inv[i]! *= 1 - k; // Maßstab bis zum nächsten Bild
    this.clampCam();
  }

  /** Überblick beim Bauen */
  atLeast(dist: number): void { if (this.zoomTo < dist) { this.zoomTo = dist; this.anchor = null; } }

  goTo(p: Vec2): void { this.vel.x = this.vel.z = 0; 
    const m = this.inset ? this.rel(innerWidth / 2, (innerHeight - this.inset) / 2) : { x: 0, z: 0 }, lim = this.r.camera.dist * 0.5;
    this.glide = { x: p.x - clamp(m.x, -lim, lim), z: p.z - clamp(m.z, -lim, lim) };
  }
  /** Richtung am Bildschirm von der Bildmitte zu einem Weltpunkt, auch wenn er weit außerhalb liegt */
  toward(p: Vec2, sx: number, sy: number): Vec2 {
    const o = this.rel(sx, sy), c = this.r.camera, a = this.rel(sx + 10, sy), b = this.rel(sx, sy + 10);
    const dx = p.x - c.x - o.x, dz = p.z - c.z - o.z, ax = a.x - o.x, az = a.z - o.z, bx = b.x - o.x, bz = b.z - o.z, det = ax * bz - az * bx || 1e-6;
    const x = (dx * bz - dz * bx) / det, z = (ax * dz - az * dx) / det, l = Math.hypot(x, z) || 1;
    return { x: x / l, z: z / l };
  }

  /** Nach einer Zwischensequenz: ohne Schwenk dorthin zurück */
  setze(p: Vec2, dist: number): void {
    const c = this.r.camera;
    this.grab(); this.keyVel.x = this.keyVel.z = 0; this.anchor = null;
    c.x = p.x; c.z = p.z; c.dist = this.zoomTo = dist; this.inv = null;
    this.clampCam();
  }

  update(dt: number): void {
    const c = this.r.camera;
    this.ensure();
    if (Math.abs(this.zoomTo - c.dist) > 0.02) {
      const next = c.dist + (this.zoomTo - c.dist) * (1 - Math.exp(-dt * 12));
      const a = this.anchor ?? { x: innerWidth / 2, y: innerHeight / 2 };
      this.applyZoom(next, a.x, a.y);
    }
    if (this.glide) {
      const k = reducedMotion() ? 1 : 1 - Math.exp(-dt * 9);
      c.x += (this.glide.x - c.x) * k; c.z += (this.glide.z - c.z) * k;
      if (Math.hypot(this.glide.x - c.x, this.glide.z - c.z) < 0.05) this.glide = null;
    }
    c.x += this.vel.x * dt; c.z += this.vel.z * dt;
    const f = Math.exp(-dt * 4.2);
    this.vel.x *= f; this.vel.z *= f;
    if (Math.hypot(this.vel.x, this.vel.z) < 0.2) this.vel.x = this.vel.z = 0;

    const cx = innerWidth / 2, cy = innerHeight / 2;
    let gx = 0, gz = 0;
    const l = Math.hypot(this.drive.x, this.drive.y);
    if (l > 0) {
      const a = this.rel(cx, cy), b = this.rel(cx + (this.drive.x / l) * 20, cy + (this.drive.y / l) * 20);
      const w = Math.hypot(b.x - a.x, b.z - a.z) || 1, sp = c.dist * 0.95 * Math.min(l, 1);
      gx = ((b.x - a.x) / w) * sp; gz = ((b.z - a.z) / w) * sp;
      this.glide = null;
    }
    const q = 1 - Math.exp(-dt * 12);
    this.keyVel.x += (gx - this.keyVel.x) * q; this.keyVel.z += (gz - this.keyVel.z) * q;
    if (l > 0 || Math.hypot(this.keyVel.x, this.keyVel.z) > 0.1) { c.x += this.keyVel.x * dt; c.z += this.keyVel.z * dt; }
    this.clampCam();
    this.inv = null; // nach dem Zeichnen gilt eine neue Projektion
  }

  private clampCam(): void {
    const c = this.r.camera, s = this.map.size, m = Math.min(8, s / 8);
    c.x = clamp(c.x, m, s - m); c.z = clamp(c.z, m, s - m);
  }
}

/** 8 Unbekannte, Gauß mit Pivot; null wenn entartet */
function solve(m: number[][]): number[] | null {
  const n = 8;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r]![i]!) > Math.abs(m[p]![i]!)) p = r;
    if (!(Math.abs(m[p]![i]!) > 1e-9)) return null;
    [m[i], m[p]] = [m[p]!, m[i]!];
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = m[r]![i]! / m[i]![i]!;
      if (f) for (let k = i; k <= n; k++) m[r]![k]! -= f * m[i]![k]!;
    }
  }
  const out = m.map((r, i) => r[n]! / r[i]!);
  return out.every(Number.isFinite) ? out : null;
}
