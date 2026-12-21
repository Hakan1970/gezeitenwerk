/**
 * Fettstift auf der Lagekarte: eigene Handschrift in Großbuchstaben und wacklige Kringel als SVG-Linien.
 * So sieht die Beschriftung auf jedem Gerät gleich aus, ohne eine Schriftdatei zu laden.
 * Zeichenfeld 6 x 10, Grundlinie y = 10. [Breite, Pfad]
 */
const GLYPH: Record<string, [number, string]> = {
  A: [6, 'M0 10.2L2.8 0 5.8 10M1.2 6.6L5 6.3'], B: [5.4, 'M.4 0L.2 10M.3.2C6-.6 5.8 4.6.6 4.8 7 4.6 6.4 10.4.2 10'],
  C: [5.4, 'M5.2 1.4C2-1.4-.2 2.2.2 5.6.6 10.6 3.4 11 5.4 8.6'], D: [5.8, 'M.5.2L.3 10M.2.2C7.6-.2 7.4 9.8.2 10'],
  E: [4.8, 'M4.8.1L.4.3.3 10 5 9.7M.4 4.9L3.9 4.7'], F: [4.7, 'M4.8 0L.4.3.2 10.2M.4 5L3.8 4.7'],
  G: [6, 'M5.3 1.4C2-1.3-.2 2.4.2 5.8.6 10.8 5.4 11 5.5 6L3.3 6.1'], H: [5.6, 'M.4 0L.2 10M5.4-.1L5.2 10.1M.3 5.2L5.3 4.8'],
  I: [1.4, 'M.8 0L.6 10'], J: [4.6, 'M4.2 0L4.1 7.6C4 11 .6 10.8.2 8.2'], K: [5.4, 'M.4 0L.3 10M5 .2L.5 5.6 5.5 10.2'],
  L: [4.6, 'M.5 0L.3 9.9 4.9 9.6'], M: [7, 'M.2 10.1L.9.1 3.5 6.2 6.2 0 6.9 10'], N: [5.8, 'M.3 10L.5.2 5.3 9.9 5.5-.1'],
  O: [6, 'M3.2.1C-.6-.2-.6 10 2.9 10 6.8 10.2 6.9.6 2.6 0'], P: [5.2, 'M.4.2L.2 10.1M.2.3C6.6-.6 6.4 5.6.4 5.5'],
  Q: [6.2, 'M3.2.1C-.6-.2-.6 10 2.9 10 6.8 10.2 6.9.6 2.6 0M3.6 7.4L6.4 10.7'], R: [5.5, 'M.4.2L.2 10.1M.2.3C6.4-.6 6.2 5.2.5 5.2L5.5 10.2'],
  S: [5, 'M4.7 1.2C2.6-1-.2.4.4 2.8 1 5 5 5 4.8 7.6 4.5 10.7 1.2 10.8.1 8.7'], T: [5.2, 'M0 .3L5.4 0M2.7.2L2.5 10.1'],
  U: [5.7, 'M.4 0C0 6-.2 10 2.7 10.1 5.8 10 5.5 5 5.4-.1'], V: [5.6, 'M0 0L2.9 10 5.7-.1'], W: [7.6, 'M0 0L1.9 10 3.9 3 5.7 10 7.7-.1'],
  X: [5.4, 'M.2 0L5.4 10.1M5.1-.1L0 10'], Y: [5.4, 'M0 0L2.8 5M5.5-.1L2.8 5 2.6 10.1'], Z: [5.4, 'M.2.3L5.2 0 .1 9.9 5.6 9.7'],
  '0': [5, 'M2.7.1C-.6 0-.4 10 2.4 10 5.7 10 5.8.4 2.2.1'], '1': [2.8, 'M.1 2.4L2.2 0 2 10.1'], '2': [5, 'M.3 2.2C.8-.9 5-.4 4.6 3 4.2 5.6 1.6 7.6.1 9.9L5.1 9.7'],
  '3': [4.8, 'M.3 1.2C2-.8 4.6 0 4.3 2.4 4.1 4.3 2.7 4.8 1.7 4.8 5.7 4.7 5.6 9.9 2.5 10.1 1.3 10.1.5 9.5 0 8.7'], '4': [5.4, 'M3.6 0L0 6.7 5.5 6.5M4.2 3.8L3.9 10.2'],
  '5': [4.9, 'M4.7.1L.9.3.5 4.6C5.4 3 6 9.9 2.1 10.1 1.2 10.1.5 9.7 0 9'], '6': [5, 'M4.2.2C1 1.6-.2 5 .3 7.8 1 11 5 10.6 4.9 7.4 4.7 4.4 1.2 4.6.3 7.3'],
  '7': [5, 'M0 .3L5 0C3.3 3.2 2.2 6.2 1.8 10.2M1 5L4.2 4.8'], '8': [4.9, 'M4.2 1.2C2-1.4-.6 2 1.6 4 3.6 5.4 5.2 6.2 4.7 8.2 4 10.9.4 10.7.3 8 .4 5.4 4.7 4.4 4.4 1.7'], '9': [4.9, 'M4.5 2.4C3.6-.9.3-.2.3 2.8.4 5.5 4.2 5.5 4.6 2.3L4.2 10.2'],
  '-': [3.4, 'M.2 5.3L3.2 5.1'], '.': [1, 'M.5 9.7L.6 10'], ',': [1, 'M.7 9.4L.2 11.3'], '?': [4.4, 'M.2 1.8C.8-.8 4.8-.2 4.3 2.7 4 4.6 2.2 4.6 2.2 7M2.1 9.7L2.2 10'], '!': [1, 'M.7 0L.5 7M.5 9.7L.5 10'],
};
const DOTS = 'M1.500-2.600L1.500-2.300M4-2.700L4-2.400';
const GAP = 1.7, SPACE = 3.4;

