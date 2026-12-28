import { describe, expect, it } from 'vitest';
import { UNITS, WETTER } from '../src/shared/data';
import type { SaveGame } from '../src/shared/types';
import { createGame, loadGame } from '../src/sim';
import type { World } from '../src/sim/world';
import { rival } from './duel';
import { flat, make, run } from './helpers';

const NEBEL = { wetter: 'nebel', jahreszeit: 'herbst' } as const;
/** gesehene Kacheln einer Seite */
const gesehen = (w: World, side: 0 | 1): number => w.fogs[side].reduce((n, v) => n + (v === 2 ? 1 : 0), 0);

describe('Wetter', () => {
  it('zieht mehrmals weich auf und ab und ist aus dem Seed vorherbestimmt', () => {
    const lauf = (seed: number) => {
      const w = make(seed, 'normal', false, NEBEL), ev: { auf: boolean; t: number }[] = [], u = w.state.umwelt;
      let sprung = 0, alt = 0, voll = 0;
      run(w, 900, () => {
        for (const e of w.drainEvents()) if (e.type === 'wetter') ev.push({ auf: e.auf, t: w.state.time });
        sprung = Math.max(sprung, Math.abs(u.staerke - alt)); alt = u.staerke; voll = Math.max(voll, u.staerke);
        if (w.state.tick % 20 === 0) expect(u.sicht).toBeCloseTo(1 - (1 - WETTER.nebel.sicht) * u.staerke);
      });
      return { ev, sprung, voll };
    };
    for (const seed of [1, 2, 3]) {
      const { ev, sprung, voll } = lauf(seed);
      expect(ev[0]!.t).toBeGreaterThanOrEqual(90);
      expect(ev[0]!.t).toBeLessThanOrEqual(181);
      expect(ev.length).toBeGreaterThan(5);
      ev.forEach((e, i) => expect(e.auf).toBe(i % 2 === 0));
      expect(voll).toBe(1);
      expect(sprung).toBeLessThan(0.01);
    }
    expect(lauf(4).ev).toEqual(lauf(4).ev);
    expect(lauf(5).ev).not.toEqual(lauf(4).ev);
  }, 30000);
  it('unpassendes Wetter wird klar; Missionen haben ihre eigene Stimmung', () => {
    expect(make(1, 'normal', false, { wetter: 'schneesturm', jahreszeit: 'sommer' }).state.umwelt.wetter).toBe('klar');
    expect(make(1, 'normal', false, { wetter: 'schneesturm', jahreszeit: 'winter', tageszeit: 'nacht' }).state.umwelt).toMatchObject({ wetter: 'schneesturm', jahreszeit: 'winter', tageszeit: 'nacht' });
    expect(make(1, 'normal', false, { ...NEBEL, tageszeit: 'mittag', mission: 'letzte-schicht' }).state.umwelt).toEqual({ tageszeit: 'nacht', jahreszeit: 'herbst', wetter: 'klar', staerke: 0, sicht: 1 });
  });
  it('verkürzt die Sicht beider Seiten gleich, für Einheiten und Gebäude', () => {
    const w = flat(NEBEL), t = w.state.umwelt;
    for (const s of [0, 1] as const) w.addUnit('panzer', s, s ? 110 : 50, 80);
    run(w, 1);
    const klar = [gesehen(w, 0), gesehen(w, 1)];
    // die Basen liegen spiegelgleich, runden an Kachelkanten aber in verschiedene Richtungen
    expect(Math.abs(klar[0]! - klar[1]!)).toBeLessThan(5);
    const weit = UNITS.panzer.sight - 2.5;
    expect(w.tileSeen(0, 50 + weit, 80)).toBe(2);
    for (let i = 0; i < 400 && t.staerke < 1; i++) run(w, 1);
    run(w, 1);
    expect(t.sicht).toBeCloseTo(WETTER.nebel.sicht);
    const trueb = [gesehen(w, 0), gesehen(w, 1)];
    expect(Math.abs(trueb[0]! - trueb[1]!)).toBeLessThan(5);
    expect(trueb[0]! / klar[0]!).toBeLessThan(0.6);
    expect(w.tileSeen(0, 50 + weit, 80)).toBe(1);
    // erkundete Gebiete von Missionen und Fähigkeiten bleiben ausgenommen
    w.state.zones.push({ id: 1, power: 'aufklaerung', side: 0, x: 80, z: 130, r: 22, from: 0, until: 1e9 });
    w.refreshFog(0);
    expect(w.tileSeen(0, 80, 110)).toBe(2);
  });
  it('lässt Bodenfahrzeuge nachts mit Scheinwerfern weiter sehen, beide Seiten gleich, Trupps nicht', () => {
    const w = flat({ tageszeit: 'nacht' }), tag = flat({ tageszeit: 'mittag' }), rand = UNITS.panzer.sight + 3;
    for (const v of [w, tag]) { v.addUnit('panzer', 0, 50, 80); v.addUnit('panzer', 1, 110, 80); v.addUnit('schuetzen', 0, 50, 130); v.refreshFog(0); v.refreshFog(1); }
    expect([w.tileSeen(0, 50 + rand, 80), w.tileSeen(1, 110 - rand, 80)]).toEqual([2, 2]);
    expect([tag.tileSeen(0, 50 + rand, 80), tag.tileSeen(1, 110 - rand, 80)]).toEqual([0, 0]);
    expect(w.tileSeen(0, 50 + rand, 130)).not.toBe(2);
  });
  it('gibt in der Nachtfahrt ohne Licht keine weitere Sicht', () => {
    const w = flat({ tageszeit: 'nacht' }), rand = UNITS.panzer.sight + 3, licht = { an: false };
    w.addUnit('panzer', 0, 50, 80); (w.state as { mission: unknown }).mission = { licht };
    w.refreshFog(0); expect(w.tileSeen(0, 50 + rand, 80)).toBe(0);
    licht.an = true; w.refreshFog(0); expect(w.tileSeen(0, 50 + rand, 80)).toBe(2);
  });
  it('macht den Nebel des Krieges nicht teurer', () => {
    const w = flat(NEBEL);
    for (let i = 0; i < 120; i++) w.addUnit('schuetzen', 0, 30 + (i % 12) * 8, 30 + Math.floor(i / 12) * 10);
    const messen = (): number => { let ms = Infinity; for (let k = 0; k < 8; k++) { const t0 = performance.now(); for (let i = 0; i < 200; i++) w.refreshFog(0); ms = Math.min(ms, (performance.now() - t0) / 200); } return ms; };
    const klar = messen();
    // mitten im Übergang ändert sich der Radius dauernd
    w.state.umwelt.sicht = 0.83;
    const trueb = messen();
    console.log(`Sicht für 120 Einheiten: klar ${klar.toFixed(3)} ms, im Nebel ${trueb.toFixed(3)} ms`);
    expect(trueb).toBeLessThan(klar * 1.5 + 0.05);
  });
});

