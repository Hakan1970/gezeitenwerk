import { CHEFS, chefsOf, FACTIONS } from '../shared/data';
import type { ChefId, FactionId, GameState } from '../shared/types';
import { gegner, ich } from '../shared/seite';
import { h } from './dom';
import { portrait } from './portraits';
import { sicon } from './screen-icons';

/** Pfeiltasten in einer Auswahlreihe: liefert den nächsten Eintrag */
const step = <T>(e: KeyboardEvent, all: readonly T[], now: T, pick: (v: T) => void): void => {
  const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return;
  e.preventDefault(); pick(all[(all.indexOf(now) + d + all.length) % all.length]!);
};

/** „15 %“ bleibt beim Umbruch zusammen */
const fest = (t: string): string => t.replace(/ %/g, '\u00A0%');
/** Stärken und Schwächen als Liste mit Plus und Minus */
const traits = (id: ChefId): HTMLElement => h('ul', { class: 'pm' },
  ...CHEFS[id].plus.map(t => h('li', { class: 'pl' }, h('i', { 'aria-hidden': 'true' }, '+'), h('span', { class: 'vh' }, 'Stärke: '), h('span', {}, fest(t)))),
  ...CHEFS[id].minus.map(t => h('li', { class: 'mi' }, h('i', { 'aria-hidden': 'true' }, '−'), h('span', { class: 'vh' }, 'Schwäche: '), h('span', {}, fest(t)))));

/** Porträt, Name, Beiname und Wirkung */
export const chefRow = (id: ChefId): HTMLElement[] => [portrait(id), h('div', { class: 'chef-t' }, h('b', {}, CHEFS[id].name), h('em', {}, `„${CHEFS[id].beiname}“`), h('p', {}, CHEFS[id].info), traits(id))];

/** Wahl des eigenen Kommandanten: eine große Karte je Person */
export function chefPick(label: string, f: FactionId, value: ChefId, pick: (c: ChefId) => void): HTMLElement {
  const all = chefsOf(f);
  return h('div', { class: 'chefs', role: 'radiogroup', 'aria-label': label }, ...all.map(c => h('button', {
    type: 'button', role: 'radio', class: 'foe chef', 'data-chef': c, 'aria-checked': String(c === value), tabindex: c === value ? '0' : '-1',
    click: () => pick(c), keydown: (e: KeyboardEvent) => step(e, all, c, pick) }, ...chefRow(c))));
}

/** Kompakte Wahl, darunter die Wirkung der Auswahl. free benennt ein freies erstes Feld (null), leer gibt es keines. */
export function chefMini(label: string, f: FactionId, value: ChefId | null, free: string, pick: (c: ChefId | null) => void, note = ''): HTMLElement {
  const all: (ChefId | null)[] = [...(free ? [null] : []), ...chefsOf(f)];
  return h('div', { class: `chefs-s ${free ? '' : 'chefs'}` }, h('div', { class: 'minis', role: 'radiogroup', 'aria-label': label }, ...all.map(c => h('button', {
    type: 'button', role: 'radio', class: 'foe', 'data-chef': c ?? 'zufall', 'aria-checked': String(c === value), tabindex: c === value ? '0' : '-1',
    click: () => pick(c), keydown: (e: KeyboardEvent) => step(e, all, c, pick) }, c ? portrait(c) : h('span', { class: 'face none' }, sicon(note ? 'wuerfel' : 'baum')), h('b', {}, c ? CHEFS[c].name : free)))),
  value ? h('div', { class: 'chef-n' }, h('em', {}, `„${CHEFS[value].beiname}“`), traits(value)) : note ? h('p', { class: 'soft' }, note) : null);
}

/** Beide Kommandanten der laufenden Partie, für die Pause */
export const chefLine = (st: GameState): HTMLElement => h('div', { class: 'chef-line' }, ...[ich, gegner].map(i => {
  const c = st.chefs[i]; if (!c) return null;
  return h('div', { style: `--c:${FACTIONS[st.factions[i]].color}` }, portrait(c), h('div', {}, h('span', {}, i === gegner ? 'Gegner' : 'Du'), h('b', {}, CHEFS[c].name), h('em', {}, `„${CHEFS[c].beiname}“`)));
}));
