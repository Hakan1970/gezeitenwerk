import { TICK } from '../shared/data';
import type { Glocke } from '../render/glocke';
import type { CameraState, GameState, Sound, SzeneState } from '../shared/types';
import { speaker } from './briefing';
import type { Cam } from './camera';
import { css, h, reducedMotion } from './dom';
import { portrait } from './portraits';
import { glockeZeichen } from './radio';
import { sicon } from './screen-icons';

interface Blickwinkel { x: number; z: number; dist: number; neigung: number; drehung: number; winkel: number }
const WERTE = ['x', 'z', 'dist', 'neigung', 'drehung', 'winkel'] as const;

/**
 * Zwischensequenz: Die Simulation rechnet Kamera und Untertitel aus, hier wird nur geglättet und gezeigt.
 * Solange sie läuft, steht data-szene am Wurzelelement, und style.css blendet die übrige Bedienung aus.
 */
export function createSzene(st: GameState, root: HTMLElement, cam: Cam, view: CameraState, hooks: { weiter(): void; sound: Sound; glocke: Glocke }): { readonly an: boolean; update(dt: number): void } {
  const who = h('span', { class: 'sz-w' }), text = h('p', { class: 'sz-t', 'aria-live': 'polite' }), blende = h('div', { class: 'sz-b' });
  const el = h('section', { class: 'szene', 'aria-label': 'Zwischensequenz', hidden: true }, blende,
    h('div', { class: 'sz-o' }, h('button', { type: 'button', class: 'btn sz-x', click: hooks.weiter }, h('span', {}, 'Überspringen'), sicon('weiter'))),
    h('div', { class: 'sz-u' }, h('div', { class: 'sz-l' }, who, text)));
  root.append(el);
  let an = false, vorher = { x: 0, z: 0, dist: 0 }, a: Blickwinkel | null = null, b: Blickwinkel | null = null, tick = -1, seit = 0, schnitt = -1, gesagt = '', id = '';

  const werte = (k: SzeneState): Blickwinkel => ({ x: k.x, z: k.z, dist: k.dist, neigung: k.neigung, drehung: k.drehung, winkel: k.winkel });
  function schneide(): void {
    blende.classList.remove('zu');
    if (reducedMotion()) return;
    void blende.offsetWidth; blende.classList.add('zu');
  }
  function zeile(k: SzeneState): void {
    const l = k.zeile, s = l ? `${l.speaker}|${l.text}` : '';
    if (s === gesagt) return;
    gesagt = s; hooks.glocke.still();
    who.parentElement!.hidden = !l;
    if (!l) { text.textContent = ''; return; }
    who.replaceChildren(portrait(l.speaker), h('b', {}, speaker(l.speaker).name, l.falsch ? glockeZeichen() : null));
    text.textContent = l.text;
    const dauer = hooks.sound.tell(l.speaker, l.text);
    if (l.falsch) hooks.glocke.laeuten(dauer);
  }
  function ende(): void {
    an = false; el.hidden = true; gesagt = ''; id = ''; hooks.sound.hush(); hooks.glocke.still();
    delete root.dataset.szene;
    // Nach der Schlussszene bleibt das letzte Bild hinter dem Ergebnis stehen
    if (st.winner !== null) return;
    delete view.szene;
    cam.setze(vorher, vorher.dist);
  }
  return {
    get an() { return an; },
    update(dt) {
      const k = st.mission?.szene ?? null;
      if (!k) { if (an) ende(); return; }
      if (!an) { an = true; vorher = { x: view.x, z: view.z, dist: view.dist }; root.dataset.szene = 'an'; el.hidden = false; who.parentElement!.hidden = true; }
      if (id !== k.id || schnitt !== k.schnitt || !b) { id = k.id; schnitt = k.schnitt; a = b = werte(k); tick = st.tick; seit = 0; schneide(); }
      else if (tick !== st.tick) { a = jetzt(); b = werte(k); tick = st.tick; seit = 0; }
      seit += dt;
      const v = jetzt(), hoch = innerWidth / innerHeight, ruhig = reducedMotion() ? 0 : 1;
      view.x = v.x; view.z = v.z;
      // Im Hochformat sähe man sonst nur einen schmalen Streifen
      view.dist = v.dist * Math.min(Math.max(Math.sqrt(1.25 / hoch), 1), 1.55);
      view.szene = { neigung: v.neigung, drehung: v.drehung, winkel: v.winkel };
      css(el, '--zeit', ruhig ? String(Math.min(k.t / k.dauer, 1)) : '0');
      zeile(k);
    },
  };
  /** zwischen den letzten beiden Schritten der Simulation */
  function jetzt(): Blickwinkel {
    const f = Math.min(seit / TICK, 1), out = { ...b! };
    if (a) for (const w of WERTE) out[w] = a[w] + (b![w] - a[w]) * f;
    return out;
  }
}
