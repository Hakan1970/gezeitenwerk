// Rauchtest im echten Browser, je Format ein anderes Volk: Basis mit Baufahrzeug bauen, Bergung, Fähigkeit auslösen,
// dann die erste Mission der zugehörigen Kampagne starten, speichern und laden. Bildschirmfotos in e2e/shots.
// Aufruf: npm run build && npx vite preview --port 5190 & node e2e/play.mjs [Format ...]
import { mkdirSync } from 'node:fs';
import { erect, launch, ready, url } from './helfer.mjs';

mkdirSync('e2e/shots', { recursive: true });
const browser = await launch();
const formats = {
  pc: { viewport: { width: 1440, height: 900 } },
  handy: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
  quer: { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 },
};
const want = process.argv.slice(2);
let failed = false;
// nacheinander, damit langsame Rechner nicht an Zeitgrenzen scheitern
for (const [name, opts] of Object.entries(formats).filter(([n]) => !want.length || want.includes(n))) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `e2e/shots/${name}-menu.png` });
  const press = (label) => page.getByRole('button', { name: label }).first().click({ timeout: 60000 });
  await press(/^Gefecht/);
  const nation = { pc: 'thalvor', handy: 'varnholt', quer: 'halmark' }[name];
  await page.locator(`[data-nation=${nation}]`).first().click();
  // jedes Format spielt auf einem anderen Gelände
  const land = { pc: 'schlucht', handy: 'pfanne', quer: 'paesse' }[name];
  await page.locator(`[data-map=${land}]`).click();
  // klarer Himmel, damit die Bilder vergleichbar bleiben
  await page.locator('[aria-label=Wetter] [data-wert=klar]').click();
  await press('Gefecht starten');
  await ready(page);
  if (await page.evaluate(() => window.__gw.game.state.map.kind) !== land) { failed = true; console.log(`FEHLT ${name} falsches Gelände`); }
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `e2e/shots/${name}-start.png` });
  const built = await erect(page, ['kraftwerk', 'kraftwerk', 'kaserne', 'fabrik', 'lage', 'turm']);
  const t = await page.evaluate((trains) => {
    const g = window.__gw.game, s = g.state, find = (k) => [...s.entities.values()].find((e) => e.side === 0 && e.kind === k);
    s.players[0].salt = 6000;
    for (const [b, list] of Object.entries(trains)) for (const kind of list) g.command(0, { type: 'train', buildingId: find(b).id, kind });
    for (let i = 0; i < 20 * 70; i++) g.step();
    return { volk: s.factions.join(' gegen '), time: s.time, units: s.players[0].unitCount, stats: s.players[0].stats };
  }, { thalvor: { fabrik: ['geleit', 'panzer', 'stoerer', 'geleit', 'panzer'], kaserne: ['schuetzen', 'saboteure', 'pioniere'] }, varnholt: { fabrik: ['moerser', 'panzer', 'bastion'], kaserne: ['schuetzen', 'sturm', 'pioniere', 'raketen'] }, halmark: { fabrik: ['panzer', 'haubitze', 'spaeher'], kaserne: ['schuetzen', 'scharf', 'pioniere', 'raketen'] } }[nation]);
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `e2e/shots/${name}-basis.png` });
  if (nation === 'varnholt') {
    // Bergung: Wrack neben den Pionieren, Kontextbefehl darauf, das Salz kommt an
    const w = await page.evaluate(() => {
      const { game: g, renderer: r, ui } = window.__gw, s = g.state, p = [...s.entities.values()].find((e) => e.side === 0 && e.kind === 'pioniere');
      for (let a = 0; a < 6.3; a += 0.5) { const x = p.x + Math.cos(a) * 7, z = p.z + Math.sin(a) * 7; if ([...s.entities.values()].every((e) => Math.hypot(e.x - x, e.z - z) > e.radius + 2.5)) { s.wrecks.set(99001, { id: 99001, kind: 'panzer', side: 1, x, z, heading: 0.6, salt: 120, until: s.time + 90 }); break; } }
      r.camera.x = p.x; r.camera.z = p.z; s.players[0].salt = 1000; void ui;
      return { id: p.id, made: s.wrecks.has(99001) };
    });
    await page.waitForTimeout(900);
    const spot = (id) => page.evaluate((k) => { const { game: g, renderer: r } = window.__gw, e = k ? g.state.entities.get(k) : g.state.wrecks.get(99001); return r.worldToScreen(e.x, 0.8, e.z); }, id);
    let q = await spot(w.id); await page.touchscreen.tap(q.x, q.y); await page.waitForTimeout(400);
    q = await spot(null); await page.touchscreen.tap(q.x, q.y); await page.waitForTimeout(400);
    await page.screenshot({ path: `e2e/shots/${name}-bergung.png` });
    const got = await page.evaluate((id) => { const g = window.__gw.game, s = g.state, busy = s.entities.get(id).state; for (let i = 0; i < 20 * 40 && s.wrecks.has(99001); i++) g.step(); return { busy, gone: !s.wrecks.has(99001) }; }, w.id);
    await page.waitForTimeout(900);
    const note = await page.locator('.toasts').innerText();
    await page.screenshot({ path: `e2e/shots/${name}-geborgen.png` });
    const ok = got.busy === 'salvage' && got.gone && note.includes('geborgen');
    console.log(name, ok ? 'Bergung in Ordnung' : 'FEHLT Bergung', JSON.stringify({ ...got, note }));
    if (!ok) failed = true;
  }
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
  console.log(name, JSON.stringify({ ...t, built }), used ? `${power} ausgelöst` : `FEHLT ${power} nicht ausgelöst`, errors.length ? errors : 'keine Fehler');
  if (errors.length || !used || t.units < 11 || !t.volk.startsWith(nation) || Object.values(built).some((v) => !v)) failed = true;

  // Kampagne: neu laden, damit der Weg vom Hauptmenü aus geprüft wird
  await page.reload();
  await press(/^Kampagne/);
  await page.screenshot({ path: `e2e/shots/${name}-kampagne.png` });
  await page.getByRole('tab', { name: new RegExp({ thalvor: 'Thalvor', varnholt: 'Varnholt', halmark: 'Halmark' }[nation]) }).click();
  await press(/^Zum Briefing/);
  if (await page.getByRole('button', { name: 'Zum ersten Briefing' }).count()) await press('Zum ersten Briefing');
  await page.screenshot({ path: `e2e/shots/${name}-briefing.png` });
  await press('Mission starten');
  await ready(page);
  const before = await page.evaluate(() => { const g = window.__gw.game; for (let i = 0; i < 20 * 20; i++) g.step(); return { mission: g.state.mission?.id, side: g.state.factions[0], time: g.state.time }; });
  await press('Pause');
  await page.getByText('Speichern und laden').click();
  await page.locator('[data-slot="1"] .save').click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: `e2e/shots/${name}-gespeichert.png` });
  const saved = await page.locator('[data-slot="1"]').innerText();
  await page.evaluate(() => { window.__gw = null; });
  // „Laden“ fragt nach und vergisst die Frage nach drei Sekunden, darum beide Klicks ohne Pause
  await page.evaluate(() => { const b = document.querySelector('[data-slot="1"] .slot-b .btn:not(.save)'); b.click(); b.click(); });
  await ready(page);
  const after = await page.evaluate(() => ({ mission: window.__gw.game.state.mission?.id, time: window.__gw.game.state.time }));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `e2e/shots/${name}-geladen.png` });
  const same = !!before.mission && before.side === nation && after.mission === before.mission && after.time >= before.time - 0.1 && after.time < before.time + 60;
  console.log(name, same ? 'Speichern und Laden in Ordnung' : 'FEHLT Speichern und Laden', JSON.stringify({ before, after, saved: saved.replace(/\s+/g, ' ') }), errors.length ? errors : '');
  if (!same || errors.length) failed = true;
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
