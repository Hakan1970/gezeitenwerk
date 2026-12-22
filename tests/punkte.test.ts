import { describe, expect, it } from 'vitest';
import { costOf, ERZ_RABATT, FRACHT_SALZ, FRACHT_TAKT, KOHLE_STROM, PUNKT_ZEIT, WASSER_HEILT } from '../src/shared/data';
import type { GameEvent, ResourcePoint, Rohstoff } from '../src/shared/types';
import type { World } from '../src/sim/world';
import { ausstatten, duel, rival } from './duel';
import { flat, grant, make, run } from './helpers';

const feld = (...arten: Rohstoff[]): { w: World; ps: ResourcePoint[] } => {
  const w = flat();
  ausstatten(w, arten.map((art, i) => ({ x: 60 + i * 20, z: 80, r: 6, art })));
  return { w, ps: w.state.points };
};
/** unbewaffnet, damit sich niemand gegenseitig erschießt */
const mann = (w: World, side: 0 | 1, x: number, z = 80) => w.addUnit('pioniere', side, x, z);
const punkte = (w: World) => w.drainEvents().filter((e): e is Extract<GameEvent, { type: 'punkt' }> => e.type === 'punkt');

describe('Rohstoffpunkte', () => {
  it('eine Seite allein nimmt den Punkt ein und behält ihn beim Verlassen', () => {
    const { w, ps: [p] } = feld('kohle'), u = mann(w, 0, 60);
    run(w, PUNKT_ZEIT / 2);
    expect(p).toMatchObject({ side: null, von: 0, streit: false });
    expect(p!.stand).toBeCloseTo(0.5, 1);
    run(w, PUNKT_ZEIT / 2 + 0.5);
    expect(p).toMatchObject({ side: 0, von: null, stand: 0 });
    expect(punkte(w)).toMatchObject([{ side: 0, vorher: null, art: 'kohle' }]);
    w.kill(u, null);
    run(w, 60);
    expect(p!.side).toBe(0);
    expect(w.tileSeen(0, 60, 80)).toBe(2);
    expect(w.tileSeen(1, 60, 80)).not.toBe(2);
  });
  it('sind beide da, steht der Stand still; ist niemand da, fällt er langsam', () => {
    const { w, ps: [p] } = feld('erz'), a = mann(w, 0, 58);
    run(w, 4);
    const b = mann(w, 1, 62), s = p!.stand;
    run(w, 6);
    expect(p).toMatchObject({ streit: true, von: 0 });
    expect(p!.stand).toBeCloseTo(s, 1);
    w.kill(a, null); w.kill(b, null);
    run(w, 3);
    expect(p!.streit).toBe(false);
    expect(p!.stand).toBeGreaterThan(0);
    expect(p!.stand).toBeLessThan(s);
    run(w, 20);
    expect(p).toMatchObject({ side: null, von: null, stand: 0 });
  });
  it('ein gegnerischer Punkt wird erst herrenlos, dann übernommen', () => {
    const { w, ps: [p] } = feld('kohle'), a = mann(w, 0, 60), leer = w.state.players[0].powerMade;
    run(w, PUNKT_ZEIT + 0.5);
    expect(w.state.players[0].powerMade).toBe(leer + KOHLE_STROM);
    w.kill(a, null); mann(w, 1, 60);
    run(w, PUNKT_ZEIT - 1);
    expect(p).toMatchObject({ side: 0, von: 1 });
    run(w, 1.5);
    expect(p).toMatchObject({ side: null, von: 1 });
    expect(w.state.players[0].powerMade).toBe(leer);
    w.drainEvents();
    run(w, PUNKT_ZEIT);
    expect(p!.side).toBe(1);
    expect(punkte(w)).toMatchObject([{ side: 1, vorher: 0 }]);
  });
  it('Förderlaster, Baufahrzeuge und Flugzeuge nehmen nichts ein', () => {
    const { w, ps: [p] } = feld('kohle');
    w.addUnit('bauwagen', 0, 60, 80); w.addUnit('heli', 0, 60, 82);
    const l = w.addUnit('laster', 0, 62, 80); w.command(0, { type: 'stop', ids: [l.id] });
    run(w, 12);
    expect(p).toMatchObject({ side: null, stand: 0 });
  });
  it('Wasser heilt alle eigenen Einheiten außerhalb des Kampfes, je Punkt gleich viel', () => {
    const { w } = feld('wasser', 'wasser');
    mann(w, 0, 60); mann(w, 0, 80);
    run(w, PUNKT_ZEIT + 0.5);
    const u = w.addUnit('panzer', 0, 60, 120), v = w.addUnit('panzer', 0, 70, 120), f = w.addUnit('panzer', 1, 130, 40);
    for (const e of [u, v, f]) e.hp = 100;
    v.lastHit = w.state.time + 20;
    run(w, 10);
    expect(u.hp).toBeCloseTo(100 + u.maxHp * WASSER_HEILT * 2 * 10, 0);
    expect(v.hp).toBe(100);
    expect(f.hp).toBe(100);
  });
  it('Fracht liefert regelmäßig Salz an den Besitzer', () => {
    const { w, ps: [p] } = feld('fracht');
    mann(w, 1, 60);
    run(w, PUNKT_ZEIT + 0.5);
    w.drainEvents();
    const vor = w.state.players[1].salt;
    run(w, FRACHT_TAKT * 2 + 1);
    expect(w.state.players[1].salt).toBe(vor + FRACHT_SALZ * 2);
    expect(w.drainEvents().filter((e) => e.type === 'deposit')).toEqual([1, 2].map(() => ({ type: 'deposit', side: 1, amount: FRACHT_SALZ, x: p!.x, z: p!.z })));
  });
  it('Erz senkt den Preis von Kampffahrzeugen, und Abbrechen oder Verkaufen erstattet nur den bezahlten Preis', () => {
    const { w } = feld('erz'), a = mann(w, 0, 60);
    const pl = w.state.players[0], [fab, kas] = grant(w, 0, 'fabrik', 'kaserne');
    pl.salt = 5000;
    // billig bestellen, teuer abbrechen
    run(w, PUNKT_ZEIT + 0.5);
    expect(pl.rabatt).toBeCloseTo(1 - ERZ_RABATT);
    const billig = costOf('halmark', 'panzer', pl.rabatt);
    expect(billig).toBeLessThan(costOf('halmark', 'panzer'));
    for (let i = 0; i < 2; i++) expect(w.command(0, { type: 'train', buildingId: fab!.id, kind: 'panzer' }).ok).toBe(true);
    expect(pl.salt).toBe(5000 - 2 * billig);
    w.command(0, { type: 'train', buildingId: kas!.id, kind: 'schuetzen' });
    expect(pl.salt).toBe(5000 - 2 * billig - costOf('halmark', 'schuetzen'));
    w.command(0, { type: 'cancelTrain', buildingId: kas!.id, index: 0 });
    w.kill(a, null); mann(w, 1, 60);
    run(w, PUNKT_ZEIT + 0.5);
    expect(pl.rabatt).toBe(1);
    w.command(0, { type: 'cancelTrain', buildingId: fab!.id, index: 1 });
    expect(pl.salt).toBe(5000 - billig);
    w.command(0, { type: 'sell', buildingId: fab!.id });
    expect(pl.salt).toBe(5000 + 250);
  });
  it('im Kreis darf niemand bauen', () => {
    const w = make(1), c = w.starts[0];
    w.fogs[0].fill(1);
    let at = { x: 0, z: 0 };
    for (let x = c.x - 20; x < c.x + 20; x += 2.5) for (let z = c.z - 20; z < c.z + 20; z += 2.5) if (w.canPlace(0, 'kraftwerk', { x, z }).ok) at = { x, z };
    expect(w.canPlace(0, 'kraftwerk', at).ok).toBe(true);
    ausstatten(w, [{ x: at.x + 5, z: at.z, r: 4, art: 'erz' }]);
    expect(w.canPlace(0, 'kraftwerk', at)).toEqual({ ok: false, reason: 'Zu nah an einem Rohstoffpunkt.' });
  });
});

