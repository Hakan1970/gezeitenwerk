// Gesprochene Geschichte im echten Browser: Erzähler, Briefing, Zwischenszene und Funk sprechen den Satz, der dasteht.
// MISSION=kaltjoch node e2e/geschichte.mjs
import { launch, ready, url } from './helfer.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const mission = process.env.MISSION ?? 'kaltjoch', ordner = new URL('../src/render/ton/geschichte/', import.meta.url);
const liste = JSON.parse(readFileSync(new URL('geschichte.json', ordner)));
const zeilen = JSON.parse(execFileSync('node', [new URL('../tools/ton/geschichte.mjs', import.meta.url).pathname], { maxBuffer: 1e8 }));
// Eine Aufnahme erkennt man an Länge und Prüfsumme
const satz = {};
for (const paket of ['erzaehler', mission]) { const d = readFileSync(new URL(`${paket}.bin`, ordner)); for (const [id, [von, lang]] of Object.entries(liste[paket])) satz[`${lang}/${d.subarray(von, von + lang).reduce((a, b) => (a * 31 + b) >>> 0, 0)}`] = zeilen.find((z) => z.id === id); }

const browser = await launch(), errors = [];
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => (m.type() === 'error' || /Stimme/.test(m.text())) && errors.push(m.text()));
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FEHLT', name, info); if (!ok) errors.push(name); };
await page.addInitScript(() => {
  const log = window.__ges = { start: [], stop: [], geladen: [] };
  const f0 = window.fetch; window.fetch = (...a) => { const m = /([\w-]+?)(-[\w-]{8})?\.bin/.exec(String(a[0])); if (m) log.geladen.push(m[1]); return f0(...a); };
  const d0 = BaseAudioContext.prototype.decodeAudioData; BaseAudioContext.prototype.decodeAudioData = function (b, ok, no) { const k = b.byteLength < 3e5 ? `${b.byteLength}/${new Uint8Array(b).reduce((x, y) => (x * 31 + y) >>> 0, 0)}` : ''; return d0.call(this, b, (x) => { x.__k = k; ok(x); }, no); };
  const s0 = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (w = 0, o = 0, ...r) { const k = this.buffer?.__k; if (k) { log.start.push([k, o]); this.__k = k; } return s0.call(this, w, o, ...r); };
  const e0 = AudioBufferSourceNode.prototype.stop; AudioBufferSourceNode.prototype.stop = function (...r) { if (this.__k) log.stop.push(this.__k); return e0.call(this, ...r); };
});
const gesagt = async () => (await page.evaluate(() => window.__ges.start)).map(([k, o]) => ({ ...satz[k], ab: o })).filter((z) => z.id);
const kommt = async (test, sek = 15) => { for (let i = 0; i < sek * 5; i++) { const z = (await gesagt()).at(-1); if (z && await test(z)) return z; await page.waitForTimeout(200); } return null; };

await page.goto(url);
await page.getByRole('button', { name: /^Kampagne/ }).first().click();
await page.getByRole('button', { name: 'Zum Briefing' }).first().click();
let z = await kommt((x) => x.paket === 'erzaehler');
check('Erzähler liest die Einleitung', z && (await page.locator('.story-t > p').first().textContent()) === z.text, z?.text.slice(0, 60));
await page.getByRole('button', { name: 'Zum ersten Briefing' }).click();
const gleich = (sel) => async (x) => (await page.locator(sel).first().textContent().catch(() => '')) === x.text;
z = await kommt(async (x) => x.wo === 'briefing' && await gleich('.talk-t')(x));
check('Briefing spricht den gezeigten Satz', !!z, z?.text.slice(0, 60));
const erster = z?.id; z = await kommt(async (x) => x.id !== erster && x.wo === 'briefing' && await gleich('.talk-t')(x), 30);
check('danach geht es von selbst weiter', !!z, z?.text.slice(0, 60));
check('der Erzähler schweigt nach dem Weiterklicken', (await page.evaluate(() => window.__ges.stop.length)) >= 1);
await page.getByRole('button', { name: 'Mission starten' }).click();
await ready(page);
z = await kommt(async (x) => x.wo === 'szene' && await gleich('.sz-t')(x), 60);
check('Zwischenszene spricht den Untertitel', !!z, z?.text.slice(0, 60));
await page.getByRole('button', { name: 'Überspringen' }).click();
z = await kommt(async (x) => x.wo === 'funk' && await gleich('.radio-t > span')(x), 90);
check('Funkspruch wird gesprochen', !!z, z?.text.slice(0, 60));
await page.waitForTimeout(700); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
const halt = await page.evaluate(() => window.__ges.start.length); await page.waitForTimeout(1500);
check('in der Pause redet niemand', (await page.evaluate(() => window.__ges.start.length)) === halt);
check('eigener Regler für Stimmen', await page.getByRole('slider', { name: 'Stimmen' }).isVisible());
await page.getByRole('button', { name: 'Weiter', exact: true }).click(); await page.waitForTimeout(400);
z = (await gesagt()).at(-1); check('danach spricht er an derselben Stelle weiter', z?.ab > 0.3, `${z?.ab?.toFixed(2)} s`);
const g = await page.evaluate(() => window.__ges.geladen); check('nur Erzähler und diese Mission geladen', new Set(g).size === 2 && g.length === 2, g.join(' '));
await browser.close();
if (errors.length) { console.log('Fehler', errors); process.exit(1); }
