import { missionById, nextMission } from '../campaign/missions';
import { EPILOG } from '../campaign/epilog';
import { CHEFS, FACTIONS } from '../shared/data';
import type { GameState, UIContext } from '../shared/types';
import { talk } from './briefing';
import { checkpointListe } from './checkpoint-liste';
import { strengthChart, type Chronicle } from './chronicle';
import { h, mmss } from './dom';
import { icon } from './icons';
import { button, dialog } from './overlay';
import { chapterOf, type Medals } from './progress';
import { medalRow } from './screen';
import { sicon } from './screen-icons';
import type { Session } from './session';

import { gegner, ich } from '../shared/seite';
function stats(st: GameState, used: [number, number] | null): HTMLElement {
  const a = st.players[ich], b = st.players[gegner], name = (i: 0 | 1) => FACTIONS[st.factions[i]].name, n = (v: number) => Math.round(v).toLocaleString('de-DE');
  const under = (i: 0 | 1) => { const c = st.chefs[i]; return c ? h('small', {}, CHEFS[c].name) : null; };
  const row = (t: string, k: keyof typeof a.stats) => h('tr', {}, h('th', { scope: 'row' }, t), h('td', {}, n(a.stats[k])), h('td', {}, n(b.stats[k])));
  return h('table', {}, h('thead', {}, h('tr', {}, h('td'), h('th', { scope: 'col', class: 'own' }, name(ich), under(ich)), h('th', { scope: 'col', class: 'foe-c' }, name(gegner), under(gegner)))),
    h('tbody', {}, row('Salz gefördert', 'mined'), row('Gebaut', 'built'), row('Zerstört', 'killed'), row('Verloren', 'lost'),
      used ? h('tr', {}, h('th', { scope: 'row' }, 'Fähigkeiten eingesetzt'), h('td', {}, n(used[0])), h('td', {}, n(used[1]))) : null));
}

/** Schlussdialog für Gefecht, Tutorial und Kampagne */
export function ending(ctx: UIContext, ses: Session, won: boolean, got: Medals | null, log: Chronicle): { el: HTMLElement; close(): void } {
  const st = ctx.game.state, m = ctx.opts.mission ? missionById(ctx.opts.mission) : undefined, time = mmss(st.mission?.uhr ?? st.time), foe = FACTIONS[st.factions[gegner]].accusative;
  const table = stats(st, log.powers());
  const again = (prime: boolean) => button('Noch einmal', prime ? 'prime' : '', () => ctx.onRestart(ctx.opts), 'play');
  if (ses.duell) {
    const { sitzung, raus } = ses.duell, note = h('p', { class: 'slot-note', role: 'status' });
    const noch = button('Revanche', 'prime', () => sitzung.willRevanche(), 'play');
    const zeige = () => {
      const weg = !!sitzung.schluss || (sitzung.seite === 0 && !sitzung.gast);
      noch.disabled = weg || sitzung.revanche.ich;
      note.textContent = weg ? 'Dein Mitspieler hat den Raum verlassen.' : sitzung.revanche.ich ? 'Warte auf die Zusage deines Mitspielers …' : sitzung.revanche.er ? 'Dein Mitspieler möchte eine Revanche.' : '';
    };
    sitzung.onAendern = zeige; zeige();
    return dialog(ctx.root, won ? 'Du hast gewonnen' : 'Du hast verloren', won ? 'end won' : 'end lost',
      h('p', { class: 'lead' }, won ? `Du hast ${foe} in ${time} Minuten geschlagen.` : `Gegen ${foe} hast du ${time} Minuten durchgehalten.`), table, strengthChart(st, log.samples()),
      h('div', { class: 'row stick' }, note, button('Zum Raum', '', raus), noch));
  }
  if (!m) {
    const camp = ses.mode === 'tutorial' && won;
    return dialog(ctx.root, won ? 'Das Hochland gehört dir' : 'Die Basis ist gefallen', won ? 'end won' : 'end lost',
      h('p', { class: 'lead' }, won ? `Du hast ${foe} in ${time} Minuten geschlagen.` : `Gegen ${foe} hast du ${time} Minuten durchgehalten.`), table, strengthChart(st, log.samples()),
      h('div', { class: 'row' }, button('Zum Menü', '', ctx.onMenu), camp ? button('Zur Kampagne', 'prime', ctx.onCampaign, 'play') : again(true)));
  }
  if (m === EPILOG) return dialog(ctx.root, 'Ende', 'end won',
    h('p', { class: 'lead' }, 'Du hast alle drei Seiten der Strecke gesehen. Der Zug fährt wieder, und niemand hat ihn angehalten.'),
    h('div', { class: 'row' }, button('Noch einmal ansehen', '', () => ctx.onRestart(ctx.opts), 'play'), button('Zur Karte', 'prime', ctx.onCampaign)));
  if (!won) {
    const cp = ses.checkpoints(), letzter = cp?.punkte[cp.punkte.length - 1], fruehere = cp?.punkte.slice(0, -1) ?? [];
    const failed = st.mission?.objectives.find(o => o.status === 'gescheitert' && !o.optional);
    return dialog(ctx.root, 'Mission gescheitert', 'end lost debrief',
      failed ? h('div', { class: 'why' }, icon('zu'), h('p', {}, h('span', {}, 'Dieses Ziel ist gescheitert'), h('b', {}, failed.text))) : h('p', { class: 'lead' }, 'Du hast alle Einheiten und Gebäude verloren, mit denen du die Mission noch gewinnen konntest.'),
      letzter ? h('div', { class: 'cp-l' }, h('p', {}, h('span', {}, `Letzter Checkpoint, ${mmss(letzter.uhr)} Minuten`), h('b', {}, letzter.text)),
        fruehere.length ? h('details', {}, h('summary', {}, 'Frühere Checkpoints'), checkpointListe(fruehere, p => ses.ab(cp!, p), false)) : null) : null,
      m.tips.length ? h('div', {}, h('h3', {}, 'Für den nächsten Versuch'), h('ul', { class: 'tips' }, ...m.tips.map(t => h('li', {}, t)))) : null,
      h('details', {}, h('summary', {}, `Statistik, ${time} Minuten`), table),
      h('div', { class: 'row stick' }, button('Zur Karte', '', ctx.onCampaign),
        ...(letzter ? [button('Von vorn', '', () => ctx.onRestart(ctx.opts)), button('Ab Checkpoint weiter', 'prime', () => ses.ab(cp!, letzter), 'play')] : [again(true)])));
  }
  const ch = chapterOf(m.id), last = ch.missions[ch.missions.length - 1] === m, next = nextMission(m.id);
  const go = last || !next
    ? button('Kampagne abschließen', 'prime', () => ses.outro(ch.id))
    : button('Nächste Mission', 'prime', () => ses.mission(next.id));
  go.append(sicon('weiter'));
  return dialog(ctx.root, 'Mission geschafft', 'end won debrief',
    h('p', { class: 'lead' }, `${m.title}, ${time} Minuten`), medalRow(m, got ?? undefined, true), talk(m.debriefing, ctx.sound), table,
    h('div', { class: 'row stick' }, button('Zur Karte', '', ctx.onCampaign), again(false), go));
}
