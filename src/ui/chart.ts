import { MISSIONS } from '../campaign/missions';

/**
 * Seekarte der Küste als SVG. Das Gelände ist eine feste Höhenfunktion, aus der Höhenlinien
 * gezogen werden; so passt jede neue Mission auf die Karte, ohne dass sie neu gezeichnet wird.
 * Karteneinheiten: 160 x 100, mapPos (0..100) wird waagerecht mit 1,6 gestreckt.
 */
export interface Frame { x: number; y: number; w: number; h: number }
export const toChart = (p: { x: number; y: number }): { x: number; y: number } => ({ x: p.x * 1.6, y: p.y });

const hash = (x: number, y: number): number => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32; };
function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u) * (1 - v) + (hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u) * v;
}
const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number): number => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
/** über 1 = Land */
function height(x: number, y: number): number {
  const n = noise(x / 19 + 3, y / 19 + 7) * 0.55 + noise(x / 8 + 40, y / 8 + 11) * 0.28 + noise(x / 3.5, y / 3.5 + 90) * 0.1;
  const coast = 1.5 * Math.exp(-y / 13) + 1.3 * Math.exp(-(100 - y) / 9) * (0.45 + 0.55 * Math.exp(-(((x - 70) / 75) ** 2)));
  const capes = bump(x, y, 58, 9, 13, 15) + 0.9 * bump(x, y, 4, 40, 15, 19) + 0.75 * bump(x, y, 84, 74, 10, 7) + 0.7 * bump(x, y, 43, 82, 15, 9) + 1.1 * bump(x, y, 158, 48, 12, 22) + 0.62 * bump(x, y, 122, 40, 7, 6);
  return n * 0.8 + coast * 0.75 + capes * 0.85 - 0.06;
}

const STEP = 1.6, NX = 104, NY = 66; // ein Rand außerhalb schließt alle Linien
let grid: Float32Array | null = null;
function field(): Float32Array {
  if (grid) return grid;
  grid = new Float32Array((NX + 1) * (NY + 1));
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) grid[j * (NX + 1) + i] = i === 0 || j === 0 || i === NX || j === NY ? -9 : height((i - 2) * STEP, (j - 2) * STEP);
  return grid;
}
/** geschlossene Höhenlinien als ein Pfad (Marching Squares) */
function contour(level: number): string {
  const f = field(), W = NX + 1, next = new Map<number, number[]>(), pts = new Map<number, [number, number]>();
  // Kantenschlüssel: 2*Index waagerecht, 2*Index+1 senkrecht
  const cut = (a: number, b: number): number => {
    const id = b - a === 1 ? a * 2 : a * 2 + 1;
    if (!pts.has(id)) { const t = Math.min(Math.max((level - f[a]!) / (f[b]! - f[a]!), 0), 1), ax = a % W, ay = Math.floor(a / W); pts.set(id, [(ax + (b - a === 1 ? t : 0) - 2) * STEP, (ay + (b - a === 1 ? 0 : t) - 2) * STEP]); }
    return id;
  };
  const link = (p: number, q: number) => { for (const [a, b] of [[p, q], [q, p]] as const) { const l = next.get(a); if (l) l.push(b); else next.set(a, [b]); } };
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
    const a = j * W + i, b = a + 1, c = a + W + 1, d = a + W;
    const e: number[] = [];
    if ((f[a]! > level) !== (f[b]! > level)) e.push(cut(a, b));
    if ((f[b]! > level) !== (f[c]! > level)) e.push(cut(b, c));
    if ((f[d]! > level) !== (f[c]! > level)) e.push(cut(d, c));
    if ((f[a]! > level) !== (f[d]! > level)) e.push(cut(a, d));
    if (e.length === 2) link(e[0]!, e[1]!);
    else if (e.length === 4) { if (f[a]! > level) { link(e[0]!, e[1]!); link(e[2]!, e[3]!); } else { link(e[0]!, e[3]!); link(e[1]!, e[2]!); } }
  }
  let out = '';
  const used = new Set<number>();
  for (const s of next.keys()) {
    if (used.has(s)) continue;
    const loop: [number, number][] = [];
    for (let p: number | undefined = s; p !== undefined; p = next.get(p)!.find(q => !used.has(q))) { used.add(p); loop.push(pts.get(p)!); }
    if (loop.length < 6) continue;
    // durch die Kantenmitten geglättet
    const m = (k: number) => { const a = loop[k % loop.length]!, b = loop[(k + 1) % loop.length]!; return `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`; };
    out += `M${m(0)}`;
    for (let k = 1; k <= loop.length; k++) { const a = loop[k % loop.length]!; out += `Q${a[0].toFixed(1)} ${a[1].toFixed(1)} ${m(k)}`; }
    out += 'z';
  }
  return out;
}

