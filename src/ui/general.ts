import { CHEFS, FACTIONS, POWERS, TECHS, TECH_COST, TECH_IDS, TECH_TIME, isSuper, techStep, unitsOf } from '../shared/data';
import { ich } from '../shared/seite';
import type { Kind, TechId, UnitKind } from '../shared/types';
import type { Controller } from './controller';
import { attr, cls, css, h, mmss, show, txt } from './dom';
import { icon, powerIcon } from './icons';
import { foto } from './kartenbild';
import { portrait } from './portraits';
import { flag } from './screen-icons';

/** Motive der vier Stufen je Zweig; was ein Volk nicht hat, ersetzt sein nächstes eigenes */
const MOTIV: Record<Exclude<TechId, 'spezial'>, Kind[]> = {
  trupps: ['schuetzen', 'pioniere', 'raketen', 'elite'], fahrzeuge: ['panzer', 'lkw', 'flak', 'werkstatt'],
  gebaeude: ['kommando', 'fabrik', 'turm', 'kaserne'], versorgung: ['laster', 'kraftwerk', 'lage', 'salzwerk'],
};
const num = (n: number): string => n.toLocaleString('de-DE');

/**
 * Fenster des Kommandanten: links wer führt, rechts alle Zweige der Forschung mit ihren vier Stufen und darunter die Fähigkeiten.
 * Es hält die Partie nicht an. Geforscht wird weiter im Lagezentrum, von hier geht es nur ohne Umweg über das Gebäude.
 */
export function createGeneral(ctl: Controller): { el: HTMLElement; readonly offen: boolean; toggle(an?: boolean): void; update(): void } {
  const st = ctl.state, me = st.players[ich], volk = st.factions[ich], chef = st.chefs[ich];
  const eigen = unitsOf(volk, chef).filter(k => !['bauwagen', 'laster', 'lkw', 'werkstatt', 'elite', 'schuetzen', 'raketen', 'pioniere', 'sanitaeter', 'panzer', 'flak'].includes(k));
  const motiv = (t: TechId, i: number): Kind => (t === 'spezial' ? eigen[i % Math.max(eigen.length, 1)] ?? ('elite' as UnitKind) : MOTIV[t][i]!);
  const lage = h('p', { class: 'ge-l', role: 'status' });

  const zweige = TECH_IDS.filter(t => t !== 'spezial' || !st.mission).map(t => {
    const stand = h('span'), stufen = [1, 2, 3, 4].map(i => {
      const s = techStep(t, i, volk), preis = h('span', { class: 'cost' }, icon('salz'), num(TECH_COST[i - 1]!)), lauf = h('i', { class: 'fill' });
      const el = h('button', { type: 'button', class: 'ge-s', title: s.info, mousedown: (e: Event) => e.preventDefault(), click: () => { if (i === me.tech[t] + 1) { ctl.research(t); update(); } } },
        foto(volk, motiv(t, i - 1)), lauf, h('b', {}, s.name), h('span', { class: 'ge-i' }, s.info), preis, icon('ok', 'ge-ok'));
      return { i, el, preis, lauf, name: s.name, info: s.info };
    });
    const naechste = h('p', { class: 'ge-n' }); return { t, stand, naechste, stufen, el: h('section', { class: 'ge-z', 'aria-label': TECHS[t].name }, h('h3', {}, TECHS[t].name, stand), h('div', { class: 'ge-r' }, ...stufen.map(s => s.el)), naechste) };
  });
  const kraefte = me.powers.map(p => {
    const d = POWERS[p.id], text = h('span', { class: 'ge-i' }), el = h('button', { type: 'button', class: 'ge-p', mousedown: (e: Event) => e.preventDefault(), click: () => { ctl.usePower(p.id); if (ctl.aiming === p.id) toggle(false); } }, icon(powerIcon(p.id)), h('b', {}, d.name), text);
    return { p, el, text, preis: isSuper(p.id) ? 'Superwaffe' : `${num(d.cost)} Salz` };
  });
  const wer = h('header', { class: 'ge-w' }, chef ? portrait(chef) : h('span', { class: 'face' }, flag(volk)),
    h('div', {}, h('b', {}, chef ? CHEFS[chef].name : FACTIONS[volk].name), h('em', {}, chef ? `„${CHEFS[chef].beiname}“, ${FACTIONS[volk].name}` : FACTIONS[volk].style),
      chef ? h('ul', { class: 'pm' }, ...CHEFS[chef].plus.map(t => h('li', { class: 'pl' }, h('i', {}, '+'), h('span', {}, t))), ...CHEFS[chef].minus.map(t => h('li', { class: 'mi' }, h('i', {}, '−'), h('span', {}, t)))) : null));
  const el = h('section', { class: 'general panel', role: 'dialog', 'aria-label': 'Kommandant', hidden: true },
    h('button', { type: 'button', class: 'mini ge-x', 'aria-label': 'Schließen', click: () => toggle(false) }, icon('zu')),
    h('div', { class: 'ge-a' }, wer, h('section', { class: 'ge-k' }, h('h3', {}, 'Fähigkeiten'), ...kraefte.map(k => k.el))),
    h('div', { class: 'ge-b' }, ...zweige.map(z => z.el), lage));

  function update(): void {
    if (el.hidden) return;
    const run = me.research;
    for (const z of zweige) {
      const n = me.tech[z.t], why = ctl.whyNotResearch(z.t); txt(z.stand, `${n} von 4`); { const s = z.stufen[n]; txt(z.naechste, s ? `${s.name}: ${s.info}` : ''); show(z.naechste, !!s); }
      for (const s of z.stufen) {
        const da = s.i <= n, dran = s.i === n + 1, laeuft = dran && run?.tech === z.t, arm = dran && !run && me.salt < TECH_COST[s.i - 1]!;
        attr(s.el, 'data-lage', da ? 'da' : laeuft ? 'laeuft' : dran && !why ? 'frei' : 'zu'); cls(s.el, 'poor', arm); attr(s.el, 'aria-disabled', String(!laeuft && (!dran || !!why)));
        css(s.lauf, 'transform', `scaleX(${laeuft ? run.progress.toFixed(3) : 0})`);
        attr(s.el, 'aria-label', `${s.name}. ${s.info} ${da ? 'Erforscht.' : laeuft ? 'Wird erforscht, drücken bricht ab.' : `${TECH_COST[s.i - 1]} Salz.`}`);
      }
    }
    const t = run ?? null, warum = t ? '' : zweige.map(z => (me.tech[z.t] < 4 ? ctl.whyNotResearch(z.t) : '')).find(w => w && !w.startsWith('Es fehlen')) ?? '';
    txt(lage, t ? `In Arbeit: ${techStep(t.tech, me.tech[t.tech] + 1, volk).name}, noch ${mmss((1 - t.progress) * TECH_TIME[me.tech[t.tech]]!)}. Noch einmal drücken bricht ab.` : warum || 'Drücke die nächste Stufe eines Zweigs, um sie zu erforschen.');
    for (const k of kraefte) {
      const why = ctl.whyNotPower(k.p.id); show(k.el, true); attr(k.el, 'aria-disabled', String(!!why)); cls(k.el, 'frei', !why); txt(k.text, why || `Bereit. ${k.preis}`);
    }
  }
  function toggle(an = el.hidden): void { if (an !== el.hidden) return; ctl.ctx.sound.ui(an ? 'open' : 'close'); el.hidden = !an; update(); }
  return { el, get offen() { return !el.hidden; }, toggle, update };
}