describe('Speichern mit Wetter, Punkten und Häusern', () => {
  const stand = (g: World): string => JSON.stringify([g.state.time, g.state.players, g.state.umwelt, g.state.points, [...g.state.houses.values()], [...g.state.fog], [...g.units, ...g.buildings].map((e) => ({ ...e, beiwaffe: e.beiwaffe && { ...e.beiwaffe, host: e.id }, riders: e.riders.map((r) => ({ ...r, host: e.id })) }))]);
  for (const [map, wetter] of [['stadt', 'nebel'], ['oase', 'sandsturm'], ['hochgebirge', 'schneesturm'], ['revier', 'nebel']] as const) it(`${map} im ${WETTER[wetter].name} ergibt nach dem Laden denselben Zustand`, () => {
    const a = createGame({ seed: 2, difficulty: 'schwer', map, wetter, jahreszeit: 'winter', tageszeit: 'nacht', player: 'halmark', enemy: 'thalvor' }) as World, bot = rival(a, 'schwer');
    expect(a.state.points.length).toBeGreaterThan(0);
    let besetzt = 0, wechsel = 0;
    while (a.state.time < 420 && a.state.winner === null) {
      a.step(); bot.step();
      for (const h of a.state.houses.values()) if (h.side !== null) besetzt++;
      for (const e of a.drainEvents()) if (e.type === 'punkt') wechsel++;
    }
    expect(wechsel).toBeGreaterThan(0);
    if (map === 'stadt') expect(besetzt).toBeGreaterThan(0);
    const b = loadGame(JSON.parse(JSON.stringify(a.save())) as SaveGame) as World | null;
    expect(b).not.toBeNull();
    expect(stand(b!)).toBe(stand(a));
    for (let i = 0; i < 600; i++) { a.step(); b!.step(); }
    expect(stand(b!)).toBe(stand(a));
  }, 60000);
});
