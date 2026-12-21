// Rauchtest im echten Browser: Menü -> Gefecht, dann Kampagne -> Briefing -> Mission 1 -> Pause -> Speichern -> Laden, PC- und Handyformat, Bildschirmfotos in e2e/shots.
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
// nacheinander, damit langsame Rechner nicht an Zeitgrenzen scheitern
for (const [name, opts] of Object.entries(formats)) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `e2e/shots/${name}-menu.png` });
  const press = (name) => page.getByRole('button', { name }).first().click({ timeout: 60000 });
  const ready = () => page.waitForFunction(() => window.__gw?.game && document.querySelector('.hud .res') && !document.querySelector('.loading'), null, { timeout: 90000 });
  await press(/^Gefecht/);
  // Jedes Format spielt ein anderes Volk
  const nation = { pc: 'thalvor', handy: 'varnholt', quer: 'halmark' }[name];
  await page.locator(`[data-nation=${nation}]`).first().click();
  await press('Gefecht starten');
  await ready();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `e2e/shots/${name}-start.png` });
  const t = await page.evaluate((trains) => {
    const g = window.__gw.game, s = g.state;
    const mine = [...s.entities.values()].filter((e) => e.side === 0);
    const hq = mine.find((e) => e.kind === 'kommando');
    s.players[0].salt = 6000;
    const built = {};
    for (const kind of ['kraftwerk', 'kraftwerk', 'kaserne', 'fabrik', 'lage', 'turm']) {
      out: for (let r = 6; r < 22; r += 2) for (let a = 0; a < 6.28; a += 0.4) {
        const at = { x: hq.x + Math.cos(a) * r, z: hq.z + Math.sin(a) * r };
        if (g.canPlace(0, kind, at).ok) { built[kind] = g.command(0, { type: 'build', kind, at }).ok; break out; }
      }
      for (let i = 0; i < 20 * 21; i++) g.step(); // der Tech-Baum verlangt fertige Gebäude
    }
    const w = [...s.entities.values()].find((e) => e.side === 0 && e.kind === 'fabrik');
    s.players[0].salt = 6000;
    for (const k of trains.fabrik) g.command(0, { type: 'train', buildingId: w.id, kind: k });
    const b = [...s.entities.values()].find((e) => e.side === 0 && e.kind === 'kaserne');
    for (const k of trains.kaserne) g.command(0, { type: 'train', buildingId: b.id, kind: k });
    for (let i = 0; i < 20 * 70; i++) g.step();
    return { volk: s.factions.join(' gegen '), built, time: s.time, units: s.players[0].unitCount, stats: s.players[0].stats };
  }, { thalvor: { fabrik: ['gleiter', 'panzer', 'stoerer', 'gleiter', 'panzer'], kaserne: ['schuetzen', 'taucher', 'pioniere'] }, varnholt: { fabrik: ['moerser', 'panzer', 'bastion'], kaserne: ['schuetzen', 'sturm', 'pioniere', 'raketen'] }, halmark: { fabrik: ['panzer', 'haubitze', 'spaeher'], kaserne: ['schuetzen', 'scharf', 'pioniere', 'raketen'] } }[nation]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `e2e/shots/${name}-basis.png` });
  // Erste Fähigkeit über die Oberfläche auslösen, sobald sie bereit ist
  const power = await page.evaluate(() => { const g = window.__gw.game, me = g.state.players[0]; for (let i = 0; i < 20 * 120 && me.powers[0].ready > 0; i++) g.step(); me.salt = 5000; return me.powers[0].id; });
  await page.waitForTimeout(600);
  const pb = page.locator(`.power[data-power=${power}]`);
  await (opts.hasTouch ? pb.tap() : pb.click());
  await page.waitForTimeout(500);
  await page.screenshot({ path: `e2e/shots/${name}-faehigkeit.png` });
  if (await page.evaluate(() => !!window.__gw.ui.view.aim)) {
    if (opts.hasTouch) await page.getByRole('button', { name: 'Auslösen' }).tap(); else await page.mouse.click(opts.viewport.width / 2, opts.viewport.height / 3);
  }
  await page.waitForTimeout(500);
  const used = await page.evaluate(() => window.__gw.game.state.players[0].powers[0].ready > 0 && !window.__gw.ui.view.aim);
  await page.screenshot({ path: `e2e/shots/${name}-faehigkeit-laeuft.png` });
  console.log(name, JSON.stringify(t), used ? `${power} ausgelöst` : `FEHLT ${power} nicht ausgelöst`, errors.length ? errors : 'keine Fehler');
  if (errors.length || !used || t.units < 11 || !t.volk.startsWith(nation) || Object.keys(t.built).length !== 5) failed = true;

  // Kampagne: neu laden, damit der Weg vom Hauptmenü aus geprüft wird
  await page.reload();
  await press(/^Kampagne/);
  await page.screenshot({ path: `e2e/shots/${name}-kampagne.png` });
  await press(/^Zum Briefing/);
  if (await page.getByRole('button', { name: 'Zum ersten Briefing' }).count()) await press('Zum ersten Briefing');
  await page.screenshot({ path: `e2e/shots/${name}-briefing.png` });
  await press('Mission starten');
  await ready();
  const before = await page.evaluate(() => { const g = window.__gw.game; for (let i = 0; i < 20 * 20; i++) g.step(); return { mission: g.state.mission?.id, time: g.state.time }; });
  await press('Pause');
  await page.getByText('Speichern und laden').click();
  await page.locator('[data-slot="1"] .save').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `e2e/shots/${name}-gespeichert.png` });
  const saved = await page.locator('[data-slot="1"]').innerText();
  await page.evaluate(() => { window.__gw = null; });
  // „Laden“ fragt nach und vergisst die Frage nach drei Sekunden, darum beide Klicks ohne Pause
  await page.evaluate(() => { const b = document.querySelector('[data-slot="1"] .slot-b .btn:not(.save)'); b.click(); b.click(); });
  await ready();
  const after = await page.evaluate(() => ({ mission: window.__gw.game.state.mission?.id, time: window.__gw.game.state.time }));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `e2e/shots/${name}-geladen.png` });
  const same = !!before.mission && after.mission === before.mission && after.time >= before.time - 0.1 && after.time < before.time + 60;
  console.log(name, same ? 'Speichern und Laden in Ordnung' : 'FEHLT Speichern und Laden', JSON.stringify({ before, after, saved: saved.replace(/\s+/g, ' ') }), errors.length ? errors : '');
  if (!same || errors.length) failed = true;
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
