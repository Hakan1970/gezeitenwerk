import { MISSIONS, SPEAKERS, missionById } from '../campaign/missions';
import { CHEFS, FACTIONS } from '../shared/data';
import type { MissionDef } from '../campaign/types';
import type { Sound, SpeakerId } from '../shared/types';
import { chartSvg, frameAt, toChart } from './chart';
import { checkpointKarte } from './checkpoint-liste';
import { h, mmss } from './dom';
import { handText, handWidth, ring } from './hand';
import { icon } from './icons';
import { difficulty } from './overlay';
import { chapterOf, folgenVor, hasExtras, medals } from './progress';
import { medalRow, screen, type Nav } from './screen';
import { portrait } from './portraits';
import { flag, sicon } from './screen-icons';
import { settings } from './settings';

type Line = { speaker: SpeakerId; text: string };
export const speaker = (id: SpeakerId): { name: string; role: string } => SPEAKERS[id] ?? { name: id, role: '' };

/** Gespräch zum Blättern, mit Pfeiltasten oder Knöpfen; „Alles“ klappt es als Liste auf.
 *  Mit Ton spricht jeder seinen Satz und das Gespräch blättert von selbst weiter; vorab liest der Erzähler. */
export function talk(lines: Line[], sound: Sound, vorab?: string): HTMLElement {
  let i = 0;
  const who = h('div', { class: 'talk-w' }), text = h('p', { class: 'talk-t', 'aria-live': 'polite' }), n = h('span', { class: 'talk-n' });
  // Alle Texte liegen unsichtbar übereinander, damit die Höhe beim Blättern gleich bleibt
  const room = h('div', { class: 'talk-r' }, text, ...lines.map(l => h('p', { class: 'talk-t ghost', 'aria-hidden': 'true' }, l.text)));
  const prev = h('button', { type: 'button', class: 'mini', 'aria-label': 'Vorheriger Text', click: () => set(i - 1) }, sicon('weiter', 'flip'));
  const next = h('button', { type: 'button', class: 'btn', click: () => set(i + 1) }, h('span', {}, 'Weiter'), sicon('weiter'));
  const all = h('button', { type: 'button', class: 'btn quiet', 'aria-label': 'Alles zeigen', title: 'Alles zeigen', click: () => { sound.hush(); el.replaceWith(list); list.focus(); } }, h('span', {}, 'Alles'));
  const head = (l: Line) => { const s = speaker(l.speaker); return [portrait(l.speaker), h('div', {}, h('b', {}, s.name), h('span', {}, s.role))]; };
  const list = h('div', { class: 'talk panel all', tabindex: '-1' }, ...lines.map(l => h('div', { class: 'talk-l' }, h('div', { class: 'talk-w' }, ...head(l)), h('p', { class: 'talk-t' }, l.text))));
  const el = h('div', { class: 'talk panel', role: 'group', 'aria-label': 'Gespräch', keydown: (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (d) { e.preventDefault(); set(i + d); }
  } }, who, room, h('div', { class: 'talk-c' }, prev, n, next, all));
  // Wer zurück- und wieder vorblättert, soll nicht vom Ende des ersten Mals weitergeschoben werden
  let gesagt = 0;
  const sprich = (k: number) => { const nr = ++gesagt; sound.tell(lines[k]!.speaker, lines[k]!.text, { nachFunk: k === 0, fertig: () => setTimeout(() => { if (i === k && k < lines.length - 1 && el.isConnected && gesagt === nr) set(k + 1); }, 450) }); };
  function set(k: number, stumm = false): void {
    if (k < 0 || k >= lines.length) return;
    i = k;
    who.replaceChildren(...head(lines[i]!)); text.textContent = lines[i]!.text; n.textContent = `${i + 1} / ${lines.length}`;
    if (i === lines.length - 1 && document.activeElement === next) prev.focus();
    prev.disabled = i === 0; next.disabled = i === lines.length - 1;
    text.classList.remove('in'); void text.offsetWidth; text.classList.add('in');
    if (!stumm) sprich(k);
  }
  set(0, !!vorab);
  if (vorab) sound.tell('erzaehler', vorab, { fertig: () => { if (el.isConnected) sprich(0); } });
  if (lines.length < 2) el.lastElementChild!.remove();
  return el;
}

