// Vermisst das HUD: Jedes sichtbare Bedienelement muss im Bild liegen, darf kein anderes überlappen und
// muss groß genug sein (Finger 44 px, Maus 32 px). Bildschirmfotos in e2e/shots/layout.
// Aufruf: npm run build && npx vite preview --port 5214 & URL=http://localhost:5214/ node e2e/layout.mjs [Format ...]
import { mkdirSync } from 'node:fs';
import { erect, launch, ready, url } from './helfer.mjs';

// ---- Einstieg: hier anpassen, wenn sich das Menü ändert ---------------------------------
async function enter(page, nation = null, land = 'paesse', wetter = 'klar') {
  if (nation) {
    await page.getByRole('button', { name: /^Gefecht/ }).first().click();
    await page.locator(`[data-nation=${nation}]`).first().click();
    // der zweite Kommandant des Volks, der Gegner bleibt zufällig
    await page.locator('.chefs [data-chef]').nth(1).click();
    await page.locator(`[data-map=${land}]`).click();
    await page.locator(`[aria-label=Wetter] [data-wert=${wetter}]`).click();
    await page.getByRole('button', { name: 'Gefecht starten' }).click();
  } else await page.getByRole('button', { name: 'Tutorial' }).first().click();
  await ready(page);
}

const dir = 'e2e/shots/layout';
mkdirSync(dir, { recursive: true });
const touch = { hasTouch: true, isMobile: true, deviceScaleFactor: 2 };
const FORMATS = {
  pc: { viewport: { width: 1440, height: 900 } },
  'pc-klein': { viewport: { width: 1024, height: 768 } },
  tablet: { viewport: { width: 1024, height: 768 }, ...touch, deviceScaleFactor: 1 },
  hoch: { viewport: { width: 390, height: 844 }, ...touch },
  'hoch-schmal': { viewport: { width: 360, height: 740 }, ...touch },
  'hoch-klein': { viewport: { width: 360, height: 640 }, ...touch },
  quer: { viewport: { width: 844, height: 390 }, ...touch },
  'quer-klein': { viewport: { width: 667, height: 375 }, ...touch },
  // kleinste Handys und Handys, denen die Adressleiste des Browsers Höhe nimmt
  'hoch-mini': { viewport: { width: 320, height: 568 }, ...touch },
  'hoch-leiste': { viewport: { width: 360, height: 560 }, ...touch },
  'quer-mini': { viewport: { width: 568, height: 320 }, ...touch },
  'quer-leiste': { viewport: { width: 740, height: 290 }, ...touch },
};
// TEIL=basis oder TEIL=voelker prüft nur eine Hälfte, damit beide nebeneinander laufen können
const teil = process.env.TEIL;
const want = process.argv.slice(2), formats = Object.entries(FORMATS).filter(([n]) => !want.length || want.includes(n));

/** im Browser: Fehlerliste */
function measure({ min, field }) {
  const root = document.querySelector('.hud'), out = [], W = innerWidth, H = innerHeight;
  const name = (e) => `${e.className.toString().split(' ').slice(0, 2).join('.')}[${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().slice(0, 28)}]`;
  // sichtbarer Ausschnitt: durch rollende Behälter beschnitten
  const box = (e) => {
    let { left: l, top: t, right: r, bottom: b } = e.getBoundingClientRect();
    for (let p = e.parentElement; p && p !== root; p = p.parentElement) {
      if (getComputedStyle(p).overflowY === 'visible') continue;
      const q = p.getBoundingClientRect(); l = Math.max(l, q.left); t = Math.max(t, q.top); r = Math.min(r, q.right); b = Math.min(b, q.bottom);
    }
    return { l, t, r, b, w: r - l, h: b - t };
  };
  const big = document.querySelector('.map.big'), scope = big ?? root;
  const seen = (e) => e.checkVisibility({ visibilityProperty: true }) && getComputedStyle(e).pointerEvents !== 'none';
  const buttons = [...scope.querySelectorAll('button, .map canvas')].filter(seen).map((e) => ({ e, ...box(e) })).filter((x) => x.w > 1 && x.h > 1);
  const panels = [...(big ? [] : root.querySelectorAll('.panel, .mark, .toast'))].filter((e) => e.checkVisibility({ visibilityProperty: true }) && !e.closest('.tip')).map((e) => ({ e, ...box(e) })).filter((x) => x.w > 1 && x.h > 1);
  const cross = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0.6 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0.6;
  for (const list of [buttons, panels]) list.forEach((a, i) => {
    if (a.l < -0.6 || a.t < -0.6 || a.r > W + 0.6 || a.b > H + 0.6) out.push(`außerhalb: ${name(a.e)}`);
    for (const b of list.slice(i + 1)) if (!a.e.contains(b.e) && !b.e.contains(a.e) && cross(a, b)) out.push(`Überlappung: ${name(a.e)} und ${name(b.e)}`);
  });
  for (const a of buttons) {
    const full = a.e.getBoundingClientRect(); // angeschnittene Zeilen in Rolllisten zählen mit voller Größe
    if (Math.min(full.width, full.height) < min - 0.6) out.push(`zu klein: ${name(a.e)} ${Math.round(full.width)}x${Math.round(full.height)}`);
    const top = document.elementFromPoint((a.l + a.r) / 2, (a.t + a.b) / 2);
    if (top && !a.e.contains(top) && !top.contains(a.e)) out.push(`verdeckt: ${name(a.e)} von ${name(top)}`);
  }
  for (const e of scope.querySelectorAll('button span, button b, .fam-h > span, .chip b, .who b, .sub, .place-t span')) if (e.checkVisibility() && !e.closest('.vh, .notes') && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && getComputedStyle(e).clipPath === 'none') out.push(`Text abgeschnitten: ${name(e)}`);
  // Vorräte und Kartenknopf brauchen sichtbar Luft
  const res = root.querySelector('.res'), bmap = root.querySelector('.bmap');
  if (!big && res?.checkVisibility() && bmap?.checkVisibility()) { const k = bmap.getBoundingClientRect(), v = res.getBoundingClientRect(), gap = Math.max(k.left - v.right, v.left - k.right); if (gap < 6) out.push(`Vorräte stoßen an den Kartenknopf: ${gap.toFixed(1)} px`); if (res.scrollWidth > res.clientWidth + 1) out.push('Vorräte laufen über'); }
  // freies Spielfeld: Anteil der Punkte, an denen nichts über der Karte liegt
  let free = 0, all = 0;
  for (let y = 8; y < H; y += 16) for (let x = 8; x < W; x += 16) { all++; if (document.elementFromPoint(x, y)?.id === 'view') free++; }
  if (!big && free / all < field) out.push(`Spielfeld nur zu ${Math.round((free / all) * 100)} % frei`);
  return { out: [...new Set(out)], n: buttons.length, free: Math.round((free / all) * 100) };
}

