import { BUILDINGS, BUILD_ORDER, FACTIONS, POWERS, TECHS, TECH_COST, TECH_IDS, UNITS, buildsKind, chefsOf, costOf, isSuper, madeAt, techStep, unitsOf } from '../shared/data';
import type { BuildingKind, ChefId, FactionId, PowerId, TechId, UnitKind } from '../shared/types';
import { chefMini, chefRow } from './chefs';
import { h } from './dom';
import { icon, kindIcon, powerIcon, techIcon } from './icons';
import { screen, type Nav, type Route } from './screen';
import { flag, sicon } from './screen-icons';

export const NATIONS = Object.keys(FACTIONS) as FactionId[];
/** Taste der ersten und zweiten Kommandofähigkeit (KeyboardEvent.code und Aufschrift) */
export const POWER_KEYS = [['KeyN', 'N'], ['KeyM', 'M'], ['Period', 'Punkt']] as const;
/** „Die Halmark“, „Varnholt“: Name als Satzanfang */
export const nominative = (f: FactionId): string => { const s = FACTIONS[f].accusative; return s[0]!.toUpperCase() + s.slice(1); };

const price = (n: number): HTMLElement => h('span', { class: 'cost' }, icon('salz'), n.toLocaleString('de-DE'));
const powerText = (id: PowerId): string => POWERS[id].site ? `${POWERS[id].info} Lädt am Bauwerk „${BUILDINGS[POWERS[id].site].name}“ ${POWERS[id].cooldown} Sekunden, danach jedes Mal schneller. Gegenmittel: ${POWERS[id].counter}` : `${POWERS[id].info} Danach dauert es ${POWERS[id].cooldown} Sekunden, bis sie wieder bereit ist.`;

/** Auswahl eines Volks; off nennt ein gesperrtes Volk, etwa weil beide Seiten sonst dieselbe Farbe hätten */
export function nationPick(label: string, value: FactionId, pick: (f: FactionId) => void, off?: { f: FactionId; why: string }): HTMLElement {
  const open = NATIONS.filter(f => f !== off?.f);
  const cards = new Map(NATIONS.map(f => {
    const no = off?.f === f;
    return [f, h('button', { type: 'button', role: 'radio', class: 'foe', disabled: no, 'data-nation': f, 'aria-checked': String(f === value), tabindex: f === value ? '0' : '-1', click: () => pick(f), keydown: (e: KeyboardEvent) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0; if (!d) return;
      e.preventDefault(); pick(open[(open.indexOf(f) + d + open.length) % open.length]!);
    } }, flag(f), h('b', {}, FACTIONS[f].name), no ? h('span', {}, off!.why) : null)] as const;
  }));
  return h('div', { class: 'foes', role: 'radiogroup', 'aria-label': label }, ...cards.values());
}

/** Spielstil, Einheiten und Fähigkeiten eines Volks in Kurzform */
export function nationCard(f: FactionId, chef: ChefId | null = null): HTMLElement {
  const d = FACTIONS[f];
  return h('div', { class: 'nation' },
    h('p', {}, h('b', {}, d.style)), h('p', { class: 'soft' }, d.info),
    h('h3', {}, 'Einheiten'), h('ul', { class: 'chips' }, ...unitsOf(f, chef).map(k => h('li', { title: UNITS[k].info }, icon(kindIcon(k)), h('span', {}, UNITS[k].name)))),
    h('h3', {}, 'Kommandofähigkeiten'), h('ul', { class: 'lex' }, ...d.powers.map(powerRow)));
}
const powerRow = (id: PowerId): HTMLElement => h('li', {}, icon(powerIcon(id)), h('div', {}, h('b', {}, POWERS[id].name), h('span', {}, powerText(id))), isSuper(id) ? null : price(POWERS[id].cost));
/** alle Einheiten und Fähigkeiten eines Volks mit Beschreibung und Preis */
export function nationLex(f: FactionId, chef: ChefId | null = null): HTMLElement[] {
  return [h('h2', {}, 'Kommandanten'), h('ul', { class: 'chef-l' }, ...chefsOf(f).map(c => h('li', {}, ...chefRow(c)))), h('h2', {}, 'Einheiten'), h('ul', { class: 'lex' }, ...unitsOf(f, chef).map(k => h('li', {}, icon(kindIcon(k)), h('div', {}, h('b', {}, UNITS[k].name), h('span', {}, UNITS[k].info)), price(costOf(f, k, 1, chef))))),
    h('h2', {}, 'Kommandofähigkeiten'), h('ul', { class: 'lex' }, ...FACTIONS[f].powers.map(powerRow))];
}

export interface TechOptions {
  buildings: readonly BuildingKind[]; units: readonly UnitKind[]; powers: readonly PowerId[];
  /** in der Partie: was schon steht */
  has?(b: BuildingKind): boolean;
  /** in der Partie: erforschte Stufen */
  tier?(t: TechId): number;
  /** in Missionen fehlt die Forschung an eigenen Waffen */
  mission?: boolean;
  /** Kommandant, dessen Preise und Einheiten gelten */
  chef?: ChefId | null;
}
export const fullTech = (f: FactionId, chef: ChefId | null = null): TechOptions => ({ chef, buildings: BUILD_ORDER.filter(b => buildsKind(f, b)), units: unitsOf(f, chef), powers: FACTIONS[f].powers });

