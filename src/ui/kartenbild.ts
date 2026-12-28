import type { FactionId, Kind } from '../shared/types';
import { h } from './dom';
import { icon, kindIcon } from './icons';

/** Freigestellte Aufnahmen der Modelle aus dem Spiel, siehe tools/bilder/portraets.mjs */
const DATEIEN = import.meta.glob<string>('./portraet/*.webp', { eager: true, query: '?url', import: 'default' });
const BILDER = new Map<string, string>();
for (const [p, url] of Object.entries(DATEIEN)) { const k = p.slice('./portraet/'.length, -5), art = k.slice(k.indexOf('_') + 1); BILDER.set(k, url); if (!BILDER.has(art)) BILDER.set(art, url); }

/** Bild einer Einheit oder eines Gebäudes; baut das Volk es nicht selbst, das Bild eines anderen Volks */
export const bildVon = (volk: FactionId, art: Kind): string | undefined => {
  const k = art === 'attrappe' ? 'turm' : art;
  return BILDER.get(`${volk}_${k}`) ?? BILDER.get(k);
};
/** Bild im Rahmen, ohne Aufnahme das gezeichnete Zeichen */
export function foto(volk: FactionId, art: Kind, cls = ''): HTMLElement {
  const src = bildVon(volk, art);
  return h('span', { class: `foto ${cls}`, 'aria-hidden': 'true' }, src ? h('img', { src, alt: '', draggable: 'false', decoding: 'async' }) : icon(kindIcon(art)));
}
