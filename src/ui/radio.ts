import type { SpeakerId } from '../shared/types';
import { speaker } from './briefing';
import { h } from './dom';
import { icon } from './icons';
import { portrait } from './portraits';

export interface RadioLine { speaker: SpeakerId; text: string; /** gefälscht: kleines Zeichen im Funkfenster */ falsch?: boolean }
/** Zuckende Glocke; erklärt wird sie nirgends, der Spieler soll selbst darauf kommen */
export const glockeZeichen = (): HTMLElement => h('span', { class: 'glocke', 'aria-hidden': 'true' }, icon('glocke'));
/** Funksprüche nacheinander; ein Druck schließt den aktuellen. Das Spiel läuft dabei weiter. */
export function createRadio(slot: HTMLElement, falsch: () => void = () => {}): { push(l: RadioLine): void; update(dt: number): void; readonly log: readonly RadioLine[] } {
  const queue: RadioLine[] = [], log: RadioLine[] = [];
  let left = 0, el: HTMLElement | null = null;
  const live = h('div', { class: 'vh', role: 'status', 'aria-live': 'polite' });
  slot.append(live);
  function next(): void {
    el?.remove(); el = null;
    const l = queue.shift(); if (!l) return;
    const s = speaker(l.speaker);
    left = Math.max(5, 2.5 + l.text.length * 0.055); // reichlich Lesezeit, man schaut ja nebenbei aufs Feld
    el = h('button', { type: 'button', class: 'radio panel', 'aria-label': `Funkspruch von ${s.name} schließen`, click: next, mousedown: (e: Event) => e.preventDefault() },
      portrait(l.speaker), h('span', { class: 'radio-t' }, h('b', {}, s.name, l.falsch ? glockeZeichen() : null), h('span', {}, l.text)), icon('zu', 'x'));
    if (l.falsch) falsch();
    live.textContent = `${s.name}: ${l.text}`;
    // vor den kurzen Meldungen, nach Zielliste und Tipps
    slot.insertBefore(el, slot.querySelector('.toasts'));
  }
  return {
    log,
    push(l) { queue.push(l); log.push(l); if (!el) next(); },
    update(dt) { if (el && (left -= dt) <= 0) next(); },
  };
}
