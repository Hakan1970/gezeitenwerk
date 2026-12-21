import { TIDE_HIGH, TIDE_LOW, TIDE_SECONDS } from '../shared/data';
import type { TidePhase, TideState } from '../shared/types';
import { attr, cls, h, mmss, txt } from './dom';

const ORDER: TidePhase[] = ['ebbe', 'steigt', 'flut', 'faellt'];
const NAME: Record<TidePhase, string> = { ebbe: 'Ebbe', steigt: 'Steigt', flut: 'Flut', faellt: 'Fällt' };
const NEXT: Record<TidePhase, string> = { ebbe: 'Flut in', steigt: 'Höchststand in', flut: 'Wasser sinkt in', faellt: 'Ebbe in' };
export const WARN_AT = 15;

/** Pegel zu einem Zeitpunkt relativ zu jetzt */
function levelAt(t: TideState, dt: number): number {
  let i = ORDER.indexOf(t.phase), into = TIDE_SECONDS[t.phase] - t.nextIn + dt;
  for (let k = 0; k < 8; k++) {
    const d = TIDE_SECONDS[ORDER[i]!];
    if (into < 0) { i = (i + 3) % 4; into += TIDE_SECONDS[ORDER[i]!]; } else if (into >= d) { into -= d; i = (i + 1) % 4; } else break;
  }
  const p = ORDER[i]!, e = 0.5 - Math.cos((Math.PI * into) / TIDE_SECONDS[p]) / 2;
  return p === 'ebbe' ? TIDE_LOW : p === 'flut' ? TIDE_HIGH : p === 'steigt' ? TIDE_LOW + (TIDE_HIGH - TIDE_LOW) * e : TIDE_HIGH - (TIDE_HIGH - TIDE_LOW) * e;
}

/** Tidenschreiber: Papierstreifen läuft unter dem Messingzeiger durch */
export function createTide(): { el: HTMLElement; draw(t: TideState): void; dispose(): void } {
  const cv = h('canvas', { 'aria-hidden': 'true' });
  const name = h('b'), next = h('span'), time = h('strong'), level = h('span', { class: 'lvl' });
  const el = h('div', { class: 'tide panel', role: 'group' },
    h('div', { class: 'tide-t' }, name, level, h('span', { class: 'tide-n' }, next, time)), cv);
  const g = cv.getContext('2d')!;
  let W = 0, H = 0, cur: TideState | null = null;
  const ro = new ResizeObserver(() => {
    W = cv.clientWidth; H = cv.clientHeight;
    const d = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * d); cv.height = Math.round(H * d); g.setTransform(d, 0, 0, d, 0, 0);
    if (cur) draw(cur);
  });
  ro.observe(cv);

  function draw(t: TideState): void {
    cur = t;
    const warn = t.phase === 'ebbe' && t.nextIn <= WARN_AT, high = t.phase === 'steigt' || t.phase === 'flut';
    txt(name, NAME[t.phase]); txt(next, NEXT[t.phase]); txt(time, mmss(t.nextIn));
    txt(level, `${t.level < 0 ? '−' : '+'}${Math.abs(t.level).toFixed(1).replace('.', ',')} m`);
    cls(el, 'warn', warn); cls(el, 'high', high);
    attr(el, 'aria-label', `Gezeiten: ${NAME[t.phase]}`);
    if (!W) return;
    const back = 10, ahead = W < 280 ? 62 : 90, span = back + ahead, X = (s: number) => ((s + back) / span) * W;
    const Y = (v: number) => H - 4 - ((v - TIDE_LOW) / (TIDE_HIGH - TIDE_LOW)) * (H - 11);
    g.clearRect(0, 0, W, H);
    // Zeitraster: alle 15 s, mitlaufend
    const into = TIDE_SECONDS[t.phase] - t.nextIn;
    g.strokeStyle = 'rgba(242,236,220,.14)'; g.lineWidth = 1; g.beginPath();
    for (let s = -((into + 300) % 15) - 15; s < ahead; s += 15) { const x = Math.round(X(s)) + 0.5; if (x > 0) { g.moveTo(x, 0); g.lineTo(x, H); } }
    g.stroke();
    const line = () => { for (let x = 0; x <= W; x += 2) { const y = Y(levelAt(t, (x / W) * span - back)); if (x) g.lineTo(x, y); else g.moveTo(x, y); } };
    g.beginPath(); line(); g.lineTo(W, H); g.lineTo(0, H); g.closePath();
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, warn || high ? 'rgba(240,178,74,.75)' : 'rgba(47,198,181,.65)'); gr.addColorStop(1, 'rgba(24,110,122,.55)');
    g.fillStyle = gr; g.fill();
    g.beginPath(); line(); g.strokeStyle = '#f4efe2'; g.lineWidth = 1.75; g.stroke();
    // Zeiger
    const x = X(0), y = Y(t.level);
    g.fillStyle = 'rgba(8,24,33,.42)'; g.fillRect(0, 0, x, H);
    g.strokeStyle = '#e9b95a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
    g.fillStyle = '#e9b95a'; g.beginPath(); g.moveTo(x - 5, 0); g.lineTo(x + 5, 0); g.lineTo(x, 6); g.fill();
    g.beginPath(); g.arc(x, y, 4, 0, 7); g.fillStyle = '#f4efe2'; g.fill(); g.strokeStyle = '#0b2430'; g.stroke();
  }
  return { el, draw, dispose() { ro.disconnect(); } };
}
