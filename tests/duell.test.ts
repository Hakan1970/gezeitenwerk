import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { TICK } from '../src/shared/data';
import type { Command, NewGameOptions, Side } from '../src/shared/types';
import { Gleichtakt } from '../src/netz/gleichtakt';
import { paar, type Leitung } from '../src/netz/leitung';
import { codeAus, codeAusHash, FASSUNG, neuerCode, sauber, sauberePartie, type Nachricht } from '../src/netz/nachricht';
import { Sitzung } from '../src/netz/sitzung';
import { createDuell, loadGame } from '../src/sim';
import { Computer } from '../src/sim/ai';
import { makeRng } from '../src/sim/rng';
import { World } from '../src/sim/world';

const RAUM: NewGameOptions = { seed: 11, difficulty: 'normal', duell: true, big: false, map: 'paesse', tageszeit: 'abend', jahreszeit: 'sommer', wetter: 'klar', player: 'halmark', chef: 'thoma' };
const GANZ: NewGameOptions = { ...RAUM, enemy: 'thalvor', enemyChef: 'serrano' };

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

/** Ein Gerät: eigene Welt, eigener Takt und ein Computer, der wie ein Mensch nur über den Takt befiehlt */
function geraet(seite: Side, leitung: Leitung) {
  const welt = createDuell(GANZ) as World, takt = new Gleichtakt(welt, seite, 1, (m) => leitung.sende(m), () => Date.now());
  const sicht = Object.create(welt) as World;
  sicht.command = (s: Side, c: Command) => takt.command(s, structuredClone(c));
  const ki = new Computer(sicht, seite, 'schwer', makeRng(5 + seite));
  let acc = 0;
  return { welt, takt, gestockt: 0,
    bild(ms: number) {
      acc += (ms / 1000) * takt.tempo();
      for (let n = 0; acc >= TICK && n < 6; n++) { if (!takt.bereit()) { this.gestockt++; acc = TICK; break; } ki.step(); takt.step(); acc -= TICK; }
    } };
}
function zuZweit(laufzeit: () => number) {
  const [a, b] = paar(laufzeit), g = [geraet(0, a), geraet(1, b)] as const;
  a.hoere({ offen: () => g[0].takt.nachholen(), weg() {}, stoerung() {}, nachricht: (m) => g[0].takt.empfange(m) });
  b.hoere({ offen: () => g[1].takt.nachholen(), weg() {}, stoerung() {}, nachricht: (m) => g[1].takt.empfange(m) });
  return { a, b, g };
}
async function spiele(g: readonly [ReturnType<typeof geraet>, ReturnType<typeof geraet>], sekunden: number, takte: [number, number] = [16, 33]): Promise<void> {
  let naechstes = [0, 0];
  for (let ms = 0; ms < sekunden * 1000; ms++) {
    for (const i of [0, 1] as const) if (ms >= naechstes[i]!) { g[i].bild(takte[i]); naechstes[i] = ms + takte[i]; }
    if (ms % 4 === 0) await vi.advanceTimersByTimeAsync(4);
  }
}
/** beide auf denselben Schritt bringen und vergleichen */
function gleich(g: readonly [ReturnType<typeof geraet>, ReturnType<typeof geraet>]): void {
  const [x, y] = g[0].welt.state.tick <= g[1].welt.state.tick ? g : [g[1], g[0]];
  while (x.welt.state.tick < y.welt.state.tick) { expect(x.takt.bereit()).toBe(true); x.takt.step(); }
  expect(x.welt.pruefsumme()).toBe(y.welt.pruefsumme());
}

