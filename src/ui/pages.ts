import { BUILDINGS, BUILD_ORDER, UNITS } from '../shared/data';
import type { Kind, UnitKind } from '../shared/types';
import { h } from './dom';
import { icon, kindIcon } from './icons';
import { TUTORIAL } from './menu';
import { edgeScroll, howTo, quality, speed, sure, volume } from './overlay';
import { anyProgress, resetProgress } from './progress';
import { SLOTS, slotList } from './saves';
import { screen, type Nav } from './screen';
import { sicon } from './screen-icons';

export function buildSettings(nav: Nav): HTMLElement {
  const touch = matchMedia('(pointer: coarse)').matches;
  const note = h('p', { class: 'slot-note', role: 'status' });
  const reset = anyProgress() ? h('section', { class: 'block' }, h('h2', {}, 'Kampagne'),
    h('p', { class: 'soft' }, 'Setzt alle Missionen und Auszeichnungen zurück. Deine Spielstände bleiben erhalten.'),
    h('div', { class: 'row' }, sure('Fortschritt löschen', 'Wirklich löschen?', () => { resetProgress(); reset!.replaceWith(note); note.textContent = 'Der Kampagnenfortschritt ist gelöscht.'; }))) : null;
  return screen(nav, 'Einstellungen', 'narrow', [
    h('section', { class: 'block fields' }, volume(nav.sound), quality(() => {}), speed(() => {}), touch ? null : edgeScroll()),
    h('p', { class: 'soft' }, 'Bei ruckelndem Bild hilft eine niedrigere Grafikstufe. Alles hier lässt sich auch in der Pause ändern.'), reset]);
}

export function buildSaves(nav: Nav, note?: string): HTMLElement {
  return screen(nav, 'Spielstände', 'narrow', [
    note ? h('p', { class: 'banner', role: 'alert' }, icon('alarm'), h('span', {}, note)) : null,
    slotList(['auto', ...SLOTS], { remove: true, load: (rec, slot) => nav.go({ s: 'game', mode: rec.mode, opts: rec.save.opts, from: { rec, slot } }) }),
    h('p', { class: 'soft' }, 'Das Spiel sichert jede Minute und beim Verlassen automatisch. Die drei festen Plätze belegst du im Pausemenü. Alle Stände liegen nur in diesem Browser.')]);
}

export function buildGuide(nav: Nav): HTMLElement {
  const touch = matchMedia('(pointer: coarse)').matches;
  const row = (k: Kind, d: { name: string; info: string; cost: number }) => h('li', {}, icon(kindIcon(k)), h('div', {}, h('b', {}, d.name), h('span', {}, d.info)), h('span', { class: 'cost' }, icon('salz'), String(d.cost)));
  return screen(nav, 'Anleitung', 'guide', [
    h('section', { class: 'block' }, h('h2', {}, 'So wird gespielt'), howTo(touch)),
    h('section', { class: 'block' }, h('h2', {}, 'Gebäude'), h('ul', { class: 'lex' }, ...BUILD_ORDER.map(k => row(k, BUILDINGS[k]))),
      ...(['kommando', 'kaserne', 'fabrik'] as const).flatMap(b => [h('h2', {}, `Einheiten aus dem Gebäude „${BUILDINGS[b].name}“`),
        h('ul', { class: 'lex' }, ...(Object.keys(UNITS) as UnitKind[]).filter(k => UNITS[k].from === b).map(k => row(k, UNITS[k])))]))],
  [h('button', { type: 'button', class: 'btn prime', click: () => nav.go({ s: 'game', mode: 'tutorial', opts: { ...TUTORIAL } }) }, sicon('lehre'), h('span', {}, 'Tutorial spielen'))]);
}

export function buildLoading(title: string, text: string): HTMLElement {
  return h('div', { class: 'loading', role: 'status' }, h('div', { class: 'loading-w', 'aria-hidden': 'true' }), h('h1', {}, title), h('p', {}, text));
}