/** Der Tech-Baum als gedruckte Tafel: jede Stufe nennt, was ihr Gebäude möglich macht. Folgt allein den Angaben in data.ts. */
export function techTree(f: FactionId, o: TechOptions): HTMLElement {
  if (!o.buildings.length && !o.units.length) return h('p', { class: 'soft' }, 'In dieser Mission baust du nichts. Du führst nur die Truppe, die schon da ist.');
  const all: BuildingKind[] = ['kommando', ...BUILD_ORDER.filter(b => o.buildings.includes(b) || o.has?.(b))];
  const needs = (d: { needs?: BuildingKind[] }) => (d.needs ?? []).filter(b => all.includes(b));
  /** Gebäude, das die Einheit in diesem Baum hervorbringt */
  const work = (k: UnitKind): BuildingKind => (all.includes(UNITS[k].from) ? undefined : all.find(b => madeAt(k, b))) ?? UNITS[k].from;
  const item = (ic: Element, name: string, cost: number | null, sub = '', done = false) => h('li', { class: done ? 'done' : '' }, ic, h('span', {}, name, sub ? h('small', {}, sub) : null), cost === null ? null : price(cost));
  const group = (title: string, items: HTMLElement[]) => (items.length ? [h('h4', {}, title), h('ul', {}, ...items)] : []);
  const steps = all.flatMap(b => {
    const next = all.filter(k => k !== 'kommando' && (b === 'kommando' ? !needs(BUILDINGS[k]).length : needs(BUILDINGS[k]).includes(b)));
    const makes = o.units.filter(k => work(k) === b && !needs(UNITS[k]).length), later = o.units.filter(k => needs(UNITS[k]).includes(b));
    const powers = o.powers.filter(p => (POWERS[p].site ?? 'lage') === b);
    if (!next.length && !makes.length && !later.length && !powers.length) return [];
    const built = !!o.has?.(b);
    const unit = (sub: boolean) => (k: UnitKind) => item(icon(kindIcon(k)), UNITS[k].name, costOf(f, k, 1, o.chef ?? null), sub ? `aus: ${BUILDINGS[work(k)].name}` : '');
    return [h('li', { class: `step ${built ? 'built' : ''}` },
      h('div', { class: 'step-h' }, h('span', { class: 'step-i' }, icon(kindIcon(b))), h('b', {}, BUILDINGS[b].name), o.has ? h('span', { class: 'step-s' }, built ? icon('ok') : sicon('schloss'), built ? 'steht' : 'fehlt') : null),
      ...group('Bringt hervor', makes.map(unit(false))),
      ...group('Schaltet Einheiten frei', later.map(unit(true))),
      ...group('Schaltet Fähigkeiten frei', powers.map(p => item(icon(powerIcon(p)), POWERS[p].name, isSuper(p) ? null : POWERS[p].cost))),
      ...group(b === 'kommando' ? 'Von Anfang an baubar' : 'Schaltet Gebäude frei', next.map(k => item(icon(kindIcon(k)), BUILDINGS[k].name, BUILDINGS[k].cost, '', !!o.has?.(k)))))];
  });
  const lab = all.includes('lage') ? [h('h3', { class: 'tech-h' }, 'Forschung im Lagezentrum'), h('ol', { class: 'steps' }, ...TECH_IDS.filter(t => t !== 'spezial' || !o.mission).map(t => {
    const n = o.tier?.(t) ?? 0;
    return h('li', { class: `step ${n >= 4 ? 'built' : ''}` },
      h('div', { class: 'step-h' }, h('span', { class: 'step-i' }, icon(techIcon(t))), h('b', {}, TECHS[t].name), o.tier ? h('span', { class: 'step-s' }, `${n} von 4`) : null),
      h('ul', { class: 'tiers' }, ...[1, 2, 3, 4].map(i => { const s = techStep(t, i, f); return item(i <= n ? icon('ok') : h('b', { class: 'tier-n' }, String(i)), s.name, TECH_COST[i - 1]!, s.info, i <= n); })));
  }))] : [];
  return h('div', { class: 'tech paper' }, h('ol', { class: 'steps' }, ...steps), ...lab);
}

/** Technikbaum als eigener Bildschirm, erreichbar aus Gefecht und Anleitung */
export function buildTech(nav: Nav, r: Extract<Route, { s: 'tech' }>): HTMLElement {
  const body = h('div', { class: 'tech-b' });
  const draw = (focus = false) => {
    const pick = nationPick('Volk', r.faction, f => { r.faction = f; r.chef = null; draw(true); }), chef = r.chef ?? null;
    const lead = chefMini('Kommandant', r.faction, chef, 'Ohne', c => { r.chef = c; draw(); body.querySelector<HTMLElement>('.chefs-s [aria-checked="true"]')?.focus({ preventScroll: true }); });
    body.replaceChildren(pick, lead, techTree(r.faction, fullTech(r.faction, chef)), h('section', { class: 'block two' }, ...nationLex(r.faction, chef)));
    if (focus) pick.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({ preventScroll: true });
  };
  draw();
  return screen(nav, 'Technikbaum', 'techs', [body]);
}
