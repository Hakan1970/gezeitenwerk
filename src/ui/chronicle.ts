import { FACTIONS, costOf, isUnitKind } from '../shared/data';
import type { GameEvent, GameState, Side } from '../shared/types';
import { gegner, ich } from '../shared/seite';
import { h, mmss } from './dom';

const EVERY = 10;
export interface Sample { t: number; v: [number, number] }
/** Mitschrift der Partie für die Statistik. Nach dem Laden fehlt der Anfang, dann bleibt sie leer. */
export interface Chronicle {
  /** eingesetzte Fähigkeiten, eigene zuerst, null ohne vollständige Mitschrift */
  powers(): [number, number] | null;
  samples(): readonly Sample[];
  update(): void;
  event(e: GameEvent): void;
}
/** Truppenstärke: Preis aller Kampf- und Hilfstruppen, gewichtet mit ihrem Zustand; eigene zuerst */
function strength(st: GameState): [number, number] {
  const v: [number, number] = [0, 0];
  for (const e of st.entities.values()) if (isUnitKind(e.kind) && e.kind !== 'laster' && e.kind !== 'bauwagen') v[e.side] += costOf(st.factions[e.side], e.kind, 1, st.chefs[e.side]) * (e.hp / e.maxHp);
  return [Math.round(v[ich]), Math.round(v[gegner])];
}
export function createChronicle(st: GameState): Chronicle {
  const whole = st.time < 1, log: Sample[] = [], used: Record<Side, number> = { 0: 0, 1: 0 };
  let next = 0, closed = false;
  return {
    powers: () => (whole ? [used[ich], used[gegner]] : null),
    samples: () => log,
    update() {
      if (!whole || closed || (st.time < next && st.winner === null)) return;
      log.push({ t: st.time, v: strength(st) }); next = (Math.floor(st.time / EVERY) + 1) * EVERY; closed = st.winner !== null;
    },
    event(e) { if (e.type === 'power') used[e.side]++; },
  };
}

const nice = (v: number): number => { const p = 10 ** Math.floor(Math.log10(Math.max(v, 1))); return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= v)!; };
const num = (v: number): string => Math.round(v).toLocaleString('de-DE');

/** Verlauf der Truppenstärke: eigene Linie durchgezogen, gegnerische gestrichelt. Null, wenn es zu wenig zu zeigen gibt. */
export function strengthChart(st: GameState, log: readonly Sample[]): HTMLElement | null {
  const end = log[log.length - 1]?.t ?? 0;
  if (log.length < 3 || end < EVERY * 2) return null;
  const W = 400, H = 120, L = 44, R = 8, T = 8, B = 20, top = nice(Math.max(100, ...log.flatMap(s => s.v)));
  const X = (t: number) => L + (t / end) * (W - L - R), Y = (v: number) => T + (1 - v / top) * (H - T - B);
  const path = (i: 0 | 1) => log.map((s, n) => `${n ? 'L' : 'M'}${X(s.t).toFixed(1)} ${Y(s.v[i]).toFixed(1)}`).join('');
  const names = [FACTIONS[st.factions[ich]].name, FACTIONS[st.factions[gegner]].name] as const;
  const box = h('div', { class: 'graph', role: 'img', tabindex: '0', 'aria-label': `Verlauf der Truppenstärke über ${mmss(end)} Minuten. Höchster Wert ${names[0]}: ${num(Math.max(...log.map(s => s.v[0])))}, ${names[1]}: ${num(Math.max(...log.map(s => s.v[1])))}.` });
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
${[0, 0.5, 1].map(k => `<path class="grid" d="M${L} ${Y(top * k)}H${W - R}"/><text x="${L - 6}" y="${Y(top * k) + 4}" text-anchor="end">${num(top * k)}</text>`).join('')}
<text x="${L}" y="${H - 4}">0:00</text><text x="${W - R}" y="${H - 4}" text-anchor="end">${mmss(end)}</text>
<path class="l1" d="${path(1)}"/><path class="l0" d="${path(0)}"/>
<g class="pin" visibility="hidden"><path class="hair" d="M0 ${T}V${H - B}"/><circle class="p1" r="4"/><circle class="p0" r="4"/></g></svg>`;
  const key = (i: 0 | 1, val: HTMLElement) => h('li', {}, h('i', { class: `k${i}` }), names[i], val);
  const v0 = h('b'), v1 = h('b'), at = h('span', { class: 'graph-t' }), pin = box.querySelector('.pin')!;
  let on = -1;
  const mark = (n: number) => {
    on = n; const s = log[n];
    pin.setAttribute('visibility', s ? 'visible' : 'hidden');
    v0.textContent = s ? num(s.v[0]) : ''; v1.textContent = s ? num(s.v[1]) : ''; at.textContent = s ? `bei ${mmss(s.t)}` : '';
    if (!s) return;
    const x = X(s.t); pin.querySelector('.hair')!.setAttribute('transform', `translate(${x})`);
    for (const i of [0, 1] as const) { const c = pin.querySelector(`.p${i}`)!; c.setAttribute('cx', String(x)); c.setAttribute('cy', String(Y(s.v[i]))); }
  };
  const near = (e: PointerEvent) => {
    const r = box.getBoundingClientRect(), t = (((e.clientX - r.left) / r.width) * W - L) / (W - L - R) * end;
    mark(log.reduce((b, s, i) => (Math.abs(s.t - t) < Math.abs(log[b]!.t - t) ? i : b), 0));
  };
  box.addEventListener('pointermove', near); box.addEventListener('pointerdown', near);
  box.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') mark(-1); });
  box.addEventListener('blur', () => mark(-1));
  box.addEventListener('keydown', e => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
    e.preventDefault(); mark(on < 0 ? log.length - 1 : Math.min(log.length - 1, Math.max(0, on + d)));
  });
  return h('figure', { class: 'course' }, h('figcaption', {}, h('b', {}, 'Truppenstärke'), at), h('ul', { class: 'graph-k' }, key(0, v0), key(1, v1)), box);
}
