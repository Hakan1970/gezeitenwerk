import './ui/style.css';
import './ui/leiste.css';
import './ui/screens.css';
import './ui/menues.css';
import * as sim from './sim';
import { createRenderer } from './render';
import { createSound } from './render/sound';
import { createUI } from './ui';
import { buildBriefing } from './ui/briefing';
import { buildCampaign, buildStory, toMission } from './ui/campaign';
import { buildMenu } from './ui/menu';
import { buildTech } from './ui/nation';
import { buildGuide, buildLoading, buildSaves, buildSettings } from './ui/pages';
import { Wegmarken, clearCheckpoints, passt, readCheckpoints, writeCheckpoint } from './ui/checkpoints';
import { checkpointRoute } from './ui/checkpoint-liste';
import { clearSlot, markBad, readSlot, writeSlot, type Mode, type Slot } from './ui/saves';
import { playing } from './ui/progress';
import type { Nav, Route } from './ui/screen';
import type { GameUI, Session } from './ui/session';
import { coarse, save, settings } from './ui/settings';
import { Bremse } from './render/takt';
import { betrete, buildDuell, buildRaum } from './ui/duell';
import { codeAusHash } from './netz/nachricht';
import { Gleichtakt } from './netz/gleichtakt';
import type { Sitzung } from './netz/sitzung';
import { buildSkirmish } from './ui/skirmish';
import { missionById } from './campaign/missions';
import { mmss } from './ui/dom';
import { TICK } from './shared/data';
import { setzeSeite } from './shared/seite';
import type { Game, GameEvent, Renderer, SaveGame } from './shared/types';

type GameRoute = Extract<Route, { s: 'game' }>;
const AUTOSAVE = 60;
/** Sekunden, die eine neue Partie laufen muss, bevor sie den automatischen Stand einer anderen ersetzt */
const SCHNUPPERN = 60;
const app = document.getElementById('app')!;
const sound = createSound();
sound.setVolume(settings.volume); sound.setMusic(settings.music); sound.setVoice(settings.voice);

// ---- Weg durch die Bildschirme ----------------------------------------------
// stack ist die Wahrheit, der Verlauf des Browsers trägt nur die Tiefe und liefert die Zurück-Taste.
const stack: Route[] = [{ s: 'menu' }];
let running: { ui: GameUI | null; stop(): void } | null = null;
let run = 0; // jeder Bildschirmwechsel entwertet noch wartende Ladevorgänge
let skip = 0; // selbst ausgelöste popstate-Ereignisse

const top = (): Route => stack[stack.length - 1]!;
const push = () => history.pushState({ gw: stack.length - 1 }, '');
const rewind = (n: number) => { if (n > 0) { skip++; history.go(-n); } };

const nav: Nav = {
  sound,
  go(r) { stack.push(r); push(); show(); },
  swap(r) { stack[stack.length - 1] = r; show(); },
  back() { if (stack.length > 1) history.back(); },
  path(...rs) {
    const old = stack.length;
    stack.splice(1, stack.length, ...rs);
    if (stack.length < old) rewind(old - stack.length);
    else for (let d = old; d < stack.length; d++) history.pushState({ gw: d }, '');
    show();
  },
};

addEventListener('popstate', e => {
  if (skip) { skip--; return; }
  const depth = Number((e.state as { gw?: number } | null)?.gw ?? 0);
  if (depth >= stack.length) { rewind(depth - stack.length + 1); return; } // Vorwärts-Taste: nichts zum Zeigen
  const now = top();
  if (now.s === 'game') {
    // Die erste Zurück-Taste öffnet nur die Pause, die zweite verlässt die Partie (gesichert)
    if (running?.ui?.back()) { for (let d = depth + 1; d < stack.length; d++) history.pushState({ gw: d }, ''); return; }
  }
  stack.length = depth + 1;
  // Nach einer Mission zur Karte, nicht noch einmal ins Briefing
  if (now.s === 'game' && now.mode === 'kampagne' && top().s === 'briefing') { stack.pop(); rewind(1); }
  show();
});
addEventListener('keydown', e => {
  // Im Mehrspielerraum würde Escape die Einladung zerstören, dort gilt nur der Zurück-Knopf
  if (e.key === 'Escape' && !e.repeat && !running && stack.length > 1 && top().s !== 'raum') { e.preventDefault(); nav.back(); }
});
// vor den Knöpfen: Schon der erste Druck kann zu einer Seite führen, auf der jemand spricht
app.addEventListener('click', () => { if (!running?.ui) sound.unlock(); }, { capture: true });
app.addEventListener('click', e => {
  if (running?.ui) return; // in der Partie macht das HUD seine Töne selbst
  const b = (e.target as Element).closest('button');
  if (b) sound.ui(b.matches('.go, .prime') ? 'start' : b.matches('[role=tab], [role=radio], .seg *') ? 'tab' : b.matches('[aria-label="Zurück"]') ? 'close' : 'click');
});

