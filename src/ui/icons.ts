import type { Kind } from '../shared/types';

/** Eigene Zeichnungen, 32er Raster. .s = Linie, .l = leichter Ton, sonst Fläche. */
const ART = {
  laster: '<path d="M3 20h18l3-6h5l-1 7-3 3H3z"/><path class="l" d="M5 9h13l-3 9H8z"/><circle cx="8" cy="26" r="3"/><circle cx="15.500" cy="26" r="3"/><circle cx="23" cy="26" r="3"/>',
  spaeher: '<path d="M9 9l4-4h8l4 4-4 5h-8z"/><path class="s" d="M24 9h6M13 14l-6 6 5 8M20 14l6 5-4 9"/>',
  panzer: '<path d="M7 20c0-6 4-9 9-9s9 3 9 9z"/><path class="s" d="M16 11V3M9 20l-4 7M14 21l-2 7M18 21l2 7M23 20l4 7M7 15l-4-4 1-5M25 15l4-4-1-5"/>',
  haubitze: '<path d="M5 12l9-4 4 6-9 5z"/><path class="s" d="M14 11L30 3M10 18L5 29M12 17l8 12M11 18l1 7"/>',
  pioniere: '<path class="s" d="M4 28L16 16"/><path d="M29 8l-5 5-4-1-1-4 5-5c-5-1-10 2-10 7 0 5 4 8 8 8 5 0 8-5 7-10z"/><path class="l" d="M3 6h9v7H3z"/>',
  bastion: '<path d="M5 18h22l3 5-3 6H5l-3-6z"/><path class="l" d="M8 8h13v9H8z"/><path class="s" d="M21 11h9M21 15h7"/><path d="M11 3h7v4h-7z"/>',
  kommando: '<path d="M12 13h8l3 16H9z"/><path class="l" d="M12 7h8v5h-8z"/><path d="M10.500 6L16 2l5.500 4z"/><path class="s" d="M8 8L2 5M8 11l-6 3M24 8l6-3M24 11l6 3"/>',
  kraftwerk: '<circle class="s" cx="16" cy="13" r="8"/><circle cx="16" cy="13" r="2.500"/><path class="s" d="M16 2v22M6.500 7.500l19 11M25.500 7.500l-19 11"/><path class="s l" d="M2 28c3-3 5-3 7 0s4 3 7 0 5-3 7 0 4 3 7 0"/>',
  salzwerk: '<path d="M2 29V14l8-5v5l8-5v20z"/><path class="l" d="M20 29l1-9 4-5 4 6 1 8z"/>',
  fabrik: '<path d="M3 29V7h26v22h-4V11H7v18z"/><path class="s" d="M16 11v6"/><path class="l" d="M9 19h14l-3 7h-8z"/>',
  turm: '<path d="M8 29l3-10h9l3 10z"/><path class="l" d="M8 13h13v5H8z"/><path class="s" d="M14 13L28 4M22 4h6l-2 6"/>',
  salz: '<path d="M12 3l6 7-2 19H7L4 13z"/><path class="l" d="M22 12l6 6-2 11h-8l1-13z"/>',
  strom: '<path d="M18 2L6 18h8l-2 12 14-17h-9z"/>',
  trupp: '<path d="M10 5h12l3 6-3 6H10l-3-6z"/><path class="s" d="M11 17l-4 11M21 17l4 11M16 17v7"/>',
  bauen: '<path class="s" d="M6 29V5M6 7h22M6 14l8-7M23 7v7"/><path d="M18 14h10v7H18z"/><path class="s" d="M2 29h12"/>',
  armee: '<path d="M6 11l5-7 5 7-5 5zM16 11l5-7 5 7-5 5z"/><path class="l" d="M11 22l5-7 5 7-5 6z"/>',
  basis: '<path d="M16 3l13 11h-4v14h-7v-8h-4v8H7V14H3z"/>',
  angriff: '<circle class="s" cx="16" cy="16" r="9"/><path class="s" d="M16 2v9M16 21v9M2 16h9M21 16h9"/>',
  reparieren: '<path d="M29 9l-5 5-4-2-1-4 5-5c-6-1-10 3-10 8l-1 2L3 23c-2 2-1 4 0 5s4 1 5 0l10-10 2-1c5 0 10-3 9-8z"/>',
  karte: '<path class="s" d="M3 7l8-3 10 4 8-3v20l-8 3-10-4-8 3zM11 4v20M21 8v20"/>',
  ziel: '<path d="M16 3l5 5-5 5-5-5z"/><path class="s" d="M16 13v8"/><path class="s l" d="M6 20c-6 5 2 9 10 9s16-4 10-9"/>',
  weiser: '<path d="M16 6l10 18-10-5-10 5z"/>',
  stopp: '<path d="M10 3h12l7 7v12l-7 7H10l-7-7V10z" class="l"/><path d="M10 14h12v4H10z"/>',
  sammelpunkt: '<path class="s" d="M8 30V4"/><path d="M9 4l17 6-17 7z"/>',
  verkaufen: '<path class="s" d="M4 28h24M16 3v15M9 12l7 7 7-7"/><path class="l" d="M4 23h24v3H4z"/>',
  zu: '<path class="s" d="M7 7l18 18M25 7L7 25"/>',
  ok: '<path class="s" d="M5 17l8 8L27 7"/>',
  pause: '<path d="M8 5h6v22H8zM18 5h6v22h-6z"/>',
  play: '<path d="M8 4l19 12L8 28z"/>',
  alarm: '<path class="s" d="M16 4L3 27h26z"/><path class="s" d="M16 12v7M16 23v.5"/>',
  welle: '<path class="s" d="M2 12c4-5 6-5 9 0s6 5 9 0 6-5 10 0M2 22c4-5 6-5 9 0s6 5 9 0 6-5 10 0"/>',
  ton: '<path d="M3 11h6l8-7v24l-8-7H3z"/><path class="s" d="M21 11c3 3 3 7 0 10M25 7c5 5 5 13 0 18"/>',
  buch: '<path class="s" d="M16 7C12 4 7 4 3 5v21c4-1 9-1 13 2 4-3 9-3 13-2V5c-4-1-9-1-13 2zM16 7v20"/>',
};
export type IconName = keyof typeof ART & string;
const _kinds: Record<Kind, IconName> = {
  laster: 'laster', spaeher: 'spaeher', panzer: 'panzer', haubitze: 'haubitze', kommando: 'kommando',
  kraftwerk: 'kraftwerk', salzwerk: 'salzwerk', fabrik: 'fabrik', turm: 'turm', pioniere: 'pioniere', bastion: 'bastion',
};
export const kindIcon = (k: Kind): IconName => _kinds[k];

export function icon(name: IconName, cls = ''): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 32 32');
  s.setAttribute('class', `ic ${cls}`);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ART[name];
  return s;
}
