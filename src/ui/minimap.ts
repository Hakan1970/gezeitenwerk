import { FACTIONS, TIDE_HIGH, TIDE_LOW } from '../shared/data';
import { tileIndex } from '../shared/terrain';
import type { GameState, Vec2 } from '../shared/types';
import type { Cam } from './camera';
import type { Controller } from './controller';
import { h, reducedMotion } from './dom';

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function createMinimap(ctl: Controller, cam: Cam): { el: HTMLElement; draw(): void; pulse(at: Vec2): void; dispose(): void } {
  const cv = h('canvas', { 'aria-label': 'Karte. Tippen bewegt die Kamera.', role: 'img' });
  const el = h('div', { class: 'map panel' }, cv);
  const st: GameState = ctl.state, map = st.map, n = map.n;
  const g = cv.getContext('2d')!;
  const off = document.createElement('canvas');
  off.width = off.height = n;
  const og = off.getContext('2d')!;
  const img = og.createImageData(n, n), px = img.data;

  // Geländefarben nur einmal berechnen
  const land = new Uint8Array(n * n * 3), hgt = new Float32Array(n * n);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const i = z * n + x, a = z * (n + 1) + x, H = map.heights;
    const y = (H[a]! + H[a + 1]! + H[a + n + 1]! + H[a + n + 2]!) / 4;
    hgt[i] = y;
    const low = Math.min(Math.max((y - TIDE_LOW) / (TIDE_HIGH - TIDE_LOW), 0), 1), up = Math.min(Math.max((y - TIDE_HIGH) / 6, 0), 1);
    let c: RGB = mix(mix([92, 100, 92], [150, 142, 112], low), [206, 192, 150], up);
    if (y > TIDE_HIGH) c = mix(c, [214, 200, 158], 0.35);
    if (map.blocked[i]) c = [58, 60, 60];
    land.set(c.map(Math.round), i * 3);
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
    const lvl = st.tide.level, fog = st.fog;
    for (let i = 0, p = 0, q = 0; i < fog.length; i++, p += 4, q += 3) {
      const f = fog[i]!;
      if (!f) { px[p] = 9; px[p + 1] = 26; px[p + 2] = 34; px[p + 3] = 255; continue; }
      let r = land[q]!, gg = land[q + 1]!, b = land[q + 2]!;
      const deep = lvl - hgt[i]!;
      if (deep > 0) { const t = Math.min(0.62 + deep * 0.12, 0.88); r += (22 - r) * t; gg += (104 - gg) * t; b += (124 - b) * t; }
      const k = f === 2 ? 1 : 0.55;
      px[p] = r * k; px[p + 1] = gg * k; px[p + 2] = b * k + (f === 2 ? 0 : 8); px[p + 3] = 255;
    }
    og.putImageData(img, 0, 0);
    const s = size / map.size;
    g.imageSmoothingEnabled = true;
    g.drawImage(off, 0, 0, size, size);
    g.fillStyle = '#dcc8ff';
    for (const n2 of st.salts.values()) {
      if (n2.amount <= 0 || !fog[tileIndex(map, n2.x, n2.z)]) continue;
      const x = n2.x * s, y = n2.z * s;
      g.beginPath(); g.moveTo(x, y - 2.6); g.lineTo(x + 2, y); g.lineTo(x, y + 2.6); g.lineTo(x - 2, y); g.fill();
    }
    for (const e of st.entities.values()) {
      if (!ctl.seen(e)) continue;
      const r = e.isBuilding ? Math.max(e.radius * s * 1.1, 2.6) : 1.8;
      g.fillStyle = '#0a1c26'; g.fillRect(e.x * s - r - 0.8, e.z * s - r - 0.8, r * 2 + 1.6, r * 2 + 1.6);
      g.fillStyle = ctl.selected.has(e.id) ? '#fff' : FACTIONS[st.factions[e.side]].color;
      g.fillRect(e.x * s - r, e.z * s - r, r * 2, r * 2);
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
      g.lineWidth = 2.5; g.strokeStyle = `rgba(255,196,84,${1 - k * 0.8})`; g.stroke();
    }
  }

  const at = (e: PointerEvent): Vec2 => { const r = cv.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * map.size, z: ((e.clientY - r.top) / r.height) * map.size }; };
  let drag = false;
  cv.addEventListener('pointerdown', e => {
    if (e.button === 2) {
      const ids = ctl.units().map(u => u.id), to = at(e);
      if (ids.length && ctl.send({ type: 'move', ids, to })) { ctl.ctx.renderer.ping(to, 'move'); ctl.ctx.sound.ui('order'); }
      return;
    }
    if (e.button) return;
    drag = true; cv.setPointerCapture?.(e.pointerId); cam.goTo(at(e));
  });
  cv.addEventListener('pointermove', e => { if (drag) cam.goTo(at(e)); });
  for (const n3 of ['pointerup', 'pointercancel'] as const) cv.addEventListener(n3, () => { drag = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  return { el, draw, pulse(p) { pulses.push({ at: { ...p }, t: performance.now() }); if (pulses.length > 4) pulses.shift(); }, dispose() { ro.disconnect(); } };
}
