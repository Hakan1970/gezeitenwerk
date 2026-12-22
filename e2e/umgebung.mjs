// Umgebungsklänge im echten Browser: Landschaft, Tageszeit und Wetter umstellen und prüfen, was wirklich läuft.
// node e2e/umgebung.mjs
import { launch, ready, url } from './helfer.mjs';
import { readFileSync } from 'node:fs';

const laenge = JSON.parse(readFileSync(new URL('../src/render/ton/umgebung/laenge.json', import.meta.url)));
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => (m.type() === 'error' || /Umgebung/.test(m.text())) && errors.push(m.text()));
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FEHLT', name, info); if (!ok) errors.push(name); };
await page.addInitScript((namen) => {
  const log = window.__umg = { laeuft: {}, puffer: {}, rufe: 0, bytes: 0 };
  const f0 = window.fetch; window.fetch = async (...a) => {
    const r = await f0(...a), n = /\/(\w+)-[\w-]{8}\.mp3/.exec(String(a[0]))?.[1]; if (!namen.includes(n) && n !== 'rufe') return r;
    const lies = r.arrayBuffer.bind(r); r.arrayBuffer = async () => { const b = await lies(); b.__n = n; log.bytes += b.byteLength; return b; }; return r;
  };
  const d0 = BaseAudioContext.prototype.decodeAudioData; BaseAudioContext.prototype.decodeAudioData = function (b, ok, no) { const n = b.__n; return d0.call(this, b, (x) => { x.__n = n; if (n) log.puffer[n] = x; ok(x); }, no); };
  const v0 = AudioNode.prototype.connect; AudioNode.prototype.connect = function (z, ...r) { if (z instanceof AudioNode) this.__z = z; return v0.call(this, z, ...r); };
  const s0 = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...r) { const n = this.buffer?.__n; if (n === 'rufe') log.rufe++; else if (n) log.laeuft[n] = this.__z.gain; return s0.call(this, ...r); };
  const e0 = AudioBufferSourceNode.prototype.stop; AudioBufferSourceNode.prototype.stop = function (...r) { const n = this.buffer?.__n; if (n && n !== 'rufe') delete log.laeuft[n]; return e0.call(this, ...r); };
}, Object.keys(laenge));
await page.goto(url);
await page.getByRole('button', { name: /^Gefecht/ }).tap();
await page.getByRole('button', { name: 'Gefecht starten' }).tap();
await ready(page);
/** Ort vorgeben, kurz warten, hörbare Dauerklänge mit Pegel zurückgeben */
const ort = async (karte, umwelt, extra = {}) => {
  await page.evaluate(([k, u, x]) => { const s = window.__gw.game.state; s.map.kind = k; s.umwelt = { tageszeit: 'mittag', jahreszeit: 'sommer', wetter: 'klar', staerke: 0, sicht: 1, ...u }; s.map.water = x.water ?? []; s.points = x.points ?? []; }, [karte, umwelt, extra]);
  await page.waitForTimeout(4000);
  return page.evaluate(() => Object.fromEntries(Object.entries(window.__umg.laeuft).map(([n, g]) => [n, +g.value.toFixed(3)]).filter(([, v]) => v > 0.004)));
};
const pruefe = async (name, soll, karte, umwelt, extra) => { const da = await ort(karte, umwelt, extra); check(name, soll.every((n) => da[n]) && Object.keys(da).every((n) => soll.includes(n)), JSON.stringify(da)); return da; };
const basis = await page.evaluate(() => { const b = [...window.__gw.game.state.entities.values()].find((e) => e.side === 0 && e.isBuilding); return { x: b.x, z: b.z }; });
await pruefe('Oase am Mittag mit Wasser', ['zikaden', 'bach'], 'oase', {}, { water: [{ ...basis, r: 9, y: 0 }] });
const halb = await pruefe('Sandsturm zieht auf', ['sandwind', 'sand', 'zikaden'], 'oase', { wetter: 'sandsturm', staerke: 0.4 });
const voll = await pruefe('Sandsturm voll', ['sandwind', 'sand'], 'oase', { wetter: 'sandsturm', staerke: 1 });
check('Sturm schwillt an', voll.sandwind > halb.sandwind * 1.8);
await pruefe('Hochgebirge im Schneesturm', ['schneewind', 'pfeifen'], 'hochgebirge', { tageszeit: 'nacht', jahreszeit: 'winter', wetter: 'schneesturm', staerke: 1 });
await pruefe('Hochgebirge klar', ['schneewind'], 'hochgebirge', { tageszeit: 'nacht', jahreszeit: 'winter' });
await pruefe('Revier mit betriebener Grube', ['werk', 'foerder'], 'revier', { jahreszeit: 'herbst' }, { points: [{ id: 1, art: 'erz', ...basis, r: 9, side: 0 }] });
await pruefe('Stadt in der Nacht', ['stadt', 'grillen'], 'stadt', { tageszeit: 'nacht' });
await pruefe('Pässe am Morgen', ['voegel'], 'paesse', { tageszeit: 'morgen' });
await page.evaluate(() => {
  const g = window.__gw.game, holen = g.drainEvents.bind(g), b = [...g.state.entities.values()].find((e) => e.side === 0 && e.isBuilding); let einmal = true;
  window.__vor = window.__umg.rufe; g.drainEvents = () => { const ev = holen(); if (einmal) { einmal = false; ev.push({ type: 'wetter', art: 'schneesturm', auf: true }, { type: 'punkt', id: 1, art: 'kohle', side: 0, vorher: null, x: b.x, z: b.z }, { type: 'ruine', id: 1, x: b.x, z: b.z }); } return ev; };
});
await page.waitForTimeout(1500);
check('Bö beim Aufziehen des Sturms', await page.evaluate(() => window.__umg.rufe > window.__vor));
// Naht: hinter der Schleife muss derselbe Klang ohne Versatz stehen, und der Sprung zurück darf nicht größer sein als die
// Schritte, die der Klang ohnehin macht. Gleich auf den Abtastwert ist Rauschen nach der mp3-Kompression nicht mehr.
const naht = await page.evaluate((l) => Object.entries(window.__umg.puffer).filter(([n]) => l[n]).map(([n, b]) => {
  const d = b.getChannelData(0), r = b.sampleRate, a = Math.round(0.1 * r), m = Math.round(l[n] * r), w = Math.round(0.2 * r);
  const deckung = (k) => { let xy = 0, xx = 0, yy = 0; for (let i = a; i < a + w; i++) { const x = d[i], y = d[i + m + k] ?? 0; xy += x * y; xx += x * x; yy += y * y; } return xy / Math.sqrt(xx * yy); };
  let versatz = 0, best = -1; for (let k = -40; k <= 40; k++) { const q = deckung(k); if (q > best) { best = q; versatz = k; } }
  const sprung = Math.abs(d[a] - d[a + m - 1]); let kleiner = 0; for (let i = a + 1; i < a + m; i++) if (Math.abs(d[i] - d[i - 1]) < sprung) kleiner++;
  return { n, versatz, deckung: +best.toFixed(3), rang: +(kleiner / m).toFixed(3) };
}), laenge);
check('Schleifen ohne Sprung an der Naht', naht.length === Object.keys(laenge).length && naht.every((x) => x.versatz === 0 && x.deckung > 0.75 && x.rang < 0.98), JSON.stringify(naht));
await page.waitForTimeout(12000);
check('Unbenutzte Klänge werden freigegeben', await page.evaluate(() => Object.keys(window.__umg.laeuft).length <= 2), await page.evaluate(() => Object.keys(window.__umg.laeuft).join()));
console.log('geladen insgesamt', await page.evaluate(() => Math.round(window.__umg.bytes / 1000)), 'kB; Einzelrufe', await page.evaluate(() => window.__umg.rufe));
await browser.close();
if (errors.length) { console.error('FEHLER', errors); process.exit(1); }
