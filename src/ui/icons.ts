import type { Kind, PowerId, TechId } from '../shared/types';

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
  scharf: '<path d="M6 14a5.500 5.500 0 0 1 11 0v2l-3 2H6z"/><path class="l" d="M1 28v-5l6-4h7l5 5v4z"/><path class="s" d="M14 20L31 15.500M24 19l-2 7M24 19l4 6"/><path d="M17 13l7-2 1 2.500-7 2z"/>',
  sturm: '<path d="M10 8a6 6 0 0 1 12 0v2H10zM11 11h10v3H11z"/><path fill-rule="evenodd" d="M7 17h18v13H7zM11 20v7h10v-7z"/><path class="l" d="M2 17h4v13H2zM26 17h4v13h-4z"/><path d="M12 21h2v5h-2zM15 21h2v5h-2zM18 21h2v5h-2z"/>',
  saboteure: '<path fill-rule="evenodd" d="M9 11a7 7 0 0 1 14 0v5a7 5 0 0 1-14 0zM11 11.500v3h10v-3z"/><path class="l" d="M8 21l4-1.500h8l4 1.500v9H8z"/><path d="M2 20h7v9H2zM23 20h7v9h-7z"/><path class="s" d="M5.500 19c0-4 1-5 3-6M12 24h8"/>',
  moerser: '<path d="M2 19h18l1-5h5l4 5v5H2z"/><path d="M6 16L16 3l4 3-9 12z"/><path class="s l" d="M17 18l-3-6"/><circle cx="8" cy="25.500" r="3.500"/><circle cx="24" cy="25.500" r="3.500"/><circle class="l" cx="25" cy="5" r="2.500"/>',
  geleit: '<path d="M2 15h19l9 5-2 4H4l-2-4z"/><path class="l" d="M7 9h8l3 5H5z"/><path class="s" d="M16 11h12"/><circle cx="6" cy="26" r="2.800"/><circle cx="12.600" cy="26" r="2.800"/><circle cx="19.200" cy="26" r="2.800"/><circle cx="25.800" cy="26" r="2.800"/>',
  bauwagen: '<path d="M2 15h6l1-5h6v11H2z"/><path class="l" d="M10 11.500h3.500V15H10z"/><path d="M1 23h18v5H4a3 3 0 0 1-3-3z"/><path class="s" d="M14 18L21 5l7 9"/><path d="M24 15l7-2v7a5 5 0 0 1-6 1z"/>',
  stoerer: '<path d="M2 14h17v10H2zM20 16h5l5 4v4H20z"/><circle cx="7" cy="26.500" r="3"/><circle cx="14" cy="26.500" r="3"/><circle cx="25" cy="26.500" r="3"/><path class="s" d="M10.500 14V7"/><path class="s l" d="M6 3a6 6 0 0 0 0 8M15 3a6 6 0 0 1 0 8"/>',
  lage: '<path d="M2 20h16v9H2z"/><path class="l" d="M19 23l6-4 6 4v6H19z"/><path class="s" d="M5 20V5M10 20V9M2.500 8h5"/><path d="M16 5l12 8a7.500 7.500 0 0 1-12-8z"/><path class="s" d="M22 9l4-5M20 14l-3 5"/>',
  aufklaerung: '<path d="M15 2h2l1 8 12 4v3l-12-1-1 7 4 2v2H11v-2l4-2-1-7-12 1v-3l12-4z"/><path class="s l" d="M3 23c1 3 3 5 6 6M29 23c-1 3-3 5-6 6"/>',
  versorgung: '<path fill-rule="evenodd" d="M3 14h26v15H3zM14.500 16.500v3.500H11v3h3.500v3.500h3V23H21v-3h-3.500v-3.500z"/><path class="l" d="M4 7h10v6H4zM17 4h11v9H17z"/>',
  trommelfeuer: '<path d="M3 2l5 4-1 6-4-4zM13 1l5 4-1 6-4-4zM23 2l5 4-1 6-4-4z"/><path d="M16 13l2 7 6-3-2 5 7 3H3l7-3-2-5 6 3z"/><path class="s l" d="M2 29.500h28"/>',
  bergung: '<path class="l" d="M2 24l4-6h10l3 6v4H2z"/><path class="s" d="M22 29V4H9M22 9l-5-5M9 4v7"/><path class="s" d="M9 11a3 3 0 1 1-3 3"/><path d="M27 16l4 4-2 6h-4l-2-6z"/>',
  konvoi: '<path d="M1 18h9v7H1zM11 20h3l2 3v2h-5z"/><path class="l" d="M17 18h7v7h-7zM25 20h3l3 3v2h-6z"/><circle cx="4.500" cy="26.500" r="2.300"/><circle cx="12.500" cy="26.500" r="2.300"/><circle cx="20" cy="26.500" r="2.300"/><circle cx="28" cy="26.500" r="2.300"/><path class="s" d="M4 9h22M20 4l6 5-6 5"/>',
  funkstoerung: '<path class="s" d="M16 30V15M11 30h10"/><circle cx="16" cy="12" r="3"/><path class="s l" d="M9 5a10 10 0 0 0 0 14M23 5a10 10 0 0 1 0 14"/><path class="s" d="M4 27L28 3"/>',
  kommando: '<path d="M2 17h17v12H2z"/><path class="l" d="M4 10h10v6H4z"/><path class="s" d="M25 29V9M21 29h9M20.500 5a6 6 0 0 0 0 8M29.500 5a6 6 0 0 1 0 8"/><circle cx="25" cy="8" r="2"/>',
  kraftwerk: '<path d="M2 16h15v13H2z"/><path class="l" d="M21 13h7v16h-7z"/><path d="M22 7h5v6h-5z"/><path class="s" d="M24 4c1-2 4-1 5-3"/><path d="M10 3L4 12h4l-1 3 7-8H9.500z"/>',
  salzwerk: '<path d="M2 12l5.500-5 5.500 5v17H2z"/><path class="l" d="M15 17l4-3.500 4 3.500v12h-8z"/><path d="M17 29l5-8 2 1.500 2-3.500 5 10z"/>',
  kaserne: '<path d="M1 17L12 9l11 8v2H1z"/><path class="l" d="M4 20h16v9h-5v-6H9v6H4z"/><path class="s" d="M26 29V4"/><path d="M26 3l-9 2.500L26 9z"/>',
  fabrik: '<path d="M2 13L16 4l14 9v16h-4V16H6v13H2z"/><path class="l" d="M8 24h16v5H8z"/><path d="M11 19h8l2 4H10z"/><path class="s" d="M19 21h4"/>',
  turm: '<path class="l" d="M4 29l3-11h16l3 11z"/><path d="M6 17c0-6 3-10 8-10 4 0 8 4 8 10z"/><path class="s" d="M18 11l12-4"/><path d="M11 22h7v2h-7z"/>',
  salz: '<path d="M12 3l6 7-2 19H7L4 13z"/><path class="l" d="M22 12l6 6-2 11h-8l1-13z"/>',
  strom: '<path d="M18 2L6 18h8l-2 12 14-17h-9z"/>',
  trupp: '<path d="M9 11a7 7 0 0 1 14 0v2H9zM11 14h10v3H11zM6 23l4-4h12l4 4v7H6z"/>',
  bauen: '<path d="M2 17h5l1-5h6v10H2z"/><path d="M1 24h16v5H3a2 2 0 0 1-2-2z"/><path class="s" d="M12 18l8-13 8 9"/><path d="M23 15l8-2v8a5 5 0 0 1-7 1z"/>',
  armee: '<path d="M6 11l5-7 5 7-5 5zM16 11l5-7 5 7-5 5z"/><path class="l" d="M11 22l5-7 5 7-5 6z"/>',
  basis: '<path d="M16 3l13 11h-4v14h-7v-8h-4v8H7V14H3z"/>',
  flak: '<path d="M4 21h20l4 3-3 5H6l-3-5z"/><path class="l" d="M8 14h11v7H8z"/><path class="s" d="M17 15L28 4M20 17L30 8"/><path class="s" d="M8 13c-3-2-4-6-2-9M6 9l5 4"/>',
  heli: '<path class="s" d="M3 7h26M16 7v4"/><path d="M8 12h11c5 0 8 3 9 7H15l-2-3H8z"/><path class="l" d="M20 13c3 .5 5 2.500 6 5h-6z"/><path d="M1 9h3l1 4h6v3H4z"/><path class="s" d="M12 25h15M17 19v6M23 19v6"/>',
  jet: '<path d="M16 1l3 9v3l11 8v3l-11-3v4l4 4v2l-7-2-7 2v-2l4-4v-4L2 24v-3l11-8v-3z"/><path class="l" d="M14.500 7h3v6h-3z"/>',
  flugplatz: '<path d="M2 22h28v7H2z"/><path class="l" d="M5 25h4v1.500H5zM14 25h4v1.500h-4zM23 25h4v1.500h-4z"/><path d="M4 12h5v9H4zM2.500 6h8v5h-8z"/><path d="M22 3l1.500 6L30 14v2l-6.500-2v3l2 2v1l-3.500-1-3.500 1v-1l2-2v-3L14 16v-2l6.500-5z"/>',
  werkstatt: '<path d="M2 14h17v10H2zM20 16h5l5 4v4H20z"/><circle cx="7" cy="26.500" r="3"/><circle cx="14" cy="26.500" r="3"/><circle cx="25" cy="26.500" r="3"/><path class="l" d="M15 3l-3 3-2.500-1L9 2.500 11 1C7.500 0 5 2.500 5.500 5.500L2 9.500l2.500 2.500 4-4C12 9 15.500 6.500 15 3z"/>',
  sanitaeter: '<path d="M5 9a5.500 5.500 0 0 1 11 0v1H5zM6 11h9v3H6zM2 18l4-3h9l4 3v11H2z"/><path class="l" fill-rule="evenodd" d="M21 17h10v12H21zM24.800 19.500v2.300h-2.300v2.400h2.300v2.300h2.400v-2.300h2.300v-2.400h-2.300v-2.300z"/><path class="s" d="M24 17v-3h4v3"/>',
  jaeger: '<path class="l" d="M2 21h26l-4 7H6z"/><path d="M1 19l6-7h11l7 7v1H1z"/><path class="s" d="M19 15.500h12"/><path class="s l" d="M4 9l3-4M10 8l1-5M16 8l3-4"/>',
  brand: '<path d="M4 9a5 5 0 0 1 10 0v2H4zM5 12h8v3H5zM3 19l3-3h7l3 3v10H3z"/><path class="s" d="M12 22h7"/><path class="l" d="M19 22c2-3 3-3 3-7 3 2 3 4 3 5 1-1 1.500-2 1.500-4 3 3 4.500 9 1.500 12-3 2-7 0-9-6z"/>',
  sprenger: '<path class="l" d="M3 21h24l3 3-3 5H6l-4-4z"/><path d="M5 11h5v9H5zM11 11h5v9h-5zM17 11h5v9h-5z"/><path class="s" d="M13.500 11V7c0-3 4-4 7-2"/><path d="M25 1l1 3 3-1-1.500 3 3 1.500-3 1L28 12l-3-2-2 2v-3l-3-1 3-2-1-3z"/>',
  drohne: '<path d="M1 12h30v3H18.500l-1 9h-3l-1-9H1z"/><path class="l" d="M10 24h12v3H10z"/><path d="M14 6h4v6h-4z"/><circle cx="16" cy="6" r="2.500"/><path class="s l" d="M12 30h8"/>',
  soeldner: '<path d="M10 10a6 6 0 0 1 12 0H10zM8 10h17v2H8zM11 13h10v3H11z"/><path fill-rule="evenodd" d="M6 21l4-4h12l4 4v9H6zM16 19.500l-1.300 2.800-3 .300 2.200 2-.600 3 2.700-1.500 2.700 1.500-.600-3 2.200-2-3-.300z"/><path class="s l" d="M3 29V15M29 29V8"/>',
  bunker: '<path class="l" d="M1 29l5-9h20l5 9z"/><path fill-rule="evenodd" d="M4 20c1-8 6-11 12-11s11 3 12 11zM8 14.500v3h16v-3z"/><path class="s" d="M20 16h10"/>',
  minen: '<path d="M9 19a7 3 0 0 1 14 0v3a7 3 0 0 1-14 0z"/><path class="s" d="M16 16v-4M11 17l-2-3M21 17l2-3"/><path class="l" d="M1 27a4.500 2 0 0 1 9 0v1.500H1zM22 27a4.500 2 0 0 1 9 0v1.500h-9z"/><path class="s l" d="M16 2L10 9h12z"/>',
  stollen: '<path class="l" d="M1 29L8 9l8-6 8 5 7 21z"/><path d="M8 29V17l3-4h10l3 4v12h-3v-11H11v11z"/><path class="s" d="M14 29l1.500-7M18 29l-1.500-7M13.500 26h5"/>',
  mast: '<path class="s" d="M16 9L9 29M16 9l7 20M12.500 19h7M11 24l10-5M7 29h18"/><circle cx="16" cy="7" r="2.500"/><path class="s l" d="M10 2a8 8 0 0 0 0 10M22 2a8 8 0 0 1 0 10M6 0a12 12 0 0 0 0 14M26 0a12 12 0 0 1 0 14"/>',
  blockwerk: '<path d="M2 24h28v5H2z"/><path class="s" d="M5 23L25 6M9 24L29 7"/><path class="l" d="M18 24V14l6-5v15z"/><path d="M8 9l5-3 5 3-1 6-6 1-4-3z"/>',
  grubenkopf: '<path d="M2 25h28v4H2z"/><path class="s" d="M8 25l5-15M22 25l-5-15M10 19h10M12 14h6M17 11l12 13"/><circle class="s" cx="15" cy="7" r="4"/><path class="l" d="M12 20h6v5h-6z"/>',
  schwarmhof: '<path d="M2 25h28v4H2z"/><path class="l" d="M3 19h26v5H3z"/><path d="M12 10h8v5h-8z"/><path class="s" d="M12 11L7 8M20 11l5-3M3 7h8M21 7h8M16 15v3"/>',
  steinschlag: '<path d="M4 6l5-3 5 2 1 5-4 4-6-1-2-3zM17 12l5-2 5 3v5l-5 3-5-3z"/><path class="l" d="M7 19l4-1 3 3-1 4-5 1-3-3z"/><path class="s" d="M2 29.500h28M21 3l5 4M26 3v4h-4"/>',
  grubenbruch: '<path d="M1 9h8l3 7 4 9 4-9 3-7h8v5h-5l-5 9-3 7h-4l-3-7-5-9H1z"/><path class="s l" d="M12 5l2 5-2 3M20 3l-2 6 2 4"/>',
  frachtschwarm: '<path d="M6 7h5v4H6zM21 7h5v4h-5zM13 19h6v5h-6z"/><path class="s" d="M3 5h4M10 5h4M18 5h4M25 5h4M10 16h5M17 16h5M13 19l-2-3M19 19l2-3"/><path class="l" d="M7 12h3v3H7zM22 12h3v3h-3zM14.500 25h3v4h-3z"/>',
  angriff: '<circle class="s" cx="16" cy="16" r="9"/><path class="s" d="M16 2v9M16 21v9M2 16h9M21 16h9"/>',
  reparieren: '<path d="M29 9l-5 5-4-2-1-4 5-5c-6-1-10 3-10 8l-1 2L3 23c-2 2-1 4 0 5s4 1 5 0l10-10 2-1c5 0 10-3 9-8z"/>',
  karte: '<path class="s" d="M3 7l8-3 10 4 8-3v20l-8 3-10-4-8 3zM11 4v20M21 8v20"/>',
  ziel: '<path d="M16 3l5 5-5 5-5-5z"/><path class="s" d="M16 13v8"/><path class="s l" d="M6 20c-6 5 2 9 10 9s16-4 10-9"/>',
  weiser: '<path d="M16 6l10 18-10-5-10 5z"/>',
  einsteigen: '<path d="M17 3h12v26H17v-5h7V8h-7z"/><path d="M3 13h9V8l9 8-9 8v-5H3z"/>',
  aussteigen: '<path d="M15 3H3v26h12v-5H8V8h7z"/><path d="M12 13h9V8l9 8-9 8v-5h-9z"/>',
  stopp: '<path d="M10 3h12l7 7v12l-7 7H10l-7-7V10z" class="l"/><path d="M10 14h12v4H10z"/>',
  sammelpunkt: '<path class="s" d="M8 30V4"/><path d="M9 4l17 6-17 7z"/>',
  verkaufen: '<path class="s" d="M4 28h24M16 3v15M9 12l7 7 7-7"/><path class="l" d="M4 23h24v3H4z"/>',
  zu: '<path class="s" d="M7 7l18 18M25 7L7 25"/>',
  ok: '<path class="s" d="M5 17l8 8L27 7"/>',
  pause: '<path d="M8 5h6v22H8zM18 5h6v22h-6z"/>',
  play: '<path d="M8 4l19 12L8 28z"/>',
  alarm: '<path class="s" d="M16 4L3 27h26z"/><path class="s" d="M16 12v7M16 23v.5"/>',
  bahn: '<path class="s" d="M11 3L6 29M21 3l5 26M9.500 9h13M8.500 16h15M7 24h18"/>',
  ton: '<path d="M3 11h6l8-7v24l-8-7H3z"/><path class="s" d="M21 11c3 3 3 7 0 10M25 7c5 5 5 13 0 18"/>',
  buch: '<path class="s" d="M16 7C12 4 7 4 3 5v21c4-1 9-1 13 2 4-3 9-3 13-2V5c-4-1-9-1-13 2zM16 7v20"/>',
  haus: '<path d="M16 3l13 10v3H3v-3z"/><path fill-rule="evenodd" d="M5 17h22v12h-8v-7h-6v7H5z"/>',
  // Tageszeiten, Jahreszeiten und Wetter
  morgen: '<path d="M8 22a8 8 0 0 1 16 0z"/><path class="s" d="M2 27h28M16 9V3M6.500 13.500L3 10M25.500 13.500L29 10M13 6l3-3 3 3"/>',
  mittag: '<circle cx="16" cy="16" r="6.500"/><path class="s" d="M16 2v3M16 27v3M2 16h3M27 16h3M6 6l2 2M24 24l2 2M26 6l-2 2M8 24l-2 2"/>',
  abend: '<path d="M8 22a8 8 0 0 1 16 0z"/><path class="s" d="M2 27h28M16 3v6M6.500 13.500L3 10M25.500 13.500L29 10M13 6l3 3 3-3"/>',
  nacht: '<path d="M20 3a13 13 0 1 0 9 18A11 11 0 0 1 20 3z"/><circle class="l" cx="26" cy="8" r="2"/>',
  fruehling: '<path d="M16 13a5 5 0 1 1 0-10 5 5 0 0 1 0 10zM11 21a5 5 0 1 1 0-10 5 5 0 0 1 0 10zM21 21a5 5 0 1 1 0-10 5 5 0 0 1 0 10z" class="l"/><circle cx="16" cy="13" r="3.500"/><path class="s" d="M16 18v12M16 27c4 0 7-2 8-5"/>',
  sommer: '<circle cx="16" cy="16" r="8"/><path class="s" d="M16 2v2M16 28v2M2 16h2M28 16h2"/>',
  herbst: '<path d="M27 4C13 4 5 9 5 18c0 3 1 5 2 6 1 1 3 2 6 2 9 0 14-8 14-22z"/><path class="s" d="M4 29c2-6 5-9 9-13"/>',
  winter: '<path class="s" d="M16 2v28M4 9l24 14M28 9L4 23M12 4l4 4 4-4M12 28l4-4 4 4"/>',
  klar: '<circle cx="16" cy="16" r="6.500"/><path class="s" d="M16 2v3M16 27v3M2 16h3M27 16h3M6 6l2 2M24 24l2 2M26 6l-2 2M8 24l-2 2"/>',
  nebel: '<path class="s" d="M8 8h18M3 14h20M9 20h20M4 26h18"/>',
  schneesturm: '<path d="M8 17a6 6 0 0 1 1-12 8 8 0 0 1 14 2 5 5 0 0 1 1 10z"/><circle cx="8" cy="23" r="2"/><circle cx="16" cy="23" r="2"/><circle cx="24" cy="23" r="2"/><circle cx="12" cy="29" r="2"/><circle cx="20" cy="29" r="2"/>',
  sandsturm: '<path class="s" d="M3 6h26M6 12h21M10 18h14M13 24h8M16 29h3"/>',
  // Rohstoffe der Landschaften
  wasser: '<path d="M16 2c6 8 10 13 10 18a10 10 0 0 1-20 0c0-5 4-10 10-18z"/>',
  kohle: '<path d="M9 13l6-6 9 3 1 8-9 4-7-3z"/><path class="l" d="M2 28l3-8 8 4 1 5H2zM17 29l1-5 8-4 4 9z"/>',
  erz: '<path d="M3 20l6-9 9-2 9 6 2 9-5 5H7z"/><path class="s" d="M8 4l2 3M16 1v4M24 4l-2 3"/>',
  fracht: '<path fill-rule="evenodd" d="M3 9h26v19H3zM14 9v7l2-1.500 2 1.500V9z"/><path class="l" d="M6 3h20l3 5H3z"/>',
  // Landschaften
  land_paesse: '<path d="M1 27L10 9l5 9 2 9z"/><path class="l" d="M17 27l6-19 8 19z"/>',
  land_pfanne: '<path class="s" d="M2 11h28"/><path class="l" d="M4 16h24l3 12H1z"/><path d="M13 19l3-4 3 4-3 4z"/>',
  land_schlucht: '<path d="M1 4h9l3 8-2 7 2 9H1z"/><path class="l" d="M31 4h-8l-4 9 2 6-2 9h12z"/>',
  land_oase: '<path class="s" d="M16 25c0-6 0-10 2-15"/><path d="M18 10C14 5 9 5 6 9c5-1 8 0 12 1zM18 10c5-5 9-4 12 0-5-1-8-1-12 0zM18 10c-2-4-1-7 2-9 1 4 0 6-2 9z"/><path class="l" d="M3 26c4-3 22-3 26 0-4 4-22 4-26 0z"/>',
  land_hochgebirge: '<path class="l" d="M1 28L16 4l15 24z"/><path d="M16 4l6.500 10.500L19 13l-3 4-3-4-3.500 1.500z"/>',
  land_revier: '<circle class="s" cx="15" cy="8" r="5"/><path class="s" d="M12 12L7 28M18 12l3 16M9 21h11"/><path class="l" d="M19 28l6-9 6 9z"/>',
  land_stadt: '<path fill-rule="evenodd" d="M3 11h11v18H3zM6 14v3h2v-3zM10 14v3h2v-3zM6 20v3h2v-3zM10 20v3h2v-3z"/><path class="l" d="M16 4h9v25h-9zM26 16h5v13h-5z"/>',
};
export type IconName = keyof typeof ART & string;
const _kinds: Record<Kind, IconName> = {
  laster: 'laster', schuetzen: 'schuetzen', raketen: 'raketen', spaeher: 'spaeher', panzer: 'panzer', haubitze: 'haubitze', kommando: 'kommando',
  kraftwerk: 'kraftwerk', salzwerk: 'salzwerk', kaserne: 'kaserne', fabrik: 'fabrik', turm: 'turm', pioniere: 'pioniere', bastion: 'bastion',
  scharf: 'scharf', sturm: 'sturm', saboteure: 'saboteure', moerser: 'moerser', geleit: 'geleit', bauwagen: 'bauwagen', stoerer: 'stoerer', lage: 'lage',
  flak: 'flak', heli: 'heli', jet: 'jet', flugplatz: 'flugplatz',
  werkstatt: 'werkstatt', sanitaeter: 'sanitaeter', jaeger: 'jaeger', brand: 'brand', sprenger: 'sprenger', drohne: 'drohne', soeldner: 'soeldner',
  bunker: 'bunker', minen: 'minen', stollen: 'stollen', mast: 'mast',
  blockwerk: 'blockwerk', grubenkopf: 'grubenkopf', schwarmhof: 'schwarmhof', haus: 'haus',
};
export const kindIcon = (k: Kind): IconName => _kinds[k];
const _powers: Record<PowerId, IconName> = {
  aufklaerung: 'aufklaerung', versorgung: 'versorgung', trommelfeuer: 'trommelfeuer', bergung: 'bergung', konvoi: 'konvoi', funkstoerung: 'funkstoerung',
  steinschlag: 'steinschlag', grubenbruch: 'grubenbruch', frachtschwarm: 'frachtschwarm',
};
const _techs: Record<TechId, IconName> = { trupps: 'schuetzen', fahrzeuge: 'panzer', gebaeude: 'turm', versorgung: 'salz', spezial: 'ziel' };
export const techIcon = (t: TechId): IconName => _techs[t];
export const powerIcon = (p: PowerId): IconName => _powers[p];

export function icon(name: IconName, cls = ''): SVGSVGElement {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 32 32');
  s.setAttribute('class', `ic ${cls}`);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ART[name];
  return s;
}
