import { isUnitKind, UNITS, FACTIONS, ROHSTOFFE, schneeAuf } from '../shared/data';
import { laenge, ortAuf, WAGEN, wagenOrt, zugStrecke } from '../shared/gleise';
import { LANE, LANE_HALF, drillAt } from '../shared/superwaffen';
import { tileIndex } from '../shared/terrain';
import type { GameMap, GameState, MapKind, Rohstoff, Vec2 } from '../shared/types';
import { lineDist } from '../sim/map';
import { schein } from '../shared/seite';
import type { Cam } from './camera';
import type { Controller } from './controller';
import { h, reducedMotion } from './dom';

type RGB = [number, number, number];
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Farben der gedruckten Karte je Landschaft: vier Höhenstufen von der tiefsten zur höchsten Stelle, dazu Fels */
interface Tones { ground: [RGB, RGB, RGB, RGB]; rock: RGB; road: RGB }
const DRY: Tones = { ground: [[226, 219, 200], [199, 180, 138], [168, 142, 98], [126, 108, 80]], rock: [66, 63, 56], road: [120, 104, 80] };
const TONES: Record<MapKind, Tones> = {
  paesse: DRY, pfanne: DRY, schlucht: DRY,
  oase: { ground: [[238, 214, 160], [226, 192, 128], [204, 162, 98], [170, 122, 74]], rock: [112, 72, 48], road: [150, 112, 72] },
  hochgebirge: { ground: [[206, 214, 220], [180, 190, 198], [150, 160, 168], [122, 130, 138]], rock: [58, 64, 74], road: [112, 108, 104] },
  revier: { ground: [[158, 146, 126], [134, 118, 98], [110, 94, 78], [84, 72, 62]], rock: [44, 40, 38], road: [72, 64, 58] },
  stadt: { ground: [[182, 180, 160], [162, 160, 138], [138, 134, 114], [110, 106, 92]], rock: [58, 58, 56], road: [84, 84, 86] },
};
const STOPS = [0, 0.22, 0.55, 1], SNOW: RGB = [240, 244, 248], WATER: RGB = [58, 128, 168];
/** Farbe eines Bodenpunkts; t = 0 ist die tiefste Stelle, 1 die höchste, schnee = Anteil unter Schnee */
export function groundTone(kind: MapKind, t: number, rock: boolean, schnee = 0): RGB {
  const T = TONES[kind];
  if (rock) return mix(T.rock, SNOW, schnee * 0.22);
  const k = Math.max(1, STOPS.findIndex(at => t <= at)), a = STOPS[k - 1]!, b = STOPS[k]!;
  return mix(mix(T.ground[k - 1]!, T.ground[k]!, Math.min(Math.max((t - a) / (b - a), 0), 1)), SNOW, schnee * 0.6);
}
/** 1 = im See, 0 = trocken; dazwischen das Ufer */
export function lake(map: GameMap, x: number, z: number): number {
  let w = 0;
  for (const l of map.water) w = Math.max(w, Math.min(1, (l.r - Math.hypot(x - l.x, z - l.z)) / map.tile + 0.5));
  return w;
}
export const wet = (c: RGB, w: number): RGB => (w > 0 ? mix(c, WATER, w) : c);
/** Straßen als Linien, s = Pixel je Meter */
export function drawRoads(g: CanvasRenderingContext2D, map: GameMap, s: number): void {
  g.setLineDash([]); g.lineJoin = g.lineCap = 'round'; g.lineWidth = Math.max(4 * s, 1.5); g.strokeStyle = `rgb(${TONES[map.kind].road.join()})`;
  for (const r of map.roads) { g.beginPath(); r.forEach((p, i) => (i ? g.lineTo(p.x * s, p.z * s) : g.moveTo(p.x * s, p.z * s))); g.stroke(); }
}
export function drawHouse(g: CanvasRenderingContext2D, p: { x: number; z: number; w: number; d: number }, s: number, ruine = false): void {
  const w = Math.max(p.w * s, 2), d = Math.max(p.d * s, 2);
  g.fillStyle = ruine ? '#4a4541' : '#33302d'; g.fillRect(p.x * s - w / 2, p.z * s - d / 2, w, d);
  if (!ruine) { g.fillStyle = '#c9a58a'; g.fillRect(p.x * s - w / 2 + 0.6, p.z * s - d / 2 + 0.6, w - 1.2, d - 1.2); }
}
/** Rohstoffpunkt: Scheibe in der Farbe des Besitzers, hell ohne Besitzer, in der Mitte die Farbe des Rohstoffs */
export function drawPoint(g: CanvasRenderingContext2D, x: number, y: number, r: number, art: Rohstoff, owner: string | null): void {
  g.setLineDash([]); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = owner ?? '#f7f3e8'; g.fill(); g.lineWidth = Math.max(r * 0.28, 1.2); g.strokeStyle = '#0a141c'; g.stroke();
  g.beginPath(); g.arc(x, y, r * 0.45, 0, 7); g.fillStyle = ROHSTOFFE[art].farbe; g.fill(); g.lineWidth = Math.max(r * 0.18, 0.8); g.stroke();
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

  // Geländefarben einmal berechnen, mit Schnee, Seen und Straßen
  const land = new Uint8Array(n * n * 3);
  {
    let lo = Infinity, hi = -Infinity;
    const snow = schneeAuf(map.kind, st.umwelt.jahreszeit);
    for (let i = 0; i < map.heights.length; i++) { const y = map.heights[i]!; if (y < lo) lo = y; if (y > hi) hi = y; }
    for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
      const i = z * n + x, a = z * (n + 1) + x, H = map.heights;
      const y = (H[a]! + H[a + 1]! + H[a + n + 1]! + H[a + n + 2]!) / 4;
      const X = (x + 0.5) * map.tile, Z = (z + 0.5) * map.tile, w = lake(map, X, Z);
      let c = groundTone(map.kind, (y - lo) / Math.max(hi - lo, 0.1), !!map.blocked[i] && !w, snow);
      const off = map.roads.reduce((d, r) => Math.min(d, lineDist(r, X, Z)), Infinity) / map.tile;
      if (off < 1) c = mix(c, TONES[map.kind].road, off < 0.6 ? 0.85 : 0.35);
      land.set(wet(c, w).map(Math.round), i * 3);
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
    const eis = st.mission?.eis;
    if (eis) { g.beginPath(); g.arc(eis.x * s, eis.z * s, eis.r * s, 0, 7); g.setLineDash([]); g.fillStyle = eis.riss > 0.5 ? '#e7c3b0' : '#a9cfe0'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = '#f2f6fa'; g.stroke(); }
    drawRail(g, map.rail ?? [], s, size > 260 ? 2.6 : 1.5);
    for (const o of map.gleise ?? []) drawRail(g, o.punkte, s, size > 260 ? 2.1 : 1.2);
    for (const l of st.lawinen) if (st.time >= l.ab) { // Schneemassen: ein breiter weißer Strich vom Hang ins Tal
      g.beginPath(); g.moveTo(l.x * s, l.z * s); g.lineTo(l.tx * s, l.tz * s); g.lineCap = 'round'; g.lineWidth = l.r * 2 * s + 2; g.strokeStyle = 'rgba(20, 30, 40, .75)'; g.stroke(); g.lineWidth = l.r * 2 * s; g.strokeStyle = '#f2f6fa'; g.stroke(); g.lineCap = 'butt';
    }
    for (const o of st.houses.values()) if (fog[tileIndex(map, o.x, o.z)]) drawHouse(g, o, s, o.ruine);
    g.fillStyle = '#dcc8ff'; g.strokeStyle = 'rgba(48, 34, 84, .8)'; g.lineWidth = 0.8;
    for (const n2 of st.salts.values()) {
      if (n2.amount <= 0 || !fog[tileIndex(map, n2.x, n2.z)]) continue;
      const x = n2.x * s, y = n2.z * s;
      g.beginPath(); g.moveTo(x, y - 2.6 * big); g.lineTo(x + 2 * big, y); g.lineTo(x, y + 2.6 * big); g.lineTo(x - 2 * big, y); g.closePath(); g.fill(); g.stroke();
    }
    for (const wahr of st.entities.values()) {
      const e = schein(wahr);
      if (!ctl.seen(e)) continue;
      const r = e.isBuilding ? Math.max(e.radius * s * 1.1, 2.6) : 1.8 * big;
      g.fillStyle = '#0a1c26'; const luft = isUnitKind(e.kind) && UNITS[e.kind].armor === 'luft'; if (!luft) g.fillRect(e.x * s - r - 0.8, e.z * s - r - 0.8, r * 2 + 1.6, r * 2 + 1.6);
      g.fillStyle = ctl.selected.has(e.id) ? '#fff' : FACTIONS[e.tracht ?? st.factions[e.look ?? e.side]].color;
      if (luft) { const q = r * 1.7; g.beginPath(); g.moveTo(e.x * s, e.z * s - q); g.lineTo(e.x * s + q, e.z * s + q); g.lineTo(e.x * s - q, e.z * s + q); g.fill(); }
      else g.fillRect(e.x * s - r, e.z * s - r, r * 2, r * 2);
    }
    // Züge fahren nach Fahrplan, man sieht sie deshalb überall; die Spitze ist hell
    for (const z of st.zuege) {
      const line = zugStrecke(map, z), b = Math.max(2.6 * big, 3 * s);
      for (const [w, col] of [[b + 2, '#0a1c26'], [b, z.kaputt ? '#7d726a' : '#ffcf6e']] as const) {
        g.beginPath();
        for (let i = 0; i <= z.wagen.length; i++) { const p = ortAuf(line, z.s - WAGEN * i); if (i) g.lineTo(p.x * s, p.z * s); else g.moveTo(p.x * s, p.z * s); }
        g.setLineDash([]); g.lineWidth = w; g.strokeStyle = col; g.stroke();
      }
      const k = wagenOrt(line, z.s, 0); g.fillStyle = z.kaputt ? '#c9beb4' : '#fff'; g.beginPath(); g.arc(k.x * s, k.z * s, b * 0.62, 0, 7); g.fill();
    }
    // Viadukt: zwei Klammern neben dem Gleis, die Farbe zeigt den Zustand
    if (map.viadukt) {
      const { von, bis } = map.viadukt, a = ortAuf(map.rail, von), b = ortAuf(map.rail, bis), l = Math.hypot(b.x - a.x, b.z - a.z) || 1, ex = (b.x - a.x) / l, ez = (b.z - a.z) / l, v = st.mission?.viadukt, k = v ? v.hp / v.maxHp : 1, q = 3.2 * big, w = q * 0.7;
      for (const [dick, col] of [[4, '#0a1c26'], [1.9, k > 0.6 ? '#f1ead6' : k > 0.3 ? '#ffcf6e' : '#ff8a4c']] as const) for (const o of [-1, 1]) {
        const P = (p: Vec2, quer: number, vor: number) => [p.x * s + ez * quer * o + ex * vor, p.z * s - ex * quer * o + ez * vor] as const;
        g.beginPath(); g.moveTo(...P(a, q + w, -w)); g.lineTo(...P(a, q, 0)); g.lineTo(...P(b, q, 0)); g.lineTo(...P(b, q + w, w)); g.setLineDash([]); g.lineWidth = dick; g.strokeStyle = col; g.stroke();
      }
    }
    // von Hand gehaltene Weichen: Gabel auf einer Scheibe, türkis solange gehalten
    for (const w of st.mission?.weichen ?? []) {
      const x = w.x * s, y = w.z * s, q = 4.6 * big;
      g.beginPath(); g.arc(x, y, q, 0, 7); g.setLineDash([]); g.fillStyle = w.an ? '#5fe0c6' : '#e0a873'; g.fill(); g.lineWidth = 1.4; g.strokeStyle = '#0a1c26'; g.stroke();
      g.beginPath(); g.moveTo(x, y + q * 0.65); g.lineTo(x, y - q * 0.65); g.moveTo(x, y + q * 0.1); g.lineTo(x + q * 0.5, y - q * 0.5); g.lineWidth = 1.5 * big; g.stroke();
    }
    // kaputte Gleisstücke: Kreuz auf der Bahnlinie
    for (const b of st.mission?.gleisbruch ?? []) if (!b.heil) {
      const line = map.rail, p = ortAuf(line, b.ab * laenge(line)), x = p.x * s, y = p.z * s, q = 2.8 * big;
      for (const [w, col] of [[4.4, '#0a1c26'], [2.2, '#ff8a4c']] as const) { g.beginPath(); g.moveTo(x - q, y - q); g.lineTo(x + q, y + q); g.moveTo(x + q, y - q); g.lineTo(x - q, y + q); g.setLineDash([]); g.lineWidth = w * Math.max(big, 0.8); g.strokeStyle = col; g.stroke(); }
    }
    for (const p of st.points) { const o = ctl.owner(p); drawPoint(g, p.x * s, p.z * s, 4.4 * big, p.art, o === null ? null : FACTIONS[st.factions[o]].color); }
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
