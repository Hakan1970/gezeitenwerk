// Nachtschau: feste Karte bei Nacht, eigene Wagen auf freiem Feld, echter Kriegsnebel. Zum Vergleich von Sicht und Scheinwerfern.
// Aufruf: URL=http://localhost:5190/ node e2e/nacht.mjs [Landschaft ...] [jahr=herbst] [wetter=klar] [handy] [ziel=e2e/shots]
import { mkdirSync } from 'node:fs';
import { launch, ready, url } from './helfer.mjs';

const ARTEN = ['paesse', 'pfanne', 'schlucht', 'oase', 'hochgebirge', 'revier', 'stadt'], args = process.argv.slice(2), wert = (n, sonst) => args.find((a) => a.startsWith(n + '='))?.slice(n.length + 1) ?? sonst;
const lande = ARTEN.filter((k) => args.includes(k)), jahr = wert('jahr', 'herbst'), wetter = wert('wetter', 'klar'), ziel = wert('ziel', 'e2e/shots'), handy = args.includes('handy');
mkdirSync(ziel, { recursive: true });
const browser = await launch(), fehler = new Set();
for (const land of lande.length ? lande : ['paesse']) {
  const page = await (await browser.newContext(handy ? { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1600, height: 900 } })).newPage();
  page.on('pageerror', (e) => fehler.add(String(e)));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && fehler.add(m.text().slice(0, 1500)));
  // Bilder nur auf Zuruf, wie in landschaft.mjs
  await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.__warte = []; window.requestAnimationFrame = (f) => (window.__halt ? (window.__warte.push(f), 0) : raf(f)); window.__bild = () => new Promise((ok) => raf((t) => { const l = window.__warte; window.__warte = []; for (const f of l) f(t); ok(); })); });
  await page.goto(url);
  await page.getByRole('button', { name: /^Gefecht/ }).click();
  await page.locator(`[data-map=${land}]`).first().click();
  for (const [l, v] of [['Tageszeit', 'nacht'], ['Jahreszeit', jahr], ['Wetter', wetter]]) await page.locator(`[aria-label=${l}] [data-wert=${v}]`).first().click();
  await page.locator('#kartennummer').fill('4711'); await page.locator('#kartennummer').blur();
  await page.getByRole('button', { name: 'Gefecht starten' }).click(); await ready(page);
  await page.waitForTimeout(2500); // Modelle laden nach
  const orte = await page.evaluate((sturm) => {
    const { game: g, renderer: r } = window.__gw, s = g.state, m = s.map; window.__halt = true; r.setQuality('hoch');
    const hq = [...s.entities.values()].find((e) => e.side === 0 && e.kind === 'kommando');
    // freies Feld auf halbem Weg zur Mitte; dorthin eine kleine Kolonne
    const frei = (x, z) => { let n = 0; for (let a = -5; a <= 5; a++) for (let b = -7; b <= 7; b++) n += m.blocked[(Math.floor(z / m.tile) + a) * m.n + Math.floor(x / m.tile) + b] ? 1 : 0; return n; };
    let best = 1e9, fx = 0, fz = 0;
    for (let z = 24; z < m.size - 24; z += 3) for (let x = 24; x < m.size - 24; x += 3) { const d = Math.hypot(x - hq.x, z - hq.z); if (d < 48 || d > 80) continue; const k = frei(x, z) * 10 + Math.abs(d - 56); if (k < best) { best = k; fx = x; fz = z; } }
    let i = 0; const ids = [];
    for (const kind of ['panzer', 'spaeher', 'geleit', 'laster', 'panzer']) { const u = g.placeUnit(kind, 0, fx + (i % 3) * 8 - 12, fz + Math.floor(i / 3) * 9 - 4); u.heading = u.pheading = 1.15 + i * 0.12; ids.push(u.id); i++; }
    if (sturm) Object.assign(s.umwelt, { staerke: 1 });
    for (let k = 0; k < 8; k++) g.step();
    return { basis: [hq.x + 4, hq.z, 52], feld: [fx, fz, 62], nah: [fx, fz, 28], ids };
  }, wetter !== 'klar');
  for (const b of ['basis', 'feld', 'nah']) {
    await page.evaluate(async ([x, z, d]) => {
      const c = window.__gw.renderer.camera; for (const [k, v] of [['x', x], ['z', z], ['dist', d]]) Object.defineProperty(c, k, { get: () => v, set() {}, configurable: true });
      for (let i = 0; i < 12; i++) await window.__bild();
    }, orte[b]);
    await page.screenshot({ path: `${ziel}/nacht-${land}-${jahr}${wetter === 'klar' ? '' : '-' + wetter}-${b}${handy ? '-handy' : ''}.jpg`, type: 'jpeg', quality: 92 });
    console.log(land, b, JSON.stringify(await page.evaluate(() => window.__gw.renderer.stats())));
  }
  await page.close();
}
console.log(fehler.size ? 'FEHLER ' + [...fehler].slice(0, 5).join('\n') : 'keine Fehler');
await browser.close(); process.exit(fehler.size ? 1 : 0);
