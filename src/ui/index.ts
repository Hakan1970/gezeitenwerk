import { RAENGE, VORTEILE } from '../shared/vorteile';
import { AUFSAETZE, AUSBAU, BUILDINGS, BUILD_ORDER, CHEFS, POWERS, SIEGE_FROM, TECHS, UNITS, defOf, isSuper, techStep, isSonderbau } from '../shared/data';
import { CHAPTERS } from '../campaign/missions';
import { tileIndex } from '../shared/terrain';
import type { BuildingKind, ChefId, Entity, GameEvent, TechId, UIContext, ViewState } from '../shared/types';
import { speaker } from './briefing';
import { Cam } from './camera';
import { createChronicle } from './chronicle';
import { createCoach } from './coach';
import { chefLine } from './chefs';
import { checkpointListe } from './checkpoint-liste';
import { Controller } from './controller';
import { attr, h, vibrate } from './dom';
import { createWarte } from './duell';
import { ending } from './ending';
import { createFrage } from './frage';
import { createHud } from './hud';
import { bindInput } from './input';
import { createFracht, createGrube } from './grube';
import { createEis, createLicht, createViadukt, createWache, ohneKarte } from './lauern';
import { createMinimap } from './minimap';
import { nominative, techTree } from './nation';
import { createObjectives } from './objectives';
import { applyGraphics, button, dialog, edgeScroll, graphics, howTo, speed as tempo, sure, music, voice, volume } from './overlay';
import { recordWin } from './progress';
import { createRadio, glockeZeichen } from './radio';
import { SLOTS, slotList } from './saves';
import type { GameUI, Session } from './session';
import { settings } from './settings';
import { createSzene } from './szene';
import { createGlocke } from '../render/glocke';
import { punktMeldung, verlustMeldung, wetterMeldung } from './umwelt';

import { gegner, ich } from '../shared/seite';
/** Startblick: Basis, sonst die eigene Truppe, sonst die Kartenmitte */
function lookAt(ctx: UIContext): { x: number; z: number } {
  const st = ctx.game.state, own: Entity[] = [...st.entities.values()].filter(e => e.side === ich);
  const hq = own.find(e => e.kind === 'kommando') ?? (st.mission && !st.mission.allowed.buildings.length ? undefined : own.find(e => e.isBuilding && e.kind !== 'haus'));
  if (hq || !own.length) return hq ?? { x: st.map.size / 2, z: st.map.size / 2 };
  const einheiten = own.filter(e => !e.isBuilding), l = einheiten.length ? einheiten : own;
  const mid = { x: l.reduce((s, e) => s + e.x, 0) / l.length, z: l.reduce((s, e) => s + e.z, 0) / l.length };
  return l.reduce((a, b) => (Math.hypot(b.x - mid.x, b.z - mid.z) < Math.hypot(a.x - mid.x, a.z - mid.z) ? b : a));
}

/** Während einer Zwischensequenz: keine Auswahlringe, keine Bauvorschau */
const LEER: ViewState = { selected: new Set(), hoverId: null, ghost: null };

