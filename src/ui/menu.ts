import { FACTIONS } from '../shared/data';
import { toMission } from './campaign';
import { chartSvg, frameAt, toChart } from './chart';
import { h } from './dom';
import { ring } from './hand';
import { icon } from './icons';
import { anyProgress, currentMission, finished, lastChapter } from './progress';
import { readSlot, saveInfo, saveTitle } from './saves';
import { SCENE } from './scene';
import type { Nav } from './screen';
import { sicon } from './screen-icons';

/** feste, gutmütige Karte für die geführte Partie */
export const TUTORIAL = { seed: 7, difficulty: 'leicht', player: 'halmark', enemy: 'varnholt' } as const;

const tile = (cls: string, ic: SVGSVGElement, title: string, sub: string | null, f: () => void): HTMLButtonElement =>
  h('button', { type: 'button', class: `tile ${cls}`, click: f }, ic, h('span', { class: 'tile-t' }, h('b', {}, title), sub ? h('span', {}, sub) : null));

export function buildMenu(nav: Nav): HTMLElement {
  const auto = readSlot('auto'), ch = lastChapter(), next = currentMission(), who = FACTIONS[ch.player].name;
  const cont = auto.state === 'ok'
    ? tile('prime wide', icon('play'), 'Fortsetzen', `${saveTitle(auto.rec)}, ${saveInfo(auto.rec).replace('Kampagne, ', '')}`,
      () => nav.go({ s: 'game', mode: auto.rec.mode, opts: auto.rec.save.opts, from: { rec: auto.rec, slot: 'auto' } }))
    // ohne laufende Partie: die nächste Mission der zuletzt gespielten Kampagne
    : anyProgress() && !finished(ch) ? tile('prime wide', icon('play'), 'Weiter', `${who}: ${next.title}`, () => nav.path({ s: 'campaign' }, toMission(next.id))) : null;
  // Die Kampagne liegt als gefaltete Lagekarte im Menü, der nächste Einsatzort ist eingekreist
  const map = h('span', { class: 'tile-map', 'aria-hidden': 'true' }), at = toChart(next.mapPos);
  map.innerHTML = chartSvg(frameAt(next.id, 56, 2)).replace('</svg>', `<path d="${ring(at.x, at.y, 5, 1.3, 2.1)}" fill="none" stroke="#b3261e" stroke-width=".8" stroke-linecap="round"/></svg>`);
  const camp = tile('paper wide', sicon('feldkarte'), 'Kampagne', anyProgress() ? `Zuletzt: ${who}, ${ch.title}` : 'Ein Krieg aus drei Blickwinkeln', () => nav.go({ s: 'campaign' }));
  camp.append(map);
  const scene = h('div', { class: 'sky' });
  scene.innerHTML = SCENE;
  return h('main', { class: 'menu home' }, scene,
    h('header', {}, h('h1', { tabindex: '-1' }, 'Gezeitenwerk'), h('p', {}, 'Krieg um die einzige Bahnlinie durchs Gebirge')),
    h('nav', { class: 'berth', 'aria-label': 'Hauptmenü' },
      cont,
      camp,
      tile('wide', sicon('gefecht'), 'Gefecht', 'Freie Partie gegen den Computer', () => nav.go({ s: 'skirmish' })),
      h('div', { class: 'berth-s' },
        tile('small', sicon('lehre'), 'Tutorial', null, () => nav.go({ s: 'game', mode: 'tutorial', opts: { ...TUTORIAL } })),
        tile('small', sicon('stand'), 'Spielstände', null, () => nav.go({ s: 'saves' })),
        tile('small', sicon('regler'), 'Einstellungen', null, () => nav.go({ s: 'settings' })),
        tile('small', icon('buch'), 'Anleitung', null, () => nav.go({ s: 'guide' })))));
}
