import { readCheckpoints, saveAt, type Checkpoint, type CheckpointRecord } from './checkpoints';
import { h, mmss } from './dom';
import { icon } from './icons';
import { LEVEL } from './saves';
import type { Nav, Route } from './screen';

/** Weg in die Partie ab einem Checkpoint */
export function checkpointRoute(r: CheckpointRecord, p: Checkpoint): Extract<Route, { s: 'game' }> {
  const save = saveAt(r, p);
  return { s: 'game', mode: 'kampagne', opts: save.opts, from: { rec: { at: r.at, mode: 'kampagne', time: p.uhr, save }, slot: null, checkpoint: save.opts.mission! } };
}

/** Checkpoints zur Auswahl, der jüngste oben; mit frage löst erst der zweite Druck aus */
export function checkpointListe(punkte: Checkpoint[], ab: (p: Checkpoint) => void, frage: boolean): HTMLElement {
  return h('ul', { class: 'cps' }, ...[...punkte].reverse().map((p) => {
    const text = h('span', {}, p.text);
    let scharf = 0;
    const ruhe = () => { clearTimeout(scharf); scharf = 0; b.classList.remove('armed'); text.textContent = p.text; };
    const b: HTMLButtonElement = h('button', { type: 'button', blur: () => ruhe(), click: () => {
      if (!frage || scharf) { ruhe(); ab(p); return; }
      b.classList.add('armed'); text.textContent = 'Wirklich hierhin zurück?'; scharf = window.setTimeout(ruhe, 3000);
    } }, h('time', {}, mmss(p.uhr)), text, icon('play'));
    return h('li', {}, b);
  }));
}

/** Hinweis außerhalb der Partie: Diese Mission lässt sich ab dem letzten Checkpoint fortsetzen */
export function checkpointKarte(nav: Nav, mission: string): HTMLElement | null {
  const r = readCheckpoints(mission), p = r?.punkte[r.punkte.length - 1];
  if (!r || !p) return null;
  return h('div', { class: 'cp-k' },
    h('p', {}, h('span', {}, `Checkpoint bei ${mmss(p.uhr)} Minuten, ${LEVEL[r.save.opts.difficulty]}`), h('b', {}, p.text)),
    h('button', { type: 'button', class: 'btn', click: () => nav.go(checkpointRoute(r, p)) }, icon('play'), h('span', {}, 'Ab Checkpoint weiter')));
}
