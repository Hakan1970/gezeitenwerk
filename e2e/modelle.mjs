// Modellschau: alle Einheiten und Gebäude je Volk in Reihen, in Ruhe, in Fahrt, im Gefecht, als Baustelle und als Wrack.
// Aufruf: URL=http://localhost:5190/ node e2e/modelle.mjs [halmark|varnholt|thalvor] [ruhe|fahrt|kampf|bau|wrack] ... Bilder in e2e/shots
import { mkdirSync } from 'node:fs';
import { launch, ready, url } from './helfer.mjs';

mkdirSync('e2e/shots', { recursive: true });
const args = process.argv.slice(2), handy = args.includes('handy');
const VOLK = ['halmark', 'varnholt', 'thalvor'].filter((v) => !args.some((a) => ['halmark', 'varnholt', 'thalvor'].includes(a)) || args.includes(v));
const LAGE = ['ruhe', 'fahrt', 'kampf', 'bau', 'wrack', 'platz', 'mann'].filter((v) => args.includes(v));
const EIN = { halmark: ['rollbunker', 'lanze', 'habicht', 'panzer', 'spaeher', 'flak', 'jaeger', 'haubitze', 'belagerer', 'werfer', 'bauwagen', 'laster', 'lkw', 'werkstatt', 'kundschafter', 'heli', 'transport', 'schuetzen', 'scharf', 'raketen', 'pioniere', 'sanitaeter', 'elite', 'besatzung', 'schuetzin', 'krad'], varnholt: ['zwilling', 'maulwurf', 'flicken', 'panzer', 'bastion', 'bohrer', 'flakburg', 'schlacke', 'bauwagen', 'laster', 'lkw', 'werkstatt', 'flak', 'moerser', 'sprenger', 'heli', 'brand', 'elite', 'schuetzen', 'raketen', 'pioniere', 'sanitaeter', 'sturm', 'besatzung', 'kumpel', 'sprengmeister'], thalvor: ['hornisse', 'rausch', 'schild', 'panzer', 'flak', 'geleit', 'stoerer', 'bauwagen', 'laster', 'lkw', 'werkstatt', 'heli', 'abfang', 'frachter', 'jet', 'raketer', 'drohne', 'schuetzen', 'soeldner', 'raketen', 'pioniere', 'sanitaeter', 'saboteure', 'elite', 'besatzung', 'makler', 'agentin', 'kraehe'] };
const BAU = { halmark: ['kommando', 'kraftwerk', 'salzwerk', 'kaserne', 'lage', 'turm', 'bunker', 'hubplatz', 'geschuetz', 'mast', 'fabrik', 'blockwerk', 'minen', 'zoll'], varnholt: ['kommando', 'kraftwerk', 'salzwerk', 'kaserne', 'lage', 'turm', 'schmiede', 'grubenkopf', 'stollen', 'fabrik', 'tiefschacht'], thalvor: ['kommando', 'kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'lage', 'turm', 'mast', 'schwarmhof', 'flugplatz', 'kontor'] };
// nur=krad,kraehe,zoll zeigt allein diese Arten, aus der Nähe und aus der Spielhöhe
const nur = args.find((a) => a.startsWith('nur='))?.slice(4).split(',');
if (nur) for (const v of VOLK) { EIN[v] = EIN[v].filter((k) => nur.includes(k)); BAU[v] = BAU[v].filter((k) => nur.includes(k)); }
const browser = await launch(), errors = new Set();
const page = await (await browser.newContext(handy ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1600, height: 900 } })).newPage();
page.on('pageerror', (e) => errors.add(String(e.stack ?? e).slice(0, 600)));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && errors.add(m.text().slice(0, 1500)));
await page.goto(url);
await page.getByRole('button', { name: /^Gefecht/ }).click();
await page.locator('[aria-label=Wetter] [data-wert=klar]').click(); await page.locator(`[aria-label=Tageszeit] [data-wert=${args.includes('nacht') ? 'nacht' : 'mittag'}]`).click();
await page.getByRole('button', { name: 'Gefecht starten' }).click();
await ready(page);
await page.addStyleTag({ content: '.hud, .hud * { visibility: hidden !important }' });
await page.evaluate(() => { window.__gw.game.step = () => []; }); // die Simulation steht, gezeichnet wird weiter
for (const volk of VOLK) for (const lage of LAGE.length ? LAGE : ['ruhe']) {
  const d = await page.evaluate(([volk, ein, bau, lage, nur]) => {
    const { game: g, renderer: r } = window.__gw, s = g.state; for (const id of [...s.entities.keys()]) s.entities.delete(id); s.wrecks.clear(); s.fog.fill(2);
    const cx = s.map.size / 2, cz = s.map.size / 2; let i = 0;
    const feind = g.addUnit('panzer', 1, cx, cz - 60); feind.x = cx; feind.z = cz - 60;
    if (lage === 'wrack') { ein.filter((k) => !['schild', 'schuetzen', 'scharf', 'brand', 'elite', 'soeldner', 'raketen', 'pioniere', 'sanitaeter', 'sturm', 'saboteure', 'besatzung', 'schuetzin', 'kumpel', 'sprengmeister', 'makler', 'agentin'].includes(k)).forEach((k, n) => { const id = 9000 + n * 3; s.factions[0] = volk; s.wrecks.set(id, { id, kind: k, side: 0, volk, x: cx - 24 + (n % 6) * 9, z: cz - 4 + Math.floor(n / 6) * 9, heading: 0.5, salt: 1, until: s.time + 60 }); }); }
    else if (lage !== 'bau') for (const k of ein) {
      const e = g.addUnit(k, 0, cx, cz); e.tracht = volk; e.x = nur ? cx + (i - (ein.length - 1) / 2) * 4.6 : cx - 22 + (i % 7) * 7.4; e.z = nur ? cz + 3 : cz + 4 + Math.floor(i / 7) * 7; e.px = e.x; e.pz = e.z; e.heading = e.pheading = 0.5; e.aim = 0.5; i++;
      if (['heli', 'abfang', 'frachter', 'jet', 'raketer', 'drohne', 'transport', 'kundschafter', 'kraehe', 'habicht', 'hornisse'].includes(k)) e.alt = lage === 'ruhe' ? 0 : 1;
      if (k === 'laster') e.cargo = 100;
      if (lage === 'fahrt') { e.px = e.x - 0.12; e.pz = e.z - 0.2; }
      if (lage === 'kampf') { e.targetId = feind.id; e.aim = -0.9; e.state = { bauwagen: 'build', werkstatt: 'repair', laster: 'harvest' }[k] ?? 'attack'; }
    }
    if (lage !== 'wrack') bau.forEach((k, n) => { const e = g.placeBuilding(k, 0, { x: cx, z: cz }); e.tracht = volk; e.x = e.px = nur ? cx - 4 + n * 10 : cx - 28 + (n % 6) * 11.5; e.z = e.pz = cz - (nur ? 4 : lage === 'bau' ? 0 : 20) + Math.floor(n / 6) * 12; e.progress = lage === 'bau' ? 0.15 + n * 0.08 : 1; e.dir = 0; });
    if (lage === 'platz') { // Flugzeuge auf ihren Stellplätzen, Hubschrauber am Platz
      for (const id of [...s.entities.keys()]) s.entities.delete(id);
      const f = g.placeBuilding(volk === 'halmark' ? 'hubplatz' : 'flugplatz', 0, { x: cx, z: cz }); f.tracht = volk; f.x = f.px = cx; f.z = f.pz = cz; f.progress = 1; f.dir = 0;
      (volk === 'halmark' ? [['transport', 0, 0], ['kundschafter', 6, 2]] : [['abfang', -3.7, -0.5], ['jet', -1.25, -0.5], ['frachter', 1.2, -0.5], ['raketer', 3.65, -0.5], ['heli', 9, 2]]).forEach(([k, x, z]) => { const e = g.addUnit(k, 0, cx, cz); e.tracht = volk; e.x = e.px = cx + x; e.z = e.pz = cz + z; e.alt = 0; e.heading = e.pheading = 0; });
    }
    window.__cx = cx; window.__cz = cz; return s.entities.size;
  }, [volk, EIN[volk], BAU[volk], lage, !!nur]);
  const halte = (dz, dist) => page.evaluate((o) => { // die Kamera steht fest: die Bedienung darf sie nicht zurückholen
    window.__halt = o; if (window.__an) return; window.__an = true; const c = window.__gw.renderer.camera, fest = (k, f) => Object.defineProperty(c, k, { get: f, set() {}, configurable: true });
    fest('x', () => window.__cx); fest('z', () => window.__cz + window.__halt[0]); fest('dist', () => window.__halt[1]);
    const f = () => { window.__gw.game.state.fog.fill(2); window.__gw.game.state.tick++; requestAnimationFrame(f); }; f();
  }, [dz, dist]);
  for (const [n, dz, dist] of nur ? [['nah', 0, 22], ['spiel', 0, 37]] : lage === 'platz' ? [['a', 1, 18]] : lage === 'mann' ? [['a', 11, 20]] : lage === 'bau' || lage === 'wrack' ? [['a', 4, 42]] : [['bau', -14, 44], ['ein', 11, 40]]) {
    await halte(dz, dist); await page.waitForTimeout(3500);
    await page.waitForFunction(() => window.__gw.renderer.stats().laedt === 0, null, { timeout: 120000, polling: 500 }); // sonst stehen dort noch Baukastenteile
    await page.waitForTimeout(lage === 'ruhe' || lage === 'platz' ? 4500 : 1500);
    await page.screenshot({ path: `e2e/shots/schau-${volk}-${lage}-${n}.png` });
  }
  console.log(volk, lage, d, JSON.stringify(await page.evaluate(() => window.__gw.renderer.stats())));
}
console.log(errors.size ? 'FEHLER ' + [...errors].slice(0, 5).join('\n') : 'keine Fehler');
await browser.close(); process.exit(errors.size ? 1 : 0);
