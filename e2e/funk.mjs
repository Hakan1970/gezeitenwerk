// Funksprüche im echten Browser: nur das eigene Volk lädt, jeder Auftrag bekommt den passenden Spruch.
// VOLK=thalvor node e2e/funk.mjs
import { launch, ready, url } from './helfer.mjs';
import { readFileSync } from 'node:fs';

const volk = process.env.VOLK ?? 'varnholt', liste = JSON.parse(readFileSync(new URL(`../src/render/ton/stimmen-${volk}.json`, import.meta.url)));
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => (m.type() === 'error' || /Funkspr/.test(m.text())) && errors.push(m.text()));
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FEHLT', name, info); if (!ok) errors.push(name); };
await page.addInitScript(() => {
  const log = window.__funk = { geladen: [], start: [] };
  const f0 = window.fetch; window.fetch = async (...a) => {
    const r = await f0(...a), m = /stimmen-(\w+?)-[\w-]{8}\.mp3|stimmen-(\w+)\.mp3/.exec(String(a[0])); if (!m) return r;
    const lies = r.arrayBuffer.bind(r); r.arrayBuffer = async () => { const b = await lies(); b.__funk = true; log.geladen.push([m[1] ?? m[2], b.byteLength]); return b; }; return r;
  };
  const d0 = BaseAudioContext.prototype.decodeAudioData; BaseAudioContext.prototype.decodeAudioData = function (b, ok, no) { const n = b.__funk; return d0.call(this, b, (x) => { x.__funk = n; log.bereit ||= n; ok(x); }, no); };
  const s0 = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (w = 0, o = 0, ...r) { if (this.buffer?.__funk) log.start.push(o); return s0.call(this, w, o, ...r); };
});
await page.goto(url);
await page.getByRole('button', { name: /^Gefecht/ }).click();
await page.locator(`[data-nation=${volk}]`).first().click();
await page.getByRole('button', { name: 'Gefecht starten' }).click();
await ready(page);
await page.waitForFunction(() => window.__funk.bereit, null, { timeout: 30000 });
const spruch = (o) => Object.entries(liste).find(([, [von]]) => Math.abs(von - o) < 0.002)?.[0];
const gesagt = async () => (await page.evaluate(() => window.__funk.start)).map(spruch);
const kommt = async (re, ab) => { for (let i = 0; i < 60; i++) { const s = (await gesagt()).slice(ab).find((x) => re.test(x)); if (s) return s; await page.waitForTimeout(200); } return null; };
/** Kamera auf die erste eigene Einheit dieser Art, liefert ihren Punkt auf dem Bildschirm */
const ziel = async (kind) => {
  const finde = (k, fahr) => page.evaluate(([k, fahr]) => { const { game, renderer: r } = window.__gw, e = [...game.state.entities.values()].find((x) => x.side === 0 && x.kind === k); if (fahr) { r.camera.x = e.x; r.camera.z = e.z + 3; } return { ...r.worldToScreen(e.x, 1.2, e.z), id: e.id, wx: e.x, wz: e.z }; }, [k, fahr]);
  await finde(kind, true); await page.waitForTimeout(700); return finde(kind, false);
};
/** Ereignis der Partie vortäuschen */
const melde = (ev) => page.evaluate((e) => { const g = window.__gw.game, holen = g.drainEvents.bind(g); let n = 0; g.drainEvents = () => { const x = holen(); if (!n++) x.push(e); return x; }; }, ev);
const zahl = async () => (await gesagt()).length;
await page.waitForTimeout(2500);

for (const kind of ['laster', 'bauwagen']) {
  // anhalten, sonst fährt der Laster unter dem Klick weg
  await page.evaluate((k) => { const g = window.__gw.game; g.command(0, { type: 'stop', ids: [...g.state.entities.values()].filter((e) => e.side === 0 && e.kind === k).map((e) => e.id) }); }, kind);
  await page.waitForTimeout(800);
  let ab = await zahl(); const p = await ziel(kind);
  await page.mouse.click(p.x, p.y);
  check(`${kind} meldet sich`, !!await kommt(new RegExp(`^${kind}_wahl`), ab), (await gesagt()).slice(ab).join(' '));
  await page.waitForTimeout(3000);
  ab = await zahl(); await page.mouse.click(p.x + 150, p.y + 130, { button: 'right' });
  check(`${kind} bestätigt die Fahrt`, !!await kommt(new RegExp(`^${kind}_(los|salz)`), ab), (await gesagt()).slice(ab).join(' '));
  await page.waitForTimeout(3000);
}
let ab = await zahl(); await melde({ type: 'researched', side: 0, tech: 'trupps', tier: 1 });
check('Forschung wird gemeldet', !!await kommt(/^lage_forschung/, ab));
// Laster weit weg von der Basis: er ruft selbst um Hilfe
ab = await zahl();
await page.evaluate(() => { const { game } = window.__gw, s = game.state, l = [...s.entities.values()].find((e) => e.side === 0 && e.kind === 'laster'); l.x = s.map.size / 2; l.z = s.map.size / 2; const holen = game.drainEvents.bind(game); let n = 0; game.drainEvents = () => { const x = holen(); if (!n++) x.push({ type: 'underAttack', side: 0, x: l.x, z: l.z }); return x; }; });
check('beschossener Laster ruft selbst', !!await kommt(/^laster_beschuss/, ab), (await gesagt()).slice(ab).join(' '));
const g = await page.evaluate(() => window.__funk.geladen);
check('nur das eigene Volk geladen', g.length === 1 && g[0][0] === volk, JSON.stringify(g));
console.log('gesagt', (await gesagt()).join(' '));
await browser.close();
if (errors.length) { console.log('Fehler', errors); process.exit(1); }
