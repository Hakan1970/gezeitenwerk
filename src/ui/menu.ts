import { ALLE, CHAPTERS } from '../campaign/missions';
import { CHEFS, FACTIONS } from '../shared/data';
import { toMission } from './campaign';
import { h } from './dom';
import { icon } from './icons';
import { anyProgress, currentMission, finished, lastChapter } from './progress';
import { readSlot, saveInfo, saveTitle } from './saves';
import type { Nav } from './screen';

/** feste, gutmütige Karte für die geführte Partie */
export const TUTORIAL = { seed: 7, difficulty: 'leicht', player: 'halmark', enemy: 'varnholt' } as const;

const way = (title: string, sub: string, f: () => void): HTMLButtonElement => h('button', { type: 'button', class: 'way', click: f }, h('b', {}, title), h('span', {}, sub));
const link = (title: string, f: () => void): HTMLButtonElement => h('button', { type: 'button', click: f }, title);

/** Ein leuchtender Knopf für das, was als Nächstes ansteht, alles andere als ruhige Liste über der Szene */
export function buildMenu(nav: Nav): HTMLElement {
  const auto = readSlot('auto'), ch = lastChapter(), next = currentMission(), who = ch.chef ? CHEFS[ch.chef].name : FACTIONS[ch.player].name;
  const go = (title: string, sub: string, f: () => void): HTMLButtonElement => h('button', { type: 'button', class: 'go', click: f }, icon('play'), h('span', {}, h('b', {}, title), h('span', {}, sub)));
  const first = auto.state === 'ok'
    ? go('Fortsetzen', `${saveTitle(auto.rec)}, ${saveInfo(auto.rec).replace('Kampagne, ', '')}`,
      () => nav.go({ s: 'game', mode: auto.rec.mode, opts: auto.rec.save.opts, from: { rec: auto.rec, slot: 'auto' } }))
    // ohne laufende Partie: die nächste Mission der zuletzt gespielten Kampagne
    : !finished(ch) ? go(anyProgress() ? 'Weiter' : 'Loslegen', `${who}: ${next.title}`, () => nav.path({ s: 'campaign' }, toMission(next.id))) : null;
  return h('main', { class: 'menu home' }, h('div', { class: 'sky', 'aria-hidden': 'true' }),
    h('header', {}, h('h1', { tabindex: '-1' }, 'Kaltjoch'), h('p', {}, 'Krieg um die einzige Bahnlinie durchs Gebirge')),
    h('nav', { class: 'berth', 'aria-label': 'Hauptmenü' },
      first,
      way('Kampagne', anyProgress() ? `Zuletzt: ${who}` : `${CHAPTERS.length} Völker, ${ALLE.reduce((n, c) => n + c.missions.length, 0)} Missionen`, () => nav.go({ s: 'campaign' })),
      way('Gefecht', 'Freie Partie', () => nav.go({ s: 'skirmish' })),
      way('Mehrspieler', 'Gegen einen Freund', () => nav.go({ s: 'duell' })),
      way('Tutorial', 'Schritt für Schritt', () => nav.go({ s: 'game', mode: 'tutorial', opts: { ...TUTORIAL } }))),
    h('footer', {},
      link('Spielstände', () => nav.go({ s: 'saves' })), link('Einstellungen', () => nav.go({ s: 'settings' })), link('Anleitung', () => nav.go({ s: 'guide' }))));
}
