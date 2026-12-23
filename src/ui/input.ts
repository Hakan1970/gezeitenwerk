import type { Cam } from './camera';
import { armed, kaperer, mender, type Controller, type Pick } from './controller';
import { css, reducedMotion, vibrate } from './dom';
import { settings } from './settings';

import { ich } from '../shared/seite';
export interface InputHooks {
  /** Overlay offen: Spielfeld ignoriert alles */
  blocked(): boolean;
  escape(): void;
  /** Taste nach ihrer Lage (KeyboardEvent.code) */
  hotkey(code: string): boolean;
  setTouch(on: boolean): void;
  /** Mauszeiger über einem Wrack, null wenn nicht */
  wreck(w: Pick['wreck'], x: number, y: number): void;
}
interface P { x: number; y: number; sx: number; sy: number }

const TOUCH_R = 28, MOUSE_R = 14, LONG = 360, TURN = 480, AGAIN = 620, SLOP = 10, LIFT = 84;

export function bindInput(ctl: Controller, cam: Cam, canvas: HTMLCanvasElement, box: HTMLElement, hold: HTMLElement, hooks: InputHooks): { frame(dt: number): void; dispose(): void } {
  const ac = new AbortController();
  const on = <T extends Event>(t: EventTarget, n: string, f: (e: T) => void, passive = true) => t.addEventListener(n, f as EventListener, { signal: ac.signal, passive });

  // ---- Finger ------------------------------------------------------------
  const pts = new Map<number, P>();
  let g: 'none' | 'press' | 'pan' | 'pinch' | 'box' | 'ghost' | 'turn' | 'dead' = 'none';
  /** Bauvorschau hängt am Finger; vorher kann langes Drücken sie noch drehen */
  let lifted = false;
  let timer = 0, ghostOff = { x: 0, y: 0 }, ghostAt = { x: 0, y: 0 };
  let downAt = 0; // Beginn des Fingerdrucks auf der Vorschau
  let last = { t: 0, x: 0, y: 0, id: -1, kind: '' };
  const stopTimer = () => { clearTimeout(timer); hold.hidden = true; };

  const drawBox = (x0: number, y0: number, x1: number, y1: number) => {
    box.hidden = false;
    css(box, 'transform', `translate(${Math.min(x0, x1)}px,${Math.min(y0, y1)}px)`);
    css(box, 'width', `${Math.abs(x1 - x0)}px`); css(box, 'height', `${Math.abs(y1 - y0)}px`);
  };

  function touchDown(e: PointerEvent): void {
    if (pts.size >= 2) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
    canvas.setPointerCapture?.(e.pointerId);
    cam.grab();
    if (pts.size === 2) { stopTimer(); box.hidden = true; g = 'pinch'; return; }
    const gh = ctl.placing;
    if (gh) {
      const p = ctl.project(gh);
      if (Math.hypot(p.x - e.clientX, p.y - e.clientY) < Math.max(ctl.view.aim ? p.r : p.r * 1.6, 64)) {
        g = 'ghost'; ghostOff = { x: p.x - e.clientX, y: p.y - e.clientY }; ghostAt = { x: e.clientX, y: e.clientY };
        vibrate(8); lifted = !!ctl.view.aim; downAt = e.timeStamp;
        if (!lifted) timer = window.setTimeout(spin, TURN);
        return;
      }
    }
    g = 'press';
    if (gh) return;
    hold.hidden = true;
    timer = window.setTimeout(() => {
      if (g !== 'press') return;
      g = 'box'; vibrate(30);
      css(hold, 'transform', `translate(${e.clientX}px,${e.clientY}px)`); hold.hidden = false;
    }, LONG);
  }
  /** Finger ruht auf der Vorschau: eine Vierteldrehung, und noch eine, solange er liegen bleibt */
  function spin(): void {
    if (g !== 'ghost' && g !== 'turn') return;
    g = 'turn'; ctl.turn(1); timer = window.setTimeout(spin, AGAIN);
  }
  function touchMove(e: PointerEvent): void {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const ox = p.x, oy = p.y;
    if (g === 'pinch' && pts.size === 2) {
      const [a, b] = [...pts.values()] as [P, P];
      const d0 = Math.hypot(a.x - b.x, a.y - b.y), m0x = (a.x + b.x) / 2, m0y = (a.y + b.y) / 2;
      p.x = e.clientX; p.y = e.clientY;
      const d1 = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      cam.pan(m0x, m0y, mx, my);
      if (d0 > 10 && d1 > 10) cam.pinch(mx, my, d0 / d1);
      return;
    }
    p.x = e.clientX; p.y = e.clientY;
    if (g === 'press' && Math.hypot(p.x - p.sx, p.y - p.sy) > SLOP) { stopTimer(); g = 'pan'; return; }
    if (g === 'pan') cam.pan(ox, oy, p.x, p.y);
    else if (g === 'box') { hold.hidden = true; drawBox(p.sx, p.sy, p.x, p.y); }
    else if (g === 'ghost') {
      if (!lifted && Math.hypot(p.x - p.sx, p.y - p.sy) > SLOP) { stopTimer(); lifted = true; }
      ghostAt = { x: p.x, y: p.y };
    }
  }
  function touchUp(e: PointerEvent, cancel: boolean): void {
    const p = pts.get(e.pointerId);
    if (!p) return;
    pts.delete(e.pointerId);
    stopTimer();
    const was = g;
    if (was === 'pinch') { cam.grab(); g = pts.size ? 'pan' : 'none'; return; }
    g = 'none';
    if (cancel) { box.hidden = true; return; }
    // Stockt das Bild, kommt der Zeitgeber zu spät; lange gedrückt war es trotzdem
    if (was === 'ghost') { if (!lifted && e.timeStamp - downAt >= TURN) ctl.turn(1); }
    else if (was === 'press') tap(p.sx, p.sy, e.timeStamp);
    else if (was === 'pan') cam.release();
    else if (was === 'box') {
      box.hidden = true;
      const far = Math.hypot(p.x - p.sx, p.y - p.sy) > 24;
      const n = far ? ctl.box(p.sx, p.sy, p.x, p.y, false) : ctl.box(p.sx - 90, p.sy - 90, p.sx + 90, p.sy + 90, false);
      if (n) vibrate(15);
    }
  }
  /** t: Zeitpunkt der Berührung, nicht der Verarbeitung, sonst scheitert das doppelte Tippen bei stockendem Bild */
  function tap(x: number, y: number, t: number): void {
    if (ctl.placing) { ctl.movePlacing(ctl.ctx.renderer.screenToGround(x, y)); vibrate(8); return; }
    if (t - last.t < 330 && last.id >= 0 && Math.hypot(x - last.x, y - last.y) < 44) {
      const e = ctl.state.entities.get(last.id);
      last.t = 0;
      if (e) { ctl.selectKind(e); vibrate(15); return; }
    }
    last = { t, x, y, id: -1, kind: '' };
    const p = ctl.pick(x, y, TOUCH_R);
    if (ctl.mode === 'rally') { ctl.order(x, y, p); return; }
    const units = ctl.units();
    if (ctl.mode !== 'normal' && units.length) { ctl.order(x, y, p); return; }
    if (ctl.wantsRepair(p) || ctl.wantsBuild(p) || ctl.canCapture(p)) { ctl.order(x, y, p); return; }
    if (p.own) { last.id = p.own.id; ctl.select([p.own.id]); return; }
    if (units.length) {
      if ((p.enemy && units.some(armed)) || (p.salt && units.some(e => e.kind === 'laster'))) { ctl.order(x, y, p); return; }
      if (p.ownB) { last.id = p.ownB.id; ctl.select([p.ownB.id]); return; }
      ctl.order(x, y, p); return;
    }
    const o = p.enemy ?? p.ownB;
    if (!o && p.wreck) hooks.wreck(p.wreck, x, y);
    if (o) { if (o.side === ich) last.id = o.id; ctl.select([o.id]); } else ctl.clear();
  }

  // ---- Maus --------------------------------------------------------------
  let m: { x: number; y: number } | null = null; // Zeiger im Fenster
  let overCanvas = false;
  let press: { x: number; y: number; box: boolean; shift: boolean } | null = null;
  let mid = false;
  let click = { t: 0, x: 0, y: 0, kind: '' };

  function mouseDown(e: PointerEvent): void {
    canvas.setPointerCapture?.(e.pointerId);
    if (e.button === 1) { mid = true; cam.grab(); e.preventDefault(); return; }
    if (e.button === 2) {
      if (ctl.placing) { ctl.cancelPlacing(); return; }
      if (ctl.mode !== 'normal') { ctl.setMode(ctl.mode); return; }
      ctl.order(e.clientX, e.clientY, ctl.pick(e.clientX, e.clientY, MOUSE_R));
      return;
    }
    if (e.button !== 0) return;
    if (ctl.placing) { ctl.movePlacing(ctl.ctx.renderer.screenToGround(e.clientX, e.clientY)); ctl.confirmPlacing(e.shiftKey); return; }
    if (ctl.mode !== 'normal') { ctl.order(e.clientX, e.clientY, ctl.pick(e.clientX, e.clientY, MOUSE_R)); return; }
    press = { x: e.clientX, y: e.clientY, box: false, shift: e.shiftKey };
  }
  function mouseMove(e: PointerEvent): void {
    if (mid && m) cam.pan(m.x, m.y, e.clientX, e.clientY);
    m = { x: e.clientX, y: e.clientY };
    if (press && (press.box || Math.hypot(m.x - press.x, m.y - press.y) > 5)) { press.box = true; drawBox(press.x, press.y, m.x, m.y); }
  }
  function mouseUp(e: PointerEvent): void {
    if (e.button === 1) { mid = false; return; }
    if (e.button !== 0 || !press) return;
    const s = press;
    press = null; box.hidden = true;
    if (s.box) { ctl.box(s.x, s.y, e.clientX, e.clientY, s.shift); return; }
    const p = ctl.pick(e.clientX, e.clientY, MOUSE_R), t = e.timeStamp;
    const o = p.own ?? p.enemy ?? p.ownB;
    if (!o) { if (!s.shift) ctl.clear(); return; }
    // Doppelklick oder Strg: alle derselben Art, mit Umschalt zur Auswahl dazu
    if (o.side === ich && (e.ctrlKey || e.metaKey || (click.kind === o.kind && t - click.t < 350 && Math.hypot(click.x - e.clientX, click.y - e.clientY) < 8))) {
      ctl.selectKind(o, s.shift); click.t = 0; return;
    }
    click = { t, x: e.clientX, y: e.clientY, kind: o.side === ich ? o.kind : '' };
    if (s.shift && o.side === ich) ctl.toggle(o.id); else ctl.select([o.id]);
  }

  const isTouch = (e: PointerEvent) => e.pointerType !== 'mouse';
  on<PointerEvent>(canvas, 'pointerdown', e => {
    if (hooks.blocked()) return;
    (document.activeElement as HTMLElement | null)?.blur?.();
    if (isTouch(e)) touchDown(e); else mouseDown(e);
  }, false);
  on<PointerEvent>(canvas, 'pointermove', e => { if (isTouch(e)) touchMove(e); });
  on<PointerEvent>(canvas, 'pointerup', e => { if (isTouch(e)) touchUp(e, false); else mouseUp(e); });
  on<PointerEvent>(canvas, 'pointercancel', e => { if (isTouch(e)) touchUp(e, true); else { press = null; mid = false; box.hidden = true; } });
  let lastTouch = -1e9; // nach einem Tipp melden Browser oft noch eine Mausbewegung nach
  on<PointerEvent>(window, 'pointerdown', e => { if (isTouch(e)) lastTouch = performance.now(); hooks.setTouch(isTouch(e)); });
  on<PointerEvent>(window, 'pointermove', e => {
    if (isTouch(e)) { lastTouch = performance.now(); return; }
    if (performance.now() - lastTouch < 1000) return;
    if (!hooks.blocked()) hooks.setTouch(false);
    overCanvas = e.target === canvas; mouseMove(e);
  });
  on<PointerEvent>(document.documentElement, 'pointerleave', () => { m = null; });
  on(window, 'blur', () => { m = null; keys.clear(); press = null; mid = false; box.hidden = true; stopTimer(); pts.clear(); g = 'none'; });
  on(canvas, 'contextmenu', e => e.preventDefault(), false);
  on(canvas, 'mousedown', e => { if ((e as unknown as MouseEvent).button === 1) e.preventDefault(); }, false);
  on(document, 'gesturestart', e => e.preventDefault(), false);
  let wheelT = 0, wheelSum = 0, wheelTurn = 0;
  on<WheelEvent>(canvas, 'wheel', e => {
    e.preventDefault();
    if (hooks.blocked()) return;
    const d = e.deltaY * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1);
    // Beim Bauen dreht das Rad die Vorschau, mit Strg zoomt es weiter
    if (ctl.view.ghost && !e.ctrlKey) {
      const t = performance.now(); if (t - wheelT > 250) wheelSum = 0;
      wheelT = t; wheelSum += d;
      if (Math.abs(wheelSum) >= 40 && t - wheelTurn > 110) { ctl.turn(wheelSum > 0 ? 1 : -1); wheelSum = 0; wheelTurn = t; }
      return;
    }
    cam.wheel(e.clientX, e.clientY, Math.exp(Math.max(-240, Math.min(240, d)) * (e.ctrlKey ? 0.01 : 0.0014)));
  }, false);

  // ---- Tasten ------------------------------------------------------------
  const keys = new Set<string>();
  on<KeyboardEvent>(window, 'keydown', e => {
    if (e.key === 'Escape') { if (!e.repeat) hooks.escape(); e.preventDefault(); return; }
    if (hooks.blocked()) return;
    const el = e.target as HTMLElement | null;
    const digit = /^Digit([1-9])$/.exec(e.code);
    if (digit) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) { e.preventDefault(); ctl.setGroup(+digit[1]!); } else if (!e.altKey) ctl.recall(+digit[1]!);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.startsWith('Arrow')) { keys.add(e.key); e.preventDefault(); return; }
    if (e.repeat) return;
    if (e.code === 'Space') { if (el?.matches?.('button:focus-visible')) return; e.preventDefault(); ctl.jumpAlert(); return; }
    const k = e.key.toLowerCase();
    if (k === 'r' && ctl.view.ghost) ctl.turn(1);
    else if (k === 'a') { if (ctl.units().some(armed)) ctl.setMode('attack'); }
    else if (k === 'f') { if (ctl.units().some(e => mender(e) || kaperer(e))) ctl.setMode('repair'); }
    else if (k === 'g') ctl.hop();
    else if (k === 's') ctl.stop();
    else if (k === 'd' || k === 'b') ctl.nextBuilder();
    else hooks.hotkey(e.code);
  }, false);
  on<KeyboardEvent>(window, 'keyup', e => { keys.delete(e.key); });

  let hoverT = 0;
  return {
    frame(dt) {
      let dx = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
      let dy = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
      if (g === 'ghost' && lifted) {
        // Bauteil wandert weich über den Finger, damit er es nicht verdeckt
        const k = reducedMotion() ? 1 : 1 - Math.exp(-dt * 10);
        ghostOff.x += (0 - ghostOff.x) * k; ghostOff.y += (-LIFT - ghostOff.y) * k;
        const E = 44, x = ghostAt.x, y = ghostAt.y;
        dx = x < E ? -1 : x > innerWidth - E ? 1 : 0; dy = y < 120 ? -1 : y > innerHeight - E * 2 ? 1 : 0;
        ctl.movePlacing(ctl.ctx.renderer.screenToGround(x + ghostOff.x, y + ghostOff.y));
      } else if (m && !ctl.touch && !hooks.blocked() && !mid) {
        if (settings.edge && document.hasFocus() && !press?.box) {
          const E = 8;
          if (m.x <= E) dx = -1; else if (m.x >= innerWidth - 1 - E) dx = 1;
          if (m.y <= E) dy = -1; else if (m.y >= innerHeight - 1 - E) dy = 1;
        }
        if (ctl.placing && overCanvas) ctl.movePlacing(ctl.ctx.renderer.screenToGround(m.x, m.y));
      }
      if (hooks.blocked()) dx = dy = 0;
      cam.drive.x = dx; cam.drive.y = dy;

      hoverT -= dt;
      if (hoverT > 0) return;
      hoverT = 0.06;
      if (!m || ctl.touch || !overCanvas || hooks.blocked()) { ctl.view.hoverId = null; if (!ctl.touch) hooks.wreck(null, 0, 0); return; }
      const p = ctl.pick(m.x, m.y, MOUSE_R), o = p.own ?? p.enemy ?? p.ownB;
      ctl.view.hoverId = o?.id ?? null;
      const us = ctl.units(), fight = us.some(armed), boden = o ? null : ctl.ctx.renderer.screenToGround(m.x, m.y);
      hooks.wreck(o || ctl.placing || press?.box ? null : p.wreck, m.x, m.y);
      css(canvas, 'cursor', mid ? 'grabbing' : ctl.view.aim ? 'crosshair' : ctl.view.ghost ? 'copy' : ctl.mode === 'repair' || ctl.mode === 'enter' || (ctl.mode === 'normal' && (!!ctl.host(p) || ctl.canSettle(p))) || (ctl.mode === 'normal' && us.some(mender) && ctl.canRepair(p)) || (ctl.mode === 'normal' && (ctl.canSalvage(p) || ctl.wantsBuild(p) || ctl.canCapture(p) || (!!boden && !!ctl.werkplatz(boden)))) ? 'cell' : ctl.mode !== 'normal' || (p.enemy && !p.enemy.schutz && fight) ? 'crosshair'
        : o || (p.salt && us.some(e => e.kind === 'laster')) ? 'pointer' : 'default');
    },
    dispose() { stopTimer(); ac.abort(); },
  };
}
