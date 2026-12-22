import type { MapKind, NewGameOptions, Umwelt } from '../shared/types';
import { TICK, WETTER, wetterFuer } from '../shared/data';
import { makeRng, type Rng } from './rng';
import type { World } from './world';

/** Zeitspannen in Sekunden, je [mindestens, Streuung]: bis zur ersten Front, Dauer eines Sturms samt Übergängen, Ruhe dazwischen, Übergang */
const ERSTE = [90, 90] as const, STURM = [50, 40] as const, RUHE = [100, 100] as const, UEBERGANG = [12, 3] as const;

/** Umwelt einer Partie. Missionen spielen immer am Sommerabend bei klarem Himmel, unpassendes Wetter fällt weg. */
export function umweltAus(opts: NewGameOptions, map: MapKind): Umwelt {
  const frei = opts.mission === undefined, jahreszeit = (frei && opts.jahreszeit) || 'sommer', wunsch = (frei && opts.wetter) || 'klar';
  return { tageszeit: (frei && opts.tageszeit) || 'abend', jahreszeit, wetter: wetterFuer(map, jahreszeit).includes(wunsch) ? wunsch : 'klar', staerke: 0, sicht: 1 };
}

/** Lässt das Wetter der Partie aufziehen und wieder abziehen; der Ablauf hängt nur am Seed */
export class Wetter {
  private rng: Rng;
  /** laufende oder nächste Front: Beginn, Ende und Länge der Übergänge */
  private von = 0; private bis = 0; private weich = 1;
  private zieht = false;

  constructor(private w: World, seed: number) {
    this.rng = makeRng(seed ^ 0x19d3b);
    this.front(this.zeit(ERSTE));
  }

  private zeit([least, more]: readonly [number, number]): number { return least + this.rng() * more; }
  private front(von: number): void { this.von = von; this.bis = von + this.zeit(STURM); this.weich = this.zeit(UEBERGANG); }

  step(): void {
    const u = this.w.state.umwelt, t = this.w.state.time;
    if (u.wetter === 'klar' || t < this.von) return;
    const auf = Math.min((t - this.von) / this.weich, 1), ab = Math.min(Math.max((this.bis - t) / this.weich, 0), 1), k = Math.min(auf, ab);
    if (!this.zieht) { this.zieht = true; this.w.emit({ type: 'wetter', art: u.wetter, auf: true }); }
    if (t >= this.bis - this.weich && t - TICK < this.bis - this.weich) this.w.emit({ type: 'wetter', art: u.wetter, auf: false });
    u.staerke = k * k * (3 - 2 * k);
    u.sicht = 1 - (1 - WETTER[u.wetter].sicht) * u.staerke;
    if (t < this.bis) return;
    u.staerke = 0; u.sicht = 1; this.zieht = false;
    this.front(this.bis + this.zeit(RUHE));
  }

  /** Sichtweite bei diesem Wetter; auf halbe Meter gerundet, damit World.reveal wenige Kreise vorhalten muss */
  weite(sight: number): number {
    const k = this.w.state.umwelt.sicht;
    return k === 1 ? sight : Math.round(sight * k * 2) / 2;
  }
}
