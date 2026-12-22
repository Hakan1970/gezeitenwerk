import type { GameState } from '../shared/types';
import { attr, clamp, css, h, show, txt, vibrate } from './dom';

/** Frisch erschienene Karten nehmen kurz keine Taste an, damit niemand mit einer Gruppentaste entscheidet */
const SCHONZEIT = 700;

/**
 * Entscheidung der Mission: Karte mit zwei Antworten und ablaufender Zeit. Sie sucht sich selbst die freie Stelle,
 * die der Bildmitte am nächsten liegt, und verdeckt weder Ziele noch Funk noch Auswahl.
 */
export function createFrage(st: GameState, root: HTMLElement, antwort: (wahl: number) => void): { taste(code: string): boolean; update(frei: boolean): void } {
  const text = h('p', { class: 'fr-t', id: 'frage-text' }), rest = h('i'), knoepfe = h('div', { class: 'fr-k' });
  const el = h('section', { class: 'frage panel', role: 'group', 'aria-labelledby': 'frage-text', hidden: true }, h('div', { class: 'fr-z', 'aria-hidden': 'true' }, rest), text, knoepfe);
  const live = h('div', { class: 'vh', role: 'status', 'aria-live': 'assertive' });
  root.append(live, el);
  let id: string | null = null, seit = 0, ort = '';

  const hindernisse = (): DOMRect[] => [...root.querySelectorAll('.res, .umw, .sys > button, .map, .notes > *, .groups, .powers, .sheet, .sel, .place, .dock')]
    .filter(e => !(e as HTMLElement).hidden && !e.classList.contains('vh')).map(e => e.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
  function platz(): void {
    const auf = hindernisse(), W = innerWidth, H = innerHeight, L = 8;
    const lage = `${W}x${H}|${auf.map(r => [r.left, r.top, r.right, r.bottom].map(Math.round).join()).join(';')}`;
    if (lage === ort) return;
    ort = lage;
    let best: { x: number; y: number; w: number; note: number } | null = null;
    for (const w of [460, 380, 320, 270, 230]) {
      if (w > W - 2 * L) continue;
      el.style.width = `${w}px`;
      const hoch = el.offsetHeight;
      for (let y = L; y <= H - hoch - L; y += 12) for (let x = L; x <= W - w - L; x += 12) {
        let zu = 0;
        for (const r of auf) zu += Math.max(0, Math.min(x + w + L, r.right) - Math.max(x - L, r.left)) * Math.max(0, Math.min(y + hoch + L, r.bottom) - Math.max(y - L, r.top));
        const note = zu * 10 + Math.abs(x + w / 2 - W / 2) + Math.abs(y + hoch / 2 - H * 0.6) + (460 - w) * 0.7;
        if (!best || note < best.note) best = { x, y, w, note };
      }
    }
    if (!best) return;
    el.style.width = `${best.w}px`;
    css(el, 'transform', `translate(${best.x}px,${best.y}px)`);
  }
  return {
    taste(code) {
      if (el.hidden || !id || performance.now() - seit < SCHONZEIT) return false;
      const n = code === 'Digit1' || code === 'Numpad1' ? 0 : code === 'Digit2' || code === 'Numpad2' ? 1 : -1;
      if (n < 0) return false;
      antwort(n); return true;
    },
    update(frei) {
      const f = st.mission?.frage ?? null;
      show(el, !!f && frei);
      if (!f) { id = null; return; }
      if (id !== f.id) {
        id = f.id; seit = performance.now(); ort = '';
        txt(text, f.text);
        knoepfe.replaceChildren(...f.optionen.map((o, i) => h('button', { type: 'button', class: 'btn', mousedown: (e: Event) => e.preventDefault(), click: () => { if (performance.now() - seit > 250) antwort(i); } }, h('kbd', {}, String(i + 1)), h('span', {}, o))));
        live.textContent = `Entscheidung: ${f.text} ${f.optionen.map((o, i) => `${i + 1}: ${o}`).join(', ')}.`;
        vibrate([40, 50, 40]);
      }
      css(rest, 'transform', `scaleX(${clamp(f.rest / Math.max(f.von, 0.1), 0, 1).toFixed(3)})`);
      attr(el, 'data-eilt', f.rest < 5 ? 'ja' : 'nein');
      if (frei) platz();
    },
  };
}
