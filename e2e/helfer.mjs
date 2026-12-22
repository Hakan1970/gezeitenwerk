// Gemeinsames für die Browsertests: Browser starten, Spiel abwarten, im Zeitraffer mit Baufahrzeugen bauen.
import { chromium } from 'playwright';

export const url = (process.env.URL ?? 'http://localhost:5190/') + '#debug';
export const launch = () => chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
/** Partie läuft und das Ladebild ist weg */
export const ready = (page) => page.waitForFunction(() => window.__gw?.game && document.querySelector('.hud .res') && !document.querySelector('.loading'), null, { timeout: 90000 });

/** Baut der Reihe nach mit allen Baufahrzeugen rund um die Basis und rechnet, bis jedes Gebäude steht. Liefert je Gebäude die Bauzeit oder false. */
export const erect = (page, kinds) => page.evaluate((list) => {
  const g = window.__gw.game, s = g.state, out = {};
  for (const kind of list) {
    const all = () => [...s.entities.values()], own = all().filter((e) => e.side === 0), hq = own.find((e) => e.kind === 'kommando') ?? own.find((e) => e.kind === 'bauwagen');
    const ids = own.filter((e) => e.kind === 'bauwagen').map((e) => e.id), had = new Set(own.map((e) => e.id)), t0 = s.time;
    let ok = false;
    out: for (let r = 7; r < 34; r += 2) for (let a = 0; a < 6.28; a += 0.4) {
      s.players[0].salt = Math.max(s.players[0].salt, 9000);
      if (g.command(0, { type: 'build', ids, kind, at: { x: hq.x + Math.cos(a) * r, z: hq.z + Math.sin(a) * r } }).ok) { ok = true; break out; }
    }
    let done = false;
    for (let i = 0; ok && !done && i < 20 * 150; i++) { g.step(); if (i % 10 === 0) done = all().some((e) => e.side === 0 && e.kind === kind && e.progress >= 1 && !had.has(e.id)); }
    out[`${kind}${out[kind] === undefined ? '' : ' 2'}`] = done ? Math.round(s.time - t0) : false;
  }
  return out;
}, kinds);
