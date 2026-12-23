import type { ChefId, FactionId, NewGameOptions, Sound } from '../shared/types';
import type { Sitzung } from '../netz/sitzung';
import { h } from './dom';
import type { Mode, SaveRecord, Slot } from './saves';
import { medalList, type Medals } from './progress';
import type { MissionDef } from '../campaign/types';
import { sicon } from './screen-icons';

export type Route =
  | { s: 'menu' }
  /** chapter und mission merken die Auswahl, wenn man zurückkommt */
  | { s: 'campaign'; chapter?: string; mission?: string }
  | { s: 'story'; chapter: string; part: 'intro' | 'outro' }
  | { s: 'briefing'; mission: string; note?: string }
  /** duell: Raum für den Mehrspieler einrichten, der Gegner wählt selbst */
  | { s: 'skirmish'; seed?: number; duell?: boolean }
  | { s: 'duell' }
  | { s: 'raum'; sitzung: Sitzung }
  | { s: 'saves'; note?: string }
  | { s: 'settings' }
  | { s: 'guide'; faction?: FactionId }
  | { s: 'tech'; faction: FactionId; chef?: ChefId | null }
  | { s: 'game'; mode: Mode | 'duell'; /** nur im Mehrspieler */ sitzung?: Sitzung; opts: NewGameOptions; from?: { rec: SaveRecord; slot: Slot | null; /** Id der Mission, wenn der Stand einer ihrer Checkpoints ist */ checkpoint?: string } };

/** Weg durch die Bildschirme; main.ts hält ihn mit der Zurück-Taste des Browsers im Gleichschritt */
export interface Nav {
  readonly sound: Sound;
  go(r: Route): void;
  /** aktuellen Bildschirm ersetzen */
  swap(r: Route): void;
  back(): void;
  /** ganzen Weg neu setzen; der letzte Eintrag wird gezeigt, darunter liegt immer das Hauptmenü */
  path(...rs: Route[]): void;
}

/** Rahmen für alle Bildschirme außer dem Hauptmenü: Kopf mit Zurück, rollender Inhalt, fester Fuß */
export function screen(nav: Nav, title: string, cls: string, body: (Node | null)[], foot: (Node | null)[] = []): HTMLElement {
  return h('main', { class: `screen ${cls}` },
    h('header', { class: 'scr-h' },
      h('button', { type: 'button', class: 'mini panel', 'aria-label': 'Zurück', title: 'Zurück (Esc)', click: () => nav.back() }, sicon('zurueck')),
      h('h1', { tabindex: '-1' }, title)),
    h('div', { class: 'scr-b' }, h('div', { class: 'scr-i' }, ...body)),
    foot.length ? h('footer', { class: 'scr-f' }, h('div', { class: 'scr-i' }, ...foot)) : null);
}

export function medalRow(m: MissionDef, got: Medals | undefined, labels: boolean): HTMLElement {
  const list = medalList(m, got);
  return h('ul', { class: `medals ${labels ? 'full' : ''}`, 'aria-label': 'Auszeichnungen' }, ...list.map(x =>
    h('li', { class: x.on ? 'on' : '', title: x.text }, sicon(x.icon), h('span', { class: labels ? '' : 'vh' }, x.text), h('span', { class: 'vh' }, x.on ? ', erreicht' : ', noch offen'))));
}
