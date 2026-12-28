import { chefsOf, FACTIONS, JAHRESZEITEN, MAPS, ROHSTOFFE, schneeAuf, TAGESZEITEN, WETTER } from '../shared/data';
import type { ChefId, FactionId, MapKind } from '../shared/types';
import { BIG, generateMap, SMALL, type World0 } from '../sim/map';
import { chefMini } from './chefs';
import { h } from './dom';
import { eroeffne } from './duell';
import { icon } from './icons';
import { foto } from './kartenbild';
import { drawHouse, drawPoint, drawRail, drawRoads, groundTone, lake, wet } from './minimap';
import { difficulty, mapSize, segment } from './overlay';
import { screen, type Nav, type Route } from './screen';
import { sicon } from './screen-icons';
import { NATIONS, nationPick, truppenBand } from './nation';
import { save, settings } from './settings';
import { allesWuerfeln, JAHRE, jahrIcon, KARTEN, landIcon, passend, umweltName, wetterIcon, wetterWahl, wuerfeln, ZEITEN, zeitIcon, type Zufall } from './umwelt';

const MAX = 9999;
/** Startpunkt des Mitspielers, solange sein Volk offen ist */
const NEUTRAL = '#aeb4bf';
const roll = (): number => 1 + Math.floor(Math.random() * MAX);

