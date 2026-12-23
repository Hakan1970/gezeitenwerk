// Checkpoints im echten Browser: Mission spielen, bis einer entsteht, verlieren, ab dem Checkpoint weiterspielen,
// danach Pause, Lagekarte und Briefing. Bildschirmfotos in e2e/shots.
// Aufruf: npm run build && npx vite preview --port 5190 & node e2e/checkpoints.mjs [Format ...]
import { mkdirSync } from 'node:fs';
import { launch, ready, url } from './helfer.mjs';

mkdirSync('e2e/shots', { recursive: true });
const formats = {
  pc: { viewport: { width: 1440, height: 900 } },
  handy: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
  quer: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true },
};
const want = process.argv.slice(2), browser = await launch();
let failed = false;
for (const [name, opts] of Object.entries(formats).filter(([n]) => !want.length || want.includes(n))) {
  const page = await (await browser.newContext(opts)).newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const press = (label) => page.getByRole('button', { name: label }).first().click({ timeout: 60000 });
  const shot = (n) => page.screenshot({ path: `e2e/shots/${name}-checkpoint-${n}.png` });
  const pruefe = (was, ok, mehr = '') => { console.log(name, ok ? 'in Ordnung:' : 'FEHLT', was, mehr); if (!ok) failed = true; };
  const uhr = () => page.evaluate(() => window.__gw.game.state.mission.uhr);
  await page.goto(url);
  await press(/^Kampagne/);
  await press(/^Zum Briefing/);
  if (await page.getByRole('button', { name: 'Zum ersten Briefing' }).count()) await press('Zum ersten Briefing');
  await press('Mission starten');
  await ready(page);
  // Kein Ziel erfüllen: nach vier Minuten kommt ein Zwischenstand, einmal in der Luft und einmal später
  const vor = (s) => page.evaluate((n) => { const g = window.__gw.game; if (g.state.mission.szene) g.command(0, { type: 'weiter' }); for (let i = 0; i < 20 * n && g.state.winner === null; i++) g.step(); }, s);
  await vor(245);
  await page.waitForFunction(() => document.querySelector('.toasts')?.textContent.includes('Checkpoint gesichert'), null, { timeout: 60000 });
  await shot('meldung');
  await vor(245);
  await page.waitForFunction(() => Object.keys(localStorage).some((k) => k.startsWith('gezeitenwerk.checkpoint.') && JSON.parse(localStorage[k]).punkte.length === 2), null, { timeout: 60000 });
  const punkte = await page.evaluate(() => JSON.parse(localStorage[Object.keys(localStorage).find((k) => k.startsWith('gezeitenwerk.checkpoint.'))]).punkte);
  await page.evaluate(() => { const g = window.__gw.game; g.end(1); });
  await page.getByRole('dialog', { name: 'Mission gescheitert' }).waitFor({ timeout: 60000 });
  await page.waitForTimeout(500);
  await shot('niederlage');
  await page.evaluate(() => { window.__gw = null; });
  await press('Ab Checkpoint weiter');
  await ready(page);
  const da = await uhr();
  pruefe('nach der Niederlage weiter', da >= punkte[1].uhr - 0.1 && da < punkte[1].uhr + 30, `${punkte[1].uhr} -> ${da}`);

  await press('Pause');
  await page.getByText('Checkpoints', { exact: true }).click();
  await page.waitForTimeout(300);
  await shot('pause');
  await page.evaluate(() => { window.__gw = null; const b = [...document.querySelectorAll('.pause .cps button')].at(-1); b.click(); b.click(); });
  await ready(page);
  const frueher = await uhr();
  pruefe('aus der Pause zum früheren Punkt', frueher >= punkte[0].uhr - 0.1 && frueher < punkte[0].uhr + 30, `${punkte[0].uhr} -> ${frueher}`);

  await press('Pause');
  await press('Sichern und beenden');
  await page.locator('.cp-k').first().waitFor();
  await page.locator('.mis.on').scrollIntoViewIfNeeded();
  await shot('karte');
  await press(/^Zum Briefing/);
  await page.locator('.briefing .cp-k').waitFor();
  await shot('briefing');
  const breit = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  pruefe('nichts ragt seitlich heraus', !breit);
  await page.evaluate(() => { window.__gw = null; });
  await press('Ab Checkpoint weiter');
  await ready(page);
  await page.evaluate(() => { window.__gw.game.end(0); });
  await page.getByRole('dialog', { name: 'Mission geschafft' }).waitFor({ timeout: 60000 });
  pruefe('Sieg räumt die Checkpoints weg', await page.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('gezeitenwerk.checkpoint.'))));
  if (errors.length) { failed = true; console.log(name, errors); }
  await page.context().close();
}
await browser.close();
process.exit(failed ? 1 : 0);
