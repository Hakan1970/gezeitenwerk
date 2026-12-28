// Hintergründe der Menüs: gestellte Szenen aus dem Spiel selbst, ohne Bedienleiste.
// Neu bauen, wenn sich Modelle, Größen oder Licht ändern: npx vite --port 5190 & node tools/bilder/titel.mjs [titel|lager] [quer|hoch]
// Ergebnis: src/ui/bild/<szene>-<format>.webp. PROBE=1 schreibt kleine Bilder nach /tmp.
import { writeFileSync } from 'node:fs';
import { launch, ready, url } from '../../e2e/helfer.mjs';

/** Aufstellung um die Mitte der Szene: Seite, Art, x, z, Blickrichtung in Grad (0 = zur Kamera) */
const SZENEN = {
  // Zwei Heere treffen aufeinander: links Halmark mit seiner Basis, rechts Varnholt
  titel: {
    zeit: 'abend', himmel: ['#27304a', '#6d5a6b', '#e39a62'], heere: [
      [0, 'kommando', -13, -17], [0, 'turm', -5.5, -12], [0, 'kraftwerk', -24, -16], [1, 'fabrik', 15, -20], [1, 'kraftwerk', 25, -15], [1, 'turm', 7.5, -14],
      [0, 'panzer', -7.5, -2.5, 62], [0, 'panzer', -12.5, 0.5, 55], [0, 'haubitze', -16, -7, 60], [0, 'spaeher', -4.5, -6.5, 75],
      [0, 'schuetzen', -3, 3, 40], [0, 'elite', -4.6, 7, 25], [0, 'raketen', -7.5, 5.5, 35],
      [1, 'panzer', 7.5, -2.5, -62], [1, 'panzer', 12.5, 0.5, -55], [1, 'haubitze', 16, -7, -60], [1, 'spaeher', 4.5, -7, -75],
      [1, 'schuetzen', 3, 3, -40], [1, 'elite', 4.6, 7, -25], [1, 'raketen', 7.5, 5.5, -35],
    ],
    quer: { x: 0, z: 1.5, dist: 14.5, neigung: 11, unten: -0.16, drehung: 0, winkel: 36 }, hoch: { x: -6, z: 3, dist: 13.5, neigung: 15, unten: 0.42, drehung: 14, winkel: 46 },
  },
  // Thalvors Lager bei Nacht: ruhiger, liegt abgedunkelt hinter den Untermenüs
  lager: {
    volk: ['thalvor', 'halmark'], zeit: 'nacht', himmel: ['#0c1120', '#1a2238', '#39456a'], heere: [
      [0, 'kommando', 1, -12], [0, 'lage', 14, -10], [0, 'kaserne', -12, -11], [0, 'fabrik', 25, -16], [0, 'kraftwerk', -23, -15], [0, 'turm', 8, -4],
      [0, 'panzer', -8, -1, 20], [0, 'panzer', -2.5, -2, 15], [0, 'laster', 14, -1, -50], [0, 'schuetzen', -7, 5.5, 10], [0, 'elite', -3.2, 7, 0], [0, 'raketen', 2.5, 6.5, -15], [0, 'scharf', 6, 5.5, -20],
    ],
    quer: { x: 0, z: 1, dist: 14.5, neigung: 11, unten: -0.12, drehung: -8, winkel: 36 }, hoch: { x: -3, z: 2, dist: 14.5, neigung: 16, drehung: -8, winkel: 46 },
  },
};
const FORMAT = { quer: [2240, 1260], hoch: [1080, 1920] }, probe = !!process.env.PROBE;
const args = process.argv.slice(2), willst = (n, liste) => !args.some((a) => liste.includes(a)) || args.includes(n);
const browser = await launch();
for (const [name, szene] of Object.entries(SZENEN)) if (willst(name, Object.keys(SZENEN))) for (const [format, [W, H]] of Object.entries(FORMAT)) if (willst(format, Object.keys(FORMAT))) {
  const k = probe ? 0.45 : 1, page = await (await browser.newContext({ viewport: { width: Math.round(W * k), height: Math.round(H * k) } })).newPage();
  page.on('pageerror', (e) => console.log('FEHLER', String(e)));
  await page.addInitScript(() => { window.__malen = requestAnimationFrame.bind(window); });
  await page.goto(url);
  // Die Szene merken, um dem Bild einen Abendhimmel zu geben
  await page.evaluate(async () => {
    const src = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /deps\/three\.js/.test(n)), T = await import(src), add = T.Object3D.prototype.add;
    T.Object3D.prototype.add = function (...o) { if (this.isScene && this.background) window.__szene = this; return add.apply(this, o); }; window.__T = T;
  });
  await page.getByRole('button', { name: /^Gefecht/ }).click();
  const [ich, er] = szene.volk ?? ['halmark', 'varnholt'];
  await page.locator(`[data-nation=${ich}]`).first().click(); await page.locator(`[data-nation=${er}]`).nth(1).click();
  await page.locator('[aria-label=Wetter] [data-wert=klar]').click(); await page.locator(`[aria-label=Tageszeit] [data-wert=${szene.zeit}]`).click(); await page.locator('[aria-label=Jahreszeit] [data-wert=herbst]').click();
  await page.locator('#kartennummer').fill('4634'); await page.getByRole('button', { name: 'Gefecht starten' }).click();
  await ready(page);
  await page.evaluate(([heere, zeit, sicht]) => {
    const { game: g, renderer: r } = window.__gw, s = g.state, hq = g.starts[0], cx = hq.x + 26, cz = hq.z - 16; g.step = () => [];
    for (const id of [...s.entities.keys()]) s.entities.delete(id);
    s.wrecks.clear(); r.setQuality('hoch'); r.umwelt({ tageszeit: zeit, wetter: 'klar' });
    for (const [seite, art, x, z, grad = 0] of heere) {
      let e; const haus = ['kommando', 'turm', 'kraftwerk', 'fabrik', 'lage', 'kaserne'].includes(art);
      e = haus ? g.placeBuilding(art, seite, { x: cx + x, z: cz + z }) : g.addUnit(art, seite, cx + x, cz + z);
      e.x = e.px = cx + x; e.z = e.pz = cz + z; e.progress = 1; e.hp = e.maxHp; e.rank = 0;
      if (!haus) { const a = (grad * Math.PI) / 180; e.heading = e.pheading = e.aim = e.paim = a; e.dir = 0; }
    }
    const c = r.camera; c.szene = { neigung: sicht.neigung, drehung: sicht.drehung, winkel: sicht.winkel }; c.dist = sicht.dist; c.inset = innerHeight * (sicht.unten ?? 0);
    Object.defineProperty(c, 'x', { get: () => cx + sicht.x, set() {}, configurable: true }); Object.defineProperty(c, 'z', { get: () => cz + sicht.z, set() {}, configurable: true });
    window.__gw.ui.update = () => {};
    const f = () => { s.fog.fill(2); s.tick++; window.__n = (window.__n ?? 0) + 1; window.__malen(f); }; f(); // hält den Nebel offen
  }, [szene.heere, szene.zeit, szene[format]]);
  await page.waitForFunction(() => window.__n > 8, null, { timeout: 60000, polling: 100 });
  await page.waitForFunction(() => window.__gw.renderer.stats().laedt === 0, null, { timeout: 60000, polling: 100 });
  await page.evaluate(() => { window.__bis = window.__n + 6; }); await page.waitForFunction(() => window.__n >= window.__bis, null, { timeout: 60000, polling: 100 });
  const bild = await page.evaluate(([W, H, himmel]) => {
    const { game, renderer: r } = window.__gw, cv = document.querySelector('#view'), T = window.__T;
    const v = document.createElement('canvas'); v.width = 4; v.height = 512; const p = v.getContext('2d'), l = p.createLinearGradient(0, 0, 0, 200); himmel.forEach((c, i) => l.addColorStop(i / 2, c)); p.fillStyle = l; p.fillRect(0, 0, 4, 512);
    const t = new T.CanvasTexture(v); t.colorSpace = T.SRGBColorSpace; const alt = window.__szene.background; window.__szene.background = t; window.__szene.backgroundIntensity = 1.6; window.__grund = alt?.getHexString?.();
    r.render(game.state, { selected: new Set(), hoverId: null, ghost: null }, 1, 0);
    const o = document.createElement('canvas'); o.width = W; o.height = H; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, W, H); return o.toDataURL('image/webp', 0.8);
  }, [Math.round(W * k), Math.round(H * k), szene.himmel]);
  const ziel = probe ? `/tmp/${name}-${format}.webp` : `src/ui/bild/${name}-${format}.webp`, buf = Buffer.from(bild.split(',')[1], 'base64');
  writeFileSync(ziel, buf); console.log(ziel, Math.round(buf.length / 1024), 'KB'); await page.close();
}
await browser.close();
