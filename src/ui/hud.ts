import { BUILDINGS, BUILD_ORDER, UNITS, defOf, isUnitKind } from '../shared/data';
import type { BuildingKind, Entity, Kind, UnitKind, Vec2 } from '../shared/types';
import { trainables, type Controller } from './controller';
import { attr, clamp, cls, css, h, reducedMotion, show, txt } from './dom';
import { icon, kindIcon, type IconName } from './icons';

export interface HudHooks { pause(): void; jump(p: Vec2): void }
const num = (n: number): string => Math.floor(n).toLocaleString('de-DE');
const STATE: Record<Entity['state'], string> = { idle: 'Wartet', move: 'Unterwegs', attack: 'Greift an', harvest: 'Erntet', return: 'Bringt Salz', build: 'Baut', repair: 'Repariert' };
const KEYS = ['Q', 'W', 'E', 'R'];
const noFocus = (e: Event) => e.preventDefault(); // Mausklick soll Leertaste nicht kapern

function btn(name: IconName, label: string, f: () => void, cl = ''): HTMLButtonElement {
  return h('button', { type: 'button', class: `tool ${cl}`, click: f, mousedown: noFocus }, icon(name), h('span', {}, label));
}
function mini(name: IconName, label: string, f: () => void): HTMLButtonElement {
  return h('button', { type: 'button', class: 'mini', 'aria-label': label, title: label, click: f, mousedown: noFocus }, icon(name));
}

interface Card { el: HTMLButtonElement; set(poor: boolean, count: number, progress: number, key: string): void }
function card(kind: Kind, f: () => void): Card {
  const d = defOf(kind), power = isUnitKind(kind) ? 0 : BUILDINGS[kind].power;
  const badge = h('span', { class: 'badge', hidden: true }), bar = h('i', { class: 'fill' }), key = h('kbd');
  const el = h('button', { type: 'button', class: 'card', 'data-kind': kind, title: `${d.info} Dauer: ${d.time} s.`, click: f, mousedown: noFocus,
    'aria-label': `${d.name}, ${d.cost} Salz, ${d.time} Sekunden. ${d.info}` },
    bar, icon(kindIcon(kind)),
    h('span', { class: 'card-t' }, h('b', {}, d.name),
      h('span', { class: 'cost' }, icon('salz'), String(d.cost), power ? h('span', { class: `pw ${power > 0 ? 'plus' : ''}` }, icon('strom'), power > 0 ? `+${power}` : `−${-power}`) : null)),
    key, badge);
  return { el, set(poor, count, progress, k) {
    cls(el, 'poor', poor); show(badge, count > 0); if (count) txt(badge, count);
    css(bar, 'transform', `scaleX(${progress.toFixed(3)})`); txt(key, k); show(key, !!k);
  } };
}

