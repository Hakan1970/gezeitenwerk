import { BUILDINGS, UNITS } from '../shared/data';
import type { BuildingKind, UnitKind } from '../shared/types';
import type { Controller } from './controller';
import { h, txt } from './dom';
import { icon } from './icons';
import { button } from './overlay';
import { save, settings } from './settings';

interface Step { touch: string; mouse: string; hint?: string; needs?: BuildingKind | UnitKind; done(c: Controller): boolean }
const mine = (c: Controller, k: string) => c.own(e => e.kind === k).length;
const S = UNITS.laster.name, M = BUILDINGS.kraftwerk.name, W = BUILDINGS.fabrik.name, L = UNITS.spaeher.name;

const STEPS: Step[] = [
  { touch: `Tippe unten auf „${S}“ oder im Gelände auf eine Einheit dieser Art.`, mouse: `Klicke im Gelände auf eine Einheit der Art „${S}“ oder unten auf den gleichnamigen Knopf.`, hint: 'idle', done: c => c.units().some(e => e.kind === 'laster') },
  { touch: 'Tippe jetzt auf Salzkristalle, um sie zu ernten.', mouse: 'Klicke jetzt mit rechts auf Salzkristalle, um sie zu ernten.', done: c => c.did.harvest },
  { touch: `Ohne Strom läuft nichts. Tippe auf „Bauen“ und setze: ${M}.`, mouse: `Ohne Strom läuft nichts. Baue: ${M}.`, hint: 'kraftwerk', needs: 'kraftwerk', done: c => mine(c, 'kraftwerk') > 0 },
  { touch: `Für eine Truppe brauchst du noch ein Gebäude. Baue: ${W}.`, mouse: `Für eine Truppe brauchst du noch ein Gebäude. Baue: ${W}.`, hint: 'fabrik', needs: 'fabrik', done: c => mine(c, 'fabrik') > 0 },
  { touch: `Tippe das fertige Gebäude „${W}“ an und bestelle: ${L}.`, mouse: `Klicke das fertige Gebäude „${W}“ an und bestelle: ${L}.`, hint: 'spaeher', needs: 'spaeher', done: c => c.did.train },
  { touch: 'Wähle „Armee“, dann „Angriff“ und tippe ins Gelände, um den Gegner zu suchen.', mouse: 'Wähle „Armee“, drücke A und klicke ins Gelände, um den Gegner zu suchen.', hint: 'army', done: c => c.did.attack },
];

/**
 * Lehrer für das Tutorial und die erste Mission. Das Tutorial läuft immer,
 * in der Mission bleibt er weg, wenn man ihn schon einmal durchgespielt oder geschlossen hat.
 */
export function createCoach(ctl: Controller, slot: HTMLElement, hint: (id: string | null) => void, where: 'tutorial' | 'mission' | null, toCampaign: () => void): { update(): void } {
  if (!where || (where === 'mission' && settings.coachDone)) return { update() {} };
  const allowed = ctl.state.mission?.allowed;
  const steps = STEPS.filter(s => !(s.hint === 'kraftwerk' && mine(ctl, 'kraftwerk')) && (!s.needs || !allowed || [...allowed.buildings, ...allowed.units].includes(s.needs as never)));
  let i = 0, over = false;
  const n = h('span', { class: 'coach-n' }), t = h('p'), body = h('div', {}, n, t);
  const end = () => { over = true; el.remove(); hint(null); save({ coachDone: true }); };
  const el = h('div', { class: 'coach panel' }, icon('buch'), body,
    h('button', { type: 'button', class: 'mini', 'aria-label': 'Tipps ausblenden', click: end }, icon('zu')));
  slot.prepend(el);
  function finish(): void {
    if (where === 'mission') { end(); return; }
    over = true; hint(null); save({ coachDone: true });
    n.textContent = 'Tutorial geschafft'; t.textContent = 'Du kannst die Partie zu Ende spielen oder mit der Kampagne beginnen.';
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
