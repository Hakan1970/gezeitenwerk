import { afterEach, describe, expect, it } from 'vitest';
import { MISSIONS, missionById } from '../src/campaign/missions';
import type { Action, MissionDef } from '../src/campaign/types';
import { TICK } from '../src/shared/data';
import { laenge, zugStrecke } from '../src/shared/gleise';
import { createGame, loadGame } from '../src/sim';
import { uv } from '../src/sim/map';
import { World } from '../src/sim/world';
import { run } from './helpers';

const LEER: MissionDef = {
  id: 'probe', title: 'Probe', region: '', mapPos: { x: 0, y: 0 }, teaser: '', briefing: [], tips: [], debriefing: [], par: 60, seed: 3, player: 'halmark', enemy: 'varnholt',
  start: { player: 'basis', enemy: 'keine' }, salt: 1000, ai: { on: false }, allowed: { buildings: [], units: ['bauwagen'] }, place: [],
  objectives: [{ id: 'nie', text: 'Warten', done: { type: 'time', at: 9999 } }], triggers: [],
};
/** Mission nur für diesen Test anmelden */
const probe = (m: Partial<MissionDef>, folgen?: string[]): World => {
  const i = MISSIONS.findIndex((x) => x.id === 'probe');
  if (i >= 0) MISSIONS.splice(i, 1);
  MISSIONS.push({ ...LEER, ...m });
  return new World({ seed: 1, difficulty: 'normal', mission: 'probe', folgen });
};
afterEach(() => { const i = MISSIONS.findIndex((x) => x.id === 'probe'); if (i >= 0) MISSIONS.splice(i, 1); });
const los = { type: 'time', at: 0 } as const;
const status = (w: World, id: string): string | undefined => w.state.mission!.objectives.find((o) => o.id === id)?.status;
const marke = (w: World, kind: string, side = 0) => w.units.filter((u) => u.kind === kind && u.side === side);

describe('Züge', () => {
  const gleise: MissionDef['gleise'] = [{ id: 'neben', ab: 0.6, seite: -1, laenge: 50 }];
  const zug: Extract<Action, { type: 'zug' }> = { type: 'zug', id: 'z', wagen: ['lok', 'fracht'], ab: 0.4, tempo: 10 };
  it('biegt bei gestellter Weiche ab und hält vor dem Prellbock', () => {
    const w = probe({ gleise, triggers: [{ id: 'a', when: los, actions: [{ type: 'weiche', gleis: 'neben', an: true }, zug] }] });
    run(w, 30);
    const z = w.state.zuege[0]!;
    expect(z.gleis).toBe('neben');
    expect(z.v).toBe(0);
    expect(laenge(zugStrecke(w.state.map, z)) - z.s).toBeGreaterThan(2);
  });
  it('fährt ohne Weiche geradeaus von der Karte', () => {
    const w = probe({ gleise, triggers: [{ id: 'a', when: los, actions: [zug] }], objectives: [{ id: 'durch', text: '', done: { type: 'zug', id: 'z', ist: 'ziel' } }] });
    run(w, 40);
    expect(w.state.zuege).toHaveLength(0);
    expect(status(w, 'durch')).toBe('erfuellt');
  });
  it('hält an einem Haltepunkt genau dort an', () => {
    const w = probe({ triggers: [{ id: 'a', when: los, actions: [{ ...zug, bis: 0.7 }] }] });
    run(w, 30);
    expect(w.state.zuege[0]!.s / laenge(w.state.map.rail)).toBeCloseTo(0.7, 2);
  });
  it('wirft Einheiten von den Schienen, ohne sie zu verlieren', () => {
    const w = probe({ triggers: [{ id: 'a', when: los, actions: [{ type: 'spawn', side: 0, units: { schuetzen: 2 }, at: [0, 0] }, zug] }] });
    run(w, 20);
    expect(marke(w, 'schuetzen')).toHaveLength(2);
  });
  it('wird beschossen, sobald er Lebenspunkte hat, und entgleist', () => {
    const w = probe({ triggers: [{ id: 'a', when: los, actions: [{ type: 'spawn', side: 1, units: { panzer: 1 }, at: [6, 0], order: 'posten' }, { type: 'zug', id: 'z', wagen: ['lok'], ab: 0.5, hp: 80 }] }],
      objectives: [{ id: 'heil', text: '', done: { type: 'time', at: 999 }, fail: { type: 'zug', id: 'z', ist: 'kaputt' } }] });
    run(w, 25);
    expect(w.state.zuege[0]!.kaputt).toBe(true);
    expect(w.state.winner).toBe(1);
  });
});

