import type { Nachricht } from './nachricht';

/** Verbindung zum Mitspieler. Sie baut sich nach einem Abbruch selbst wieder auf. */
export interface Leitung {
  sende(m: Nachricht): void;
  /** ruft bei jeder Nachricht, bei jeder neuen Verbindung und bei jedem Abbruch */
  hoere(h: Hoerer): void;
  schliesse(): void;
  /** nur Gastgeber: Während einer Partie kommt niemand anderes herein, auch wenn der Gast kurz weg ist */
  fest?: boolean;
}
export type Stoerung =
  /** unter diesem Code wartet gerade niemand; es wird weiter versucht */
  | 'niemand'
  /** Vermittlung nicht erreichbar; es wird weiter versucht */
  | 'vermittlung'
  /** Browser kann keine Direktverbindungen */
  | 'browser';
export interface Hoerer {
  offen(): void;
  weg(): void;
  nachricht(m: Nachricht): void;
  stoerung(s: Stoerung): void;
  /** nur Gastgeber: Der Raum ist unter diesem Code erreichbar */
  code?(c: string): void;
}

/** Zwei verbundene Leitungen im selben Programm, für Tests. laufzeit() liefert Millisekunden je Nachricht. */
export function paar(laufzeit: () => number = () => 0): [Leitung & { trenne(): void; verbinde(): void }, Leitung] {
  const hs: (Hoerer | null)[] = [null, null];
  let an = true, auf = 0;
  const frei: number[] = [0, 0];
  const mach = (i: 0 | 1): Leitung => ({
    sende(m) {
      if (!an) return;
      const text = JSON.stringify(m), meine = auf, jetzt = Date.now();
      // Reihenfolge bleibt wie bei der echten Verbindung erhalten
      const wann = (frei[i] = Math.max(jetzt + laufzeit(), frei[i]!));
      setTimeout(() => { if (an && meine === auf) hs[1 - i]?.nachricht(JSON.parse(text) as Nachricht); }, wann - jetzt);
    },
    hoere(h) { hs[i] = h; },
    schliesse() { hs[i] = null; },
  });
  return [{ ...mach(0),
    trenne() { an = false; for (const h of hs) h?.weg(); },
    verbinde() { an = true; auf++; for (const h of hs) h?.offen(); } }, mach(1)];
}
