import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { mischer, taktgrenze } from '../src/render/musik';
import { createStimmung, type Lage } from '../src/render/stimmung';
import { TICK } from '../src/shared/data';
import { createGame } from '../src/sim';
import type { GameEvent, GameState } from '../src/shared/types';

const ORDNER = new URL('../src/render/ton/musik/', import.meta.url);

describe('Musik: Teile', () => {
  it.each(['halmark', 'varnholt', 'thalvor'])('%s hat für jede Lage Stücke und zu jedem Eintrag eine Datei', v => {
    const liste = JSON.parse(readFileSync(new URL(`${v}.json`, ORDNER), 'utf8')) as Record<string, { takt: number; takte: number }>;
    const zahl = (l: string) => Object.keys(liste).filter(n => n.replace(/\d+$/, '') === l).length;
    expect(['ruhe', 'spannung', 'kampf', 'krise', 'triumph', 'sieg', 'niederlage', 'auftakt'].map(zahl)).toEqual([4, 3, 4, 2, 1, 1, 1, 1]);
    for (const [n, t] of Object.entries(liste)) { expect(existsSync(new URL(`${v}-${n}.mp3`, ORDNER)), n).toBe(true); expect(t.takt).toBeGreaterThan(0.8); expect(t.takt).toBeLessThan(4); }
    expect(liste.auftakt!.takte).toBe(1);
  });
  it('mischt ohne direkte Wiederholung und lässt keinen Teil aus', () => {
    const zieh = mischer(['a', 'b', 'c']), folge = Array.from({ length: 60 }, zieh);
    for (let i = 1; i < folge.length; i++) expect(folge[i]).not.toBe(folge[i - 1]);
    for (let i = 0; i < 60; i += 3) expect(new Set(folge.slice(i, i + 3)).size).toBe(3);
    expect(mischer(['x'])()).toBe('x');
  });
  it('wechselt nur auf dem Takt', () => {
    expect(taktgrenze(10, 2, 16, 13.1)).toBe(14);
    expect(taktgrenze(10, 2, 16, 14)).toBe(14);
    expect(taktgrenze(10, 2, 16, 13.1, 4)).toBe(18);
    expect(taktgrenze(10, 2, 16, 5)).toBe(10);       // beginnt erst noch
    expect(taktgrenze(10, 2, 6, 19, 4)).toBe(22);    // nie über das Ende hinaus
  });
});

/** Partie vorspulen und dabei wie das Spiel zweimal je Sekunde nach der Lage fragen */
function lauf(sek: number, tu: (s: GameState, t: number) => GameEvent[]): { s: GameState; folge: Lage[] } {
  const g = createGame({ seed: 5, difficulty: 'leicht' }), st = createStimmung(), folge: Lage[] = [];
  for (let i = 0; i < sek / TICK; i++) {
    g.step(); const ev = tu(g.state, i * TICK); st.hoere([...g.drainEvents(), ...ev], g.state);
    if (i % 10 === 0) { const l = st.lage(g.state); if (l !== folge.at(-1)) folge.push(l); }
  }
  return { s: g.state, folge };
}
const mein = (s: GameState, bau: boolean) => [...s.entities.values()].find(e => e.side === 0 && e.isBuilding === bau)!;
const schuss = (s: GameState, to: number): GameEvent => ({ type: 'shot', from: -1, to, kind: 'schuetzen', x: 0, z: 0, tx: 0, tz: 0 });

describe('Musik: Lage der Partie', () => {
  it('bleibt ruhig, solange nichts passiert, auch wenn hinter dem Nebel gekämpft wird', () => {
    expect(lauf(20, s => [schuss(s, -2)]).folge).toEqual(['ruhe']);
  });
  it('steigert sich im Gefecht und beruhigt sich danach wieder', () => {
    const { folge } = lauf(60, (s, t) => t > 5 && t < 15 && Math.round(t / TICK) % 8 === 0 ? [schuss(s, mein(s, false).id)] : []);
    expect(folge[0]).toBe('ruhe'); expect(folge).toContain('kampf'); expect(folge.at(-1)).toBe('ruhe'); expect(folge).not.toContain('krise');
  });
  it('schlägt Alarm, wenn die eigene Basis Schaden nimmt', () => {
    const { folge } = lauf(12, (s, t) => { if (t < 4) return []; const b = mein(s, true); b.hp = Math.max(b.hp - b.maxHp * 0.004, 1); return [schuss(s, b.id)]; });
    expect(folge.at(-1)).toBe('krise');
  });
  it('wird nervös, wenn die gegnerische Superwaffe lädt, und laut, wenn sie auslöst', () => {
    const { folge } = lauf(30, (_, t) => t === 5 ? [{ type: 'countdown', side: 1, power: 'steinschlag', left: 10 }] : t === 15 ? [{ type: 'power', side: 1, power: 'steinschlag', x: 0, z: 0 }] : []);
    expect(folge.slice(0, 3)).toEqual(['ruhe', 'spannung', 'kampf']);
  });
  it('merkt sichtbare bewaffnete Gegner in der Nähe', () => {
    const { folge } = lauf(8, (s, t) => {
      if (t > 3) { const b = mein(s, true), f = [...s.entities.values()].find(e => e.side === 1 && !e.isBuilding)!; Object.assign(f, { kind: 'panzer', x: b.x + 8, z: b.z, px: b.x + 8, pz: b.z }); s.fog.fill(2); }
      return [];
    });
    expect(folge).toContain('spannung');
  });
});
