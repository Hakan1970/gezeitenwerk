// Bilder der Karten in der Bedienleiste: jede Einheit und jedes Gebäude aus dem Spiel selbst, freigestellt.
// Neu bauen, wenn sich Modelle oder Licht ändern: npx vite --port 5190 & node tools/bilder/portraets.mjs [volk_art ...]
// Ergebnis: src/ui/portraet/<volk>_<art>.webp
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { launch, ready, url } from '../../e2e/helfer.mjs';

const ZIEL = process.env.ZIEL ?? 'src/ui/portraet', B = 288, H = 216;
mkdirSync(ZIEL, { recursive: true }); const fertig = []; // erst am Ende schreiben: jede neue Datei lädt die Seite im Entwicklungsserver neu
const want = process.argv.slice(2), alle = readdirSync('src/render/modelle').filter((f) => f.endsWith('.bin')).map((f) => f.slice(0, -4)).filter((n) => !want.length || want.includes(n));
const browser = await launch();
// je Volk eine Partie: die Teamfarbe kommt vom eigenen Volk
for (const eigen of ['halmark', 'varnholt', 'thalvor']) {
const liste = alle.filter((n) => n.startsWith(eigen)); if (!liste.length) continue;
const page = await (await browser.newContext({ viewport: { width: 900, height: 900 } })).newPage();
page.on('pageerror', (e) => console.log('FEHLER', String(e)));
await page.addInitScript(() => { window.__malen = requestAnimationFrame.bind(window); });
await page.goto(url);
// Die Szene des Spiels merken, um Gelände und Himmel auszublenden
await page.evaluate(async () => {
  const src = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /deps\/three\.js/.test(n)), T = await import(src), add = T.Object3D.prototype.add;
  T.Object3D.prototype.add = function (...o) { if (this.isScene && this.background) window.__szene = this; return add.apply(this, o); }; window.__T = T;
});
await page.getByRole('button', { name: /^Gefecht/ }).click();
await page.locator(`[data-nation=${eigen}]`).first().click();
await page.locator('[aria-label=Wetter] [data-wert=klar]').click(); await page.locator('[aria-label=Tageszeit] [data-wert=mittag]').click();
await page.getByRole('button', { name: 'Gefecht starten' }).click();
await ready(page);
await page.evaluate(() => {
  const { game: g, renderer: r } = window.__gw, s = g.state; g.step = () => [];
  s.fog.fill(2); r.setQuality('hoch'); r.umwelt({ tageszeit: 'mittag', wetter: 'klar' });
  window.__c = s.map.size / 2; s.map.heights.fill(0);
  const f = () => { s.fog.fill(2); s.tick++; window.__n = (window.__n ?? 0) + 1; window.__malen(f); }; f(); // hält den Nebel offen
});
for (const n of liste) {
  const [volk, art] = [n.slice(0, n.indexOf('_')), n.slice(n.indexOf('_') + 1)];
  const da = await page.evaluate(([volk, art]) => {
    const { game: g, renderer: r } = window.__gw, s = g.state, c = window.__c; 
    for (const id of [...s.entities.keys()]) s.entities.delete(id); s.salts.clear(); s.wrecks.clear();
    let e; try { e = g.addUnit(art, 0, c, c); if (!e?.kind) throw 0; } catch { e = null; }
    if (!e || e.isBuilding) { try { e = g.placeBuilding(art, 0, { x: c, z: c }); } catch { return false; } }
    e.tracht = volk; e.x = e.px = c; e.z = e.pz = c; e.progress = 1; e.rank = 0; e.dir = 0; e.heading = e.pheading = 0.62; e.aim = e.paim = 0.62; e.alt = 0; if (art === 'laster') e.cargo = 100;
    const cam = r.camera, haus = e.isBuilding; cam.x = c; cam.z = c; cam.dist = haus ? 30 : 10; cam.szene = { neigung: haus ? 30 : 20, drehung: haus ? 24 : 0, winkel: 32 };
    Object.defineProperty(cam, 'x', { get: () => window.__c, set() {}, configurable: true }); Object.defineProperty(cam, 'z', { get: () => window.__c, set() {}, configurable: true });
    window.__ui ??= window.__gw.ui.update; window.__gw.ui.update = () => {}; return true;
  }, [volk, art]).catch((e) => { console.log(n, String(e)); return false; });
  if (!da) { console.log('ohne Bild:', n); continue; }
  // erst nach einigen gezeichneten Bildern hat das Spiel das Modell angefordert
  const takte = (n) => page.evaluate((n) => { window.__bis = window.__n + n; }, n).then(() => page.waitForFunction(() => window.__n >= window.__bis, null, { timeout: 60000, polling: 50 }));
  await takte(6); await page.waitForFunction(() => window.__gw.renderer.stats().laedt === 0, null, { timeout: 60000, polling: 50 }); await takte(8);
  const bild = await page.evaluate(([B, H]) => {
    const { game, renderer: r } = window.__gw, S = window.__szene, T = window.__T; 
    const cv = document.querySelector('#view'), W = cv.width, HH = cv.height, sicht = S.children.map((o) => o.visible), grund = S.background;
    // zwei Aufnahmen vor Schwarz und Weiß ergeben die Deckkraft
    const lies = (farbe, leer = false) => {
      const alt = S.onBeforeRender; S.background = new T.Color(farbe);
      S.children.forEach((o) => { if (!o.isLight && !o.isObject3D) return; if (!o.isLight && !(o.type === 'Group' && o.name === '' && o === window.__heer)) o.visible = !!o.isLight; });
      if (window.__heer) window.__heer.visible = !leer; r.render(game.state, { selected: new Set(), hoverId: null, ghost: null }, 1, 0); S.onBeforeRender = alt;
      const k = document.createElement('canvas'); k.width = W; k.height = HH; const x = k.getContext('2d'); x.drawImage(cv, 0, 0); return x.getImageData(0, 0, W, HH);
    };
    if (!window.__heer) window.__heer = S.children.filter((o) => o.type === 'Group').at(-1);
    // die leeren Aufnahmen zeigen, wie hell Schwarz und Weiß nach der Umrechnung für den Bildschirm an jeder Stelle sind
    const a = lies(0x000000), b = lies(0xffffff), a0 = lies(0x000000, true), b0 = lies(0xffffff, true), o = new ImageData(W, HH); let x0 = W, x1 = 0, y0 = HH, y1 = 0;
    for (let i = 0; i < a.data.length; i += 4) {
      const um = (q) => q.data[i] + q.data[i + 1] + q.data[i + 2], al = 255 - Math.max(0, Math.min(255, Math.round((255 * (um(b) - um(a))) / Math.max(1, um(b0) - um(a0))))); if (al < 8) continue;
      for (let k = 0; k < 3; k++) o.data[i + k] = Math.min(255, (a.data[i + k] * 255) / al); o.data[i + 3] = al > 235 ? 255 : Math.max(0, (al - 60) * 1.45);
      const x = (i / 4) % W, y = Math.floor(i / 4 / W); if (al > 200) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    S.children.forEach((q, i) => { q.visible = sicht[i]; }); S.background = grund;
    if (x1 <= x0) return null;
    const k = document.createElement('canvas'); k.width = W; k.height = HH; k.getContext('2d').putImageData(o, 0, 0);
    const z = document.createElement('canvas'); z.width = B; z.height = H; const g = z.getContext('2d'), w = x1 - x0 + 1, h = y1 - y0 + 1, f = Math.min((B - 8) / w, (H - 8) / h); g.imageSmoothingQuality = 'high';
    g.drawImage(k, x0, y0, w, h, (B - w * f) / 2, H - 4 - h * f, w * f, h * f);
    return { d: z.toDataURL('image/webp', 0.86), w, h };
  }, [B, H]);
  if (!bild) { console.log('leer:', n); continue; }
  fertig.push([n, Buffer.from(bild.d.split(',')[1], 'base64')]); console.log(n, bild.w, bild.h);
}
await page.close();
}
await browser.close();
for (const [n, d] of fertig) writeFileSync(`${ZIEL}/${n}.webp`, d);
