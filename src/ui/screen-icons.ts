import { FACTIONS } from '../shared/data';
import type { FactionId } from '../shared/types';

/** Zeichnungen für Menüs und Kampagne, 32er Raster wie in icons.ts. .s = Linie, .l = leichter Ton, sonst Fläche. */
const ART = {
  zurueck: '<path class="s" d="M19 6L9 16l10 10M10 16h18"/>',
  weiter: '<path class="s" d="M12 5l11 11-11 11"/>',
  auf: '<path class="s" d="M6 12l10 9 10-9"/>',
  feldkarte: '<path class="s" d="M3 8l9-3 8 3 9-3v19l-9 3-8-3-9 3z"/><path class="s" d="M7 20c3-5 6-1 9-5s5-1 8-4" stroke-dasharray="1 5"/>',
  kran: '<path class="s" d="M6 29V5M6 7h22M6 14l8-7M23 7v7"/><path d="M18 14h10v7H18z"/><path class="s" d="M2 29h12"/>',
  gefecht: '<path class="s" d="M7 29V3M25 29V3"/><path d="M7 4h9l-3 4 3 4H7z"/><path class="l" d="M25 14h-9l3 4-3 4h9z"/>',
  lehre: '<circle class="s" cx="16" cy="16" r="12"/><path d="M21 11l-3 7-7 3 3-7z"/>',
  stand: '<path class="s" d="M6 4h17l4 4v20H6z"/><path d="M11 4h9v8h-9z"/><path class="l" d="M10 18h13v10H10z"/>',
  regler: '<path class="s" d="M4 9h13M25 9h3M4 23h3M15 23h13"/><circle cx="21" cy="9" r="4"/><circle cx="11" cy="23" r="4"/>',
  drehen: '<path class="s" d="M26 16a10 10 0 1 1-3-7.100"/><path d="M27 3v9h-9z"/>',
  schloss: '<path class="s" d="M10 14V9a6 6 0 0 1 12 0v5"/><path d="M6 14h20v14H6z"/>',
  wuerfel: '<path class="s" d="M6 6h20v20H6z"/><circle cx="11.500" cy="11.500" r="2.200"/><circle cx="20.500" cy="20.500" r="2.200"/><circle cx="16" cy="16" r="2.200"/>',
  baum: '<path d="M11 3h10v7H11zM3 21h8v8H3zM21 21h8v8h-8z"/><path class="s" d="M16 10v6M7 21v-5h18v5"/>',
  uhr: '<circle class="s" cx="16" cy="17" r="11"/><path class="s" d="M16 10v7l5 3M12 2h8"/>',
  ziel: '<path class="s" d="M8 29V4"/><path d="M8 5h17l-5 6 5 6H8z"/>',
  neben: '<path class="s" d="M16 4l11 12-11 12L5 16z"/><path d="M16 11l5 5-5 5-5-5z"/>',
  weg: '<path class="s" d="M6 9h20M12 9V5h8v4M9 9l1 19h12l1-19M14 14v9M18 14v9"/>',
  orden: '<path d="M16 2l3.800 8.300 9 1-6.700 6.100 1.900 8.900-8-4.600-8 4.600 1.900-8.900L3.200 11.300l9-1z"/><path class="s l" d="M8 30h16"/>',
  buch: '<path class="s" d="M16 8c-3-3-7-3-12-3v20c5 0 9 0 12 3 3-3 7-3 12-3V5c-5 0-9 0-12 3zM16 8v20"/>',
  funk: '<path class="s" d="M16 29V13M10 29h12M9 17a9 9 0 0 1 0-12M23 17a9 9 0 0 0 0-12"/><circle cx="16" cy="11" r="3"/>',
};
export type ScreenIcon = keyof typeof ART;

function svg(body: string, cls: string): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 32 32'); s.setAttribute('class', cls); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = body;
  return s;
}
export const sicon = (name: ScreenIcon, cls = ''): SVGSVGElement => svg(ART[name], `ic ${cls}`);

/** Kennzeichen der Länder und des Konzerns */
const FLAGS: Record<FactionId, string> = {
  halmark: '<path d="M4 6h24v7H4z"/><path class="l" d="M4 15h24v11H4z"/>',
  varnholt: '<path d="M4 6h24L4 26z"/><path class="l" d="M28 8v18H7z"/>',
  thalvor: '<path d="M4 6h8l7 10-7 10H4l7-10z"/><path class="l" d="M16 6h5l7 10-7 10h-5l7-10z"/>',
};
export const flag = (f: FactionId): SVGSVGElement => { const s = svg(FLAGS[f], 'ic flag'); s.style.color = FACTIONS[f].color; return s; };