export function createHud(ctl: Controller, tideEl: HTMLElement, mapEl: HTMLElement, hooks: HudHooks) {
  const wide = matchMedia('(min-width: 1100px) and (min-height: 620px)');
  let sheet = wide.matches, tab: 'bau' | 'maschinen' = 'bau';

  // ---- Oben ----------------------------------------------------------------
  const salt = h('b'), delta = h('i', { class: 'delta', 'aria-hidden': 'true' }), power = h('b'), units = h('b');
  const powerChip = h('div', { class: 'chip', title: 'Strom: verbraucht / erzeugt' }, icon('strom'), power);
  const res = h('div', { class: 'res panel', role: 'group', 'aria-label': 'Vorräte' },
    h('div', { class: 'chip salt', title: 'Salz' }, icon('salz'), salt, delta), powerChip,
    h('div', { class: 'chip', title: 'Maschinen' }, icon('trupp'), units));
  const speedTag = h('span', { class: 'speed', hidden: true });
  const sys = h('div', { class: 'sys' }, speedTag, h('button', { type: 'button', class: 'mini panel', 'aria-label': 'Pause', title: 'Pause (Esc)', click: hooks.pause, mousedown: noFocus }, icon('pause')));
  const toasts = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
  const notes = h('div', { class: 'notes' }, toasts);

  // ---- Unten ---------------------------------------------------------------
  const idleBadge = h('span', { class: 'badge', hidden: true });
  const bBuild = btn('bauen', 'Bauen', () => toggleSheet(), 'main'), bArmy = btn('armee', 'Armee', () => ctl.army()), bIdle = btn('sammler', 'Sammler', () => ctl.nextIdle()), bHome = btn('basis', 'Basis', () => { ctl.ctx.sound.ui('click'); ctl.home(); });
  bIdle.append(idleBadge);
  const dock = h('nav', { class: 'dock panel', 'aria-label': 'Schnellzugriff' }, bBuild, bArmy, bIdle, bHome);

  const cardsB = BUILD_ORDER.map(k => card(k, () => { ctl.startPlacing(k); if (ctl.view.ghost && !wide.matches) sheet = false; }));
  const unitKinds = Object.keys(UNITS) as UnitKind[];
  const cardsU = unitKinds.map(k => card(k, () => ctl.train(k)));
  const gridB = h('div', { class: 'cards' }, ...cardsB.map(c => c.el)), gridU = h('div', { class: 'cards' }, ...cardsU.map(c => c.el));
  const tB = h('button', { type: 'button', role: 'tab', click: () => setTab('bau'), mousedown: noFocus }, 'Gebäude'), tU = h('button', { type: 'button', role: 'tab', click: () => setTab('maschinen'), mousedown: noFocus }, 'Maschinen');
  const sheetEl = h('section', { class: 'sheet panel', 'aria-label': 'Baumenü' },
    h('div', { class: 'sheet-h' }, h('div', { class: 'tabs', role: 'tablist' }, tB, tU), mini('zu', 'Baumenü schließen', () => toggleSheet(false))), gridB, gridU);

  const sel = h('section', { class: 'sel panel', 'aria-label': 'Auswahl', hidden: true });
  const pName = h('b'), pWhy = h('span');
  const pOk = btn('ok', 'Hier bauen', () => ctl.confirmPlace(), 'main');
  const place = h('section', { class: 'place panel', hidden: true, 'aria-label': 'Bauplatz' }, h('div', {}, pName, pWhy), h('div', { class: 'acts' }, btn('zu', 'Abbrechen', () => ctl.cancelPlacing()), pOk));

  const hintEls: Record<string, HTMLElement[]> = { idle: [bIdle], army: [bArmy] };
  for (const c of [...cardsB, ...cardsU]) hintEls[c.el.dataset.kind!] = [c.el, bBuild];
  let hinted: string | null = null;

  const all = [res, tideEl, sys, mapEl, notes, sheetEl, sel, place, dock];

  function setTab(t: typeof tab): void {
    tab = t; ctl.ctx.sound.ui('click'); paint();
  }
  function toggleSheet(on = !sheet): void {
    sheet = on; ctl.ctx.sound.ui('click');
    if (on && !wide.matches && ctl.building()) ctl.clear();
    paint();
  }

  // ---- Auswahlfeld ---------------------------------------------------------
  let sig = '';
  let live: () => void = () => {};
  function hpBar(): { el: HTMLElement; set(f: number): void } {
    const f = h('i'), el = h('span', { class: 'hp' }, f);
    return { el, set(v) { css(f, 'transform', `scaleX(${clamp(v, 0, 1).toFixed(3)})`); cls(el, 'mid', v < 0.6 && v >= 0.3); cls(el, 'low', v < 0.3); } };
  }
  function selection(): void {
    const l = ctl.list(), us = l.filter(e => e.side === 0 && !e.isBuilding), one = l.length === 1 ? l[0]! : null;
    const kinds = unitKinds.filter(k => us.some(e => e.kind === k));
    const s = !l.length ? '' : one ? `1:${one.id}:${one.progress >= 1}` : kinds.join();
    if (s !== sig) { sig = s; build(one, kinds); }
    show(sel, !!s && !ctl.view.ghost && (wide.matches || !sheet));
    live();
  }
  function build(one: Entity | null, kinds: UnitKind[]): void {
    live = () => {};
    if (!one && !kinds.length) { sel.replaceChildren(); return; }
    const close = mini('zu', 'Abwählen', () => ctl.clear());
    const enemy = one?.side === 1, building = !!one?.isBuilding;
    cls(sel, 'enemy', enemy); cls(sel, 'bld', building && !enemy);

    const bAtk = btn('angriff', 'Angriff', () => ctl.setMode('attack', ctl.touch)), bStop = btn('stopp', 'Stopp', () => ctl.stop());
    const fighters = kinds.some(k => k !== 'sammler');
    const acts = h('div', { class: 'acts' }, !building && !enemy && fighters ? bAtk : null, !building && !enemy ? bStop : null);
    const mode = () => { attr(bAtk, 'aria-pressed', String(ctl.mode === 'attack')); };

    if (one) {
      const d = defOf(one.kind), hp = hpBar(), sub = h('span', { class: 'sub' }), nums = h('span', { class: 'nums' });
      const info = h('div', { class: 'who' }, icon(kindIcon(one.kind)), h('div', {}, h('div', { class: 'who-h' }, h('b', {}, d.name), nums), hp.el, sub));
      const prod = !enemy && building && one.progress >= 1 ? trainables(one.kind) : [];
      if (building && !enemy) {
        if (prod.length) { const r = btn('sammelpunkt', 'Ziel', () => ctl.setMode('rally')); r.title = 'Sammelpunkt für neue Maschinen'; acts.append(r); hintRally = () => attr(r, 'aria-pressed', String(ctl.mode === 'rally')); } else hintRally = () => {};
        if (one.kind !== 'leuchtfeuer') acts.append(sell(one.id));
      } else hintRally = () => {};
      const cards = prod.map(k => ({ k, c: card(k, () => ctl.train(k, one.id)) }));
      const q = h('div', { class: 'queue', 'aria-label': 'Warteschlange' });
      const slots = prod.length ? Array.from({ length: 6 }, (_, i) => {
        const pic = h('span', { class: 'qi' }), fill = h('i', { class: 'fill' });
        const b = h('button', { type: 'button', class: 'slot', hidden: true, click: () => { if (ctl.send({ type: 'cancelTrain', buildingId: one.id, index: i })) ctl.ctx.sound.ui('click'); }, mousedown: noFocus }, fill, pic, icon('zu', 'x'));
        q.append(b); return { b, pic, fill, k: '' };
      }) : [];
      const more = h('span', { class: 'more' }), empty = h('span', { class: 'sub' }, 'Nichts in Arbeit'); if (prod.length) q.append(more, empty);
      sel.replaceChildren(h('div', { class: 'sel-h' }, info, acts, close), ...(prod.length ? [h('div', { class: `cards n${prod.length}` }, ...cards.map(c => c.c.el)), q] : []));
      live = () => {
        const e = ctl.state.entities.get(one.id); if (!e) return;
        hp.set(e.hp / e.maxHp); txt(nums, `${Math.ceil(e.hp)} / ${e.maxHp}`);
        const def = defOf(e.kind);
        txt(sub, enemy ? 'Rostbund' : building ? (e.progress < 1 ? `Im Bau, ${Math.floor(e.progress * 100)} %` : prod.length && ctl.mode === 'rally' ? 'Wähle das Ziel für neue Maschinen' : !prod.length ? def.info : e.queue.length ? `Baut ${UNITS[e.queue[0]!.kind].name}` : 'Bereit')
          : `${STATE[e.state]}${e.kind === 'sammler' ? `, ${Math.floor(e.cargo)} von ${UNITS.sammler.capacity} Salz` : ''}${e.wading ? ', im Wasser' : ''}`);
        mode(); hintRally();
        const S = ctl.state.players[0].salt;
        cards.forEach(({ k, c }, i) => c.set(S < UNITS[k].cost, e.queue.filter(x => x.kind === k).length, e.queue[0]?.kind === k ? clamp(e.queue[0].progress, 0, 1) : 0, ctl.touch ? '' : KEYS[i]!));
        slots.forEach((sl, i) => {
          const it = e.queue[i]; show(sl.b, !!it); if (!it) return;
          if (sl.k !== it.kind) { sl.k = it.kind; sl.pic.replaceChildren(icon(kindIcon(it.kind))); attr(sl.b, 'aria-label', `${UNITS[it.kind].name} abbrechen`); }
          css(sl.fill, 'transform', `scaleX(${clamp(it.progress, 0, 1).toFixed(3)})`);
        });
        show(more, e.queue.length > 6); txt(more, `+${e.queue.length - 6}`); show(empty, !e.queue.length && prod.length > 0);
      };
      return;
    }
    const chips = kinds.map(k => {
      const n = h('b'), hp = hpBar();
      const b = h('button', { type: 'button', class: 'unit', 'aria-label': `Nur ${UNITS[k].name} wählen`, title: `Nur ${UNITS[k].name}`, click: () => ctl.select(ctl.units().filter(e => e.kind === k).map(e => e.id)), mousedown: noFocus }, icon(kindIcon(k)), n, hp.el);
      return { k, n, hp, b };
    });
    sel.replaceChildren(h('div', { class: 'sel-h' }, h('div', { class: 'units' }, ...chips.map(c => c.b)), acts, close));
    live = () => {
      const us = ctl.units(); mode();
      for (const c of chips) { const a = us.filter(e => e.kind === c.k); txt(c.n, a.length); c.hp.set(a.reduce((s, e) => s + e.hp, 0) / Math.max(1, a.reduce((s, e) => s + e.maxHp, 0))); }
    };
  }
  let hintRally: () => void = () => {};
  function sell(id: number): HTMLButtonElement {
    let t = 0;
    const b = btn('verkaufen', 'Abriss', () => {
      if (t) { clearTimeout(t); t = 0; if (ctl.send({ type: 'sell', buildingId: id })) ctl.ctx.sound.ui('click'); return; }
      b.classList.add('armed'); b.lastElementChild!.textContent = 'Sicher?';
      t = window.setTimeout(() => { t = 0; b.classList.remove('armed'); b.lastElementChild!.textContent = 'Abriss'; }, 3000);
    });
    b.title = 'Abreißen und einen Teil des Salzes zurückbekommen';
    return b;
  }

  // ---- Zahlen ----------------------------------------------------------------
  let shown = ctl.state.players[0].salt, lastSalt = shown, lowPower = false;
  function numbers(): void {
    const p = ctl.state.players[0];
    if (p.salt !== lastSalt) {
      const d = Math.round(p.salt - lastSalt); lastSalt = p.salt;
      if (d) { txt(delta, d > 0 ? `+${d}` : `−${-d}`); cls(delta, 'neg', d < 0); delta.animate([{ opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], 1500); }
    }
    const gap = p.salt - shown; shown = Math.abs(gap) < 2 || reducedMotion() ? p.salt : shown + gap * 0.45;
    txt(salt, num(shown));
    txt(power, `${p.powerUsed}/${p.powerMade}`); txt(units, `${p.unitCount}/${p.unitCap}`);
    const low = p.powerUsed > p.powerMade; cls(powerChip, 'low', low);
    if (low && !lowPower) ctl.notify('Strom ist knapp. Baue eine Gezeitenmühle.', 'warn');
    lowPower = low;
  }
  function paint(): void {
    const w = wide.matches, ghost = ctl.view.ghost, S = ctl.state.players[0].salt, prod = !!ctl.producer();
    if (!w && sheet && ctl.building()) sheet = false;
    show(sheetEl, sheet && (w || !ghost)); attr(bBuild, 'aria-expanded', String(sheet));
    show(gridB, tab === 'bau'); show(gridU, tab !== 'bau'); attr(tB, 'aria-selected', String(tab === 'bau')); attr(tU, 'aria-selected', String(tab !== 'bau'));
    const k = (i: number) => (ctl.touch || prod ? '' : KEYS[i]!);
    cardsB.forEach((c, i) => {
      const kd = BUILD_ORDER[i]!, wip = ctl.own(e => e.kind === kd && e.progress < 1);
      c.set(S < BUILDINGS[kd].cost, 0, wip.length ? Math.max(...wip.map(e => e.progress)) : 0, k(i)); cls(c.el, 'on', ghost?.kind === kd);
    });
    cardsU.forEach((c, i) => {
      const u = unitKinds[i]!; let n = 0, pr = 0, have = false;
      for (const e of ctl.state.entities.values()) if (e.side === 0 && e.kind === UNITS[u].from) { if (e.progress >= 1) have = true; for (const q of e.queue) if (q.kind === u) n++; if (e.queue[0]?.kind === u) pr = Math.max(pr, e.queue[0].progress); }
      c.set(S < UNITS[u].cost, n, clamp(pr, 0, 1), k(i)); cls(c.el, 'locked', !have);
    });
    selection();
    show(place, !!ghost && ctl.touch);
    show(dock, !(ghost && ctl.touch) || w);
    if (ghost) { txt(pName, BUILDINGS[ghost.kind].name); txt(pWhy, ghost.ok ? 'Platz frei. Zum Verschieben ziehen.' : ctl.ghostReason); cls(place, 'bad', !ghost.ok); attr(pOk, 'aria-disabled', String(!ghost.ok)); }
    // Hinweis des Lehrers: Karte markieren, sonst den Knopf, der dorthin führt
    const target = hinted ? (hintEls[hinted] ?? []).find(e => e.offsetParent && !e.hidden) ?? null : null;
    for (const e of [bIdle, bArmy, bBuild, ...cardsB.map(c => c.el), ...cardsU.map(c => c.el)]) cls(e, 'hint', e === target);
  }

  // ---- Meldungen -------------------------------------------------------------
  const open = new Map<string, { el: HTMLElement; t: number }>();
  const drop = (text: string) => { const o = open.get(text); if (o) { clearTimeout(o.t); o.el.remove(); open.delete(text); } };
  function toast(text: string, kind: 'info' | 'warn' | 'alarm' = 'info', at?: Vec2): void {
    const life = kind === 'info' ? 2800 : 4500, old = open.get(text);
    if (old) { clearTimeout(old.t); old.t = window.setTimeout(() => drop(text), life); return; }
    const body = [icon(kind === 'info' ? 'welle' : 'alarm'), h('span', {}, text)];
    const el = at ? h('button', { type: 'button', class: `toast ${kind}`, click: () => { hooks.jump(at); drop(text); }, mousedown: noFocus }, ...body, h('em', {}, 'Hin'))
      : h('div', { class: `toast ${kind}` }, ...body);
    toasts.append(el);
    open.set(text, { el, t: window.setTimeout(() => drop(text), life) });
    const max = innerHeight < 500 || innerWidth < 500 ? 2 : 3;
    while (open.size > max) drop(open.keys().next().value!);
  }
  const onWide = () => { sheet = wide.matches; paint(); };
  wide.addEventListener('change', onWide);

  return {
    els: all, notes,
    update() { numbers(); show(idleBadge, ctl.idleHarvesters().length > 0); txt(idleBadge, ctl.idleHarvesters().length); paint(); },
    paint, toast, toggleSheet,
    hint(id: string | null) { hinted = id; },
    speed(v: number) { show(speedTag, v !== 1); txt(speedTag, `${String(v).replace('.', ',')}x`); },
    get sheetOpen() { return sheet; }, get wide() { return wide.matches; },
    hotkey(i: number): boolean {
      const p = ctl.producer();
      if (p) { const u = trainables(p.kind)[i]; if (u) ctl.train(u, p.id); return !!u; }
      if (!sheet) return false;
      if (tab === 'bau') ctl.startPlacing(BUILD_ORDER[i] as BuildingKind); else if (unitKinds[i]) ctl.train(unitKinds[i]!);
      return true;
    },
    dispose() { wide.removeEventListener('change', onWide); for (const k of [...open.keys()]) drop(k); },
  };
}
