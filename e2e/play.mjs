// Rauchtest im echten Browser: Menü -> Partie, PC- und Handyformat, Bildschirmfotos in e2e/shots.
// Aufruf: npm run build && npx vite preview --port 5190 & node e2e/play.mjs
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = (process.env.URL ?? 'http://localhost:5190/') + '#debug';
mkdirSync('e2e/shots', { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const formats = {
  pc: { viewport: { width: 1440, height: 900 } },
  handy: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  quer: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
};
let failed = false;
await Promise.all(Object.entries(formats).map(async ([name, opts]) => {
  const page = await (await browser.newContext(opts)).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `e2e/shots/${name}-menu.png` });
  await page.getByRole('button', { name: /spielen/i }).first().click();
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `e2e/shots/${name}-start.png` });
  const t = await page.evaluate(() => {
    const g = window.__gw.game, s = g.state;
    const mine = [...s.entities.values()].filter((e) => e.side === 0);
    const hq = mine.find((e) => e.kind === 'kommando');
    s.players[0].salt = 6000;
    const built = {};
    for (const kind of ['kraftwerk', 'kraftwerk', 'fabrik', 'turm']) {
      out: for (let r = 6; r < 22; r += 2) for (let a = 0; a < 6.28; a += 0.4) {
        const at = { x: hq.x + Math.cos(a) * r, z: hq.z + Math.sin(a) * r };
        if (g.canPlace(0, kind, at).ok) { built[kind] = g.command(0, { type: 'build', kind, at }).ok; break out; }
      }
    }
    for (let i = 0; i < 20 * 30; i++) g.step();
    const w = [...s.entities.values()].find((e) => e.side === 0 && e.kind === 'fabrik');
    for (const k of ['panzer', 'haubitze', 'spaeher', 'panzer', 'spaeher']) g.command(0, { type: 'train', buildingId: w.id, kind: k });
    for (let i = 0; i < 20 * 48; i++) g.step();
    return { built, time: s.time, tide: s.tide, units: s.players[0].unitCount, stats: s.players[0].stats };
  });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `e2e/shots/${name}-basis.png` });
  console.log(name, JSON.stringify(t), errors.length ? errors : 'keine Fehler');
  if (errors.length || t.units < 6) failed = true;
}));
await browser.close();
process.exit(failed ? 1 : 0);
