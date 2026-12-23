import { BUILDINGS, BUILD_ORDER, FACTIONS } from '../shared/data';
import { clearAllCheckpoints } from './checkpoints';
import { h } from './dom';
import { icon, kindIcon } from './icons';
import { TUTORIAL } from './menu';
import { nationLex, nationPick } from './nation';
import { edgeScroll, graphics, howTo, speed, sure, music, voice, volume } from './overlay';
import { anyProgress, resetProgress } from './progress';
import { SLOTS, slotList } from './saves';
import { screen, type Nav, type Route } from './screen';
import { sicon } from './screen-icons';
import { settings } from './settings';

export function buildSettings(nav: Nav): HTMLElement {
  const touch = matchMedia('(pointer: coarse)').matches;
  const note = h('p', { class: 'slot-note', role: 'status' });
  const reset = anyProgress() ? h('section', { class: 'block' }, h('h2', {}, 'Kampagne'),
    h('p', { class: 'soft' }, 'Setzt alle Missionen, Auszeichnungen und Checkpoints zurück. Deine Spielstände bleiben erhalten.'),
    h('div', { class: 'row' }, sure('Fortschritt löschen', 'Wirklich löschen?', () => { resetProgress(); clearAllCheckpoints(); reset!.replaceWith(note); note.textContent = 'Der Kampagnenfortschritt ist gelöscht.'; }))) : null;
  return screen(nav, 'Einstellungen', 'narrow', [
    h('section', { class: 'block fields' }, volume(nav.sound), voice(nav.sound), music(nav.sound), graphics(null, () => {}), speed(() => {}), touch ? null : edgeScroll()),
    h('p', { class: 'soft' }, '„Auto“ passt die Grafik laufend an dein Gerät an, damit es flüssig bleibt. Die anderen Stufen setzen eine Obergrenze.' + (touch ? ' „Akku sparen“ halbiert die Bildrate, das Handy bleibt kühler.' : '') + ' Alles hier lässt sich auch in der Pause ändern.'), reset]);
}

export function buildSaves(nav: Nav, note?: string): HTMLElement {
  return screen(nav, 'Spielstände', 'narrow', [
    note ? h('p', { class: 'banner', role: 'alert' }, icon('alarm'), h('span', {}, note)) : null,
    slotList(['auto', ...SLOTS], { remove: true, load: (rec, slot) => nav.go({ s: 'game', mode: rec.mode, opts: rec.save.opts, from: { rec, slot } }) }),
    h('p', { class: 'soft' }, 'Das Spiel sichert jede Minute und beim Verlassen automatisch. In Missionen legt es außerdem Checkpoints an, du findest sie auf der Lagekarte und in der Pause. Die drei festen Plätze belegst du im Pausemenü. Alle Stände liegen nur in diesem Browser.')]);
}

export function buildGuide(nav: Nav, r: Extract<Route, { s: 'guide' }>): HTMLElement {
  const touch = matchMedia('(pointer: coarse)').matches;
  const units = h('section', { class: 'block' });
  const draw = (focus = false) => {
    const f = (r.faction ??= settings.player), pick = nationPick('Volk', f, n => { r.faction = n; draw(true); });
    units.replaceChildren(h('h2', {}, 'Die Völker'), pick,
      h('button', { type: 'button', class: 'btn quiet', click: () => nav.go({ s: 'tech', faction: f }) }, sicon('baum'), h('span', {}, 'Technikbaum ansehen')), ...nationLex(f));
    if (focus) pick.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
  };
  draw();
  return screen(nav, 'Anleitung', 'guide', [
    h('div', { class: 'col' }, h('section', { class: 'block' }, h('h2', {}, 'So wird gespielt'), howTo(touch)),
      h('section', { class: 'block' }, h('h2', {}, 'Gebäude'), h('ul', { class: 'lex' }, ...BUILD_ORDER.map(k => { const d = BUILDINGS[k]; return h('li', {}, icon(kindIcon(k)), h('div', {}, h('b', {}, d.name), h('span', {}, d.info + (d.volk ? ` Nur bei ${FACTIONS[d.volk].name}.` : '') + (d.needs ? ` Braucht das Gebäude „${d.needs.map(n => BUILDINGS[n].name).join('“ und „')}“.` : ''))), h('span', { class: 'cost' }, icon('salz'), String(d.cost))); })))),
    units],
  [h('button', { type: 'button', class: 'btn prime', click: () => nav.go({ s: 'game', mode: 'tutorial', opts: { ...TUTORIAL } }) }, sicon('lehre'), h('span', {}, 'Tutorial spielen'))]);
}

export function buildLoading(title: string, text: string): HTMLElement {
  return h('div', { class: 'loading', role: 'status' }, h('div', { class: 'loading-w', 'aria-hidden': 'true' }), h('h1', {}, title), h('p', {}, text));
}
