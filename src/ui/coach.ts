import type { Controller } from './controller';
import { h, txt } from './dom';
import { icon } from './icons';
import { save, settings } from './settings';

interface Step { touch: string; mouse: string; hint?: string; done(c: Controller): boolean }
const mine = (c: Controller, k: string) => c.own(e => e.kind === k).length;

const STEPS: Step[] = [
  { touch: 'Tippe einen Sammler an oder unten auf „Sammler“.', mouse: 'Klicke einen Sammler an.', hint: 'idle', done: c => c.units().some(e => e.kind === 'sammler') },
  { touch: 'Tippe jetzt auf Salzkristalle. Der Sammler erntet sie.', mouse: 'Rechtsklick auf Salzkristalle: Der Sammler erntet sie.', done: c => c.did.harvest },
  { touch: 'Tippe auf „Bauen“ und setze eine Gezeitenmühle für Strom.', mouse: 'Baue eine Gezeitenmühle für Strom.', hint: 'muehle', done: c => mine(c, 'muehle') > 0 },
  { touch: 'Baue eine Werft für Kampfmaschinen.', mouse: 'Baue eine Werft für Kampfmaschinen.', hint: 'werft', done: c => mine(c, 'werft') > 0 },
  { touch: 'Tippe die fertige Werft an und baue einen Strandläufer.', mouse: 'Klicke die fertige Werft an und baue einen Strandläufer.', hint: 'laeufer', done: c => c.did.train },
  { touch: 'Wähle „Armee“, dann „Angriff“ und tippe ins Gelände, um den Rostbund zu suchen.', mouse: 'Wähle „Armee“, drücke A und klicke ins Gelände, um den Rostbund zu suchen.', hint: 'army', done: c => c.did.attack },
];

export function createCoach(ctl: Controller, slot: HTMLElement, hint: (id: string | null) => void): { update(): void } {
  if (settings.coachDone) return { update() {} };
  const steps = STEPS.filter(s => s.hint !== 'muehle' || !mine(ctl, 'muehle'));
  let i = 0, over = false;
  const n = h('span', { class: 'coach-n' }), t = h('p');
  const end = () => { over = true; el.remove(); hint(null); save({ coachDone: true }); };
  const el = h('div', { class: 'coach panel' }, icon('buch'), h('div', {}, n, t),
    h('button', { type: 'button', class: 'mini', 'aria-label': 'Tipps ausblenden', click: end }, icon('zu')));
  slot.prepend(el);
  return {
    update() {
      if (over) return;
      let moved = false;
      // Wer vorausspielt, überspringt die erledigten Tipps
      for (let j = steps.length - 1; j >= i; j--) if (steps[j]!.done(ctl)) { i = j + 1; moved = true; break; }
      const s = steps[i];
      if (!s) { end(); ctl.notify('Gut gemacht. Jetzt gehört die Küste dir.'); return; }
      txt(n, `Tipp ${i + 1} von ${steps.length}`); txt(t, ctl.touch ? s.touch : s.mouse);
      hint(s.hint ?? null);
      if (moved) { el.classList.remove('step'); requestAnimationFrame(() => el.classList.add('step')); }
    },
  };
}
