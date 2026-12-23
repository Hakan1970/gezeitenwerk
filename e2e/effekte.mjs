// Geräusche im echten Browser: Schüsse, Einschläge, Fähigkeiten und Meldungen auslösen und prüfen, welche Aufnahme wirklich läuft. node e2e/effekte.mjs
import { readFileSync } from 'node:fs';
import { launch, ready, url } from './helfer.mjs';

const EFFEKTE = JSON.parse(readFileSync(new URL('../src/render/ton/effekte.json', import.meta.url)));
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => (m.type() === 'error' || /Ton nicht/.test(m.text())) && errors.push(m.text()));
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FEHLT', name, info); if (!ok) errors.push(name); };
await page.addInitScript((liste) => {
  const log = window.__fx = { gespielt: [], schleifen: [] }, s0 = AudioBufferSourceNode.prototype.start, v0 = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (z, ...r) { if (z instanceof AudioNode) this.__z = z; return v0.call(this, z, ...r); };
  AudioBufferSourceNode.prototype.start = function (t, von, dauer) {
    const n = Object.keys(liste).find((k) => liste[k][0] === von && liste[k][1] === dauer);
    if (n) log.gespielt.push(n);
    else if (this.loop && t === undefined && this.__z?.gain && !this.loopEnd && this.buffer.duration < 5 && this.buffer.duration !== 3) log.schleifen.push(this.__z.gain);
    return s0.apply(this, arguments);
  };
}, EFFEKTE);
await page.goto(url);
await page.getByRole('button', { name: /^Gefecht/ }).tap();
await page.getByRole('button', { name: 'Gefecht starten' }).tap();
await ready(page);
await page.waitForFunction(() => window.__fx.schleifen.length === 7, null, { timeout: 30000 }).catch(() => undefined);
check('sieben Dauerschleifen laufen', await page.evaluate(() => window.__fx.schleifen.length) === 7);
/** Ereignis an der Basis einspeisen und die danach gespielten Aufnahmen zurückgeben */
const hoere = async (ev, wartet = 700) => {
  await page.evaluate((e) => {
    const g = window.__gw.game, b = [...g.state.entities.values()].find((x) => x.side === 0 && x.isBuilding), holen = g.drainEvents; window.__fx.gespielt.length = 0;
    g.drainEvents = () => { g.drainEvents = holen; const l = holen.call(g); l.push({ x: b.x, z: b.z, tx: b.x, tz: b.z, side: 0, to: -1, id: b.id, ...e }); return l; };
  }, ev);
  await page.waitForTimeout(wartet);
  return page.evaluate(() => [...window.__fx.gespielt]);
};
const SOLL = {
  werfer: 'werfer', bohrer: 'bohrer', flakburg: 'flakburg', schlacke: 'schlacke', belagerer: 'belagerer', abfang: 'bordkanone', raketer: 'kleinrakete', transport: 'mg',
  brand: 'flamme', raketen: 'rakete', moerser: 'moerser', flak: 'flak', jet: 'jetrakete', turm: 'turm', saboteure: 'gedaempft',
};
for (const [kind, n] of Object.entries(SOLL)) { const l = await hoere({ type: 'shot', kind }); check(`Schuss ${kind}`, l.includes(n), l.join(' ')); }
for (const [name, n, ev] of [
  ['Panzer explodiert', /^explosion/, { type: 'death', kind: 'panzer' }], ['Haus stürzt ein', /^einsturz/, { type: 'death', kind: 'fabrik', side: 1 }],
  ['Trommelfeuer', /^pfiff/, { type: 'power', power: 'trommelfeuer' }], ['Konvoi', /^konvoi/, { type: 'power', power: 'konvoi' }], ['Grubenbruch', /^grubenbruch/, { type: 'power', power: 'grubenbruch' }],
  ['Alarm', /^sirene/, { type: 'countdown', side: 1, power: 'steinschlag', left: 30 }], ['Ziel erreicht', /^ziel/, { type: 'objective', status: 'erfuellt' }], ['Forschung', /^forschung/, { type: 'researched', tech: 'trupps', tier: 1 }],
]) { const l = await hoere(ev, 1200); check(name, l.some((x) => n.test(x)), l.join(' ')); }
check('keine Fehler', errors.length === 0, errors.join(' | '));
await browser.close();
process.exit(errors.length ? 1 : 0);
