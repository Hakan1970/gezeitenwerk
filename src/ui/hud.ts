import { AUFSAETZE, aufsaetzeVon, JETS, isJet, SEATS, AUSBAU, BUILDINGS, ROHSTOFFE, WETTER, BUILD_ORDER, FACTIONS, POWERS, RANKS, TECHS, TECH_COST, TECH_IDS, TECH_TIME, UNITS, defOf, isSuper, isUnitKind, techStep, isSonderbau } from '../shared/data';
import type { Werk } from '../shared/data';
import type { AufsatzId, BuildingKind, Entity, Kind, ObjectiveState, PowerId, TechId, UnitKind, Vec2, Wreck } from '../shared/types';
import { LANE, LANE_HALF } from '../shared/superwaffen';
import { builder, type Controller } from './controller';
import { attr, clamp, cls, css, h, mmss, reducedMotion, show, txt, vibrate } from './dom';
import { foto } from './kartenbild';
import { RAENGE } from '../shared/vorteile';
import { createGeneral } from './general';
import { icon, kindIcon, powerIcon, techIcon, type IconName } from './icons';
import { POWER_KEYS } from './nation';
import { befehle, kartenTitel, type Befehl } from './optionen';
import { sicon } from './screen-icons';
import { rohstoffIcon, stuermt, umweltName, wetterIcon, zeitIcon } from './umwelt';

