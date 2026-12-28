// Lichtschau: Gefecht mit Explosionen, brennenden Wracks und Scheinwerfern, dazu Fahrzeuge aus der Nähe. Zum Vergleich von Licht und Oberflächen.
// Aufruf: URL=http://localhost:5190/ node e2e/lichter.mjs [zeit=nacht] [land=paesse] [jahr=sommer] [stufe=0..6] [handy] [streng] [ziel=e2e/shots]
// streng: pow() und sqrt() aus negativen Zahlen liefern NaN wie auf echten Grafikchips; ohne Grafikeinheit fällt so ein Fehler sonst nicht auf
import { mkdirSync } from 'node:fs';
import { launch, ready, url } from './helfer.mjs';

const args = process.argv.slice(2), wert = (n, sonst) => args.find((a) => a.startsWith(n + '='))?.slice(n.length + 1) ?? sonst;
const land = wert('land', 'paesse'), zeit = wert('zeit', 'nacht'), jahr = wert('jahr', 'sommer'), ziel = wert('ziel', 'e2e/shots'), handy = args.includes('handy'), stufe = wert('stufe', '');
mkdirSync(ziel, { recursive: true });
const browser = await launch(), fehler = new Set();
const page = await (await browser.newContext(handy ? { viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1600, height: 900 } })).newPage();
page.on('pageerror', (e) => fehler.add(String(e)));
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && fehler.add(m.text().slice(0, 1500)));
// Bilder nur auf Zuruf, wie in landschaft.mjs
await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); window.__warte = []; window.requestAnimationFrame = (f) => (window.__halt ? (window.__warte.push(f), 0) : raf(f)); window.__bild = () => new Promise((ok) => raf((t) => { const l = window.__warte; window.__warte = []; for (const f of l) f(t); ok(); })); });
if (args.includes('streng')) await page.addInitScript(() => {
  const P = WebGL2RenderingContext.prototype, alt = P.shaderSource, je = (t) => `${t} gwPow(${t} a, ${t} b){ return pow(a, b) + ${t}(${t === 'float' ? 'a < 0.' : 'any(lessThan(a, ' + t + '(0.)))'} ? uintBitsToFloat(0x7fc00000u) : 0.); } ${t} gwSqrt(${t} a){ return sqrt(a) + ${t}(${t === 'float' ? 'a < 0.' : 'any(lessThan(a, ' + t + '(0.)))'} ? uintBitsToFloat(0x7fc00000u) : 0.); }`;
  P.shaderSource = function (s, q) { return alt.call(this, s, q.includes('void main') && this.getShaderParameter(s, this.SHADER_TYPE) === this.FRAGMENT_SHADER ? q.replace('precision highp int;', (m) => `${m}\n${['float', 'vec2', 'vec3', 'vec4'].map(je).join('\n')}\n#define pow gwPow\n#define sqrt gwSqrt\n`) : q); };
});
await page.goto(url);
await page.getByRole('button', { name: /^Gefecht/ }).click();
await page.locator(`[data-map=${land}]`).first().click();
for (const [l, v] of [['Tageszeit', zeit], ['Jahreszeit', jahr], ['Wetter', 'klar']]) await page.locator(`[aria-label=${l}] [data-wert=${v}]`).first().click();
await page.locator('#kartennummer').fill('4711'); await page.locator('#kartennummer').blur();
await page.getByRole('button', { name: 'Gefecht starten' }).click(); await ready(page);
await page.addStyleTag({ content: '.hud, .hud * { visibility: hidden !important }' });
const ort = await page.evaluate((stufe) => {
  const { game: g, renderer: r } = window.__gw, s = g.state, m = s.map; g.step = () => []; s.fog.fill(2);
  if (stufe) r.setQuality('auto', +stufe); else r.setQuality('hoch');
  const hq = [...s.entities.values()].find((e) => e.side === 0 && e.kind === 'kommando'), t = Math.sign(m.size / 2 - hq.x), x = hq.x + 20 * t, z = hq.z - 4;
  let i = 0; for (const [k, dx, dz, w] of [['panzer', -5, -4, 1.3], ['panzer', -6, 3, 1.7], ['spaeher', -1, 7, 1.4], ['haubitze', -12, 0, 1.5], ['schuetzen', 0, 1, 1.5], ['raketen', -1, -8, 1.5], ['geleit', 8, 6, -1.8], ['panzer', 13, -5, -1.4]]) { const u = g.placeUnit(k, i++ < 6 ? 0 : 1, x + dx, z + dz); u.heading = u.pheading = u.aim = w; u.x = u.px = x + dx; u.z = u.pz = z + dz; }
  s.wrecks.set(9001, { id: 9001, kind: 'panzer', side: 1, volk: s.factions[1], x: x + 6, z: z - 1, heading: 0.6, salt: 1, until: s.time + 58 });
  window.__o = [x, z]; return [x, z];
}, stufe);
await page.waitForFunction(() => window.__gw.renderer.stats().laedt === 0, null, { timeout: 60000 });
await page.waitForTimeout(500);
for (const [name, d, vor] of [['schlacht', 40, 5], ['nah', 22, 0]]) {
  const ms = await page.evaluate(async ([[x, z], d, vor]) => {
    window.__halt = true; const { game: g, renderer: r } = window.__gw, c = r.camera; for (const [k, v] of [['x', x], ['z', z], ['dist', d]]) Object.defineProperty(c, k, { get: () => v, set() {}, configurable: true });
    const holen = g.drainEvents;
    for (let i = 0; i < 26; i++) {
      g.state.fog.fill(2); g.state.tick++;
      if (vor && (i === 12 || i === 20)) g.drainEvents = () => { g.drainEvents = holen; return i === 12 ? [{ type: 'hit', x: x + 3, z: z - 9, splash: 3 }] : [{ type: 'hit', x: x + 10, z: z + 2, splash: 3 }]; };
      await window.__bild();
    }
    const t = performance.now(), gl = document.querySelector('canvas').getContext('webgl2'), p = new Uint8Array(4); for (let i = 0; i < 6; i++) { await window.__bild(); if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); }
    return Math.round((performance.now() - t) / 6);
  }, [ort, d, vor]);
  await page.screenshot({ path: `${ziel}/licht-${land}-${zeit}-${name}${stufe && '-s' + stufe}${handy ? '-handy' : ''}.jpg`, type: 'jpeg', quality: 92 });
  console.log(land, zeit, name, `${ms} ms je Bild`, JSON.stringify(await page.evaluate(() => window.__gw.renderer.stats())));
}
console.log(fehler.size ? 'FEHLER ' + [...fehler].slice(0, 5).join('\n') : 'keine Fehler');
await browser.close(); process.exit(fehler.size ? 1 : 0);
