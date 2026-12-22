import { MISSIONS } from '../campaign/missions';

/**
 * Geländekarte des Hochlands als SVG. Das Gelände ist eine feste Höhenfunktion, aus der Höhenlinien
 * gezogen werden; so passt jede neue Mission auf die Karte, ohne dass sie neu gezeichnet wird.
 * Vier Bergketten laufen von Nord nach Süd. Die Bahnlinie quert sie, und wo sie das tut, liegt ein Pass.
 * Karteneinheiten: 160 x 100, mapPos (0..100) wird waagerecht mit 1,6 gestreckt.
 */
export interface Frame { x: number; y: number; w: number; h: number }
export const toChart = (p: { x: number; y: number }): { x: number; y: number } => ({ x: p.x * 1.6, y: p.y });

const hash = (x: number, y: number): number => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2 ** 32; };
function noise(x: number, y: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u) * (1 - v) + (hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u) * v;
}
const bell = (d: number, r: number): number => Math.exp(-((d / r) ** 2));
/** Verlauf der Bahnlinie von West nach Ost */
const STOPS: [number, number][] = [[-30, 88], [-4, 86], [32, 79], [47, 63], [66, 69], [93, 61], [115, 46], [130, 51], [164, 42], [190, 42]];
function railY(x: number): number {
  const i = Math.min(Math.max(STOPS.findIndex(s => s[0] > x), 2), STOPS.length - 2), [a, b, c, d] = [STOPS[i - 2]!, STOPS[i - 1]!, STOPS[i]!, STOPS[i + 1]!];
  const w = c[0] - b[0], t = (x - b[0]) / w, m0 = ((c[1] - a[1]) / (c[0] - a[0])) * w, m1 = ((d[1] - b[1]) / (d[0] - b[0])) * w;
  return (2 * t ** 3 - 3 * t * t + 1) * b[1] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * c[1] + (t ** 3 - t * t) * m1;
}
/** Kammlinien der vier Bergketten */
const RIDGES: { x: number; lean: number; w: number; top: number }[] = [
  { x: 27, lean: 0.16, w: 9, top: 0.85 }, { x: 62, lean: 0.1, w: 10, top: 1.05 }, { x: 101, lean: 0.14, w: 10, top: 1 }, { x: 137, lean: -0.1, w: 9, top: 0.9 }];