const browser = await launch();
let failed = 0;
for (const [fmt, opts] of formats) {
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), finger = !!opts.hasTouch, wide = opts.viewport.width >= 1000 && opts.viewport.height >= 600;
  page.on('pageerror', (e) => { failed++; console.log(fmt, 'FEHLER', String(e)); });
  page.on('console', (m) => { if (m.type() === 'error') { failed++; console.log(fmt, 'KONSOLE', m.text()); } });
  await page.goto(url);
  await enter(page);
  // die Umrechnung auf den Bildschirm gilt für das zuletzt gezeichnete Bild: auf langsamen Rechnern erst nach ein paar Bildern zielen
  const bilder = () => page.evaluate(() => new Promise((ok) => { let n = 4; const f = () => (n-- ? requestAnimationFrame(f) : ok()); f(); }));
  const press = async (sel) => { const l = page.locator(sel).first(); await (finger ? l.tap({ timeout: 60000 }) : l.click({ timeout: 60000 })); };
  const cdp = finger ? await ctx.newCDPSession(page) : null;
  const longPress = async (sel) => {
    const b = await page.locator(sel).first().boundingBox();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
    await page.waitForTimeout(800);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  /** Einheit oder Gebäude am Boden antippen */
  const poke = async (kind) => {
    await page.evaluate((k) => { const { game, renderer } = window.__gw, e = [...game.state.entities.values()].find((x) => x.side === 0 && x.kind === k); renderer.camera.x = e.x; renderer.camera.z = e.z + 4; }, kind);
    await page.waitForTimeout(700); await bilder();
    // Truppen können davorstehen: rund um die Mitte probieren, bis das Gebäude gewählt ist
    for (const [dx, dy] of [[0, 0], [0, 14], [-16, 6], [16, 6], [0, -16], [-24, 0], [24, 0], [0, -28], [18, -22], [-18, -22], [28, -10]]) {
      const p = await page.evaluate((k) => { const { game, renderer } = window.__gw, e = [...game.state.entities.values()].find((x) => x.side === 0 && x.kind === k); return renderer.worldToScreen(e.x, 1.5, e.z); }, kind);
      await (finger ? page.touchscreen.tap(p.x + dx, p.y + dy) : page.mouse.click(p.x + dx, p.y + dy));
      await page.waitForTimeout(250);
      const hit = await page.evaluate((k) => { const { game, ui } = window.__gw, l = [...ui.view.selected]; return l.length === 1 && game.state.entities.get(l[0])?.kind === k; }, kind);
      if (hit) return;
      if (await page.locator('.sel .mini').first().isVisible()) await press('.sel .mini');
      await page.waitForTimeout(350);
    }
    failed++; console.log(`FEHLT ${fmt} ${kind} lässt sich nicht antippen`);
  };
  const check = async (name, field = 0.3) => {
    await page.waitForTimeout(900);
    // auf den kleinsten Formaten ist anteilig weniger Feld frei
    const r = await page.evaluate(measure, { min: finger ? 44 : 32, field: Math.min(opts.viewport.width, opts.viewport.height) < 340 ? field * 0.6 : field });
    await page.screenshot({ path: `${dir}/${fmt}-${name}.png`, timeout: 120000 }); // Software-WebGL ist langsam
    failed += r.out.length;
    console.log(r.out.length ? 'FEHLT' : 'ok   ', `${fmt} ${name}: ${r.n} Bedienelemente, Spielfeld ${r.free} % frei`);
    for (const o of r.out) console.log('        ', o);
  };

  if (teil !== 'voelker') {
    await check('start', 0.5);
    // Ohne Auswahl gibt es keine Karten
    if (await page.locator('.hud .card:visible').count()) { failed++; console.log(`FEHLT ${fmt} Karten ohne Auswahl sichtbar`); }

    // Technikbaum in der Pause
    await press('.sys button[aria-label=Pause]');
    await press('.tech-d summary');
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/${fmt}-pause-technik.png`, timeout: 120000 });
    const wide2 = await page.evaluate(() => { const d = document.querySelector('.dlg'); return d.scrollWidth > d.clientWidth + 1 || document.querySelectorAll('.tech .step').length < 4; });
    if (wide2) { failed++; console.log(`FEHLT ${fmt} Technikbaum passt nicht in die Pause`); }
    await press('.over .prime');

    // Baufahrzeug wählen: am Handy stehen die Gebäudekarten in der Auswahl, am PC im Feld in der Mitte
    await press('.dock .crew');
    await check('baufahrzeug', 0.15);
    const plans = await page.locator(wide ? '.sheet .card[data-kind=kraftwerk]' : '.sel .card[data-kind=kraftwerk]').first().isVisible();
    if (!plans) { failed++; console.log(`FEHLT ${fmt} Baufahrzeug zeigt keine Gebäudekarten`); }
    if (await page.locator('.hud .card[data-kind=laster]:visible, .hud .card[data-kind=schuetzen]:visible').count()) { failed++; console.log(`FEHLT ${fmt} Baufahrzeug zeigt fremde Karten`); }
    await press(wide ? '.sheet .card[data-kind=kraftwerk]' : '.sel .card[data-kind=kraftwerk]');
    if (!finger) { const at = await page.evaluate(() => { const { game, renderer } = window.__gw, hq = [...game.state.entities.values()].find((e) => e.side === 0 && e.kind === 'kommando'); for (let r = 7; r < 24; r++) for (let a = 0; a < 6.28; a += 0.3) { const x = hq.x + Math.cos(a) * r, z = hq.z + Math.sin(a) * r, p = renderer.worldToScreen(x, 1, z); if (p.y > 120 && p.y < innerHeight - 260 && p.x > 380 && p.x < innerWidth - 60 && game.canPlace(0, 'kraftwerk', { x, z }).ok) return p; } }); await page.mouse.move(at.x, at.y); await page.waitForTimeout(200);
      const zoom = () => page.evaluate(() => [window.__gw.ui.view.ghost.dir, window.__gw.renderer.camera.dist]), z0 = await zoom();
      await page.mouse.wheel(0, 100); await page.waitForTimeout(300);
      const z1 = await zoom(); if (z1[0] !== (z0[0] + 1) % 4 || Math.abs(z1[1] - z0[1]) > 0.01) { failed++; console.log(`FEHLT ${fmt} Mausrad dreht nicht: ${z0} ${z1}`); }
      await check('bauvorschau', 0.3);
      await page.mouse.move(at.x, at.y); await page.mouse.click(at.x, at.y); }
    else {
      // Langes Drücken auf die Vorschau dreht sie, verschiebt sie aber nicht, und gebaut wird noch nichts
      const g0 = await page.evaluate(() => ({ ...window.__gw.ui.view.ghost }));
      const p = await page.evaluate(() => { const { renderer, ui } = window.__gw, g = ui.view.ghost; return renderer.worldToScreen(g.x, 1, g.z); });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] });
      await page.waitForTimeout(800);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(200);
      const g1 = await page.evaluate(() => ({ ...window.__gw.ui.view.ghost }));
      if (g1.dir === g0.dir || g1.x !== g0.x || g1.z !== g0.z) { failed++; console.log(`FEHLT ${fmt} langes Drücken dreht nicht: ${JSON.stringify([g0, g1])}`); }
      await check('bauvorschau', 0.3);
      if (await page.evaluate(() => [...window.__gw.game.state.entities.values()].some((e) => e.side === 0 && e.state === 'build'))) { failed++; console.log(`FEHLT ${fmt} Bau beginnt vor der Bestätigung`); }
      await press('.place .tool.main');
    }
    await page.waitForTimeout(500);
    const sent = await page.evaluate(() => [...window.__gw.game.state.entities.values()].filter((e) => e.side === 0 && e.kind === 'bauwagen' && e.state === 'build').length);
    if (!sent) { failed++; console.log(`FEHLT ${fmt} kein Baufahrzeug unterwegs zum Bauplatz`); }
    await check('bau-unterwegs', 0.15);
    // Bau beginnen lassen, alle abziehen: die Baustelle ruht und trägt ein Schild
    await page.evaluate(() => { const g = window.__gw.game, s = g.state, crew = () => [...s.entities.values()].filter((e) => e.side === 0 && e.kind === 'bauwagen'); for (let i = 0; i < 20 * 60 && ![...s.entities.values()].some((e) => e.side === 0 && e.isBuilding && e.progress > 0.2 && e.progress < 1); i++) g.step(); g.command(0, { type: 'stop', ids: crew().map((e) => e.id) }); for (let i = 0; i < 80; i++) g.step(); });
    await check('bau-ruht', 0.15);
    if (!(await page.locator('.sign').count())) { failed++; console.log(`FEHLT ${fmt} kein Schild über der ruhenden Baustelle`); }
    const site = await page.evaluate(() => { const { game, renderer } = window.__gw, e = [...game.state.entities.values()].find((x) => x.side === 0 && x.isBuilding && x.progress < 1); renderer.camera.x = e.x; renderer.camera.z = e.z + 4; return e.id; });
    // Kamera schieben, bis die Baustelle neben den Tafeln frei liegt
    for (const [dx, dz] of [[0, 4], [0, 10], [0, 16], [8, 4], [14, 4], [14, 12]]) {
      await page.evaluate(([id, x, z]) => { const { game, renderer } = window.__gw, e = game.state.entities.get(id); renderer.camera.x = e.x + x; renderer.camera.z = e.z + z; }, [site, dx, dz]);
      await page.waitForTimeout(700); await bilder();
      if (await page.evaluate((id) => { const { game, renderer } = window.__gw, e = game.state.entities.get(id), p = renderer.worldToScreen(e.x, 1, e.z); return [0, 30].every((d) => document.elementFromPoint(p.x, p.y + d)?.id === 'view'); }, site)) break;
    }
    // Kontextbefehl auf die eigene Baustelle: weiterbauen
    // Der Boden ist uneben: die Bildzeile suchen, die wirklich auf die Baustelle fällt
    const sp = await page.evaluate((id) => { const { game, renderer } = window.__gw, e = game.state.entities.get(id), p = renderer.worldToScreen(e.x, 1, e.z); let best = 1e9, y = p.y; for (let d = -90; d < 60; d += 2) { const g = renderer.screenToGround(p.x, p.y + d), f = g ? Math.hypot(g.x - e.x, g.z - e.z) : 1e9; if (f < best) { best = f; y = p.y + d; } } return { x: p.x, y: y - 6 }; }, site);
    await (finger ? page.touchscreen.tap(sp.x, sp.y) : page.mouse.click(sp.x, sp.y, { button: 'right' }));
    // der Befehl greift mit dem nächsten Spielschritt, auf langsamen Rechnern dauert das
    await page.waitForFunction((id) => [...window.__gw.game.state.entities.values()].some((e) => e.kind === 'bauwagen' && e.targetId === id && e.state === 'build'), site, { timeout: 3000 }).catch(() => {});
    if (!(await page.evaluate((id) => [...window.__gw.game.state.entities.values()].some((e) => e.kind === 'bauwagen' && e.targetId === id && e.state === 'build'), site))) { failed++; console.log(`FEHLT ${fmt} Befehl auf die Baustelle baut nicht weiter`, await page.evaluate(([id, p]) => { const { game, ui } = window.__gw, e = game.state.entities.get(id); return JSON.stringify({ p, oben: document.elementFromPoint(p.x, p.y)?.className || document.elementFromPoint(p.x, p.y)?.id, wahl: [...ui.view.selected].map((i) => game.state.entities.get(i)?.kind), bau: [e.x, e.z, e.progress], wagen: [...game.state.entities.values()].filter((x) => x.side === 0 && x.kind === 'bauwagen').map((x) => [x.x, x.z, x.state, x.targetId]) }); }, [site, sp])); await page.screenshot({ path: `${dir}/${fmt}-FEHLT-weiterbauen.png` }); }
    await press('.sel .mini');

    // Alles bauen, dann eine gemischte Truppe
    const built = await erect(page, ['kraftwerk', 'kraftwerk', 'kaserne', 'fabrik', 'lage']);
    if (Object.values(built).some((v) => !v)) { failed++; console.log(`FEHLT ${fmt} Basis: ${JSON.stringify(built)}`); }
    // Kraftwerk zeigt seinen Ausbau
    await page.evaluate(() => { window.__gw.game.state.players[0].salt = 9000; });
    await poke('kraftwerk');
    await check('kraftwerk', 0.15);
    await press('[data-ausbau=kraftwerk]');
    if (!(await page.evaluate(() => [...window.__gw.game.state.entities.values()].some((e) => e.side === 0 && e.kind === 'kraftwerk' && e.ausbau !== null)))) { failed++; console.log(`FEHLT ${fmt} Ausbau startet nicht`); }
    await press('.sel .mini');
    // Forschung im Lagezentrum, bevor Truppen davorstehen
    await page.evaluate(() => { const g = window.__gw.game, p = g.state.players[0], t = p.tech; p.salt = 9000; g.command(0, { type: 'research', tech: 'versorgung' }); t.gebaeude = 2; t.fahrzeuge = 4; });
    await poke('lage');
    await check('forschung', 0.15);
    if ((await page.locator('.tech-c').count()) !== (await page.evaluate(() => (window.__gw.game.state.mission ? 4 : 5)))) { failed++; console.log(`FEHLT ${fmt} Forschungskarten`); }
    await press('.sel .mini');
    await page.evaluate(() => {
      const g = window.__gw.game, s = g.state, me = s.players[0];
      const run = (sec) => { for (let i = 0; i < sec * 20; i++) g.step(); };
      me.salt = 60000;
      const from = { schuetzen: 'kaserne', raketen: 'kaserne', pioniere: 'kaserne', scharf: 'kaserne', spaeher: 'fabrik', panzer: 'fabrik', haubitze: 'fabrik' };
      const order = () => { for (const [kind, b] of Object.entries(from)) { const w = [...s.entities.values()].find((e) => e.side === 0 && e.kind === b); g.command(0, { type: 'train', buildingId: w.id, kind }); } };
      order(); run(75); order();
      me.salt = 12345;
    });
    await press('.dock .army');
    await check('armee');
    // Gruppen speichern: am Handy lange drücken, am PC Umschalt + Zahl
    if (finger) for (const n of [1, 2]) await longPress(`.group:nth-child(${n})`);
    else for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) await page.keyboard.press(`Shift+Digit${n}`);
    await check('gruppen');
    await press('.sel .unit[data-kind=pioniere]');
    await check('pioniere');
    await press('.sel .mini');
    if (finger) { await press('.group:nth-child(1)'); const n = await page.locator('.unit').count(); if (n < 7) { failed++; console.log(`FEHLT ${fmt} Gruppe 1 holt nur ${n} Arten zurück`); } await press('.sel .mini'); }
    for (const b of ['kommando', 'kaserne', 'fabrik']) {
      // auf langsamen Rechnern ist die Warteschlange sonst schon leer
      await page.evaluate((k) => { const g = window.__gw.game, e = [...g.state.entities.values()].find((x) => x.side === 0 && x.kind === k); if (k !== 'kommando') while (e.queue.length < 3 && g.command(0, { type: 'train', buildingId: e.id, kind: k === 'kaserne' ? 'pioniere' : 'panzer' }).ok); }, b);
      await poke(b);
      await check(b, 0.15);
      if (b !== 'kommando' && !(await page.locator('.slot:not(.free)').count())) { failed++; console.log(`FEHLT ${fmt} Warteschlange nicht zu sehen: ${b}`); }
      if (finger && b === 'fabrik') {
        // Tooltip durch langes Drücken, muss danach von selbst verschwinden
        await longPress(wide ? '.sheet .card' : '.sel .card');
        if (!(await page.locator('.hud > .tip').isVisible())) { failed++; console.log(`FEHLT ${fmt} langes Drücken zeigt keinen Tooltip`); }
        await check('tooltip', 0.1);
        await page.waitForTimeout(1800);
        if (await page.locator('.hud > .tip').isVisible()) { failed++; console.log(`FEHLT ${fmt} Tooltip bleibt offen`); }
      }
      await press('.sel .mini');
    }

    // Kommandofähigkeiten: Abklingzeit, bereit, Zielwahl
    await check('faehigkeiten-warten');
    await page.evaluate(() => { const { game, renderer } = window.__gw, s = game.state, me = s.players[0], hq = [...s.entities.values()].find((e) => e.side === 0 && e.kind === 'kommando'); for (let i = 0; i < 20 * 80 && me.powers.some((p) => p.ready > 0); i++) game.step(); me.salt = 9000; renderer.camera.x = hq.x; renderer.camera.z = hq.z; });
    await check('faehigkeiten-bereit');
    await press('.power[data-power=aufklaerung]');
    if (!finger) await page.mouse.move(opts.viewport.width / 2, opts.viewport.height / 3);
    await check('faehigkeit-ziel');
    if (finger) await press('.place .tool.main'); else await page.mouse.click(opts.viewport.width / 2, opts.viewport.height / 3);
    await page.waitForTimeout(400);
    if (!(await page.evaluate(() => window.__gw.game.state.players[0].powers[0].ready > 0))) { failed++; console.log(`FEHLT ${fmt} Fähigkeit wurde nicht ausgelöst`); }
    await check('faehigkeit-laeuft');
    await page.evaluate(() => { const { game, ui, renderer } = window.__gw, c = renderer.camera; ui.handleEvents([{ type: 'power', side: 1, power: 'trommelfeuer', x: c.x, z: c.z }, { type: 'power', side: 1, power: 'konvoi', x: 5, z: 5 }]); void game; });
    await check('faehigkeit-gegner');

    // Superwaffen beider Seiten: dritter Knopf und Countdown des Gegners stehen dauerhaft im Bild
    await page.evaluate(() => {
      const g = window.__gw.game, own = { halmark: 'blockwerk', varnholt: 'grubenkopf', thalvor: 'schwarmhof' };
      for (const side of [0, 1]) {
        const c = g.starts[side]; g.placeBuilding(own[g.state.factions[side]], side, { x: c.x + 12, z: c.z });
      }
      g.step();
    });
    await page.waitForTimeout(600);
    for (const c of ['.power.super', '.foe-super']) if (!(await page.locator(c).first().isVisible())) { failed++; console.log(`FEHLT ${fmt} Superwaffe: ${c}`); }
    await check('superwaffen');
    // Das Bauwerk selbst bietet seine Superwaffe an
    const waehle = (an) => page.evaluate((an) => { const { game, ui } = window.__gw, sel = ui.view.selected, b = [...game.state.entities.values()].find((e) => e.side === 0 && ['blockwerk', 'grubenkopf', 'schwarmhof'].includes(e.kind)); sel.clear(); if (an && b) sel.add(b.id); }, an);
    await waehle(true); await page.waitForTimeout(600);
    if (!(await page.locator('.do-superwaffe').isVisible())) { failed++; console.log(`FEHLT ${fmt} Superwaffe am Bauwerk`); }
    await check('superwaffe-bauwerk'); await waehle(false); await page.waitForTimeout(300);

    // Aufsätze: ein Fahrzeug allein gewählt bietet sie als Karten an, während der Montage läuft der Balken
    const traeger = (an) => page.evaluate((an) => {
      const { game, ui } = window.__gw, sel = ui.view.selected; sel.clear(); if (!an) return;
      const c = game.starts[0], art = { halmark: 'transport', varnholt: 'bastion', thalvor: 'panzer' }[game.state.factions[0]], u = game.addUnit(art, 0, c.x + 6, c.z + 6);
      if (an === 'lauf') game.command(0, { type: 'aufsatz', id: u.id, aufsatz: { transport: 'geschuetzkorb', bastion: 'flakkranz', panzer: 'schussdrohne' }[art] });
      game.step(); sel.add(u.id);
    }, an);
    for (const an of ['frei', 'lauf']) {
      await traeger(an); await page.waitForTimeout(600);
      if (!(await page.locator('.card[data-aufsatz]').first().isVisible())) { failed++; console.log(`FEHLT ${fmt} Aufsatz ${an}`); }
      await check(`aufsatz-${an}`);
    }
    await traeger(null); await page.waitForTimeout(300);

    // Bauplatz
    await press('.dock .crew');
    await press('.card[data-kind=turm]');
    if (!finger) await page.mouse.move(opts.viewport.width / 2, opts.viewport.height / 3);
    await check('bauplatz');
    if (finger) await press('.place .tool'); else await page.keyboard.press('Escape');
    await press('.sel .mini');

    if (!wide) { await press('.bmap'); await check('karte-gross'); await press('.map-x'); }
    else if (!finger) { await press('.dock .crew'); await page.locator('.card').first().hover(); await check('tooltip'); await page.mouse.move(600, 300); }

    // Mission: Ziele rundum, Funk und Meldungen zugleich
    await page.evaluate(() => {
      const { game, ui } = window.__gw, s = game.state, m = s.map.size, c = window.__gw.renderer.camera;
      const o = (id, text, x, z, optional = false) => ({ id, text, optional, status: 'offen', progress: { now: 1, goal: 4 }, timeLeft: id === 'a' ? 95 : null, marker: { x, z, r: 9 } });
      s.mission = {
        id: 'weisse-pfanne', gleisbruch: [], zugbasis: null, grube: null, fracht: null, licht: null, eis: null, weichen: [], viadukt: null, allowed: { buildings: ['kraftwerk', 'salzwerk', 'kaserne', 'fabrik', 'turm'], units: ['bauwagen', 'laster', 'schuetzen', 'raketen', 'spaeher', 'panzer', 'haubitze', 'pioniere', 'bastion'] },
        objectives: [o('a', 'Halte die alte Funkstation bis zum nächsten Zug', 12, 12), o('b', 'Zerstöre den Vorposten', m - 12, 14), o('c', 'Bringe zwei Förderlaster zum Sammelplatz', m - 14, m - 14, true), { ...o('d', 'Verliere keinen Förderlaster', 0, 0, true), marker: null }],
      };
      c.x = m / 2; c.z = m / 2;
      ui.handleEvents([{ type: 'radio', speaker: 'brandt', text: 'Der Zug steht noch am Pass. Halte die Weiche frei, bis er vorbei ist, dann rückst du nach.' }, { type: 'underAttack', side: 0, x: 20, z: 20 }]);
    });
    await press('.dock .army');
    await check('mission', 0.25);
    // bei 320 Pixeln Breite lassen Funkspruch und Auswahl zusammen keinen Platz, der Pfeil kommt nach dem Funkspruch wieder
    if (opts.viewport.width >= 340 && await page.locator('.mark:visible').count() === 0) { failed++; console.log(`FEHLT ${fmt} kein Richtungspfeil`); }
    // Ein Druck auf den Funkspruch schließt ihn
    const rb = await page.locator('.radio').boundingBox();
    if (!rb) { failed++; console.log(`FEHLT ${fmt} Funkspruch nicht zu sehen`); }
    else {
      await (finger ? page.touchscreen.tap(rb.x + rb.width / 2, rb.y + rb.height / 2) : page.mouse.click(rb.x + rb.width / 2, rb.y + rb.height / 2));
      await page.waitForTimeout(200);
      if (await page.locator('.radio').count()) { failed++; console.log(`FEHLT ${fmt} Funkspruch lässt sich nicht schließen`); }
    }
    const head = page.locator('.objs button').first();
    if (await head.count() && (await head.getAttribute('aria-expanded')) !== 'true') { await press('.objs button'); await check('mission-ziele', 0.2); }
    if (!wide) { await page.evaluate(() => { const h = document.querySelector('.objs button[aria-expanded=true]'); h?.click(); }); if (!(await page.locator('.dock .crew').isVisible())) await press('.sel .mini'); await press('.dock .crew'); await check('mission-bauen', 0.15); await press('.sel .mini'); }
    // Rettung aus der Grube mit allen Zuständen, danach die Frachtzeile
    await page.evaluate(() => {
      const m = window.__gw.game.state.mission, S = (name, rest, luft, an, aus = false) => ({ name, id: -1, rest, von: 300, an, luft, aus });
      m.grube = { schaechte: [S('Nordschacht', 212, 0.8, true), S('Mittelschacht', 280, 0.2, false), S('Südschacht', 0, 0, false, true)], zugleich: 2, strom: false, gerettet: 412, gesamt: 811 };
    });
    await page.waitForTimeout(300);
    // langsame Rechner zeichnen manchmal nur ein Bild je Sekunde
    await page.waitForFunction(() => document.querySelectorAll('.gr-k').length === 3, null, { timeout: 8000 }).catch(() => {});
    if ((await page.locator('.gr-k').count()) !== 3) { failed++; console.log(`FEHLT ${fmt} Schachtknöpfe`); }
    await check('mission-grube', 0.15);
    await page.evaluate(() => { const m = window.__gw.game.state.mission; m.grube = null; m.fracht = { heim: 3, rest: 5 }; });
    await page.waitForTimeout(300);
    await check('mission-fracht', 0.15);
    // Fahren ohne Licht samt Wachen, reißendes Eis mit gehaltener Weiche, angeschlagenes Viadukt
    await page.evaluate(() => { const m = window.__gw.game.state.mission; m.fracht = null; m.licht = { an: false }; m.wache = { r: 9, stand: 0.4, alarm: false }; });
    await page.waitForTimeout(300);
    await page.locator('.licht').waitFor({ timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(500);
    if (!(await page.locator('.licht').isVisible())) { failed++; console.log(`FEHLT ${fmt} Lichtschalter`); }
    await check('mission-licht', 0.15);
    await page.evaluate(() => { const s = window.__gw.game.state, m = s.mission, c = window.__gw.renderer.camera; m.wache = null; m.licht = null; m.eis = { x: c.x, z: c.z, r: 14, riss: 0.8 }; m.weichen = [{ gleis: 'a', x: c.x + 6, z: c.z, r: 5, an: true }, { gleis: 'b', x: c.x - 9, z: c.z, r: 5, an: false }]; });
    // das Eis lädt beim ersten Bild seinen eigenen Shader
    await page.locator('.wache.eis').waitFor({ timeout: 8000 }).catch(() => {});
    if (!(await page.locator('.wache.eis').isVisible())) { failed++; console.log(`FEHLT ${fmt} Eiswarnung`); }
    await check('mission-eis', 0.15);
    await page.evaluate(() => { const m = window.__gw.game.state.mission; m.eis = null; m.weichen = []; m.viadukt = { hp: 1700, maxHp: 6000 }; });
    await page.waitForTimeout(300);
    await page.waitForFunction(() => document.querySelector('.wache.viadukt')?.innerText.trim() === 'Viadukt 29 %', null, { timeout: 8000 }).catch(() => {});
    if ((await page.locator('.wache.viadukt').innerText()).trim() !== 'Viadukt 29 %') { failed++; console.log(`FEHLT ${fmt} Viaduktanzeige`); }
    await check('mission-viadukt', 0.15);
    await page.evaluate(() => { window.__gw.game.state.mission.viadukt = null; });
    await page.evaluate(() => { const g = window.__gw.game, m = g.state.mission; m.allowed = { buildings: [], units: [] }; for (const e of g.state.entities.values()) if (e.side === 0 && e.isBuilding) g.command(0, { type: 'sell', buildingId: e.id }); });
    await check('mission-ohne-bau');
    const left = await page.evaluate(() => ['.sheet', '.hud .card', '.salt'].filter((q) => document.querySelector(q)?.checkVisibility()));
    if (left.length) { failed++; console.log(`FEHLT ${fmt} ohne Bauerlaubnis noch sichtbar: ${left}`); }
  }
  // Andere Völker: Karten, Tasten und gesperrte Einheiten am Anfang
  if (teil !== 'basis') for (const nation of ['varnholt', 'thalvor']) {
    await page.goto('about:blank'); await page.goto(url); await enter(page, nation, { varnholt: 'oase', thalvor: 'stadt' }[nation], { varnholt: 'sandsturm', thalvor: 'nebel' }[nation]);
    await check(`${nation}-start`, 0.45);
    // Umwelt: alle Punkte gehalten, Sturm und Meldungen, dann die Erklärungen und ein besetztes Haus
    await page.evaluate(() => {
      const { game: g, ui } = window.__gw, s = g.state, u = s.umwelt;
      for (let i = 0; i < 20 * 300 && u.staerke < 0.99; i++) g.step();
      g.drainEvents(); for (const e of [...s.entities.values()]) if (e.side === 1 && !e.isBuilding) s.entities.delete(e.id); s.points.forEach((p) => { p.side = 0; });
      ui.handleEvents([{ type: 'wetter', art: u.wetter, auf: true }, { type: 'punkt', id: s.points[0].id, art: s.points[0].art, side: 0, vorher: 1, x: s.points[0].x, z: s.points[0].z }]);
    });
    // der Zähler hüpft beim Hochzählen kurz: erst danach messen
    await page.waitForTimeout(900); await page.evaluate(() => Promise.all([...document.querySelectorAll('.um')].map((e) => Promise.allSettled(e.getAnimations().map((x) => x.finished)))));
    await check(`${nation}-umwelt`, 0.4);
    if (!(await page.locator('.umw').innerText()).includes('3/3')) { failed++; console.log(`FEHLT ${fmt} gehaltene Punkte werden nicht gezählt`); }
    for (const q of ['.um:nth-child(1)', '.um:nth-child(2)']) {
      if (finger) await longPress(q); else { await page.locator(q).hover(); await page.waitForTimeout(500); }
      if (!(await page.locator('.hud > .tip').isVisible())) { failed++; console.log(`FEHLT ${fmt} keine Erklärung an ${q}`); }
      await page.screenshot({ path: `${dir}/${fmt}-${nation}-tipp-${q.includes('1') ? 'wetter' : 'rohstoff'}.png`, timeout: 120000 });
      await page.waitForTimeout(finger ? 2600 : 0);
    }
    const from = await page.evaluate(() => { const c = window.__gw.renderer.camera; return [c.x, c.z]; });
    await press('.um:nth-child(2)'); await page.waitForTimeout(1500);
    if (await page.evaluate(([x, z]) => { const c = window.__gw.renderer.camera; return Math.hypot(c.x - x, c.z - z) < 5; }, from)) { failed++; console.log(`FEHLT ${fmt} Rohstoffknopf springt nicht`); }
    if (!finger) await page.mouse.move(600, 300);
    // der Schwenk zum Punkt muss zu Ende sein, sonst zieht er die Kamera gleich wieder weg
    await page.waitForFunction(() => { const c = window.__gw.renderer.camera, w = window, still = w.__alt && Math.hypot(c.x - w.__alt[0], c.z - w.__alt[1]) < 0.01; w.__alt = [c.x, c.z]; return still; }, null, { polling: 400, timeout: 30000 });
    await page.evaluate(() => {
      const { game: g, renderer: r } = window.__gw, s = g.state, h = s.houses.values().next().value, a = [1, 2].map(() => g.addUnit('schuetzen', 0, h.x, h.z + h.d / 2 + 5));
      g.command(0, { type: 'enter', ids: a.map((e) => e.id), targetId: h.id });
      for (let i = 0; i < 20 * 30 && (s.entities.get(h.id)?.aboard ?? 0) < 2; i++) g.step();
      r.camera.x = h.x; r.camera.z = h.z + 4;
    });
    await poke('haus');
    await check(`${nation}-haus`, 0.3);
    await press('.sel .mini');
    await erect(page, ['kaserne', 'fabrik']);
    let cards = 0, shut = 0; const keys = [];
    for (const b of ['kaserne', 'fabrik']) {
      await poke(b); await check(`${nation}-${b}`, 0.15);
      const q = await page.evaluate(() => { const c = [...document.querySelectorAll('.hud .card')].filter((e) => e.checkVisibility()); return { n: c.length, shut: c.filter((e) => e.classList.contains('barred')).length, keys: c.map((e) => e.querySelector(':scope > kbd').textContent).filter(Boolean), side: window.__gw.game.state.factions[0] }; });
      cards += q.n; shut += q.shut; keys.push(...q.keys); if (q.side !== nation) cards = -99;
      await press('.sel .mini');
    }
    // Das Werk mit den eigenen Waffen: Halmark hat zwei Karten (die Fernlanze nur unter Vessin), Varnholt drei, Thalvor unter Aydar drei
    const werk = { halmark: ['geschuetz', 2], varnholt: ['schmiede', 3], thalvor: ['flugplatz', 3] }[nation];
    await erect(page, [werk[0]]); await poke(werk[0]); await check(`${nation}-${werk[0]}`, 0.15);
    { const n = await page.evaluate(() => [...document.querySelectorAll('.hud .card')].filter((e) => e.checkVisibility()).length); if (n !== werk[1]) { failed++; console.log(`FEHLT ${fmt} ${nation} ${werk[0]}: ${n} Karten`); } }
    await press('.sel .mini');
    const soll = { halmark: 16, varnholt: 17, thalvor: 17 }[nation]; // Flinz hat den Maulwurf dazu, Aydar die Schildwache
    if (cards !== soll || shut < 1 || (!finger && new Set(keys).size !== soll)) { failed++; console.log(`FEHLT ${fmt} ${nation} Karten: ${JSON.stringify({ cards, shut, keys })}`); }
    await press('.sys button[aria-label=Pause]');
    if ((await page.locator('.chef-line .face').count()) !== 2) { failed++; console.log(`FEHLT ${fmt} Kommandanten in der Pause`); }
    await page.screenshot({ path: `${dir}/${fmt}-${nation}-pause.png`, timeout: 120000 });
  }
  await ctx.close();
}
await browser.close();
console.log(failed ? `${failed} Mängel` : 'Alles in Ordnung');
process.exit(failed ? 1 : 0);
