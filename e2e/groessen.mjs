// Größenvergleich: eine dicht gebaute Basis mit Fahrzeugen, Trupps und Fliegern je Volk, dazu Wohnhäuser. Immer dieselbe Aufstellung, für Vorher-Nachher-Bilder.
// Aufruf: URL=http://localhost:5190/ node e2e/groessen.mjs [name] [halmark|varnholt|thalvor] [stadt] [handy] ... Bilder in e2e/shots
import { mkdirSync } from 'node:fs';
import { launch, ready, url } from './helfer.mjs';

mkdirSync('e2e/shots', { recursive: true });
const args = process.argv.slice(2), VOLK = ['halmark', 'varnholt', 'thalvor'], handy = args.includes('handy'), stadt = args.includes('stadt');
const name = args.find((a) => ![...VOLK, 'handy', 'stadt'].includes(a)) ?? 'groessen', zeig = VOLK.filter((v) => args.includes(v));
const browser = await launch(), errors = new Set();
const page = await (await browser.newContext(handy ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1600, height: 900 } })).newPage();
page.on('pageerror', (e) => errors.add(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.add(m.text().slice(0, 1500)));
await page.goto(url);
await page.getByRole('button', { name: /^Gefecht/ }).click();
await page.locator('[aria-label=Wetter] [data-wert=klar]').click(); await page.locator('[aria-label=Tageszeit] [data-wert=mittag]').click();
await page.locator('#kartennummer').fill('4711');
if (stadt) await page.locator('[data-map=stadt]').click();
await page.getByRole('button', { name: 'Gefecht starten' }).click();
await ready(page);
await page.addStyleTag({ content: '.hud, .hud * { visibility: hidden !important }' });
await page.evaluate(() => { window.__gw.game.step = () => []; });
for (const volk of zeig.length ? zeig : ['halmark']) {
  const mitte = await page.evaluate(([volk, stadt]) => {
    const { game: g } = window.__gw, s = g.state, haus = [...s.entities.values()].filter((e) => e.kind === 'haus');
    for (const [id, e] of s.entities) if (e.kind !== 'haus') s.entities.delete(id);
    let cx = s.map.size / 2, cz = s.map.size / 2;
    if (stadt && haus.length) { const h = haus.sort((a, b) => Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz))[0]; cx = h.x + 6; cz = h.z + 2; }
    const bau = (k, x, z) => { const e = g.placeBuilding(k, 0, { x: cx, z: cz }); e.tracht = volk; e.x = e.px = cx + x; e.z = e.pz = cz + z; e.progress = 1; e.dir = 0; };
    const da = (k, x, z, w = 0.4, alt = 0) => { const e = g.addUnit(k, 0, cx, cz); e.tracht = volk; e.x = e.px = cx + x; e.z = e.pz = cz + z; e.heading = e.pheading = e.aim = w; e.alt = alt; };
    if (!stadt) { // Gebäude im kleinsten erlaubten Abstand: eine Kachel frei
      bau('kommando', -13, -9); bau('kaserne', -5, -11); bau('kraftwerk', 1, -11); bau('salzwerk', 8, -10); bau('fabrik', 16, -10); bau('lage', -5, -5); bau('turm', 1, -5);
    }
    da('panzer', -8, 3); da('panzer', -4, 3); da('laster', 0, 3); da('lkw', 4, 3); da('bauwagen', 8, 3); da('flak', 12, 3); da('werkstatt', 16, 3);
    da('schuetzen', -9, 7.5); da('raketen', -5.5, 7.5); da('pioniere', -2, 7.5); da('elite', 1.5, 7.5); da('heli', 7, 8, 0.4, 1); da('schuetzen', -5, -1.4); da('schuetzen', 10, -5.4);
    return [cx, cz];
  }, [volk, stadt]);
  for (const [n, dz, dist] of [['nah', 1, 24], ['spiel', -1, 40]]) {
    await page.evaluate(([cx, cz, dist]) => {
      window.__halt = [cx, cz, dist]; if (window.__an) return; window.__an = true; const c = window.__gw.renderer.camera;
      ['x', 'z', 'dist'].forEach((k, i) => Object.defineProperty(c, k, { get: () => window.__halt[i], set() {}, configurable: true }));
      const f = () => { window.__gw.game.state.fog.fill(2); window.__gw.game.state.tick++; requestAnimationFrame(f); }; f();
    }, [mitte[0], mitte[1] + dz, dist]);
    await page.waitForTimeout(2500);
    await page.waitForFunction(() => window.__gw.renderer.stats().laedt === 0, null, { timeout: 120000, polling: 500 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `e2e/shots/${name}-${volk}${stadt ? '-stadt' : ''}${handy ? '-handy' : ''}-${n}.png` });
  }
}
console.log(errors.size ? 'FEHLER ' + [...errors].slice(0, 5).join('\n') : 'keine Fehler');
await browser.close(); process.exit(errors.size ? 1 : 0);
