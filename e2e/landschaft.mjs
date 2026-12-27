// Landschaftsschau: feste Karte, feste Blicke (Basis, Felsen, Rand, Übersicht) zum Vergleich vorher/nachher.
// Aufruf: URL=http://localhost:5190/ node e2e/landschaft.mjs [Landschaft ...] [zeit=abend] [jahr=sommer] [handy] [blick=fels,rand] [ziel=e2e/shots]
import { mkdirSync } from 'node:fs';
import { launch, ready, url } from './helfer.mjs';

const ARTEN = ['paesse', 'pfanne', 'schlucht', 'oase', 'hochgebirge', 'revier', 'stadt'], args = process.argv.slice(2), wert = (n, sonst) => args.find((a) => a.startsWith(n + '='))?.slice(n.length + 1) ?? sonst;
const lande = ARTEN.filter((k) => args.includes(k)), zeit = wert('zeit', 'mittag'), jahr = wert('jahr', 'sommer'), ziel = wert('ziel', 'e2e/shots'), blicke = wert('blick', 'basis,fels,rand,nah').split(','), handy = args.includes('handy');
mkdirSync(ziel, { recursive: true });
const browser = await launch(), fehler = new Set();
for (const land of lande.length ? lande : ['paesse']) {
  const page = await (await browser.newContext(handy ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1600, height: 900 } })).newPage();
  page.on('pageerror', (e) => fehler.add(String(e)));
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && fehler.add(m.text().slice(0, 1500)));
  // Bilder nur auf Zuruf: die Schleife des Spiels steht, sobald __halt gesetzt ist
  await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.__warte = []; window.requestAnimationFrame = (f) => (window.__halt ? (window.__warte.push(f), 0) : raf(f)); window.__bild = () => new Promise((ok) => raf((t) => { const l = window.__warte; window.__warte = []; for (const f of l) f(t); ok(); })); });
  await page.goto(url); 
  await page.getByRole('button', { name: /^Gefecht/ }).click();
  await page.locator(`[data-map=${land}]`).first().click();
  for (const [l, v] of [['Tageszeit', zeit], ['Jahreszeit', jahr], ['Wetter', 'klar']]) await page.locator(`[aria-label=${l}] [data-wert=${v}]`).first().click();
  await page.locator('#kartennummer').fill('4711'); await page.locator('#kartennummer').blur();
  await page.getByRole('button', { name: 'Gefecht starten' }).click(); await ready(page);
  await page.waitForTimeout(2500); // Modelle laden nach
  await page.addStyleTag({ content: '.hud, .hud * { visibility: hidden !important }' });
  const orte = await page.evaluate(() => {
    const { game: g, renderer: r } = window.__gw, s = g.state, m = s.map; g.step = () => []; s.fog.fill(2); window.__halt = true;
    r.setQuality('hoch');
    const hq = [...s.entities.values()].find((e) => e.side === 0 && e.kind === 'kommando');
    let best = -1, fx = 0, fz = 0; const R = 7;
    for (let z = 14; z < m.n - 14; z += 2) for (let x = 12; x < m.n - 12; x += 2) { let c = 0; for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) c += m.blocked[(z + a) * m.n + x + b]; c = Math.min(c, R * R * 2.2) - Math.hypot(x - m.n / 2, z - m.n / 2) * 0.4; if (c > best) { best = c; fx = x * m.tile; fz = z * m.tile; } }
    // eine kleine Kolonne als Maßstab
    const trupp = [...s.entities.values()].filter((e) => e.side === 0 && !e.isBuilding);
    return { basis: [hq.x + 4, hq.z - 6, 46], fels: [fx, fz, 48], nah: [fx + 3, fz + 5, 26], rand: [m.size * 0.4, 9, 50], dicht: [fx, fz, 17], wald: [m.size * 0.4 - 14, 2, 30], ecke: [m.size - 12, 14, 56], see: m.water[0] ? [m.water[0].x, m.water[0].z + 6, 44] : [m.size / 2, m.size / 2, 50], ort: m.houses[0] ? [m.houses[0].x, m.houses[0].z + 4, 46] : [m.size / 2, m.size / 2, 50], weit: [m.size / 2, m.size / 2, 74], trupp: trupp.length };
  });
  for (const b of blicke) {
    await page.evaluate(async ([x, z, d]) => {
      const c = window.__gw.renderer.camera; for (const [k, v] of [['x', x], ['z', z], ['dist', d]]) Object.defineProperty(c, k, { get: () => v, set() {}, configurable: true });
      for (let i = 0; i < 12; i++) { window.__gw.game.state.fog.fill(2); window.__gw.game.state.tick += 4; await window.__bild(); }
    }, orte[b]);
    // CDP-Bild wartet auf rAF; darum läuft die Schleife währenddessen kurz weiter
    await page.screenshot({ path: `${ziel}/${land}-${jahr}-${zeit}-${b}${handy ? '-handy' : ''}.jpg`, type: 'jpeg', quality: 92 });
    console.log(land, b, JSON.stringify(await page.evaluate(() => window.__gw.renderer.stats())));
  }
  await page.close();
}
console.log(fehler.size ? 'FEHLER ' + [...fehler].slice(0, 5).join('\n') : 'keine Fehler');
await browser.close(); process.exit(fehler.size ? 1 : 0);