function show(): void {
  running?.stop();
  sound.hush();
  run++;
  const r = top();
  raumPflegen();
  sound.scene(r.s === 'game' ? 'spiel' : 'menue');
  if (r.s === 'game') { void play(r); return; }
  const el = r.s === 'menu' ? buildMenu(nav)
    : r.s === 'campaign' ? buildCampaign(nav, r)
    : r.s === 'story' ? buildStory(nav, r)
    : r.s === 'briefing' ? buildBriefing(nav, r.mission, r.note)
    : r.s === 'skirmish' ? buildSkirmish(nav, r)
    : r.s === 'duell' ? buildDuell(nav)
    : r.s === 'raum' ? buildRaum(nav, r)
    : r.s === 'saves' ? buildSaves(nav, r.note)
    : r.s === 'settings' ? buildSettings(nav)
    : r.s === 'tech' ? buildTech(nav, r)
    : buildGuide(nav, r);
  app.replaceChildren(el);
  // Vorleseprogramme und Tastatur beginnen oben auf der neuen Seite
  el.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
}

/** Verbindung des Mehrspielers: lebt, solange ihr Raum im Weg liegt */
let sitzung: Sitzung | null = null;
function raumPflegen(): void {
  const r = stack.find(x => x.s === 'raum'), neu = r?.s === 'raum' ? r.sitzung : null;
  if (neu === sitzung) return;
  sitzung?.ende(); sitzung = neu;
  if (neu) neu.onStart = opts => {
    const spiel: GameRoute = { s: 'game', mode: 'duell', opts, sitzung: neu };
    if (top().s === 'game') nav.swap(spiel); else if (top().s === 'raum') nav.go(spiel);
  };
}

/** zwei Bilder abwarten, damit das Ladebild wirklich zu sehen ist, bevor der Hauptfaden blockiert */
const painted = () => new Promise<void>(ok => { requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, 30))); setTimeout(ok, 400); });

// ---- Partie -------------------------------------------------------------------
async function play(r: GameRoute): Promise<void> {
  const me = run, { opts, from } = r;
  const title = opts.mission ? missionById(opts.mission)?.title ?? 'Mission' : r.mode === 'tutorial' ? 'Tutorial' : r.mode === 'duell' ? 'Mehrspieler' : 'Gefecht';
  const veil = buildLoading(title, from ? `Dein ${from.checkpoint ? 'Checkpoint' : 'Stand'} bei ${mmss(from.rec.time)} Minuten wird nachgerechnet. Das kann einige Sekunden dauern.` : 'Die Karte wird vorbereitet.');
  app.replaceChildren(veil);
  await painted();
  if (me !== run) return;

  let game: Game | null = null;
  setzeSeite(r.sitzung?.seite ?? 0);
  if (r.sitzung) {
    if (!r.sitzung.partie) { nav.path(); return; }
    const { seite } = r.sitzung, welt = sim.createDuell(opts);
    game = r.sitzung.haenge((nr, sende) => new Gleichtakt(welt, seite, nr, sende));
  } else if (from) {
    try { game = sim.loadGame(from.rec.save); } catch (err) { console.warn('Spielstand nicht ladbar', err); }
    if (!game && from.checkpoint) {
      clearCheckpoints(from.checkpoint);
      nav.path({ s: 'campaign' }, { s: 'briefing', mission: from.checkpoint, note: 'Dieser Checkpoint lässt sich nicht mehr laden. Bitte starte die Mission neu.' });
      return;
    }
    if (!game) {
      if (from.slot) markBad(from.slot);
      nav.path({ s: 'saves', note: 'Dieser Stand stammt aus einer älteren Fassung des Spiels und lässt sich nicht mehr laden.' });
      return;
    }
  } else game = sim.createGame(opts);
  if (opts.mission) { playing(opts.mission); sound.story(opts.mission); }
  r.from = undefined; // „Neu starten“ beginnt von vorn
  begin(r, game, veil);
}

