import type { GameState } from '../shared/types';
import { attr, css, h, show, txt } from './dom';

/** Schleichmission: Anzeige, wie nah die Wachen am Alarm sind */
export function createWache(st: GameState, slot: HTMLElement): { update(): void } {
  const text = h('span', { role: 'status' }), bar = h('i', { class: 'obj-b' });
  const el = h('div', { class: 'wache panel', hidden: true }, h('span', { class: 'wa-a', 'aria-hidden': 'true' }), text, bar);
  slot.querySelector('.objs')?.after(el);
  if (!el.isConnected) slot.append(el);
  return {
    update() {
      const k = st.mission?.wache ?? null;
      show(el, !!k); if (!k) return;
      txt(text, k.alarm ? 'Alarm! Ihr seid entdeckt.' : k.stand > 0.02 ? 'Wachen werden aufmerksam' : 'Unbemerkt');
      attr(el, 'data-lage', k.alarm ? 'alarm' : k.stand > 0.02 ? 'warn' : 'ruhig');
      css(bar, '--v', k.alarm ? '1' : k.stand.toFixed(3));
    },
  };
}

/** Mission ohne Minikarte: An ihrer Stelle steht, warum das Bild fehlt, und wie stark der Störsender rauscht */
export function ohneKarte(st: GameState, el: HTMLElement): { update(): void } {
  const stufe = h('b'), balken = h('span', { class: 'peil-b', 'aria-hidden': 'true' }, ...[1, 2, 3, 4, 5].map(() => h('i')));
  const feld = h('div', { class: 'peil', hidden: true }, h('span', {}, 'Kein Kartenbild'), balken, stufe);
  el.append(feld);
  return {
    update() {
      const m = st.mission, aus = !!m?.ohneKarte;
      show(feld, aus); attr(el, 'data-karte', aus ? 'aus' : 'an'); if (!aus) return;
      const r = m!.rauschen;
      show(balken, r !== null);
      txt(stufe, r === null ? 'Nach Sicht vorgehen' : r > 0.75 ? 'Rauschen ganz nah' : r > 0.45 ? 'Rauschen stark' : r > 0.15 ? 'Rauschen schwach' : 'Kaum Rauschen');
      [...balken.children].forEach((b, i) => attr(b, 'data-an', r !== null && r * 5 > i + 0.15 ? 'ja' : 'nein'));
    },
  };
}