describe('Lawine', () => {
  it('begräbt, wer darin steht, und sperrt den Streifen auch nach dem Laden', () => {
    const w = probe({ triggers: [{ id: 'a', when: los, actions: [{ type: 'spawn', side: 1, units: { laster: 2 }, at: [-6, 0], tag: 'x', order: 'posten' }, { type: 'spawn', side: 0, units: { panzer: 1 }, at: [6, 40] }, { type: 'lawine', von: [-20, 0], nach: [4, 0], r: 8 }] }] });
    const frei = w.state.map.blocked.reduce((n, v) => n + (v ? 0 : 1), 0);
    run(w, 8);
    expect(marke(w, 'laster', 1)).toHaveLength(0);
    expect(marke(w, 'panzer').length).toBe(1);
    expect(w.state.map.blocked.reduce((n, v) => n + (v ? 0 : 1), 0)).toBeLessThan(frei - 20);
    expect([...w.units].every((u) => !w.nav.isSolid(u.x, u.z) || u.eject)).toBe(true);
  });
});

describe('Entscheidungen und Folgen', () => {
  const frage: Action = { type: 'frage', id: 'f', text: 'Und?', optionen: ['Ja', 'Nein'], zeit: 10, sonst: 1 };
  const m: Partial<MissionDef> = { triggers: [{ id: 'a', when: los, actions: [frage] }, { id: 'ja', when: { type: 'wahl', frage: 'f', wahl: 0 }, actions: [{ type: 'merke', id: 'ja' }] }, { id: 'nein', when: { type: 'wahl', frage: 'f', wahl: 1 }, actions: [{ type: 'merke', id: 'nein' }] }] };
  it('zählt die Antwort des Menschen', () => {
    const w = probe(m);
    run(w, 1);
    expect(w.state.mission!.frage!.optionen).toEqual(['Ja', 'Nein']);
    expect(w.command(0, { type: 'antwort', wahl: 5 }).ok).toBe(false);
    expect(w.command(0, { type: 'antwort', wahl: 0 }).ok).toBe(true);
    run(w, 1);
    expect(w.state.mission!.merke).toEqual(['ja']);
    expect(w.command(0, { type: 'antwort', wahl: 0 }).ok).toBe(false);
  });
  it('nimmt nach Ablauf die Vorgabe', () => { const w = probe(m); run(w, 12); expect(w.state.mission!.merke).toEqual(['nein']); });
  it('kennt Ergebnisse früherer Missionen', () => {
    const f: Partial<MissionDef> = { triggers: [{ id: 'a', when: { type: 'folge', id: 'gewartet' }, actions: [{ type: 'salt', amount: 777 }] }] };
    const mit = probe(f, ['gewartet']); run(mit, 1); const ohne = probe(f); run(ohne, 1);
    expect(mit.state.players[0].salt - ohne.state.players[0].salt).toBe(777);
  });
});

describe('Zwischensequenz', () => {
  const m: Partial<MissionDef> = {
    anfang: 's', szenen: [{ id: 's', aktionen: [{ type: 'salt', amount: 5 }], bilder: [{ dauer: 3, blick: [0, 0], dist: [30, 20] }, { dauer: 2, blick: { tag: 'fehlt' }, dist: [20, 20] }], zeilen: [{ ab: 1, speaker: 'veit', text: 'Hallo', falsch: true }] }],
    objectives: [{ id: 'zeit', text: '', done: { type: 'time', at: 10 } }],
  };
  it('hält die Missionsuhr an, sperrt Befehle und endet von selbst', () => {
    const w = probe(m), u = w.units.find((o) => o.side === 0)!;
    expect(w.state.mission!.szene).not.toBeNull();
    expect(w.command(0, { type: 'move', ids: [u.id], to: { x: 80, z: 80 } }).ok).toBe(false);
    run(w, 2);
    expect(w.state.mission!.szene!.zeile).toEqual({ speaker: 'veit', text: 'Hallo', falsch: true });
    run(w, 4);
    expect(w.state.mission!.szene).toBeNull();
    expect(w.state.mission!.uhr).toBeLessThan(1.2);
    run(w, 7);
    expect(w.state.winner).toBeNull();
    run(w, 3);
    expect(w.state.winner).toBe(0);
  });
  it('überspringen führt zur selben Lage und lässt sich speichern', () => {
    probe(m);
    const g = createGame({ seed: 1, difficulty: 'normal', mission: 'probe' });
    g.step();
    expect(g.command(0, { type: 'weiter' }).ok).toBe(true);
    expect(g.command(0, { type: 'weiter' }).ok).toBe(false);
    for (let i = 0; i < 40; i++) g.step();
    const h = loadGame(g.save())!;
    expect(h.state.mission).toEqual(g.state.mission);
    expect(h.state.players[0].salt).toBe(g.state.players[0].salt);
  });
  it('der Sieg folgt erst nach der Schlussszene', () => {
    const w = probe({ ...m, anfang: undefined, schluss: 's' });
    run(w, 11);
    expect(w.state.winner).toBeNull();
    expect(w.state.mission!.szene).not.toBeNull();
    run(w, 6);
    expect(w.state.winner).toBe(0);
  });
});

