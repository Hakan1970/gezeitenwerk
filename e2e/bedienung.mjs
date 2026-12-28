// Kleine Wege der Bedienung, an denen Spieler hängen blieben: Tipps am Handy, Stand unter „Fortsetzen“, Escape und Zurück, Blitz bei Strommangel, Taste K.
// Aufruf: npm run build && npx vite preview --port 5190 & node e2e/bedienung.mjs
import { erect, launch, ready, url } from './helfer.mjs';

const browser = await launch(), fehler = [];
const pruefe = (name, ok, info = '') => { console.log(ok ? 'ok   ' : 'FEHLT', name, info); if (!ok) fehler.push(name); };
const seite = async (opts) => { const p = await (await browser.newContext(opts)).newPage(); p.on('pageerror', (e) => fehler.push(String(e))); p.on('console', (m) => m.type() === 'error' && fehler.push(m.text())); return p; };
/** Ohne Grafikeinheit kommen nur wenige Bilder je Sekunde: warten, bis es stimmt */
const bis = async (f) => { for (let i = 0; i < 40; i++) { if (await f()) return true; await new Promise((ok) => setTimeout(ok, 250)); } return false; };
const rechne = (p, sekunden) => p.evaluate((n) => { for (let i = 0; i < 20 * n; i++) window.__gw.game.step(); }, sekunden);
const waehle = (p, kind) => p.evaluate((k) => { const { game, ui } = window.__gw, sel = ui.view.selected; sel.clear(); const e = [...game.state.entities.values()].find((x) => x.side === 0 && x.kind === k); if (e) sel.add(e.id); }, kind);

async function handy() {
  const p = await seite({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  await p.goto(url);
  // Ein laufendes Gefecht liegt unter „Fortsetzen“
  await p.getByRole('button', { name: /^Gefecht/ }).tap(); await p.getByRole('button', { name: 'Gefecht starten' }).tap(); await ready(p);
  await rechne(p, 90);
  await p.getByRole('button', { name: 'Pause' }).tap(); await p.getByRole('button', { name: 'Sichern und beenden' }).tap();
  const stand = () => p.evaluate(() => { const r = JSON.parse(localStorage.getItem('gezeitenwerk.stand.auto')); return `${r.mode} ${Math.round(r.time)}`; });
  const vorher = await stand();
  // Tutorial: Die Auswahl verdeckt den Schnellzugriff, der Tipp führt trotzdem weiter
  await p.getByRole('button', { name: /^Tutorial/ }).tap(); await ready(p);
  const tipp = p.locator('.coach p');
  await waehle(p, 'kommando');
  pruefe('Tipp nennt zuerst das X', await bis(async () => (await tipp.innerText()).includes('Schließe zuerst die Auswahl') && (await p.locator('.sel .mini.hint').count()) === 1), `${await tipp.innerText()} ${await p.locator('.mini.hint').count()}`);
  await p.locator('.sel .mini.hint').tap();
  pruefe('danach wieder der Knopf', await bis(async () => (await tipp.innerText()).includes('Baufahrzeug') && (await p.locator('.tool.crew.hint').isVisible())), await tipp.innerText());
  // Zurück schließt zuerst das Fenster des Kommandanten
  await p.getByRole('button', { name: 'Kommandant' }).tap(); await p.goBack(); await p.waitForTimeout(500);
  pruefe('Zurück schließt den Kommandanten', !(await p.locator('.general').isVisible()) && !(await p.locator('.pause').count()));
  await p.getByRole('button', { name: 'Pause' }).tap(); await p.getByRole('button', { name: 'Beenden', exact: true }).tap(); await p.waitForTimeout(500);
  pruefe('Tutorial lässt den Stand des Gefechts stehen', (await stand()) === vorher, `${vorher} / ${await stand()}`);
}
async function pc() {
  const p = await seite({ viewport: { width: 1440, height: 900 } });
  await p.goto(url);
  await p.getByRole('button', { name: /^Gefecht/ }).click(); await p.getByRole('button', { name: 'Gefecht starten' }).click(); await ready(p);
  await waehle(p, 'bauwagen'); await p.waitForTimeout(600); await p.keyboard.press('k'); await p.waitForTimeout(400);
  pruefe('K öffnet den Kommandanten auch mit Baufahrzeug', await p.locator('.general').isVisible());
  await p.getByRole('button', { name: 'Pause' }).click(); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  pruefe('ein Escape schließt die Pause', !(await p.locator('.pause').count()));
  // Mehr Verbrauch als Erzeugung: Blitz über dem Salzwerk, über der Zentrale nur, wenn sie ausbildet
  const blitze = () => p.locator('.blitz').count();
  pruefe('ohne Mangel kein Blitz', (await blitze()) === 0);
  await erect(p, ['kraftwerk', 'kaserne', 'fabrik', 'lage']);
  await p.evaluate(() => { const g = window.__gw.game; for (const e of [...g.state.entities.values()]) if (e.side === 0 && e.kind === 'kraftwerk') g.command(0, { type: 'sell', buildingId: e.id }); for (let i = 0; i < 20; i++) g.step(); });
  const soll = await p.evaluate(() => [...window.__gw.game.state.entities.values()].filter((e) => e.side === 0 && ['salzwerk', 'kaserne', 'fabrik', 'lage'].includes(e.kind)).length);
  pruefe('Blitz an jedem Gebäude ohne Strom', (await bis(async () => (await blitze()) === soll)) && (await p.locator('.chip.strom').getAttribute('data-lage')) === 'mangel', `${await blitze()} von ${soll}`);
  await p.evaluate(() => { const g = window.__gw.game, hq = [...g.state.entities.values()].find((e) => e.side === 0 && e.kind === 'kommando'); g.state.players[0].salt = 5000; g.command(0, { type: 'train', buildingId: hq.id, kind: 'bauwagen' }); });
  pruefe('Blitz an der Zentrale nur, wenn sie ausbildet', await bis(async () => (await blitze()) === soll + 1), String(await blitze()));
}
await Promise.all([handy(), pc()]);
console.log(fehler.length ? ['FEHLER', ...fehler] : 'alles in Ordnung');
await browser.close(); process.exit(fehler.length ? 1 : 0);
