import { ALLE, BEWEISE, CHAPTERS, FINALE, GENERALE } from '../campaign/missions';
import { EPILOG } from '../campaign/epilog';
import { ERZAEHLER } from '../campaign/sprechtext';
import { CHEFS, chefsOf, FACTIONS } from '../shared/data';
import { chartSvg, frameFor, toChart } from './chart';
import { checkpointKarte } from './checkpoint-liste';
import { attr, cls, h, mmss } from './dom';
import { handText, handWidth, ring } from './hand';
import { icon } from './icons';
import { portrait } from './portraits';
import { allesGeschafft, beweise, chapterOf, currentMission, doneIn, finaleOffen, finished, introSeen, lastChapter, lockOf, medals, sawIntro } from './progress';
import { medalRow, screen, type Nav, type Route } from './screen';
import { flag, sicon } from './screen-icons';

const LOCK = { gesperrt: 'gesperrt', offen: 'offen', geschafft: 'geschafft' } as const;

const svg = (cls: string, w: number, ht: number, body: string): HTMLElement => { const el = h('span', { class: cls }); el.innerHTML = `<svg viewBox="0 0 ${w} ${ht}" width="${w}" height="${ht}" aria-hidden="true">${body}</svg>`; return el; };
/** Markierung mit Fettstift: Ring, Nummer, bei geschafften Missionen ein Haken darüber */
function stamp(n: number, st: keyof typeof LOCK): HTMLElement {
  const no = handText(String(n), 24, 31, 14, 'middle');
  return svg('node-m', 48, 48, `<circle cx="24" cy="24" r="17" class="halo"/><path class="pen" d="${ring(24, 24, st === 'offen' ? 17 : 15.5, n * 1.3, st === 'offen' ? 2.1 : 1.12)}"/><g class="pen">${no}</g>${st === 'geschafft' ? '<path class="pen tick" d="M27 33C30 35 32 38 33.500 41 36 33 40 26 46 20"/>' : ''}`);
}
/** Ortsname in Handschrift */
function label(text: string): HTMLElement { const w = Math.ceil(handWidth(text, 13)) + 12; return svg('node-n', w, 24, `<g class="pen">${handText(text, 6, 19, 13)}</g>`); }

/** Briefing öffnen; vor der ersten Mission einer Kampagne kommt einmal deren Einleitung */
export function toMission(id: string): Route {
  const c = chapterOf(id);
  return c.missions[0]?.id === id && !introSeen(c.id) ? { s: 'story', chapter: c.id, part: 'intro' } : { s: 'briefing', mission: id };
}

/** gemeinsame Schlussszene aller drei Kampagnen */
const schlussszene = (): Route => ({ s: 'game', mode: 'kampagne', opts: { seed: EPILOG.seed, difficulty: 'leicht', player: EPILOG.player, enemy: EPILOG.enemy, mission: EPILOG.id } });

/** Akte der Beweisstücke: ein Feld je Kommandant, gefundene lassen sich aufklappen */
function akte(zumFinale: () => void): HTMLElement {
  const da = beweise();
  return h('section', { class: 'akte' }, h('h3', {}, 'Beweisstücke', h('span', {}, `${da.length} von ${BEWEISE}`)),
    h('span', { class: 'pips', 'aria-hidden': 'true' }, ...Array.from({ length: BEWEISE }, (_, i) => h('i', { class: i < da.length ? 'on' : '' }))),
    da.length ? null : h('p', { class: 'soft' }, 'Jeder Kommandant findet am Ende seiner Geschichte ein Stück. Zusammen ergeben sie etwas, das in keiner der drei Kampagnen steht.'),
    ...da.map(c => h('details', {}, h('summary', {}, c.beweis!.titel), h('p', { class: 'soft' }, c.beweis!.text))),
    finaleOffen() ? h('button', { type: 'button', class: 'btn prime', click: zumFinale }, h('span', {}, `Letzte Mission: ${FINALE.title}`), sicon('weiter'))
      : da.length ? h('p', { class: 'soft' }, da.length === BEWEISE - 1 ? 'Noch ein Stück, dann ist das Bild vollständig.' : `Noch ${BEWEISE - da.length} Stücke, dann ist das Bild vollständig.`) : null);
}

