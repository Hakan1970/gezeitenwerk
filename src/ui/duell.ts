import { chefsOf, FACTIONS, MAPS } from '../shared/data';
import type { ChefId, FactionId, NewGameOptions } from '../shared/types';
import { CODE_LAENGE, codeAus, einladung } from '../netz/nachricht';
import { verbinde } from '../netz/peer';
import { Sitzung, type Schluss } from '../netz/sitzung';
import { chefPick } from './chefs';
import { h, show, txt } from './dom';
import { nationPick } from './nation';
import { button } from './overlay';
import { portrait } from './portraits';
import { screen, type Nav, type Route } from './screen';
import { flag, sicon } from './screen-icons';
import { save, settings } from './settings';
import { umweltName } from './umwelt';

/** Kennung dieses Geräts für einen Raum, damit es nach einem Neuladen als derselbe Gast gilt */
function geraet(): string {
  const KEY = 'gezeitenwerk.gast';
  try { const alt = sessionStorage.getItem(KEY); if (alt) return alt; } catch { /* privater Modus */ }
  const neu = [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
  try { sessionStorage.setItem(KEY, neu); } catch { /* privater Modus */ }
  return neu;
}
export const eroeffne = (opts: NewGameOptions): Sitzung => new Sitzung(verbinde(null), opts);
export const betrete = (code: string): Sitzung => new Sitzung(verbinde(code), null, geraet(), { volk: settings.player, chef: f => settings.chefs[f] ?? chefsOf(f)[0]! });

/** Einladen oder mit einem Code beitreten */
export function buildDuell(nav: Nav): HTMLElement {
  const los = () => { const c = codeAus(feld.value); if (c.length === CODE_LAENGE) nav.go({ s: 'raum', sitzung: betrete(c) }); else { fehler.textContent = `Der Code hat ${CODE_LAENGE} Zeichen.`; feld.focus(); } };
  const feld = h('input', { type: 'text', id: 'raumcode', class: 'code-in', maxlength: CODE_LAENGE + 4, autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', placeholder: 'ABC234',
    input: () => { feld.value = codeAus(feld.value); fehler.textContent = ''; bei.disabled = feld.value.length !== CODE_LAENGE; }, keydown: (e: KeyboardEvent) => { if (e.key === 'Enter') los(); } });
  const bei = button('Beitreten', 'prime', los, 'play'), fehler = h('p', { class: 'said', role: 'status' });
  bei.disabled = true;
  return screen(nav, 'Mehrspieler', 'narrow duell', [
    h('p', { class: 'soft' }, 'Eins gegen eins über das Internet, auch Handy gegen PC. Du brauchst dafür kein Konto.'),
    h('section', { class: 'block' }, h('h2', {}, 'Freund einladen'), h('p', { class: 'soft' }, 'Du wählst Karte und Volk und bekommst einen Code zum Weitergeben.'), h('div', { class: 'row' }, button('Raum einrichten', 'prime', () => nav.go({ s: 'skirmish', duell: true }), 'play'))),
    h('section', { class: 'block' }, h('h2', {}, 'Mit Code beitreten'), h('label', { class: 'lab', for: 'raumcode' }, 'Einladungscode'), h('div', { class: 'code-r' }, feld, bei), fehler),
  ]);
}

const SCHLUSS: Record<Schluss, string> = {
  fassung: 'Ihr habt verschiedene Fassungen des Spiels. Ladet die Seite auf beiden Geräten neu und versucht es noch einmal.',
  voll: 'In diesem Raum spielen schon zwei.',
  zu: 'Dein Mitspieler hat den Raum geschlossen.',
  browser: 'Dieser Browser kann keine direkte Verbindung aufbauen. Versuche es mit einem anderen.',
};
const spieler = (wer: string, volk: FactionId | null, chef: ChefId | null, stand: string): HTMLElement => h('div', { class: `spieler ${volk ? '' : 'leer'}` },
  chef ? portrait(chef) : h('span', { class: 'face none' }, sicon('wuerfel')), h('div', {}, h('span', { class: 'soft' }, wer), h('b', {}, volk ? FACTIONS[volk].name : 'Noch niemand da'), h('span', { class: 'soft' }, stand)), volk ? flag(volk) : null);

/** Der Raum: Code weitergeben, Volk wählen, bereit sein, starten */
export function buildRaum(nav: Nav, r: Extract<Route, { s: 'raum' }>): HTMLElement {
  const s = r.sitzung, wirt = s.seite === 0;
  const lage = h('p', { class: 'lage', role: 'status' }), code = h('output', { class: 'code' }), kopiert = h('p', { class: 'said', role: 'status' });
  const link = () => einladung(s.code!);
  const teilen = button('Einladung schicken', 'prime', () => {
    if (!s.code) return;
    const text = `Spiel mit mir Kaltjoch! Raumcode: ${s.code}`;
    if (typeof navigator.share === 'function') { navigator.share({ title: 'Kaltjoch', text, url: link() }).catch(() => undefined); return; }
    navigator.clipboard?.writeText(`${text}\n${link()}`).then(() => { kopiert.textContent = 'Link kopiert. Schick ihn deinem Mitspieler.'; }, () => { kopiert.textContent = link(); }) ?? (kopiert.textContent = link());
  });
  const einladen = h('section', { class: 'block raum-c' }, h('span', { class: 'lab' }, 'Einladungscode'), code, h('div', { class: 'row' }, teilen), kopiert);
  const karte = h('p', { class: 'soft' }), beide = h('div', { class: 'gegenueber' }), wahl = h('section', { class: 'block' });
  const start = button('Partie starten', 'prime big', () => s.starte(), 'play');
  const bereit = button('Bereit', 'prime big', () => s.waehle({ bereit: !s.gast?.bereit }), 'ok');

  let gezeigt = '';
  function waehle(): void {
    const g = s.gast, o = s.raum; if (wirt || !g || !o) return;
    const jetzt = `${g.volk}:${g.chef}:${o.player}`; if (jetzt === gezeigt) return;
    gezeigt = jetzt;
    const aktiv = wahl.contains(document.activeElement) ? document.activeElement?.closest('[role=radiogroup]')?.getAttribute('aria-label') : null;
    wahl.replaceChildren(h('span', { class: 'lab' }, 'Dein Volk'), nationPick('Dein Volk', g.volk, volk => { save({ player: volk }); s.waehle({ volk, chef: settings.chefs[volk], bereit: false }); }, { f: o.player!, why: 'Dein Mitspieler' }),
      h('p', { class: 'soft' }, FACTIONS[g.volk].style), h('span', { class: 'lab' }, 'Kommandant'), chefPick('Dein Kommandant', g.volk, g.chef, chef => { save({ chefs: { ...settings.chefs, [g.volk]: chef } }); s.waehle({ chef, bereit: false }); }));
    if (aktiv) wahl.querySelector<HTMLElement>(`[aria-label="${aktiv}"] [aria-checked="true"]`)?.focus({ preventScroll: true });
  }
  function zeige(): void {
    const o = s.raum, g = s.gast, da = s.offen && !s.schluss;
    txt(code, s.code ?? '······'); teilen.disabled = !s.code;
    show(einladen, wirt && !da && !s.schluss);
    lage.classList.toggle('schlecht', !!s.schluss || s.stoerung === 'vermittlung');
    txt(lage, s.schluss ? SCHLUSS[s.schluss]
      : s.stoerung === 'vermittlung' ? 'Die Vermittlung ist gerade nicht erreichbar. Ich versuche es weiter, prüfe solange deine Internetverbindung.'
      : wirt ? (!s.code ? 'Der Raum wird geöffnet …' : !da || !g ? 'Warte auf deinen Mitspieler. Lass diese Seite so lange offen.' : g.bereit ? 'Dein Mitspieler ist bereit. Es kann losgehen!' : 'Dein Mitspieler ist da und wählt noch.')
      : !da ? (s.stoerung === 'niemand' ? 'Unter diesem Code wartet gerade niemand. Stimmt der Code, und hat dein Mitspieler die Seite noch offen? Ich versuche es weiter.' : 'Verbinde mit deinem Mitspieler …')
      : g?.bereit ? 'Du bist bereit. Dein Mitspieler startet die Partie.' : 'Verbunden! Wähle dein Volk und melde dich bereit.');
    if (o) {
      txt(karte, `${MAPS[o.map!].name}, ${o.big ? 'große' : 'kleine'} Karte ${o.seed}, ${umweltName({ tageszeit: o.tageszeit!, jahreszeit: o.jahreszeit! })}`);
      const er = spieler(wirt ? 'Du' : 'Dein Mitspieler', o.player!, o.chef!, wirt ? 'Gastgeber' : 'Startet die Partie');
      const du = spieler(wirt ? 'Dein Mitspieler' : 'Du', da && g ? g.volk : null, da && g ? g.chef : null, !da || !g ? '' : g.bereit ? 'Bereit' : 'Wählt noch');
      beide.replaceChildren(...(wirt ? [er, du] : [du, er]));
    }
    for (const x of [karte, beide]) show(x, !!o);
    waehle(); show(wahl, !wirt && !!g && da);
    show(start, wirt); start.disabled = !da || !g?.bereit;
    show(bereit, !wirt); bereit.disabled = !da || !g; txt(bereit.lastElementChild!, g?.bereit ? 'Doch nicht bereit' : 'Bereit');
  }
  s.onAendern = zeige;
  const el = screen(nav, 'Mehrspieler', 'narrow duell', [lage, einladen, beide, karte, wahl], [bereit, start]);
  zeige();
  return el;
}

/** Hinweis über der laufenden Partie, wenn der Mitspieler fehlt oder die Spiele auseinanderlaufen */
export function createWarte(root: HTMLElement, s: Sitzung, raus: () => void): { update(dt: number, stockt: boolean, entzweit: boolean): void } {
  const text = h('b'), sub = h('span'), ende = button('Partie beenden', '', raus), el = h('div', { class: 'warte panel', role: 'status', hidden: true }, h('i', { class: 'dreh' }), h('div', {}, text, sub), ende);
  root.append(el);
  let t = 0;
  return {
    update(dt, stockt, entzweit) {
      t = stockt || entzweit ? t + dt : 0;
      show(el, t > 0.8 || entzweit);
      if (el.hidden) return;
      txt(text, entzweit ? 'Die beiden Spiele laufen auseinander' : s.offen ? 'Warte auf deinen Mitspieler' : 'Verbindung unterbrochen');
      txt(sub, entzweit ? 'Das ist ein Fehler im Spiel. Diese Partie zählt für niemanden.' : s.offen ? 'Gleich geht es weiter.' : 'Ich verbinde euch wieder. Die Partie geht dann an derselben Stelle weiter.');
      show(ende, entzweit || t > 15);
    },
  };
}
