import type { GameState } from '../shared/types';
import { attr, css, h, show, txt } from './dom';
import { icon } from './icons';

const zahl = (n: number): string => Math.ceil(n - 1e-6).toLocaleString('de-DE');
/** Unter diesem Anteil Luft warnt ein Schacht */
const KNAPP = 0.35;

/** Rettung aus der Grube: Zähler und je Schacht ein Schalter für den Strom */
export function createGrube(st: GameState, slot: HTMLElement, schalte: (nr: number) => void): { update(): void } {
  const oben = h('b'), von = h('span'), strom = h('span', { class: 'gr-s', role: 'status' }, icon('strom'), h('span', {}, 'Umspannwerk verloren, kein Strom'));
  const reihe = h('div', { class: 'gr-r', role: 'group', 'aria-label': 'Strom auf die Schächte verteilen' });
  const el = h('section', { class: 'grube panel', 'aria-label': 'Rettung aus der Grube', hidden: true }, h('div', { class: 'gr-h' }, h('span', {}, 'Oben'), oben, von), strom, reihe);
  slot.querySelector('.objs')?.after(el);
  if (!el.isConnected) slot.append(el);
  let knoepfe: { b: HTMLElement; rest: HTMLElement; lage: HTMLElement }[] = [];
  return {
    update() {
      const g = st.mission?.grube ?? null;
      show(el, !!g); if (!g) return;
      if (knoepfe.length !== g.schaechte.length) {
        knoepfe = g.schaechte.map((s, nr) => {
          const rest = h('b'), lage = h('span', { class: 'gr-l' });
          return { rest, lage, b: h('button', { type: 'button', class: 'gr-k', mousedown: (e: Event) => e.preventDefault(), click: () => schalte(nr) }, h('span', { class: 'gr-n' }, s.name.replace(/schacht$/, ''), h('span', { class: 'gr-lang' }, /schacht$/.exec(s.name)?.[0] ?? '')), rest, lage, h('i', { class: 'gr-b', 'aria-hidden': 'true' })) };
        });
        reihe.replaceChildren(...knoepfe.map(k => k.b));
      }
      txt(oben, Math.floor(g.gerettet + 1e-6).toLocaleString('de-DE')); txt(von, `von ${g.gesamt.toLocaleString('de-DE')}`);
      show(strom, !g.strom);
      g.schaechte.forEach((s, i) => {
        const k = knoepfe[i]!, fertig = !s.aus && s.rest <= 0, an = s.an && g.strom;
        const lage = s.aus ? 'aus' : fertig ? 'leer' : an ? 'an' : 'ohne', knapp = !s.aus && !fertig && s.luft < KNAPP;
        attr(k.b, 'data-lage', lage); attr(k.b, 'data-knapp', knapp ? 'ja' : 'nein');
        attr(k.b, 'aria-pressed', String(s.an)); attr(k.b, 'aria-disabled', String(s.aus || fertig));
        txt(k.rest, s.aus ? 'Aus' : fertig ? 'Leer' : zahl(s.rest));
        const wort = s.aus ? 'ausgefallen' : fertig ? 'alle oben' : an ? 'Strom an' : knapp ? 'Luft knapp' : s.an ? 'wartet' : 'kein Strom';
        txt(k.lage, wort);
        attr(k.b, 'aria-label', `${s.name}: ${s.aus || fertig ? wort : `noch ${zahl(s.rest)} unten, ${wort}, Luft ${Math.round(s.luft * 10) * 10} Prozent`}`);
        css(k.b, '--v', (s.aus ? 0 : s.luft).toFixed(3));
      });
    },
  };
}

/** Frachtmission: angekommene Lüfter und solche, die noch auf dem Zug stehen */
export function createFracht(st: GameState, slot: HTMLElement): { update(): void } {
  const text = h('span', { role: 'status' }), el = h('div', { class: 'wache fracht panel', hidden: true }, h('span', { class: 'wa-a', 'aria-hidden': 'true' }), text);
  slot.querySelector('.objs')?.after(el);
  if (!el.isConnected) slot.append(el);
  return {
    update() {
      const f = st.mission?.fracht ?? null;
      show(el, !!f); if (f) txt(text, `Lüfter zu Hause ${f.heim}, am Zug ${f.rest}`);
    },
  };
}
