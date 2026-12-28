import { SCHRITT } from '../src/render/massstab';
import { describe, expect, it } from 'vitest';
import { BETRIEB, DAUER, KETTEN, QUIETSCH, SCHRITTE, bodenVon, createBewegung } from '../src/render/bewegung';
import { MOTOR } from '../src/render/sound';
import LISTE from '../src/render/ton/bewegung.json';
import { BUILDINGS, UNITS } from '../src/shared/data';
import type { BuildingKind, CameraState, GameState, UnitKind } from '../src/shared/types';

const ort = (kind: string, jahreszeit = 'sommer', roads: { x: number; z: number }[][] = []) => ({ map: { kind, roads }, umwelt: { jahreszeit } }) as unknown as GameState;

describe('Geräusche der Bewegungen', () => {
  it('legt die Aufnahmen ohne Überlappung hintereinander', () => {
    let ende = 0;
    for (const [n, [von, laenge]] of Object.entries(LISTE) as [string, [number, number]][]) { expect(von, n).toBeGreaterThanOrEqual(ende); expect(laenge, n).toBeGreaterThan(0.1); expect(laenge, n).toBeLessThan(9); ende = von + laenge; }
    for (const n of [...Object.keys(DAUER), ...Object.values(SCHRITTE).flat(), ...QUIETSCH]) expect(LISTE).toHaveProperty(n);
  });
  it('lässt genau die Fahrzeuge ohne Räder auf Ketten rasseln', () => {
    for (const k of Object.keys(UNITS) as UnitKind[]) expect(!!KETTEN[k], k).toBe(UNITS[k].armor === 'fahrzeug' && !MOTOR[k]);
  });
  it('gibt jedem Gebäude mit laufenden Teilen einen Klang', () => {
    const still = ['kaserne', 'turm', 'flakturm', 'attrappe', 'bunker', 'minen', 'stollen', 'hubplatz', 'haus'];
    for (const k of Object.keys(BUILDINGS) as BuildingKind[]) expect(!!BETRIEB[k], k).toBe(!still.includes(k));
  });
  it('erkennt den Boden unter den Füßen', () => {
    const weg = [[{ x: 0, z: 0 }, { x: 20, z: 0 }]];
    expect(bodenVon(ort('paesse'), 5, 5)).toBe('erde'); expect(bodenVon(ort('oase'), 5, 5)).toBe('sand');
    expect(bodenVon(ort('stadt', 'sommer', weg), 10, 1)).toBe('stein'); expect(bodenVon(ort('stadt', 'sommer', weg), 30, 0)).toBe('erde');
    expect(bodenVon(ort('stadt', 'winter', weg), 10, 1)).toBe('schnee');
  });
});

/** Tonausgabe zum Mitschreiben: die Uhr stellt der Test */
const buehne = async () => {
  const gespielt: string[] = [], regler = () => ({ value: 0, setTargetAtTime(v: number) { this.value = v; } }), pegel = new Map<string, { value: number }>();
  const name = (von: number) => Object.entries(LISTE).find(([, l]) => l[0] === von)![0];
  const c = {
    currentTime: 1,
    createGain: () => ({ gain: regler(), connect() {}, disconnect() {} }),
    createBufferSource: () => ({ playbackRate: regler(), loop: false, loopStart: 0, ziel: null as null | { gain: { value: number } }, onended: null as null | (() => void), connect(z: never) { this.ziel = z; }, stop() {}, start(_t: number, von: number) { if (this.loop) pegel.set(name(this.loopStart), this.ziel!.gain); else { gespielt.push(name(von)); this.onended?.(); } } }),
    decodeAudioData: (_b: unknown, ok: (x: unknown) => void) => ok({}),
  };
  const alt = globalThis.fetch; globalThis.fetch = (async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) })) as never;
  const b = createBewegung(c as never, {} as never), cam: CameraState = { x: 0, z: 0, dist: 30 };
  const e = { id: 1, side: 0, kind: 'panzer', isBuilding: false, x: 0, z: 0, heading: 0, aim: 0, progress: 1, state: 'idle', targetId: null as number | null, queue: [] as unknown[], hidden: false, aboard: 0, alt: 0, jammed: false };
  const spieler = () => ({ powerMade: 10, powerUsed: 5, tech: { gebaeude: 0 } });
  const s = { map: { kind: 'paesse', roads: [], n: 50, tile: 2, size: 100 }, umwelt: { jahreszeit: 'sommer' }, fog: new Uint8Array(2500).fill(2), factions: ['varnholt', 'halmark'], chefs: [null, null], players: [spieler(), spieler()], entities: new Map([[1, e]]), zuege: [] };
  const takt = (n = 1, dx = 0, laeuft = true) => { for (let i = 0; i < n; i++) { c.currentTime += 0.2; e.x += dx; b.takt(s as never, cam, laeuft); } };
  takt(); await new Promise(r => setTimeout(r, 5)); globalThis.fetch = alt;
  return { e, s, gespielt, takt, laut: (n: string) => pegel.get(n)?.value ?? 0 };
};

