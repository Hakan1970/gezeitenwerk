/** Anteil am Ziel, unter dem es ruckelt und über dem es flüssig ist */
const LANGSAM = 0.7, FLOTT = 0.9;
/** Rate, auf der Handys im Stromsparmodus stehen bleiben */
const SPAR = 30;

/**
 * Hält die Bildrate: misst laufend und meldet, um wie viele Stufen das Bild einfacher (+) oder wieder schöner (-) werden soll.
 * Bringt eine schönere Stufe gleich wieder Ruckeln, bleibt sie danach für längere Zeit gesperrt.
 * Hält das Handy selbst die Bildrate bei 30 fest (Stromsparmodus), hilft keine einfachere Stufe: dann gilt 30 als Ziel.
 */
export class Takt {
  fps = 60;
  /** angestrebte Bilder je Sekunde */
  private ziel = 60;
  private wunsch = 60;
  private slow = 0;
  private gut = 0;
  private ruhe = 4;
  /** Sekunden flüssigen Laufs, bevor eine schönere Stufe versucht wird */
  private warten = 15;
  private seitHoch = 99;
  /** Stufen hintereinander, die bei SPAR nichts gebracht haben */
  private umsonst = 0;

  /** nach einer Wahl von Hand: Messung von vorn */
  neu(wunsch = this.wunsch): void { this.wunsch = this.ziel = wunsch; this.fps = wunsch; this.slow = this.gut = this.umsonst = 0; this.ruhe = 4; this.warten = 15; this.seitHoch = 99; }

  schritt(dt: number): number {
    if (dt <= 0) return 0;
    this.fps += (1 / dt - this.fps) * Math.min(dt * 1.2, 0.2);
    this.seitHoch += dt;
    if (this.ruhe > 0) { this.ruhe -= dt; return 0; }
    // Stromsparmodus wieder aus
    if (this.ziel < this.wunsch && this.fps > SPAR * 1.4) this.ziel = this.wunsch;
    this.slow = this.fps < this.ziel * LANGSAM ? this.slow + dt : Math.max(this.slow - dt * 2, 0);
    this.gut = this.fps > this.ziel * FLOTT ? this.gut + dt : 0;
    if (this.slow >= 2) {
      if (this.seitHoch < 12) this.warten = Math.min(this.warten * 3, 400);
      this.slow = this.gut = 0; this.ruhe = 2;
      const fest = this.ziel > SPAR && Math.abs(this.fps - SPAR) < 1.5;
      this.umsonst = fest ? this.umsonst + 1 : 0;
      // Drei einfachere Stufen und die Rate rührt sich nicht: am Bild liegt es nicht, also zurück zum schöneren
      if (this.umsonst > 3) { this.umsonst = 0; this.ziel = this.fps = SPAR; return -3; }
      this.fps = this.ziel;
      return 1;
    }
    if (this.gut >= this.warten) { this.gut = this.umsonst = 0; this.ruhe = 1; this.seitHoch = 0; return -1; }
    return 0;
  }
}

/**
 * Lässt auf Bildschirmen mit 90, 120 oder 144 Hz gleichmäßig Bilder aus. Das spart Strom, und das Handy wird nicht so heiß,
 * dass es sich nach ein paar Minuten selbst drosselt. Ausgelassen wird nur in ganzen Schritten, sonst stottert die Bewegung.
 */
export class Bremse {
  private readonly abstand = new Float32Array(40).fill(1000 / 60);
  private i = 0;
  private vorher = 0;
  private zuletzt = -1e9;
  /** Millisekunden zwischen zwei Bildern des Bildschirms */
  private hz = 1000 / 60;
  /** grenze: gewünschte Bilder je Sekunde, 0 = alle */
  constructor(public grenze: number) {}
  /** Zeitstempel aus requestAnimationFrame; true = dieses Bild zeichnen */
  dran(now: number): boolean {
    const d = now - this.vorher; this.vorher = now;
    if (d > 2 && d < 100) {
      this.abstand[this.i++ % 40] = d;
      // Das untere Viertel zeigt den Takt des Bildschirms auch dann, wenn einzelne Bilder zu spät kommen
      if (this.i % 40 === 0) this.hz = [...this.abstand].sort((a, b) => a - b)[10]!;
    }
    if (this.grenze > 0) {
      const jedes = Math.max(Math.floor(1000 / this.hz / this.grenze + 0.1), 1);
      if (now - this.zuletzt < (jedes - 0.5) * this.hz) return false;
    }
    this.zuletzt = now;
    return true;
  }
}

/** Eine Stufe der Darstellung. Schatten bleiben immer an, sie machen das Licht aus. */
export interface Stufe { dpr: number; schatten: number; /** Schatten nur jedes n-te Bild neu */ jedes: number; teilchen: number; klein: boolean; /** Pixel, unter denen ein Bauteil wegfällt */ fein: number; /** Teilchen und Schwaden bei Sturm, 0 = nur noch gleichmäßiger Dunst */ wetter: number; /** feinste Körnung und Risse im Boden, das Teuerste je Pixel */ koernung: boolean; /** Stufen des Überstrahlens heller Stellen, 0 = aus */ glut: number; /** Lampen werfen Schatten */ strahl: boolean; /** Schattenfugen unter allem, was steht und fährt */ umfeld: boolean }
export const STUFEN: readonly Stufe[] = [
  { dpr: 2, schatten: 2048, jedes: 1, teilchen: 1, klein: true, fein: 2, wetter: 1, koernung: true, glut: 5, strahl: true, umfeld: true },
  { dpr: 1.6, schatten: 2048, jedes: 2, teilchen: 0.85, klein: true, fein: 2.5, wetter: 0.85, koernung: true, glut: 4, strahl: true, umfeld: true },
  { dpr: 1.5, schatten: 1024, jedes: 2, teilchen: 0.7, klein: false, fein: 3, wetter: 0.7, koernung: true, glut: 3, strahl: false, umfeld: true },
  { dpr: 1.25, schatten: 1024, jedes: 2, teilchen: 0.55, klein: false, fein: 4, wetter: 0.5, koernung: false, glut: 3, strahl: false, umfeld: true },
  { dpr: 1, schatten: 1024, jedes: 3, teilchen: 0.4, klein: false, fein: 5, wetter: 0.3, koernung: false, glut: 3, strahl: false, umfeld: true },
  { dpr: 0.8, schatten: 512, jedes: 3, teilchen: 0.3, klein: false, fein: 6, wetter: 0, koernung: false, glut: 0, strahl: false, umfeld: true },
  { dpr: 0.65, schatten: 512, jedes: 4, teilchen: 0.25, klein: false, fein: 7, wetter: 0, koernung: false, glut: 0, strahl: false, umfeld: false },
];
/** Einstellung im Menü: die schönste erlaubte Stufe */
export const START = { hoch: 0, mittel: 2, niedrig: 4 } as const;
/** „Automatisch“: schönste erlaubte Stufe und die Stufe, mit der ein unbekanntes Gerät beginnt */
export const auto = (handy: boolean, kerne = 8, speicher = 8): { best: number; start: number } =>
  handy ? { best: 1, start: kerne <= 4 || speicher <= 3 ? 3 : 2 } : { best: 0, start: 0 };
