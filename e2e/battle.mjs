// Handytest mit echten Touch-Eingaben: Armee auswählen, sichtbaren Gegner antippen, Gebäude abbauen, Partie bis zum Sieg.
import { mkdirSync } from 'node:fs';
import { erect, launch, ready, url } from './helfer.mjs';

mkdirSync('e2e/shots', { recursive: true });
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(url);
await page.getByRole('button', { name: /^Gefecht/ }).tap();
// Klarer Himmel: im Sturm sieht die Armee die Basis erst später
await page.locator('[aria-label=Wetter] [data-wert=klar]').tap();
await page.getByRole('button', { name: 'Gefecht starten' }).tap();
await ready(page);
await page.waitForTimeout(800);
const check = (name, ok, info = '') => { console.log(ok ? 'ok  ' : 'FEHLT', name, info); if (!ok) errors.push(name); };

// Testlage: große Armee neben der gegnerischen Basis. Tech-Baum: erst die Kaserne, dann das Fahrzeugwerk
const base = await erect(page, ['kaserne', 'fabrik']);
check('Basis mit Baufahrzeugen gebaut', Object.values(base).every(Boolean), JSON.stringify(base));
const goal = await page.evaluate(() => {
  const { game: g, renderer: r } = window.__gw, s = g.state;
  const foe = [...s.entities.values()].find((e) => e.side === 1 && e.kind === 'kommando');
  s.players[0].salt = 9000;
  const w = [...s.entities.values()].find((e) => e.side === 0 && e.kind === 'fabrik');
  for (let n = 0; n < 5; n++) { for (let q = 0; q < 5; q++) g.command(0, { type: 'train', buildingId: w.id, kind: 'panzer' }); for (let i = 0; i < 20 * 21; i++) g.step(); }
  const army = [...s.entities.values()].filter((e) => e.side === 0 && !e.isBuilding && !['laster', 'bauwagen'].includes(e.kind));
  g.command(0, { type: 'move', ids: army.map((e) => e.id), to: { x: foe.x - 22, z: foe.z + 22 }, attackMove: true });
  let i = 0; for (; i < 20 * 60; i++) { g.step(); if (army.some((e) => s.entities.has(e.id) && Math.hypot(e.x - foe.x, e.z - foe.z) < 24)) break; }
  r.camera.x = foe.x - 4; r.camera.z = foe.z + 6;
  return { foe: foe.id, army: army.length, time: s.time, winner: s.winner };
});
check('Angriffsarmee', goal.army >= 8 && goal.winner === null, JSON.stringify(goal));
await page.getByRole('button', { name: /armee/i }).first().tap();
await page.waitForTimeout(1500);
const target = await page.evaluate(() => {
  const { game: g, renderer: r, ui } = window.__gw, s = g.state, m = s.map;
  for (const e of s.entities.values()) {
    if (e.side !== 1 || !e.isBuilding || !s.fog[Math.floor(e.z / m.tile) * m.n + Math.floor(e.x / m.tile)]) continue;
    const p = r.worldToScreen(e.x, 3, e.z);
    if (p.visible && p.x > 30 && p.x < 360 && p.y > 230 && p.y < 560) return { id: e.id, kind: e.kind, x: p.x, y: p.y, selected: ui.view.selected.size };
  }
  return { selected: ui.view.selected.size };
});
check('Armee-Knopf wählt aus', target.selected > 0, String(target.selected));
await page.screenshot({ path: 'e2e/shots/kampf-1.png' });
if (target.id) {
  await page.touchscreen.tap(target.x, target.y);
  await page.waitForTimeout(400);
  const n = await page.evaluate((id) => [...window.__gw.game.state.entities.values()].filter((e) => e.side === 0 && e.targetId === id).length, target.id);
  check('Gegner antippen = Angriff', n > 0, `${n} greifen ${target.kind} an`);
} else check('Gegner sichtbar', false);
await page.waitForTimeout(2500);
await page.screenshot({ path: 'e2e/shots/kampf-2.png' });

// Abbauen über das Auswahlfeld
await page.getByRole('button', { name: /abwählen/i }).first().tap();
await page.getByRole('button', { name: /basis/i }).first().tap();
await page.waitForTimeout(1500);
const mill = await page.evaluate(() => { const { game: g, renderer: r } = window.__gw; const own = [...g.state.entities.values()].filter((x) => x.side === 0), free = (b) => Math.min(...own.filter((u) => !u.isBuilding).map((u) => Math.hypot(u.x - b.x, u.z - b.z)));
  // ein Gebäude, vor dem keine Einheit steht, sonst trifft der Finger zu Recht die Einheit
  const e = own.filter((x) => ['kraftwerk', 'kaserne'].includes(x.kind)).sort((a, b) => free(b) - free(a))[0]; return { id: e.id, ...r.worldToScreen(e.x, 1.5, e.z) }; });
await page.touchscreen.tap(mill.x, mill.y);
await page.waitForTimeout(500);
await page.screenshot({ path: 'e2e/shots/auswahl.png' });
const sellBtn = page.locator('.sel button', { hasText: /abbau|verkauf|abriss/i }).first();
if (await sellBtn.count()) { await sellBtn.tap(); await page.waitForTimeout(200); await page.locator('.sel button', { hasText: /sicher/i }).tap(); await page.waitForTimeout(500); }
check('Gebäude abbauen', await page.evaluate((id) => !window.__gw.game.state.entities.has(id), mill.id));

// Bis zum Ende rechnen
const end = await page.evaluate(() => {
  const g = window.__gw.game, s = g.state;
  for (let i = 0; i < 20 * 600 && s.winner === null; i++) {
    if (i % 200 === 0) {
      s.players[0].salt = 9000;
      const all = [...s.entities.values()], w = all.find((e) => e.side === 0 && e.kind === 'fabrik');
      if (w) for (let q = 0; q < 5; q++) g.command(0, { type: 'train', buildingId: w.id, kind: 'panzer' });
      const foe = all.find((e) => e.side === 1 && e.isBuilding), army = all.filter((e) => e.side === 0 && !e.isBuilding && !['laster', 'bauwagen'].includes(e.kind));
      if (foe && army.length) g.command(0, { type: 'move', ids: army.map((e) => e.id), to: { x: foe.x, z: foe.z }, attackMove: true });
    }
    g.step();
  }
  return { winner: s.winner, time: s.time };
});
await page.waitForTimeout(3000);
check('Partie endet', end.winner !== null, JSON.stringify(end));
await page.screenshot({ path: 'e2e/shots/ende.png' });
check('Statistik mit Verlauf und Fähigkeiten', (await page.locator('.graph svg').count()) === 1 && (await page.locator('.end table').innerText()).includes('Fähigkeiten'));
check('Statistik passt ins Bild', await page.evaluate(() => { const d = document.querySelector('.dlg'); return d.scrollWidth <= d.clientWidth + 1; }));
console.log(errors.length ? errors : 'alles in Ordnung');
await browser.close();
process.exit(errors.length ? 1 : 0);