/** weiche Linie durch die Punkte (Catmull-Rom) */
function route(ps: { x: number; y: number }[], legs = ps.length - 1): string {
  if (legs < 1) return '';
  let d = `M${ps[0]!.x} ${ps[0]!.y}`;
  for (let i = 0; i < Math.min(legs, ps.length - 1); i++) {
    const a = ps[i - 1] ?? ps[i]!, b = ps[i]!, c = ps[i + 1]!, e = ps[i + 2] ?? c;
    d += `C${(b.x + (c.x - a.x) / 6).toFixed(1)} ${(b.y + (c.y - a.y) / 6).toFixed(1)} ${(c.x - (e.x - b.x) / 6).toFixed(1)} ${(c.y - (e.y - b.y) / 6).toFixed(1)} ${c.x} ${c.y}`;
  }
  return d;
}

/** Ausschnitt um die Missionen eines Kapitels, immer im Verhältnis 16:10 */
export function frameFor(ids: string[]): Frame {
  const ps = MISSIONS.filter(m => ids.includes(m.id)).map(m => toChart(m.mapPos));
  const x0 = Math.min(...ps.map(p => p.x)), x1 = Math.max(...ps.map(p => p.x)), y0 = Math.min(...ps.map(p => p.y)), y1 = Math.max(...ps.map(p => p.y));
  const w = Math.min(160, Math.max(96, x1 - x0 + 34, (y1 - y0 + 30) * 1.6)), h = w / 1.6;
  const fit = (mid: number, size: number, max: number) => Math.min(Math.max(mid - size / 2, 0), max - size);
  return { x: fit((x0 + x1) / 2, w, 160), y: fit((y0 + y1) / 2 + 2, h, 100), w, h };
}

const SEA: [number, string][] = [[0.36, '#123f4d'], [0.52, '#1a5560'], [0.7, '#2b6d70'], [0.86, '#55806f']];
let base = '';
function terrain(): string {
  if (base) return base;
  const land = contour(1);
  let nums = '';
  for (let j = 0; j < 9; j++) for (let i = 0; i < 15; i++) {
    const x = 5 + i * 10.6 + hash(i, j + 50) * 6, y = 7 + j * 10.6 + hash(i + 50, j) * 6, v = height(x, y);
    if (v > 0.8 || MISSIONS.some(m => { const p = toChart(m.mapPos); return Math.hypot(p.x - x, p.y - y) < 9; })) continue;
    nums += `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}">${Math.max(1, Math.round((0.95 - v) * 22))}</text>`;
  }
  let net = '';
  for (let x = 20; x < 160; x += 20) net += `M${x} 0V100`;
  for (let y = 20; y < 100; y += 20) net += `M0 ${y}H160`;
  return (base = `<rect x="-2" y="-2" width="164" height="104" fill="#0c303e"/>`
    + SEA.map(([l, c]) => `<path d="${contour(l)}" fill="${c}" fill-rule="evenodd" stroke="#0c303e" stroke-opacity=".5" stroke-width=".22"/>`).join('')
    + `<path d="${land}" fill="none" stroke="#c9a96a" stroke-opacity=".28" stroke-width="2.600"/><path d="${land}" fill="#d9bd85" fill-rule="evenodd" stroke="#4d3d22" stroke-width=".5"/>`
    + `<path d="${contour(1.22)}" fill="#c8a96c" fill-rule="evenodd"/><path d="${contour(1.5)}" fill="#b5935a" fill-rule="evenodd"/>`
    + `<path d="${net}" stroke="#f4efe2" stroke-opacity=".11" stroke-width=".25" fill="none"/>`
    + `<g fill="#dfe9e2" fill-opacity=".42" font-size="2.300" font-style="italic" font-family="Georgia,serif" text-anchor="middle">${nums}</g>`);
}
/** done: Anteil der Route, der schon zurückgelegt ist (Zahl geschaffter Missionen) */
export function chartSvg(frame: Frame, done: number): string {
  const ps = MISSIONS.map(m => toChart(m.mapPos)), r = { x: frame.x + frame.w - 11, y: frame.y + frame.h - 11 };
  const rose = `<g transform="translate(${r.x} ${r.y})" stroke="#f4efe2" stroke-opacity=".6" stroke-width=".25" fill="none"><circle r="6.500"/><circle r="5.200" stroke-dasharray=".3 .72"/><path d="M0-8L1.200 0 0 8-1.200 0z" fill="#f4efe2" fill-opacity=".5"/><path d="M-6 0L0-1 6 0 0 1z" fill="#f4efe2" fill-opacity=".25"/></g>`;
  return `<svg viewBox="${frame.x} ${frame.y} ${frame.w} ${frame.h}" aria-hidden="true">${terrain()}${rose}`
    + `<path d="${route(ps)}" fill="none" stroke="#081c27" stroke-opacity=".7" stroke-width="1.700" stroke-linecap="round"/><path d="${route(ps)}" fill="none" stroke="#f4efe2" stroke-width=".7" stroke-dasharray=".1 2" stroke-linecap="round"/>`
    + `<path d="${route(ps, done)}" fill="none" stroke="#45d3c2" stroke-width=".9" stroke-linecap="round"/></svg>`;
}