describe('Schleichen', () => {
  const m = (more: MissionDef['place'] = []): Partial<MissionDef> => ({
    start: { player: 'keine', enemy: 'keine' }, schleichen: { r: 10, sekunden: 1 }, allowed: { buildings: [], units: [] },
    place: [{ side: 0, kind: 'schuetzen', at: [-60, 0], tag: 'wir' }, { side: 1, kind: 'schuetzen', at: [-40, 0], tag: 'wache', order: 'posten' }, ...more],
  });
  it('niemand schießt vor dem Alarm, wer in den Kreis läuft, löst ihn aus', () => {
    const w = probe(m()), a = marke(w, 'schuetzen')[0]!, b = marke(w, 'schuetzen', 1)[0]!;
    run(w, 5);
    expect(w.state.mission!.wache!.stand).toBe(0);
    expect(b.hp).toBe(b.maxHp);
    w.command(0, { type: 'move', ids: [a.id], to: { x: b.x - 4, z: b.z } });
    run(w, 15);
    expect(w.state.mission!.wache!.alarm).toBe(true);
    expect(w.drainEvents().some((e) => e.type === 'alarm')).toBe(true);
  });
  it('eine einzelne Wache lässt sich auf Befehl lautlos ausschalten', () => {
    const w = probe({ ...m(), place: [{ side: 0, kind: 'scharf', at: [-60, 0], count: 3 }, { side: 1, kind: 'pioniere', at: [-34, 0], order: 'posten' }] });
    const b = marke(w, 'pioniere', 1)[0]!;
    run(w, 1);
    w.command(0, { type: 'attack', ids: marke(w, 'scharf').map((u) => u.id), targetId: b.id });
    run(w, 40);
    expect(b.dead || w.state.mission!.wache!.alarm === false).toBe(true);
  });
  it('auf Geschützte lässt sich nicht schießen', () => {
    const w = probe({ ...m(), schleichen: undefined, place: [{ side: 0, kind: 'panzer', at: [-60, 0], count: 2 }, { side: 1, kind: 'schuetzen', at: [-50, 0], schutz: true, look: 0, order: 'posten' }] });
    const b = marke(w, 'schuetzen', 1)[0]!;
    run(w, 1);
    const r = w.command(0, { type: 'attack', ids: marke(w, 'panzer').map((u) => u.id), targetId: b.id });
    expect(r).toEqual({ ok: false, reason: 'Auf diese Leute wird nicht geschossen.' });
    run(w, 10);
    expect(b.hp).toBe(b.maxHp);
    expect(b.look).toBe(0);
  });
});