const split = (s: string): string => s.toLocaleUpperCase('de-DE').replace(/ß/g, 'SS').replace(/[–—]/g, '-');
export function handWidth(text: string, size: number): number {
  let x = 0;
  for (const c of split(text)) x += c === ' ' ? SPACE : (GLYPH[c.normalize('NFD')[0]!]?.[0] ?? 0) + GAP;
  return (Math.max(0, x - GAP) * size) / 10;
}
/** Textzeile mit Grundlinie bei (x, y); size = Versalhöhe. Die Buchstaben tanzen leicht, aber immer gleich. */
export function handText(text: string, x: number, y: number, size: number, anchor: 'start' | 'middle' | 'end' = 'start'): string {
  const k = size / 10;
  let cx = x - (anchor === 'middle' ? handWidth(text, size) / 2 : anchor === 'end' ? handWidth(text, size) : 0), out = '', i = 0;
  for (const c of split(text)) {
    i++;
    if (c === ' ') { cx += SPACE * k; continue; }
    const base = c.normalize('NFD')[0]!, g = GLYPH[base];
    if (!g) continue;
    const lift = Math.sin(i * 2.4 + text.length) * 0.35, tilt = Math.sin(i * 1.7 + text.length) * 2.2 + 2;
    out += `<path transform="translate(${cx.toFixed(2)} ${(y - size + lift * k).toFixed(2)}) scale(${k.toFixed(3)}) skewX(${(-tilt).toFixed(1)})" d="${g[1]}${base !== c ? DOTS : ''}"/>`;
    cx += (g[0] + GAP) * k;
  }
  return out;
}
/** Von Hand gezogener Ring, der über seinen Anfang hinausläuft */
export function ring(cx: number, cy: number, r: number, seed: number, turns = 1.12): string {
  const n = Math.round(turns * 12), pts: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const a = -2.1 + seed + (i / 12) * Math.PI * 2, q = r * (1 + 0.06 * Math.sin(a * 2 + seed * 3) + 0.09 * (i / 12 - 0.5));
    pts.push([cx + Math.cos(a) * q * 1.06, cy + Math.sin(a) * q * 0.96]);
  }
  return soft(pts);
}
/** weiche Linie durch Punkte */
export function soft(p: [number, number][]): string {
  let d = `M${p[0]![0].toFixed(2)} ${p[0]![1].toFixed(2)}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i]!, b = p[i]!, c = p[i + 1]!, e = p[i + 2] ?? c;
    d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(2)} ${(b[1] + (c[1] - a[1]) / 6).toFixed(2)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(2)} ${(c[1] - (e[1] - b[1]) / 6).toFixed(2)} ${c[0].toFixed(2)} ${c[1].toFixed(2)}`;
  }
  return d;
}
