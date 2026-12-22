/**
 * Hält die Bildrate: misst laufend und meldet, wann das Bild einfacher (+1) oder wieder schöner (-1) werden soll.
 * Bringt eine schönere Stufe gleich wieder Ruckeln, bleibt sie danach für längere Zeit gesperrt.
 */
export const LANGSAM = 42, FLOTT = 54;

export class Takt {
  fps = 60;
  private slow = 0;
  private gut = 0;
  private ruhe = 4;
  /** Sekunden flüssigen Laufs, bevor eine schönere Stufe versucht wird */
  private warten = 15;
  private seitHoch = 99;

  /** nach einer Wahl von Hand: Messung von vorn */
  neu(): void { this.fps = 60; this.slow = this.gut = 0; this.ruhe = 4; this.warten = 15; this.seitHoch = 99; }

  schritt(dt: number): -1 | 0 | 1 {
    if (dt <= 0) return 0;
    this.fps += (1 / dt - this.fps) * Math.min(dt * 1.2, 0.2);
    this.seitHoch += dt;
    if (this.ruhe > 0) { this.ruhe -= dt; return 0; }
    this.slow = this.fps < LANGSAM ? this.slow + dt : Math.max(this.slow - dt * 2, 0);
    this.gut = this.fps > FLOTT ? this.gut + dt : 0;
    if (this.slow >= 2) {
      if (this.seitHoch < 12) this.warten = Math.min(this.warten * 3, 400);
      this.slow = this.gut = 0; this.ruhe = 2; this.fps = 60;
      return 1;
    }
    if (this.gut >= this.warten) { this.gut = 0; this.ruhe = 1; this.seitHoch = 0; return -1; }
    return 0;
  }
}

/** Eine Stufe der Darstellung. Schatten bleiben immer an, sie machen das Licht aus. */
export interface Stufe { dpr: number; schatten: number; /** Schatten nur jedes n-te Bild neu */ jedes: number; teilchen: number; klein: boolean; /** Pixel, unter denen ein Bauteil wegfällt */ fein: number; /** Teilchen und Schwaden bei Sturm, 0 = nur noch gleichmäßiger Dunst */ wetter: number }
export const STUFEN: readonly Stufe[] = [
  { dpr: 2, schatten: 2048, jedes: 1, teilchen: 1, klein: true, fein: 2, wetter: 1 },
  { dpr: 1.6, schatten: 2048, jedes: 2, teilchen: 0.85, klein: true, fein: 2.5, wetter: 0.85 },
  { dpr: 1.5, schatten: 1024, jedes: 2, teilchen: 0.7, klein: false, fein: 3, wetter: 0.7 },
  { dpr: 1.25, schatten: 1024, jedes: 2, teilchen: 0.55, klein: false, fein: 4, wetter: 0.5 },
  { dpr: 1, schatten: 1024, jedes: 3, teilchen: 0.4, klein: false, fein: 5, wetter: 0.3 },
  { dpr: 0.8, schatten: 512, jedes: 3, teilchen: 0.3, klein: false, fein: 6, wetter: 0 },
  { dpr: 0.65, schatten: 512, jedes: 4, teilchen: 0.25, klein: false, fein: 7, wetter: 0 },
];
/** Einstellung im Menü: die schönste erlaubte Stufe */
export const START = { hoch: 0, mittel: 2, niedrig: 4 } as const;