/** Vorschau wie auf der Minikarte: Grundtöne der Landschaft, Seen, Straßen, Häuser, Bahnlinie, Salz und Rohstoffpunkte */
function drawMap(cv: HTMLCanvasElement, w: World0, own: string, enemy: string, schnee: number): void {
  const g = cv.getContext('2d'); if (!g) return;
  const m = w.map, n = m.n, row = n + 1, k = 4, S = n * k, img = g.createImageData(S, S), px = img.data;
  cv.width = cv.height = S;
  const at = (ix: number, iz: number) => m.heights[iz * row + ix]!;
  const lo = m.heights.reduce((a, b) => Math.min(a, b), Infinity), hi = m.heights.reduce((a, b) => Math.max(a, b), -Infinity);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const ix = x >> 2, iz = y >> 2, tx = (x & 3) / k, tz = (y & 3) / k;
    const a = at(ix, iz), b = at(ix + 1, iz), c = at(ix, iz + 1), d = at(ix + 1, iz + 1);
    const e = (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
    const lit = 1 + Math.max(-0.22, Math.min(0.22, (a - d) * 0.12)), see = lake(m, ((x + 0.5) / k) * m.tile, ((y + 0.5) / k) * m.tile);
    const [r, gr, bl] = wet(groundTone(m.kind, (e - lo) / Math.max(hi - lo, 0.1), !!m.blocked[iz * n + ix] && !lake(m, (ix + 0.5) * m.tile, (iz + 0.5) * m.tile), schnee).map(v => v * lit) as [number, number, number], see);
    const i = (y * S + x) * 4;
    px[i] = r; px[i + 1] = gr; px[i + 2] = bl; px[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const s = S / m.size;
  drawRoads(g, m, s); drawRail(g, m.rail, s, 3);
  for (const p of m.houses) drawHouse(g, p, s);
  g.fillStyle = '#dcc8ff'; g.strokeStyle = '#3b2a63'; g.lineWidth = 1;
  for (const p of w.salts) { const x = p.x * s, y = p.z * s; g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + 3, y); g.lineTo(x, y + 4); g.lineTo(x - 3, y); g.closePath(); g.fill(); g.stroke(); }
  for (const p of m.points) drawPoint(g, p.x * s, p.z * s, S / 28, p.art, null);
  w.starts.forEach((p, i) => {
    g.beginPath(); g.arc(p.x * s, p.z * s, S / 28, 0, 7); g.fillStyle = i ? enemy : own; g.fill(); g.lineWidth = 3; g.strokeStyle = '#f4efe2'; g.stroke();
  });
}

export function buildSkirmish(nav: Nav, r: Extract<Route, { s: 'skirmish' }>): HTMLElement {
  r.seed ??= roll();
  const cv = h('canvas', { role: 'img', width: 256, height: 256 }), dots = [h('i'), h('i')] as const, names = [h('span'), h('span')] as const;
  const num = h('input', { type: 'text', inputmode: 'numeric', maxlength: 4, id: 'kartennummer', autocomplete: 'off', input: () => { num.value = num.value.replace(/\D/g, ''); const v = +num.value; if (v >= 1) { r.seed = v; later(); } }, change: () => { num.value = String(r.seed); } });
  let world: World0 | null = null, t = 0;
  const paint = () => {
    if (world) drawMap(cv, world, FACTIONS[settings.player].color, r.duell ? NEUTRAL : FACTIONS[settings.enemy].color, schneeAuf(settings.map, settings.jahreszeit === 'zufall' ? 'herbst' : settings.jahreszeit));
    [settings.player, settings.enemy].forEach((f, i) => { dots[i]!.style.background = i && r.duell ? NEUTRAL : FACTIONS[f].color; names[i]!.textContent = i ? (r.duell ? 'Dein Mitspieler' : `Gegner: ${FACTIONS[f].name}`) : `Du: ${FACTIONS[f].name}`; });
  };
  const later = () => { clearTimeout(t); t = window.setTimeout(make, 120); };
  const make = () => { world = generateMap(r.seed!, settings.map, settings.big ? BIG : SMALL); cv.setAttribute('aria-label', `Vorschau: ${MAPS[settings.map].name}, Karte ${r.seed}`); legend(); paint(); };
  num.value = String(r.seed);
  // Legende und Rohstoff nur mit dem, was auf dieser Karte liegt
  const key = h('ul', { class: 'key' }), good = h('p', { class: 'good' });
  function legend(): void {
    const m = world!.map, art = m.points[0]?.art, li = (c: string, t: string, col?: string) => h('li', {}, h('i', { class: c, style: col ? `--art:${col}` : undefined }), t);
    key.replaceChildren(...dots.map((d, i) => h('li', {}, d, names[i]!)), li('k-salt', 'Salz'), ...[art ? li('k-punkt', ROHSTOFFE[art].ort, ROHSTOFFE[art].farbe) : '', m.water.length ? li('k-see', 'Wasser') : '', m.roads.length ? li('k-weg', 'Straße') : '', m.houses.length ? li('k-haus', 'Haus') : '', m.rail.length ? li('k-rail', 'Bahnlinie') : ''].filter(x => x !== ''));
    good.hidden = !art;
    if (art) good.replaceChildren(icon(art), h('span', {}, h('b', {}, `Rohstoff ${ROHSTOFFE[art].name}: `), `${ROHSTOFFE[art].info} Das wirkt für beide Seiten gleich.`));
  }

  const own = h('div', { class: 'heer-v' }), foe = h('div', { class: 'heer-v' }), lead = h('div', { class: 'heer-c' }), rival = h('div', { class: 'heer-c' }), more = h('section', { class: 'block sk-n' });
  /** Schild am Anfang einer Zeile: Bild des Volks mit seinem schwersten Fahrzeug */
  const schild = (wer: string): HTMLElement => h('div', { class: 'heer-s' }, h('b', {}, wer));
  const ich = schild('Du'), er = schild('Gegner');
  const bebildern = (el: HTMLElement, f: FactionId) => { el.style.setProperty('--c', FACTIONS[f].color); el.querySelector('.foto')?.remove(); el.prepend(foto(f, 'panzer')); };
  function choose(player: FactionId, enemy: FactionId, focus?: HTMLElement): void {
    // Beide Seiten tragen die Farbe ihres Volks, darum tritt ein Volk nie gegen sich selbst an
    save({ player, enemy: enemy === player ? (settings.player !== player ? settings.player : NATIONS.find(f => f !== player)!) : enemy });
    own.replaceChildren(nationPick('Dein Volk', settings.player, f => choose(f, settings.enemy, own)), h('p', { class: 'soft' }, FACTIONS[settings.player].style));
    leader();
    foe.replaceChildren(nationPick('Gegner', settings.enemy, f => choose(settings.player, f, foe), { f: settings.player, why: 'Dein Volk' }), h('p', { class: 'soft' }, FACTIONS[settings.enemy].style));
    opponent();
    bebildern(ich, settings.player); bebildern(er, settings.enemy);
    focus?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    paint();
  }
  /** eigener Kommandant mit Stärken und Schwächen; die Bilder der Einheiten folgen ihm */
  function leader(focus = false): void {
    const f = settings.player, chef = settings.chefs[f];
    lead.replaceChildren(chefMini('Dein Kommandant', f, chef, '', c => { save({ chefs: { ...settings.chefs, [f]: c! } }); leader(true); }));
    more.replaceChildren(truppenBand(f, chef));
    if (focus) lead.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
  }
  function opponent(focus = false): void {
    const f = settings.enemy, c = settings.foeChefs[f];
    rival.replaceChildren(chefMini('Kommandant des Gegners', f, c === 'zufall' ? null : c, 'Zufällig', n => { save({ foeChefs: { ...settings.foeChefs, [f]: n ?? 'zufall' } }); opponent(true); }, 'Wer den Gegner führt, erfährst du beim Start.'));
    if (focus) rival.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
  }
  const land = h('div', { class: 'field sk-l' }), KINDS = KARTEN, sky = h('div', { class: 'sky-w' });
  const free = (): [Zufall, string, Node] => ['zufall', 'Zufall', sicon('wuerfel')];
  /** Tageszeit, Jahreszeit und das Wetter, das dazu passt */
  function weather(focus = false): void {
    save({ wetter: passend(settings.map, settings.jahreszeit, settings.wetter) });
    const arten = wetterWahl(settings.map, settings.jahreszeit);
    const jahr = segment('Jahreszeit', [free(), ...JAHRE.map((j): [typeof j, string, Node] => [j, JAHRESZEITEN[j], icon(jahrIcon(j))])], settings.jahreszeit, v => { said.textContent = ''; save({ jahreszeit: v }); weather(true); paint(); });
    sky.replaceChildren(
      segment('Tageszeit', [free(), ...ZEITEN.map((t): [typeof t, string, Node] => [t, TAGESZEITEN[t], icon(zeitIcon(t))])], settings.tageszeit, v => { said.textContent = ''; save({ tageszeit: v }); }), jahr,
      segment('Wetter', [free(), ...arten.map((w): [typeof w, string, Node] => [w, WETTER[w].name, icon(wetterIcon(w))])], settings.wetter, v => { said.textContent = ''; save({ wetter: v }); info(); }), wInfo);
    info();
    if (focus) jahr.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
  }
  const wInfo = h('p', { class: 'soft' }), said = h('p', { class: 'said', role: 'status' });
  const info = () => { wInfo.textContent = settings.wetter === 'zufall' ? 'Das Wetter wird beim Start gewürfelt. Etwa jede dritte Partie bleibt klar.' : WETTER[settings.wetter].info; };
  /** Alles neu würfeln und zeigen, was herauskam */
  function rollAll(): void {
    const u = allesWuerfeln(Math.random);
    r.seed = roll(); num.value = String(r.seed); save(u); terrain(u.map);
    said.textContent = `Gewürfelt: ${MAPS[u.map].name}, ${umweltName(u)}, ${u.wetter === 'klar' ? 'klarer Himmel' : WETTER[u.wetter].name}, Karte ${r.seed}.`;
  }
  function terrain(k: MapKind, focus = false): void {
    said.textContent = ''; save({ map: k }); weather();
    land.replaceChildren(h('div', { class: 'lands', role: 'radiogroup', 'aria-label': 'Landschaft' }, ...KINDS.map(m => h('button', {
      type: 'button', role: 'radio', class: 'foe', 'data-map': m, 'aria-checked': String(m === k), tabindex: m === k ? '0' : '-1', click: () => terrain(m, true),
      keydown: (e: KeyboardEvent) => {
        const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return;
        e.preventDefault(); terrain(KINDS[(KINDS.indexOf(k) + d + KINDS.length) % KINDS.length]!, true);
      } }, icon(landIcon(m)), h('b', {}, MAPS[m].name)))), h('p', { class: 'soft' }, MAPS[k].info));
    if (focus) land.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
    make();
  }
  choose(settings.player, settings.enemy); terrain(settings.map);
  // „Zufall“ wird erst jetzt aufgelöst: Speichern und Neustart ergeben so dieselbe Partie
  const gegner = (): ChefId => { const c = settings.foeChefs[settings.enemy], l = chefsOf(settings.enemy); return c === 'zufall' ? l[Math.floor(Math.random() * l.length)]! : c; };
  const start = () => nav.go({ s: 'game', mode: 'gefecht', opts: { seed: r.seed!, difficulty: settings.difficulty, player: settings.player, enemy: settings.enemy, chef: settings.chefs[settings.player], enemyChef: gegner(), big: settings.big, ...wuerfeln(settings, Math.random) } });
  const raum = () => nav.go({ s: 'raum', sitzung: eroeffne({ seed: r.seed!, difficulty: 'normal', duell: true, player: settings.player, chef: settings.chefs[settings.player], big: settings.big, ...wuerfeln(settings, Math.random) }) });
  return screen(nav, r.duell ? 'Raum einrichten' : 'Gefecht', 'skirmish', [
    h('div', { class: 'skir' },
      h('section', { class: 'block sk-o' }, h('div', { class: 'heer' }, ich, own, lead), r.duell ? null : h('div', { class: 'heer' }, er, foe, rival)),
      h('section', { class: 'block sk-m' }, sky, h('div', { class: 'sk-z' }, mapSize(() => make()), r.duell ? null : difficulty(() => {}))),
      h('section', { class: 'block sk-p' }, h('div', { class: 'prev' }, cv), h('div', { class: 'sk-k' }, key, good), land,
        h('div', { class: 'seed' }, h('label', { class: 'lab', for: 'kartennummer' }, 'Kartennummer'), num,
          h('button', { type: 'button', class: 'btn', click: () => { r.seed = roll(); num.value = String(r.seed); make(); } }, sicon('wuerfel'), h('span', {}, 'Neue Karte')))),
      more,
      h('p', { class: 'soft sk-h' }, r.duell ? 'Es gewinnt, wer alle Gebäude des anderen zerstört. Dein Mitspieler wählt sein Volk selbst, es muss ein anderes sein als deines.' : 'Du gewinnst, wenn alle Gebäude des Gegners zerstört sind. Auf „Leicht“ liegt viel Salz auf der Karte, auf „Schwer“ wenig.'))],
  [said, h('button', { type: 'button', class: 'btn', click: () => nav.go({ s: 'tech', faction: settings.player, chef: settings.chefs[settings.player] }) }, sicon('baum'), h('span', {}, 'Technikbaum')),
    h('button', { type: 'button', class: 'btn', 'data-alles': '', click: rollAll }, sicon('wuerfel'), h('span', {}, 'Alles würfeln')),
    h('button', { type: 'button', class: 'btn prime big', click: r.duell ? raum : start }, icon('play'), h('span', {}, r.duell ? 'Raum öffnen' : 'Gefecht starten'))]);
}
