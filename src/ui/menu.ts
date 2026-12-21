import { h } from './dom';
import { icon } from './icons';
import { chapterOf, anyProgress, currentMission } from './progress';
import { readSlot, saveInfo, saveTitle } from './saves';
import { SCENE } from './scene';
import type { Nav } from './screen';
import { sicon } from './screen-icons';

/** feste, gutmütige Karte für die geführte Partie */
export const TUTORIAL = { seed: 7, difficulty: 'leicht', enemy: 'varnholt' } as const;

const tile = (cls: string, ic: SVGSVGElement, title: string, sub: string | null, f: () => void): HTMLButtonElement =>
  h('button', { type: 'button', class: `tile ${cls}`, click: f }, ic, h('span', { class: 'tile-t' }, h('b', {}, title), sub ? h('span', {}, sub) : null));

export function buildMenu(nav: Nav): HTMLElement {
  const auto = readSlot('auto'), next = currentMission();
  const cont = auto.state === 'ok'
    ? tile('prime wide', icon('play'), 'Fortsetzen', `${saveTitle(auto.rec)}, ${saveInfo(auto.rec).replace('Kampagne, ', '')}`,
      () => nav.go({ s: 'game', mode: auto.rec.mode, opts: auto.rec.save.opts, from: { rec: auto.rec, slot: 'auto' } }))
    : null;
  const scene = h('div', { class: 'sky' });
  scene.innerHTML = SCENE;
  return h('main', { class: 'menu home' }, scene,
    h('header', {}, h('h1', { tabindex: '-1' }, 'Gezeitenwerk'), h('p', {}, 'Baue auf trockenem Meeresgrund. Denk an die Flut.')),
    h('nav', { class: 'berth', 'aria-label': 'Hauptmenü' },
      cont,
      tile(cont ? '' : 'prime', sicon('seekarte'), 'Kampagne', anyProgress() ? `${chapterOf(next.id).title}: ${next.title}` : 'Die Geschichte von Anfang an', () => nav.go({ s: 'campaign' })),
      tile('', sicon('gefecht'), 'Gefecht', 'Freie Partie gegen den Computer', () => nav.go({ s: 'skirmish' })),
      h('div', { class: 'berth-s' },
        tile('small', sicon('lehre'), 'Tutorial', null, () => nav.go({ s: 'game', mode: 'tutorial', opts: { ...TUTORIAL } })),
        tile('small', sicon('stand'), 'Spielstände', null, () => nav.go({ s: 'saves' })),
        tile('small', sicon('regler'), 'Einstellungen', null, () => nav.go({ s: 'settings' })),
        tile('small', icon('buch'), 'Anleitung', null, () => nav.go({ s: 'guide' })))));
}