describe('Arbeit, Eroberung, Seitenwechsel, Frist', () => {
  it('nur stehende Pioniere arbeiten, mehrere sind schneller, der Fortschritt bleibt', () => {
    const w = probe({ place: [{ side: 0, kind: 'pioniere', at: [-40, 0], count: 2 }], objectives: [{ id: 'grab', text: '', done: { type: 'arbeit', kind: 'pioniere', at: [-40, 0], r: 8, seconds: 30 } }] });
    run(w, 10);
    const now = w.state.mission!.objectives[0]!.progress!.now;
    expect(now).toBeGreaterThanOrEqual(18);
    w.command(0, { type: 'move', ids: marke(w, 'pioniere').map((u) => u.id), to: w.starts[0] });
    run(w, 12);
    expect(w.state.mission!.objectives[0]!.progress!.now).toBeGreaterThanOrEqual(now);
    expect(w.state.winner).toBeNull();
  });
  it('Pioniere am Arbeitsort laufen nicht zum Reparieren weg, helfen aber neben sich', () => {
    const w = probe({ place: [{ side: 0, kind: 'pioniere', at: [-40, 0] }, { side: 0, kind: 'panzer', at: [-40, 14] }], objectives: [{ id: 'grab', text: '', done: { type: 'arbeit', kind: 'pioniere', at: [-40, 0], r: 8, seconds: 30 } }, { id: 'nie', text: '', done: { type: 'time', at: 9999 } }] });
    const p = marke(w, 'pioniere')[0]!, t = marke(w, 'panzer')[0]!, von = { x: p.x, z: p.z };
    t.hp = 50;
    run(w, 25);
    expect(Math.hypot(p.x - von.x, p.z - von.z)).toBeLessThan(1);
    expect(t.hp).toBe(50);
    expect(w.state.mission!.objectives[0]!.progress!.now).toBeGreaterThan(24);
    // Ziel erfüllt: Jetzt darf er wieder von selbst helfen
    run(w, 25);
    expect(t.hp).toBeGreaterThan(50);
  });
  it('erobert zählt übernommene Gebäude, zerstören lassen sich geschützte nicht', () => {
    const w = probe({ place: [{ side: 1, kind: 'kraftwerk', at: [-30, 0], tag: 'werk', schutz: true }, { side: 0, kind: 'pioniere', at: [-40, 0], count: 3 }, { side: 0, kind: 'panzer', at: [-40, 6], count: 3 }], objectives: [{ id: 'nimm', text: '', done: { type: 'erobert', tag: 'werk' } }] });
    const b = w.buildings.find((o) => o.side === 1)!;
    run(w, 8);
    expect(b.hp).toBe(b.maxHp);
    expect(w.command(0, { type: 'capture', ids: marke(w, 'pioniere').map((u) => u.id), targetId: b.id }).ok).toBe(true);
    run(w, 25);
    expect(w.state.winner).toBe(0);
  });
  it('Überläufer gehören danach der anderen Seite und kommen zurück', () => {
    const w = probe({ place: [{ side: 0, kind: 'panzer', at: [-40, 0], count: 2, tag: 'k' }], triggers: [{ id: 'a', when: { type: 'time', at: 2 }, actions: [{ type: 'ruhe', an: true }, { type: 'seite', tag: 'k', side: 1 }] }, { id: 'b', when: { type: 'time', at: 5 }, actions: [{ type: 'seite', tag: 'k', side: 0 }] }] });
    run(w, 3);
    expect(marke(w, 'panzer', 1)).toHaveLength(2);
    run(w, 3);
    expect(marke(w, 'panzer', 0)).toHaveLength(2);
  });
  it('eine Frist läuft erst ab dem Bekanntwerden', () => {
    const w = probe({ objectives: [{ id: 'nie', text: '', done: { type: 'time', at: 9999 } }, { id: 'eil', text: '', hidden: true, frist: 5, done: { type: 'mined', amount: 99999 } }], triggers: [{ id: 'a', when: { type: 'time', at: 10 }, actions: [{ type: 'reveal', objective: 'eil' }] }] });
    run(w, 12);
    expect(w.state.mission!.objectives.find((o) => o.id === 'eil')!.timeLeft).toBeGreaterThan(2);
    run(w, 4);
    expect(w.state.winner).toBe(1);
  });
  it('Superwaffe schlägt ohne Bauwerk ein', () => {
    const w = probe({ triggers: [{ id: 'a', when: los, actions: [{ type: 'schlag', power: 'steinschlag', side: 1, von: [60, 0], at: [-50, 0] }] }] });
    run(w, 1);
    expect(w.state.zones.some((z) => z.power === 'steinschlag')).toBe(true);
  });
});

describe('Halmark', () => {
  it('am Kaltjoch entscheidet die Antwort, ob Grat in Dreital hilft', () => {
    const w = new World({ seed: 1, difficulty: 'leicht', mission: 'dreital', folgen: ['gewartet'] }), v = new World({ seed: 1, difficulty: 'leicht', mission: 'dreital' });
    for (const x of [w, v]) { x.command(0, { type: 'weiter' }); for (let i = 0; i < 151 / TICK && x.state.winner === null; i++) x.step(); }
    const n = (x: World): number => x.drainEvents().filter((e) => e.type === 'radio' && e.speaker === 'grat').length;
    expect(n(w)).toBeGreaterThan(0);
    expect(n(v)).toBe(0);
  });
  it('jede Fälschung ist als solche gekennzeichnet, und kein echter Funkspruch läutet', () => {
    const alle = ['weisse-pfanne', 'kaltjoch', 'stumme-nacht', 'dreital'].map((id) => missionById(id)!);
    const falsch = alle.flatMap((m) => [...m.triggers.flatMap((t) => t.actions).filter((a) => a.type === 'radio' && a.falsch), ...(m.szenen ?? []).flatMap((s) => s.zeilen.filter((z) => z.falsch))]);
    expect(falsch.length).toBe(3);
  });
});

