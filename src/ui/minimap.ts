import { FACTIONS } from '../shared/data';
import { LANE, LANE_HALF, drillAt } from '../shared/superwaffen';
import { tileIndex } from '../shared/terrain';
import type { GameState, Vec2 } from '../shared/types';
import type { Cam } from './camera';
import type { Controller } from './controller';
import { h, reducedMotion } from './dom';

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Farben der gedruckten Karte: t = 0 ist die tiefste Stelle, 1 die höchste */
export const ROCK: RGB = [66, 63, 56];
const TONES: [number, RGB][] = [[0, [226, 219, 200]], [0.22, [199, 180, 138]], [0.55, [168, 142, 98]], [1, [126, 108, 80]]];
export function groundTone(t: number): RGB {
  const k = Math.max(1, TONES.findIndex(([at]) => t <= at)), [a, ca] = TONES[k - 1]!, [b, cb] = TONES[k]!;
  return mix(ca, cb, Math.min(Math.max((t - a) / (b - a), 0), 1));
}
/** Bahnlinie mit Schwellen, s = Pixel je Meter */
export function drawRail(g: CanvasRenderingContext2D, rail: readonly Vec2[], s: number, w: number): void {
  if (rail.length < 2) return;
  const line = () => { g.beginPath(); rail.forEach((p, i) => (i ? g.lineTo(p.x * s, p.z * s) : g.moveTo(p.x * s, p.z * s))); g.stroke(); };
  g.setLineDash([]); g.lineWidth = w * 1.7; g.strokeStyle = '#2a2620'; line();
  g.setLineDash([w * 2.4, w * 2.4]); g.lineWidth = w * 0.8; g.strokeStyle = '#f1ead6'; line(); g.setLineDash([]);
}

