// Geräusche der Bewegungen im echten Browser: Einheiten fahren und laufen lassen und prüfen, welche Aufnahme wirklich läuft. node e2e/bewegung.mjs
import { readFileSync } from 'node:fs';
import { launch, ready, url } from './helfer.mjs';

const LISTE = JSON.parse(readFileSync(new URL('../src/render/ton/bewegung.json', import.meta.url)));
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => (m.type() === 'error' || /Bewegung nicht/.test(m.text())) && errors.push(m.text()));
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FEHLT', name, info); if (!ok) errors.push(name); };
await page.addInitScript((liste) => {
  const log = window.__bw = { gespielt: [], schleifen: {} }, s0 = AudioBufferSourceNode.prototype.start, v0 = AudioNode.prototype.connect, ende = Math.max(...Object.values(liste).map(([a, l]) => a + l)), e0 = AudioBufferSourceNode.prototype.stop;
  AudioNode.prototype.connect = function (z, ...r) { if (z instanceof AudioNode) this.__z = z; return v0.call(this, z, ...r); };
  AudioBufferSourceNode.prototype.start = function (t, von, dauer) {
    const n = Object.keys(liste).find((k) => (this.loop ? liste[k][0] === this.loopStart && Math.abs(this.loopEnd - this.loopStart - liste[k][1]) < 1e-6 : liste[k][0] === von && liste[k][1] === dauer));
    if (n && this.loop) log.schleifen[this.__n = n] = this.__z.gain; else if (n && Math.abs(this.buffer.duration - ende) < 0.6) log.gespielt.push(n);
    return s0.apply(this, arguments);
  };
  AudioBufferSourceNode.prototype.stop = function (...r) { if (this.__n) delete log.schleifen[this.__n]; return e0.apply(this, r); };
}, LISTE);
await page.goto(url);
await page.getByRole('button', { name: /^Gefecht/ }).tap();
await page.getByRole('button', { name: 'Gefecht starten' }).tap();
await ready(page);
/** Bild auf die eigene Basis, dann die Wirkung einer Änderung am Spielstand abhören */
const hoere = async (fn, wartet, arg) => {
  await page.evaluate(() => { window.__bw.gespielt.length = 0; });
  await page.evaluate(fn, arg); await page.waitForTimeout(wartet);
  return page.evaluate(() => ({ einzeln: [...new Set(window.__bw.gespielt)], zahl: window.__bw.gespielt.length, dauer: Object.fromEntries(Object.entries(window.__bw.schleifen).map(([n, g]) => [n, +g.value.toFixed(3)]).filter(([, v]) => v > 0.002)) }));
};
await page.waitForTimeout(3000);
const fahre = (kind) => {
  const g = window.__gw.game, s = g.state, c = window.__gw.renderer.camera, b = [...s.entities.values()].find((e) => e.side === 0 && e.isBuilding);
  const e = [...s.entities.values()].find((x) => x.side === 0 && !x.isBuilding && (kind ? x.kind === kind : true));
  if (!e) throw new Error(`keine Einheit ${kind}`);
  c.x = e.x; c.z = e.z; c.dist = 34;
  g.command(0, { type: 'move', ids: [e.id], to: { x: e.x + (b.x > 0 ? -14 : 14), z: e.z } });
};
const da = await page.evaluate(() => [...window.__gw.game.state.entities.values()].filter((e) => e.side === 0).map((e) => e.kind));
console.log('am Start', da.join(' '));
const kette = await hoere(fahre, 2500, 'bauwagen');
check('Baufahrzeug fährt auf Ketten an', kette.einzeln.includes('anfahrkette') && kette.dauer.kettenlauf > 0.02, JSON.stringify(kette));
// die Fahrt ist kurz: für das Quietschen mehrmals quer schicken
let quietscht = false;
for (let i = 0; i < 6 && !quietscht; i++) quietscht = (await hoere((i) => { const g = window.__gw.game, e = [...g.state.entities.values()].find((x) => x.side === 0 && x.kind === 'bauwagen'), c = window.__gw.renderer.camera; c.x = e.x; c.z = e.z; g.command(0, { type: 'move', ids: [e.id], to: { x: e.x + (i % 2 ? 9 : -9), z: e.z + (i % 3 ? 9 : -9) } }); }, 1800, i)).einzeln.some((n) => /^quietsch\d/.test(n));
check('Ketten quietschen', quietscht);
const halt = await hoere(() => {}, 5000);
check('… und hält', halt.einzeln.includes('haltkette') && !halt.dauer.kettenlauf, JSON.stringify(halt));
if (da.includes('schuetzen')) { const l = await hoere(fahre, 2500, 'schuetzen'); check('Schritte der Schützen', l.zahl >= 4 && l.einzeln.some((n) => /^(erde|stein|sand|schnee)\d/.test(n)), JSON.stringify(l)); }
check('Kommandozentrale dreht ihr Radar', (await hoere(() => { const s = window.__gw.game.state, c = window.__gw.renderer.camera, b = [...s.entities.values()].find((e) => e.kind === 'kommando' && e.side === 0); c.x = b.x; c.z = b.z; c.dist = 30; }, 2000)).dauer.radar > 0.005);
const strom = await hoere(() => { const p = window.__gw.game.state.players[0]; Object.defineProperty(p, 'powerUsed', { configurable: true, get: () => p.powerMade + 50, set() {} }); }, 1500);
check('Strom fällt aus', strom.einzeln.includes('stromaus') && !strom.dauer.radar, JSON.stringify(strom));
for (const [name, n, ev] of [['Lawine', 'lawine', { type: 'lawine', id: 1, r: 5 }], ['Eis bricht', 'eisbruch', { type: 'eisbruch' }], ['Fallschirme', 'schirm', { type: 'absprung', ids: [1, 2] }], ['Salz wird gekippt', 'kippen', { type: 'deposit', side: 0, amount: 60 }]]) {
  const l = await hoere((e) => { const g = window.__gw.game, c = window.__gw.renderer.camera, holen = g.drainEvents; g.drainEvents = () => { g.drainEvents = holen; const x = holen.call(g); x.push({ x: c.x, z: c.z, tx: c.x, tz: c.z, ...e }); return x; }; }, 800, ev);
  check(name, l.einzeln.includes(n), l.einzeln.join(' '));
}
// Naht der Schleifen: derselbe Klang muss eine Länge später wieder stehen
const naht = await page.evaluate(async (l) => {
  const u = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /bewegung.*\.mp3/.test(n)), b = await new OfflineAudioContext(1, 1, 32000).decodeAudioData(await (await fetch(u)).arrayBuffer()), d = b.getChannelData(0), r = b.sampleRate;
  return Object.entries(l).filter(([, x], i) => i >= Object.keys(l).indexOf('kettenlauf')).map(([n, [von, len]]) => {
    const a = Math.round(von * r), m = Math.round(len * r), w = Math.round(0.06 * r); let xy = 0, xx = 0, yy = 0;
    for (let i = a - w; i < a + w; i++) { const x = d[i], y = d[i + m]; xy += x * y; xx += x * x; yy += y * y; } return [n, +(xy / Math.sqrt(xx * yy)).toFixed(3)];
  });
}, LISTE);
check('Schleifen ohne Sprung an der Naht', naht.every(([, q]) => q > 0.8), JSON.stringify(naht));
check('keine Fehler', errors.length === 0, errors.join(' | '));
await browser.close();
process.exit(errors.length ? 1 : 0);