describe('Fracht vom Zug', () => {
  const m: Partial<MissionDef> = {
    fracht: { tag: 'kran', zug: 'z', sekunden: 4, heim: [-40, 0], r: 8 },
    triggers: [{ id: 'a', when: los, actions: [{ type: 'zug', id: 'z', wagen: ['lok', 'luefter', 'luefter'], ab: 0.55 }, { type: 'spawn', side: 0, units: { laster: 1 }, at: [-9, 0], tag: 'kran' }] }],
  };
  it('lädt neben dem Zug, fährt langsamer heim, pendelt und zählt', () => {
    const w = probe(m);
    run(w, 1);
    const u = w.units.find((o) => o.fuhre)!, tempo = u.speed;
    run(w, 6);
    expect(u.last).toBe('luefter');
    expect(u.speed).toBeLessThan(tempo * 0.7);
    expect(w.state.mission!.fracht).toEqual({ heim: 0, rest: 1 });
    run(w, 60);
    expect(w.state.mission!.fracht).toEqual({ heim: 2, rest: 0 });
    expect(u.speed).toBe(tempo);
    expect(w.state.zuege[0]!.wagen).toEqual(['lok', 'leer', 'leer']);
  });
  it('sucht kein Salz und lässt sich nicht dazu schicken', () => {
    const w = probe({ ...m, triggers: [{ id: 'a', when: los, actions: [{ type: 'spawn', side: 0, units: { laster: 1 }, at: [-50, 0], tag: 'kran' }] }] });
    run(w, 20);
    const u = w.units.find((o) => o.fuhre)!, s = [...w.state.salts.values()][0]!;
    expect(u.state).toBe('idle');
    expect(w.command(0, { type: 'harvest', ids: [u.id], saltId: s.id }).ok).toBe(false);
  });
});

describe('Grube', () => {
  const m: Partial<MissionDef> = {
    place: [{ side: 0, kind: 'stollen', at: [-40, 0], tag: 'a' }, { side: 0, kind: 'stollen', at: [-40, 30], tag: 'b' }, { side: 0, kind: 'stollen', at: [-40, -30], tag: 'c' }, { side: 0, kind: 'kraftwerk', at: [-50, 14], tag: 'werk' }],
    grube: { schaechte: ['a', 'b', 'c'].map((t) => ({ name: t, tag: t, leute: 40 })), zugleich: 2, jeSekunde: 1, luft: 20, umspannwerk: 'werk' },
    objectives: [{ id: 'leute', text: '', done: { type: 'gerettet', count: 120 }, fail: { type: 'schachtaus', count: 2 } }],
  };
  it('hebt durch zwei Schächte, ohne Strom geht die Luft aus und die Leute laufen zu den anderen', () => {
    const w = probe(m), g = w.state.mission!.grube!;
    run(w, 10);
    expect(g.gerettet).toBeCloseTo(20, 0);
    expect(g.schaechte[2]!.luft).toBeCloseTo(0.5, 1);
    run(w, 12);
    expect(g.schaechte[2]!.aus).toBe(true);
    expect(g.schaechte[2]!.rest).toBe(0);
    expect(g.schaechte.reduce((n, s) => n + s.rest, 0) + g.gerettet).toBeCloseTo(120, 5);
    expect(w.command(0, { type: 'schacht', nr: 2 }).ok).toBe(false);
    run(w, 40);
    expect(w.state.winner).toBe(0);
  });
  it('Umschalten nimmt dem Schacht mit der meisten Luft den Strom, rechtzeitig fällt keiner aus', () => {
    const w = probe(m), g = w.state.mission!.grube!;
    for (let i = 0; i < 20 * 80 && w.state.winner === null; i++) {
      const nr = g.schaechte.findIndex((s) => !s.an && s.rest > 0 && (s.luft < 0.6 || g.schaechte.filter((o) => o.an).length < 2));
      if (nr >= 0) expect(w.command(0, { type: 'schacht', nr }).ok).toBe(true);
      expect(g.schaechte.filter((s) => s.an).length).toBeLessThanOrEqual(2);
      w.step();
    }
    expect(w.state.winner).toBe(0);
    expect(g.schaechte.some((s) => s.aus)).toBe(false);
  });
  it('gehört das Umspannwerk dem Gegner, steht alles', () => {
    const w = probe({ ...m, triggers: [{ id: 'a', when: { type: 'time', at: 2 }, actions: [{ type: 'seite', tag: 'werk', side: 1 }] }] }), g = w.state.mission!.grube!;
    run(w, 3);
    const n = g.gerettet;
    run(w, 5);
    expect(g.strom).toBe(false);
    expect(g.gerettet).toBe(n);
  });
});

