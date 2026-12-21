import { CHAPTERS, MISSIONS } from '../campaign/missions';
import { chartSvg, frameFor, toChart } from './chart';
import { attr, cls, h, mmss } from './dom';
import { icon } from './icons';
import { chapterOf, currentMission, introSeen, lockOf, medals, sawIntro } from './progress';
import { medalRow, screen, type Nav, type Route } from './screen';
import { sicon } from './screen-icons';

const LOCK = { gesperrt: 'gesperrt', offen: 'offen', geschafft: 'geschafft' } as const;

/** Briefing öffnen; vor der ersten Mission eines Kapitels kommt einmal dessen Einleitung */
export function toMission(id: string): Route {
  const c = chapterOf(id);
  return c.missions[0]?.id === id && !introSeen(c.id) ? { s: 'story', chapter: c.id, part: 'intro' } : { s: 'briefing', mission: id };
}

export function buildCampaign(nav: Nav, r: Extract<Route, { s: 'campaign' }>): HTMLElement {
  const tabs = h('div', { class: 'chap', role: 'tablist', 'aria-label': 'Kapitel' }), stage = h('div', { class: 'camp' });
  const doneCount = MISSIONS.filter(m => lockOf(m.id) === 'geschafft').length;
  const open = (id: string) => nav.go(toMission(id));

  function draw(): void {
    const ch = CHAPTERS.find(c => c.id === r.chapter) ?? chapterOf(currentMission().id);
    r.chapter = ch.id;
    let sel = ch.missions.find(m => m.id === r.mission) ?? ch.missions.find(m => lockOf(m.id) === 'offen') ?? ch.missions[0]!;
    [...tabs.children].forEach((t, i) => { const on = CHAPTERS[i] === ch; t.setAttribute('aria-selected', String(on)); (t as HTMLElement).tabIndex = on ? 0 : -1; });

    const f = frameFor(ch.missions.map(m => m.id)), pic = h('div', { class: 'chart-p' });
    pic.innerHTML = chartSvg(f, doneCount);
    const nodes = ch.missions.map((m, i) => {
      const p = toChart(m.mapPos), st = lockOf(m.id), x = ((p.x - f.x) / f.w) * 100;
      return h('button', { type: 'button', class: `node ${st} ${x > 78 ? 'west' : ''}`, style: `left:${x}%;top:${((p.y - f.y) / f.h) * 100}%`, 'aria-label': `${m.title}, ${LOCK[st]}`, click: () => pick(m.id, true) },
        h('i', {}, st === 'geschafft' ? icon('ok') : st === 'gesperrt' ? sicon('schloss') : String(MISSIONS.indexOf(m) + 1)), h('span', { class: 'node-n' }, ch.missions[i]!.region));
    });
    const rows = ch.missions.map(m => {
      const st = lockOf(m.id), got = medals(m.id), before = MISSIONS[MISSIONS.indexOf(m) - 1];
      return h('li', { class: `mis ${st}` },
        h('button', { type: 'button', class: 'mis-h', click: () => pick(m.id, false) },
          h('span', { class: 'mis-n' }, st === 'gesperrt' ? sicon('schloss') : String(MISSIONS.indexOf(m) + 1)),
          h('span', { class: 'mis-t' }, h('b', {}, m.title), m.region === m.title ? null : h('span', {}, m.region)),
          st === 'gesperrt' ? null : medalRow(m, got, false)),
        h('div', { class: 'mis-b' }, h('p', {}, m.teaser),
          st === 'gesperrt' ? h('p', { class: 'soft' }, `Schließe erst „${before?.title ?? ''}“ ab.`) : medalRow(m, got, true),
          got ? h('p', { class: 'soft' }, `Deine beste Zeit: ${mmss(got.best)}`) : null,
          st === 'gesperrt' ? null : h('button', { type: 'button', class: 'btn prime', click: () => open(m.id) }, h('span', {}, st === 'geschafft' ? 'Noch einmal spielen' : 'Zum Briefing'), sicon('weiter'))));
    });
    const pick = (id: string, scroll: boolean) => { sel = ch.missions.find(m => m.id === id)!; r.mission = id; mark(); if (scroll) rows[ch.missions.indexOf(sel)]!.scrollIntoView({ block: 'nearest' }); };
    const mark = () => ch.missions.forEach((m, i) => { const on = m === sel; cls(nodes[i]!, 'on', on); cls(rows[i]!, 'on', on); attr(rows[i]!.firstElementChild!, 'aria-expanded', String(on)); attr(nodes[i]!, 'aria-pressed', String(on)); });
    mark();
    const started = lockOf(ch.missions[0]!.id) !== 'gesperrt', ended = ch.missions.every(m => lockOf(m.id) === 'geschafft');
    stage.replaceChildren(h('div', { class: 'chart' }, pic, ...nodes),
      h('div', { class: 'camp-l' }, h('ol', { class: 'missions' }, ...rows),
        h('div', { class: 'row tales' },
          started ? h('button', { type: 'button', class: 'btn quiet', click: () => nav.go({ s: 'story', chapter: ch.id, part: 'intro' }) }, icon('buch'), h('span', {}, 'Einleitung lesen')) : null,
          ended ? h('button', { type: 'button', class: 'btn quiet', click: () => nav.go({ s: 'story', chapter: ch.id, part: 'outro' }) }, icon('buch'), h('span', {}, 'Ausgang lesen')) : null)));
  }
  CHAPTERS.forEach((c, i) => tabs.append(h('button', {
    type: 'button', role: 'tab', click: () => { r.chapter = c.id; r.mission = undefined; draw(); },
    keydown: (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const t = tabs.children[(i + d + CHAPTERS.length) % CHAPTERS.length] as HTMLElement; t.click(); t.focus(); },
  }, h('span', {}, `Kapitel ${i + 1}`), h('b', {}, c.title))));
  draw();
  return screen(nav, 'Kampagne', 'campaign', [tabs, stage]);
}

/** Einleitung oder Ausgang eines Kapitels als eigene Seite */
export function buildStory(nav: Nav, r: Extract<Route, { s: 'story' }>): HTMLElement {
  const i = Math.max(0, CHAPTERS.findIndex(c => c.id === r.chapter)), ch = CHAPTERS[i]!, next = CHAPTERS[i + 1], first = ch.missions[0]!;
  const intro = r.part === 'intro', fresh = intro && !introSeen(ch.id);
  const pic = h('div', { class: 'story-p', 'aria-hidden': 'true' });
  pic.innerHTML = chartSvg(frameFor(ch.missions.map(m => m.id)), 0);
  const on = () => {
    if (intro) { sawIntro(ch.id); if (fresh || lockOf(first.id) === 'offen') nav.swap({ s: 'briefing', mission: first.id }); else nav.back(); }
    else if (next && lockOf(next.missions[0]!.id) === 'offen') nav.swap(toMission(next.missions[0]!.id));
    else nav.back();
  };
  const label = intro ? (fresh || lockOf(first.id) === 'offen' ? 'Zum ersten Briefing' : 'Zur Karte') : next && lockOf(next.missions[0]!.id) === 'offen' ? `Weiter mit Kapitel ${i + 2}` : 'Zur Karte';
  return screen(nav, intro ? `Kapitel ${i + 1}` : `Kapitel ${i + 1} abgeschlossen`, 'story', [pic, h('div', { class: 'story-t' }, h('h2', {}, ch.title), h('p', {}, intro ? ch.intro : ch.outro),
    h('button', { type: 'button', class: 'btn prime big', click: on }, h('span', {}, label), sicon('weiter')))]);
}
