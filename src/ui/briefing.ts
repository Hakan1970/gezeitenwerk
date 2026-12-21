import { MISSIONS, SPEAKERS, missionById } from '../campaign/missions';
import type { MissionDef } from '../campaign/types';
import type { SpeakerId } from '../shared/types';
import { chartSvg, frameAt, toChart } from './chart';
import { h, mmss } from './dom';
import { handText, handWidth, ring } from './hand';
import { icon } from './icons';
import { difficulty } from './overlay';
import { hasExtras, medals } from './progress';
import { medalRow, screen, type Nav } from './screen';
import { portrait } from './portraits';
import { sicon } from './screen-icons';
import { settings } from './settings';

type Line = { speaker: SpeakerId; text: string };
export const speaker = (id: SpeakerId): { name: string; role: string } => SPEAKERS[id] ?? { name: id, role: '' };

/** Gespräch zum Blättern, mit Pfeiltasten oder Knöpfen; „Alles“ klappt es als Liste auf */
export function talk(lines: Line[]): HTMLElement {
  let i = 0;
  const who = h('div', { class: 'talk-w' }), text = h('p', { class: 'talk-t', 'aria-live': 'polite' }), n = h('span', { class: 'talk-n' });
  // Alle Texte liegen unsichtbar übereinander, damit die Höhe beim Blättern gleich bleibt
  const room = h('div', { class: 'talk-r' }, text, ...lines.map(l => h('p', { class: 'talk-t ghost', 'aria-hidden': 'true' }, l.text)));
  const prev = h('button', { type: 'button', class: 'mini', 'aria-label': 'Vorheriger Text', click: () => set(i - 1) }, sicon('weiter', 'flip'));
  const next = h('button', { type: 'button', class: 'btn', click: () => set(i + 1) }, h('span', {}, 'Weiter'), sicon('weiter'));
  const all = h('button', { type: 'button', class: 'btn quiet', 'aria-label': 'Alles zeigen', title: 'Alles zeigen', click: () => { el.replaceWith(list); list.focus(); } }, h('span', {}, 'Alles'));
  const head = (l: Line) => { const s = speaker(l.speaker); return [portrait(l.speaker), h('div', {}, h('b', {}, s.name), h('span', {}, s.role))]; };
  const list = h('div', { class: 'talk panel all', tabindex: '-1' }, ...lines.map(l => h('div', { class: 'talk-l' }, h('div', { class: 'talk-w' }, ...head(l)), h('p', { class: 'talk-t' }, l.text))));
  const el = h('div', { class: 'talk panel', role: 'group', 'aria-label': 'Gespräch', keydown: (e: KeyboardEvent) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (d) { e.preventDefault(); set(i + d); }
  } }, who, room, h('div', { class: 'talk-c' }, prev, n, next, all));
  function set(k: number): void {
    if (k < 0 || k >= lines.length) return;
    i = k;
    who.replaceChildren(...head(lines[i]!)); text.textContent = lines[i]!.text; n.textContent = `${i + 1} / ${lines.length}`;
    if (i === lines.length - 1 && document.activeElement === next) prev.focus();
    prev.disabled = i === 0; next.disabled = i === lines.length - 1;
    text.classList.remove('in'); void text.offsetWidth; text.classList.add('in');
  }
  set(0);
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
  const x = p.x + (east ? 8 : -8), y = p.y - 5 < f.y + 4 ? p.y + 8 : p.y - 3;
  el.innerHTML = chartSvg(f, 0, false).replace('</svg>', `<g class="pen" color="#b3261e" stroke-width="3"><path d="${ring(p.x, p.y, 4.6, 1.3, 2.1)}"/>${handText(m.region, x, y, 3, east ? 'start' : 'end')}</g></svg>`);
  return el;
}

export function buildBriefing(nav: Nav, id: string): HTMLElement {
  const m = missionById(id) ?? MISSIONS[0]!;
  const start = () => nav.go({ s: 'game', mode: 'kampagne', opts: { seed: m.seed, difficulty: settings.difficulty, enemy: m.enemy, mission: m.id } });
  return screen(nav, m.title, 'briefing', [
    h('div', { class: 'brief' },
      h('div', { class: 'brief-s' }, talk(m.briefing), sketch(m)),
      h('div', { class: 'order paper' },
        h('p', { class: 'order-h' }, h('span', {}, `Einsatzbefehl ${MISSIONS.indexOf(m) + 1}`), h('span', {}, m.region)),
        h('section', {}, h('h2', {}, 'Ziele'), goalList(m)),
        h('section', {}, h('h2', {}, 'Auszeichnungen'), medalRow(m, medals(m.id), true),
          h('p', { class: 'soft' }, `Schaffe die Mission${hasExtras(m) ? ', erfülle alle Nebenziele' : ''} und bleibe unter ${mmss(m.par)} Minuten.`)),
        m.tips.length ? h('section', {}, h('h2', {}, 'Hinweise'), h('ul', { class: 'tips' }, ...m.tips.map(t => h('li', {}, t)))) : null))],
  [difficulty(() => {}), h('button', { type: 'button', class: 'btn prime big', click: start }, icon('play'), h('span', {}, 'Mission starten'))]);
}
