// Umgebungsklänge auf den echten Landschaften: Partie über das Menü starten, Rohstoffpunkt einnehmen, das Wetter der Partie aufziehen lassen.
// node e2e/umgebung-karten.mjs [Landschaft ...]
import { launch, ready, url } from './helfer.mjs';
import { hoerbar, lauschen } from './lauscher.mjs';

// klar/punkt/sturm: Dauerklänge, die in der Basis, am eigenen Rohstoffpunkt und auf dem Höhepunkt des Wetters laufen müssen; nie: dürfen es im Sturm nicht
const PLAN = {
  oase: { zeit: 'mittag', jahr: 'sommer', wetter: 'sandsturm', klar: ['wueste', 'palmen', 'zikaden', 'front'], punkt: ['zikaden', 'bach'], sturm: ['sandwind', 'sand'], nie: ['wueste', 'palmen', 'zikaden'] },
  hochgebirge: { zeit: 'nacht', jahr: 'winter', wetter: 'schneesturm', klar: ['schneewind', 'front'], punkt: ['schneewind', 'foerder'], sturm: ['schneesturm', 'pfeifen'], nie: ['schneewind', 'grillen', 'voegel'] },
  revier: { zeit: 'abend', jahr: 'herbst', wetter: 'nebel', klar: ['werk', 'hochebene', 'front'], punkt: ['werk', 'foerder'], sturm: ['werk', 'nebel'], nie: ['voegel'] },
  stadt: { zeit: 'nacht', jahr: 'sommer', wetter: 'nebel', klar: ['stadt', 'grillen', 'front'], punkt: ['stadt', 'grillen'], sturm: ['stadt', 'nebel'], nie: ['grillen'] },
};
const want = process.argv.slice(2), browser = await launch();
let fehler = 0;
for (const [land, p] of Object.entries(PLAN).filter(([n]) => !want.length || want.includes(n))) {
  const page = await (await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true })).newPage(), errors = [];
  const say = (ok, name, info = '') => { console.log(ok ? 'ok   ' : 'FEHLT', land, name, info); if (!ok) fehler++; };
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => (m.type() === 'error' || /Umgebung/.test(m.text())) && errors.push(m.text()));
  await lauschen(page); await page.goto(url);
  await page.getByRole('button', { name: /^Gefecht/ }).tap();
  await page.locator(`[data-map=${land}]`).first().tap();
  for (const [l, v] of [['Tageszeit', p.zeit], ['Jahreszeit', p.jahr], ['Wetter', p.wetter]]) await page.locator(`[aria-label=${l}] [data-wert=${v}]`).first().tap();
  await page.getByRole('button', { name: 'Gefecht starten' }).tap(); await ready(page);
  /** wartet, bis alle verlangten Klänge laufen, dann noch kurz, bis die Pegel stehen */
  const hoere = async (soll, name, nie = []) => {
    let da = {}; for (let i = 0; i < 40; i++) { da = await hoerbar(page); if (soll.every((n) => da[n])) break; await page.waitForTimeout(250); }
    await page.waitForTimeout(3500); da = await hoerbar(page);
    say(soll.every((n) => da[n]) && nie.every((n) => !da[n]), name, JSON.stringify(da)); return da;
  };
  const ort = await page.evaluate(() => { const s = window.__gw.game.state; return `${s.map.kind} ${s.umwelt.tageszeit} ${s.umwelt.jahreszeit} ${s.umwelt.wetter}`; });
  say(ort === `${land} ${p.zeit} ${p.jahr} ${p.wetter}`, 'Partie wie gewählt', ort);
  const klar = await hoere(p.klar, 'klarer Himmel, Basis');
  const side = await page.evaluate(() => {
    const { game: g, renderer: r } = window.__gw, s = g.state, own = [...s.entities.values()].filter((e) => e.side === 0), hq = own.find((e) => e.kind === 'kommando') ?? own[0];
    const pt = [...s.points].sort((a, b) => Math.hypot(a.x - hq.x, a.z - hq.z) - Math.hypot(b.x - hq.x, b.z - hq.z))[0];
    g.command(0, { type: 'move', ids: own.filter((e) => !e.isBuilding && !['laster', 'bauwagen'].includes(e.kind)).map((e) => e.id), to: { x: pt.x, z: pt.z } });
    for (let i = 0; i < 20 * 80 && pt.side !== 0; i++) g.step();
    r.camera.x = pt.x; r.camera.z = pt.z; return pt.side;
  });
  say(side === 0, 'Punkt eingenommen'); await hoere(p.punkt, 'am Rohstoffpunkt');
  // bis kurz vor den Sturm rechnen, dann das Aufziehen in Echtzeit hören
  const vor = await page.evaluate(() => { const g = window.__gw.game, u = g.state.umwelt; g.drainEvents(); for (let i = 0; i < 20 * 600 && u.staerke === 0; i++) { g.drainEvents(); g.step(); } return { rufe: window.__umg.rufe, t: g.state.time }; });
  await page.waitForTimeout(1500);
  if (p.wetter !== 'nebel') say(await page.evaluate((n) => window.__umg.rufe > n, vor.rufe), 'Bö beim Aufziehen', `nach ${Math.round(vor.t)} s Spielzeit`);
  await page.evaluate(() => { const g = window.__gw.game, u = g.state.umwelt; for (let i = 0; i < 20 * 60 && u.staerke < 0.99; i++) g.step(); });
  const sturm = await hoere(p.sturm, 'Wetter auf dem Höhepunkt', p.nie);
  if (land === 'hochgebirge') say(sturm.schneesturm > klar.schneewind * 2, 'Bergwind wird zum Sturm');
  const hz = await page.evaluate(() => { const f = window.__umg.filter.filter((x) => x.type === 'lowpass' && Math.abs(x.Q.value - 0.3) < 1e-3); return f.length === 1 ? Math.round(f[0].frequency.value) : -1; });
  say(p.wetter === 'nebel' ? hz > 2000 && hz < 4000 : hz > 7000 && hz < 12000, 'Ferne gedämpft', `${hz} Hz`);
  const rest = await page.evaluate(() => { const g = window.__gw.game, u = g.state.umwelt; for (let i = 0; i < 20 * 120 && u.staerke > 0; i++) g.step(); return u.staerke; });
  if (rest === 0) await hoere(p.klar, 'Wetter abgezogen', p.sturm.filter((n) => !p.klar.includes(n)));
  else say(false, 'Wetter abgezogen');
  say(!errors.length, 'keine Fehler', errors.join(' | ')); await page.close();
}
await browser.close(); process.exit(fehler ? 1 : 0);
