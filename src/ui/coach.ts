import { BUILDINGS, POWERS, UNITS } from '../shared/data';
import type { BuildingKind, UnitKind } from '../shared/types';
import { builder, type Controller } from './controller';
import { h, txt } from './dom';
import { icon } from './icons';
import { button } from './overlay';
import { save, settings } from './settings';

import { ich } from '../shared/seite';
interface Step { touch: string | ((c: Controller) => string); mouse: string | ((c: Controller) => string); /** hervorgehobenes Bedienelement */ hint?: string; needs?: BuildingKind | UnitKind; /** zählt erst, wenn der Tipp an der Reihe ist */ live?: boolean; done(c: Controller): boolean }
const mine = (c: Controller, k: BuildingKind) => c.own(e => e.kind === k).length;
const L = UNITS.laster.name, W = UNITS.bauwagen.name, K = BUILDINGS.kaserne.name, F = BUILDINGS.fabrik.name;

/** Kann gerade jemand bauen? Sonst sagt der Tipp, worauf man wartet. */
const idle = (c: Controller): boolean => !c.builders().length || !!c.crew().length || c.freeBuilders().length > 0;
const BUSY = `Dein ${W} arbeitet noch. Sobald es fertig ist, geht es mit dem nächsten Gebäude weiter.`;

const build = (kind: BuildingKind, why: string): Step => ({
  touch: c => (idle(c) ? `${why} Tippe ${c.crew().length ? '' : `auf „${W}“, dann `}auf „${BUILDINGS[kind].name}“. Zieh die Vorschau an ihren Platz, langes Drücken dreht sie, „Hier bauen“ startet den Bau.` : BUSY),
  mouse: c => (idle(c) ? `${why} Klicke ${c.crew().length ? 'unten ' : `auf ein ${W}, dann `}auf „${BUILDINGS[kind].name}“ und auf einen freien Platz. Das Mausrad dreht die Vorschau.` : BUSY),
  hint: kind, needs: kind, done: c => mine(c, kind) > 0,
});
const order = (kind: UnitKind, from: string): Step => ({
  touch: `Tippe das fertige Gebäude „${from}“ an und bestelle dort: ${UNITS[kind].name}.`,
  mouse: `Klicke das fertige Gebäude „${from}“ an und bestelle dort: ${UNITS[kind].name}.`,
  hint: kind, needs: kind, done: c => c.did.trained.has(kind),
});
/** erste Fähigkeit des eigenen Volks erklären; die Wartezeit steht dabei, damit niemand ratlos klickt */
function power(c: Controller, touch: boolean): string {
  const id = c.state.players[ich].powers[0]?.id; if (!id) return '';
  const p = POWERS[id], why = c.whyNotPower(id), name = `„${p.name}“`;
  if (why && !c.aiming) return `Das Lagezentrum schaltet die Fähigkeit ${name} frei. ${why}`;
  return `Die Fähigkeit ${name} ist bereit. ${touch ? 'Tippe auf den runden Knopf rechts' : 'Klicke auf den Knopf rechts unten oder drücke die Taste N'}${p.r ? `, setze den Kreis auf ein dunkles Gebiet und ${touch ? 'tippe auf „Auslösen“' : 'klicke dort'}.` : '.'}`;
}
const STEPS: Step[] = [
  { touch: `Tippe unten auf „${W}“. Jedes Gebäude errichtest du mit so einem Fahrzeug.`, mouse: `Klicke unten auf „${W}“ oder drücke die Taste D. Jedes Gebäude errichtest du mit so einem Fahrzeug.`, hint: 'crew', needs: 'kaserne', done: c => c.units().some(builder) || mine(c, 'kaserne') > 0 },
  build('kaserne', 'Zuerst brauchst du Soldaten.'),
  order('schuetzen', K),
  { touch: `Tippe unten auf „Laster“. Das wählt einen ${L} aus.`, mouse: `Klicke unten auf „Laster“. Das wählt einen ${L} aus.`, hint: 'idle', done: c => c.did.harvest || c.units().some(e => e.kind === 'laster') },
  { touch: 'Tippe jetzt auf Salzkristalle. Der Laster baut sie ab und bringt sie zur Basis.', mouse: 'Klicke jetzt mit rechts auf Salzkristalle. Der Laster baut sie ab und bringt sie zur Basis.', done: c => c.did.harvest },
  build('fabrik', 'Nun fehlen noch Fahrzeuge.'),
  order('spaeher', F),
  { ...build('kraftwerk', 'Die Basis wächst und braucht mehr Strom.'), needs: 'lage', live: true, done: c => c.state.players[ich].powerMade - c.state.players[ich].powerUsed >= -BUILDINGS.lage.power || mine(c, 'lage') > 0 },
  build('lage', 'Schwere Einheiten und Kommandofähigkeiten brauchen ein Lagezentrum.'),
  { touch: c => power(c, true), mouse: c => power(c, false), hint: 'power', needs: 'lage', done: c => c.did.power },
  { touch: 'Tippe auf „Armee“, dann auf „Angriff“ und danach ins Gelände. Deine Truppe rückt vor und sucht den Gegner.', mouse: 'Klicke auf „Armee“, drücke die Taste A und klicke ins Gelände. Deine Truppe rückt vor und sucht den Gegner.', hint: 'army', done: c => c.did.attack },
];

/**
 * Lehrer für das Tutorial und die erste Mission. Das Tutorial läuft immer,
 * in der Mission bleibt er weg, wenn man ihn schon einmal durchgespielt oder geschlossen hat.
 */
export function createCoach(ctl: Controller, slot: HTMLElement, hint: (id: string | null) => boolean | void, where: 'tutorial' | 'mission' | null, toCampaign: () => void): { update(): void } {
  if (!where || (where === 'mission' && settings.coachDone)) return { update() {} };
  const allowed = ctl.state.mission?.allowed;
  const steps = STEPS.filter(s => !(s.needs && s.needs in BUILDINGS && mine(ctl, s.needs as BuildingKind)) && (!s.needs || !allowed || [...allowed.buildings, ...allowed.units].includes(s.needs as never)));
  const done = steps.map(() => false);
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
      // Wer vorausspielt, überspringt nur, was er schon getan hat
      steps.forEach((s, j) => { done[j] ||= (!s.live || j === i) && s.done(ctl); });
      const was = i; while (done[i]) i++;
      const moved = i !== was;
      const s = steps[i];
      if (!s) { finish(); return; }
      txt(n, `Tipp ${i + 1} von ${steps.length}`); const say = ctl.touch ? s.touch : s.mouse, verdeckt = hint(s.hint ?? null);
      txt(t, verdeckt ? 'Schließe zuerst die Auswahl mit dem X. Dann sind unten wieder alle Knöpfe da.' : typeof say === 'string' ? say : say(ctl));
      if (moved) { el.classList.remove('coach-pop'); requestAnimationFrame(() => el.classList.add('coach-pop')); }
    },
  };
}