import { gegner, ich, schein } from '../shared/seite';
import { stromlos } from '../shared/strom';
const AUFSATZ_BILD: Record<AufsatzId, Parameters<typeof icon>[0]> = { flakkranz: 'flak', scharten: 'bunker', signalhorn: 'ton', geschuetzkorb: 'ziel', panzerwanne: 'schildwache', flickdrohne: 'werkstatt', schussdrohne: 'hornisse' };
export interface HudHooks { pause(): void; jump(p: Vec2): void }
const num = (n: number): string => Math.floor(n).toLocaleString('de-DE');
const LAST: Record<NonNullable<Entity['last']>, string> = { luefter: 'beladen mit einem Lüfter', verwundete: 'an Bord sind Verwundete', geld: 'beladen mit Lohngeldern' }, LASTNAME: typeof LAST = { luefter: 'Förderlaster mit Lüfter', verwundete: 'Verwundetenwagen', geld: 'Geldtransporter' };
const STATE: Record<Entity['state'], string> = { idle: 'Wartet', move: 'Unterwegs', attack: 'Greift an', harvest: 'Baut Salz ab', return: 'Bringt Salz', build: 'Baut', repair: 'Repariert', capture: 'Übernimmt ein Ziel', enter: 'Steigt ein', salvage: 'Birgt ein Wrack' };
const flight = (e: Entity): string => {
  const max = JETS[e.kind] ?? 0, way = e.state === 'attack' ? 'Fliegt an' : e.state === 'return' ? 'Kehrt heim' : 'Unterwegs';
  // Das Frachtflugzeug schießt nicht: es holt Salz oder bringt Trupps
  if (!max) return e.alt <= 0 ? 'Steht bereit' : e.state === 'harvest' ? 'Holt Salz' : e.state === 'return' && e.cargo > 0 ? `Bringt ${Math.floor(e.cargo)} Salz` : e.state === 'return' ? 'Kehrt heim' : e.aboard ? 'Bringt Trupps ans Ziel' : 'Unterwegs';
  return `${e.alt > 0 ? way : e.ammo < max ? 'Lädt nach' : 'Startbereit'}, ${e.ammo} von ${max} ${e.kind === 'abfang' ? 'Salven' : 'Raketen'}`;
};
/** Tasten je Kartenreihe. Jede steht für genau eine Karte und gilt, solange diese Karte zu sehen ist. K fehlt mit Absicht, es öffnet immer das Fenster des Kommandanten. */
const UNIT_KEYS = [['KeyQ', 'Comma'], ['KeyW', 'KeyE', 'KeyR', 'KeyT', 'Semicolon', 'BracketRight'], ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'Equal', 'Backslash'], ['KeyP', 'BracketLeft']], BUILD_KEYS = ['KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyH', 'KeyJ', 'KeyL', 'Quote', 'Slash'];
/** Ausweichtasten für Karten, die in ihrer Reihe keine mehr abbekommen; zuletzt die Funktionstasten, die der Browser nicht selbst braucht */
const MORE_KEYS = ['Digit0', 'IntlBackslash', 'Backquote', 'F2', 'F4', 'F8', 'F9'];
/** Aufschrift der Taste; ohne Auskunft des Browsers gilt die deutsche Tastatur */
const CAPS = new Map<string, string>([['KeyY', 'Z'], ['KeyZ', 'Y'], ['Comma', ','], ['BracketLeft', 'Ü'], ['BracketRight', '+'], ['Semicolon', 'Ö'], ['Quote', 'Ä'], ['Slash', '-'], ['Period', 'Punkt'], ['Backslash', '#'], ['Minus', 'ß'], ['Equal', '´'], ['Digit0', '0'], ['IntlBackslash', '<'], ['Backquote', '^'], ['F2', 'F2'], ['F4', 'F4'], ['F8', 'F8'], ['F9', 'F9']]);
void (navigator as { keyboard?: { getLayoutMap?(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.()
  .then(m => { for (const c of [...UNIT_KEYS.flat(), ...BUILD_KEYS, ...MORE_KEYS, ...POWER_KEYS.map(p => p[0]), 'Minus']) { const v = m.get(c); if (v && v !== '.') CAPS.set(c, v.toLocaleUpperCase('de-DE')); } }).catch(() => { /* bleibt deutsch */ });
/** erlaubte Trennstellen, damit lange Namen auf schmalen Karten umbrechen */
const soft = (s: string): string => s.replace(/([a-zäöüß]{2})(kraftwerk|zentrale|zentrum|schützen|haubitze|panzer|laster|karren|drohne|trupp|wagen|fahrzeug|teure|werk|turm|befestigung|geschütze|geschosse|panzerung|betrieb|rechner|werkstatt|verträge|vertrag|fernrohre|westen|lader|radar|öfen|strom|wehr|drill|gebaut|schrauber|schmiede|eingang|flugzeug|flieger|geschütz|klärungs|hof|schar|makler|meister|kontor|schacht|station|krähe|satzung)/g, '$1\u00AD$2').replace(/([a-zäöüß]{2})(hub|platz)/g, '$1\u00AD$2');
const HOLD = 450, FRESH = 8000, QUEUE = 5;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** kurzer Hüpfer, wenn eine Zahl steigt */
const bump = (el: HTMLElement): void => { if (!calm.matches) el.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2, .8, .3, 1)' }); };
const noFocus = (e: Event) => e.preventDefault(); // Mausklick soll Leertaste nicht kapern

/** Inhalt eines Tooltips; why = Grund, warum es gerade nicht geht */
interface Tip { t: string; key?: string; d?: string; rows?: [string, string][]; why?: string }

function btn(name: IconName | SVGSVGElement, label: string, f: () => void, cl = ''): HTMLButtonElement {
  return h('button', { type: 'button', class: `tool ${cl}`, click: f, mousedown: noFocus }, typeof name === 'string' ? icon(name) : name, h('span', {}, label));
}
function mini(name: IconName, label: string, f: () => void, cl = ''): HTMLButtonElement {
  return h('button', { type: 'button', class: `mini ${cl}`, 'aria-label': label, click: f, mousedown: noFocus }, icon(name));
}

/** Spalten für n Gebäudekarten in höchstens zwei Reihen */
const columns = (n: number): number => (n === 4 ? 2 : n > 6 ? 4 : clamp(n, 1, 3));
/** Karte für Forschung oder Ausbau, frischt sich selbst auf */
interface Extra { el: HTMLButtonElement; set(): void }
interface Card { kind: Kind; el: HTMLButtonElement; set(why: string, count: number, progress: number, key: string): void }

export function createHud(ctl: Controller, mapEl: HTMLElement, hooks: HudHooks) {
  const wide = matchMedia('(min-width: 1000px) and (min-height: 600px)');
  const root = ctl.ctx.root, st = ctl.state, me = st.players[ich], volk = st.factions[ich], pic = (k: Kind, cl = ''): HTMLElement => foto(volk, k, cl);
  // Alle Arten kennen: Missionen reichen Einheiten nach, eroberte Gebäude bringen fremde mit
  const universe: UnitKind[] = [...ctl.roster(), ...(Object.keys(UNITS) as UnitKind[]).filter(k => !ctl.roster().includes(k))];
  /** Hubschrauber und Flugzeuge stehen in ihrer eigenen Reihe; die Spähdrohne startet vom Fahrzeugwerk und bleibt dort */
  const flies = (k: Kind): boolean => isUnitKind(k) && UNITS[k].armor === 'luft' && UNITS[k].from !== 'fabrik';
  // Manche Einheit kommt je nach Kommandant aus einem anderen Gebäude: es zählt das eigene
  const homes = new Map(universe.map(k => [k, [UNITS[k].from, ...(UNITS[k].auch ?? [])].find(b => ctl.mayBuild(b)) ?? UNITS[k].from]));
  const fam = (f: Werk, air = false): { from: Werk; kinds: UnitKind[] } => ({ from: f, kinds: universe.filter(k => homes.get(k) === f && flies(k) === air) });
  const ROWS: { from: Werk; kinds: UnitKind[] }[][] = [[fam('kommando'), fam('salzwerk'), fam('geschuetz'), fam('schmiede')], [fam('fabrik')], [fam('kaserne')], [fam('flugplatz', true), fam('hubplatz', true), fam('schmiede', true)]];
  const flying = (e: Entity): boolean => isJet(e.kind);
  const UNIT_KINDS = ROWS.flat().flatMap(f => f.kinds);
  /** Eine Mission kann Einheiten nachreichen, darum zählt immer der aktuelle Stand */
  function codeOf(k: Kind): string {
    if (isSonderbau(k)) return 'Minus';
    const now = ctl.roster(), rows: Kind[][] = [...ROWS.map(r => r.flatMap(f => f.kinds).filter(x => now.includes(x))), BUILD_ORDER.filter(b => ctl.mayBuild(b) && !isSonderbau(b))];
    const keys = [...UNIT_KEYS, BUILD_KEYS], i = rows.findIndex(r => r.includes(k)), at = i < 0 ? -1 : rows[i]!.indexOf(k);
    return keys[i]?.[at] ?? MORE_KEYS[rows.flatMap((r, j) => r.slice(keys[j]!.length)).indexOf(k)] ?? '';
  }
  root.style.setProperty('--own', FACTIONS[st.factions[ich]].color);
  root.style.setProperty('--foe', FACTIONS[st.factions[gegner]].color);

  // ---- Tooltip ---------------------------------------------------------------
  const tKey = h('kbd'), tName = h('b'), tRows = h('dl'), tText = h('p'), tWhy = h('p', { class: 'why' });
  const tipEl = h('div', { class: 'tip panel', role: 'tooltip', hidden: true }, h('div', { class: 'tip-h' }, tName, tKey), tRows, tText, tWhy);
  let tipFor: { el: HTMLElement; get: () => Tip } | null = null, tipTimer = 0, tipRows = '';
  function fillTip(): void {
    if (!tipFor) return;
    const c = tipFor.get(), rows = c.rows ?? [], s = rows.map(r => r.join()).join(';');
    txt(tName, c.t); txt(tKey, c.key ?? ''); show(tKey, !!c.key && !ctl.touch);
    if (s !== tipRows) { tipRows = s; tRows.replaceChildren(...rows.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))); }
    show(tRows, rows.length > 0); txt(tText, c.d ?? ''); show(tText, !!c.d); txt(tWhy, c.why ?? ''); show(tWhy, !!c.why);
  }
  function hideTip(): void { clearTimeout(tipTimer); if (tipFor) { tipFor = null; show(tipEl, false); } }
  function showTip(el: HTMLElement, get: () => Tip): void {
    clearTimeout(tipTimer); tipFor = { el, get }; fillTip(); show(tipEl, true);
    // einmalig messen, dann bleibt der Kasten stehen
    const r = el.getBoundingClientRect(), w = tipEl.offsetWidth, t = tipEl.offsetHeight, over = el.closest('.leiste') && !el.closest('.map') ? Math.min(r.top, leiste.getBoundingClientRect().top + (wide.matches ? 0 : Math.max(0, r.top - leiste.getBoundingClientRect().top))) : r.top;
    const roof = 6;
    let x = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8), y = over - t - 10;
    if (y < roof) {
      const box = el.closest('.sheet, .sel')?.getBoundingClientRect() ?? r;
      if (box.left - w - 10 >= 8) { x = box.left - w - 10; y = clamp(r.top, roof, innerHeight - t - 8); } // quer: neben den Block
      else y = r.bottom + t + 16 < innerHeight ? r.bottom + 10 : Math.max(6, over - t - 10);
    }
    css(tipEl, 'transform', `translate(${Math.round(x)}px,${Math.round(y)}px)`);
  }
  // Ein Knopf, der unter der ruhenden Maus erscheint (etwa beim Start der Partie), zeigt noch keinen Kasten
  let mausBewegt = false;
  const bewegt = (e: PointerEvent) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) mausBewegt = true; };
  addEventListener('pointermove', bewegt, true);
  /** Maus: beim Überfahren. Tastatur: bei Fokus. Finger: langes Drücken, der Klick danach zählt nicht. */
  function tip<T extends HTMLElement>(el: T, get: () => Tip, touch = false): T {
    let held = false;
    const quiet = (e: PointerEvent) => e.pointerType === 'mouse';
    let wartet = false;
    const zeige = (e: PointerEvent) => { if (!quiet(e) || ctl.touch) return; if (!mausBewegt) { wartet = true; return; } wartet = false; clearTimeout(tipTimer); tipTimer = window.setTimeout(() => showTip(el, get), tipFor ? 0 : 220); };
    el.addEventListener('pointerenter', zeige);
    el.addEventListener('pointermove', e => { if (wartet) zeige(e); });
    el.addEventListener('pointerleave', e => { if (quiet(e)) hideTip(); });
    el.addEventListener('focus', () => { if (!ctl.touch && el.matches(':focus-visible')) showTip(el, get); });
    el.addEventListener('blur', hideTip);
    if (touch) {
      el.addEventListener('pointerdown', e => { held = false; if (!quiet(e)) { clearTimeout(tipTimer); tipTimer = window.setTimeout(() => { held = true; vibrate(12); showTip(el, get); }, HOLD); } });
      el.addEventListener('contextmenu', e => e.preventDefault());
      el.addEventListener('click', e => { if (held) { held = false; e.stopImmediatePropagation(); } }, true);
    }
    return el;
  }
  // Jeder neue Druck schließt den Kasten. Nach dem Loslassen bleibt er noch kurz zum Lesen stehen, egal wo der Finger endet.
  const outside = (e: PointerEvent) => { if (tipFor && (e.pointerType !== 'mouse' || !tipFor.el.contains(e.target as Node))) hideTip(); };
  const released = (e: PointerEvent) => { if (e.pointerType === 'mouse') return; clearTimeout(tipTimer); if (tipFor) tipTimer = window.setTimeout(hideTip, 2200); };
  addEventListener('pointerdown', outside, true);
  for (const n of ['pointerup', 'pointercancel'] as const) addEventListener(n, released, true);
  for (const n of ['blur', 'resize'] as const) addEventListener(n, hideTip);

  // ---- Karten ----------------------------------------------------------------
  const cam = ctl.cam;
  const cap = (c: string): string => (c ? CAPS.get(c) ?? c.slice(3) : ''), keyOf = (k: Kind): string => cap(codeOf(k));
  function card(kind: Kind, f: () => void, why: () => string): Card {
    let cost = ctl.cost(kind);
    const d = defOf(kind), power = isUnitKind(kind) ? 0 : BUILDINGS[kind].power, w = d.weapon, rep = isUnitKind(kind) ? UNITS[kind].repair : undefined;
    const badge = h('span', { class: 'badge', hidden: true }), bar = h('i', { class: 'fill' }), key = h('kbd');
    const needIc = h('span', { class: 'need-i' }), needT = h('span', { class: 'need-t' }), need = h('span', { class: 'need', hidden: true }, sicon('schloss'), needIc, needT);
    const sum = h('span', {}, num(cost)), price = h('span', { class: 'cost' }, icon('salz'), sum, power ? h('span', { class: `pw ${power > 0 ? 'plus' : ''}` }, icon('strom'), power > 0 ? `+${power}` : `−${-power}`) : null);
    let needs: Kind | null | undefined, had = 0;
    const el = h('button', { type: 'button', class: 'card', 'data-kind': kind, mousedown: noFocus, 'aria-label': `${d.name}, ${cost} Salz, ${d.time} Sekunden. ${d.info}` },
      pic(kind), bar,
      h('span', { class: 'card-t' }, h('b', {}, kind === 'kommando' ? 'Zentrale' : soft(d.name)),
        price, need),
      key, badge);
    const rows: [string, string][] = [['Dauer', `${d.time} s`]];
    if (power) rows.push(['Strom', power > 0 ? `+${power}` : `−${-power}`]);
    rows.push(['Leben', num(d.hp)]);
    if (w) rows.push(['Schaden', String(w.damage)], ['Reichweite', `${w.range} m`], ['Gegen Luftziele', !w.air ? 'nein' : w.air < 1 ? 'schwach' : w.air > 1 ? 'stark' : 'ja']);
    if (JETS[kind]) rows.push(['Schüsse je Flug', String(JETS[kind])]);
    if (rep) rows.push(['Reparatur', `${rep.rate} je s`]);
    if (isUnitKind(kind) && UNITS[kind].mark) rows.push(['Markiert', `${UNITS[kind].mark} m`]);
    if (!isUnitKind(kind) && BUILDINGS[kind].stoer) rows.push(['Störfeld', `${BUILDINGS[kind].stoer} m`]);
    if (SEATS[kind]) rows.push(['Platz für', `${SEATS[kind]} ${SEATS[kind] === 1 ? 'Trupp' : 'Trupps'}`]);
    if (isUnitKind(kind) && UNITS[kind].jam) rows.push(['Störfeld', `${UNITS[kind].jam} m`]);
    tip(el, () => ({ t: d.name, key: keyOf(kind), d: d.info, rows: [['Kosten', `${num(cost)} Salz`], ...rows], why: why() }), true);
    el.addEventListener('click', f);
    return { kind, el, set(no, count, progress, k) {
      const now = ctl.cost(kind); // gehaltenes Erz senkt Preise mitten in der Partie
      if (now !== cost) { cost = now; txt(sum, num(cost)); attr(el, 'aria-label', `${d.name}, ${cost} Salz, ${d.time} Sekunden. ${d.info}`); }
      const lock = ctl.lock(kind), poor = !lock.why && me.salt < cost;
      cls(el, 'poor', poor); cls(el, 'locked', !!no && !poor); cls(el, 'barred', !!lock.why); show(price, !lock.why); show(need, !!lock.why);
      if (lock.why && needs !== lock.need) { needs = lock.need; needIc.replaceChildren(needs ? icon(kindIcon(needs)) : ''); txt(needT, needs ? defOf(needs).name : 'Gesperrt'); } attr(el, 'aria-disabled', String(!!no));
      cls(el, 'busy', progress > 0); css(bar, 'transform', `scaleX(${progress.toFixed(3)})`);
      show(badge, count > 0); if (count) txt(badge, count); txt(key, k);
      if (count > had) bump(badge);
      had = count; show(key, !!k);
    } };
  }

  /** Forschungskarte im Lagezentrum: nächste Stufe eines Zweigs */
  function research(t: TechId): Extra {
    const d = TECHS[t], vol = st.factions[ich], bar = h('i', { class: 'fill' }), name = h('b'), cost = h('span', { class: 'cost' }), pips = h('span', { class: 'pips' }, ...[1, 2, 3, 4].map(() => h('i')));
    const el = h('button', { type: 'button', class: 'card tech-c', 'data-tech': t, mousedown: noFocus, click: () => ctl.research(t) },
      bar, icon(techIcon(t)), pips, h('span', { class: 'card-t' }, h('span', { class: 'tech-n' }, d.name), name, cost));
    let was = '';
    tip(el, () => {
      const n = me.tech[t], run = me.research?.tech === t, next = n < 4 ? techStep(t, n + 1, vol) : null;
      const rows = [1, 2, 3, 4].map((i): [string, string] => [`Stufe ${i}${i <= n ? ' ✓' : ''}`, techStep(t, i, vol).name]);
      if (next) rows.push(['Kosten', `${num(TECH_COST[n]!)} Salz`], ['Dauer', `${TECH_TIME[n]} s`]);
      return { t: next ? next.name : d.name, d: next ? `${next.info} ${d.info}` : d.info, rows, why: run ? 'Wird erforscht. Noch einmal drücken bricht ab, das Salz kommt zurück.' : ctl.whyNotResearch(t) };
    }, true);
    return { el, set() {
      const n = me.tech[t], run = me.research?.tech === t, why = run ? '' : ctl.whyNotResearch(t), full = n >= 4, step = full ? null : techStep(t, n + 1, vol), s = `${n}${run}`;
      if (s !== was) {
        was = s; txt(name, step ? soft(step.name) : 'Voll ausgebaut'); cost.replaceChildren(...(run ? ['Abbrechen'] : step ? [icon('salz'), num(TECH_COST[n]!)] : []));
        [...pips.children].forEach((p, i) => { cls(p as HTMLElement, 'an', i < n); cls(p as HTMLElement, 'lauf', run && i === n); });
      }
      const poor = !run && !full && me.salt < TECH_COST[n]! && !me.research;
      cls(el, 'poor', poor); cls(el, 'locked', !!why && !poor && !full); cls(el, 'full', full); attr(el, 'aria-disabled', String(!!why));
      css(bar, 'transform', `scaleX(${(run ? me.research!.progress : 0).toFixed(3)})`);
      attr(el, 'aria-label', `${d.name}, Stufe ${n} von 4. ${step ? `Nächste Stufe: ${step.name}, ${TECH_COST[n]} Salz. ${step.info}` : 'Voll ausgebaut.'}${run ? ' Wird erforscht, drücken bricht ab.' : why ? ` ${why}` : ''}`);
    } };
  }

  /** Ausbaukarte eines Gebäudes, siehe AUSBAU */
  function extend(ids: number[], kind: BuildingKind): Extra {
    const d = AUSBAU[kind]!, bar = h('i', { class: 'fill' }), cost = h('span', { class: 'cost' }),
      all = () => ids.map(id => st.entities.get(id)).filter((e): e is Entity => !!e), open = () => all().filter(e => e.ausbau === null).length,
      // Gruppe: offen, solange eines fehlt, sonst zählt das am wenigsten weit gediehene
      at = (): number | null => (open() ? null : Math.min(1, ...all().map(e => e.ausbau!)));
    const why = (): string => { const a = at(); return a === 1 ? 'Schon ausgebaut.' : a !== null ? '' : me.salt < d.cost ? `Es fehlen ${Math.ceil(d.cost - me.salt)} Salz.` : ''; };
    const el = h('button', { type: 'button', class: 'card tech-c', 'data-ausbau': kind, mousedown: noFocus, click: () => ctl.extend(ids) },
      bar, icon(d.power ? 'strom' : 'ziel'), h('span', { class: 'card-t' }, h('span', { class: 'tech-n' }, d.kurz), h('b', {}, soft(d.name)), cost));
    let was = '';
    tip(el, () => { const a = at(); return { t: d.name, d: d.info, rows: [['Kosten', `${num(d.cost)} Salz${ids.length > 1 ? ' je Gebäude' : ''}`], ['Dauer', `${d.time} s`]], why: a !== null && a < 1 ? 'Wird eingebaut. Noch einmal drücken bricht ab, das Salz kommt zurück.' : why() }; }, true);
    return { el, set() {
      const a = at(), run = a !== null && a < 1, no = why(), n = Math.max(open(), 1), s = a === null ? `offen${n}` : run ? 'lauf' : 'fertig';
      if (s !== was) { was = s; cost.replaceChildren(...(run ? ['Abbrechen'] : [icon('salz'), num(d.cost * n)])); }
      cls(el, 'full', a === 1); cls(el, 'poor', a === null && !!no); attr(el, 'aria-disabled', String(!!no));
      css(bar, 'transform', `scaleX(${(run ? a : 0).toFixed(3)})`);
      attr(el, 'aria-label', `${d.name}, ${d.cost} Salz. ${d.info}${run ? ' Wird eingebaut, drücken bricht ab.' : no ? ` ${no}` : ''}`);
    } };
  }

  /** Karte eines Aufsatzes für ein einzelnes Fahrzeug, siehe AUFSATZ */
  function montage(id: number, a: AufsatzId): Extra {
    const d = AUFSAETZE[a], bar = h('i', { class: 'fill' }), cost = h('span', { class: 'cost' }), e = (): Entity | undefined => st.entities.get(id);
    const why = (): string => { const u = e(); return u?.aufsatz === a ? (u.montage >= 1 ? 'Schon montiert.' : '') : u?.aufsatz ? 'Ein Fahrzeug trägt nur einen Aufsatz.' : me.salt < d.cost ? `Es fehlen ${Math.ceil(d.cost - me.salt)} Salz.` : ''; };
    const el = h('button', { type: 'button', class: 'card tech-c', 'data-aufsatz': a, mousedown: noFocus, click: () => ctl.montiere(id, a) },
      bar, icon(AUFSATZ_BILD[a]), h('span', { class: 'card-t' }, h('span', { class: 'tech-n' }, d.kurz), h('b', {}, soft(d.name)), cost));
    let was = '';
    tip(el, () => { const u = e(), run = u?.aufsatz === a && u.montage < 1; return { t: d.name, d: d.info, rows: [['Kosten', `${num(d.cost)} Salz`], ['Dauer', `${d.time} s`]], why: run ? 'Wird montiert. Noch einmal drücken bricht ab, das Salz kommt zurück.' : why() }; }, true);
    return { el, set() {
      const u = e(), hier = u?.aufsatz === a, run = hier && u.montage < 1, no = why(), s = run ? 'lauf' : 'offen';
      if (s !== was) { was = s; cost.replaceChildren(...(run ? ['Abbrechen'] : [icon('salz'), num(d.cost)])); }
      cls(el, 'full', !!hier && !run); cls(el, 'locked', !!u?.aufsatz && !hier); cls(el, 'poor', !u?.aufsatz && !!no); attr(el, 'aria-disabled', String(!!no));
      css(bar, 'transform', `scaleX(${(run ? u.montage : 0).toFixed(3)})`);
      attr(el, 'aria-label', `${d.name}, ${d.cost} Salz. ${d.info}${run ? ' Wird montiert, drücken bricht ab.' : no ? ` ${no}` : ''}`);
    } };
  }

  // ---- Oben ------------------------------------------------------------------
  const salt = h('b'), delta = h('i', { class: 'delta', 'aria-hidden': 'true' }), power = h('b'), rest = h('b', { class: 'rest' }), units = h('b');
  /** Strombalken: Grün, Gelb und Rot liegen fest, die Füllung zeigt den Verbrauch, der Strich die Erzeugung */
  const gauge = h('span', { class: 'balken' }, h('i', { class: 'voll' }), h('i', { class: 'strich' }));
  const saltChip = tip(h('div', { class: 'chip salt', role: 'img' }, icon('salz'), salt, delta), () => ({ t: 'Salz', d: 'Bezahlt Gebäude und Einheiten.', rows: [['Gefördert', num(me.stats.mined)]] }), true);
  const powerChip = tip(h('div', { class: 'chip strom', role: 'meter', 'aria-valuemin': '0' }, icon('strom'), gauge, power, rest), () => ({ t: 'Strom', d: 'Grün: genug Strom. Gelb: fast ausgelastet. Rot: zu wenig, Gebäude mit Blitz arbeiten nicht richtig.', rows: [['Verbrauch', String(me.powerUsed)], ['Erzeugung', String(me.powerMade)], [me.powerMade < me.powerUsed ? 'Es fehlen' : 'Frei', String(Math.abs(me.powerMade - me.powerUsed))]], why: me.powerUsed <= me.powerMade ? '' : stromlos(st, ich) ? 'Zu wenig: Produktion und Forschung halb so schnell, Verteidigung aus.' : 'Zu wenig: Der Grubenstrom hält Türme und Fertigung am Laufen, nur die Superwaffe steht.' }), true);
  const unitChip = tip(h('div', { class: 'chip trupp', role: 'img' }, icon('trupp'), units), () => ({ t: 'Einheiten', d: `Höchstens ${me.unitCap} zur gleichen Zeit.` }), true);
  const res = h('div', { class: 'res panel', role: 'group', 'aria-label': 'Vorräte' }, saltChip, powerChip, unitChip);
  const speedTag = h('span', { class: 'speed', hidden: true });
  const bMap = btn('karte', 'Karte', () => bigMap(!big), 'bmap');
  const bPause = tip(btn('pause', 'Pause', hooks.pause), () => ({ t: 'Pause', key: 'Esc' }));
  attr(bMap, 'aria-label', 'Karte groß'); attr(bPause, 'aria-label', 'Pause');
  const general = createGeneral(ctl), bGeneral = tip(btn(sicon('orden'), 'General', () => general.toggle(), 'general-b'), () => ({ t: 'Kommandant', key: 'K', d: me.rang ? `Rang ${me.rang}: ${RAENGE[me.rang - 1]}. ${me.punkte ? `${me.punkte} ${me.punkte === 1 ? 'Generalspunkt' : 'Generalspunkte'} frei.` : 'Generalspunkte, Forschung und Fähigkeiten.'}` : 'Forschung und Fähigkeiten deines Kommandanten auf einen Blick.' }));
  const gBadge = h('span', { class: 'badge', hidden: true }); bGeneral.append(gBadge);
  attr(bGeneral, 'aria-label', 'Kommandant');
  const sys = h('div', { class: 'sys' }, bGeneral, bMap, bPause, speedTag);
  // Umwelt: Tageszeit und Wetter, daneben die gehaltenen Rohstoffpunkte. Ohne beides bleibt der Streifen weg.
  const U = st.umwelt, art = st.points[0]?.art, held = h('b'), storm = U.wetter !== 'klar' ? icon(wetterIcon(U.wetter), 'um-s') : null;
  const bSky = h('button', { type: 'button', class: 'um', mousedown: noFocus }, icon(zeitIcon(U.tageszeit)), storm);
  const skyTip = (): Tip => ({ t: umweltName(U), d: storm ? `${WETTER[U.wetter].info}${stuermt(U) ? ' Gerade sehen alle weniger weit.' : ' Gerade ist die Sicht frei.'}` : 'Klarer Himmel, die Sicht bleibt frei.' });
  tip(bSky, skyTip, true);
  bSky.addEventListener('click', () => { if (ctl.touch) { showTip(bSky, skyTip); tipTimer = window.setTimeout(hideTip, 4000); } });
  const bPoint = art ? tip(h('button', { type: 'button', class: 'um', mousedown: noFocus, click: () => ctl.nextPoint() }, icon(rohstoffIcon(art)), held), () => ({ t: `${ROHSTOFFE[art].name}: ${mine()} von ${st.points.length}`, d: `${ROHSTOFFE[art].info} Jeder gehaltene Punkt zählt. ${ctl.touch ? 'Antippen' : 'Klicken'} springt zum nächsten.` }), true) : null;
  if (bPoint) css(bPoint, '--art', ROHSTOFFE[art!].farbe);
  const mine = (): number => st.points.filter(p => ctl.owner(p) === ich).length;
  const env = h('div', { class: 'umw panel', role: 'group', 'aria-label': 'Wetter und Rohstoffe', hidden: !art && !ctl.ctx.opts.tageszeit }, bSky, bPoint);
  attr(root, 'data-umw', env.hidden ? 'aus' : 'an');
  let had = -1;
  function paintEnv(): void {
    if (env.hidden) return;
    cls(bSky, 'an', stuermt(U)); attr(bSky, 'aria-label', `${umweltName(U)}. ${storm ? `${WETTER[U.wetter].name}, ${stuermt(U) ? 'gerade dicht' : 'gerade klar'}` : 'Klar'}.`);
    if (!bPoint) return;
    const n = mine(); txt(held, `${n}/${st.points.length}`); cls(bPoint, 'an', n > 0); attr(bPoint, 'aria-label', `${ROHSTOFFE[art!].name}: ${n} von ${st.points.length} Punkten. Zum nächsten springen.`);
    if (had >= 0 && n > had) bump(bPoint); had = n;
  }
  paintEnv();
  const toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
  const notes = h('div', { class: 'notes' });

  // ---- Unten -----------------------------------------------------------------
  const idleBadge = h('span', { class: 'badge', hidden: true });
  const bArmy = tip(btn('armee', 'Armee', () => ctl.army(), 'army'), () => ({ t: 'Armee', d: 'Wählt alle Kampftruppen. Noch einmal springt hin.' }));
  const bIdle = tip(btn('laster', 'Laster', () => ctl.nextIdle()), () => ({ t: UNITS.laster.name, d: 'Springt zum nächsten ohne Arbeit.', rows: [['Ohne Arbeit', String(ctl.idleHarvesters().length)]] }));
  const crewBadge = h('span', { class: 'badge', hidden: true });
  const bCrew = tip(btn(kindIcon('bauwagen'), 'Baufahrzeug', () => ctl.nextBuilder(), 'crew'), () => ({ t: UNITS.bauwagen.name, key: 'D', d: 'Springt zum nächsten ohne Arbeit und zeigt, was es bauen kann.', rows: [['Ohne Arbeit', String(ctl.freeBuilders().length)], ['Insgesamt', String(ctl.builders().length)]] }));
  bCrew.append(crewBadge);
  const bHome = tip(btn('basis', 'Basis', () => { ctl.ctx.sound.ui('click'); ctl.home(); }), () => ({ t: 'Basis', d: 'Springt zu deiner Basis, ohne Basis zu deiner Truppe.' }));
  bIdle.append(idleBadge);
  const dock = h('nav', { class: 'dock', 'aria-label': 'Schnellzugriff' }, bCrew, bIdle, bArmy, bHome);

  const buildCard = (k: BuildingKind): Card => card(k, () => { ctl.startPlacing(k); paint(); }, () => ctl.whyNotBuild(k));
  /** Gebäudekarte auffrischen: Fortschritt des am weitesten gediehenen Baus dieser Art */
  function setBuild(c: Card): void {
    const k = c.kind as BuildingKind; let pr = 0;
    for (const e of st.entities.values()) if (e.side === ich && e.kind === k && e.progress < 1) pr = Math.max(pr, e.progress);
    c.set(ctl.whyNotBuild(k), 0, pr, ctl.touch ? '' : keyOf(k)); cls(c.el, 'on', ctl.view.ghost?.kind === k);
  }
  /** Karten der Auswahl: am PC in einem eigenen Feld in der Mitte, sonst direkt in der Auswahl */
  const sheetH = h('h3'), sheetC = h('div', { class: 'cards' }), sheetEl = h('section', { class: 'sheet panel', hidden: true }, sheetH, sheetC);

  const sel = h('section', { class: 'sel panel', 'aria-label': 'Auswahl', hidden: true });
  const pName = h('b'), pWhy = h('span');
  const pOk = btn('ok', 'Hier bauen', () => ctl.confirmPlacing(), 'main');
  const pTurn = tip(btn(sicon('drehen'), 'Drehen', () => ctl.turn(1), 'turn'), () => ({ t: 'Drehen', key: 'R', d: ctl.touch ? 'Geht auch, wenn du lange auf das Gebäude drückst.' : 'Geht auch mit dem Mausrad.' }));
  const pActs = h('div', { class: 'acts' }, btn('zu', 'Abbrechen', () => ctl.cancelPlacing(), 'stop'), pTurn, pOk);
  const place = h('section', { class: 'place panel', hidden: true, 'aria-label': 'Bauplatz' }, h('div', { class: 'place-t' }, pName, pWhy), pActs);

  // ---- Gruppen ---------------------------------------------------------------
  const groupEls = Array.from({ length: 9 }, (_, i) => {
    const n = i + 1, pic = h('span', { class: 'gi' }), count = h('em');
    let timer = 0, held = false;
    const stop = () => { clearTimeout(timer); cls(el, 'holding', false); };
    const el = h('button', { type: 'button', class: 'group panel', hidden: true, mousedown: noFocus, contextmenu: noFocus,
      pointerdown: (e: PointerEvent) => {
        held = false; if (e.button) return;
        cls(el, 'holding', true);
        timer = window.setTimeout(() => { held = true; stop(); hideTip(); ctl.setGroup(n); vibrate(30); }, HOLD);
      },
      pointerup: stop, pointercancel: stop, pointerleave: stop,
      click: () => { if (held) held = false; else ctl.recall(n); } }, h('b', {}, String(n)), pic, count);
    tip(el, () => ({ t: `Gruppe ${n}`, key: String(n), d: `Klick wählt, Doppelklick springt hin. Umschalt+${n} speichert die Auswahl.` }));
    return { n, el, pic, count, kind: '' };
  });
  const groups = h('div', { class: 'groups', role: 'group', 'aria-label': 'Gruppen' }, ...groupEls.map(g => g.el));
  function paintGroups(w: boolean): void {
    let any = false;
    for (const g of groupEls) {
      const l = ctl.group(g.n), on = l.length > 0 && l.length === ctl.selected.size && l.every(e => ctl.selected.has(e.id));
      const vis = (w && l.length > 0) || (g.n <= 3 && (ctl.touch || l.length > 0));
      show(g.el, vis); any ||= vis;
      if (!vis) continue;
      cls(g.el, 'empty', !l.length); cls(g.el, 'on', on); txt(g.count, l.length || '');
      attr(g.el, 'aria-label', l.length ? `Gruppe ${g.n}, ${l.length} Einheiten` : `Gruppe ${g.n}, leer. Lange drücken speichert die Auswahl.`);
      const tally = new Map<Kind, number>();
      for (const e of l) tally.set(e.kind, (tally.get(e.kind) ?? 0) + 1);
      const kind = ([...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'leer') as Kind | 'leer';
      if (kind !== g.kind) { g.kind = kind; g.pic.replaceChildren(kind === 'leer' ? '' : pic(kind)); }
    }
    show(groups, any);
  }

  // ---- Kommandofähigkeiten -----------------------------------------------------
  const powerEl = (id: PowerId, i: number) => {
    const d = POWERS[id], left = h('b', { class: 'power-n' }), key = h('kbd', {}, cap(POWER_KEYS[i]![0]));
    const el = h('button', { type: 'button', class: 'power panel', 'data-power': id, mousedown: noFocus, click: () => { ctl.usePower(id); paint(); } },
      h('span', { class: 'power-r' }, icon(powerIcon(id)), left), h('span', { class: 'power-t' }, h('span', { class: 'power-w' }, d.name), h('span', { class: 'cost' }, ...(isSuper(id) ? ['Super'] : d.cost ? [icon('salz'), num(d.cost)] : ['Frei']))), key, sicon('schloss', 'power-l')); cls(el, 'super', isSuper(id));
    const rows: [string, string][] = isSuper(id) ? [['Ladezeit', `${d.cooldown} s`]] : [['Kosten', d.cost ? `${num(d.cost)} Salz` : 'keine'], ['Pause', `${d.cooldown} s`]];
    if (id === 'steinschlag') rows.push(['Bahn', `${LANE * 2} m lang, ${Math.round(LANE_HALF * 2)} m breit`]); else if (d.r) rows.push(['Radius', `${d.r} m`]);
    if (d.seconds && d.r) rows.push(['Wirkt', `${d.seconds} s`]);
    tip(el, () => ({ t: d.name, key: cap(POWER_KEYS[i]![0]), d: d.info, rows, why: ctl.whyNotPower(id) }), true);
    return { id, el, left, key };
  };
  const powerEls = me.powers.slice(0, POWER_KEYS.length).map((p, i) => powerEl(p.id, i));
  const powers = h('div', { class: 'powers', role: 'group', 'aria-label': 'Kommandofähigkeiten' }, ...powerEls.map(p => p.el));
  let ready = new Set<PowerId>(powerEls.filter(p => !ctl.whyNotPower(p.id)).map(p => p.id));
  function paintPowers(w: boolean): void {
    const vis = !st.mission || ctl.mayBuild('lage') || ctl.standing('lage') === 'fertig' || me.powers.some(p => !p.locked);
    show(powers, vis && powerEls.length > 0 && (w || !(ctl.placing && ctl.touch)));
    if (!vis) return;
    // Generalspunkte schalten im Lauf der Partie weitere frei
    for (let i = powerEls.length; i < Math.min(me.powers.length, POWER_KEYS.length); i++) { const n = powerEl(me.powers[i]!.id, i); powerEls.push(n); powers.append(n.el); }
    const now = new Set<PowerId>();
    for (const p of powerEls) {
      const s = ctl.power(p.id); if (!s) continue;
      // Die Superwaffe bekommt ihren Knopf erst mit dem Bauwerk
      if (isSuper(p.id)) { show(p.el, !s.locked); cls(p.el, 'halt', !!s.paused); }
      const why = ctl.whyNotPower(p.id), wait = !s.locked && s.ready > 0, open = !s.locked && !wait;
      if (open) now.add(p.id);
      cls(p.el, 'locked', s.locked); cls(p.el, 'wait', wait); cls(p.el, 'poor', open && !!why); cls(p.el, 'open', !why);
      attr(p.el, 'aria-disabled', String(!!why)); attr(p.el, 'aria-pressed', String(ctl.aiming === p.id)); attr(p.el, 'aria-label', `${POWERS[p.id].name}${isSuper(p.id) ? '' : `, ${ctl.powerCost(p.id)} Salz`}. ${why || 'Bereit.'}`);
      css(p.el, '--p', s.locked ? '0' : (1 - clamp(s.ready / (s.span ?? POWERS[p.id].cooldown), 0, 1)).toFixed(3));
      show(p.left, wait); if (wait) txt(p.left, isSuper(p.id) ? mmss(s.ready) : Math.ceil(s.ready)); show(p.key, !ctl.touch); txt(p.key, cap(POWER_KEYS[powerEls.indexOf(p)]![0]));
      if (open && !ready.has(p.id)) toast(`Bereit: ${POWERS[p.id].name}.`);
    }
    ready = now;
  }

  // ---- Superwaffe des Gegners: Countdown, danach die Zeit bis zum Einschlag ---------
  const foeSuper = st.players[gegner].powers.find(p => isSuper(p.id)), foeText = h('span'), foeTime = h('b');
  const foeEl = h('button', { type: 'button', class: 'panel foe-super', hidden: true, mousedown: noFocus, click: () => { const at = foeSpot(); if (at) hooks.jump(at); } }, foeSuper ? icon(powerIcon(foeSuper.id)) : null, foeText, foeTime);
  const strikeNow = () => st.zones.find(z => z.side === gegner && z.strike && st.time < z.from);
  function foeSpot(): Vec2 | null {
    const z = strikeNow(); if (z) return { x: z.x, z: z.z };
    const kind = foeSuper && POWERS[foeSuper.id].site;
    for (const e of st.entities.values()) if (e.side === gegner && e.kind === kind) return { x: e.x, z: e.z };
    return null;
  }
  tip(foeEl, () => ({ t: foeSuper ? POWERS[foeSuper.id].name : '', d: foeSuper ? `${POWERS[foeSuper.id].info} Gegenmittel: ${POWERS[foeSuper.id].counter}` : '' }));
  function paintFoe(): void {
    const z = strikeNow(), on = !!foeSuper && (!foeSuper.locked || !!z); show(foeEl, on); if (!on) return;
    const left = z ? z.from - st.time : foeSuper!.ready, name = POWERS[foeSuper!.id].name;
    txt(foeText, z ? 'Einschlag' : foeSuper!.paused ? `${name} steht` : name); txt(foeTime, !z && left <= 0 ? 'bereit' : mmss(left));
    cls(foeEl, 'hot', !!z || (!foeSuper!.paused && left <= 60)); cls(foeEl, 'halt', !z && !!foeSuper!.paused);
    attr(foeEl, 'aria-label', `Superwaffe des Gegners: ${name}, ${z ? `Einschlag in ${mmss(left)}` : foeSuper!.paused ? 'Countdown steht' : left <= 0 ? 'bereit' : `bereit in ${mmss(left)}`}. Springt hin.`);
  }

  // ---- Große Karte -----------------------------------------------------------
  let big = false;
  const veil = h('div', { class: 'veil', hidden: true, click: () => bigMap(false) });
  const bShut = mini('zu', 'Karte schließen', () => bigMap(false), 'panel map-x');
  mapEl.prepend(bShut); show(bShut, false);
  function bigMap(on: boolean): void {
    if (big === on) return;
    big = on; ctl.ctx.sound.ui(on ? 'open' : 'close'); cls(mapEl, 'big', on); show(veil, on); show(bShut, on); attr(bMap, 'aria-expanded', String(on));
  }
  mapEl.addEventListener('sprung', () => bigMap(false));
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && (big || general.offen)) { e.stopImmediatePropagation(); e.preventDefault(); bigMap(false); general.toggle(false); } };
  addEventListener('keydown', onKey, true);

  // ---- Richtungspfeile zu Missionszielen ---------------------------------------
  const marks = h('div', { class: 'marks' });
  const markEls = new Map<string, { el: HTMLButtonElement; rot: HTMLElement; o: ObjectiveState }>();
  const blocks = (): DOMRect[] => [leiste, big ? mapEl : leiste, groups, ...notes.children, ...toasts.children].map(e => e.getBoundingClientRect()).filter(r => r.width > 0);
  /** Läuft vor allen Schreibzugriffen, damit das Messen kein Layout erzwingt */
  function paintMarks(): void {
    const list = st.mission?.objectives.filter(o => o.marker && o.status === 'offen') ?? [];
    for (const [id, m] of markEls) if (!list.some(o => o.id === id)) { m.el.remove(); markEls.delete(id); }
    if (!list.length) return;
    const R = 24, E = 10 + R, W = innerWidth, H = innerHeight, sx = W / 2, sy = (H - cam.inset) / 2;
    const taken = blocks(), hit = (x: number, y: number, r: number) => taken.some(b => x + r > b.left && x - r < b.right && y + r > b.top && y - r < b.bottom);
    for (const o of list) {
      const at = o.marker!, p = ctl.project({ x: at.x, z: at.z, radius: 1 });
      let m = markEls.get(o.id);
      if (!m) {
        const rot = h('span', { class: 'mark-p' }, icon('weiser'));
        const el = h('button', { type: 'button', class: 'mark', hidden: true, mousedown: noFocus, click: () => { const g = markEls.get(o.id)?.o.marker; if (g) { ctl.ctx.sound.ui('click'); hooks.jump(g); } } }, rot, icon('ziel'));
        m = { el, rot, o }; markEls.set(o.id, m); marks.append(el);
        const own = m; tip(el, () => ({ t: 'Missionsziel', d: own.o.text }));
      }
      m.o = o; attr(m.el, 'aria-label', `Zum Ziel: ${o.text}`); cls(m.el, 'opt', o.optional);
      const inView = p.visible && p.x > R && p.x < W - R && p.y > R && p.y < H - R && !hit(p.x, p.y, 4);
      let pos: Vec2 | null = null;
      const d = cam.toward(at, sx, sy);
      if (!inView && !big) {
        let t = Math.min(d.x ? ((d.x > 0 ? W - E : E) - sx) / d.x : Infinity, d.z ? ((d.z > 0 ? H - E : E) - sy) / d.z : Infinity);
        const rim = t;
        for (; t > rim * 0.7; t -= 8) { const x = sx + d.x * t, y = sy + d.z * t; if (!hit(x, y, R + 6)) { pos = { x, z: y }; break; } }
      }
      // Strahl am Rand zugestellt: freie Stelle nehmen, die am weitesten in Zielrichtung liegt
      if (!inView && !big && !pos) {
        let best = -Infinity;
        for (let y = E; y <= H - E; y += 16) for (let x = E; x <= W - E; x += 16) {
          const dx = x - sx, dy = y - sy, v = dx * d.x + dy * d.z - Math.abs(dx * d.z - dy * d.x);
          if (v > best && !hit(x, y, R + 6)) { best = v; pos = { x, z: y }; }
        }
      }
      show(m.el, !!pos);
      if (!pos) continue;
      css(m.el, 'transform', `translate(${Math.round(pos.x - R)}px,${Math.round(pos.z - R)}px)`);
      css(m.rot, 'transform', `rotate(${Math.round((Math.atan2(d.x, -d.z) * 180) / Math.PI)}deg)`);
      taken.push(new DOMRect(pos.x - R, pos.z - R, R * 2, R * 2));
    }
  }

  // ---- Baustellen -------------------------------------------------------
  /** Schilder über geplanten Bauplätzen und über Baustellen, an denen niemand arbeitet. Sie fangen keine Klicks ab. */
  const signs = h('div', { class: 'signs', 'aria-hidden': 'true' });
  const signEls = new Map<string, { el: HTMLElement; at: { x: number; z: number; radius: number }; dach?: Entity }>();
  let plans: ReturnType<Controller['planned']> = [];
  let resting = new Set<number>();
  const calm = new Map<number, number>(); // seit wann ein Bau ruht, für die Meldung
  function sites(): void {
    const l = ctl.resting(), now = st.time;
    resting = new Set(l.map(e => e.id));
    for (const id of calm.keys()) if (!resting.has(id)) calm.delete(id);
    for (const e of l) {
      const t = calm.get(e.id);
      if (t === undefined) calm.set(e.id, now);
      else if (t >= 0 && now - t > 2) { calm.set(e.id, -1); toast(`Der Bau ruht: ${defOf(e.kind).name}.`, 'warn', e); }
    }
    plans = ctl.planned();
    const want = new Map<string, () => { el: HTMLElement; at: { x: number; z: number; radius: number }; dach?: Entity }>();
    for (const e of l) want.set(`r${e.id}`, () => ({ el: h('div', { class: 'sign' }, icon('bauen'), h('span', {}, 'Bau ruht')), at: e }));
    for (const p of plans) want.set(`p${p.x}:${p.z}`, () => ({ el: h('div', { class: 'sign plan' }, icon(p.kind ? kindIcon(p.kind) : 'bauen'), h('span', {}, 'Geplant')), at: { x: p.x, z: p.z, radius: 1 } }));
    // Blitz über jedem Gebäude, das der Strommangel bremst oder abschaltet
    if (me.powerUsed > me.powerMade) {
      const bremst = stromlos(st, ich);
      for (const e of st.entities.values()) if (e.side === ich && e.isBuilding && e.progress >= 1 && !isUnitKind(e.kind) && (BUILDINGS[e.kind].power < 0 || e.kind === 'kommando' && e.queue.length > 0) && (bremst || isSonderbau(e.kind)))
        want.set(`s${e.id}`, () => ({ el: h('div', { class: 'blitz' }, icon('strom')), at: e, dach: e }));
    }
    for (const [k, s] of signEls) if (!want.has(k)) { s.el.remove(); signEls.delete(k); }
    for (const [k, make] of want) if (!signEls.has(k)) { const s = make(); signEls.set(k, s); signs.append(s.el); }
  }
  /** jedes Bild, damit die Schilder an der Baustelle kleben */
  function track(): void {
    for (const { el, at, dach } of signEls.values()) {
      if (dach) {
        // Über dem Dach; ragt es oben aus dem Bild, bleibt der Blitz am Rand sichtbar
        const d = ctl.dach(dach), fuss = ctl.project(at), on = fuss.visible && d.x > -20 && d.x < innerWidth + 20 && fuss.y > 0 && d.y < innerHeight - cam.inset;
        show(el, on); if (on) css(el, 'transform', `translate(${Math.round(d.x)}px,${Math.round(Math.max(d.y - 8, 44))}px) translate(-50%,-100%)`);
        continue;
      }
      const p = ctl.project(at), on = p.visible && p.x > -60 && p.x < innerWidth + 60 && p.y > -40 && p.y < innerHeight + 40;
      show(el, on); if (on) css(el, 'transform', `translate(${Math.round(p.x)}px,${Math.round(p.y - p.r * 0.7)}px) translate(-50%,-100%)`);
    }
  }
  // ---- Wracks -------------------------------------------------------------------
  const wName = h('b'), wText = h('span'), wreckEl = h('div', { class: 'wreck-t panel', role: 'tooltip', hidden: true }, icon('salz'), h('div', {}, wName, wText));
  let wreckTimer = 0;
  function wreck(w: Wreck | null, x: number, y: number): void {
    clearTimeout(wreckTimer); show(wreckEl, !!w); if (!w) return;
    txt(wName, w.flicken ? `${defOf(w.kind).name}, beschädigt` : `Wrack, ${num(w.salt)} Salz`);
    if (w.flicken) txt(wText, ctl.units().some(e => UNITS[e.kind as UnitKind].repair) ? `${ctl.touch ? 'Antippen' : 'Rechtsklick'}, und er fährt wieder.` : 'Pioniere bekommen ihn wieder flott.');
    else txt(wText, ctl.units().some(e => UNITS[e.kind as UnitKind].repair) ? `${ctl.touch ? 'Antippen' : 'Rechtsklick'} birgt das Wrack.` : `${defOf(w.kind).name}. Pioniere können es bergen.`);
    const W = wreckEl.offsetWidth, H = wreckEl.offsetHeight;
    css(wreckEl, 'transform', `translate(${Math.round(clamp(x - W / 2, 8, innerWidth - W - 8))}px,${Math.round(y - H - 26 < 60 ? y + 26 : y - H - 26)}px)`);
    if (ctl.touch) wreckTimer = window.setTimeout(() => show(wreckEl, false), 2600);
  }

  const hintEls: Record<string, HTMLElement[]> = { idle: [bIdle], army: [bArmy], crew: [bCrew] };
  // Gebäudekarten stehen beim Baufahrzeug, der Knopf führt dorthin
  for (const k of BUILD_ORDER) hintEls[k] = [bCrew];
  let selCards: Card[] = [];
  let hinted: string | null = null;
  /** Knopf zum Abwählen; steht der Hinweis des Lehrers hinter einer Auswahl, führt der Weg darüber */
  let zuEl: HTMLElement | null = null, verdeckt = false;

  if (powerEls.length) hintEls['power'] = [powerEls[0]!.el];
  notes.append(foeEl);
  /** Die eine Leiste am unteren Rand: Karte, Schnellzugriff, Vorräte, Karten und Auswahl sitzen alle darin (leiste.css) */
  const leiste = h('section', { class: 'leiste', 'aria-label': 'Kommandoleiste' }, h('i', { class: 'raster', 'aria-hidden': 'true' }), groups, mapEl, h('div', { class: 'tools' }, dock, sys), res, env, powers, sheetEl, sel, place);
  const all = [signs, marks, notes, toasts, general.el, veil, leiste, tipEl, wreckEl];

  // ---- Auswahlfeld ---------------------------------------------------------
  let sig = '-';
  let live: () => void = () => {};
  function hpBar(): { el: HTMLElement; set(f: number): void } {
    const f = h('i'), el = h('span', { class: 'hp' }, f);
    return { el, set(v) { css(f, 'transform', `scaleX(${clamp(v, 0, 1).toFixed(3)})`); cls(el, 'mid', v < 0.6 && v >= 0.3); cls(el, 'low', v < 0.3); } };
  }
  /** was die gewählten Gebäude zusammen ausbilden können */
  const offers = (): UnitKind[] => { const s = new Set(ctl.buildings().filter(b => b.progress >= 1).flatMap(b => ctl.trainables(b))); return UNIT_KINDS.filter(k => s.has(k)); };
  function selection(w: boolean): void {
    const l = ctl.list(), us = l.filter(e => e.side === ich && !e.isBuilding), one = l.length === 1 ? l[0]! : ctl.building();
    const kinds = UNIT_KINDS.filter(k => us.some(e => e.kind === k));
    const makes = ctl.crew().length ? BUILD_ORDER.filter(k => ctl.mayBuild(k)) : [], cmds = befehle(ctl);
    const s = !l.length ? '' : (one ? `1:${l.map(e => e.id).join('+')}:${one.side}:${one.progress >= 1}:${one.isBuilding ? offers().join() : ''}` : kinds.join()) + makes.join() + w + cmds.map(c => c.id).join();
    if (s !== sig) { sig = s; hideTip(); build(one, kinds, makes, cmds, w); }
    const free = !ctl.placing;
    show(sel, (w || !!s) && free); show(sheetEl, w && sheetC.childElementCount > 0 && free);
    live();
  }
  function build(one: Entity | null, kinds: UnitKind[], makes: BuildingKind[], cmds: Befehl[], w: boolean): void {
    live = () => {}; selCards = []; sheetC.replaceChildren();
    const enemy = one?.side === gegner, building = !!one?.isBuilding;
    cls(sel, 'lab', false); cls(sel, 'enemy', enemy && one?.look !== 0); cls(sel, 'bld', (building && !enemy) || makes.length > 0); cls(sel, 'none', !one && !kinds.length);
    if (!one && !kinds.length) {
      sel.replaceChildren(...(w ? [h('p', { class: 'sub' }, 'Nichts gewählt.'), h('p', { class: 'sub' }, 'Linksklick wählt, Ziehen wählt mehrere. Rechtsklick befiehlt.')] : []));
      return;
    }
    const close = (zuEl = mini('zu', 'Abwählen', () => ctl.clear()));
    const keys = cmds.map(c => ({ c, el: tip(btn(c.icon, c.label, () => c.run(ctl, ctl.building()), `do-${c.id}`), () => ({ t: c.title ?? c.label, key: c.key, d: typeof c.info === 'string' ? c.info : c.info(ctl), why: c.why?.(ctl) }), true) }));
    const acts = h('div', { class: 'acts' }, ...keys.map(k => k.el));
    const modes = () => { for (const { c, el } of keys) { if (c.on) attr(el, 'aria-pressed', String(c.on(ctl))); if (c.why) attr(el, 'aria-disabled', String(!!c.why(ctl))); } };
    const shut = () => acts.append(close); // immer ganz rechts, damit der Daumen es blind findet
    /** Karten einsetzen: am PC ins mittlere Feld, sonst liefert es die Reihe für die Auswahl */
    const deck = (cards: { el: HTMLElement }[], b: Entity | null, cols = columns(cards.length), cl = ''): HTMLElement[] => {
      if (!cards.length) return [];
      if (w) { txt(sheetH, kartenTitel(b)); attr(sheetEl, 'aria-label', kartenTitel(b)); sheetC.replaceChildren(...cards.map(c => c.el)); sheetC.style.setProperty('--sp', String(cards.length > 7 ? Math.ceil(cards.length / 2) : cards.length)); attr(sheetC, 'data-reihen', cards.length > 7 ? '2' : '1'); return []; }
      return [h('div', { class: `cards ${cl}`, style: `--cols:${cols};--sp:${cards.length > 6 ? Math.ceil(cards.length / 2) : cards.length}`, role: 'group', 'aria-label': kartenTitel(b) }, ...cards.map(c => c.el))];
    };
    const plans = makes.map(buildCard);

    if (one) {
      const team = building && !enemy ? ctl.buildings().map(e => e.id) : [one.id], many = team.length > 1, crew = () => team.map(id => st.entities.get(id)).filter((e): e is Entity => !!e);
      const d = defOf(enemy ? schein(one).kind : one.kind), hp = hpBar(), sub = h('span', { class: 'sub' }), nums = h('span', { class: 'nums' });
      const info = h('div', { class: 'who' }, foto(one.tracht ?? st.factions[one.look ?? one.side], enemy ? schein(one).kind : one.kind), h('div', {}, h('div', { class: 'who-h' }, h('b', {}, many ? `${team.length} × ${d.name}` : one.last ? LASTNAME[one.last] : d.name), nums), hp.el, sub));
      const prod = !enemy && building && one.progress >= 1 ? offers() : [];
      if (building && !enemy && one.kind !== 'haus' && (one.kind !== 'kommando' || one.progress < 1)) acts.append(sell(team, one.kind));
      const lab = one.kind === 'lage' && !enemy && one.progress >= 1 && ctl.mayBuild('lage') ? TECH_IDS.filter(t => t !== 'spezial' || !st.mission).map(research) : building && !enemy && one.progress >= 1 && AUSBAU[one.kind as BuildingKind] ? [extend(team, one.kind as BuildingKind)] : !building && !enemy && !st.mission ? aufsaetzeVon(one.kind, st.factions[ich]).map(a => montage(one.id, a)) : [];
      cls(sel, 'lab', !w && lab.length > 1);
      shut();
      selCards = plans.length ? plans : prod.map(k => card(k, () => ctl.train(k, team), () => ctl.whyNotTrain(k, team)));
      const q = h('div', { class: 'queue', role: 'group', 'aria-label': 'Warteschlange' });
      /** Aufträge aller gewählten Gebäude, der Reihe nach wie sie fertig werden */
      const jobs = () => crew().flatMap(e => e.queue.map((j, i) => ({ ...j, i, id: e.id }))).sort((a, b) => a.i - b.i);
      const slots = prod.length ? Array.from({ length: QUEUE }, (_, i) => {
        const pic = h('span', { class: 'qi' }), fill = h('i', { class: 'fill' });
        const b = h('button', { type: 'button', class: 'slot', click: () => { const j = jobs()[i]; if (j && ctl.send({ type: 'cancelTrain', buildingId: j.id, index: j.i })) ctl.ctx.sound.ui('click'); }, mousedown: noFocus }, fill, pic, icon('zu', 'x'));
        const s = { b, pic, fill, k: '' };
        tip(b, () => ({ t: s.k ? `${UNITS[s.k as UnitKind].name} abbrechen` : 'Freier Platz', d: s.k ? 'Das Salz kommt zurück.' : many ? 'Neue Aufträge gehen an das Gebäude mit der kürzesten Warteschlange.' : 'Bis zu fünf Einheiten warten hier.' }));
        q.append(b); return s;
      }) : [];
      sel.replaceChildren(h('div', { class: 'sel-h' }, info, acts), ...(prod.length ? [q] : []), ...deck(selCards, building ? one : null, plans.length ? undefined : selCards.length > 5 ? Math.ceil(selCards.length / 2) : selCards.length), ...(selCards.length ? [] : deck(lab, one, undefined, lab.length > 1 ? 'lab-c' : 'one-c')));
      live = () => {
        const g = crew(), e = g[0]; if (!e) return;
        const list = jobs(), hpNow = g.reduce((s, x) => s + x.hp, 0), hpMax = g.reduce((s, x) => s + x.maxHp, 0);
        for (const c of lab) c.set();
        hp.set(hpNow / hpMax); txt(nums, `${num(Math.ceil(hpNow))} / ${num(hpMax)}`);
        txt(sub, e.seized > 0 ? `${e.side === ich ? `Der Gegner übernimmt dieses ${building ? 'Gebäude' : 'Fahrzeug'}` : 'Wird übernommen'}: ${Math.floor(e.seized * 100)} %` : e.jammed ? building ? 'Funk gestört. Waffe und Produktion stehen still.' : 'Lahmgelegt. Steht kurz still und kann nicht schießen.' : enemy ? `${FACTIONS[st.factions[e.look ?? 1]].name}${e.beute ? ', mit Pionieren übernehmen' : e.schutz ? ', hier wird nicht geschossen' : ''}` : building ? (e.progress < 1 ? (resting.has(e.id) ? `Der Bau ruht bei ${Math.floor(e.progress * 100)} %. Schicke ein Baufahrzeug hierher.` : e.progress > 0 ? `Im Bau, ${Math.floor(e.progress * 100)} %` : 'Das Baufahrzeug ist unterwegs.') : ctl.mode === 'rally' ? 'Wohin sollen neue Einheiten?' : e.kind === 'lage' && lab.length ? (me.research ? `Erforscht wird: ${techStep(me.research.tech, me.tech[me.research.tech] + 1, st.factions[ich]).name}, ${Math.floor(me.research.progress * 100)} %` : 'Bereit für die nächste Forschung.') : e.ausbau !== null && e.ausbau < 1 ? `Ausbau läuft, ${Math.floor(e.ausbau * 100)} %` : e.ausbau === 1 ? `Ausgebaut: ${AUSBAU[e.kind as BuildingKind]!.name}` : !prod.length ? defOf(e.kind).info : e.queue.length ? `In Arbeit: ${UNITS[e.queue[0]!.kind].name}` : 'Bereit')
          : ctl.mode === 'enter' ? 'Wo sollen die Trupps hinein?' : ctl.mode === 'repair' ? (g.some(x => UNITS[x.kind as UnitKind]?.repair) ? 'Ziel zum Reparieren, Übernehmen oder Arbeiten wählen' : g.some(x => x.kind === 'agentin') ? 'Welches Gebäude oder Fahrzeug übernehmen?' : 'Welches beschädigte Fahrzeug übernehmen?') : `${e.state === 'build' ? crewWork(e) : flying(e) ? flight(e) : e.state === 'idle' && e.kind === 'pioniere' && ctl.werkplatz(e) ? 'Arbeitet' : STATE[e.state]}${e.kind === 'laster' ? (e.last ? `, ${LAST[e.last]}` : `, ${Math.floor(e.cargo)} von ${UNITS.laster.capacity} Salz`) : ''}${e.hidden ? ', Getarnt' : ''}${e.maske ? ', Verkleidet' : ''}${e.eifer > 1 ? `, schießt ${Math.round((e.eifer - 1) * 100)} % schneller` : ''}${e.rank ? `, ${RANKS[e.rank]}` : ''}`);
        if (many && ctl.mode === 'normal') { const up = AUSBAU[e.kind as BuildingKind], n = g.filter(x => x.ausbau === 1).length; txt(sub, g.some(x => x.seized > 0) ? 'Der Gegner übernimmt eines dieser Gebäude.' : list.length ? `In Arbeit: ${list.length} ${list.length === 1 ? 'Einheit' : 'Einheiten'}` : up ? `${n} von ${g.length} ausgebaut` : 'Alle dieser Art gewählt'); }
        if (!enemy && e.kind === 'haus') txt(sub, `${e.aboard} von ${e.seats} Trupps im Haus`);
        else if (!enemy && !many && e.aboard) txt(sub, `${sub.textContent!.replace(/\.$/, '')}, ${e.aboard} von ${e.seats} Trupps ${building ? 'im Gebäude' : 'an Bord'}`);
        cls(sub, 'jam', e.jammed); cls(sub, 'cloak', e.hidden && !enemy);
        modes();
        for (const c of selCards) { if (!isUnitKind(c.kind)) { setBuild(c); continue; } const k = c.kind as UnitKind; c.set(ctl.whyNotTrain(k, team), list.filter(x => x.kind === k).length, clamp(Math.max(0, ...list.filter(x => x.i === 0 && x.kind === k).map(x => x.progress)), 0, 1), ctl.touch ? '' : keyOf(k)); }
        slots.forEach((sl, i) => {
          const it = list[i]; cls(sl.b, 'free', !it); attr(sl.b, 'aria-hidden', String(!it)); attr(sl.b, 'tabindex', it ? '0' : '-1');
          if (sl.k !== (it?.kind ?? '')) { sl.k = it?.kind ?? ''; sl.pic.replaceChildren(it ? pic(it.kind) : ''); attr(sl.b, 'aria-label', it ? `${UNITS[it.kind].name} abbrechen` : 'Freier Platz'); }
          css(sl.fill, 'transform', `scaleX(${clamp(it?.progress ?? 0, 0, 1).toFixed(3)})`);
        });
      };
      return;
    }
    shut();
    const chips = kinds.map(k => {
      const n = h('b'), hp = hpBar();
      const b = tip(h('button', { type: 'button', class: 'unit', 'data-kind': k, 'aria-label': `Nur ${UNITS[k].name} wählen`, click: () => ctl.select(ctl.units().filter(e => e.kind === k).map(e => e.id)), mousedown: noFocus }, pic(k), n, hp.el),
        () => { const c = ctl.units().filter(e => e.kind === k && e.hidden).length; return { t: UNITS[k].name, d: 'Klick wählt nur diese.', rows: c ? [['Getarnt', String(c)]] : [] }; });
      return { k, n, hp, b };
    });
    sel.replaceChildren(h('div', { class: 'sel-h' }, h('div', { class: 'units' }, ...chips.map(c => c.b)), acts), ...deck(plans, null));
    selCards = plans;
    live = () => {
      plans.forEach(setBuild);
      const us = ctl.units(); modes();
      for (const c of chips) { const a = us.filter(e => e.kind === c.k); cls(c.b, 'cloak', a.some(e => e.hidden)); txt(c.n, a.length); c.hp.set(a.reduce((s, e) => s + e.hp, 0) / Math.max(1, a.reduce((s, e) => s + e.maxHp, 0))); }
    };
  }
  /** Woran arbeitet dieses Baufahrzeug? */
  function crewWork(e: Entity): string {
    const t = e.targetId === null ? undefined : st.entities.get(e.targetId);
    if (!t) { const p = plans.find(o => !!e.goal && Math.hypot(o.x - e.goal.x, o.z - e.goal.z) < 1); return p?.kind ? `Fährt zum Bauplatz: ${defOf(p.kind).name}` : 'Fährt zum Bauplatz'; }
    return `${Math.hypot(e.x - t.x, e.z - t.z) < t.radius + 6 ? 'Baut' : 'Fährt zum Bauplatz'}: ${defOf(t.kind).name}`;
  }
  function sell(ids: number[], kind: Kind): HTMLButtonElement {
    let t = 0;
    const b: HTMLButtonElement = btn('verkaufen', 'Abriss', () => {
      if (t) { clearTimeout(t); t = 0; if (ids.filter(id => st.entities.has(id)).map(id => ctl.send({ type: 'sell', buildingId: id })).some(Boolean)) ctl.ctx.sound.ui('click'); return; }
      b.classList.add('armed'); b.lastElementChild!.textContent = ids.length > 1 ? `Alle ${ids.length}?` : 'Sicher?';
      t = window.setTimeout(() => { t = 0; b.classList.remove('armed'); b.lastElementChild!.textContent = 'Abriss'; }, 3000);
    });
    return tip(b, () => ({ t: 'Abriss', d: `Reißt ${ids.length > 1 ? `alle ${ids.length} gewählten Gebäude` : 'das Gebäude'} ab. Zum Bestätigen zweimal klicken.`, rows: [['Zurück', `${num(ctl.cost(kind) * 0.5 * ids.length)} Salz`]] }));
  }

  // ---- Mission: was ist überhaupt möglich ----------------------------------------
  const freshTill = new Map<Kind, number>();
  let known: Set<Kind> | null = null;
  function options(): { eco: boolean; grid: boolean; gather: boolean; crew: boolean } {
    const m = st.mission;
    if (!m) known = null;
    const now = new Set<Kind>(m ? [...m.allowed.buildings, ...m.allowed.units] : []);
    if (known) for (const k of now) if (!known.has(k)) freshTill.set(k, performance.now() + FRESH);
    if (m) known = now;
    if (!m) return { eco: true, grid: true, gather: true, crew: true };
    const build = BUILD_ORDER.some(k => ctl.mayBuild(k)), train = UNIT_KINDS.some(k => ctl.mayTrain(k));
    let works = false, wired = false, gatherer = ctl.mayTrain('laster'), crew = ctl.mayTrain('bauwagen');
    for (const e of st.entities.values()) if (e.side === ich) {
      if (e.kind === 'salzwerk') works = true;
      if (e.isBuilding && !isUnitKind(e.kind) && BUILDINGS[e.kind].power < 0) wired = true;
      if (e.kind === 'laster') gatherer = true;
      if (builder(e)) crew = true;
    }
    return { eco: build || train || works, grid: build || wired && me.powerMade > 0, gather: gatherer && (build || train || works), crew };
  }

  // ---- Zahlen ----------------------------------------------------------------
  let shown = me.salt, lastSalt = shown, lowPower = false, jammed = false;
  function numbers(): void {
    if (me.salt !== lastSalt) {
      const d = Math.round(me.salt - lastSalt); lastSalt = me.salt;
      if (d) { txt(delta, d > 0 ? `+${d}` : `−${-d}`); cls(delta, 'neg', d < 0); delta.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], 1500); }
    }
    const gap = me.salt - shown; shown = Math.abs(gap) < 2 || reducedMotion() ? me.salt : shown + gap * 0.45;
    txt(salt, num(shown)); attr(saltChip, 'aria-label', `Salz ${num(me.salt)}`);
    txt(power, `${me.powerUsed}/${me.powerMade}`); { const frei = me.powerMade - me.powerUsed, last = me.powerMade > 0 ? me.powerUsed / me.powerMade : me.powerUsed ? 2 : 0;
      txt(rest, frei < 0 ? `−${-frei}` : `+${frei}`); css(gauge, '--v', clamp(last * 0.75, 0, 1).toFixed(3)); attr(powerChip, 'data-lage', frei < 0 ? 'mangel' : last > 0.8 ? 'knapp' : 'gut'); attr(powerChip, 'aria-valuenow', String(me.powerUsed)); attr(powerChip, 'aria-valuemax', String(Math.max(me.powerMade, me.powerUsed, 1))); attr(powerChip, 'aria-label', `Strom: ${me.powerUsed} von ${me.powerMade} verbraucht${frei < 0 ? ', zu wenig Strom' : last > 0.8 ? ', fast ausgelastet' : ''}`); }
    txt(units, `${me.unitCount}/${me.unitCap}`); attr(unitChip, 'aria-label', `Einheiten: ${me.unitCount} von ${me.unitCap}`);
    const low = me.powerUsed > me.powerMade; cls(powerChip, 'low', low);
    if (low && !lowPower && ctl.mayBuild('kraftwerk')) ctl.notify(`Zu wenig Strom. Es fehlt: ${BUILDINGS.kraftwerk.name}.`, 'warn');
    lowPower = low;
    const jam = ctl.own(e => e.jammed && e.isBuilding);
    if (jam.length && !jammed) ctl.notify(`Funk gestört: ${defOf(jam[0]!.kind).name}${jam.length > 1 ? ' und weitere Gebäude' : ''}.`, 'warn', jam[0]);
    jammed = jam.length > 0;
  }

  const seenEl = (e: HTMLElement): boolean => { for (let x: HTMLElement | null = e; x && x !== root; x = x.parentElement) if (x.hidden) return false; return e.isConnected; };
  function paint(): void {
    const w = wide.matches, ghost = ctl.view.ghost, aiming = ctl.aiming, held = !!ctl.placing, o = options(), t = performance.now();
    show(saltChip, o.eco); show(powerChip, o.grid); show(bIdle, o.gather); show(bCrew, o.crew); show(bMap, !w && !st.mission?.ohneKarte);
    selection(w); paintGroups(w);
    show(place, held && (ctl.touch || w)); show(pOk, ctl.touch); show(pTurn, !!ghost);
    show(dock, w || !(held && ctl.touch)); txt(pOk.lastElementChild!, ghost ? 'Hier bauen' : 'Auslösen');
    paintPowers(w); paintFoe();
    if (ghost) {
      txt(pName, BUILDINGS[ghost.kind].name); cls(place, 'bad', !ghost.ok); attr(pOk, 'aria-disabled', String(!ghost.ok));
      txt(pWhy, !ghost.ok ? ctl.ghostReason : ctl.touch ? 'Platz frei. Ziehen verschiebt, langes Drücken dreht.' : 'Platz frei. Mausrad dreht, Linksklick baut hier, Rechtsklick bricht ab. Mit Umschalt setzt du mehrere.');
    }
    if (aiming) {
      const why = ctl.whyNotPower(aiming);
      txt(pName, POWERS[aiming].name); cls(place, 'bad', !!why); attr(pOk, 'aria-disabled', String(!!why));
      const haul = aiming === 'bergung' ? ctl.aimHaul() : null;
      txt(pWhy, why || (haul ? (haul.count ? `Im Kreis: ${haul.count === 1 ? 'ein Wrack' : `${haul.count} Wracks`}, ${num(haul.salt)} Salz.` : 'Im Kreis liegt kein Wrack.') + (ctl.touch ? ' Zum Verschieben ziehen.' : ' Linksklick löst aus.') : ctl.touch ? 'Ziehe den Kreis auf das Ziel.' : `${POWERS[aiming].info} Linksklick löst aus, Rechtsklick bricht ab.`));
    }
    attr(root, 'data-low', held && ctl.touch ? 'place' : ctl.building() || (!w && ctl.crew().length > 0 && selCards.length > 0) ? 'bld' : ctl.selected.size ? 'units' : 'leer');
    attr(root, 'data-bar', w ? 'an' : 'aus');
    // Hinweis des Lehrers: Karte markieren, sonst den Knopf, der dorthin führt
    const target = hinted ? [...selCards.filter(c => c.kind === hinted).map(c => c.el), ...(hintEls[hinted] ?? [])].find(e => seenEl(e) && e.checkVisibility()) ?? null : null;
    // Am Handy blendet die Auswahl den Schnellzugriff aus: dann zuerst abwählen
    verdeckt = !!hinted && !target && ctl.selected.size > 0 && !held && !!hintEls[hinted]?.some(seenEl);
    if (zuEl) cls(zuEl, 'hint', verdeckt);
    // Neu freigeschaltet: Karte hervorheben, solange sie verdeckt ist den Weg dorthin
    const fresh = new Set<HTMLElement>();
    for (const [k, till] of freshTill) {
      if (till < t) { freshTill.delete(k); continue; }
      for (const e of [...selCards.filter(c => c.kind === k).map(c => c.el), ...(hintEls[k] ?? [])]) if (seenEl(e)) { fresh.add(e); break; }
    }
    for (const e of [bIdle, bCrew, bArmy, ...powerEls.map(p => p.el), ...selCards.map(c => c.el)]) { cls(e, 'hint', e === target); cls(e, 'fresh', fresh.has(e) && e !== target); }
    if (tipFor) { if (seenEl(tipFor.el)) fillTip(); else hideTip(); }
  }

  // ---- Meldungen -------------------------------------------------------------
  const open = new Map<string, { el: HTMLElement; t: number }>();
  const drop = (text: string) => { const o = open.get(text); if (o) { clearTimeout(o.t); o.el.remove(); open.delete(text); } };
  function toast(text: string, kind: 'info' | 'warn' | 'alarm' = 'info', at?: Vec2): void {
    const life = Math.max(kind === 'info' ? 2800 : 4500, text.length * 55), old = open.get(text);
    if (old) { clearTimeout(old.t); old.t = window.setTimeout(() => drop(text), life); return; }
    const body = [kind === 'info' ? sicon('funk') : icon('alarm'), h('span', {}, text)];
    const el = at ? h('button', { type: 'button', class: `toast ${kind}`, click: () => { hooks.jump(at); drop(text); }, mousedown: noFocus }, ...body, h('em', {}, 'Hin'))
      : h('div', { class: `toast ${kind}` }, ...body);
    toasts.append(el);
    open.set(text, { el, t: window.setTimeout(() => drop(text), life) });
    const max = innerHeight < 500 || innerWidth < 500 ? 2 : 3;
    while (open.size > max) drop(open.keys().next().value!);
  }
  const onWide = () => { hideTip(); bigMap(false); paint(); };
  wide.addEventListener('change', onWide);
  // Höhe der Leiste: Die Kamera zentriert Sprünge auf das freie Feld darüber
  const ro = new ResizeObserver(l => { const hoch = l[0]!.borderBoxSize[0]?.blockSize ?? 0; cam.inset = hoch; root.style.setProperty('--leiste', `${Math.round(hoch)}px`); });
  ro.observe(leiste, { box: 'border-box' });

  return {
    els: all, notes,
    update() { paintMarks(); numbers(); paintEnv(); const idle = ctl.idleHarvesters().length; show(idleBadge, idle > 0); txt(idleBadge, idle); const free = ctl.freeBuilders().length; show(crewBadge, free > 0); txt(crewBadge, free); cls(bCrew, 'free', free > 0); sites(); general.update(); show(gBadge, me.punkte > 0); txt(gBadge, me.punkte); cls(bGeneral, 'punkte', me.punkte > 0); paint(); },
    track, wreck,
    paint, toast,
    /** markiert ein Bedienelement; true, wenn die Auswahl es gerade verdeckt */
    hint(id: string | null): boolean { hinted = id; return !!id && verdeckt; },
    /** Kommandantenfenster und große Karte schließen; false, wenn nichts offen war */
    zu(): boolean { if (!big && !general.offen) return false; bigMap(false); general.toggle(false); return true; },
    speed(v: number) { show(speedTag, v !== 1); txt(speedTag, `${String(v).replace('.', ',')}x`); },
    hotkey(code: string): boolean {
      const pi = POWER_KEYS.findIndex(p => p[0] === code);
      if (pi >= 0) { const p = powerEls[pi]; if (!p || p.el.hidden) return false; ctl.usePower(p.id); paint(); return true; }
      // Nur was die Auswahl gerade anbietet, hat auch eine Taste
      const c = selCards.find(x => codeOf(x.kind) === code);
      if (!c) { if (code !== 'KeyK') return false; general.toggle(); return true; }
      c.el.click();
      paint();
      return true;
    },
    dispose() {
      wide.removeEventListener('change', onWide); ro.disconnect(); hideTip();
      removeEventListener('pointermove', bewegt, true); removeEventListener('pointerdown', outside, true); for (const n of ['pointerup', 'pointercancel'] as const) removeEventListener(n, released, true);
      for (const n of ['blur', 'resize'] as const) removeEventListener(n, hideTip);
      removeEventListener('keydown', onKey, true); clearTimeout(wreckTimer);
      for (const k of [...open.keys()]) drop(k);
    },
  };
}