describe('Gleichtakt', () => {
  it('bleibt mit wackliger Leitung und verschiedenen Bildraten gleich', async () => {
    const rnd = makeRng(9), { g } = zuZweit(() => 30 + rnd() * 60);
    await spiele(g, 90);
    await vi.advanceTimersByTimeAsync(500);
    expect(g[0].welt.state.tick).toBeGreaterThan(80 / TICK);
    expect(Math.abs(g[0].welt.state.tick - g[1].welt.state.tick)).toBeLessThan(10);
    expect(g[0].welt.state.players.map((p) => p.stats.built)).not.toEqual([0, 0]);
    gleich(g);
    expect(g.map((x) => x.takt.entzweit)).toEqual([false, false]);
  }, 60000);

  it('wartet bei einem Abbruch und macht danach an derselben Stelle weiter', async () => {
    const { a, g } = zuZweit(() => 25);
    await spiele(g, 12);
    a.trenne(); await spiele(g, 6);
    const steht = g[0].welt.state.tick;
    await spiele(g, 3);
    expect(g[0].welt.state.tick).toBe(steht); expect(g[0].takt.bereit()).toBe(false);
    a.verbinde(); await spiele(g, 12); await vi.advanceTimersByTimeAsync(500);
    expect(g[0].welt.state.tick).toBeGreaterThan(steht + 10 / TICK * 0.8);
    gleich(g);
  }, 60000);

  it('merkt, wenn die Partien auseinanderlaufen', async () => {
    const { g } = zuZweit(() => 20);
    await spiele(g, 3);
    g[1].welt.state.players[0].salt += 1;
    await spiele(g, 6);
    expect(g.map((x) => x.takt.entzweit)).toEqual([true, true]);
  }, 60000);

  it('Aufgeben beendet die Partie auf beiden Seiten', async () => {
    const { g } = zuZweit(() => 20);
    await spiele(g, 1); g[1].takt.aufgeben(); await vi.advanceTimersByTimeAsync(100);
    expect(g.map((x) => x.welt.state.winner)).toEqual([0, 0]);
  }, 60000);
});

describe('Zwei Menschen', () => {
  it('Seite 1 wartet auf Befehle, und beide starten gleich', () => {
    const w = createDuell(GANZ) as World;
    for (let i = 0; i < 1200; i++) w.step();
    expect(w.state.players[1].stats.built).toBe(w.state.players[0].stats.built);
    expect(w.buildings.filter((b) => b.side === 1).length).toBe(3);
    expect(w.buildings.filter((b) => b.side === 0).length).toBe(3);
    w.ansicht(1); expect(w.state.fog).toBe(w.fogs[1]);
  });
  it('lässt sich aus dem Protokoll beider Seiten nachrechnen', () => {
    const w = createDuell(GANZ) as World;
    for (let i = 0; i < 300; i++) { if (i === 20) for (const s of [0, 1] as const) expect(w.command(s, { type: 'move', ids: w.units.filter((u) => u.side === s).map((u) => u.id), to: { x: 80, z: 80 } }).ok).toBe(true); w.step(); }
    expect((loadGame(w.save()) as World).pruefsumme()).toBe(w.pruefsumme());
  });
});

