import { JETS, isJet, SEATS, BUILDINGS, ROHSTOFFE, WETTER, BUILD_ORDER, FACTIONS, POWERS, RANKS, TECHS, TECH_COST, TECH_IDS, TECH_TIME, UNITS, defOf, isSuper, isUnitKind, techStep, isSonderbau } from '../shared/data';
import type { Werk } from '../shared/data';
import type { BuildingKind, Entity, Kind, ObjectiveState, PowerId, TechId, UnitKind, Vec2, Wreck } from '../shared/types';
import { LANE, LANE_HALF } from '../shared/superwaffen';
import { builder, type Controller } from './controller';
import { attr, clamp, cls, css, h, mmss, reducedMotion, show, txt, vibrate } from './dom';
import { icon, kindIcon, powerIcon, techIcon, type IconName } from './icons';
import { POWER_KEYS } from './nation';
import { sicon } from './screen-icons';
import { rohstoffIcon, stuermt, umweltName, wetterIcon, zeitIcon } from './umwelt';

export interface HudHooks { pause(): void; jump(p: Vec2): void }
type Tab = 'gebaeude' | 'trupps' | 'fahrzeuge' | 'luft';
const num = (n: number): string => Math.floor(n).toLocaleString('de-DE');
const STATE: Record<Entity['state'], string> = { idle: 'Wartet', move: 'Unterwegs', attack: 'Greift an', harvest: 'Baut Salz ab', return: 'Bringt Salz', build: 'Baut', repair: 'Repariert', capture: 'Übernimmt ein Gebäude', enter: 'Steigt ein', salvage: 'Birgt ein Wrack' };
const flight = (e: Entity): string => {
  const max = JETS[e.kind] ?? 0, way = e.state === 'attack' ? 'Fliegt an' : e.state === 'return' ? 'Kehrt heim' : 'Unterwegs';
  // Das Frachtflugzeug schießt nicht: es holt Salz oder bringt Trupps
  if (!max) return e.alt <= 0 ? 'Steht bereit' : e.state === 'harvest' ? 'Holt Salz' : e.state === 'return' && e.cargo > 0 ? `Bringt ${Math.floor(e.cargo)} Salz` : e.state === 'return' ? 'Kehrt heim' : e.aboard ? 'Bringt Trupps ans Ziel' : 'Unterwegs';
  return `${e.alt > 0 ? way : e.ammo < max ? 'Lädt nach' : 'Startbereit'}, ${e.ammo} von ${max} ${e.kind === 'abfang' ? 'Salven' : 'Raketen'}`;
};
/** Tasten je Kartenreihe. Sie liegen auf der Tastatur so wie die Karten im Baumenü, jede steht für genau eine Karte, egal welcher Reiter offen ist. */
const UNIT_KEYS = [['KeyQ', 'Comma'], ['KeyW', 'KeyE', 'KeyR', 'KeyT', 'Semicolon', 'BracketRight'], ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'Equal', 'Backslash'], ['KeyP', 'BracketLeft']], BUILD_KEYS = ['KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Quote', 'Slash'];
/** Ausweichtasten für Karten, die in ihrer Reihe keine mehr abbekommen; jedes Volk braucht höchstens drei */
const MORE_KEYS = ['Digit0', 'IntlBackslash', 'Backquote'];
/** Aufschrift der Taste; ohne Auskunft des Browsers gilt die deutsche Tastatur */
const CAPS = new Map<string, string>([['KeyY', 'Z'], ['KeyZ', 'Y'], ['Comma', ','], ['BracketLeft', 'Ü'], ['BracketRight', '+'], ['Semicolon', 'Ö'], ['Quote', 'Ä'], ['Slash', '-'], ['Period', 'Punkt'], ['Backslash', '#'], ['Minus', 'ß'], ['Equal', '´'], ['Digit0', '0'], ['IntlBackslash', '<'], ['Backquote', '^']]);
void (navigator as { keyboard?: { getLayoutMap?(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.()
  .then(m => { for (const c of [...UNIT_KEYS.flat(), ...BUILD_KEYS, ...MORE_KEYS, ...POWER_KEYS.map(p => p[0]), 'Minus']) { const v = m.get(c); if (v && v !== '.') CAPS.set(c, v.toLocaleUpperCase('de-DE')); } }).catch(() => { /* bleibt deutsch */ });
/** erlaubte Trennstellen, damit lange Namen auf schmalen Karten umbrechen */
const soft = (s: string): string => s.replace(/([a-zäöüß]{2})(kraftwerk|zentrale|zentrum|schützen|haubitze|panzer|laster|karren|drohne|trupp|wagen|fahrzeug|teure|werk|turm|befestigung|geschütze|geschosse|panzerung|betrieb|rechner|werkstatt|verträge|vertrag|fernrohre|westen|lader|radar|öfen|strom|wehr|drill|gebaut|schrauber|schmiede|eingang|flugzeug|flieger|geschütz|klärungs|hof)/g, '$1\u00AD$2').replace(/([a-zäöüß]{2})(hub|platz)/g, '$1\u00AD$2');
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
const columns = (n: number): number => (n === 4 ? 2 : n > 8 ? 5 : n > 6 ? 4 : clamp(n, 1, 3));
interface Research { el: HTMLButtonElement; set(): void }
interface Card { kind: Kind; el: HTMLButtonElement; set(why: string, count: number, progress: number, key: string): void }

export function createHud(ctl: Controller, mapEl: HTMLElement, hooks: HudHooks) {
  const wide = matchMedia('(min-width: 1000px) and (min-height: 600px)');
  const root = ctl.ctx.root, st = ctl.state, me = st.players[0];
  /** sheet: Baumenü am Handy offen. In der Kommandoleiste (wide) stehen die Karten immer da. */
  let sheet = false, tab: Tab = 'gebaeude';
  // Höchstens sechs Karten nebeneinander: Fahrzeuge füllen zwei Reihen, Trupps und Luftwaffe je eine, jede mit eigenem Reiter
  // Alle Karten anlegen: Missionen reichen Einheiten nach, eroberte Gebäude bringen fremde mit
  const universe: UnitKind[] = [...ctl.roster(), ...(Object.keys(UNITS) as UnitKind[]).filter(k => !ctl.roster().includes(k))];
  /** Hubschrauber und Flugzeuge haben ihren eigenen Reiter; die Spähdrohne startet vom Fahrzeugwerk und bleibt dort */
  const flies = (k: Kind): boolean => isUnitKind(k) && UNITS[k].armor === 'luft' && UNITS[k].from !== 'fabrik';
  // Manche Einheit kommt je nach Kommandant aus einem anderen Gebäude: es zählt das eigene
  const homes = new Map(universe.map(k => [k, [UNITS[k].from, ...(UNITS[k].auch ?? [])].find(b => ctl.mayBuild(b)) ?? UNITS[k].from]));
  const fam = (f: Werk, air = false): { from: Werk; kinds: UnitKind[] } => ({ from: f, kinds: universe.filter(k => homes.get(k) === f && flies(k) === air) });
  const ROWS: { from: Werk; kinds: UnitKind[] }[][] = [[fam('kommando'), fam('salzwerk'), fam('geschuetz'), fam('schmiede')], [fam('fabrik')], [fam('kaserne')], [fam('flugplatz', true), fam('hubplatz', true), fam('schmiede', true)]];
  const TABS: Tab[] = ['gebaeude', 'trupps', 'fahrzeuge', 'luft'], tabOf = (k: UnitKind): Tab => (flies(k) ? 'luft' : UNITS[k].from === 'kaserne' ? 'trupps' : 'fahrzeuge');
  const flying = (e: Entity): boolean => isJet(e.kind);
  const has = (t: Tab): boolean => ctl.roster().some(k => ctl.mayTrain(k) && tabOf(k) === t);
  const UNIT_KINDS = ROWS.flat().flatMap(f => f.kinds);
  /** Eine Mission kann Einheiten nachreichen, darum zählt immer der aktuelle Stand */
  function codeOf(k: Kind): string {
    if (isSonderbau(k)) return 'Minus';
    const now = ctl.roster(), rows: Kind[][] = [...ROWS.map(r => r.flatMap(f => f.kinds).filter(x => now.includes(x))), BUILD_ORDER.filter(b => ctl.mayBuild(b) && !isSonderbau(b))];
    const keys = [...UNIT_KEYS, BUILD_KEYS], i = rows.findIndex(r => r.includes(k)), at = i < 0 ? -1 : rows[i]!.indexOf(k);
    return keys[i]?.[at] ?? MORE_KEYS[rows.flatMap((r, j) => r.slice(keys[j]!.length)).indexOf(k)] ?? '';
  }
  root.style.setProperty('--own', FACTIONS[st.factions[0]].color);
  root.style.setProperty('--foe', FACTIONS[st.factions[1]].color);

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
    const r = el.getBoundingClientRect(), w = tipEl.offsetWidth, t = tipEl.offsetHeight, over = wide.matches ? (el.closest('.sheet, .sel')?.getBoundingClientRect().top ?? r.top) : r.top;
    const roof = r.top < 70 ? 6 : Math.max(res.getBoundingClientRect().bottom, bPause.getBoundingClientRect().bottom) + 6; // Vorräte bleiben lesbar
    let x = clamp(r.left + r.width / 2 - w / 2, 8, innerWidth - w - 8), y = over - t - 10;
    if (y < roof) {
      const box = el.closest('.sheet, .sel')?.getBoundingClientRect() ?? r;
      if (box.left - w - 10 >= 8) { x = box.left - w - 10; y = clamp(r.top, roof, innerHeight - t - 8); } // quer: neben den Block
      else y = r.bottom + t + 16 < innerHeight ? r.bottom + 10 : Math.max(6, over - t - 10);
    }
    css(tipEl, 'transform', `translate(${Math.round(x)}px,${Math.round(y)}px)`);
  }
  /** Maus: beim Überfahren. Tastatur: bei Fokus. Finger: langes Drücken, der Klick danach zählt nicht. */
  function tip<T extends HTMLElement>(el: T, get: () => Tip, touch = false): T {
    let held = false;
    const quiet = (e: PointerEvent) => e.pointerType === 'mouse';
    el.addEventListener('pointerenter', e => { if (quiet(e) && !ctl.touch) { clearTimeout(tipTimer); tipTimer = window.setTimeout(() => showTip(el, get), tipFor ? 0 : 220); } });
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
      bar, icon(kindIcon(kind)),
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
  function research(t: TechId): Research {
    const d = TECHS[t], vol = st.factions[0], bar = h('i', { class: 'fill' }), name = h('b'), cost = h('span', { class: 'cost' }), pips = h('span', { class: 'pips' }, ...[1, 2, 3, 4].map(() => h('i')));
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

  // ---- Oben ------------------------------------------------------------------
  const salt = h('b'), delta = h('i', { class: 'delta', 'aria-hidden': 'true' }), power = h('b'), units = h('b');
  const saltChip = tip(h('div', { class: 'chip salt', role: 'img' }, icon('salz'), salt, delta), () => ({ t: 'Salz', d: 'Bezahlt Gebäude und Einheiten.', rows: [['Gefördert', num(me.stats.mined)]] }));
  const powerChip = tip(h('div', { class: 'chip', role: 'img' }, icon('strom'), power), () => ({ t: 'Strom', d: 'Verbraucht und erzeugt.', rows: [['Verbrauch', String(me.powerUsed)], ['Erzeugung', String(me.powerMade)]], why: me.powerUsed > me.powerMade ? 'Zu wenig: Produktion halb so schnell, Verteidigung aus.' : '' }));
  const unitChip = tip(h('div', { class: 'chip', role: 'img' }, icon('trupp'), units), () => ({ t: 'Einheiten', d: `Höchstens ${me.unitCap} zur gleichen Zeit.` }));
  const res = h('div', { class: 'res panel', role: 'group', 'aria-label': 'Vorräte' }, saltChip, powerChip, unitChip);
  const speedTag = h('span', { class: 'speed', hidden: true });
  const bMap = mini('karte', 'Karte groß', () => bigMap(!big), 'panel bmap');
  const bPause = tip(mini('pause', 'Pause', hooks.pause, 'panel'), () => ({ t: 'Pause', key: 'Esc' }));
  const sys = h('div', { class: 'sys' }, bMap, bPause, speedTag);
  // Umwelt: Tageszeit und Wetter, daneben die gehaltenen Rohstoffpunkte. Ohne beides bleibt der Streifen weg.
  const U = st.umwelt, art = st.points[0]?.art, held = h('b'), storm = U.wetter !== 'klar' ? icon(wetterIcon(U.wetter), 'um-s') : null;
  const bSky = h('button', { type: 'button', class: 'um', mousedown: noFocus }, icon(zeitIcon(U.tageszeit)), storm);
  const skyTip = (): Tip => ({ t: umweltName(U), d: storm ? `${WETTER[U.wetter].info}${stuermt(U) ? ' Gerade sehen alle weniger weit.' : ' Gerade ist die Sicht frei.'}` : 'Klarer Himmel, die Sicht bleibt frei.' });
  tip(bSky, skyTip, true);
  bSky.addEventListener('click', () => { if (ctl.touch) { showTip(bSky, skyTip); tipTimer = window.setTimeout(hideTip, 4000); } });
  const bPoint = art ? tip(h('button', { type: 'button', class: 'um', mousedown: noFocus, click: () => ctl.nextPoint() }, icon(rohstoffIcon(art)), held), () => ({ t: `${ROHSTOFFE[art].name}: ${mine()} von ${st.points.length}`, d: `${ROHSTOFFE[art].info} Jeder gehaltene Punkt zählt. ${ctl.touch ? 'Antippen' : 'Klicken'} springt zum nächsten.` }), true) : null;
  if (bPoint) css(bPoint, '--art', ROHSTOFFE[art!].farbe);
  const mine = (): number => st.points.filter(p => ctl.owner(p) === 0).length;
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
  const top = h('div', { class: 'top' }, res, env, sys);
  const toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
  const notes = h('div', { class: 'notes' });

  // ---- Unten -----------------------------------------------------------------
  const idleBadge = h('span', { class: 'badge', hidden: true });
  const bBuild = btn(sicon('kran'), 'Bauen', () => toggleSheet(), 'main');
  const bArmy = tip(btn('armee', 'Armee', () => ctl.army(), 'army'), () => ({ t: 'Armee', d: 'Wählt alle Kampftruppen. Noch einmal springt hin.' }));
  const bIdle = tip(btn('laster', 'Laster', () => ctl.nextIdle()), () => ({ t: UNITS.laster.name, d: 'Springt zum nächsten ohne Arbeit.', rows: [['Ohne Arbeit', String(ctl.idleHarvesters().length)]] }));
  const crewBadge = h('span', { class: 'badge', hidden: true });
  const bCrew = tip(btn(kindIcon('bauwagen'), UNITS.bauwagen.name, () => ctl.nextBuilder(), 'crew'), () => ({ t: UNITS.bauwagen.name, key: 'D', d: 'Springt zum nächsten ohne Arbeit und zeigt, was es bauen kann.', rows: [['Ohne Arbeit', String(ctl.freeBuilders().length)], ['Insgesamt', String(ctl.builders().length)]] }));
  bCrew.append(crewBadge);
  const bHome = tip(btn('basis', 'Basis', () => { ctl.ctx.sound.ui('click'); ctl.home(); }), () => ({ t: 'Basis', d: 'Springt zu deiner Basis.' }));
  bIdle.append(idleBadge);
  const dock = h('nav', { class: 'dock panel', 'aria-label': 'Schnellzugriff' }, bBuild, bCrew, bIdle, bArmy, bHome);

  const buildCard = (k: BuildingKind): Card => card(k, () => { ctl.startPlacing(k); if (ctl.view.ghost && !wide.matches) sheet = false; paint(); }, () => ctl.whyNotBuild(k));
  const cardsB = BUILD_ORDER.map(buildCard);
  /** Gebäudekarte auffrischen: Fortschritt des am weitesten gediehenen Baus dieser Art */
  function setBuild(c: Card): void {
    const k = c.kind as BuildingKind; let pr = 0;
    for (const e of st.entities.values()) if (e.side === 0 && e.kind === k && e.progress < 1) pr = Math.max(pr, e.progress);
    c.set(ctl.whyNotBuild(k), 0, pr, ctl.touch ? '' : keyOf(k)); cls(c.el, 'on', ctl.view.ghost?.kind === k);
  }
  const trainFrom = (k: UnitKind): number | undefined => { const p = ctl.producer(); return p && ctl.trainables(p).includes(k) ? p.id : undefined; };
  const cardsU = UNIT_KINDS.map(k => card(k, () => ctl.train(k, trainFrom(k)), () => ctl.whyNotTrain(k, trainFrom(k))));
  const gridB = h('div', { class: 'cards' }, ...cardsB.map(c => c.el)), fams = ROWS.map(r => r.map(f => {
    const text = h('span');
    return { ...f, text, el: h('div', { class: 'fam', role: 'group', 'aria-label': BUILDINGS[f.from].name }, h('div', { class: 'fam-h' }, text), h('div', { class: 'cards' }, ...cardsU.filter(c => f.kinds.includes(c.kind as UnitKind)).map(c => c.el))) };
  }));
  const famRows = fams.map(r => h('div', { class: 'fam-r' }, ...r.map(f => f.el))), gridF = h('div', { class: 'fams' }, famRows[0]!, famRows[1]!), gridT = h('div', { class: 'fams' }, famRows[2]!), gridL = h('div', { class: 'fams luft' }, famRows[3]!);
  const tabBtn = (t: Tab, ic: SVGSVGElement, label: string) => h('button', { type: 'button', role: 'tab', click: () => { ctl.ctx.sound.ui('tab'); tab = t; paint(); }, mousedown: noFocus }, ic, h('span', {}, label));
  const tB = tip(tabBtn('gebaeude', sicon('kran'), 'Gebäude'), () => ({ t: 'Gebäude', key: 'B' })), tT = tip(tabBtn('trupps', icon('trupp'), 'Trupps'), () => ({ t: 'Trupps', key: 'B' })), tF = tip(tabBtn('fahrzeuge', icon('panzer'), 'Fahrzeuge'), () => ({ t: 'Fahrzeuge', key: 'B' })), tL = tip(tabBtn('luft', icon('jet'), 'Luft'), () => ({ t: 'Luftwaffe', key: 'B' }));
  const sheetEl = h('section', { class: 'sheet panel', 'aria-label': 'Baumenü' },
    h('div', { class: 'sheet-h' }, h('div', { class: 'tabs', role: 'tablist' }, tB, tT, tF, tL), mini('zu', 'Baumenü schließen', () => toggleSheet(false), 'shut')), gridB, gridT, gridF, gridL);

  const sel = h('section', { class: 'sel panel', 'aria-label': 'Auswahl', hidden: true });
  const pName = h('b'), pWhy = h('span');
  const pOk = btn('ok', 'Hier bauen', () => ctl.confirmPlacing(), 'main');
  const pActs = h('div', { class: 'acts' }, btn('zu', 'Abbrechen', () => ctl.cancelPlacing()), pOk);
  const place = h('section', { class: 'place panel', hidden: true, 'aria-label': 'Bauplatz' }, h('div', { class: 'place-t' }, pName, pWhy), pActs);
  /** Grund der Kommandoleiste am PC, fängt Klicks neben den Knöpfen ab */
  const bar = h('div', { class: 'bar' });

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
      if (kind !== g.kind) { g.kind = kind; g.pic.replaceChildren(kind === 'leer' ? '' : icon(kindIcon(kind))); }
    }
    show(groups, any);
  }

  // ---- Kommandofähigkeiten -----------------------------------------------------
  const powerEls = me.powers.slice(0, POWER_KEYS.length).map((p, i) => {
    const id: PowerId = p.id, d = POWERS[id], left = h('b', { class: 'power-n' }), key = h('kbd', {}, cap(POWER_KEYS[i]![0]));
    const el = h('button', { type: 'button', class: 'power panel', 'data-power': id, mousedown: noFocus, click: () => { ctl.usePower(id); if (ctl.aiming) sheet = false; paint(); } },
      h('span', { class: 'power-r' }, icon(powerIcon(id)), left), h('span', { class: 'power-t' }, h('span', { class: 'power-w' }, d.name), h('span', { class: 'cost' }, ...(isSuper(id) ? ['Super'] : [icon('salz'), num(d.cost)]))), key, sicon('schloss', 'power-l')); cls(el, 'super', isSuper(id));
    const rows: [string, string][] = isSuper(id) ? [['Ladezeit', `${d.cooldown} s`]] : [['Kosten', `${num(d.cost)} Salz`], ['Pause', `${d.cooldown} s`]];
    if (id === 'steinschlag') rows.push(['Bahn', `${LANE * 2} m lang, ${Math.round(LANE_HALF * 2)} m breit`]); else if (d.r) rows.push(['Radius', `${d.r} m`]);
    if (d.seconds && d.r) rows.push(['Wirkt', `${d.seconds} s`]);
    tip(el, () => ({ t: d.name, key: cap(POWER_KEYS[i]![0]), d: d.info, rows, why: ctl.whyNotPower(id) }), true);
    return { id, el, left, key };
  });
  const powers = h('div', { class: 'powers', role: 'group', 'aria-label': 'Kommandofähigkeiten' }, ...powerEls.map(p => p.el));
  let ready = new Set<PowerId>(powerEls.filter(p => !ctl.whyNotPower(p.id)).map(p => p.id));
  function paintPowers(w: boolean): void {
    const vis = !st.mission || ctl.mayBuild('lage') || ctl.standing('lage') === 'fertig' || me.powers.some(p => !p.locked);
    show(powers, vis && powerEls.length > 0 && (w || !(ctl.placing && ctl.touch)));
    if (!vis) return;
    const now = new Set<PowerId>();
    for (const p of powerEls) {
      const s = ctl.power(p.id); if (!s) continue;
      // Die Superwaffe bekommt ihren Knopf erst mit dem Bauwerk
      if (isSuper(p.id)) { show(p.el, !s.locked); cls(p.el, 'halt', !!s.paused); }
      const why = ctl.whyNotPower(p.id), wait = !s.locked && s.ready > 0, open = !s.locked && !wait;
      if (open) now.add(p.id);
      cls(p.el, 'locked', s.locked); cls(p.el, 'wait', wait); cls(p.el, 'poor', open && !!why); cls(p.el, 'open', !why);
      attr(p.el, 'aria-disabled', String(!!why)); attr(p.el, 'aria-pressed', String(ctl.aiming === p.id)); attr(p.el, 'aria-label', `${POWERS[p.id].name}${isSuper(p.id) ? '' : `, ${POWERS[p.id].cost} Salz`}. ${why || 'Bereit.'}`);
      css(p.el, '--p', s.locked ? '0' : (1 - clamp(s.ready / (s.span ?? POWERS[p.id].cooldown), 0, 1)).toFixed(3));
      show(p.left, wait); if (wait) txt(p.left, isSuper(p.id) ? mmss(s.ready) : Math.ceil(s.ready)); show(p.key, !ctl.touch); txt(p.key, cap(POWER_KEYS[powerEls.indexOf(p)]![0]));
      if (open && !ready.has(p.id)) toast(`Bereit: ${POWERS[p.id].name}.`);
    }
    ready = now;
  }

  // ---- Superwaffe des Gegners: Countdown, danach die Zeit bis zum Einschlag ---------
  const foeSuper = st.players[1].powers.find(p => isSuper(p.id)), foeText = h('span'), foeTime = h('b');
  const foeEl = h('button', { type: 'button', class: 'panel foe-super', hidden: true, mousedown: noFocus, click: () => { const at = foeSpot(); if (at) hooks.jump(at); } }, foeSuper ? icon(powerIcon(foeSuper.id)) : null, foeText, foeTime);
  const strikeNow = () => st.zones.find(z => z.side === 1 && z.strike && st.time < z.from);
  function foeSpot(): Vec2 | null {
    const z = strikeNow(); if (z) return { x: z.x, z: z.z };
    const kind = foeSuper && POWERS[foeSuper.id].site;
    for (const e of st.entities.values()) if (e.side === 1 && e.kind === kind) return { x: e.x, z: e.z };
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
  const onKey = (e: KeyboardEvent) => { if (big && e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); bigMap(false); } };
  addEventListener('keydown', onKey, true);

  // ---- Richtungspfeile zu Missionszielen ---------------------------------------
  const marks = h('div', { class: 'marks' });
  const markEls = new Map<string, { el: HTMLButtonElement; rot: HTMLElement; o: ObjectiveState }>();
  const blocks = (): DOMRect[] => [res, env, bMap, bPause, mapEl, groups, powers, sheetEl, sel, place, dock, bar, ...notes.children, ...toasts.children].map(e => e.getBoundingClientRect()).filter(r => r.width > 0);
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
  const signEls = new Map<string, { el: HTMLElement; at: { x: number; z: number; radius: number } }>();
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
    const want = new Map<string, () => { el: HTMLElement; at: { x: number; z: number; radius: number } }>();
    for (const e of l) want.set(`r${e.id}`, () => ({ el: h('div', { class: 'sign' }, icon('bauen'), h('span', {}, 'Bau ruht')), at: e }));
    for (const p of plans) want.set(`p${p.x}:${p.z}`, () => ({ el: h('div', { class: 'sign plan' }, icon(p.kind ? kindIcon(p.kind) : 'bauen'), h('span', {}, 'Geplant')), at: { x: p.x, z: p.z, radius: 1 } }));
    for (const [k, s] of signEls) if (!want.has(k)) { s.el.remove(); signEls.delete(k); }
    for (const [k, make] of want) if (!signEls.has(k)) { const s = make(); signEls.set(k, s); signs.append(s.el); }
  }
  /** jedes Bild, damit die Schilder an der Baustelle kleben */
  function track(): void {
    for (const { el, at } of signEls.values()) {
      const p = ctl.project(at), on = p.visible && p.x > -60 && p.x < innerWidth + 60 && p.y > -40 && p.y < innerHeight + 40;
      show(el, on); if (on) css(el, 'transform', `translate(${Math.round(p.x)}px,${Math.round(p.y - p.r * 0.7)}px) translate(-50%,-100%)`);
    }
  }
  // ---- Wracks -------------------------------------------------------------------
  const wName = h('b'), wText = h('span'), wreckEl = h('div', { class: 'wreck-t panel', role: 'tooltip', hidden: true }, icon('salz'), h('div', {}, wName, wText));
  let wreckTimer = 0;
  function wreck(w: Wreck | null, x: number, y: number): void {
    clearTimeout(wreckTimer); show(wreckEl, !!w); if (!w) return;
    txt(wName, `Wrack, ${num(w.salt)} Salz`);
    txt(wText, ctl.units().some(e => UNITS[e.kind as UnitKind].repair) ? `${ctl.touch ? 'Antippen' : 'Rechtsklick'} birgt das Wrack.` : `${defOf(w.kind).name}. Pioniere können es bergen.`);
    const W = wreckEl.offsetWidth, H = wreckEl.offsetHeight;
    css(wreckEl, 'transform', `translate(${Math.round(clamp(x - W / 2, 8, innerWidth - W - 8))}px,${Math.round(y - H - 26 < 60 ? y + 26 : y - H - 26)}px)`);
    if (ctl.touch) wreckTimer = window.setTimeout(() => show(wreckEl, false), 2600);
  }

  const hintEls: Record<string, HTMLElement[]> = { idle: [bIdle], army: [bArmy], crew: [bCrew] };
  for (const c of cardsB) hintEls[c.kind] = [c.el, tB, bBuild];
  for (const c of cardsU) hintEls[c.kind] = [c.el, { gebaeude: tB, trupps: tT, fahrzeuge: tF, luft: tL }[tabOf(c.kind as UnitKind)], bBuild];
  let selCards: Card[] = [];
  let hinted: string | null = null;

  if (powerEls.length) hintEls['power'] = [powerEls[0]!.el];
  notes.append(foeEl);
  const side = h('div', { class: 'side' }, powers, groups);
  const all = [bar, signs, marks, top, mapEl, notes, toasts, side, sheetEl, sel, place, dock, veil, tipEl, wreckEl];

  function toggleSheet(on?: boolean): void {
    ctl.ctx.sound.ui(wide.matches ? 'tab' : on ?? !sheet ? 'open' : 'close'); hideTip();
    if (wide.matches) {
      if (on === true) tab = 'gebaeude';
      else if (on !== false) do tab = TABS[(TABS.indexOf(tab) + 1) % TABS.length]!; while (tab !== 'gebaeude' && !has(tab));
    } else {
      sheet = on ?? !sheet;
      if (sheet && ctl.building()) ctl.clear();
    }
    paint();
  }

  // ---- Auswahlfeld ---------------------------------------------------------
  let sig = '-';
  let live: () => void = () => {};
  function hpBar(): { el: HTMLElement; set(f: number): void } {
    const f = h('i'), el = h('span', { class: 'hp' }, f);
    return { el, set(v) { css(f, 'transform', `scaleX(${clamp(v, 0, 1).toFixed(3)})`); cls(el, 'mid', v < 0.6 && v >= 0.3); cls(el, 'low', v < 0.3); } };
  }
  function selection(w: boolean): void {
    const l = ctl.list(), us = l.filter(e => e.side === 0 && !e.isBuilding), one = l.length === 1 ? l[0]! : null;
    const kinds = UNIT_KINDS.filter(k => us.some(e => e.kind === k));
    const makes = !w && ctl.crew().length ? BUILD_ORDER.filter(k => ctl.mayBuild(k)) : [];
    const s = !l.length ? '' : (one ? `1:${one.id}:${one.progress >= 1}:${one.isBuilding ? ctl.trainables(one).join() : ''}` : kinds.join()) + makes.join() + w + l.some(e => e.side === 0 && e.aboard > 0);
    if (s !== sig) { sig = s; hideTip(); build(one, kinds, makes, w); }
    show(sel, (w || (!!s && !sheet)) && !ctl.placing);
    live();
  }
  function build(one: Entity | null, kinds: UnitKind[], makes: BuildingKind[], w: boolean): void {
    live = () => {}; selCards = [];
    const enemy = one?.side === 1, building = !!one?.isBuilding;
    cls(sel, 'lab', false); cls(sel, 'enemy', enemy); cls(sel, 'bld', (building && !enemy) || makes.length > 0); cls(sel, 'none', !one && !kinds.length);
    if (!one && !kinds.length) {
      sel.replaceChildren(...(w ? [h('p', { class: 'sub' }, 'Nichts gewählt.'), h('p', { class: 'sub' }, 'Linksklick wählt, Ziehen wählt mehrere. Rechtsklick befiehlt.')] : []));
      return;
    }
    const close = mini('zu', 'Abwählen', () => ctl.clear());
    const own = !building && !enemy, mode = (b: HTMLElement, m: string) => attr(b, 'aria-pressed', String(ctl.mode === m));
    const bAtk = tip(btn('angriff', 'Angriff', () => ctl.setMode('attack', ctl.touch)), () => ({ t: 'Angriffsmarsch', key: 'A', d: 'Rückt vor und bekämpft alles auf dem Weg.' }));
    const bFix = tip(btn('reparieren', 'Reparatur', () => ctl.setMode('repair')), () => ({ t: 'Reparieren und erobern', key: 'F', d: 'Danach ein beschädigtes eigenes Ziel oder ein gegnerisches Gebäude wählen. Rechtsklick darauf geht auch direkt.' }));
    const bIn = tip(btn('einsteigen', 'Einsteigen', () => ctl.setMode('enter')), () => ({ t: 'Einsteigen', key: 'G', d: 'Danach ein eigenes Fahrzeug, ein eigenes Gebäude oder ein leeres Haus wählen. Aus Gebäuden schießen Trupps aus der Deckung, und niemand kann es übernehmen. Rechtsklick geht auch direkt.' }));
    const bOut = tip(btn('aussteigen', 'Aussteigen', () => ctl.hop()), () => ({ t: 'Aussteigen', key: 'G', d: 'Alle Trupps an Bord steigen aus.' })), full = !enemy && ctl.list().some(e => e.side === 0 && e.aboard > 0);
    const bStop = tip(btn('stopp', 'Stopp', () => ctl.stop()), () => ({ t: 'Stopp', key: 'S', d: `Bricht den laufenden Befehl ab.${ctl.units().some(flying) ? ' Flugzeuge kehren zum Flugplatz zurück.' : ''}` }));
    const acts = h('div', { class: 'acts' }, own && kinds.some(k => UNITS[k].weapon) ? bAtk : null, own && kinds.some(k => UNITS[k].repair) ? bFix : null, full ? bOut : own && kinds.some(k => UNITS[k].armor === 'trupp') ? bIn : null, own ? bStop : null);
    const shut = () => acts.append(close); // immer ganz rechts, damit der Daumen es blind findet
    // Baufahrzeuge zeigen, was sie bauen können. In der Kommandoleiste stehen dieselben Karten schon links.
    const plans = makes.map(buildCard);
    const planEl = () => (plans.length ? [h('div', { class: 'cards', style: `--cols:${columns(plans.length)}` }, ...plans.map(c => c.el))] : []);
    const modes = () => { mode(bAtk, 'attack'); mode(bFix, 'repair'); mode(bIn, 'enter'); };

    if (one) {
      const d = defOf(one.kind), hp = hpBar(), sub = h('span', { class: 'sub' }), nums = h('span', { class: 'nums' });
      const info = h('div', { class: 'who' }, icon(kindIcon(one.kind)), h('div', {}, h('div', { class: 'who-h' }, h('b', {}, d.name), nums), hp.el, sub));
      const prod = !enemy && building && one.progress >= 1 ? ctl.trainables(one) : [];
      let rally: HTMLElement | null = null, resume: HTMLElement | null = null;
      if (building && !enemy) {
        if (prod.length) { rally = tip(btn('sammelpunkt', 'Treff', () => ctl.setMode('rally')), () => ({ t: 'Treffpunkt', d: 'Neue Einheiten sammeln sich dort. Rechtsklick ins Gelände geht auch direkt.' })); acts.append(rally); }
        if (one.progress < 1) { resume = tip(btn(kindIcon('bauwagen'), 'Weiterbauen', () => { ctl.resume(one); }), () => ({ t: 'Weiterbauen', d: 'Schickt das nächste freie Baufahrzeug zu dieser Baustelle.', why: ctl.whyNoBuilder() })); acts.append(resume); }
        if (one.kind !== 'haus' && (one.kind !== 'kommando' || one.progress < 1)) acts.append(sell(one.id, one.kind));
      }
      const lab = one.kind === 'lage' && !enemy && one.progress >= 1 && ctl.mayBuild('lage') ? TECH_IDS.filter(t => t !== 'spezial' || !st.mission).map(research) : [];
      cls(sel, 'lab', lab.length > 0);
      shut();
      // In der Kommandoleiste stehen die Karten links fest, hier wären sie doppelt
      selCards = w ? [] : plans.length ? plans : prod.map(k => card(k, () => ctl.train(k, one.id), () => ctl.whyNotTrain(k, one.id)));
      const q = h('div', { class: 'queue', role: 'group', 'aria-label': 'Warteschlange' });
      const slots = prod.length ? Array.from({ length: QUEUE }, (_, i) => {
        const pic = h('span', { class: 'qi' }), fill = h('i', { class: 'fill' });
        const b = h('button', { type: 'button', class: 'slot', click: () => { if (ctl.send({ type: 'cancelTrain', buildingId: one.id, index: i })) ctl.ctx.sound.ui('click'); }, mousedown: noFocus }, fill, pic, icon('zu', 'x'));
        const s = { b, pic, fill, k: '' };
        tip(b, () => ({ t: s.k ? `${UNITS[s.k as UnitKind].name} abbrechen` : 'Freier Platz', d: s.k ? 'Das Salz kommt zurück.' : 'Bis zu fünf Einheiten warten hier.' }));
        q.append(b); return s;
      }) : [];
      sel.replaceChildren(h('div', { class: 'sel-h' }, info, acts), ...(prod.length ? [q] : []), ...(selCards.length ? [h('div', { class: 'cards', style: `--cols:${plans.length ? columns(plans.length) : selCards.length}` }, ...selCards.map(c => c.el))] : []),
        ...(lab.length ? [h('div', { class: 'cards lab-c', role: 'group', 'aria-label': 'Forschung' }, ...lab.map(c => c.el))] : []));
      live = () => {
        const e = st.entities.get(one.id); if (!e) return;
        for (const c of lab) c.set();
        hp.set(e.hp / e.maxHp); txt(nums, `${num(Math.ceil(e.hp))} / ${num(e.maxHp)}`);
        txt(sub, e.seized > 0 ? `${e.side === 0 ? 'Der Gegner übernimmt dieses Gebäude' : 'Wird übernommen'}: ${Math.floor(e.seized * 100)} %` : e.jammed ? 'Funk gestört. Waffe und Produktion stehen still.' : enemy ? FACTIONS[st.factions[1]].name : building ? (e.progress < 1 ? (resting.has(e.id) ? `Der Bau ruht bei ${Math.floor(e.progress * 100)} %. Schicke ein Baufahrzeug hierher.` : e.progress > 0 ? `Im Bau, ${Math.floor(e.progress * 100)} %` : 'Das Baufahrzeug ist unterwegs.') : ctl.mode === 'rally' ? 'Wohin sollen neue Einheiten?' : lab.length ? (me.research ? `Erforscht wird: ${techStep(me.research.tech, me.tech[me.research.tech] + 1, st.factions[0]).name}, ${Math.floor(me.research.progress * 100)} %` : 'Bereit für die nächste Forschung.') : !prod.length ? defOf(e.kind).info : e.queue.length ? `In Arbeit: ${UNITS[e.queue[0]!.kind].name}` : 'Bereit')
          : ctl.mode === 'enter' ? 'Wo sollen die Trupps hinein?' : ctl.mode === 'repair' ? 'Eigenes Ziel reparieren oder gegnerisches Gebäude erobern' : `${e.state === 'build' ? crewWork(e) : flying(e) ? flight(e) : STATE[e.state]}${e.kind === 'laster' ? `, ${Math.floor(e.cargo)} von ${UNITS.laster.capacity} Salz` : ''}${e.hidden ? ', Getarnt' : ''}${e.rank ? `, ${RANKS[e.rank]}` : ''}`);
        if (!enemy && e.kind === 'haus') txt(sub, `${e.aboard} von ${e.seats} Trupps im Haus`);
        else if (!enemy && e.aboard) txt(sub, `${sub.textContent!.replace(/\.$/, '')}, ${e.aboard} von ${e.seats} Trupps ${building ? 'im Gebäude' : 'an Bord'}`);
        cls(sub, 'jam', e.jammed); cls(sub, 'cloak', e.hidden && !enemy);
        modes(); if (rally) mode(rally, 'rally'); if (resume) { show(resume, resting.has(e.id)); attr(resume, 'aria-disabled', String(!!ctl.whyNoBuilder())); }
        for (const c of selCards) { if (!isUnitKind(c.kind)) { setBuild(c); continue; } const k = c.kind as UnitKind; c.set(ctl.whyNotTrain(k, one.id), e.queue.filter(x => x.kind === k).length, e.queue[0]?.kind === k ? clamp(e.queue[0].progress, 0, 1) : 0, ctl.touch ? '' : keyOf(k)); }
        slots.forEach((sl, i) => {
          const it = e.queue[i]; cls(sl.b, 'free', !it); attr(sl.b, 'aria-hidden', String(!it)); attr(sl.b, 'tabindex', it ? '0' : '-1');
          if (sl.k !== (it?.kind ?? '')) { sl.k = it?.kind ?? ''; sl.pic.replaceChildren(it ? icon(kindIcon(it.kind)) : ''); attr(sl.b, 'aria-label', it ? `${UNITS[it.kind].name} abbrechen` : 'Freier Platz'); }
          css(sl.fill, 'transform', `scaleX(${clamp(it?.progress ?? 0, 0, 1).toFixed(3)})`);
        });
      };
      return;
    }
    shut();
    const chips = kinds.map(k => {
      const n = h('b'), hp = hpBar();
      const b = tip(h('button', { type: 'button', class: 'unit', 'data-kind': k, 'aria-label': `Nur ${UNITS[k].name} wählen`, click: () => ctl.select(ctl.units().filter(e => e.kind === k).map(e => e.id)), mousedown: noFocus }, icon(kindIcon(k)), n, hp.el),
        () => { const c = ctl.units().filter(e => e.kind === k && e.hidden).length; return { t: UNITS[k].name, d: 'Klick wählt nur diese.', rows: c ? [['Getarnt', String(c)]] : [] }; });
      return { k, n, hp, b };
    });
    sel.replaceChildren(h('div', { class: 'sel-h' }, h('div', { class: 'units' }, ...chips.map(c => c.b)), acts), ...planEl());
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
  function sell(id: number, kind: Kind): HTMLButtonElement {
    let t = 0;
    const b: HTMLButtonElement = btn('verkaufen', 'Abriss', () => {
      if (t) { clearTimeout(t); t = 0; if (ctl.send({ type: 'sell', buildingId: id })) ctl.ctx.sound.ui('click'); return; }
      b.classList.add('armed'); b.lastElementChild!.textContent = 'Sicher?';
      t = window.setTimeout(() => { t = 0; b.classList.remove('armed'); b.lastElementChild!.textContent = 'Abriss'; }, 3000);
    });
    return tip(b, () => ({ t: 'Abriss', d: 'Reißt das Gebäude ab. Zum Bestätigen zweimal klicken.', rows: [['Zurück', `${num(ctl.cost(kind) * 0.5)} Salz`]] }));
  }

  // ---- Mission: was ist überhaupt möglich ----------------------------------------
  const freshTill = new Map<Kind, number>();
  let known: Set<Kind> | null = null;
  function options(): { build: boolean; train: boolean; eco: boolean; grid: boolean; gather: boolean; crew: boolean } {
    const m = st.mission;
    if (!m) known = null;
    const now = new Set<Kind>(m ? [...m.allowed.buildings, ...m.allowed.units] : []);
    if (known) for (const k of now) if (!known.has(k)) freshTill.set(k, performance.now() + FRESH);
    if (m) known = now;
    if (!m) return { build: true, train: true, eco: true, grid: true, gather: true, crew: true };
    const build = BUILD_ORDER.some(k => ctl.mayBuild(k)), train = UNIT_KINDS.some(k => ctl.mayTrain(k));
    let works = false, wired = false, gatherer = ctl.mayTrain('laster'), crew = ctl.mayTrain('bauwagen');
    for (const e of st.entities.values()) if (e.side === 0) {
      if (e.kind === 'salzwerk') works = true;
      if (e.isBuilding && !isUnitKind(e.kind) && BUILDINGS[e.kind].power < 0) wired = true;
      if (e.kind === 'laster') gatherer = true;
      if (builder(e)) crew = true;
    }
    return { build, train, eco: build || train || works, grid: build || wired, gather: gatherer && (build || train || works), crew };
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
    txt(power, `${me.powerUsed}/${me.powerMade}`); attr(powerChip, 'aria-label', `Strom: ${me.powerUsed} von ${me.powerMade} verbraucht`);
    txt(units, `${me.unitCount}/${me.unitCap}`); attr(unitChip, 'aria-label', `Einheiten: ${me.unitCount} von ${me.unitCap}`);
    const low = me.powerUsed > me.powerMade; cls(powerChip, 'low', low);
    if (low && !lowPower && ctl.mayBuild('kraftwerk')) ctl.notify(`Strom ist knapp. Es fehlt: ${BUILDINGS.kraftwerk.name}.`, 'warn');
    lowPower = low;
    const jam = ctl.own(e => e.jammed);
    if (jam.length && !jammed) ctl.notify(`Funk gestört: ${defOf(jam[0]!.kind).name}${jam.length > 1 ? ' und weitere Gebäude' : ''}.`, 'warn', jam[0]);
    jammed = jam.length > 0;
  }

  const seenEl = (e: HTMLElement): boolean => { for (let x: HTMLElement | null = e; x && x !== root; x = x.parentElement) if (x.hidden) return false; return e.isConnected; };
  let lastProd = -1, lastCrew = false;
  function paint(): void {
    const w = wide.matches, ghost = ctl.view.ghost, aiming = ctl.aiming, held = !!ctl.placing, o = options(), t = performance.now(), prod = ctl.producer(), any = o.build || o.train;
    // Kommandoleiste: Karten folgen der Auswahl, der Reiter bleibt trotzdem frei wählbar
    if ((prod?.id ?? -1) !== lastProd) { lastProd = prod?.id ?? -1; if (w) tab = prod ? tabOf(ctl.trainables(prod)[0]!) : 'gebaeude'; }
    const first = o.build ? 'gebaeude' : TABS.slice(1).find(has) ?? 'gebaeude';
    if (!o.train || (tab === 'gebaeude' ? !o.build : !has(tab))) tab = first;
    if (!w && sheet && (ctl.building() || !any)) sheet = false;
    // Baufahrzeug gewählt: Gebäudekarten nach vorn
    const crewing = ctl.crew().length > 0; if (crewing !== lastCrew) { lastCrew = crewing; if (crewing && o.build) tab = 'gebaeude'; }
    show(saltChip, o.eco); show(powerChip, o.grid); show(bIdle, o.gather); show(bCrew, o.crew); show(bBuild, !w && any); show(bMap, !w);
    show(sheetEl, any && (w || (sheet && !held))); attr(bBuild, 'aria-expanded', String(sheet));
    show(gridB, tab === 'gebaeude'); show(gridT, tab === 'trupps'); show(gridF, tab === 'fahrzeuge'); show(gridL, tab === 'luft');
    for (const [t, el] of [['gebaeude', tB], ['trupps', tT], ['fahrzeuge', tF], ['luft', tL]] as const) { attr(el, 'aria-selected', String(tab === t)); if (t !== 'gebaeude') show(el, o.train && has(t)); }
    show(tB, o.build);
    let nB = 0;
    for (const c of cardsB) {
      const k = c.kind as (typeof BUILD_ORDER)[number], ok = ctl.mayBuild(k); show(c.el, ok); if (!ok) continue;
      nB++; setBuild(c);
    }
    for (const c of cardsU) {
      const k = c.kind as UnitKind, ok = ctl.mayTrain(k); show(c.el, ok); if (!ok) continue;
      let n = 0, pr = 0;
      for (const e of st.entities.values()) if (e.side === 0 && e.queue.length) { for (const q of e.queue) if (q.kind === k) n++; if (e.queue[0]!.kind === k) pr = Math.max(pr, e.queue[0]!.progress); }
      c.set(ctl.whyNotTrain(k, trainFrom(k)), n, clamp(pr, 0, 1), ctl.touch ? '' : keyOf(k));
    }
    css(gridB, '--cols', String(nB > 10 && !ctl.touch ? 6 : columns(nB)));
    // Überschrift sagt, ob das Gebäude für diese Gruppe überhaupt steht
    fams.forEach((row, i) => {
      let shown = 0;
      const eng = row.filter(f => f.kinds.some(k => ctl.mayTrain(k))).length > 2; // neben der Werkstatt bleibt für Zentrale und Salzwerk nur ihr Name, die Farbe sagt den Rest
      for (const f of row) {
        const n = f.kinds.filter(k => ctl.mayTrain(k)).length, on = ctl.standing(f.from), name = f.from === 'kommando' ? 'Zentrale' : BUILDINGS[f.from].name; // die Zentrale hat nur eine Karte, also wenig Platz
        shown += n; show(f.el, n > 0); css(f.el, '--n', String(n)); cls(f.el, 'miss', on !== 'fertig'); cls(f.el, 'sel-b', prod?.kind === f.from);
        txt(f.text, on === 'fertig' || (eng && n === 1) ? name : on === 'im Bau' ? `${name} im Bau` : `${name} fehlt`);
      }
      show(famRows[i]!, shown > 0);
    });
    selection(w); paintGroups(w);
    show(place, held && (ctl.touch || w)); show(pActs, ctl.touch);
    show(dock, w || !(held && ctl.touch)); txt(pOk.lastElementChild!, ghost ? 'Hier bauen' : 'Auslösen');
    paintPowers(w); paintFoe();
    if (ghost) {
      txt(pName, BUILDINGS[ghost.kind].name); cls(place, 'bad', !ghost.ok); attr(pOk, 'aria-disabled', String(!ghost.ok));
      txt(pWhy, !ghost.ok ? ctl.ghostReason : ctl.touch ? 'Platz frei. Ein Baufahrzeug fährt hin. Zum Verschieben ziehen.' : 'Platz frei. Linksklick schickt ein Baufahrzeug hin, Rechtsklick bricht ab, Umschalt setzt mehrere.');
    }
    if (aiming) {
      const why = ctl.whyNotPower(aiming);
      txt(pName, POWERS[aiming].name); cls(place, 'bad', !!why); attr(pOk, 'aria-disabled', String(!!why));
      const haul = aiming === 'bergung' ? ctl.aimHaul() : null;
      txt(pWhy, why || (haul ? (haul.count ? `Im Kreis: ${haul.count === 1 ? 'ein Wrack' : `${haul.count} Wracks`}, ${num(haul.salt)} Salz.` : 'Im Kreis liegt kein Wrack.') + (ctl.touch ? ' Zum Verschieben ziehen.' : ' Linksklick löst aus.') : ctl.touch ? 'Ziehe den Kreis auf das Ziel.' : `${POWERS[aiming].info} Linksklick löst aus, Rechtsklick bricht ab.`));
    }
    attr(root, 'data-low', held && ctl.touch ? 'place' : sheet ? 'sheet' : ctl.building() || (!w && o.build && crewing) ? 'bld' : ctl.selected.size ? 'units' : 'leer');
    attr(root, 'data-bar', w ? 'an' : 'aus');
    // Hinweis des Lehrers: Karte markieren, sonst den Knopf, der dorthin führt
    const target = hinted ? [...selCards.filter(c => c.kind === hinted).map(c => c.el), ...(hintEls[hinted] ?? [])].find(seenEl) ?? null : null;
    // Neu freigeschaltet: Karte hervorheben, solange sie verdeckt ist den Weg dorthin
    const fresh = new Set<HTMLElement>();
    for (const [k, till] of freshTill) {
      if (till < t) { freshTill.delete(k); continue; }
      for (const e of [...selCards.filter(c => c.kind === k).map(c => c.el), ...(hintEls[k] ?? [])]) if (seenEl(e)) { fresh.add(e); break; }
    }
    for (const e of [bIdle, bCrew, bArmy, bBuild, tB, tT, tF, tL, ...powerEls.map(p => p.el), ...cardsB.map(c => c.el), ...cardsU.map(c => c.el), ...selCards.map(c => c.el)]) { cls(e, 'hint', e === target); cls(e, 'fresh', fresh.has(e) && e !== target); }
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
  const onWide = () => { sheet = false; hideTip(); bigMap(false); paint(); };
  wide.addEventListener('change', onWide);
  // Höhe der Kommandoleiste für Kamerasprünge; in den anderen Formaten ist sie ausgeblendet, also 0
  const ro = new ResizeObserver(l => { cam.inset = l[0]!.borderBoxSize[0]?.blockSize ?? 0; });
  ro.observe(bar, { box: 'border-box' });

  return {
    els: all, notes,
    update() { paintMarks(); numbers(); paintEnv(); const idle = ctl.idleHarvesters().length; show(idleBadge, idle > 0); txt(idleBadge, idle); const free = ctl.freeBuilders().length; show(crewBadge, free > 0); txt(crewBadge, free); cls(bCrew, 'free', free > 0); sites(); paint(); },
    track, wreck,
    paint, toast, toggleSheet,
    hint(id: string | null) { hinted = id; },
    speed(v: number) { show(speedTag, v !== 1); txt(speedTag, `${String(v).replace('.', ',')}x`); },
    get sheetOpen() { return sheet; }, get wide() { return wide.matches; },
    hotkey(code: string): boolean {
      const pi = POWER_KEYS.findIndex(p => p[0] === code);
      if (pi >= 0) { const p = powerEls[pi]; if (!p || p.el.hidden) return false; ctl.usePower(p.id); sheet = false; paint(); return true; }
      const kind = [...UNIT_KINDS, ...BUILD_ORDER].find(k => codeOf(k) === code && (isUnitKind(k) || !isSonderbau(k) || ctl.mayBuild(k)));
      if (!kind) return false;
      if (isUnitKind(kind)) { if (!ctl.mayTrain(kind)) return true; tab = tabOf(kind); ctl.train(kind, trainFrom(kind)); }
      else { if (!ctl.mayBuild(kind)) return true; tab = 'gebaeude'; ctl.startPlacing(kind); if (ctl.view.ghost && !wide.matches) sheet = false; }
      paint();
      return true;
    },
    dispose() {
      wide.removeEventListener('change', onWide); ro.disconnect(); hideTip();
      removeEventListener('pointerdown', outside, true); for (const n of ['pointerup', 'pointercancel'] as const) removeEventListener(n, released, true);
      for (const n of ['blur', 'resize'] as const) removeEventListener(n, hideTip);
      removeEventListener('keydown', onKey, true); clearTimeout(wreckTimer);
      for (const k of [...open.keys()]) drop(k);
    },
  };
}
