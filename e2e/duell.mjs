// Zwei Browser spielen gegeneinander: PC eröffnet, Handy tritt über den Einladungslink bei. Mit eigener Vermittlung, ohne Internet:
//   npx peerjs --port 9100 --host 127.0.0.1 &
//   VITE_VERMITTLER=localhost:9100 npx vite build --outDir /tmp/duell && npx vite preview --outDir /tmp/duell --port 5191 &
//   URL=http://localhost:5191/ node e2e/duell.mjs
import { mkdirSync } from 'node:fs';
import { launch, ready } from './helfer.mjs';

mkdirSync('e2e/shots', { recursive: true });
const URL = process.env.URL ?? 'http://localhost:5191/', errors = [];
const check = (name, ok, info = '') => { console.log(ok ? 'ok   ' : 'FEHLT', name, info); if (!ok) errors.push(name); };
const [bp, bh] = await Promise.all([launch(), launch()]);
const seite = async (b, wer, o) => {
  const p = await (await b.newContext({ deviceScaleFactor: 1, ...o })).newPage();
  p.on('pageerror', e => errors.push(`${wer}: ${e}`)); p.on('console', m => m.type() === 'error' && !/WebSocket|ERR_/.test(m.text()) && errors.push(`${wer}: ${m.text()}`));
  return p;
};
const pc = await seite(bp, 'pc', { viewport: { width: 1280, height: 720 } }), handy = await seite(bh, 'handy', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const bild = (p, n) => p.screenshot({ path: `e2e/shots/duell-${n}.png` });

await pc.goto(URL + '#debug');
await bild(pc, 'menue');
await pc.getByRole('button', { name: /^Mehrspieler/ }).click(); await bild(pc, 'wahl');
await pc.getByRole('button', { name: 'Raum einrichten' }).click();
await pc.locator('[data-map=paesse]').click(); await pc.locator('[aria-label=Kartengröße] >> text=Klein').click(); await pc.locator('[aria-label=Wetter] [data-wert=klar]').click();
await bild(pc, 'einrichten');
await pc.getByRole('button', { name: 'Raum öffnen' }).click();
await pc.waitForFunction(() => /^[A-Z2-9]{6}$/.test(document.querySelector('.code')?.textContent ?? ''), null, { timeout: 20000 });
const code = await pc.locator('.code').textContent(); check('Raum hat einen Code', true, code);
await bild(pc, 'raum');
await handy.goto(`${URL}#raum=${code}`);
await handy.getByRole('radiogroup', { name: 'Dein Volk' }).waitFor({ timeout: 30000 });
check('Volk des Gastgebers ist gesperrt', await handy.locator('[data-nation=halmark]').isDisabled());
await handy.locator('[data-nation=thalvor]').tap(); await bild(handy, 'beitreten');
check('Starten geht erst, wenn der Gast bereit ist', await pc.getByRole('button', { name: 'Partie starten' }).isDisabled());
await handy.getByRole('button', { name: 'Bereit', exact: true }).tap();
await pc.waitForFunction(() => !document.querySelector('.scr-f .btn.prime:not([hidden])').disabled); await bild(pc, 'bereit');
// debug-Zugang für den Gast: sein Link trägt den Code statt #debug
await handy.evaluate(() => history.replaceState(history.state, '', '#debug'));
await pc.getByRole('button', { name: 'Partie starten' }).click();
await Promise.all([ready(pc), ready(handy)]);
const stand = p => p.evaluate(() => { const { game: g, renderer: r } = window.__gw, s = g.state, z = side => [...s.entities.values()].find(e => e.side === side && e.kind === 'kommando');
  return { tick: s.tick, ich: g.ich, volk: s.factions, kamera: ['x', 'z'].map(k => Math.round(r.camera[k])), zentrale: [z(0), z(1)].map(e => [Math.round(e.x), Math.round(e.z)]), rtt: Math.round(g.rtt), vorlauf: g.vorlauf, entzweit: g.entzweit, salz: s.players.map(p => Math.round(p.salt)) }; });
await pc.waitForFunction(() => window.__gw.game.state.time > 4, null, { timeout: 60000 });
const a = await stand(pc), b = await stand(handy);
check('Jeder führt seine Seite', a.ich === 0 && b.ich === 1 && b.volk[1] === 'thalvor', JSON.stringify(b));
check('Handy blickt auf die eigene Basis', Math.hypot(b.kamera[0] - b.zentrale[1][0], b.kamera[1] - b.zentrale[1][1]) < 15);
await Promise.all([bild(pc, 'spiel-pc'), bild(handy, 'spiel-handy')]);

// Handy: Baufahrzeug über den Knopf wählen, Kraftwerk mit Touch bauen
await handy.getByRole('button', { name: /baufahrzeug/i }).first().tap(); await handy.waitForTimeout(500);
await handy.getByRole('button', { name: /^Kraftwerk/ }).first().tap(); await handy.waitForTimeout(500);
await bild(handy, 'bauen'); await handy.getByRole('button', { name: /Hier bauen/ }).tap();
const baut = p => p.waitForFunction(() => [...window.__gw.game.state.entities.values()].filter(e => e.side === 1 && e.kind === 'kraftwerk').length === 2, null, { timeout: 60000 }).then(() => true, () => false);
check('Bau des Gastes kommt auf beiden Geräten an', (await Promise.all([baut(pc), baut(handy)])).every(Boolean));
// PC: Laster anwählen und Einheit per Befehl schicken
await pc.evaluate(() => { const g = window.__gw.game, u = [...g.state.entities.values()].filter(e => e.side === 0 && !e.isBuilding && !['laster', 'bauwagen'].includes(e.kind)); g.command(0, { type: 'move', ids: u.map(e => e.id), to: { x: 80, z: 80 }, attackMove: true }); });
await pc.waitForTimeout(3000);
const lauf = p => p.evaluate(() => { const g = window.__gw.game; return [...g.state.entities.values()].filter(e => e.side === 0 && e.state === 'move').length; });
check('Marsch des Gastgebers läuft beim Gast', await lauf(handy) > 0);
// Menü hält die Partie nicht an
await pc.keyboard.press('Escape'); await pc.waitForTimeout(400); if (!await pc.locator('.dlg').count()) { await pc.keyboard.press('Escape'); await pc.waitForTimeout(400); }
await bild(pc, 'menue-im-spiel');
const t0 = (await stand(pc)).tick; await pc.waitForTimeout(1500); check('Menü hält die Partie nicht an', (await stand(pc)).tick > t0);
await pc.locator('.dlg').getByRole('button', { name: 'Weiter' }).click();
// Verbindung kappen: beide warten, danach geht es weiter
const vorher = await pc.evaluate(() => { const l = window.__verbindungen, zu = () => { for (const c of l) c.close(); }; zu(); const t = setInterval(zu, 50); setTimeout(() => clearInterval(t), 5000); return l.length; });
await pc.locator('.warte').waitFor({ timeout: 8000 }).then(() => check('Hinweis beim Abbruch', true), () => check('Hinweis beim Abbruch', false));
await bild(pc, 'abbruch');
const t1 = (await stand(pc)).tick; await pc.waitForTimeout(1000); check('Partie steht solange', (await stand(pc)).tick === t1);
const weiter = await pc.waitForFunction(t => window.__gw.game.state.tick > t + 60, t1, { timeout: 40000 }).then(() => true, () => false);
check('Nach dem Abbruch geht es über eine neue Verbindung weiter', weiter && await pc.evaluate(n => window.__verbindungen.length > n, vorher));
const c = await stand(pc), d = await stand(handy);
check('Kein Auseinanderlaufen', !c.entzweit && !d.entzweit, `PC ${c.tick}, Handy ${d.tick}, Laufzeit ${c.rtt} ms, Vorlauf ${c.vorlauf}`);
// Aufgeben und Revanche
await handy.evaluate(() => window.__gw.game.aufgeben());
await Promise.all([pc, handy].map(p => p.getByRole('button', { name: 'Revanche' }).waitFor({ timeout: 20000 })));
await Promise.all([bild(pc, 'ende-pc'), bild(handy, 'ende-handy')]);
check('Sieger und Verlierer', /gewonnen/.test(await pc.locator('.dlg h2').textContent()) && /verloren/.test(await handy.locator('.dlg h2').textContent()));
await pc.getByRole('button', { name: 'Revanche' }).click(); await handy.getByRole('button', { name: 'Revanche' }).tap();
await Promise.all([pc, handy].map(p => p.waitForFunction(() => window.__gw.game.nr === 2 && window.__gw.game.state.time > 1, null, { timeout: 90000 })));
check('Revanche läuft', true);
// Zurück in den Raum und Raum verlassen
await handy.goBack(); await handy.waitForTimeout(500); await handy.goBack();
await pc.getByRole('button', { name: 'Zum Raum' }).click({ timeout: 20000 });
await pc.locator('.gegenueber').waitFor(); await handy.locator('.gegenueber').waitFor(); await handy.waitForTimeout(500);
check('Beide wieder im Raum', await handy.getByRole('button', { name: 'Bereit', exact: true }).isEnabled());
await handy.getByRole('button', { name: 'Zurück' }).tap(); await pc.waitForTimeout(1500); await bild(pc, 'allein');
check('Gastgeber sieht den Einladungscode wieder', await pc.locator('.code').isVisible());
await Promise.all([bp.close(), bh.close()]);
if (errors.length) { console.log('Fehler:', errors); process.exit(1); }