describe('Zug als Basis, Gleisbruch, Ausgang', () => {
  it('repariert in der Nähe der Wagen und nur dort', () => {
    const w = probe({ zugbasis: { zug: 'z', r: 12, anteil: 0.05 }, triggers: [{ id: 'a', when: los, actions: [{ type: 'zug', id: 'z', wagen: ['lok'], ab: 0.5 }, { type: 'spawn', side: 0, units: { panzer: 1 }, at: [-7, 0] }, { type: 'spawn', side: 0, units: { panzer: 1 }, at: [-34, 34] }] }] });
    run(w, 1);
    const [a, b] = marke(w, 'panzer').sort((p, q) => Math.hypot(p.x - 80, p.z - 80) - Math.hypot(q.x - 80, q.z - 80)) as [ReturnType<typeof marke>[0], ReturnType<typeof marke>[0]];
    a.hp = b.hp = 100;
    run(w, 6);
    expect(a.hp).toBeGreaterThan(180);
    expect(b.hp).toBe(100);
  });
  it('zugbei zählt erst an der Stelle, nicht schon an einem Haltepunkt davor', () => {
    const w = probe({ objectives: [{ id: 'da', text: '', done: { type: 'zugbei', id: 'z', ab: 0.8 } }], triggers: [{ id: 'a', when: los, actions: [{ type: 'gleisbruch', id: 'g', ab: 0.6 }, { type: 'zug', id: 'z', wagen: ['lok'], ab: 0.4, tempo: 8, bis: 0.5 }] }, { id: 'b', when: { type: 'time', at: 15 }, actions: [{ type: 'gleisheil', id: 'g' }, { type: 'fahr', id: 'z', tempo: 8 }] }] });
    run(w, 14);
    expect(w.state.winner).toBeNull();
    expect(w.state.mission!.gleisbruch[0]!.heil).toBe(false);
    run(w, 20);
    expect(w.state.mission!.gleisbruch[0]!.heil).toBe(true);
    expect(w.state.winner).toBe(0);
  });
  it('wer durch den Ausgang geht, ist angekommen und nicht verloren', () => {
    const w = probe({ place: [{ side: 0, kind: 'laster', at: [-40, 0], count: 2, tag: 'w', last: 'verwundete' }], triggers: [{ id: 'a', when: los, actions: [{ type: 'ausgang', tag: 'w', at: [-20, 0], r: 6 }] }], objectives: [{ id: 'heim', text: '', done: { type: 'angekommen', tag: 'w', count: 2 }, fail: { type: 'dead', tag: 'w', count: 1 } }] });
    w.command(0, { type: 'move', ids: marke(w, 'laster').filter((u) => u.last).map((u) => u.id), to: uv(-20, 0) });
    run(w, 20);
    expect(w.state.winner).toBe(0);
    expect(w.state.players[0].stats.lost).toBe(0);
  });
});