export function buildCampaign(nav: Nav, r: Extract<Route, { s: 'campaign' }>): HTMLElement {
  const tabs = h('div', { class: 'sides', role: 'tablist', 'aria-label': 'Kampagnen' }), stage = h('div', { class: 'camp', role: 'tabpanel' });
  const open = (id: string) => nav.go(toMission(id));

  function draw(): void {
    const gewollt = ALLE.find(c => c.id === r.chapter) ?? lastChapter(), ch = gewollt === FINALE && !finaleOffen() ? CHAPTERS[0]! : gewollt, own = FACTIONS[ch.player];
    r.chapter = ch.id;
    let sel = ch.missions.find(m => m.id === r.mission) ?? currentMission(ch);
    [...tabs.children].forEach((t, i) => { const on = CHAPTERS[i]!.player === ch.player; t.setAttribute('aria-selected', String(on)); (t as HTMLElement).tabIndex = on ? 0 : -1; });
    stage.style.setProperty('--c', own.color);

    const ids = ch.missions.map(m => m.id), f = frameFor(ids), pic = h('div', { class: 'chart-p' });
    pic.innerHTML = chartSvg(f, { ids, done: doneIn(ch) });
    const nodes = ch.missions.map((m, i) => {
      const p = toChart(m.mapPos), st = lockOf(m.id), x = ((p.x - f.x) / f.w) * 100;
      return h('button', { type: 'button', class: `node ${st} ${x > 60 ? 'west' : ''}`, style: `left:${x}%;top:${((p.y - f.y) / f.h) * 100}%`, 'aria-label': `${m.title}, ${LOCK[st]}`, click: () => pick(m.id, true) },
        stamp(i + 1, st), label(m.region));
    });
    const rows = ch.missions.map((m, i) => {
      const st = lockOf(m.id), got = medals(m.id), before = ch.missions[i - 1];
      return h('li', { class: `mis ${st}` },
        h('button', { type: 'button', class: 'mis-h', click: () => pick(m.id, false) },
          h('span', { class: 'mis-n' }, st === 'gesperrt' ? sicon('schloss') : String(i + 1)),
          h('span', { class: 'mis-t' }, h('b', {}, m.title), m.region === m.title ? null : h('span', {}, m.region)),
          st === 'gesperrt' ? null : medalRow(m, got, false)),
        h('div', { class: 'mis-b' }, h('p', {}, m.teaser),
          st === 'gesperrt' ? h('p', { class: 'soft' }, `Schließe erst „${before?.title ?? ''}“ ab.`) : medalRow(m, got, true),
          got ? h('p', { class: 'soft' }, `Deine beste Zeit: ${mmss(got.best)}`) : null,
          st === 'gesperrt' ? null : checkpointKarte(nav, m.id),
          st === 'gesperrt' ? null : h('button', { type: 'button', class: 'btn prime', click: () => open(m.id) }, h('span', {}, st === 'geschafft' ? 'Noch einmal spielen' : 'Zum Briefing'), sicon('weiter'))));
    });
    const pick = (id: string, scroll: boolean) => { sel = ch.missions.find(m => m.id === id)!; r.mission = id; mark(); if (scroll) rows[ch.missions.indexOf(sel)]!.scrollIntoView({ block: 'nearest' }); };
    const mark = () => ch.missions.forEach((m, i) => { const on = m === sel; cls(nodes[i]!, 'on', on); cls(rows[i]!, 'on', on); attr(rows[i]!.firstElementChild!, 'aria-expanded', String(on)); attr(nodes[i]!, 'aria-pressed', String(on)); });
    mark();
    // Hauptgeschichte des Volks oder die eigene Geschichte eines Kommandanten
    const wechsel = (id: string) => { r.chapter = id; r.mission = undefined; draw(); stage.querySelector<HTMLElement>('.wer [aria-pressed="true"], .mis.on .btn')?.focus({ preventScroll: true }); };
    const person = (face: Element, name: string, c: (typeof ALLE)[number] | undefined) => h('button', { type: 'button', disabled: !c, 'aria-pressed': String(c === ch), click: () => c && wechsel(c.id) },
      face, h('span', {}, h('b', {}, name), h('span', {}, c ? (finished(c) ? 'Geschafft' : `${doneIn(c)} von ${c.missions.length}`) : 'Folgt später')));
    const wer = h('div', { class: 'wer', role: 'group', 'aria-label': 'Geschichte wählen' }, person(flag(ch.player), 'Hauptkampagne', CHAPTERS.find(c => c.player === ch.player)),
      ...[...chefsOf(ch.player)].map(id => ({ id, c: GENERALE.find(g => g.chef === id) })).sort((a, b) => Number(!a.c) - Number(!b.c)).map(({ id, c }) => person(portrait(id), CHEFS[id].name, c)));
    const chef = ch.chef && CHEFS[ch.chef];
    stage.replaceChildren(wer,
      h('div', { class: 'camp-w' }, h('h2', {}, ch.title), chef ? h('p', {}, h('b', {}, `${chef.name}, „${chef.beiname}“.`), ` ${chef.info} ${[...chef.plus, ...chef.minus].join('. ')}.`) : ch === FINALE ? h('p', {}, 'Alle neun Beweisstücke liegen auf dem Tisch. In dieser Mission kämpfen alle Kommandanten zusammen.') : h('p', {}, h('b', {}, own.style), ` ${own.info}`)),
      h('div', { class: 'sheet-p paper' },
        h('p', { class: 'print' }, h('b', {}, `Lagekarte ${own.name}`), h('span', {}, 'Höhen in Metern')),
        h('div', { class: 'chart' }, pic, ...nodes)),
      h('div', { class: 'camp-l' }, h('ol', { class: 'missions' }, ...rows),
        h('div', { class: 'row tales' },
          h('button', { type: 'button', class: 'btn quiet', click: () => nav.go({ s: 'story', chapter: ch.id, part: 'intro' }) }, icon('buch'), h('span', {}, 'Einleitung lesen')),
          finished(ch) ? h('button', { type: 'button', class: 'btn quiet', click: () => nav.go({ s: 'story', chapter: ch.id, part: 'outro' }) }, icon('buch'), h('span', {}, 'Ausgang lesen')) : null,
          !chef && ch !== FINALE && allesGeschafft() ? h('button', { type: 'button', class: 'btn prime', click: () => nav.go(schlussszene()) }, h('span', {}, 'Schlussszene ansehen'), sicon('weiter')) : null),
        akte(() => wechsel(FINALE.id))));
  }
  CHAPTERS.forEach((c, i) => {
    const n = doneIn(c), all = c.missions.length, t = h('button', {
      type: 'button', role: 'tab', style: `--c:${FACTIONS[c.player].color}`, 'aria-label': `${FACTIONS[c.player].name}, ${c.title}, ${n} von ${all} Missionen geschafft`, click: () => { r.chapter = c.id; r.mission = undefined; draw(); },
      keydown: (e: KeyboardEvent) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; e.preventDefault(); const to = tabs.children[(i + d + CHAPTERS.length) % CHAPTERS.length] as HTMLElement; to.click(); to.focus(); },
    }, flag(c.player), h('span', { class: 'side-t' }, h('b', {}, FACTIONS[c.player].name), h('span', { class: 'side-n' }, c.title)),
    h('span', { class: 'pips' }, ...c.missions.map(m => h('i', { class: medals(m.id) ? 'on' : '' }))));
    tabs.append(t);
  });
  draw();
  requestAnimationFrame(() => stage.querySelector('.mis.on:not(:first-child)')?.scrollIntoView({ block: 'nearest' }));
  return screen(nav, 'Kampagne', 'campaign', [tabs, stage]);
}

