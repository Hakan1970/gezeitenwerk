import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ALLE } from '../src/campaign/missions';
import type { Game, GameEvent, GameState } from '../src/shared/types';
import { createGame, loadGame } from '../src/sim';
import type { World } from '../src/sim/world';
import { Wegmarken, clearCheckpoints, passt, readCheckpoints, saveAt, writeCheckpoint } from '../src/ui/checkpoints';
import { Bot } from './bot';

/** Speicher des Browsers mit begrenztem Platz */
class Speicher {
  daten = new Map<string, string>();
  platz = Infinity;
  get length(): number { return this.daten.size; }
  key(i: number): string | null { return [...this.daten.keys()][i] ?? null; }
  getItem(k: string): string | null { return this.daten.get(k) ?? null; }
  removeItem(k: string): void { this.daten.delete(k); }
  setItem(k: string, v: string): void {
    const rest = [...this.daten].reduce((n, [q, w]) => n + (q === k ? 0 : w.length), 0);
    if (rest + v.length > this.platz) throw new Error('voll');
    this.daten.set(k, v);
  }
}
let speicher: Speicher;
beforeEach(() => { speicher = new Speicher(); vi.stubGlobal('localStorage', speicher); });
afterEach(async () => { vi.unstubAllGlobals(); await new Promise((ok) => setImmediate(ok)); });

const summe = (g: Game): number => (g as World).pruefsumme();
/** spielt bis zum Ende und sichert wie im Spiel; merkt sich die Prüfsumme an jedem Punkt */
function spiele(g: Game, bis = 2400): Map<number, number> {
  const bot = new Bot(g), marken = new Wegmarken(g.state), summen = new Map<number, number>();
  bot.wahl = 1;
  while (g.state.winner === null && g.state.time < bis) {
    g.step(); bot.step();
    const text = marken.pruefe(g.drainEvents(), g.state);
    if (text) { expect(writeCheckpoint(g.save(), g.state.mission!.uhr, text)).toBe(true); summen.set(g.state.tick, summe(g)); }
  }
  return summen;
}

describe('Checkpoints', () => {
  it.each(ALLE.flatMap((c) => c.missions.map((m) => m.id)))('%s: legt Punkte an, jeder lädt genau die Lage von damals', (id) => {
    const summen = spiele(createGame({ seed: 1, difficulty: 'leicht', mission: id })), r = readCheckpoints(id)!;
    expect(r.punkte.length).toBeGreaterThan(0);
    for (const p of [r.punkte[0]!, r.punkte[r.punkte.length - 1]!]) {
      const g = loadGame(saveAt(r, p))!;
      expect(g).not.toBeNull();
      expect(g.state.winner).toBeNull();
      expect(g.state.mission!.szene).toBeNull();
      expect(g.state.mission!.uhr).toBeCloseTo(p.uhr, 6);
      expect(summe(g)).toBe(summen.get(p.tick));
    }
  }, 120000);

  it('ab einem früheren Punkt: ältere Punkte bleiben, die vom verworfenen Weg verschwinden', () => {
    const id = 'weisse-pfanne';
    spiele(createGame({ seed: 1, difficulty: 'leicht', mission: id }));
    const r = readCheckpoints(id)!;
    expect(r.punkte.length).toBeGreaterThan(2);
    const g = loadGame(saveAt(r, r.punkte[1]!))!, ich = [...g.state.entities.values()].find((e) => e.side === 0 && !e.isBuilding)!;
    expect(g.command(0, { type: 'move', ids: [ich.id], to: { x: ich.x + 5, z: ich.z } }).ok).toBe(true);
    for (let i = 0; i < 40; i++) g.step();
    writeCheckpoint(g.save(), g.state.mission!.uhr, 'neuer Weg');
    const neu = readCheckpoints(id)!;
    expect(neu.punkte.map((p) => p.text)).toEqual([r.punkte[0]!.text, r.punkte[1]!.text, 'neuer Weg']);
    expect(neu.punkte.every((p) => loadGame(saveAt(neu, p)) !== null)).toBe(true);
  }, 60000);

  it('andere Schwierigkeit oder andere Fassung zählen nicht mit', () => {
    const stand = (difficulty: 'leicht' | 'schwer') => { const g = createGame({ seed: 1, difficulty, mission: 'weisse-pfanne' }); for (let i = 0; i < 20; i++) g.step(); return g.save(); };
    writeCheckpoint(stand('leicht'), 1, 'a');
    const r = readCheckpoints('weisse-pfanne');
    expect(passt(r, stand('leicht').opts)).toBe(true);
    expect(passt(r, stand('schwer').opts)).toBe(false);
    writeCheckpoint(stand('schwer'), 1, 'b');
    expect(readCheckpoints('weisse-pfanne')!.punkte.map((p) => p.text)).toEqual(['b']);
    writeCheckpoint({ ...stand('leicht'), version: -1 }, 1, 'c');
    expect(readCheckpoints('weisse-pfanne')).toBeNull();
    clearCheckpoints('weisse-pfanne');
    expect(speicher.length).toBe(0);
  });

  it('voller Speicher: alte Checkpoints weichen, Spielstände bleiben', () => {
    const save = (id: string) => createGame({ seed: 1, difficulty: 'leicht', mission: id }).save();
    speicher.setItem('gezeitenwerk.stand.1', 'x'.repeat(500));
    writeCheckpoint(save('weisse-pfanne'), 1, 'a');
    speicher.platz = [...speicher.daten.values()].join('').length + 50;
    expect(writeCheckpoint(save('kaltjoch'), 1, 'b')).toBe(true);
    expect(readCheckpoints('weisse-pfanne')).toBeNull();
    expect(speicher.getItem('gezeitenwerk.stand.1')).not.toBeNull();
    speicher.platz = 510;
    expect(writeCheckpoint(save('kaltjoch'), 2, 'c')).toBe(false);
  });

  it('wartet auf Szenen und offene Fragen und sichert keine verlorene Lage', () => {
    const st = createGame({ seed: 1, difficulty: 'leicht', mission: 'weisse-pfanne' }).state as GameState, m = st.mission!, o = m.objectives[0]!;
    m.szene = null; m.frage = null; st.time = 0;
    const w = new Wegmarken(st), fertig: GameEvent = { type: 'objective', id: o.id, status: 'erfuellt' };
    st.time = 5; expect(w.pruefe([fertig], st)).toBeNull();
    st.time = 40; m.frage = { id: 'f', text: '', optionen: ['a', 'b'], rest: 9, von: 9 }; expect(w.pruefe([], st)).toBeNull();
    m.frage = null; expect(w.pruefe([], st)).toBe('Nach deiner Entscheidung');
    st.time = 290; expect(w.pruefe([{ type: 'underAttack', side: 0, x: 0, z: 0 } as GameEvent], st)).toBeNull();
    st.time = 303; expect(w.pruefe([], st)).toBe('Zwischenstand');
    st.time = 400; o.optional = false; o.status = 'gescheitert'; expect(w.pruefe([fertig], st)).toBeNull();
  });
});
