import type { GameEvent, NewGameOptions, Sound, UI, UIContext } from '../shared/types';
import { Cam } from './camera';
import { createCoach } from './coach';
import { Controller } from './controller';
import { cls, attr, h, mmss, vibrate } from './dom';
import { createHud } from './hud';
import { bindInput } from './input';
import { buildMenu } from './menu';
import { createMinimap } from './minimap';
import { button, dialog, howTo, quality, segment, sure, volume } from './overlay';
import { save, settings } from './settings';
import { createTide, WARN_AT } from './tide';

export function showMenu(root: HTMLElement, sound: Sound, start: (o: NewGameOptions) => void): void { buildMenu(root, sound, start); }

export function createUI(ctx: UIContext): UI {
  const { root, canvas, game, renderer, sound } = ctx, st = game.state;
  root.classList.add('hud');
  const base = [...st.entities.values()].find(e => e.side === 0 && e.kind === 'leuchtfeuer') ?? { x: st.map.size / 2, z: st.map.size / 2 };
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
  const coach = createCoach(ctl, hud.notes, hud.hint);
  sound.setVolume(settings.volume); renderer.setQuality(settings.quality); hud.speed(speed);

  const again = () => ctx.onRestart({ seed: (Math.random() * 2 ** 31) | 0, difficulty: settings.difficulty });
  function resume(): void { over?.close(); over = null; sound.ui('click'); }
  function pause(): void {
    if (over || ended) return;
    sound.ui('click');
    const edge = h('label', { class: 'field check' }, h('span', { class: 'lab' }, 'Am Bildrand scrollen'), h('input', { type: 'checkbox', checked: settings.edge, change: (e: Event) => save({ edge: (e.target as HTMLInputElement).checked }) }));
    over = dialog(root, 'Pause', 'pause',
      h('div', { class: 'fields' }, volume(sound), quality(q => { renderer.setQuality(q); sound.ui('click'); }),
        segment('Tempo', [[1, '1x'], [1.5, '1,5x'], [2, '2x']], speed, v => { speed = v; save({ speed: v }); hud.speed(v); sound.ui('click'); }),
        ctl.touch ? null : edge),
      h('details', {}, h('summary', {}, 'Steuerung'), howTo(ctl.touch)),
      h('div', { class: 'row' }, sure('Neu starten', 'Wirklich neu?', again), sure('Zum Menü', 'Wirklich beenden?', ctx.onMenu), button('Weiter', 'prime', resume, 'play')));
  }
  function finish(won: boolean): void {
    if (ended) return;
    ended = true; over?.close(); over = null; ctl.cancelPlacing(); ctl.clear();
    const [a, b] = st.players;
    const row = (n: string, x: number, y: number) => h('tr', {}, h('th', { scope: 'row' }, n), h('td', {}, Math.round(x).toLocaleString('de-DE')), h('td', {}, Math.round(y).toLocaleString('de-DE')));
    endTimer = window.setTimeout(() => {
      over = dialog(root, won ? 'Die Küste gehört dir' : 'Leuchtfeuer erloschen', won ? 'end won' : 'end lost',
        h('p', { class: 'lead' }, won ? `Du hast den Rostbund in ${mmss(st.time)} Minuten geschlagen.` : `Der Rostbund hat dich nach ${mmss(st.time)} Minuten überrannt.`),
        h('table', {}, h('thead', {}, h('tr', {}, h('td'), h('th', { scope: 'col' }, 'Lotsen'), h('th', { scope: 'col' }, 'Rostbund'))),
          h('tbody', {}, row('Salz gefördert', a.stats.mined, b.stats.mined), row('Gebaut', a.stats.built, b.stats.built), row('Zerstört', a.stats.killed, b.stats.killed), row('Verloren', a.stats.lost, b.stats.lost))),
        h('div', { class: 'row' }, button('Zum Menü', '', ctx.onMenu), button('Noch einmal', 'prime', again, 'play')));
    }, 1600);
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
      tHud -= dt;
      if (tHud <= 0 || dirty.v) {
        if (tHud <= 0) { ctl.checkGhost(); hud.update(); tide.draw(st.tide); coach.update(); tHud = 0.125; } else hud.paint();
        dirty.v = false;
        attr(root, 'data-input', ctl.touch ? 'touch' : 'mouse'); attr(root, 'data-mode', ctl.view.ghost ? 'place' : ctl.mode);
        cls(root, 'bld-open', !!ctl.building() && !ctl.view.ghost);
      }
      const t = st.tide, soon = t.phase === 'ebbe' && t.nextIn <= WARN_AT;
      if (soon && !warned) { hud.toast(`Flut in ${Math.ceil(t.nextIn)} Sekunden. Raus aus den Senken.`, 'warn'); vibrate(60); }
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
          hud.toast({ leuchtfeuer: 'Leuchtfeuer steht.', muehle: 'Gezeitenmühle läuft.', salzwerk: 'Salzwerk nimmt Salz an.', werft: 'Werft ist bereit.', turm: 'Harpunenturm ist scharf.' }[e.kind]);
        } else if (e.type === 'gameOver') finish(e.winner === 0);
      }
    },
    dispose() {
      clearTimeout(endTimer); input.dispose(); hud.dispose(); tide.dispose(); map.dispose();
      document.removeEventListener('visibilitychange', onHide);
      removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock);
      root.replaceChildren(); root.classList.remove('hud');
    },
  };
}