describe('Computer und Rohstoffpunkte', () => {
  for (const [level, bis] of [['leicht', 420], ['normal', 240], ['schwer', 150]] as const) it(`${level}: nimmt Punkte ein, holt verlorene zurück und greift trotzdem an`, () => {
    const w = make(2, level, true, { map: 'pfanne' }), frei = (x: number, z: number) => { const t = w.nav.nearestFree(x, z); return { x: w.nav.centerX(t), z: w.nav.centerZ(t), r: 6 }; };
    ausstatten(w, [{ ...frei(80, 80), art: 'wasser' }, { ...frei(120, 90), art: 'erz' }, { ...frei(40, 70), art: 'erz' }]);
    run(w, bis);
    const p = w.state.points[1]!;
    expect(w.state.points.filter((o) => o.side === 1).length).toBeGreaterThanOrEqual(1);
    if (level === 'leicht') return;
    // verloren: der Mensch hat ihn übernommen und ist wieder weg
    p.side = 0; p.von = null; p.stand = 0;
    run(w, 200);
    expect(p.side).toBe(1);
    while (w.state.winner === null && w.state.time < 1200) w.step();
    expect(w.state.winner).toBe(1);
  }, 30000);
  it('zwei Computer: kein Trupp hängt fest', () => {
    const w = make(5, 'schwer', true, { map: 'pfanne' }), me = rival(w, 'schwer', 5), steht = new Map<number, { x: number; z: number; t: number }>();
    ausstatten(w, [{ x: 80, z: 80, r: 6, art: 'wasser' }, { x: 60, z: 50, r: 6, art: 'kohle' }, { x: 100, z: 110, r: 6, art: 'kohle' }]);
    let lang = 0, wechsel = 0;
    run(w, 900, () => {
      me.step();
      for (const e of w.drainEvents()) if (e.type === 'punkt') wechsel++;
      if (w.state.tick % 20) return;
      // wer laut Zustand fährt, muss vorankommen
      for (const u of w.units) {
        const o = steht.get(u.id);
        if (u.state !== 'enter' || !o || Math.hypot(o.x - u.x, o.z - u.z) > 1) steht.set(u.id, { x: u.x, z: u.z, t: w.state.time });
        else lang = Math.max(lang, w.state.time - o.t);
      }
    });
    expect(wechsel).toBeGreaterThan(2);
    expect(lang).toBeLessThan(15);
  }, 30000);
  it('duel reicht das Wetter durch und zählt Punkte', () => {
    const d = duel('halmark', 'thalvor', 1, 'normal', 30, 'paesse', false, { wetter: 'nebel', jahreszeit: 'herbst' });
    expect(d).toMatchObject({ winner: null, wechsel: 0, punkte: [0, 0] });
  });
});
