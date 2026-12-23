import type { GameState } from '../shared/types';
import { attr, css, h, show, txt } from './dom';

/** Schmale Zeile mit Punkt, Text und Balken unter den Zielen */
function zeile(slot: HTMLElement, art: string, rolle: string): { el: HTMLElement; text: HTMLElement; bar: HTMLElement } {
  const text = h('span', { role: rolle }), bar = h('i', { class: 'obj-b' });
  const el = h('div', { class: `wache ${art} panel`, hidden: true }, h('span', { class: 'wa-a', 'aria-hidden': 'true' }), text, bar);
  slot.querySelector('.objs')?.after(el);
  if (!el.isConnected) slot.append(el);
  return { el, text, bar };
}

/** Fahren mit oder ohne Licht: ein Schalter, der den jetzigen Zustand und seine Folge nennt */
export function createLicht(st: GameState, slot: HTMLElement, schalte: (an: boolean) => void): { update(): void } {
  const text = h('b'), unter = h('span', { class: 'li-u' });
  const el = h('button', { type: 'button', class: 'licht panel', hidden: true, mousedown: (e: Event) => e.preventDefault(), click: () => { const l = st.mission?.licht; if (l) schalte(!l.an); } },
    h('span', { class: 'li-s', 'aria-hidden': 'true' }, h('i')), h('span', { class: 'li-t' }, text, unter), h('kbd', { 'aria-hidden': 'true' }, 'L'));
  slot.querySelector('.objs')?.after(el);
  if (!el.isConnected) slot.append(el);
  return {
    update() {
      const l = st.mission?.licht ?? null;
      show(el, !!l); if (!l) return;
      const wie = l.an ? 'schneller, aber weit zu sehen' : 'langsamer, kaum zu sehen';
      txt(text, l.an ? 'Licht an' : 'Licht aus'); txt(unter, wie);
      attr(el, 'aria-pressed', String(l.an)); attr(el, 'aria-label', `Scheinwerfer, ${l.an ? 'an' : 'aus'}: ${wie}`);
    },
  };
}

/** Eis über dem See: Warnung, sobald es halb gerissen ist */
export function createEis(st: GameState, slot: HTMLElement): { update(): void } {
  const { el, text, bar } = zeile(slot, 'eis', 'alert');
  return {
    update() {
      const e = st.mission?.eis ?? null, an = !!e && e.riss >= 0.5;
      show(el, an); txt(text, an ? 'Eis reißt, Abstand halten!' : ''); if (!an) return;
      attr(el, 'data-lage', e.riss > 0.75 ? 'alarm' : 'warn'); css(bar, '--v', Math.min(e.riss, 1).toFixed(3));
    },
  };
}

/** Zustand der Brücke */
export function createViadukt(st: GameState, slot: HTMLElement): { update(): void } {
  const { el, text, bar } = zeile(slot, 'viadukt', 'status');
  return {
    update() {
      const v = st.mission?.viadukt ?? null;
      show(el, !!v); if (!v) return;
      const k = Math.max(v.hp / Math.max(v.maxHp, 1), 0);
      txt(text, `Viadukt ${Math.ceil(k * 100)} %`); attr(el, 'data-lage', k <= 0.3 ? 'alarm' : k <= 0.6 ? 'warn' : 'gut'); css(bar, '--v', k.toFixed(3));
    },
  };
}

/** Schleichmission: Anzeige, wie nah die Wachen am Alarm sind */
export function createWache(st: GameState, slot: HTMLElement): { update(): void } {
  const { el, text, bar } = zeile(slot, 'lauern', 'status');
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