describe('Bausteine für Thalvor', () => {
  const nacht: Partial<MissionDef> = { start: { player: 'keine', enemy: 'keine' }, player: 'thalvor', enemy: 'varnholt', schleichen: { r: 8, sekunden: 2, vergessen: 4 }, licht: { schnell: 1.25, langsam: 0.5 } };
  it('Licht macht schneller und weiter sichtbar', () => {
    const w = probe({ ...nacht, place: [{ side: 0, kind: 'laster', at: [0, 0] }] }), u = marke(w, 'laster')[0]!, aus = u.speed, r = w.state.mission!.wache!.r;
    expect(w.command(0, { type: 'licht', an: true }).ok).toBe(true);
    expect(u.speed).toBeCloseTo(aus * 2.5);
    expect(w.state.mission!.wache!.r).toBeGreaterThan(r);
    w.command(0, { type: 'licht', an: false });
    expect(u.speed).toBeCloseTo(aus);
    expect(w.state.mission!.wache!.r).toBe(r);
  });
  it('ohne Schalter in der Mission wird der Befehl abgelehnt', () => {
    expect(probe({}).command(0, { type: 'licht', an: true }).ok).toBe(false);
  });
  it('Wachen geben nach dem Alarm auf, wenn sie niemanden mehr sehen, und gehen auf ihren Posten zurück', () => {
    const w = probe({ ...nacht, place: [{ side: 0, kind: 'laster', at: [0, 0], tag: 'l', zaeh: 40 }, { side: 0, kind: 'laster', at: [0, 80] }, { side: 1, kind: 'schuetzen', at: [5, 0], order: 'posten' }],
      triggers: [{ id: 'fort', when: { type: 'alarm' }, actions: [{ type: 'weg', tag: 'l' }] }] });
    const g = marke(w, 'schuetzen', 1).map((u) => ({ u, x: u.x, z: u.z }));
    run(w, 3);
    expect(w.state.mission!.wache!.alarm).toBe(true);
    run(w, 12);
    expect(w.state.mission!.wache!.alarm).toBe(false);
    for (const { u, x, z } of g) expect(Math.hypot(u.x - x, u.z - z)).toBeLessThan(5);
  });
  it('fremde Truppen beschießen einander sichtbar, aber ohne Folgen', () => {
    const w = probe({ ...nacht, place: [{ side: 0, kind: 'laster', at: [0, 80] }, { side: 1, kind: 'panzer', at: [-14, 0], tag: 'a', order: 'posten', tracht: 'halmark' }, { side: 1, kind: 'panzer', at: [14, 0], tag: 'b', order: 'posten' }],
      triggers: [{ id: 'g', when: los, actions: [{ type: 'gefecht', a: 'a', b: 'b' }] }] });
    let schuesse = 0;
    for (let t = 0; t < 10; t += TICK) { w.step(); schuesse += w.drainEvents().filter((e) => e.type === 'shot').length; }
    expect(schuesse).toBeGreaterThan(4);
    expect(marke(w, 'panzer', 1).every((u) => u.hp === u.maxHp)).toBe(true);
    expect(marke(w, 'panzer', 1).map((u) => u.tracht).sort()).toEqual(['halmark', null].sort());
    expect(w.state.mission!.wache!.alarm).toBe(false);
  });
  it('auf dem Eis bricht ein, wer zu dicht fährt, einzeln hält es', () => {
    const eis = (n: number): World => probe({ triggers: [{ id: 'e', when: los, actions: [{ type: 'eis', at: [0, 0], r: 14 }, { type: 'spawn', side: 0, units: { geleit: n }, at: [0, 0] }] }] });
    const zwei = eis(2), einer = eis(1);
    run(zwei, 9); run(einer, 9);
    expect(marke(zwei, 'geleit').length).toBeLessThan(marke(einer, 'geleit').length + 1);
    expect(einer.state.mission!.eis!.riss).toBe(0);
  });
  it('eine Weiche liegt nur, solange eigene Leute allein im Kreis stehen', () => {
    const w = probe({ gleise: [{ id: 'g', ab: 0.6, seite: 1, laenge: 40 }], weichen: [{ gleis: 'g', at: [0, 20], r: 8 }], triggers: [
      { id: 'a', when: { type: 'time', at: 2 }, actions: [{ type: 'spawn', side: 0, units: { schuetzen: 1 }, at: [0, 20], tag: 'wir' }] },
      { id: 'b', when: { type: 'time', at: 4 }, actions: [{ type: 'weg', tag: 'wir' }] }] });
    run(w, 1); expect(w.state.map.gleise![0]!.an).toBe(false);
    run(w, 2); expect(w.state.map.gleise![0]!.an).toBe(true);
    run(w, 2); expect(w.state.map.gleise![0]!.an).toBe(false);
  });
  it('ein Zug mit Runde kommt aus der Gegenrichtung zurück', () => {
    const w = probe({ triggers: [{ id: 'a', when: los, actions: [{ type: 'zug', id: 'z', wagen: ['lok'], ab: 0.8, tempo: 20, runde: 3 }] }], objectives: [{ id: 'zwei', text: '', done: { type: 'runden', id: 'z', count: 2 } }] });
    run(w, 9);
    expect(w.state.zuege[0]!.richtung).toBe(-1);
    run(w, 15);
    expect(status(w, 'zwei')).toBe('erfuellt');
  });
  it('die Brücke steht über einem Tal, nimmt Schaden und kostet den Sieg', () => {
    const w = probe({ viadukt: { von: 0.4, bis: 0.6, tief: 7, hp: 300 }, objectives: [{ id: 'halten', text: '', done: { type: 'time', at: 999 }, fail: { type: 'viadukt', unter: 0 } }],
      triggers: [{ id: 'a', when: los, actions: [{ type: 'spawn', side: 1, units: { panzer: 2 }, at: [4, 0], order: 'posten' }] }] });
    const h = [...w.state.map.heights], mitte = Math.min(...h);
    expect(mitte).toBeLessThan(-4);
    run(w, 3);
    expect(w.state.mission!.viadukt!.hp).toBeLessThan(300);
    run(w, 20);
    expect(w.state.winner).toBe(1);
  });
  it('ein entfallenes Ziel hält den Sieg nicht auf und verschwindet aus der Liste', () => {
    const w = probe({ objectives: [{ id: 'a', text: '', done: { type: 'time', at: 2 } }, { id: 'b', text: '', done: { type: 'time', at: 999 } }], triggers: [{ id: 'x', when: los, actions: [{ type: 'entfaellt', objective: 'b' }] }] });
    run(w, 3);
    expect(w.state.winner).toBe(0);
    expect(status(w, 'b')).toBeUndefined();
  });
  it('Speichern und Laden mitten in der Nachtfahrt ergibt denselben Stand', () => {
    const g = createGame({ seed: 1, difficulty: 'leicht', mission: 'unter-dem-joch' });
    g.command(0, { type: 'weiter' }); g.command(0, { type: 'licht', an: true });
    const ids = [...g.state.entities.values()].filter((e) => e.kind === 'laster').map((e) => e.id);
    g.command(0, { type: 'move', ids, to: uv(2, -50) });
    for (let i = 0; i < 300; i++) g.step();
    const l = loadGame(g.save())!;
    expect(l.state.mission!.licht).toEqual({ an: true });
    for (const id of ids) expect(l.state.entities.get(id)?.x).toBe(g.state.entities.get(id)?.x);
  });
});

