import { BUILDINGS, defOf } from '../shared/data';
import { MISSIONS } from '../campaign/missions';
import type { Entity, GameEvent, UIContext } from '../shared/types';
import { speaker } from './briefing';
import { Cam } from './camera';
import { createCoach } from './coach';
import { Controller } from './controller';
import { cls, attr, h, vibrate } from './dom';
import { ending } from './ending';
import { createHud } from './hud';
import { bindInput } from './input';
import { createMinimap } from './minimap';
import { createObjectives } from './objectives';
import { button, dialog, edgeScroll, howTo, quality, speed as tempo, sure, volume } from './overlay';
import { recordWin } from './progress';
import { createRadio } from './radio';
import { SLOTS, slotList } from './saves';
import type { GameUI, Session } from './session';
import { settings } from './settings';
import { createTide, WARN_AT } from './tide';

/** Startblick: Basis, sonst die eigene Truppe, sonst die Kartenmitte */
function lookAt(ctx: UIContext): { x: number; z: number } {
  const st = ctx.game.state, own: Entity[] = [...st.entities.values()].filter(e => e.side === 0);
  const hq = own.find(e => e.kind === 'kommando') ?? own.find(e => e.isBuilding);
  if (hq || !own.length) return hq ?? { x: st.map.size / 2, z: st.map.size / 2 };
  const mid = { x: own.reduce((s, e) => s + e.x, 0) / own.length, z: own.reduce((s, e) => s + e.z, 0) / own.length };
  return own.reduce((a, b) => (Math.hypot(b.x - mid.x, b.z - mid.z) < Math.hypot(a.x - mid.x, a.z - mid.z) ? b : a));
}