export function createUI(ctx: UIContext, ses: Session): GameUI {
  const { root, canvas, game, renderer, sound } = ctx, st = game.state;
  root.classList.add('hud');
  const base = lookAt(ctx);
  const cam = new Cam(renderer, st.map, base, innerWidth < innerHeight ? 50 : innerHeight < 500 ? 33 : 42);
  const ctl = new Controller(ctx, cam);
  const map = createMinimap(ctl, cam);
  let speed = settings.speed, over: { el: HTMLElement; close(): void } | null = null, ended = false, endTimer = 0;

  const hud = createHud(ctl, map.el, { pause, jump: p => cam.goTo(p) });
  const box = h('div', { class: 'box', hidden: true }), hold = h('div', { class: 'hold', hidden: true });
  root.append(box, hold, ...hud.els);
  const dirty = { v: true };
  ctl.changed = () => { dirty.v = true; };
  ctl.notify = hud.toast;
  const jump = (p: { x: number; z: number }) => { sound.ui('click'); cam.goTo(p); };
  /** Bauwerk der gegnerischen oder eigenen Superwaffe */
  const site = (side: 0 | 1) => { for (const e of st.entities.values()) if (e.side === side && e.isBuilding && isSonderbau(e.kind)) return { x: e.x, z: e.z }; return undefined; };
  const coach = createCoach(ctl, hud.notes, hud.hint, ses.mode === 'tutorial' ? 'tutorial' : CHAPTERS.some(c => c.missions[0]?.id === ctx.opts.mission) ? 'mission' : null, ctx.onCampaign);
  const goals = createObjectives(st, hud.notes, jump, { gefragt: id => ctl.fuerPioniere(id), los: id => { if (!over && !ended) ctl.schickePioniere(id); } }), glocke = createGlocke(), radio = createRadio(hud.notes, sound, glocke);
  const wache = createWache(st, hud.notes), peilung = ohneKarte(st, map.el);
  const fracht = createFracht(st, hud.notes), grube = createGrube(st, hud.notes, nr => { if (!over && game.command(ich, { type: 'schacht', nr }).ok) { sound.ui('order'); dirty.v = true; grube.update(); } });
  const leuchten = (an: boolean): void => { if (!over && !ended && game.command(ich, { type: 'licht', an }).ok) { sound.ui('click'); dirty.v = true; licht.update(); } };
  const eis = createEis(st, hud.notes), viadukt = createViadukt(st, hud.notes), licht = createLicht(st, hud.notes, leuchten);
  const weiter = () => { if (!over && game.command(ich, { type: 'weiter' }).ok) sound.ui('click'); };
  const szene = createSzene(st, root, cam, renderer.camera, { weiter, sound, glocke });
  const frage = createFrage(st, root, wahl => { if (!over && game.command(ich, { type: 'antwort', wahl }).ok) { sound.ui('order'); dirty.v = true; } });
  /** Tasten für Szene und Entscheidung kommen vor allen anderen */
  const onKey = (e: KeyboardEvent) => {
    if (over || ended || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const nimm = st.mission?.szene ? (['Escape', 'Space', 'Enter', 'NumpadEnter'].includes(e.code) ? (weiter(), true) : false) : frage.taste(e.code) || e.code === 'KeyL' && !!st.mission?.licht && !hud.hotkey('KeyL') && (leuchten(!st.mission.licht.an), true);
    if (nimm) { e.preventDefault(); e.stopImmediatePropagation(); }
  };
  addEventListener('keydown', onKey, { capture: true });
  // Im Mehrspieler läuft die Uhr für beide gleich: kein Tempo, keine Pause
  const duell = ses.duell, warte = duell ? createWarte(root, duell.sitzung, duell.raus) : null;
  if (duell) { speed = 1; duell.takt.onFehler = grund => ctl.fail(grund); }
  const chronicle = createChronicle(st);
  sound.setVolume(settings.volume); applyGraphics(renderer); hud.speed(speed);

  if (st.time < 1 && !st.mission && st.chefs[ich]) {
    const own = st.chefs[ich], foe = st.chefs[gegner], say = (c: ChefId): string => `${CHEFS[c].name}, „${CHEFS[c].beiname}“`;
    hud.toast(`Du führst als ${say(own!)}.${foe ? ` Dein Gegner: ${say(foe)}.` : ''}`);
  }
  function resume(): void { over?.close(); over = null; sound.halt(false); sound.ui('close'); }
  function pause(): void {
    if (over || ended) return;
    hud.zu(); // sonst schluckt ein offenes Fenster darunter das erste Escape
    sound.ui('open');
    if (duell) {
      over = dialog(root, 'Menü', 'pause',
        h('p', { class: 'soft' }, 'Die Partie läuft weiter, solange dieses Menü offen ist.'),
        h('div', { class: 'fields' }, volume(sound), voice(sound), music(sound), graphics(renderer, () => sound.ui('click')), ctl.touch ? null : edgeScroll()),
        h('div', {}, chefLine(st), h('details', { class: 'tech-d' }, h('summary', {}, 'Technikbaum'), techTree(st.factions[ich], tech())), h('details', {}, h('summary', {}, 'Steuerung'), howTo(ctl.touch))),
        h('div', { class: 'row stick' }, sure('Aufgeben', 'Wirklich aufgeben?', () => { resume(); duell.takt.aufgeben(); }), button('Weiter', 'prime', resume, 'play')));
      return;
    }
    sound.halt(true);
    const leaveNote = h('p', { class: 'slot-note', role: 'status' });
    let stuck = false;
    const leave = button(ses.fremd?.() ? 'Beenden' : 'Sichern und beenden', '', () => {
      if (stuck || ses.save('auto')) { (ctx.opts.mission ? ctx.onCampaign : ctx.onMenu)(); return; }
      stuck = true; leave.lastElementChild!.textContent = 'Trotzdem beenden';
      leaveNote.textContent = 'Speichern hat nicht geklappt. Der Speicher des Browsers ist voll oder gesperrt. Beendest du jetzt, ist die Partie verloren.';
    });
    const cp = ses.checkpoints();
    over = dialog(root, 'Pause', 'pause',
      h('div', { class: 'fields' }, volume(sound), voice(sound), music(sound), graphics(renderer, () => sound.ui('click')),
        tempo(v => { speed = v; hud.speed(v); sound.ui('click'); }), ctl.touch ? null : edgeScroll()),
      h('div', {}, st.chefs[ich] || st.chefs[gegner] ? chefLine(st) : null,
        cp ? h('details', {}, h('summary', {}, 'Checkpoints'), checkpointListe(cp.punkte, p => ses.ab(cp, p), true)) : null,
        h('details', {}, h('summary', {}, 'Speichern und laden'), slotList(SLOTS, { save: ses.save, load: ses.load })),
        radio.log.length ? h('details', {}, h('summary', {}, 'Funksprüche nachlesen'), h('dl', { class: 'log' }, ...radio.log.flatMap(l => [h('dt', {}, speaker(l.speaker).name, l.falsch ? glockeZeichen() : null), h('dd', {}, l.text)]))) : null,
        h('details', { class: 'tech-d' }, h('summary', {}, 'Technikbaum'), techTree(st.factions[ich], tech())),
        h('details', {}, h('summary', {}, 'Steuerung'), howTo(ctl.touch))),
      h('div', { class: 'row stick' }, leaveNote, sure('Neu starten', 'Wirklich neu?', () => ctx.onRestart(ctx.opts)), leave, button('Weiter', 'prime', resume, 'play')));
  }
  /** In Missionen nur das Erlaubte */
  function tech() {
    const all = st.mission ? ctl.roster().filter(k => ctl.mayTrain(k)) : ctl.roster();
    return { mission: !!st.mission, chef: st.chefs[ich], buildings: BUILD_ORDER.filter(b => ctl.mayBuild(b)), units: all, powers: st.players[ich].powers.map(p => p.id), has: (b: BuildingKind) => ctl.standing(b) === 'fertig', tier: (t: TechId) => st.players[ich].tech[t] };
  }
  function finish(won: boolean): void {
    if (ended) return;
    ended = true; sound.halt(false); over?.close(); over = null; ctl.cancelPlacing(); ctl.clear();
    // Sofort eintragen, falls die Seite vor dem Dialog geschlossen wird
    const got = won && ctx.opts.mission ? recordWin(ctx.opts.mission, st.mission?.uhr ?? st.time, st.mission) : null;
    endTimer = window.setTimeout(() => { over = ending(ctx, ses, won, got, chronicle); }, 1600);
  }

  const input = bindInput(ctl, cam, canvas, box, hold, {
    blocked: () => !!over || ended || szene.an,
    escape() {
      if (ended) return;
      if (over) { resume(); return; }
      if (ctl.placing) ctl.cancelPlacing();
      else if (ctl.mode !== 'normal') ctl.setMode(ctl.mode);
      else if (ctl.selected.size) ctl.clear();
      else pause();
    },
    hotkey: hud.hotkey,
    wreck: hud.wreck,
    setTouch(on) { if (ctl.touch !== on) { ctl.touch = on; dirty.v = true; } },
  });
  const onHide = () => { if (document.hidden && !duell) pause(); };
  document.addEventListener('visibilitychange', onHide);
  const unlock = () => sound.unlock();
  addEventListener('pointerdown', unlock, { once: true });
  addEventListener('keydown', unlock, { once: true });

  /** Bergungen kurz sammeln, damit die Großbergung nur eine Meldung gibt */
  const haul = { n: 0, salt: 0, t: 0 };
  let siege = false, tHud = 0, tMap = 0, lastAlarm = -1e9, lastPulse = -1e9, rauschAb = -1e9;
  return {
    get view() { return szene.an ? LEER : ctl.view; },
    get paused() { return !!over && !duell; },
    get speed() { return st.mission?.szene ? 1 : speed; },
    update(dt) {
      warte?.update(dt, !duell!.takt.bereit() && !ended, duell!.takt.entzweit);
      szene.update(dt);
      glocke.takt(st.winner === null ? st.mission?.rauschen ?? 0 : 0, settings.volume, !!over || document.hidden);
      if (szene.an) { frage.update(false); if (st.winner !== null) finish(st.winner === ich); return; }
      input.frame(dt);
      chronicle.update();
      ctl.prune();
      // Ein eigener Punkt wird erst herrenlos und dann gegnerisch: schon beim ersten Schritt melden
      for (const p of ctl.scout()) { ctl.lastAlert = { x: p.x, z: p.z }; map.pulse(p); hud.toast(verlustMeldung(p.art), 'alarm', ctl.lastAlert); }
      tMap -= dt;
      if (tMap <= 0) { tMap = 0.16; map.draw(); } // vor cam.update: Projektion passt noch zur Kamera
      cam.update(dt); hud.track();
      if (!over) radio.update(dt);
      tHud -= dt;
      if (tHud <= 0 || dirty.v) {
        if (tHud <= 0) { ctl.checkGhost(); hud.update(); coach.update(); goals.update(); wache.update(); fracht.update(); grube.update(); licht.update(); eis.update(); viadukt.update(); peilung.update(); frage.update(!over && !ended); tHud = 0.125; } else hud.paint();
        dirty.v = false;
        attr(root, 'data-input', ctl.touch ? 'touch' : 'mouse'); attr(root, 'data-mode', ctl.placing ? 'place' : ctl.mode);
              }
      if (st.winner !== null) finish(st.winner === ich);
      else if (!siege && !st.mission && st.time >= SIEGE_FROM) {
        siege = true;
        if (st.time < SIEGE_FROM + 5) hud.toast('Der Krieg zehrt: Gebäude nehmen ab jetzt immer mehr Schaden. Greif an!', 'warn');
      }
    },
    handleEvents(ev: GameEvent[]) {
      const now = performance.now();
      for (const e of ev) {
        chronicle.event(e);
        if (e.type === 'underAttack' && e.side === ich) {
          ctl.lastAlert = { x: e.x, z: e.z };
          if (now - lastPulse > 1500) { lastPulse = now; map.pulse(e); }
          const c = renderer.camera, far = Math.hypot(c.x - e.x, c.z - e.z) > c.dist * 0.6;
          if (now - lastAlarm > 9000 && far) { lastAlarm = now; hud.toast('Du wirst angegriffen.', 'alarm', ctl.lastAlert); vibrate([40, 60, 40]); }
        } else if (e.type === 'countdown') {
          const name = POWERS[e.power].name;
          if (e.side === gegner) { hud.toast(e.left ? `Feindliche Superwaffe: ${name} in ${e.left} Sekunden bereit.` : `Feindliche Superwaffe bereit: ${name}.`, 'alarm', site(gegner)); if (!e.left) vibrate([80, 60, 80]); }
        } else if (e.type === 'aborted') {
          hud.toast(e.side === ich ? 'Deine Vortriebsmaschine steckt fest: Der Grubenkopf ist ausgefallen.' : 'Die gegnerische Vortriebsmaschine steckt fest.', e.side === ich ? 'warn' : 'info', { x: e.x, z: e.z });
        } else if (e.type === 'built' && e.side === gegner && isSonderbau(e.kind)) {
          const at = site(gegner); hud.toast(`${nominative(st.factions[gegner])} hat eine Superwaffe errichtet: ${BUILDINGS[e.kind].name}.`, 'alarm', at); if (at) { ctl.lastAlert = at; map.pulse(at); } vibrate([80, 60, 80]);
        } else if (e.type === 'power' && e.side === gegner && isSuper(e.power)) {
          const at = { x: e.x, z: e.z }; ctl.lastAlert = at; map.pulse(at);
          hud.toast(`${POWERS[e.power].name}! ${POWERS[e.power].counter}`, 'alarm', at); vibrate([120, 60, 120, 60, 120]);
        } else if (e.type === 'power' && e.side === gegner) {
          const p = POWERS[e.power], fire = e.power === 'trommelfeuer' || e.power === 'tiefflug' || e.power === 'kurzschluss', at = { x: e.x, z: e.z };
          // Wirkt sie ohne Zielgebiet oder im Verborgenen, verrät die Meldung den Ort nicht
          const known = p.r > 0 && (fire || e.power === 'funkstoerung' || e.power === 'aufklaerung' || st.fog[tileIndex(st.map, e.x, e.z)] === 2);
          if (known) { ctl.lastAlert = at; map.pulse(at); }
          hud.toast(`${nominative(st.factions[gegner])} setzt ein: ${p.name}.`, fire ? 'alarm' : 'warn', known ? at : undefined);
          if (fire) vibrate([60, 60, 60]);
        } else if (e.type === 'power' && e.power === 'konvoi') {
          hud.toast('Der Konvoi fährt zur Basis.', 'info', { x: e.x, z: e.z });
        } else if (e.type === 'salvage' && e.side === ich && e.kind) {
          hud.toast(`Fährt wieder: ${UNITS[e.kind].name}.`, 'info', { x: e.x, z: e.z });
        } else if (e.type === 'salvage' && e.side === ich) {
          haul.n++; haul.salt += e.amount;
          clearTimeout(haul.t); haul.t = window.setTimeout(() => { hud.toast(`${haul.n === 1 ? 'Wrack geborgen' : `${haul.n} Wracks geborgen`}: ${Math.round(haul.salt)} Salz.`); haul.n = haul.salt = 0; }, 500);
        } else if (e.type === 'built' && e.side === ich && st.time > 1) {
          hud.toast(`Fertig gebaut: ${BUILDINGS[e.kind].name}.`);
        } else if (e.type === 'montiert' && e.side === ich) {
          hud.toast(`Montiert: ${AUFSAETZE[e.aufsatz].name}.`); dirty.v = true;
        } else if (e.type === 'upgraded' && e.side === ich) {
          hud.toast(`Ausgebaut: ${AUSBAU[e.kind]!.name}.`); dirty.v = true;
        } else if (e.type === 'captured') {
          const b = st.entities.get(e.id), extra = e.side === ich && b ? ctl.trainables(b).filter(k => !ctl.ownUnits().includes(k)) : [];
          if (e.side === ich) hud.toast(`Erobert: ${BUILDINGS[e.kind].name}.${extra.length ? ` Neu im Angebot: ${extra.map(k => defOf(k).name).join(', ')}.` : ''}`, 'info', { x: e.x, z: e.z });
          else hud.toast(`Der Gegner hat dein Gebäude übernommen: ${BUILDINGS[e.kind].name}.`, 'alarm', { x: e.x, z: e.z });
          dirty.v = true;
        } else if (e.type === 'gekapert') {
          const was = UNITS[e.kind].name, at = { x: e.x, z: e.z };
          if (e.side === ich) hud.toast(`Fahrzeug übernommen: ${was}.`, 'info', at);
          else { ctl.lastAlert = at; hud.toast(`Der Gegner hat dein Fahrzeug übernommen: ${was}.`, 'alarm', at); }
          dirty.v = true;
        } else if (e.type === 'befoerdert') {
          if (e.side === ich) { hud.toast(`Befördert: ${RAENGE[e.rang - 1]}, Rang ${e.rang}. ${e.punkte === 1 ? 'Ein neuer Generalspunkt wartet' : `${e.punkte} neue Generalspunkte warten`} beim Kommandanten.`); vibrate([30, 40, 30, 40, 80]); }
          else hud.toast(`Der gegnerische Kommandant steigt auf Rang ${e.rang}: ${RAENGE[e.rang - 1]}.`, 'warn');
          dirty.v = true;
        } else if (e.type === 'vorteil') {
          if (e.side === ich) { hud.toast(`Vorteil genommen: ${VORTEILE[e.id].name}. ${VORTEILE[e.id].stufen[e.stufe - 1]}.`); dirty.v = true; }
        } else if (e.type === 'lahm' && e.kurz) { // der Rauschwagen trifft alle paar Sekunden: selten melden
          if (e.side !== ich || st.time - rauschAb < 25) continue;
          rauschAb = st.time; const at = { x: e.x, z: e.z }; ctl.lastAlert = at;
          hud.toast(`Funkstoß: ${defOf(st.entities.get(e.id)?.kind ?? 'panzer').name} steht kurz still.`, 'warn', at);
        } else if (e.type === 'lahm') {
          const u = st.entities.get(e.id), at = { x: e.x, z: e.z };
          if (e.side === ich) {
            // Ein Kurzschluss trifft viele auf einmal: dann eine Meldung mit der Anzahl
            const alle = ev.filter(x => x.type === 'lahm' && !x.kurz && x.side === ich); if (alle[0] !== e) continue;
            ctl.lastAlert = at; hud.toast(alle.length > 1 ? `Lahmgelegt: ${alle.length} Fahrzeuge. Sie können jetzt übernommen werden.` : `Lahmgelegt: ${defOf(u?.kind ?? 'panzer').name}. Es kann jetzt übernommen werden.`, 'warn', at);
          }
          else if (st.fog[tileIndex(st.map, e.x, e.z)] === 2) hud.toast(`Fahrzeug steht still: ${defOf(u?.kind ?? 'panzer').name}.`, 'info', at);
        } else if (e.type === 'raub') {
          const at = { x: e.x, z: e.z };
          if (e.side === ich) hud.toast(`Salz gestohlen: ${Math.round(e.amount)}.`, 'info', at);
          else { ctl.lastAlert = at; map.pulse(at); hud.toast(`Eine Agentin hat dir ${Math.round(e.amount)} Salz gestohlen.`, 'alarm', at); }
        } else if (e.type === 'geraeumt') {
          if (e.side === ich) hud.toast('Deine Trupps wurden aus dem Gebäude getrieben.', 'warn', { x: e.x, z: e.z });
          else if (st.fog[tileIndex(st.map, e.x, e.z)] === 2) hud.toast('Der Gegner räumt das Gebäude.', 'info', { x: e.x, z: e.z });
        } else if (e.type === 'researched' && e.side === ich) {
          hud.toast(`Erforscht: ${techStep(e.tech, e.tier, st.factions[ich]).name} (${TECHS[e.tech].name}, Stufe ${e.tier}).`); dirty.v = true;
        } else if (e.type === 'promoted' && e.side === ich && e.rank === 3) {
          hud.toast(`Jetzt Elite: ${defOf(st.entities.get(e.id)?.kind ?? 'schuetzen').name}.`, 'info', { x: e.x, z: e.z });
        } else if (e.type === 'wetter') {
          const t = wetterMeldung(e.art, e.auf); if (t) hud.toast(t, e.auf ? 'warn' : 'info');
        } else if (e.type === 'punkt') {
          // Was der Gegner im Verborgenen einnimmt, bleibt geheim
          if (e.side === ich || st.fog[tileIndex(st.map, e.x, e.z)] === 2) hud.toast(punktMeldung(e.art, e.side), 'info', { x: e.x, z: e.z });
        } else if (e.type === 'lawine' || e.type === 'alarm') {
          const at = e.type === 'alarm' ? { x: e.x, z: e.z } : { x: (e.x + e.tx) / 2, z: (e.z + e.tz) / 2 };
          ctl.lastAlert = at; map.pulse(at); vibrate(e.type === 'alarm' ? [60, 60, 60] : [200, 80, 300]);
          hud.toast(e.type === 'alarm' ? 'Alarm! Die Wachen haben euch bemerkt.' : 'Lawine! Weg vom Hang!', 'alarm', at);
        } else if (e.type === 'entgleist') hud.toast('Der Zug ist entgleist.', 'alarm', { x: e.x, z: e.z });
        else if (e.type === 'eisbruch') { hud.toast('Eingebrochen! Haltet mehr Abstand auf dem Eis.', 'alarm', { x: e.x, z: e.z }); map.pulse(e); vibrate([120, 60, 200]); sound.handleEvents([{ type: 'hit', x: e.x, z: e.z, splash: 4 }], st, renderer.camera); }
        else if (e.type === 'radio') radio.push(e);
        else if (e.type === 'focus') cam.goTo(e);
        else if (e.type === 'unlock') hud.toast(`Ab jetzt verfügbar: ${defOf(e.kind).name}.`);
        else if (e.type === 'objective') {
          const o = st.mission?.objectives.find(x => x.id === e.id);
          if (o) hud.toast(`${{ neu: o.optional ? 'Neues Nebenziel' : 'Neues Ziel', erfuellt: 'Erfüllt', gescheitert: 'Gescheitert' }[e.status]}: ${o.text}.`, e.status === 'gescheitert' ? 'warn' : 'info', e.status === 'neu' && o.marker ? o.marker : undefined);
          dirty.v = true;
        } else if (e.type === 'gameOver') finish(e.winner === ich);
      }
    },
    back() {
      if (ended || over) return false;
      if (!hud.zu()) pause();
      return true;
    },
    notify: (t, kind = 'warn') => hud.toast(t, kind),
    dispose() {
      clearTimeout(endTimer); clearTimeout(haul.t); input.dispose(); hud.dispose(); map.dispose(); glocke.dispose();
      removeEventListener('keydown', onKey, { capture: true });
      document.removeEventListener('visibilitychange', onHide);
      removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock);
      root.replaceChildren(); root.classList.remove('hud');
    },
  };
}