/** Einleitung oder Ausgang einer Kampagne als eigene Seite */
export function buildStory(nav: Nav, r: Extract<Route, { s: 'story' }>): HTMLElement {
  const ch = ALLE.find(c => c.id === r.chapter) ?? CHAPTERS[0]!, first = ch.missions[0]!, ids = ch.missions.map(m => m.id), wen = (c: typeof ch) => (c === FINALE ? c.title : c.chef ? CHEFS[c.chef].name : FACTIONS[c.player].name), name = wen(ch);
  const intro = r.part === 'intro', begin = intro && lockOf(first.id) === 'offen';
  // Nach dem Ende bietet sich die erste Seite an, die man noch nicht zu Ende gespielt hat
  const next = intro || ch === FINALE ? undefined : ch.chef && finaleOffen() && !finished(FINALE) ? FINALE : (ch.chef ? GENERALE : CHAPTERS).find(c => c !== ch && !finished(c));
  const ende = !intro && !ch.chef && ch !== FINALE && allesGeschafft(), fund = intro ? undefined : ch.beweis;
  const pic = h('div', { class: 'story-p', 'aria-hidden': 'true' });
  pic.innerHTML = chartSvg(frameFor(ids), { ids, done: intro ? 0 : ids.length });
  nav.sound.tell(ERZAEHLER, intro ? ch.intro : ch.outro);
  const on = () => {
    if (intro) sawIntro(ch.id);
    if (begin) nav.swap({ s: 'briefing', mission: first.id });
    else if (ende) nav.path({ s: 'campaign' }, schlussszene());
    else if (next) nav.path({ s: 'campaign', chapter: next.id });
    else nav.back();
  };
  return screen(nav, ch.chef || ch === FINALE ? name : intro ? `Kampagne ${name}` : `Kampagne ${name} abgeschlossen`, 'story', [h('div', { class: 'story-c paper', style: `--c:${FACTIONS[ch.player].color}` }, pic, h('div', { class: 'story-t' }, h('h2', {}, ch.chef ? portrait(ch.chef) : flag(ch.player), h('span', {}, ch.title)), h('p', {}, intro ? ch.intro : ch.outro),
    fund ? h('div', { class: 'fund' }, h('span', {}, `Beweisstück ${beweise().length} von ${BEWEISE}`), h('b', {}, fund.titel), h('p', {}, fund.text)) : null,
    h('button', { type: 'button', class: 'btn prime big', click: on }, h('span', {}, begin ? 'Zum ersten Briefing' : ende ? 'Zur Schlussszene' : next ? `Weiter mit ${wen(next)}` : 'Zur Karte'), sicon('weiter'))))]);
}