export function createMinimap(ctl: Controller, cam: Cam): { el: HTMLElement; draw(): void; pulse(at: Vec2): void; dispose(): void } {
  const cv = h('canvas', { 'aria-label': 'Karte: Antippen bewegt die Kamera', role: 'img' });
  const el = h('div', { class: 'map panel' }, cv);
  const st: GameState = ctl.state, map = st.map, n = map.n;
  const g = cv.getContext('2d')!;
  const off = document.createElement('canvas');
  off.width = off.height = n;
  const og = off.getContext('2d')!;
  const img = og.createImageData(n, n), px = img.data;

  // Geländefarben einmal berechnen: Salzpfannen fast weiß, Hochflächen ocker, Fels dunkel
  const land = new Uint8Array(n * n * 3);
  {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < map.heights.length; i++) { const y = map.heights[i]!; if (y < lo) lo = y; if (y > hi) hi = y; }
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      const i = z * n + x, a = z * (n + 1) + x, H = map.heights;
      const y = (H[a]! + H[a + 1]! + H[a + n + 1]! + H[a + n + 2]!) / 4;
      const c = map.blocked[i] ? ROCK : groundTone((y - lo) / Math.max(hi - lo, 0.1));
      land.set(c.map(Math.round), i * 3);
    }
  }

  let size = 0, pulses: { at: Vec2; t: number }[] = [];
  const fit = () => {
    const w = cv.clientWidth; if (!w) return;
    size = w; const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = cv.height = Math.round(w * d); g.setTransform(d, 0, 0, d, 0, 0); draw();
  };
  const ro = new ResizeObserver(fit); ro.observe(cv);

  function draw(): void {
    if (!size) return;
    const fog = st.fog;
    for (let i = 0, p = 0, q = 0; i < fog.length; i++, p += 4, q += 3) {
      const f = fog[i]!;
      if (!f) { px[p] = 20; px[p + 1] = 25; px[p + 2] = 19; px[p + 3] = 255; continue; }
      const r = land[q]!, gg = land[q + 1]!, b = land[q + 2]!;
      const k = f === 2 ? 1 : 0.55;
      px[p] = r * k; px[p + 1] = gg * k; px[p + 2] = b * k + (f === 2 ? 0 : 8); px[p + 3] = 255;
    }
    og.putImageData(img, 0, 0);
    const s = size / map.size, big = size > 260 ? 1.7 : 1; // aufgeklappt: Zeichen mitwachsen lassen
    g.imageSmoothingEnabled = true;
    g.drawImage(off, 0, 0, size, size);
    drawRail(g, map.rail ?? [], s, size > 260 ? 2.6 : 1.5);
    g.fillStyle = '#dcc8ff';
    for (const n2 of st.salts.values()) {
      if (n2.amount <= 0 || !fog[tileIndex(map, n2.x, n2.z)]) continue;
      const x = n2.x * s, y = n2.z * s;
      g.beginPath(); g.moveTo(x, y - 2.6 * big); g.lineTo(x + 2 * big, y); g.lineTo(x, y + 2.6 * big); g.lineTo(x - 2 * big, y); g.fill();
    }
    for (const e of st.entities.values()) {
      if (!ctl.seen(e)) continue;
      const r = e.isBuilding ? Math.max(e.radius * s * 1.1, 2.6) : 1.8 * big;
      g.fillStyle = '#0a1c26'; if (e.kind !== 'heli' && e.kind !== 'jet') g.fillRect(e.x * s - r - 0.8, e.z * s - r - 0.8, r * 2 + 1.6, r * 2 + 1.6);
      g.fillStyle = ctl.selected.has(e.id) ? '#fff' : FACTIONS[st.factions[e.side]].color;
      if (e.kind === 'heli' || e.kind === 'jet') { const q = r * 1.7; g.beginPath(); g.moveTo(e.x * s, e.z * s - q); g.lineTo(e.x * s + q, e.z * s + q); g.lineTo(e.x * s - q, e.z * s + q); g.fill(); }
      else g.fillRect(e.x * s - r, e.z * s - r, r * 2, r * 2);
    }
    // Missionsziele: Gebiet gestrichelt, Mitte als Raute
    if (st.mission) for (const o of st.mission.objectives) {
      if (!o.marker || o.status !== 'offen') continue;
      const x = o.marker.x * s, y = o.marker.z * s, r = Math.max(o.marker.r * s, 5), q = 3.6 * big;
      for (const [w, col] of [[4, 'rgba(8,28,39,.8)'], [2, o.optional ? '#f4efe2' : '#ffcf6e']] as const) {
        g.beginPath(); g.arc(x, y, r, 0, 7); g.setLineDash([4, 3]); g.lineWidth = w; g.strokeStyle = col; g.stroke();
      }
      g.setLineDash([]);
      g.beginPath(); g.moveTo(x, y - q); g.lineTo(x + q, y); g.lineTo(x, y + q); g.lineTo(x - q, y); g.closePath();
      g.lineWidth = 2; g.strokeStyle = '#081c27'; g.stroke(); g.fillStyle = o.optional ? '#f4efe2' : '#ffcf6e'; g.fill();
    }
    // Zielgebiete der Superwaffen, für beide Seiten sichtbar
    for (const z of st.zones) if (z.strike) {
      g.beginPath();
      if (z.power === 'steinschlag') for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        const sn = Math.sin(z.strike.heading), cs = Math.cos(z.strike.heading); g.lineTo((z.x + sn * LANE * a + cs * LANE_HALF * b) * s, (z.z + cs * LANE * a - sn * LANE_HALF * b) * s);
      } else g.arc(z.x * s, z.z * s, z.r * s, 0, 7);
      g.closePath(); g.fillStyle = 'rgba(255,110,60,.35)'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#ff8a4c'; g.stroke();
      if (z.power === 'grubenbruch' && st.time < z.from) { const p = drillAt(z, st.time); g.beginPath(); g.arc(p.x * s, p.z * s, 3 * big, 0, 7); g.fillStyle = '#ff8a4c'; g.fill(); }
    }
    // Sichtrahmen aus den Bildecken
    const c = ctl.ctx.renderer.camera, W = innerWidth, Hh = innerHeight, lim = c.dist * 2.2;
    g.beginPath();
    for (const [x, y] of [[0, 0], [W, 0], [W, Hh], [0, Hh]] as const) {
      const r = cam.rel(x, y), l = Math.hypot(r.x, r.z), f = l > lim ? lim / l : 1;
      g.lineTo((c.x + r.x * f) * s, (c.z + r.z * f) * s);
    }
    g.closePath(); g.lineWidth = 1.5; g.strokeStyle = 'rgba(247,243,232,.95)'; g.stroke();
    const now = performance.now();
    pulses = pulses.filter(p => now - p.t < 5000);
    for (const p of pulses) {
      const k = reducedMotion() ? 0.5 : ((now - p.t) % 1000) / 1000;
      g.beginPath(); g.arc(p.at.x * s, p.at.z * s, 3 + k * 11, 0, 7);
      g.lineWidth = 2.5; g.strokeStyle = `rgba(255,150,120,${1 - k * 0.8})`; g.stroke();
    }
  }

  const at = (e: PointerEvent): Vec2 => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * map.size, z: ((e.clientY - r.top) / r.height) * map.size }; };
  let drag = false, moved = false, from = { x: 0, y: 0 };
  cv.addEventListener('pointerdown', e => {
    if (e.button === 2) {
      const us = ctl.units(), to = at(e), am = ctl.mode === 'attack';
      if (us.length && ctl.send({ type: 'move', ids: us.map(u => u.id), to, attackMove: am || undefined })) {
        ctl.ctx.renderer.ping(to, am ? 'attack' : 'move'); ctl.ctx.sound.ui('order');
        if (am && !ctl.sticky) ctl.setMode('attack');
      }
      return;
    }
    if (e.button) return;
    drag = true; moved = false; from = { x: e.clientX, y: e.clientY }; cv.setPointerCapture?.(e.pointerId); cam.goTo(at(e));
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) return;
    if (Math.hypot(e.clientX - from.x, e.clientY - from.y) > 8) moved = true;
    cam.goTo(at(e));
  });
  // kurzer Tipp ohne Ziehen: die aufgeklappte Karte darf zugehen
  cv.addEventListener('pointerup', () => { if (drag && !moved) el.dispatchEvent(new CustomEvent('sprung')); drag = false; });
  cv.addEventListener('pointercancel', () => { drag = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  return { el, draw, pulse(p) { pulses.push({ at: { ...p }, t: performance.now() }); if (pulses.length > 4) pulses.shift(); }, dispose() { ro.disconnect(); } };
}