export function goalList(m: MissionDef): HTMLElement {
  return h('ul', { class: 'goals' }, ...m.objectives.filter(o => !o.hidden).map(o =>
    h('li', { class: o.optional ? 'opt' : '' }, sicon(o.optional ? 'neben' : 'ziel'), h('span', {}, o.text, o.optional ? h('em', {}, 'Nebenziel') : null))));
}

/** Kartenausschnitt mit eingekreistem Einsatzort */
function sketch(m: MissionDef): HTMLElement {
  const f = frameAt(m.id), p = toChart(m.mapPos), east = p.x + 9 + handWidth(m.region, 3) < f.x + f.w - 2, el = h('div', { class: 'sketch', 'aria-hidden': 'true' });
  // passt der Name weder rechts noch links neben den Ring, steht er darunter oder darüber
  const wide = handWidth(m.region, 3), west = p.x - 9 - wide > f.x + 2, half = Math.min(Math.max(p.x, f.x + 3 + wide / 2), f.x + f.w - 3 - wide / 2);
  const x = east ? p.x + 8 : west ? p.x - 8 : half, y = !east && !west ? (p.y + 13 < f.y + f.h ? p.y + 11 : p.y - 8) : p.y - 5 < f.y + 4 ? p.y + 8 : p.y - 3;
  el.innerHTML = chartSvg(f).replace('</svg>', `<g class="pen" color="#b3261e" stroke-width="3"><path d="${ring(p.x, p.y, 4.6, 1.3, 2.1)}"/>${handText(m.region, x, y, 3, east ? 'start' : west ? 'end' : 'middle')}</g></svg>`);
  return el;
}

export function buildBriefing(nav: Nav, id: string, note?: string): HTMLElement {
  const m = missionById(id) ?? MISSIONS[0]!;
  const folgen = folgenVor(m.id);
  const start = () => nav.go({ s: 'game', mode: 'kampagne', opts: { seed: m.seed, difficulty: settings.difficulty, player: m.player, enemy: m.enemy, mission: m.id, ...(folgen.length ? { folgen } : {}) } });
  return screen(nav, m.title, 'briefing', [
    note ? h('p', { class: 'banner', role: 'alert' }, icon('alarm'), h('span', {}, note)) : null,
    checkpointKarte(nav, m.id),
    h('div', { class: 'brief' },
      h('div', { class: 'brief-s' }, m.erzaehler ? h('p', { class: 'erzaehler' }, m.erzaehler) : null, talk(m.briefing, nav.sound, m.erzaehler), sketch(m)),
      h('div', { class: 'order paper' },
        h('p', { class: 'order-h' }, h('span', {}, `Einsatzbefehl ${chapterOf(m.id).missions.indexOf(m) + 1}`), h('span', {}, m.region)),
        h('p', { class: 'order-v' }, h('span', {}, flag(m.player), h('span', {}, 'Du führst ', h('b', {}, m.chef ? `${CHEFS[m.chef].name}, ${FACTIONS[m.player].name}` : FACTIONS[m.player].name))), h('span', {}, flag(m.enemy), h('span', {}, 'Gegner ', h('b', {}, FACTIONS[m.enemy].name)))),
        h('section', {}, h('h2', {}, 'Ziele'), goalList(m)),
        h('section', {}, h('h2', {}, 'Auszeichnungen'), medalRow(m, medals(m.id), true),
          h('p', { class: 'soft' }, `Schaffe die Mission${hasExtras(m) ? ', erfülle alle Nebenziele' : ''} und bleibe unter ${mmss(m.par)} Minuten.`)),
        m.tips.length ? h('section', {}, h('h2', {}, 'Hinweise'), h('ul', { class: 'tips' }, ...m.tips.map(t => h('li', {}, t)))) : null))],
  [difficulty(() => {}), h('button', { type: 'button', class: 'btn prime big', click: start }, icon('play'), h('span', {}, 'Mission starten'))]);
}