const crest = (r: { x: number; lean: number }, y: number): number => r.x + (y - 50) * r.lean + 4 * Math.sin(y / 11 + r.x);
/** Schnittpunkte von Bahn und Kamm */
const PASSES = RIDGES.map(r => { let x = r.x; for (let i = 0; i < 12; i++) x = crest(r, railY(x)); return { x, y: railY(x) }; });
/** Straßenpass ohne Bahn, nördlich der Strecke */
const JOCH = { x: crest(RIDGES[1]!, 32), y: 32 };
PASSES.push(JOCH);
/** 0 = Salzpfanne, um 1 = Gipfel */
function height(x: number, y: number): number {
  const n = noise(x / 17 + 3, y / 17 + 7) * 0.5 + noise(x / 8 + 40, y / 8 + 11) * 0.32 + noise(x / 3.5, y / 3.5 + 90) * 0.12;
  let up = 0;
  for (const r of RIDGES) up += r.top * bell(x - crest(r, y), r.w) * (1 - 0.86 * bell(y - railY(crest(r, y)), 7)) * (1 - 0.8 * bell(Math.hypot(x - JOCH.x, (y - JOCH.y) * 1.5), 9));
  const rim = 0.7 * Math.exp(-y / 9) + 0.7 * Math.exp(-(100 - y) / 9);
  return n * 0.62 + (up * (0.62 + n * 0.5) + rim) * 0.72 - 0.16 * bell(y - railY(x), 9) - 0.3 * bell(Math.hypot((x - 47) * 0.8, y - 58), 9) - 0.2 * bell(Math.hypot((x - 82) * 0.7, y - 42), 8);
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

/** Ausschnitt um die Missionen einer Kampagne, immer im Verhältnis 16:10 */
export function frameFor(ids: string[]): Frame {
  const ps = MISSIONS.filter(m => ids.includes(m.id)).map(m => toChart(m.mapPos));
  const x0 = Math.min(...ps.map(p => p.x)), x1 = Math.max(...ps.map(p => p.x)), y0 = Math.min(...ps.map(p => p.y)), y1 = Math.max(...ps.map(p => p.y));
  const w = Math.min(160, Math.max(96, x1 - x0 + 34, (y1 - y0 + 30) * 1.6)), h = w / 1.6;
  const fit = (mid: number, size: number, max: number) => Math.min(Math.max(mid - size / 2, 0), max - size);
  return { x: fit((x0 + x1) / 2, w, 160), y: fit((y0 + y1) / 2 + 2, h, 100), w, h };
}

/** Farbstufen von unten nach oben: Salzpfanne, Talboden, Hang, Hochfläche, Fels */
const LAND: [number, string][] = [[0.2, '#f0e6cb'], [0.34, '#e6d5aa'], [0.5, '#d8bf8a'], [0.68, '#c6a46d'], [0.88, '#ad8757']];
const FINE = [0.27, 0.42, 0.59, 0.78, 1, 1.12];
let base = '';
/** Gedrucktes Blatt: Salzpfannen fast weiß, Täler hell, Bergketten braun, dazu Bahnlinie, Pässe und Höhenzahlen */
function terrain(): string {
  if (base) return base;
  let nums = '', salt = '';
  for (let j = 0; j < 9; j++) for (let i = 0; i < 15; i++) {
    const x = 5 + i * 10.6 + hash(i, j + 50) * 6, y = 7 + j * 10.6 + hash(i + 50, j) * 6, v = height(x, y);
    const near = Math.abs(y - railY(x)) < 4 || PASSES.some(p => Math.hypot(p.x - x, p.y - y) < 7) || MISSIONS.some(m => { const p = toChart(m.mapPos); return Math.hypot(p.x - x, p.y - y) < 9; });
    if (v < 0.5 || near) continue;
    nums += `<path d="M${x.toFixed(1)} ${(y - 3.3).toFixed(1)}l.8 1.3h-1.6z"/><text x="${x.toFixed(1)}" y="${y.toFixed(1)}">${Math.round(900 + v * 1500)}</text>`;
  }
  // Salzkruste als Tupfen
  for (let j = 0; j < 40; j++) for (let i = 0; i < 64; i++) { const x = i * 2.5 + hash(i, j) * 1.6, y = j * 2.5 + hash(j + 99, i) * 1.6; if (height(x, y) < 0.17) salt += `M${x.toFixed(1)} ${y.toFixed(1)}h.5`; }
  let net = '';
  for (let x = 20; x < 160; x += 20) net += `M${x} 0V100`;
  for (let y = 20; y < 100; y += 20) net += `M0 ${y}H160`;
  let rail = '';
  for (let x = -2; x <= 162; x += 2) rail += `${rail ? 'L' : 'M'}${x} ${railY(x).toFixed(2)}`;
  // Passzeichen: zwei Bögen, die Rücken an Rücken stehen
  const pass = PASSES.map(p => `<path d="M${p.x - 2.6} ${p.y - 6.6}q2.6 2.300 5.200 0M${p.x - 2.6} ${p.y + 6.6}q2.6-2.300 5.200 0"/>`).join('');
  return (base = '<rect x="-2" y="-2" width="164" height="104" fill="#fbf8ee"/>'
    + LAND.map(([l, c]) => `<path d="${contour(l)}" fill="${c}" fill-rule="evenodd" stroke="#7d5f38" stroke-opacity=".6" stroke-width=".18"/>`).join('')
    + `<g fill="none" stroke="#7d5f38" stroke-opacity=".5" stroke-width=".12">${FINE.map(l => `<path d="${contour(l)}"/>`).join('')}</g>`
    + `<path d="${salt}" stroke="#8a7a9c" stroke-opacity=".7" stroke-width=".3" stroke-linecap="round"/>`
    + `<path d="${net}" stroke="#2f3a38" stroke-opacity=".24" stroke-width=".16" fill="none"/>`
    + `<g fill="none"><path d="${rail}" stroke="#fbf8ee" stroke-width="2"/><path d="${rail}" stroke="#1d2726" stroke-width=".55"/><path d="${rail}" stroke="#1d2726" stroke-width="1.7" stroke-dasharray=".35 1.5"/></g>`
    + `<g fill="none" stroke="#1d2726" stroke-width=".7" stroke-linecap="round">${pass}</g>`
    + `<g fill="#4a3a22" font-size="2.2" font-family="Georgia,serif" text-anchor="middle">${nums}</g>`);
}
/** Faltkanten über das ganze Blatt */
const folds = (f: Frame): string => [1, 2].map(i => { const x = f.x + (f.w * i) / 3; return `<path d="M${x} ${f.y}v${f.h}" stroke="#fffdf2" stroke-opacity=".55" stroke-width="${f.w / 190}"/><path d="M${x + f.w / 210} ${f.y}v${f.h}" stroke="#6b5d3c" stroke-opacity=".2" stroke-width="${f.w / 190}"/>`; }).join('');

/** Ohne way nur das gedruckte Blatt; way zeichnet den Weg durch die Missionen einer Kampagne, done davon sind geschafft */
export function chartSvg(frame: Frame, way?: { ids: string[]; done: number }): string {
  const r = { x: frame.x + frame.w - 8, y: frame.y + frame.h - 9 }, k = frame.w / 96;
  const north = !way ? '' : `<g transform="translate(${r.x} ${r.y}) scale(${k})" stroke="#1d2726" stroke-width=".35" fill="none"><circle r="4.4" fill="#fbf8ee" fill-opacity=".8"/><path d="M0-6.200L1.700 2.600 0 1.500-1.700 2.600z" fill="#1d2726"/></g>`;
  const ps = way ? way.ids.map(id => MISSIONS.find(m => m.id === id)).filter(m => !!m).map(m => toChart(m.mapPos)) : [];
  const path = way ? `<g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="${0.62 * k}"><path d="${route(ps)}" stroke="#4d4a45" stroke-opacity=".8" stroke-dasharray="${1.6 * k} ${1.5 * k}" stroke-width="${0.45 * k}"/><path d="${route(ps, way.done)}" stroke="#b3261e"/></g>` : '';
  return `<svg viewBox="${frame.x} ${frame.y} ${frame.w} ${frame.h}" aria-hidden="true">${terrain()}${north}${folds(frame)}${path}</svg>`;
}
/** enger Ausschnitt um eine Mission für das Briefing */
export function frameAt(id: string, w = 62, ratio = 2.1): Frame {
  const m = MISSIONS.find(x => x.id === id) ?? MISSIONS[0]!, p = toChart(m.mapPos), h = w / ratio;
  const fit = (mid: number, size: number, max: number) => Math.min(Math.max(mid - size / 2, 0), max - size);
  return { x: fit(p.x, w, 160), y: fit(p.y, h, 100), w, h };
}
