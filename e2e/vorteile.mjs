// Zeigt die sechs Fähigkeiten aus Generalspunkten kurz vor und nach der Wirkung.
// Aufruf: URL=http://localhost:5190/ node e2e/vorteile.mjs [absetzung|minensperre|ausbruch|grubengas|tiefflug|kurzschluss] ... Bilder in e2e/shots
import { mkdirSync } from 'node:fs';
import { launch, ready, url } from './helfer.mjs';

mkdirSync('e2e/shots', { recursive: true });
const ALLE = { absetzung: [2.4, 3.1], minensperre: [2.4, 3.2], ausbruch: [2, 3], grubengas: [1, 7], tiefflug: [1.6, 3.2], kurzschluss: [1.5, 2.35] }, VOR = { absetzung: 2.5, minensperre: 2.5, ausbruch: 2.5, grubengas: 1.5, tiefflug: 2.5, kurzschluss: 2 };
const R = { absetzung: 6, minensperre: 7, ausbruch: 5, grubengas: 10, tiefflug: 9, kurzschluss: 13 };
const wahl = process.argv.slice(2).filter((a) => a in ALLE), browser = await launch(), errors = new Set();
const page = await (await browser.newContext({ viewport: { width: 1000, height: 640 } })).newPage();
page.on('pageerror', (e) => errors.add(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.add(m.text().slice(0, 800)));
await page.goto(url);
await page.getByRole('button', { name: /^Gefecht/ }).click();
await page.locator('[aria-label=Wetter] [data-wert=klar]').click(); await page.locator('[aria-label=Tageszeit] [data-wert=mittag]').click();
await page.getByRole('button', { name: 'Gefecht starten' }).click();
await ready(page);
await page.addStyleTag({ content: '.hud, .hud * { visibility: hidden !important }' });
await page.evaluate(() => {
  const { game: g, renderer: r } = window.__gw, s = g.state, cx = s.map.size / 2, cz = s.map.size / 2; g.step = () => [];
  for (const id of [...s.entities.keys()]) s.entities.delete(id);
  [['panzer', -5, -3], ['schuetzen', 3, 2], ['schuetzen', -3, 4], ['laster', 6, -4]].forEach(([k, x, z]) => { const e = g.addUnit(k, 0, cx, cz); e.x = e.px = cx + x; e.z = e.pz = cz + z; });
  const c = r.camera; for (const [k, v] of [['x', cx], ['z', cz + 1], ['dist', 30]]) Object.defineProperty(c, k, { get: () => v, set() {}, configurable: true });
  window.__zone = null; const f = () => { s.fog.fill(2); const z = window.__zone; if (z) { s.time = Math.min(s.time + 1 / 12, z.stop); } s.tick++; requestAnimationFrame(f); }; f();
});
for (const p of wahl.length ? wahl : Object.keys(ALLE)) for (const [i, bis] of ALLE[p].entries()) {
  await page.evaluate(([p, vor, r, bis]) => {
    const s = window.__gw.game.state, t = s.time, z = { id: 7, power: p, side: 0, x: s.map.size / 2, z: s.map.size / 2, r, from: t + vor, until: t + vor + 14, stufe: 3, kurs: 0.9 };
    s.zones = [z]; window.__zone = { stop: t + bis };
  }, [p, VOR[p], R[p], bis]);
  await page.waitForFunction(() => window.__gw.game.state.time >= window.__zone.stop, null, { timeout: 60000 });
  await page.screenshot({ path: `e2e/shots/vorteil-${p}-${i}.png` });
}
console.log(errors.size ? 'FEHLER ' + [...errors].join('\n') : 'keine Fehler');
await browser.close(); process.exit(errors.size ? 1 : 0);
