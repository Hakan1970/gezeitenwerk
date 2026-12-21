import './ui/style.css';
import { createGame } from './sim';
import { createRenderer } from './render';
import { createSound } from './render/sound';
import { createUI, showMenu } from './ui';
import { TICK } from './shared/data';
import type { NewGameOptions, UI, Renderer, Game } from './shared/types';

const app = document.getElementById('app')!;
const sound = createSound();
let stop: (() => void) | null = null;

function start(opts: NewGameOptions): void {
  stop?.();
  app.replaceChildren();
  const canvas = document.createElement('canvas');
  canvas.id = 'view';
  const root = document.createElement('div');
  root.id = 'hud';
  app.append(canvas, root);

  const game: Game = createGame(opts);
  const renderer: Renderer = createRenderer(canvas, game.state);
  const ui: UI = createUI({ root, canvas, game, renderer, sound, opts, onRestart: start, onLoad: () => {}, onMenu: menu, onCampaign: menu });
  const onResize = () => renderer.resize();
  addEventListener('resize', onResize);

  let last = performance.now(), acc = 0, raf = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!ui.paused && !document.hidden) acc += dt * ui.speed;
    let steps = 0;
    while (acc >= TICK && steps < 6) { game.step(); acc -= TICK; steps++; }
    if (steps === 6) acc = 0; // langsame Geräte: lieber Zeitlupe als Stau
    const events = game.drainEvents();
    if (events.length) {
      renderer.handleEvents(events, game.state);
      sound.handleEvents(events, game.state, renderer.camera);
      ui.handleEvents(events);
    }
    ui.update(dt);
    renderer.render(game.state, ui.view, Math.min(acc / TICK, 1), dt);
  };
  raf = requestAnimationFrame(frame);

  if (import.meta.env.DEV || location.hash === '#debug') {
    Object.assign(window, { __gw: { game, renderer, ui } });
  }
  stop = () => {
    cancelAnimationFrame(raf);
    removeEventListener('resize', onResize);
    ui.dispose();
    renderer.dispose();
    stop = null;
  };
}

function menu(): void {
  stop?.();
  app.replaceChildren();
  showMenu(app, sound, start);
}

menu();