describe('Raum', () => {
  const wunsch = { volk: 'halmark' as const, chef: (f: string) => ({ halmark: 'thoma', varnholt: 'stahr', thalvor: 'serrano' } as const)[f as 'halmark'] };
  const raum = () => {
    const [a, b] = paar(() => 5), wirt = new Sitzung(a, RAUM), gast = new Sitzung(b, null, 'g1', wunsch);
    return { a, wirt, gast };
  };
  const ruhe = () => vi.advanceTimersByTimeAsync(100);

  it('vom Beitreten bis zum Start: Der Gast bekommt ein anderes Volk als der Gastgeber', async () => {
    const { a, wirt, gast } = raum(), start: NewGameOptions[] = [];
    wirt.onStart = gast.onStart = (o) => { start.push(o); };
    a.verbinde(); await ruhe();
    expect(gast.raum?.seed).toBe(11); expect(gast.gast?.volk).toBe('varnholt'); expect(wirt.gast).toEqual({ volk: 'varnholt', chef: 'stahr', bereit: false });
    wirt.starte(); await ruhe(); expect(start).toEqual([]); // noch nicht bereit
    gast.waehle({ volk: 'thalvor', chef: 'serrano', bereit: true }); await ruhe();
    wirt.starte(); await ruhe();
    expect(start.length).toBe(2); expect(start[1]).toEqual(start[0]); expect(start[0]).toEqual(GANZ);
  });

  it('Revanche erst, wenn beide wollen, dann mit neuer Karte und neuer Nummer', async () => {
    const { a, wirt, gast } = raum(); let n = 0; wirt.onStart = () => { n++; };
    a.verbinde(); await ruhe(); gast.waehle({ bereit: true }); await ruhe(); wirt.starte(); await ruhe();
    wirt.willRevanche(); await ruhe(); expect(n).toBe(1); expect(gast.revanche.er).toBe(true);
    gast.willRevanche(); await ruhe(); expect(n).toBe(2);
    expect(gast.partie).toEqual(wirt.partie); expect(gast.partie?.nr).toBe(2);
  });

  it('ein verpasster Start kommt nach dem Wiederverbinden an', async () => {
    const { a, wirt, gast } = raum(); let n = 0; gast.onStart = () => { n++; };
    a.verbinde(); await ruhe(); gast.waehle({ bereit: true }); await ruhe();
    wirt.starte(); a.trenne(); await ruhe(); expect(n).toBe(0);
    a.verbinde(); await ruhe(); expect(n).toBe(1); expect(gast.partie).toEqual(wirt.partie);
  });

  it('Verlassen meldet sich beim anderen', async () => {
    const { a, wirt, gast } = raum(); a.verbinde(); await ruhe();
    wirt.ende(); await ruhe(); expect(gast.schluss).toBe('zu');
  });

  it('verschiedene Fassungen kommen nicht zusammen', async () => {
    const [a, b] = paar(), an: Nachricht[] = [];
    new Sitzung(a, RAUM); b.hoere({ offen() {}, weg() {}, stoerung() {}, nachricht: (m) => { an.push(m); } });
    a.verbinde(); b.sende({ t: 'hallo', v: 'alt', wer: 'x' }); await ruhe();
    expect(an).toEqual([{ t: 'nein', grund: 'fassung' }]);
    b.sende({ t: 'hallo', v: FASSUNG, wer: 'x' }); await ruhe(); expect(an.at(-1)?.t).toBe('raum');
  });
});

describe('Nachrichten prüfen', () => {
  it('lässt nur bekannte Befehle mit gültigen Feldern durch', () => {
    for (const c of [{ type: 'move', ids: [1, 2], to: { x: 3, z: 4 }, attackMove: true }, { type: 'build', ids: [1], kind: 'kaserne', at: { x: 1, z: 2 }, dir: 3 }, { type: 'power', power: 'trommelfeuer', at: { x: 1, z: 2 } }, { type: 'power', power: 'konvoi' }, { type: 'research', tech: 'trupps' }] as Command[]) expect(sauber(c)).toEqual(c);
    for (const c of [null, 7, {}, { type: 'weiter' }, { type: 'antwort', wahl: 0 }, { type: 'move', ids: 'x', to: { x: 1, z: 1 } }, { type: 'move', ids: [1.5], to: { x: 1, z: 1 } }, { type: 'move', ids: [1], to: { x: null, z: 1 } }, { type: 'build', ids: [1], kind: '__proto__', at: { x: 1, z: 1 } }, { type: 'train', buildingId: 1, kind: 'constructor' }]) expect(sauber(c)).toBeNull();
  });
  it('Partien nur mit bekannten Werten und verschiedenen Völkern', () => {
    expect(sauberePartie(GANZ, true)).toEqual(GANZ);
    expect(sauberePartie({ ...GANZ, mission: 'x', folgen: ['y'] }, true)).toEqual(GANZ);
    for (const o of [{ ...GANZ, enemy: 'halmark', enemyChef: 'thoma' }, { ...GANZ, map: 'mond' }, { ...GANZ, seed: '1' }, { ...GANZ, chef: 'serrano' }, RAUM]) expect(sauberePartie(o, true)).toBeNull();
  });
  it('Codes', () => {
    expect(neuerCode()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/); expect(codeAus(' abc-2 34x')).toBe('ABC234');
    expect(codeAusHash('#raum=ABC234')).toBe('ABC234'); expect(codeAusHash('#raum=AB')).toBeNull(); expect(codeAusHash('#debug')).toBeNull();
  });
});