export function createUI(ctx: UIContext, ses: Session): GameUI {
  const { root, canvas, game, renderer, sound } = ctx, st = game.state;
  root.classList.add('hud');
  const base = lookAt(ctx);
  const cam = new Cam(renderer, st.map, base, innerWidth < innerHeight ? 56 : innerHeight < 500 ? 38 : 46);
  const ctl = new Controller(ctx, cam);
  const tide = createTide(), map = createMinimap(ctl, cam);
  let speed = settings.speed, over: { el: HTMLElement; close(): void } | null = null, ended = false, endTimer = 0;

  const hud = createHud(ctl, tide.el, map.el, { pause, jump: p => cam.goTo(p) });
  const box = h('div', { class: 'box', hidden: true }), hold = h('div', { class: 'hold', hidden: true });
  root.append(box, hold, ...hud.els);
  const dirty = { v: true };
  ctl.changed = () => { dirty.v = true; };
  ctl.notify = hud.toast;
  const jump = (p: { x: number; z: number }) => { sound.ui('click'); cam.goTo(p); };
  const coach = createCoach(ctl, hud.notes, hud.hint, ses.mode === 'tutorial' ? 'tutorial' : ctx.opts.mission && ctx.opts.mission === MISSIONS[0]?.id ? 'mission' : null, ctx.onCampaign);
  const goals = createObjectives(st, hud.notes, jump), radio = createRadio(hud.notes);
  sound.setVolume(settings.volume); renderer.setQuality(settings.quality); hud.speed(speed);

  function resume(): void { over?.close(); over = null; sound.ui('click'); }
  function pause(): void {
    if (over || ended) return;
    sound.ui('click');
    const leaveNote = h('p', { class: 'slot-note', role: 'status' });
    let stuck = false;
    const leave = button('Sichern und beenden', '', () => {
      if (stuck || ses.save('auto')) { (ctx.opts.mission ? ctx.onCampaign : ctx.onMenu)(); return; }
      stuck = true; leave.lastElementChild!.textContent = 'Trotzdem beenden';
      leaveNote.textContent = 'Speichern hat nicht geklappt. Der Speicher des Browsers ist voll oder gesperrt. Beendest du jetzt, ist die Partie verloren.';
    });
    over = dialog(root, 'Pause', 'pause',
      h('div', { class: 'fields' }, volume(sound), quality(q => { renderer.setQuality(q); sound.ui('click'); }),
        tempo(v => { speed = v; hud.speed(v); sound.ui('click'); }), ctl.touch ? null : edgeScroll()),
      h('div', {},
        h('details', {}, h('summary', {}, 'Speichern und laden'), slotList(SLOTS, { save: ses.save, load: ses.load })),
        radio.log.length ? h('details', {}, h('summary', {}, 'Funksprüche nachlesen'), h('dl', { class: 'log' }, ...radio.log.flatMap(l => [h('dt', {}, speaker(l.speaker).name), h('dd', {}, l.text)]))) : null,
        h('details', {}, h('summary', {}, 'Steuerung'), howTo(ctl.touch))),
      h('div', { class: 'row stick' }, leaveNote, sure('Neu starten', 'Wirklich neu?', () => ctx.onRestart(ctx.opts)), leave, button('Weiter', 'prime', resume, 'play')));
  }
  function finish(won: boolean): void {
    if (ended) return;
    ended = true; over?.close(); over = null; ctl.cancelPlacing(); ctl.clear();
    // Sofort eintragen, falls die Seite vor dem Dialog geschlossen wird
    const got = won && ctx.opts.mission ? recordWin(ctx.opts.mission, st.time, st.mission) : null;
    endTimer = window.setTimeout(() => { over = ending(ctx, ses, won, got); }, 1600);
  }

  const input = bindInput(ctl, cam, canvas, box, hold, {
    blocked: () => !!over || ended,
    escape() {
      if (ended) return;
      if (over) { resume(); return; }
      if (ctl.view.ghost) ctl.cancelPlacing();
      else if (ctl.mode !== 'normal') ctl.setMode(ctl.mode);
      else if (hud.sheetOpen && !hud.wide) hud.toggleSheet(false);
      else if (ctl.selected.size) ctl.clear();
      else pause();
    },
    toggleBuild: () => hud.toggleSheet(),
    hotkey: hud.hotkey,
    setTouch(on) { if (ctl.touch !== on) { ctl.touch = on; dirty.v = true; } },
  });
  const onHide = () => { if (document.hidden) pause(); };
  document.addEventListener('visibilitychange', onHide);
  const unlock = () => sound.unlock();
  addEventListener('pointerdown', unlock, { once: true });
  addEventListener('keydown', unlock, { once: true });

  let tHud = 0, tMap = 0, warned = false, lastAlarm = -1e9, lastPulse = -1e9;
  return {
    view: ctl.view,
    get paused() { return !!over; },
    get speed() { return speed; },
    update(dt) {
      input.frame(dt);
      ctl.prune();
      tMap -= dt;
      if (tMap <= 0) { tMap = 0.16; map.draw(); } // vor cam.update: Projektion passt noch zur Kamera
      cam.update(dt);
      if (!over) radio.update(dt);
      tHud -= dt;
      if (tHud <= 0 || dirty.v) {
        if (tHud <= 0) { ctl.checkGhost(); hud.update(); tide.draw(st.tide); coach.update(); goals.update(); tHud = 0.125; } else hud.paint();
        dirty.v = false;
        attr(root, 'data-input', ctl.touch ? 'touch' : 'mouse'); attr(root, 'data-mode', ctl.view.ghost ? 'place' : ctl.mode);
        cls(root, 'bld-open', !!ctl.building() && !ctl.view.ghost);
      }
      const t = st.tide, soon = t.phase === 'ebbe' && t.nextIn <= WARN_AT;
      if (soon && !warned) { hud.toast(`Flut in ${Math.ceil(t.nextIn)} Sekunden. Verlasse die Senken.`, 'warn'); vibrate(60); }
      warned = soon;
      if (st.winner !== null) finish(st.winner === 0);
    },
    handleEvents(ev: GameEvent[]) {
      const now = performance.now();
      for (const e of ev) {
        if (e.type === 'underAttack' && e.side === 0) {
          ctl.lastAlert = { x: e.x, z: e.z };
          if (now - lastPulse > 1500) { lastPulse = now; map.pulse(e); }
          const c = renderer.camera, far = Math.hypot(c.x - e.x, c.z - e.z) > c.dist * 0.6;
          if (now - lastAlarm > 9000 && far) { lastAlarm = now; hud.toast('Du wirst angegriffen.', 'alarm', ctl.lastAlert); vibrate([40, 60, 40]); }
        } else if (e.type === 'built' && e.side === 0 && st.time > 1) {
          hud.toast(`Fertig gebaut: ${BUILDINGS[e.kind].name}.`);
        } else if (e.type === 'radio') radio.push(e);
        else if (e.type === 'focus') cam.goTo(e);
        else if (e.type === 'unlock') hud.toast(`Ab jetzt verfügbar: ${defOf(e.kind).name}.`);
        else if (e.type === 'objective') {
          const o = st.mission?.objectives.find(x => x.id === e.id);
          if (o) hud.toast(`${{ neu: o.optional ? 'Neues Nebenziel' : 'Neues Ziel', erfuellt: 'Erfüllt', gescheitert: 'Gescheitert' }[e.status]}: ${o.text}.`, e.status === 'gescheitert' ? 'warn' : 'info', e.status === 'neu' && o.marker ? o.marker : undefined);
          dirty.v = true;
        } else if (e.type === 'gameOver') finish(e.winner === 0);
      }
    },
    back() {
      if (ended || over) return false;
      pause(); return true;
    },
    notify: t => hud.toast(t, 'warn'),
    dispose() {
      clearTimeout(endTimer); input.dispose(); hud.dispose(); tide.dispose(); map.dispose();
      document.removeEventListener('visibilitychange', onHide);
      removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock);
      root.replaceChildren(); root.classList.remove('hud');
    },
  };
}
