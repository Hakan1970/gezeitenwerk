// Musik der Partie im echten Browser: Lagen auslösen und prüfen, dass jeder Wechsel genau auf dem Takt sitzt.
// VOLK=thalvor node e2e/musik.mjs
import { launch, ready, url } from './helfer.mjs';
import { readFileSync } from 'node:fs';

const volk = process.env.VOLK ?? 'halmark', liste = JSON.parse(readFileSync(new URL(`../src/render/ton/musik/${volk}.json`, import.meta.url)));
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => (m.type() === 'error' || /Musik/.test(m.text())) && errors.push(m.text()));
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FEHLT', name, info); if (!ok) errors.push(name); };
await page.addInitScript((v) => {
  const log = window.__musik = { start: [], geladen: [], entpackt: [] };
  // Dateinamen durch fetch, slice und decodeAudioData bis zum Abspielen mitführen
  const f0 = window.fetch; window.fetch = async (...a) => {
    const r = await f0(...a), m = /(\w+-\w+?)-[\w-]{8}\.mp3/.exec(String(a[0])); if (!m || !m[1].startsWith(v)) return r;
    const lies = r.arrayBuffer.bind(r);
    r.arrayBuffer = async () => { const b = await lies(); log.geladen.push([m[1], b.byteLength]); const s = b.slice.bind(b); b.slice = (...x) => Object.assign(s(...x), { __n: m[1] }); return b; };
    return r;
  };
  const d0 = BaseAudioContext.prototype.decodeAudioData; BaseAudioContext.prototype.decodeAudioData = function (b, ok, no) { const n = b.__n, t = performance.now(); return d0.call(this, b, (x) => { x.__n = n; if (n) log.entpackt.push([n, Math.round(performance.now() - t), x.sampleRate]); ok(x); }, no); };
  const s0 = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (w = 0, o = 0, ...r) { if (this.buffer?.__n) log.start.push({ n: this.buffer.__n.split('-')[1], w, o, t: this.context.currentTime }); return s0.call(this, w, o, ...r); };
}, volk);
await page.goto(url);
await page.getByRole('button', { name: /^Gefecht/ }).tap();
await page.locator(`[aria-label*="olk"] [data-nation=${volk}], [data-nation=${volk}]`).first().tap();
await page.getByRole('button', { name: 'Gefecht starten' }).tap();
await ready(page);
check('richtiges Volk', await page.evaluate(() => window.__gw.game.state.factions[0]) === volk);
const starts = () => page.evaluate(() => window.__musik.start);
const kommt = async (re, sek) => { for (let i = 0; i < sek * 5; i++) { const s = (await starts()).filter((x) => x.n !== 'auftakt').at(-1); if (s && re.test(s.n)) return s; await page.waitForTimeout(200); } return null; };
check('Ruhe beginnt', !!await kommt(/^ruhe/, 25));
await page.waitForTimeout(3000);
/** Schüsse auf ein eigenes Gebäude vortäuschen, schaden = Anteil der Lebenspunkte je Aufruf */
const beschuss = (schaden) => page.evaluate((q) => {
  const g = window.__gw.game, holen = window.__holen ??= g.drainEvents.bind(g); let n = 0;
  g.drainEvents = () => { const ev = holen(), b = [...g.state.entities.values()].find((e) => e.side === 0 && e.isBuilding); if (n++ % 3 === 0 && b) { ev.push({ type: 'shot', from: -1, to: b.id, kind: 'panzer', x: b.x + 9, z: b.z, tx: b.x, tz: b.z }); b.hp = Math.max(b.hp - b.maxHp * q, b.maxHp * 0.1); } return ev; };
}, schaden);
let t0 = Date.now();
await beschuss(0); check('Kampf setzt ein', !!await kommt(/^kampf/, 25), `${((Date.now() - t0) / 1000).toFixed(1)} s nach dem ersten Schuss`);
await page.waitForTimeout(2500);
t0 = Date.now(); await beschuss(0.04); check('Krise setzt ein', !!await kommt(/^krise/, 25), `${((Date.now() - t0) / 1000).toFixed(1)} s`);
await page.waitForTimeout(1500);
await page.evaluate(() => { window.__gw.game.drainEvents = window.__holen; window.__gw.game.end(0); });
check('Schlussstück nach dem Sieg', !!await kommt(/^sieg/, 10));
check('danach wieder Ruhe', !!await kommt(/^ruhe/, 25));
const s = await starts(), m = await page.evaluate(() => window.__musik);
let alt = null, schief = [];
for (const x of s) {
  if (x.n === 'auftakt') continue;
  if (alt && x.n !== 'sieg') { const k = (x.w - alt.w) / liste[alt.n].takt; if (Math.abs(k - Math.round(k)) * liste[alt.n].takt > 0.002) schief.push(`${alt.n}>${x.n} ${k.toFixed(3)}`); }
  alt = x;
}
const auf = s.findIndex((x) => x.n === 'auftakt');
check('alle Wechsel auf dem Takt', !schief.length, schief.join(', '));
check('Auftakt läuft auf den Einsatz zu', auf >= 0 && !!s[auf + 1] && Math.abs(s[auf].w - (s[auf].o - s[auf + 1].o) + liste.auftakt.takt - s[auf + 1].w) < 0.004);
console.log('Folge', s.map((x) => `${x.n}@${x.w.toFixed(2)}`).join(' '));
console.log('geladen', m.geladen.length, 'Teile', Math.round(m.geladen.reduce((a, b) => a + b[1], 0) / 1000), 'kB; entpackt', JSON.stringify(m.entpackt));
await browser.close();
if (errors.length) { console.log('Fehler', errors); process.exit(1); }
