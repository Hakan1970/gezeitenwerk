// Neue Landschaften über das Gefechtsmenü starten, abwechselnd am PC und am Handy: Landschaft, Tageszeit, Jahreszeit und
// Wetter müssen ankommen, der Sturm zieht auf, ein Rohstoffpunkt wird eingenommen, ein Trupp besetzt ein Haus, und
// Speichern und Laden ergibt dieselbe Partie. Bilder in e2e/shots.
// Aufruf: URL=http://localhost:5190/ node e2e/karten.mjs [Landschaft ...]
import { mkdirSync } from 'node:fs';
import { launch, ready, url } from './helfer.mjs';

mkdirSync('e2e/shots', { recursive: true });
const PC = { viewport: { width: 1440, height: 900 } }, touch = { hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const PLAN = {
  oase: { opts: PC, zeit: 'mittag', jahr: 'sommer', wetter: 'sandsturm', art: 'wasser' },
  hochgebirge: { opts: { viewport: { width: 390, height: 844 }, ...touch }, zeit: 'morgen', jahr: 'winter', wetter: 'schneesturm', art: 'kohle' },
  revier: { opts: { viewport: { width: 844, height: 390 }, ...touch }, zeit: 'abend', jahr: 'herbst', wetter: 'nebel', art: 'erz' },
  stadt: { opts: { viewport: { width: 360, height: 740 }, ...touch }, zeit: 'nacht', jahr: 'fruehling', wetter: 'nebel', art: 'fracht' },
};
const want = process.argv.slice(2);
const browser = await launch();
let failed = 0;
for (const [land, p] of Object.entries(PLAN).filter(([n]) => !want.length || want.includes(n))) {
  const ctx = await browser.newContext(p.opts), page = await ctx.newPage(), finger = !!p.opts.hasTouch;
  const say = (ok, name, info = '') => { console.log(ok ? 'ok   ' : 'FEHLT', land, name, info); if (!ok) failed++; };
  const shot = (name) => page.screenshot({ path: `e2e/shots/karte-${land}-${name}.png`, timeout: 120000 });
  const press = (l) => (finger ? l.first().tap({ timeout: 60000 }) : l.first().click({ timeout: 60000 }));
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  await press(page.getByRole('button', { name: /^Gefecht/ }));

  // Alles würfeln zeigt feste Werte
  await press(page.locator('[data-alles]'));
  const rolled = await page.locator('.said').innerText(), set = await page.locator('.sky-w [aria-checked=true]').evaluateAll((l) => l.map((e) => e.dataset.wert));
  say(rolled.startsWith('Gewürfelt:') && set.length === 3 && !set.includes('zufall'), 'Alles würfeln', rolled);

  await press(page.locator(`[data-map=${land}]`));
  const pick = (label, v) => press(page.locator(`[aria-label=${label}] [data-wert=${v}]`));
  await pick('Tageszeit', p.zeit); await pick('Jahreszeit', p.jahr); await pick('Wetter', p.wetter);
  await page.waitForTimeout(300);
  const fits = await page.evaluate(() => {
    const b = document.querySelector('.scr-b');
    return { breit: b.scrollWidth <= b.clientWidth, knapp: [...document.querySelectorAll('.sk-m button')].filter((e) => Math.min(e.offsetWidth, e.offsetHeight) < 44 || e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent), text: document.querySelector('.good').textContent };
  });
  say(fits.breit && !fits.knapp.length, 'Menü passt', JSON.stringify(fits));
  say(fits.text.includes('beide Seiten gleich'), 'Rohstoff erklärt', fits.text);
  await page.locator('.sk-m').evaluate((e) => e.scrollIntoView()); await shot('menue');
  await page.locator('.prev').evaluate((e) => e.scrollIntoView()); await page.waitForTimeout(200); await shot('vorschau');
  await press(page.getByRole('button', { name: 'Gefecht starten' }));
  await ready(page);
  const s0 = await page.evaluate(() => { const s = window.__gw.game.state; return { kind: s.map.kind, ...s.umwelt, points: s.points.length, arts: [...new Set(s.points.map((x) => x.art))], houses: s.houses.size, water: s.map.water.length, roads: s.map.roads.length, fogOwners: s.points.map((x) => x.side) }; });
  say(s0.kind === land && s0.tageszeit === p.zeit && s0.jahreszeit === p.jahr && s0.wetter === p.wetter, 'Landschaft und Umwelt', JSON.stringify(s0));
  say(s0.points > 0 && s0.arts.join() === p.art, 'Rohstoffpunkte', `${s0.points} mal ${s0.arts}`);
  await page.waitForTimeout(1500); await shot('start');

  // Ein Trupp nimmt den nächsten Punkt ein
  const got = await page.evaluate(() => {
    const { game: g, renderer: r } = window.__gw, s = g.state, own = () => [...s.entities.values()].filter((e) => e.side === 0), hq = own().find((e) => e.kind === 'kommando') ?? own()[0];
    const far = (a) => Math.hypot(a.x - hq.x, a.z - hq.z), pt = [...s.points].sort((a, b) => far(a) - far(b))[0];
    const team = own().filter((e) => !e.isBuilding && !['laster', 'bauwagen'].includes(e.kind)).map((e) => e.id);
    const ok = g.command(0, { type: 'move', ids: team, to: { x: pt.x, z: pt.z } });
    for (let i = 0; i < 20 * 120 && pt.side !== 0; i++) g.step();
    r.camera.x = pt.x; r.camera.z = pt.z;
    return { ok, team: team.length, side: pt.side, time: s.time };
  });
  say(got.side === 0, 'Punkt eingenommen', JSON.stringify(got));
  // Text gleich beim Erscheinen mitnehmen, denn auf langsamen Rechnern ist die Meldung sonst schon wieder weg
  const note = await page.waitForFunction(() => { const t = document.querySelector('.toasts').textContent; return t.includes('Eingenommen') && t; }, null, { timeout: 30000 }).then((v) => v.jsonValue(), () => '');
  await page.waitForTimeout(400);
  const chip = await page.locator('.umw').innerText();
  say(chip.includes(`1/${s0.points}`) && note.includes('Eingenommen'), 'Anzeige und Meldung', JSON.stringify({ chip, note }));
  await shot('punkt');

  // Sturm auf dem Höhepunkt
  const storm = await page.evaluate(() => { const g = window.__gw.game, u = g.state.umwelt; g.drainEvents(); let i = 0; for (; i < 20 * 600 && u.staerke < 0.99; i++) g.step(); return { staerke: u.staerke, sicht: u.sicht, time: g.state.time }; });
  say(storm.staerke >= 0.99 && storm.sicht < 1, 'Wetter auf vollem Stand', JSON.stringify(storm));
  await page.waitForTimeout(1200);
  say((await page.locator('.toasts').innerText()).includes('Alle sehen weniger weit'), 'Wettermeldung');
  say(await page.locator('.um.an .um-s').count() === 1, 'Wetterzeichen leuchtet');
  await shot('sturm');

  // Speichern und Laden: dieselbe Umwelt, der Stand nennt die Landschaft
  await press(page.getByRole('button', { name: 'Pause' }));
  await press(page.getByText('Speichern und laden'));
  await press(page.locator('[data-slot="1"] .save')); await page.waitForTimeout(300);
  const title = await page.locator('[data-slot="1"]').innerText();
  await page.evaluate(() => { window.__gw = null; const b = document.querySelector('[data-slot="1"] .slot-b .btn:not(.save)'); b.click(); b.click(); });
  await ready(page);
  const s1 = await page.evaluate(() => { const s = window.__gw.game.state; return { kind: s.map.kind, t: s.umwelt.tageszeit, j: s.umwelt.jahreszeit, w: s.umwelt.wetter }; });
  say(s1.kind === land && s1.t === p.zeit && s1.j === p.jahr && s1.w === p.wetter && /Oase|Hochgebirge|revier|Handelsstadt/.test(title), 'Speichern und Laden', JSON.stringify(s1) + title.replace(/\s+/g, ' '));

  // Zuletzt, denn der geschenkte Trupp steht in keinem Spielstand. Haus antippen: ein Trupp zieht ein, das Haus hat Aussteigen, aber keinen Abriss
  if (s0.houses) {
    const spot = await page.evaluate(() => {
      const { game: g, renderer: r } = window.__gw, s = g.state, m = s.map, hq = [...s.entities.values()].find((e) => e.side === 0);
      const u = g.addUnit('schuetzen', 0, hq.x + 9, hq.z - 9); u.hp = u.maxHp = 5000; // hält den Weg durch
      const h = [...s.houses.values()].filter((x) => !x.ruine && x.side === null).sort((a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z))[0];
      g.command(0, { type: 'move', ids: [u.id], to: { x: h.x, z: h.z + h.d / 2 + 6 } });
      const seen = () => s.fog[Math.floor(h.z / m.tile) * m.n + Math.floor(h.x / m.tile)] > 0;
      for (let i = 0; i < 20 * 120 && (!seen() || u.state === 'move'); i++) g.step();
      r.camera.x = u.x; r.camera.z = u.z;
      return { u: u.id, h: h.id };
    });
    if (!spot) say(false, 'Trupp für das Haus');
    else {
      const at = (id, haus) => page.evaluate(([k, b]) => { const { game: g, renderer: r } = window.__gw, e = b ? g.state.houses.get(k) : g.state.entities.get(k); return r.worldToScreen(e.x, 1, e.z); }, [id, haus]);
      const look = (id, haus) => page.evaluate(([k, b]) => { const { game: g, renderer: r } = window.__gw, e = b ? g.state.houses.get(k) : g.state.entities.get(k); r.camera.x = e.x; r.camera.z = e.z + 3; }, [id, haus]);
      await look(spot.u); await page.waitForTimeout(900);
      let q = await at(spot.u); await (finger ? page.touchscreen.tap(q.x, q.y) : page.mouse.click(q.x, q.y)); await page.waitForTimeout(400);
      const chosen = await page.evaluate((id) => window.__gw.ui.view.selected.has(id), spot.u);
      await look(spot.h, true); await page.waitForTimeout(700);
      q = await at(spot.h, true); await (finger ? page.touchscreen.tap(q.x, q.y) : page.mouse.click(q.x, q.y, { button: 'right' })); await page.waitForTimeout(300);
      const going = await page.evaluate((id) => window.__gw.game.state.entities.get(id)?.state ?? 'drin', spot.u);
      const inside = await page.evaluate((id) => { const g = window.__gw.game; for (let i = 0; i < 20 * 40 && !g.state.entities.has(id); i++) g.step(); return { side: g.state.houses.get(id).side, aboard: g.state.entities.get(id)?.aboard }; }, spot.h);
      say(chosen && ['enter', 'drin'].includes(going) && inside.side === 0, 'Haus besetzt', JSON.stringify({ chosen, going, ...inside }));
      await look(spot.h, true); await page.waitForTimeout(700);
      q = await at(spot.h, true); await (finger ? page.touchscreen.tap(q.x, q.y) : page.mouse.click(q.x, q.y)); await page.waitForTimeout(500);
      const sel = await page.locator('.sel').innerText();
      say(/Wohnhaus/.test(sel) && /Aussteigen/.test(sel) && !/Abriss|Reparatur/.test(sel), 'Auswahl des Hauses', sel.replace(/\s+/g, ' '));
      await shot('haus');
      await press(page.locator('.sel button', { hasText: 'Aussteigen' })); await page.waitForTimeout(500);
      say(await page.evaluate((x) => { const s = window.__gw.game.state; return s.houses.get(x.h).side === null && s.entities.has(x.u); }, spot), 'Aussteigen');
    }
  }
  say(!errors.length, 'ohne Fehler', errors.map((e) => e.slice(0, 260).replace(/\s+/g, ' ')).slice(0, 4).join(' | '));
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} Mängel` : 'Alles in Ordnung');
process.exit(failed ? 1 : 0);
