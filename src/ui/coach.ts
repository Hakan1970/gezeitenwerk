import { BUILDINGS, UNITS } from '../shared/data';
import type { BuildingKind, UnitKind } from '../shared/types';
import type { Controller } from './controller';
import { h, txt } from './dom';
import { icon } from './icons';
import { button } from './overlay';
import { save, settings } from './settings';

interface Step { touch: string; mouse: string; /** hervorgehobenes Bedienelement */ hint?: string; needs?: BuildingKind | UnitKind; done(c: Controller): boolean }
const mine = (c: Controller, k: BuildingKind) => c.own(e => e.kind === k).length;
const L = UNITS.laster.name, K = BUILDINGS.kaserne.name, F = BUILDINGS.fabrik.name;

const build = (kind: BuildingKind, why: string): Step => ({
  touch: `${why} Tippe auf „Bauen“, dann auf „${BUILDINGS[kind].name}“, und wähle einen Platz in der Nähe deiner Basis.`,
  mouse: `${why} Klicke unten auf „${BUILDINGS[kind].name}“ und wähle einen Platz in der Nähe deiner Basis.`,
  hint: kind, needs: kind, done: c => mine(c, kind) > 0,
});
const order = (kind: UnitKind, from: string): Step => ({
  touch: `Tippe das fertige Gebäude „${from}“ an und bestelle dort: ${UNITS[kind].name}.`,
  mouse: `Klicke das fertige Gebäude „${from}“ an und bestelle dort: ${UNITS[kind].name}.`,
  hint: kind, needs: kind, done: c => c.did.trained.has(kind),
});
const STEPS: Step[] = [
  { touch: `Tippe unten auf „Laster“. Damit wählst du einen deiner ${L} aus.`, mouse: `Klicke unten auf „Laster“. Damit wählst du einen deiner ${L} aus.`, hint: 'idle', done: c => c.units().some(e => e.kind === 'laster') },
  { touch: 'Tippe jetzt auf Salzkristalle. Der Laster baut sie ab und bringt sie zur Basis.', mouse: 'Klicke jetzt mit rechts auf Salzkristalle. Der Laster baut sie ab und bringt sie zur Basis.', done: c => c.did.harvest },
  build('kaserne', 'Jetzt brauchst du Soldaten.'),
  order('schuetzen', K),
  build('fabrik', 'Nun fehlen noch Fahrzeuge.'),
  order('spaeher', F),
  { touch: 'Tippe auf „Armee“, dann auf „Angriff“ und danach ins Gelände. Deine Truppe rückt vor und sucht den Gegner.', mouse: 'Klicke auf „Armee“, drücke die Taste A und klicke ins Gelände. Deine Truppe rückt vor und sucht den Gegner.', hint: 'army', done: c => c.did.attack },
];

/**
 * Lehrer für das Tutorial und die erste Mission. Das Tutorial läuft immer,
 * in der Mission bleibt er weg, wenn man ihn schon einmal durchgespielt oder geschlossen hat.
 */
export function createCoach(ctl: Controller, slot: HTMLElement, hint: (id: string | null) => void, where: 'tutorial' | 'mission' | null, toCampaign: () => void): { update(): void } {
  if (!where || (where === 'mission' && settings.coachDone)) return { update() {} };
  const allowed = ctl.state.mission?.allowed;
  const steps = STEPS.filter(s => !(s.needs && s.needs in BUILDINGS && mine(ctl, s.needs as BuildingKind)) && (!s.needs || !allowed || [...allowed.buildings, ...allowed.units].includes(s.needs as never)));
  let i = 0, over = false;
  const n = h('span', { class: 'coach-n' }), t = h('p'), body = h('div', {}, n, t);
  const end = () => { over = true; el.remove(); hint(null); save({ coachDone: true }); };
  const el = h('div', { class: 'coach panel' }, icon('buch'), body,
    h('button', { type: 'button', class: 'mini', 'aria-label': 'Tipps ausblenden', click: end }, icon('zu')));
  slot.prepend(el);
  function finish(): void {
    if (where === 'mission') { end(); return; }
    over = true; hint(null); save({ coachDone: true });
    n.textContent = 'Tutorial geschafft'; t.textContent = 'Du kennst jetzt das Wichtigste. Spiele die Partie zu Ende oder beginne die Kampagne.';
    body.append(h('div', { class: 'coach-b' }, button('Weiterspielen', '', end), button('Kampagne', 'prime', toCampaign)));
  }
  return {
    update() {
      if (over) return;
      let moved = false;
      // Wer vorausspielt, überspringt die erledigten Tipps
      for (let j = steps.length - 1; j >= i; j--) if (steps[j]!.done(ctl)) { i = j + 1; moved = true; break; }
      const s = steps[i];
      if (!s) { finish(); return; }
      txt(n, `Tipp ${i + 1} von ${steps.length}`); txt(t, ctl.touch ? s.touch : s.mouse);
      hint(s.hint ?? null);
      if (moved) { el.classList.remove('step'); requestAnimationFrame(() => el.classList.add('step')); }
    },
  };
}
