import { FACTIONS, MAPS } from '../shared/data';
import type { FactionId, MapKind } from '../shared/types';
import { BIG, generateMap, SMALL, type World0 } from '../sim/map';
import { h } from './dom';
import { icon } from './icons';
import { drawRail, groundTone, ROCK } from './minimap';
import { difficulty, mapSize } from './overlay';
import { screen, type Nav, type Route } from './screen';
import { sicon } from './screen-icons';
import { NATIONS, nationCard, nationPick, nominative } from './nation';
import { save, settings } from './settings';

const MAX = 9999;
const roll = (): number => 1 + Math.floor(Math.random() * MAX);

/** Vorschau wie auf der Minikarte: Salzpfannen hell, Hochflächen ocker, Fels dunkel, dazu die Bahnlinie */
function drawMap(cv: HTMLCanvasElement, w: World0, own: FactionId, enemy: FactionId): void {
  const g = cv.getContext('2d'); if (!g) return;
  const m = w.map, n = m.n, row = n + 1, k = 4, S = n * k, img = g.createImageData(S, S), px = img.data;
  cv.width = cv.height = S;
  const at = (ix: number, iz: number) => m.heights[iz * row + ix]!;
  const lo = m.heights.reduce((a, b) => Math.min(a, b), Infinity), hi = m.heights.reduce((a, b) => Math.max(a, b), -Infinity);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const ix = x >> 2, iz = y >> 2, tx = (x & 3) / k, tz = (y & 3) / k;
    const a = at(ix, iz), b = at(ix + 1, iz), c = at(ix, iz + 1), d = at(ix + 1, iz + 1);
    const e = (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
    const lit = 1 + Math.max(-0.22, Math.min(0.22, (a - d) * 0.12));
    const [r, gr, bl] = m.blocked[iz * n + ix] ? ROCK : groundTone((e - lo) / Math.max(hi - lo, 0.1));
    const i = (y * S + x) * 4;
    px[i] = r * lit; px[i + 1] = gr * lit; px[i + 2] = bl * lit; px[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const s = S / m.size;
  drawRail(g, m.rail ?? [], s, 3);
  g.fillStyle = '#dcc8ff'; g.strokeStyle = '#3b2a63'; g.lineWidth = 1;
  for (const p of w.salts) { const x = p.x * s, y = p.z * s; g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + 3, y); g.lineTo(x, y + 4); g.lineTo(x - 3, y); g.closePath(); g.fill(); g.stroke(); }
  w.starts.forEach((p, i) => {
    g.beginPath(); g.arc(p.x * s, p.z * s, 9, 0, 7); g.fillStyle = FACTIONS[i ? enemy : own].color; g.fill(); g.lineWidth = 3; g.strokeStyle = '#f4efe2'; g.stroke();
  });
}

export function buildSkirmish(nav: Nav, r: Extract<Route, { s: 'skirmish' }>): HTMLElement {
  r.seed ??= roll();
  const cv = h('canvas', { role: 'img', width: 256, height: 256 }), dots = [h('i'), h('i')] as const, names = [h('span'), h('span')] as const;
  const num = h('input', { type: 'text', inputmode: 'numeric', maxlength: 4, id: 'kartennummer', autocomplete: 'off', input: () => { num.value = num.value.replace(/\D/g, ''); const v = +num.value; if (v >= 1) { r.seed = v; later(); } }, change: () => { num.value = String(r.seed); } });
  let world: World0 | null = null, t = 0;
  const paint = () => {
    if (world) drawMap(cv, world, settings.player, settings.enemy);
    [settings.player, settings.enemy].forEach((f, i) => { dots[i]!.style.background = FACTIONS[f].color; names[i]!.textContent = i ? `Gegner: ${FACTIONS[f].name}` : `Du: ${FACTIONS[f].name}`; });
  };
  const later = () => { clearTimeout(t); t = window.setTimeout(make, 120); };
  const make = () => { world = generateMap(r.seed!, settings.map, settings.big ? BIG : SMALL); cv.setAttribute('aria-label', `Vorschau: ${MAPS[settings.map].name}, Karte ${r.seed}`); paint(); };
  num.value = String(r.seed);

  const own = h('div', { class: 'field' }), foe = h('div', { class: 'field' }), more = h('div', { class: 'field' });
  function choose(player: FactionId, enemy: FactionId, focus?: HTMLElement): void {
    // Beide Seiten tragen die Farbe ihres Volks, darum tritt ein Volk nie gegen sich selbst an
    save({ player, enemy: enemy === player ? (settings.player !== player ? settings.player : NATIONS.find(f => f !== player)!) : enemy });
    own.replaceChildren(h('span', { class: 'lab' }, 'Dein Volk'), nationPick('Dein Volk', settings.player, f => choose(f, settings.enemy, own)));
    more.replaceChildren(h('span', { class: 'lab' }, `Dein Volk im Überblick: ${FACTIONS[settings.player].name}`), nationCard(settings.player),
      h('button', { type: 'button', class: 'btn quiet', click: () => nav.go({ s: 'tech', faction: settings.player }) }, sicon('baum'), h('span', {}, 'Technikbaum ansehen')));
    foe.replaceChildren(h('span', { class: 'lab' }, 'Gegner'), nationPick('Gegner', settings.enemy, f => choose(settings.player, f, foe), { f: settings.player, why: 'Dein Volk' }), h('p', { class: 'soft' }, `${nominative(settings.enemy)}: ${FACTIONS[settings.enemy].style}`));
    focus?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    paint();
  }
  const land = h('div', { class: 'field' }), KINDS = Object.keys(MAPS) as MapKind[];
  function terrain(k: MapKind, focus = false): void {
    save({ map: k });
    land.replaceChildren(h('span', { class: 'lab' }, 'Gelände'), h('div', { class: 'lands', role: 'radiogroup', 'aria-label': 'Gelände' }, ...KINDS.map(m => h('button', {
      type: 'button', role: 'radio', class: 'foe', 'data-map': m, 'aria-checked': String(m === k), tabindex: m === k ? '0' : '-1', click: () => terrain(m, true),
      keydown: (e: KeyboardEvent) => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return;
        e.preventDefault(); terrain(KINDS[(KINDS.indexOf(k) + d + KINDS.length) % KINDS.length]!, true);
      } }, h('b', {}, MAPS[m].name)))), h('p', { class: 'soft' }, MAPS[k].info));
    if (focus) land.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    make();
  }
  choose(settings.player, settings.enemy); terrain(settings.map);
  const start = () => nav.go({ s: 'game', mode: 'gefecht', opts: { seed: r.seed!, difficulty: settings.difficulty, player: settings.player, enemy: settings.enemy, map: settings.map, big: settings.big } });
  return screen(nav, 'Gefecht', 'skirmish', [
    h('div', { class: 'skir' },
      h('section', { class: 'block sk-o' }, own, foe, more),
      h('section', { class: 'block sk-m' }, land, mapSize(() => make()), h('div', { class: 'prev' }, cv),
        h('ul', { class: 'key' }, ...dots.map((d, i) => h('li', {}, d, names[i]!)), h('li', {}, h('i', { class: 'k-salt' }), 'Salz'), h('li', {}, h('i', { class: 'k-rail' }), 'Bahnlinie')),
        h('div', { class: 'seed' }, h('label', { class: 'lab', for: 'kartennummer' }, 'Kartennummer'), num,
          h('button', { type: 'button', class: 'btn', click: () => { r.seed = roll(); num.value = String(r.seed); make(); } }, sicon('wuerfel'), h('span', {}, 'Würfeln'))),
        h('p', { class: 'soft' }, 'Du gewinnst, wenn alle Gebäude des Gegners zerstört sind. Gelände, Größe und Kartennummer ergeben zusammen immer dieselbe Karte. Wie viel Salz darauf liegt, hängt von der Schwierigkeit ab: Leicht reichlich, Mittel weniger, Schwer knapp.')))],
  [difficulty(() => {}), h('button', { type: 'button', class: 'btn prime big', click: start }, icon('play'), h('span', {}, 'Gefecht starten'))]);
}
