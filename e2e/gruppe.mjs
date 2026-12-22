// Gebäudegruppen am PC und mit Fingern: Doppelklick, Strg, Umschalt, gemeinsames Ausbilden, Sammeln, Ausbauen und Abreißen.
// Aufruf: npm run build && npx vite preview --port 5190 & node e2e/gruppe.mjs [pc|handy]
import { mkdirSync } from 'node:fs';
import { erect, launch, ready, url } from './helfer.mjs';

mkdirSync('e2e/shots', { recursive: true });
const formats = { pc: { viewport: { width: 1440, height: 900 } }, handy: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 } };
const want = process.argv.slice(2), browser = await launch();
let failed = 0;
await Promise.all(Object.entries(formats).filter(([n]) => !want.length || want.includes(n)).map(async ([name, opts]) => {
  const page = await (await browser.newContext(opts)).newPage(), finger = !!opts.hasTouch;
  const check = (what, ok, info = '') => { console.log(ok ? 'ok  ' : 'FEHLT', name, what, ok ? '' : JSON.stringify(info)); if (!ok) failed++; };
  page.on('pageerror', (e) => check('Fehler', false, String(e)));
  await page.goto(url); await page.getByRole('button', { name: /^Gefecht/ }).first().click(); await page.getByRole('button', { name: 'Gefecht starten' }).click(); await ready(page);
  const built = await erect(page, ['kaserne', 'kaserne']);
  check('zwei Kasernen', Object.values(built).every(Boolean), built);
  // Truppen weg vom Bild, damit der Klick das Gebäude trifft
  const weg = () => page.evaluate(() => { const g = window.__gw.game, s = g.state, own = [...s.entities.values()].filter((e) => e.side === 0 && !e.isBuilding && e.kind !== 'laster'); g.command(0, { type: 'move', ids: own.map((e) => e.id), to: { x: s.map.size / 2, z: s.map.size / 2 } }); for (let i = 0; i < 300; i++) g.step(); s.players[0].salt = 9000; });
  await weg();
  const sel = () => page.evaluate(() => { const { game, ui } = window.__gw; return [...ui.view.selected].map((id) => game.state.entities.get(id)?.kind); });
  const aim = async (kind, n = 0) => {
    await page.evaluate(([k, i]) => { const { game, renderer: r } = window.__gw, e = [...game.state.entities.values()].filter((x) => x.side === 0 && x.kind === k)[i]; r.camera.x = e.x; r.camera.z = e.z + 3; }, [kind, n]);
    await page.waitForTimeout(700);
    return page.evaluate(([k, i]) => { const { game, renderer: r } = window.__gw, e = [...game.state.entities.values()].filter((x) => x.side === 0 && x.kind === k)[i]; return r.worldToScreen(e.x, 1.2, e.z); }, [kind, n]);
  };
  const two = async (p) => { if (finger) { const c = await cdp(); const t = Date.now() / 1000; await Promise.all([0, 1, 2, 3].map((i) => c.send('Input.dispatchTouchEvent', { type: i % 2 ? 'touchEnd' : 'touchStart', touchPoints: i % 2 ? [] : [{ x: p.x, y: p.y }], timestamp: t + i * 0.05 }))); } else await page.mouse.dblclick(p.x, p.y); await page.waitForTimeout(400); };
  let session; const cdp = async () => (session ??= await page.context().newCDPSession(page));
  const press = async (q) => { const l = page.locator(q).first(); await (finger ? l.tap({ timeout: 20000 }) : l.click({ timeout: 20000 })); await page.waitForTimeout(250); };
  const both = (l, k, n) => l.length === n && l.every((x) => x === k);

  await two(await aim('kaserne')); let l = await sel();
  check('zweimal wählt beide', both(l, 'kaserne', 2), l);
  await press('.card[data-kind=schuetzen]'); await press('.card[data-kind=schuetzen]');
  const q = await page.evaluate(() => [...window.__gw.game.state.entities.values()].filter((e) => e.side === 0 && e.kind === 'kaserne').map((e) => e.queue.length));
  check('Aufträge verteilen sich', q.join() === '1,1', q);
  await page.screenshot({ path: `e2e/shots/${name}-gruppe.png` });
  await press('.do-treff');
  const mitte = { x: opts.viewport.width / 2, y: opts.viewport.height * 0.36 };
  await (finger ? page.touchscreen.tap(mitte.x, mitte.y) : page.mouse.click(mitte.x, mitte.y)); await page.waitForTimeout(300);
  check('gemeinsamer Treffpunkt', await page.evaluate(() => { const k = [...window.__gw.game.state.entities.values()].filter((e) => e.side === 0 && e.kind === 'kaserne'); return k.every((e) => e.rally && e.rally.x === k[0].rally.x); }));
  if (!finger) {
    const a = await aim('kaserne', 0); await page.mouse.click(a.x, a.y); l = await sel(); check('ein Klick wählt eine', both(l, 'kaserne', 1), l);
    const b = await aim('kaserne', 1); await page.keyboard.down('Shift'); await page.mouse.click(b.x, b.y); l = await sel(); check('Umschalt nimmt dazu', both(l, 'kaserne', 2), l);
    await page.waitForTimeout(400); await page.mouse.click(b.x, b.y); l = await sel(); check('Umschalt nimmt weg', both(l, 'kaserne', 1), l);
    await page.keyboard.up('Shift'); await page.waitForTimeout(400);
    await page.keyboard.down('Control'); await page.mouse.click(b.x, b.y); await page.keyboard.up('Control'); l = await sel(); check('Strg wählt alle', both(l, 'kaserne', 2), l);
  }
  await erect(page, ['kraftwerk']);
  await weg(); // der eben ausgebildete Trupp könnte davorstehen
  await two(await aim('kraftwerk')); l = await sel(); check('beide Kraftwerke', both(l, 'kraftwerk', 2), l);
  await press('[data-ausbau=kraftwerk]');
  check('gemeinsamer Ausbau', await page.evaluate(() => [...window.__gw.game.state.entities.values()].filter((e) => e.side === 0 && e.kind === 'kraftwerk').every((e) => e.ausbau !== null)));
  await page.screenshot({ path: `e2e/shots/${name}-gruppe-ausbau.png` });
  await two(await aim('kaserne')); l = await sel(); check('wieder beide', both(l, 'kaserne', 2), l); 
  // Die Rückfrage verfällt nach drei Sekunden, darum beide Klicks ohne Pause
  const frage = await page.evaluate(() => { const b = [...document.querySelectorAll('.sel .tool')].find((x) => x.textContent.includes('Abriss')); b.click(); const t = b.textContent; b.click(); return t; });
  check('Abriss fragt nach', frage.includes('Alle 2'), frage); await page.waitForTimeout(300);
  check('gemeinsamer Abriss', await page.evaluate(() => ![...window.__gw.game.state.entities.values()].some((e) => e.side === 0 && e.kind === 'kaserne')));
}));
await browser.close();
process.exit(failed ? 1 : 0);
