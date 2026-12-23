import { missionById } from '../campaign/missions';
import type { Condition } from '../campaign/types';
import type { GameState, ObjectiveState, Vec2 } from '../shared/types';
import { attr, cls, css, h, mmss, show, txt } from './dom';
import { icon } from './icons';
import { sicon } from './screen-icons';

/** Ziele, die Sekunden zählen: Arbeit läuft weiter, Halten beginnt bei jeder Störung von vorn */
function dauer(id: string, ziel: string): 'arbeit' | 'hold' | null {
  let c: Condition | undefined = missionById(id)?.objectives.find(o => o.id === ziel)?.done;
  while (c && c.type === 'all' && c.of.length === 1) c = c.of[0];
  return c?.type === 'arbeit' || c?.type === 'hold' ? c.type : null;
}

/** Zielliste im Spiel. Zugeklappt zeigt sie das nächste offene Ziel in einer Zeile. */
export function createObjectives(st: GameState, slot: HTMLElement, jump: (p: Vec2) => void, pioniere: { gefragt(id: string): boolean; los(id: string): void }): { update(): void } {
  let open = matchMedia('(min-width: 1100px) and (min-height: 620px)').matches;
  const line = h('span', { class: 'obj-l' }), tally = h('span', { class: 'obj-n' }), clock = h('b', { class: 'obj-c' }), list = h('ul', { class: 'obj-u' });
  const head = h('button', { type: 'button', class: 'obj-h', mousedown: (e: Event) => e.preventDefault(), click: () => { open = !open; update(); } }, sicon('ziel'), h('span', { class: 'obj-w' }, line, tally), clock, sicon('auf', 'chev'));
  const el = h('section', { class: 'objs panel', 'aria-label': 'Ziele', hidden: true }, head, list);
  slot.prepend(el);
  let shape = '';
  let rows: { li: HTMLElement; num: HTMLElement; bar: HTMLElement | null }[] = [];
  const strich = h('i', { class: 'obj-b', hidden: true }); head.append(strich);
  const anteil = (o: ObjectiveState): number => (o.progress ? Math.min(o.progress.now / Math.max(o.progress.goal, 1), 1) : 0);
  const art = (o: ObjectiveState) => dauer(st.mission!.id, o.id);

  const count = (o: ObjectiveState): string => (o.progress && o.status === 'offen' && art(o) ? (art(o) === 'arbeit' ? `${Math.floor(anteil(o) * 100)} %` : `noch ${Math.max(0, Math.ceil(o.progress.goal - o.progress.now))} s`) : o.progress && o.progress.goal > 1 && o.status === 'offen' ? `${Math.min(Math.floor(o.progress.now), o.progress.goal).toLocaleString('de-DE')} von ${o.progress.goal.toLocaleString('de-DE')}` : '');
  function build(os: ObjectiveState[]): void {
    rows = os.map(o => {
      const num = h('span', { class: 'obj-n' }), text = h('span', { class: 'obj-t' }, o.text, o.optional ? h('em', {}, 'Nebenziel') : null);
      const body = [o.status === 'erfuellt' ? icon('ok') : o.status === 'gescheitert' ? icon('zu') : sicon(o.optional ? 'neben' : 'ziel'), text, num, art(o) && o.status === 'offen' ? h('i', { class: 'obj-b' }) : null];
      const at = o.marker;
      return { num, bar: body[3] as HTMLElement | null, li: h('li', { class: `${o.status} ${o.optional ? 'opt' : ''}` }, at && o.status === 'offen'
        ? h('button', { type: 'button', title: 'Zum Zielgebiet', click: () => jump(at), mousedown: (e: Event) => e.preventDefault() }, ...body)
        : h('div', {}, ...body),
        o.status === 'offen' && pioniere.gefragt(o.id) ? h('button', { type: 'button', class: 'obj-p', click: () => pioniere.los(o.id), mousedown: (e: Event) => e.preventDefault() }, icon('pioniere'), 'Pioniere schicken') : null) };
    });
    list.replaceChildren(...rows.map(r => r.li));
  }
  function update(): void {
    const ms = st.mission;
    show(el, !!ms); if (!ms) return;
    const os = ms.objectives, now = os.map(o => o.id + o.status + (o.marker ? 'm' : '') + o.text).join('|');
    if (now !== shape) { shape = now; build(os); }
    const need = os.filter(o => !o.optional), left = need.filter(o => o.status === 'offen'), next = left[0];
    const urgent = os.filter(o => o.status === 'offen' && o.timeLeft !== null).sort((a, b) => a.timeLeft! - b.timeLeft!)[0];
    txt(line, open ? missionById(ms.id)?.title ?? 'Ziele' : next ? next.text : need.some(o => o.status === 'gescheitert') ? 'Ziel gescheitert' : 'Alle Ziele erfüllt');
    txt(tally, !open && next ? count(next) : '');
    show(clock, !!urgent); if (urgent) { txt(clock, mmss(urgent.timeLeft!)); cls(clock, 'late', urgent.timeLeft! < 60); }
    os.forEach((o, i) => { const r = rows[i]!, c = count(o), t = o.timeLeft !== null && o.status === 'offen' && o !== urgent ? mmss(o.timeLeft) : ''; txt(r.num, [c, t].filter(Boolean).join(', ')); show(r.num, !!(c || t)); });
    os.forEach((o, i) => { const b = rows[i]!.bar; if (b) css(b, '--v', anteil(o).toFixed(3)); });
    const lang = !open && !!next && art(next) !== null;
    show(strich, lang); if (lang) css(strich, '--v', anteil(next!).toFixed(3));
    show(list, open); cls(el, 'open', open); attr(head, 'aria-expanded', String(open));
  }
  return { update };
}
