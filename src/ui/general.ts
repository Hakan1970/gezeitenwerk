import { CHEFS, FACTIONS, POWERS, TECHS, TECH_COST, TECH_IDS, TECH_TIME, isSuper, techStep, unitsOf } from '../shared/data';
import { RAENGE, RANG_AB, RANG_MAX, VORTEILE, rangFortschritt, stufe, vorteileVon } from '../shared/vorteile';
import { ich } from '../shared/seite';
import type { Kind, TechId, UnitKind } from '../shared/types';
import type { Controller } from './controller';
import { attr, cls, css, h, mmss, show, txt } from './dom';
import { icon, powerIcon, vorteilIcon } from './icons';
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
 * Fenster des Kommandanten: links wer führt und seine Fähigkeiten, rechts die Tafel der Generalspunkte oder alle Zweige der Forschung mit ihren vier Stufen.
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
  // ---- Generalspunkte: Rang, Fortschritt und die Tafel des Volks, nach dem nötigen Rang geordnet
  const sterne = Array.from({ length: RANG_MAX }, () => icon('ruhm')), rangName = h('b'), rangText = h('span'), balken = h('i', { class: 'fill' }), frei = h('strong', { class: 'gp-n' }), freiText = h('span');
  const karten = (me.rang ? vorteileVon(volk, chef) : []).map(id => {
    const d = VORTEILE[id], text = h('span', { class: 'ge-i' }), punkte = d.stufen.map(() => h('i')), schild = h('span', { class: 'gp-r' });
    const el = h('button', { type: 'button', class: `gp-k${d.chef ? ' eigen' : ''}`, 'data-vorteil': id, mousedown: (e: Event) => e.preventDefault(), click: () => { ctl.nimm(id); update(); } },
      h('span', { class: 'gp-z' }, icon(vorteilIcon(id))), h('b', {}, d.name), text, d.stufen.length > 1 ? h('span', { class: 'gp-s', 'aria-hidden': 'true' }, ...punkte) : null, schild);
    return { id, d, el, text, punkte, schild };
  });
  const tafel = h('div', { class: 'gp', hidden: true },
    h('div', { class: 'gp-kopf' }, h('span', { class: 'gp-st', 'aria-hidden': 'true' }, ...sterne), h('div', { class: 'gp-l' }, h('div', {}, rangName, rangText), h('span', { class: 'gp-b' }, balken)), h('div', { class: 'gp-f' }, frei, freiText)),
    ...([1, 3, 5] as const).map(r => { const l = karten.filter(k => k.d.rang === r); return l.length ? h('section', { class: 'gp-z1', 'aria-label': `Ab Rang ${r}` }, h('h3', {}, r === 1 ? 'Von Anfang an' : `Ab Rang ${r}`, h('span', {}, r === 1 ? '' : RAENGE[r - 1]!)), h('div', { class: 'gp-t' }, ...l.map(k => k.el))) : null; }));
  let blatt: 'punkte' | 'forschung' = me.rang ? 'punkte' : 'forschung';
  const reiter = (['punkte', 'forschung'] as const).map(b => { const n = h('span', { class: 'badge', hidden: true }); return { b, n, el: h('button', { type: 'button', role: 'tab', class: 'ge-t', mousedown: (e: Event) => e.preventDefault(), click: () => { blatt = b; ctl.ctx.sound.ui('click'); update(); } }, b === 'punkte' ? 'Generalspunkte' : 'Forschung', n) }; });
  const forschung = h('div', { class: 'ge-f' }, ...zweige.map(z => z.el), lage);

  const kraft = (p: (typeof me.powers)[number]) => {
    const d = POWERS[p.id], text = h('span', { class: 'ge-i' }), el = h('button', { type: 'button', class: 'ge-p', mousedown: (e: Event) => e.preventDefault(), click: () => { ctl.usePower(p.id); if (ctl.aiming === p.id) toggle(false); } }, icon(powerIcon(p.id)), h('b', {}, d.name), text);
    return { p, el, text };
  };
  const kraefte = me.powers.map(kraft), kasten = h('section', { class: 'ge-k' }, h('h3', {}, 'Fähigkeiten'), ...kraefte.map(k => k.el));
  const wer = h('header', { class: 'ge-w' }, chef ? portrait(chef) : h('span', { class: 'face' }, flag(volk)),
    h('div', {}, h('b', {}, chef ? CHEFS[chef].name : FACTIONS[volk].name), h('em', {}, chef ? `„${CHEFS[chef].beiname}“, ${FACTIONS[volk].name}` : FACTIONS[volk].style),
      chef ? h('ul', { class: 'pm' }, ...CHEFS[chef].plus.map(t => h('li', { class: 'pl' }, h('i', {}, '+'), h('span', {}, t))), ...CHEFS[chef].minus.map(t => h('li', { class: 'mi' }, h('i', {}, '−'), h('span', {}, t)))) : null));
  const el = h('section', { class: 'general panel', role: 'dialog', 'aria-label': 'Kommandant', hidden: true },
    h('button', { type: 'button', class: 'mini ge-x', 'aria-label': 'Schließen', click: () => toggle(false) }, icon('zu')),
    h('div', { class: 'ge-a' }, wer, kasten),
    h('div', { class: 'ge-b' }, me.rang ? h('div', { class: 'ge-tabs', role: 'tablist' }, ...reiter.map(r => r.el)) : null, tafel, forschung));

  function update(): void {
    if (el.hidden) return;
    const run = me.research;
    show(tafel, blatt === 'punkte'); show(forschung, blatt === 'forschung');
    for (const r of reiter) { attr(r.el, 'aria-selected', String(r.b === blatt)); const n = r.b === 'punkte' ? me.punkte : 0; show(r.n, n > 0); txt(r.n, n); }
    if (me.rang) {
      sterne.forEach((s, i) => cls(s, 'an', i < me.rang)); txt(rangName, RAENGE[me.rang - 1]!); css(balken, 'transform', `scaleX(${rangFortschritt(me).toFixed(3)})`);
      txt(rangText, me.rang >= RANG_MAX ? 'Höchster Rang' : `Noch ${num(Math.ceil(RANG_AB[me.rang]! - me.ruhm))} Ruhm bis Rang ${me.rang + 1}`);
      txt(frei, me.punkte); txt(freiText, me.punkte === 1 ? 'Punkt frei' : 'Punkte frei'); cls(frei, 'an', me.punkte > 0);
      for (const k of karten) {
        const n = stufe(me.vorteile, k.id), voll = n >= k.d.stufen.length, why = ctl.whyNotVorteil(k.id), naechste = k.d.stufen[Math.min(n, k.d.stufen.length - 1)]!;
        attr(k.el, 'data-lage', voll ? 'da' : !why ? 'frei' : me.rang < k.d.rang ? 'zu' : 'warten'); attr(k.el, 'aria-disabled', String(!!why)); cls(k.el, 'halb', n > 0 && !voll);
        txt(k.text, naechste); k.punkte.forEach((p, i) => cls(p, 'an', i < n));
        txt(k.schild, voll ? 'Genommen' : k.d.chef ? 'Nur ' + CHEFS[k.d.chef].name : n ? `Stufe ${n} von ${k.d.stufen.length}` : '');
        attr(k.el, 'aria-label', `${k.d.name}. ${k.d.info} ${naechste}. ${voll ? 'Genommen.' : why || 'Für einen Generalspunkt nehmen.'}`); attr(k.el, 'title', `${k.d.info}${why && !voll ? ` ${why}` : ''}`);
      }
    }
    for (let i = kraefte.length; i < me.powers.length; i++) { const k = kraft(me.powers[i]!); kraefte.push(k); kasten.append(k.el); }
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
      const why = ctl.whyNotPower(k.p.id); show(k.el, true); attr(k.el, 'aria-disabled', String(!!why)); cls(k.el, 'frei', !why); txt(k.text, why || `Bereit. ${isSuper(k.p.id) ? 'Superwaffe' : ctl.powerCost(k.p.id) ? `${num(ctl.powerCost(k.p.id))} Salz` : 'Kostet nichts.'}`);
    }
  }
  function toggle(an = el.hidden): void { if (an !== el.hidden) return; ctl.ctx.sound.ui(an ? 'open' : 'close'); if (an && me.punkte) blatt = 'punkte'; el.hidden = !an; update();
    // Auf kleinen Bildschirmen steht die Tafel unter dem Porträt: mit freien Punkten gleich dorthin
    if (an) { if (me.punkte && el.scrollHeight > el.clientHeight + 40 && innerWidth < 700) reiter[0]!.el.parentElement!.scrollIntoView({ block: 'start' }); else el.scrollTop = 0; }
  }
  return { el, get offen() { return !el.hidden; }, toggle, update };
}