describe('Bewegungen im Spiel', () => {
  it('lässt einen Panzer anfahren, rasseln und bremsen; in der Pause ist Ruhe', async () => {
    const b = await buehne(); b.takt(6); expect(b.gespielt).toEqual([]);
    b.takt(8, 0.5); expect(b.gespielt).toEqual(['anfahrkette']); expect(b.laut('kettenlauf')).toBeGreaterThan(0.03);
    b.takt(1, 0, false); expect(b.laut('kettenlauf')).toBe(0);
    b.takt(1, 0.5); b.takt(2); expect(b.gespielt).toEqual(['anfahrkette', 'haltkette']); expect(b.laut('kettenlauf')).toBe(0);
  });
  it('lässt Ketten beim Fahren immer wieder quietschen, in Kurven öfter', async () => {
    const zahl = async (kurve: number, kind = 'panzer') => { const b = await buehne(); b.e.kind = kind; for (let i = 0; i < 150; i++) { b.e.heading += kurve; b.takt(1, i % 40 < 20 ? 0.6 : -0.6); } return b.gespielt.filter(x => (QUIETSCH as string[]).includes(x)).length; };
    const gerade = await zahl(0), kurven = await zahl(0.2);
    expect(gerade).toBeGreaterThanOrEqual(3); expect(gerade).toBeLessThanOrEqual(10); expect(kurven).toBeGreaterThan(gerade);
    expect(await zahl(0.2, 'laster')).toBe(0);
  });
  it('lässt Trupps im Takt ihrer Beine laufen', async () => {
    const b = await buehne(); b.e.kind = 'schuetzen'; b.takt(10, 1.1);
    const n = b.gespielt.filter(x => x.startsWith('erde')).length; const soll = (10 * 1.1) / (SCHRITT / 2); expect(Math.abs(n - soll)).toBeLessThanOrEqual(1.5);
  });
  it('schweigt im Nebel des Krieges und bei getarnten Gegnern', async () => {
    const b = await buehne(); b.s.fog.fill(1); b.takt(8, 0.5); expect(b.gespielt).toEqual([]);
    const c = await buehne(); c.e.side = 1; c.e.hidden = true; c.takt(8, 0.5); expect(c.gespielt).toEqual([]);
  });
  it('dreht den Turm hörbar', async () => {
    const b = await buehne(); b.e.aim = 0.3; b.takt(); expect(b.laut('turmdreh')).toBeGreaterThan(0.01); b.takt(); expect(b.laut('turmdreh')).toBe(0);
  });
  it('schaltet Gebäude mit dem Strom ab und meldet es einmal', async () => {
    const b = await buehne(); Object.assign(b.e, { kind: 'fabrik', isBuilding: true }); b.takt(); expect(b.laut('halle')).toBe(0);
    b.e.queue = [{}]; b.takt(2); expect(b.laut('halle')).toBeGreaterThan(0.02);
    b.s.players[0]!.powerUsed = 20; b.takt(5); expect(b.laut('halle')).toBe(0); expect(b.gespielt).toEqual(['stromaus']);
    b.takt(15); b.s.players[0]!.powerUsed = 5; b.takt(2); expect(b.gespielt).toEqual(['stromaus', 'stroman']); expect(b.laut('halle')).toBeGreaterThan(0.02);
  });
  it('lässt die Halle mit Varnholts Grubenstrom auch bei Strommangel weiterlaufen', async () => {
    const b = await buehne(); Object.assign(b.e, { kind: 'fabrik', isBuilding: true, queue: [{}] });
    b.s.players[0]!.tech.gebaeude = 4; b.s.players[0]!.powerUsed = 20; b.takt(5);
    expect(b.laut('halle')).toBeGreaterThan(0.02); expect(b.gespielt).toEqual([]);
  });
});
