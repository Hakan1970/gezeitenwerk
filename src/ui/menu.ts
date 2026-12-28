import { ALLE, CHAPTERS } from '../campaign/missions';
import { CHEFS, FACTIONS } from '../shared/data';
import type { FactionId, Kind } from '../shared/types';
import { toMission } from './campaign';
import { h } from './dom';
import { icon } from './icons';
import { foto } from './kartenbild';
import { portrait } from './portraits';
import { anyProgress, currentMission, doneIn, finished, lastChapter } from './progress';
import { readSlot, saveInfo, saveTitle } from './saves';
import type { Nav } from './screen';
import { flag, sicon, type ScreenIcon } from './screen-icons';

/** feste, gutmütige Karte für die geführte Partie */
export const TUTORIAL = { seed: 7, difficulty: 'leicht', player: 'halmark', enemy: 'varnholt' } as const;

/** Bildkarte in der Tafel, wie die Karten der Leiste in der Partie */
const way = (title: string, sub: string, bilder: [FactionId, Kind][], f: () => void): HTMLButtonElement =>
  h('button', { type: 'button', class: `way ${bilder.length > 1 ? 'paar' : ''}`, click: f }, ...bilder.map(([v, k]) => foto(v, k)), h('span', { class: 'way-t' }, h('b', {}, title), h('span', {}, sub)));
const link = (title: string, ic: ScreenIcon, f: () => void): HTMLButtonElement => h('button', { type: 'button', class: 'tool', click: f }, sicon(ic), h('span', {}, title));

/** Das Bild gehört der Szene, bedient wird unten: dieselbe Tafel wie in der Partie */
export function buildMenu(nav: Nav): HTMLElement {
  const auto = readSlot('auto'), ch = lastChapter(), next = currentMission(), who = ch.chef ? CHEFS[ch.chef].name : FACTIONS[ch.player].name;
  const total = ALLE.reduce((n, c) => n + c.missions.length, 0), done = ALLE.reduce((n, c) => n + doneIn(c), 0);
  const go = (title: string, sub: string, face: Node, volk: FactionId, f: () => void): HTMLButtonElement => h('button', { type: 'button', class: 'go', click: f }, foto(volk, 'elite'), face, h('span', { class: 'go-t' }, h('b', {}, icon('play'), title), h('span', {}, sub)));
  const first = auto.state === 'ok'
    ? go('Fortsetzen', `${saveTitle(auto.rec)}, ${saveInfo(auto.rec).replace('Kampagne, ', '')}`, auto.rec.save.opts.chef ? portrait(auto.rec.save.opts.chef) : flag(auto.rec.save.opts.player ?? 'halmark'), auto.rec.save.opts.player ?? 'halmark',
      () => nav.go({ s: 'game', mode: auto.rec.mode, opts: auto.rec.save.opts, from: { rec: auto.rec, slot: 'auto' } }))
    // ohne laufende Partie: die nächste Mission der zuletzt gespielten Kampagne
    : !finished(ch) ? go(anyProgress() ? 'Weiter' : 'Loslegen', `${who}: ${next.title}`, ch.chef ? portrait(ch.chef) : flag(ch.player), ch.player, () => nav.path({ s: 'campaign' }, toMission(next.id))) : null;
  return h('main', { class: 'menu home' }, h('div', { class: 'sky', 'aria-hidden': 'true' }),
    h('header', {}, h('h1', { tabindex: '-1' }, 'Kaltjoch'), h('p', {}, 'Krieg um die einzige Bahnlinie durchs Gebirge')),
    h('div', { class: 'tafel' },
      h('nav', { class: 'berth', 'aria-label': 'Hauptmenü' },
        first,
        way('Kampagne', done ? `${done} von ${total} Missionen geschafft` : `${CHAPTERS.length} Völker, ${total} Missionen`, [['halmark', 'kommando']], () => nav.go({ s: 'campaign' })),
        way('Gefecht', 'Freie Partie gegen den Computer', [['varnholt', 'panzer']], () => nav.go({ s: 'skirmish' })),
        way('Mehrspieler', 'Gegen einen Freund', [['thalvor', 'panzer'], ['varnholt', 'panzer']], () => nav.go({ s: 'duell' })),
        way('Tutorial', 'Schritt für Schritt', [['halmark', 'bauwagen']], () => nav.go({ s: 'game', mode: 'tutorial', opts: { ...TUTORIAL } }))),
      h('footer', {},
        link('Spielstände', 'stand', () => nav.go({ s: 'saves' })), link('Einstellungen', 'regler', () => nav.go({ s: 'settings' })), link('Anleitung', 'buch', () => nav.go({ s: 'guide' })))));
}
