import type { Kind } from '../shared/types';

/** Eigene Zeichnungen, 32er Raster. .s = Linie, .l = leichter Ton, sonst Fläche. */
const ART = {
  laster: '<path d="M18 10h6l5 6v6H18z"/><path class="l" d="M2 9h14l-2 12H5z"/><path d="M3 22h27v2H3z"/><circle cx="8" cy="26" r="3"/><circle cx="15" cy="26" r="3"/><circle cx="25" cy="26" r="3"/>',
  schuetzen: '<path class="l" d="M3 11a4 4 0 0 1 8 0zM2 15l2-2h6v14H2z"/><path d="M10 9a5 5 0 0 1 10 0v1H10zM11 11h8v2h-8zM8.500 17l3-3h7l3 3v12h-13z"/><path class="s" d="M26 29V9M26 9V4M26 18l-3 4"/>',
  raketen: '<path d="M7 13a5 5 0 0 1 10 0v1H7zM8 15h8v2H8zM5 21l3-3h8l3 3v9H5z"/><path class="s" d="M4 9L23 5"/><path d="M22 2l8 1.500L23.500 9zM1 6l4 1 1 5-4 1z"/><path class="l" d="M22 16a3.500 3.500 0 0 1 7 0zM21 19h9v11h-9z"/>',
  spaeher: '<path d="M2 16h9l1 3h6l1-3h8l3 2v5H2z"/><path class="s" d="M19 15l-3-5M10 15V8M5 7h15"/><path class="l" d="M7 10h5v5H7z"/><circle cx="8" cy="25" r="3.500"/><circle cx="24" cy="25" r="3.500"/>',
  panzer: '<path class="l" d="M2 20h28l-4 8H6z"/><path d="M4 14h23l3 5H2z"/><path d="M8 7h10l4 6H6z"/><path class="s" d="M20 10h10"/>',
  haubitze: '<path class="l" d="M2 21h26l-4 7H6z"/><path d="M2 9h12l3 10h11v1H2z"/><path class="s" d="M14 13L30 4"/>',
  pioniere: '<path d="M4 9a5.500 5.500 0 0 1 11 0h1.500v2h-14V9zM6 12h7v2H6zM3 18l3-3h7l3 3v11H3z"/><path class="s" d="M23 29V12"/><path class="l" d="M18 5h8l4 3v4H18z"/>',
  bastion: '<path class="l" d="M1 21h30l-4 8H5z"/><path d="M3 15h26l2 5H1z"/><path d="M6 7h13l5 7H4z"/><path d="M20 8h11v4h-8z"/><path d="M9 3h6v3H9z"/>',
  kommando: '<path d="M2 17h17v12H2z"/><path class="l" d="M4 10h10v6H4z"/><path class="s" d="M25 29V9M21 29h9M20.500 5a6 6 0 0 0 0 8M29.500 5a6 6 0 0 1 0 8"/><circle cx="25" cy="8" r="2"/>',
  kraftwerk: '<circle class="s" cx="16" cy="13" r="10"/><circle cx="16" cy="13" r="2.500"/><path d="M15 11c-3-2-3-5 0-7 3 2 3 5 2 7zM18 13c3-2 6 0 7 3-3 2-6 1-8-1zM14 14c1 3-1 6-5 6-1-3 1-6 4-7z"/><path class="s l" d="M2 28c3-3 5-3 7 0s4 3 7 0 5-3 7 0 4 3 7 0"/>',
  salzwerk: '<path d="M2 12l5.500-5 5.500 5v17H2z"/><path class="l" d="M15 17l4-3.500 4 3.500v12h-8z"/><path d="M17 29l5-8 2 1.500 2-3.500 5 10z"/>',
  kaserne: '<path d="M1 17L12 9l11 8v2H1z"/><path class="l" d="M4 20h16v9h-5v-6H9v6H4z"/><path class="s" d="M26 29V4"/><path d="M26 3l-9 2.500L26 9z"/>',
  fabrik: '<path d="M2 13L16 4l14 9v16h-4V16H6v13H2z"/><path class="l" d="M8 24h16v5H8z"/><path d="M11 19h8l2 4H10z"/><path class="s" d="M19 21h4"/>',
  turm: '<path class="l" d="M4 29l3-11h16l3 11z"/><path d="M6 17c0-6 3-10 8-10 4 0 8 4 8 10z"/><path class="s" d="M18 11l12-4"/><path d="M11 22h7v2h-7z"/>',
  salz: '<path d="M12 3l6 7-2 19H7L4 13z"/><path class="l" d="M22 12l6 6-2 11h-8l1-13z"/>',
  strom: '<path d="M18 2L6 18h8l-2 12 14-17h-9z"/>',
  trupp: '<path d="M9 11a7 7 0 0 1 14 0v2H9zM11 14h10v3H11zM6 23l4-4h12l4 4v7H6z"/>',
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
  laster: 'laster', schuetzen: 'schuetzen', raketen: 'raketen', spaeher: 'spaeher', panzer: 'panzer', haubitze: 'haubitze', kommando: 'kommando',
  kraftwerk: 'kraftwerk', salzwerk: 'salzwerk', kaserne: 'kaserne', fabrik: 'fabrik', turm: 'turm', pioniere: 'pioniere', bastion: 'bastion',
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
