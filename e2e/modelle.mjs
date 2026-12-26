// Kampfpanzer aller Völker nah, von weitem, im Schuss und als Wrack: Bilder nach e2e/shots, dazu Dreiecke und Zeichenaufrufe.
import { mkdirSync } from 'node:fs';
import { erect, launch, ready, url } from './helfer.mjs';

mkdirSync('e2e/shots', { recursive: true });
const browser = await launch(), errors = [];
const handy = process.argv.includes('handy');
const page = await (await browser.newContext(handy ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: process.argv.includes('scharf') ? 2 : 1 })).newPage();
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
if (process.argv.includes('alt')) await page.route('**/modelle/*.bin*', (r) => r.abort()); // zum Vergleich mit den Baukastenteilen
await page.goto(url);
await page.getByRole('button', { name: /^Gefecht/ }).click();
await page.locator('[aria-label=Wetter] [data-wert=klar]').click();
await page.getByRole('button', { name: 'Gefecht starten' }).click();
await ready(page);
await erect(page, ['kaserne', 'fabrik']);
const nah = handy ? 20 : 12;
const lage = await page.evaluate(() => {
  const { game: g } = window.__gw, s = g.state; s.players[0].salt = 9000;
  const w = [...s.entities.values()].find((e) => e.side === 0 && e.kind === 'fabrik');
  for (let n = 0; n < 2; n++) { for (let q = 0; q < 5; q++) g.command(0, { type: 'train', buildingId: w.id, kind: 'panzer' }); for (let i = 0; i < 20 * 60; i++) g.step(); }
  const p = [...s.entities.values()].filter((e) => e.side === 0 && e.kind === 'panzer');
  p.forEach((e, i) => { e.tracht = ['halmark', 'varnholt', 'thalvor'][i % 3]; });
  window.__p = p.map((e) => e.id);
  return p.length;
});
const stelle = (abstand) => page.evaluate((d) => {
  const { game: g, renderer: r } = window.__gw, s = g.state, p = window.__p.map((id) => s.entities.get(id)).filter(Boolean), hq = [...s.entities.values()].find((e) => e.side === 0 && e.kind === 'kommando');
  const mitte = (s.map.n * s.map.tile) / 2, a = Math.atan2(mitte - hq.z, mitte - hq.x), mx = hq.x + Math.cos(a) * 15, mz = hq.z + Math.sin(a) * 15;
  p.forEach((e, i) => { e.x = e.px = mx + ((i % 3) - 1) * 5; e.z = e.pz = mz + Math.floor(i / 3) * 6; e.heading = e.pheading = 0.5; e.path.length = 0; });
  r.camera.x = mx; r.camera.z = mz + (d < 21 ? 0 : 5); r.camera.dist = d;
}, abstand);
await stelle(nah); await page.waitForTimeout(6000); await stelle(nah); await page.waitForTimeout(1500);
const n = handy ? 'handy' : 'pc';
const zahlen = () => page.evaluate(() => window.__gw.renderer.stats());
await page.screenshot({ path: `e2e/shots/modelle-${n}-nah.png` }); console.log(lage, 'nah', JSON.stringify(await zahlen()));
await stelle(48); await page.waitForTimeout(2500);
await page.screenshot({ path: `e2e/shots/modelle-${n}-weit.png` }); console.log('weit', JSON.stringify(await zahlen()));
await page.evaluate(() => { const { game: g } = window.__gw, s = g.state; window.__p.slice(0, 6).forEach((id, i) => { const e = s.entities.get(id); if (e) s.wrecks.set(9000 + i, { id: 9000 + i, kind: 'panzer', side: i % 2, x: e.x + 2.5, z: e.z + 3, heading: 1, salt: 10, until: s.time + 90 }); }); });
await stelle(26); await page.waitForTimeout(4000);
await page.screenshot({ path: `e2e/shots/modelle-${n}-wrack.png` });
// die drei Völker allein, herangezoomt
if (!handy) { await page.mouse.move(640, 340); for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -200); }
await page.evaluate(() => { const s = window.__gw.game.state; s.wrecks.clear(); for (const id of window.__p.splice(3)) s.entities.delete(id); });
for (let i = 0; i < 6; i++) { await page.evaluate(() => {
  const { game: g, renderer: r } = window.__gw, p = window.__p.map((id) => g.state.entities.get(id)), hq = [...g.state.entities.values()].find((e) => e.side === 0 && e.kind === 'kommando');
  p.forEach((e, i) => { e.x = e.px = hq.x + 13 + i * 4.6; e.z = e.pz = hq.z + 1 - i * 1.5; e.heading = e.pheading = 0.6; e.path.length = 0; });
  r.camera.x = p[1].x; r.camera.z = p[1].z + 1; // den Abstand hält die Steuerung selbst
}); await page.waitForTimeout(700); }
await page.screenshot({ path: `e2e/shots/modelle-${n}-drei.png` });
console.log(errors.length ? 'FEHLER ' + [...new Set(errors)].slice(0, 8).join('\n') : 'keine Fehler');
await browser.close(); process.exit(errors.length ? 1 : 0);
