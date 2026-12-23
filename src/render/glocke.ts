/**
 * Zwei leise Geräusche der Geschichte, rein berechnet: die Bahnglocke im Hintergrund gefälschter Funksprüche
 * und das Rauschen des Störsenders. Eigener Ausgang, damit Musik und Gefechtslärm davon nichts wissen.
 */
export interface Glocke {
  /** drei Schläge, weit weg und durch den Funk gefiltert; dauert der Spruch lange genug, läutet es am Ende noch einmal */
  laeuten(dauer?: number): void;
  /** Der nächste Spruch beginnt: Was noch läuten wollte, schweigt */
  still(): void;
  /** staerke 0..1, laut = Lautstärke der Einstellungen 0..1; still bei Pause */
  takt(staerke: number, laut: number, still: boolean): void;
  dispose(): void;
}

/** Teiltöne einer kleinen Läuteglocke: Frequenz, Anteil, Ausklang in Sekunden */
const TOENE = [[1046, 1, 1.5], [1571, 0.55, 1.1], [2093, 0.4, 0.8], [2790, 0.28, 0.5], [4130, 0.12, 0.25]] as const;
const SCHLAG = 0.62;

export function createGlocke(): Glocke {
  let ac: AudioContext | null = null, aus: GainNode | null = null, funk: BiquadFilterNode | null = null, zisch: GainNode | null = null, tot = false;
  const bereit = (): AudioContext | null => {
    if (tot) return null;
    if (!ac) {
      try { ac = new AudioContext(); } catch { tot = true; return null; }
      aus = ac.createGain(); aus.gain.value = 0; aus.connect(ac.destination);
      funk = ac.createBiquadFilter(); funk.type = 'bandpass'; funk.frequency.value = 1500; funk.Q.value = 0.6; funk.connect(aus);
    }
    if (ac.state === 'suspended') void ac.resume().catch(() => { /* erst nach einer Berührung */ });
    return ac;
  };
  const rauschen = (c: AudioContext): GainNode => {
    const n = c.sampleRate * 3, buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    // knisterndes Band: Rauschen, das in der Stärke wandert, dazu einzelne Knackser
    for (let i = 0, w = 0; i < n; i++) { w = w * 0.9995 + (Math.random() - 0.5) * 0.02; d[i] = (Math.random() * 2 - 1) * (0.55 + Math.max(-0.35, Math.min(0.35, w))) + (Math.random() < 0.0004 ? 0.9 : 0); }
    const src = c.createBufferSource(), g = c.createGain(); src.buffer = buf; src.loop = true; g.gain.value = 0;
    src.connect(g); g.connect(funk!); src.start();
    return g;
  };
  let klingt: GainNode | null = null;
  const still = () => {
    const g = klingt; klingt = null; if (!g || !ac) return;
    g.gain.setTargetAtTime(0, ac.currentTime, 0.06); setTimeout(() => g.disconnect(), 400);
  };
  return {
    still,
    laeuten(dauer = 0) {
      still();
      const c = bereit(); if (!c || !funk) return;
      const aus = klingt = c.createGain(); aus.connect(funk);
      for (const ab of dauer > 4 ? [0.35, dauer - 1.1] : [0.35]) for (let k = 0; k < 3; k++) for (const [f, a, t] of TOENE) {
        const o = c.createOscillator(), g = c.createGain(), at = c.currentTime + ab + k * SCHLAG;
        o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.065 * a, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + t);
        o.connect(g); g.connect(aus); o.start(at); o.stop(at + t + 0.05); o.onended = () => g.disconnect();
      }
    },
    takt(staerke, laut, still) {
      if (!ac && staerke <= 0) return;
      const c = bereit(); if (!c || !aus) return;
      aus.gain.setTargetAtTime(still ? 0 : laut, c.currentTime, 0.08);
      if (staerke > 0 && !zisch) zisch = rauschen(c);
      zisch?.gain.setTargetAtTime(staerke * staerke * 0.16, c.currentTime, 0.3);
    },
    dispose() { tot = true; void ac?.close().catch(() => { /* schon zu */ }); ac = null; },
  };
}
