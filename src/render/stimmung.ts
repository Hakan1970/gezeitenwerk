import { UNITS, isSuper, isUnitKind } from '../shared/data';
import { tileIndex } from '../shared/terrain';
import type { GameEvent, GameState } from '../shared/types';

import { gegner, ich } from '../shared/seite';
/** Lage der Partie aus Sicht des Spielers, von ruhig bis dringend; danach richtet sich die Musik */
export type Lage = 'ruhe' | 'spannung' | 'kampf' | 'krise' | 'triumph';
const STUFE: Record<Lage, number> = { ruhe: 0, spannung: 1, kampf: 2, krise: 3, triumph: 3 };

/** So nah (Meter) macht ein sichtbarer Gegner nervös: an eigenen Gebäuden früher als an Truppen */
const NAH_BASIS = 46, NAH_TRUPP = 30;
/** Sekunden, die es ruhiger sein muss, bevor die Musik nachgibt */
const NACHKLANG = 7;

export interface Stimmung {
  hoere(events: GameEvent[], s: GameState): void;
  /** etwa zweimal je Sekunde aufrufen, solange die Partie läuft */
  lage(s: GameState): Lage;
}

export function createStimmung(): Stimmung {
  let zeit = -1, hitze = 0, not = 0, naheBis = -1, jetzt: Lage = 'ruhe', ruhiger = 0;
  let meist = 0, gegnerMeist = 0;
  const hp = new Map<number, number>();
  const eigen = (s: GameState, id: number) => s.entities.get(id)?.side === ich;

  /** Sieht der Spieler gerade einen bewaffneten Gegner nahe seiner Leute oder ein feindliches Gebäude nahe seiner Truppen? */
  const nahe = (s: GameState): boolean => {
    const wir = [...s.entities.values()].filter(e => e.side === ich);
    for (const g of s.entities.values()) {
      if (g.side !== gegner || g.hidden || (isUnitKind(g.kind) && !UNITS[g.kind].weapon) || s.fog[tileIndex(s.map, g.x, g.z)] !== 2) continue;
      for (const e of wir) {
        if (g.isBuilding && e.isBuilding) continue;
        const r = e.isBuilding ? NAH_BASIS : NAH_TRUPP, dx = e.x - g.x, dz = e.z - g.z;
        if (dx * dx + dz * dz < r * r) return true;
      }
    }
    return false;
  };

  return {
    hoere(events, s) {
      for (const e of events) {
        // nur Gefechte mit eigener Beteiligung, sonst verriete die Musik Dinge hinter dem Nebel
        if (e.type === 'shot') { if (eigen(s, e.from) || eigen(s, e.to)) hitze += 1; }
        else if (e.type === 'death') { if (e.side === ich) hitze += 3; }
        else if (e.type === 'underAttack') { if (e.side === ich) hitze += 2; }
        // Superwaffen: der Countdown macht nervös, der Schlag selbst ist Gefecht; beides hört und sieht der Spieler ohnehin
        else if (e.type === 'countdown') { if (e.side === gegner) naheBis = Math.max(naheBis, s.time + 14); }
        else if (e.type === 'power' && isSuper(e.power)) hitze += 16;
      }
      hitze = Math.min(hitze, 40);
    },
    lage(s) {
      const dt = zeit < 0 ? 0 : Math.max(s.time - zeit, 0); zeit = s.time;
      hitze *= 0.5 ** (dt / 5); not *= 0.5 ** (dt / 10);

      let haus = 0, fremd = 0, voll = 0, verlust = 0;
      const da = new Set<number>();
      for (const e of s.entities.values()) {
        if (!e.isBuilding || e.progress < 1) continue;
        if (e.side === gegner) { fremd++; continue; }
        haus++; voll += e.maxHp; da.add(e.id);
        verlust += Math.max((hp.get(e.id) ?? e.hp) - e.hp, 0); hp.set(e.id, e.hp);
      }
      // zerstört oder verkauft; beim Verkauf in Ruhe bleibt die Hitze niedrig, dann zählt es nicht
      for (const [id, rest] of hp) if (!da.has(id)) { hp.delete(id); if (hitze > 1) verlust += rest; }
      meist = Math.max(meist, haus); gegnerMeist = Math.max(gegnerMeist, fremd);
      if (voll > 0) not += verlust / voll;
      if (nahe(s)) naheBis = s.time + 9;

      const ziele = s.mission?.objectives.filter(o => !o.optional && o.status === 'offen') ?? [], letztes = ziele.length === 1 ? ziele[0]! : null;
      const fastSieg = s.mission ? !!letztes?.progress && letztes.progress.goal > 1 && letztes.progress.now / letztes.progress.goal >= 0.75
        : gegnerMeist >= 4 && fremd <= gegnerMeist * 0.34;
      const fastVerloren = meist >= 4 && haus <= meist * 0.34;
      const uhr = ziele.some(o => o.timeLeft !== null && o.timeLeft < 40);

      const kampf = hitze > (STUFE[jetzt] >= 2 ? 1.2 : 5);
      const will: Lage = not > (jetzt === 'krise' ? 0.015 : 0.05) || (kampf && fastVerloren) ? 'krise'
        : kampf ? (fastSieg ? 'triumph' : 'kampf')
        : s.time < naheBis || uhr || hitze > 1.5 ? 'spannung' : 'ruhe';

      // Steigern sofort, nachgeben erst nach einer Weile
      ruhiger = STUFE[will] < STUFE[jetzt] ? ruhiger + dt : 0;
      if (STUFE[will] >= STUFE[jetzt] || ruhiger >= NACHKLANG) { jetzt = will; ruhiger = 0; }
      return jetzt;
    },
  };
}