describe('Wracks und Kommandanten', () => {
  const pionier: MissionDef['place'] = [{ side: 0, kind: 'pioniere', at: [-40, 0], tag: 'p' }], start = { player: 'keine', enemy: 'keine' } as const;
  const birg = (w: World): void => { const k = [...w.state.wrecks.values()][0]!; expect(w.command(0, { type: 'salvage', ids: [marke(w, 'pioniere')[0]!.id], wreckId: k.id }).ok).toBe(true); };
  it('ein geflicktes Wrack wird zum eigenen Fahrzeug und zählt für das Ziel', () => {
    const w = probe({ player: 'varnholt', enemy: 'halmark', start, place: pionier, wracks: [{ kind: 'panzer', at: [-36, 0], flicken: 0.5, tag: 'k' }], objectives: [{ id: 'k', text: '', done: { type: 'geborgen', tag: 'k', count: 1 } }, ...LEER.objectives] });
    birg(w); run(w, 25);
    const u = marke(w, 'panzer')[0]!;
    expect(u.hp).toBeGreaterThanOrEqual(u.maxHp * 0.45);
    expect(w.state.wrecks.size).toBe(0);
    expect(status(w, 'k')).toBe('erfuellt');
  });
  it('ein Missionswrack bleibt liegen, bis es jemand zerlegt, und bringt bei Krahl mehr Salz', () => {
    const w = probe({ player: 'varnholt', chef: 'krahl', enemy: 'halmark', start, salt: 0, place: pionier, wracks: [{ kind: 'panzer', at: [-36, 0], salz: 100 }] });
    run(w, 100);
    expect(w.state.wrecks.size).toBe(1);
    birg(w); run(w, 15);
    expect(w.state.players[0].salt).toBe(140);
  });
  it('der Kommandant der Mission wirkt auf die eigenen Einheiten', () => {
    const place: MissionDef['place'] = [{ side: 0, kind: 'haubitze', at: [-40, 0] }], reich = (w: World): number => marke(w, 'haubitze')[0]!.weapon!.range;
    expect(reich(probe({ start, place, chef: 'vessin' }))).toBeCloseTo(reich(probe({ start, place })) * 1.15, 1);
  });
});