function begin(r: GameRoute, game: Game, veil: HTMLElement): void {
  const { opts, mode } = r;
  const canvas = document.createElement('canvas');
  canvas.id = 'view';
  const root = document.createElement('div');
  root.id = 'hud';
  app.append(canvas, root); // unter dem Ladebild, bis das erste Bild steht

  const renderer: Renderer = createRenderer(canvas, game.state);
  sound.handleEvents([], game.state, renderer.camera); // damit die Musik gleich weiß, um welche Partie es geht
  const takt = game instanceof Gleichtakt ? game : null;
  const saveTo = (s: Slot): boolean => {
    if (r.mode === 'duell') return true; // eine Partie zu zweit lässt sich nicht speichern
    if (game.state.winner !== null) return true; // nichts mehr zu sichern
    if (s === 'auto' && fremd()) return true;
    let save: SaveGame;
    try { save = game.save(); } catch (err) { console.warn('Speichern gescheitert', err); return false; }
    return writeSlot(s, { at: Date.now(), mode: r.mode, time: game.state.time, save });
  };
  /** gehört der automatische Stand zu dieser Partie, auch aus einem früheren Anlauf? */
  const sameMatch = (): boolean => {
    const a = readSlot('auto');
    return a.state === 'ok' && a.rec.mode === mode && a.rec.save.opts.seed === opts.seed && a.rec.save.opts.mission === opts.mission;
  };
  /** Ein kurzer Blick in eine andere Partie und das Tutorial löschen den Stand unter „Fortsetzen“ nicht */
  const fremd = (): boolean => (mode === 'tutorial' || game.state.time < SCHNUPPERN) && readSlot('auto').state === 'ok' && !sameMatch();
  const fresh = (o: typeof opts) => nav.swap({ s: 'game', mode, opts: o });
  const session: Session = {
    mode, save: saveTo, fremd,
    duell: takt && r.sitzung ? { sitzung: r.sitzung, takt, raus: () => nav.path(...stack.slice(1, -1)) } : undefined,
    load: (rec, slot) => { saved = true; nav.swap({ s: 'game', mode: rec.mode, opts: rec.save.opts, from: { rec, slot } }); },
    checkpoints: () => { const c = opts.mission ? readCheckpoints(opts.mission) : null; return passt(c, opts) ? c : null; },
    ab: (rec, p) => { saved = true; nav.swap(checkpointRoute(rec, p)); },
    mission: id => nav.path({ s: 'campaign' }, toMission(id)),
    outro: chapter => nav.path({ s: 'campaign' }, { s: 'story', chapter, part: 'outro' }),
  };
  const ui = createUI({
    root, canvas, game, renderer, sound, opts,
    onRestart: o => { saved = true; fresh(o); },
    onLoad: save => { saved = true; nav.swap({ s: 'game', mode, opts: save.opts, from: { rec: { at: Date.now(), mode: mode as Mode, time: save.tick * TICK, save }, slot: null } }); },
    onMenu: () => nav.path(),
    onCampaign: () => nav.path({ s: 'campaign' }),
  }, session);
  const onResize = () => renderer.resize();
  addEventListener('resize', onResize);

  let last = performance.now(), acc = 0, raf = 0, frames = 0, since = 0, warned = false, over = false;
  const beginn = performance.now();
  const bremse = new Bremse(0);
  let saved = false; // true: beim Verlassen nicht mehr sichern
  const marken = mode === 'kampagne' ? new Wegmarken(game.state) : null;
  const sichern = (events: GameEvent[]) => {
    const text = marken?.pruefe(events, game.state);
    if (!text) return;
    try { if (writeCheckpoint(game.save(), game.state.mission!.uhr, text)) ui.notify('Checkpoint gesichert.', 'info'); } catch (err) { console.warn('Checkpoint gescheitert', err); }
  };
  const auto = () => { since = 0; if (!saveTo('auto') && !warned) { warned = true; ui.notify('Automatisches Speichern klappt gerade nicht. Der Speicher des Browsers ist voll oder gesperrt.'); } };
  /** Die nächste Partie beginnt mit der Darstellung, die auf diesem Gerät flüssig lief */
  const merkeStufe = () => { const { stufe } = renderer.messwert(); if (settings.quality === 'auto' && performance.now() - beginn > 20000 && stufe !== settings.stufe) save({ stufe }); };
  const onHide = () => { if (document.hidden) { auto(); merkeStufe(); } };
  const onLeave = () => { auto(); merkeStufe(); };
  document.addEventListener('visibilitychange', onHide);
  addEventListener('pagehide', onLeave);

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    bremse.grenze = coarse ? settings.fps : 0;
    if (!bremse.dran(now)) return;
    // Unter Last trägt das erste Bild einen Zeitstempel von vor dem Start, dann liefe die Uhr rückwärts
    const dt = Math.min(Math.max(now - last, 0) / 1000, 0.1);
    last = now;
    const live = !ui.paused && !document.hidden;
    if (live) { acc += dt * (takt ? takt.tempo() : ui.speed); since += dt; }
    let steps = 0;
    while (acc >= TICK && steps < 6) {
      if (takt && !takt.bereit()) { acc = TICK; break; } // der Mitspieler ist noch nicht so weit
      game.step(); acc -= TICK; steps++;
    }
    if (steps === 6) acc = 0; // langsame Geräte: lieber Zeitlupe als Stau
    const events = game.drainEvents();
    if (events.length) {
      renderer.handleEvents(events, game.state);
      sound.handleEvents(events, game.state, renderer.camera);
      ui.handleEvents(events);
    }
    ui.update(dt);
    sichern(events);
    renderer.render(game.state, ui.view, Math.min(acc / TICK, 1), dt);
    if (++frames >= 2 && (renderer.fertig() || frames > 600)) veil.remove(); // Landschaft und Modelle laden noch nach
    if (since >= AUTOSAVE) auto();
    // Eine entschiedene Partie soll niemand fortsetzen
    if (!over && game.state.winner !== null) { over = true; if (sameMatch()) clearSlot('auto'); if (game.state.winner === 0 && opts.mission) clearCheckpoints(opts.mission); }
  };
  raf = requestAnimationFrame(frame);
  // Im verdeckten Fenster malt der Browser nicht. Zu zweit rechnet die Partie trotzdem weiter, sonst stünde der andere still.
  let zuletzt = performance.now();
  const hinten = takt ? window.setInterval(() => {
    const now = performance.now(), dt = Math.min((now - zuletzt) / 1000, 3); zuletzt = now;
    if (!document.hidden) return;
    for (acc += dt * takt.tempo(); acc >= TICK && takt.bereit(); acc -= TICK) game.step();
    game.drainEvents(); // Töne und Meldungen von eben will nachher niemand auf einmal
    acc = Math.min(acc, TICK); last = now;
  }, 200) : 0;

  if (import.meta.env.DEV || location.hash === '#debug') {
    Object.assign(window, { __gw: { game, renderer, ui } });
  }
  running = {
    ui,
    stop() {
      if (!saved) saveTo('auto');
      merkeStufe();
      clearInterval(hinten);
      if (takt) { if (r.sitzung?.partie?.nr === takt.nr) r.sitzung.verlasseSpiel(); setzeSeite(0); }
      cancelAnimationFrame(raf);
      removeEventListener('resize', onResize);
      removeEventListener('pagehide', onLeave);
      document.removeEventListener('visibilitychange', onHide);
      ui.dispose();
      renderer.dispose();
      running = null;
    },
  };
}

/** Einladungslink: #raum=CODE führt direkt in den Raum */
function eingeladen(): boolean {
  const code = codeAusHash(location.hash); if (!code) return false;
  history.replaceState(history.state, '', location.pathname + location.search);
  nav.path({ s: 'duell' }, { s: 'raum', sitzung: betrete(code) });
  return true;
}
addEventListener('hashchange', () => { eingeladen(); });

// Nach dem Neuladen liegen noch alte Einträge im Verlauf: zurück an den Anfang
const old = Number((history.state as { gw?: number } | null)?.gw ?? 0);
if (!old) history.replaceState({ gw: 0 }, '');
if (!eingeladen()) { rewind(old); show(); }
