import { hypot } from '../shared/mathe';
import type { Blocker, House, HouseSpot, Side } from '../shared/types';
import { BUILDINGS, SEATS } from '../shared/data';
import { TILE } from './map';
import { Ent, QUALM, type World } from './world';

/** Abstand zwischen einem Punkt und der Grundfläche eines Hauses */
export const abstand = (h: HouseSpot, x: number, z: number): number => hypot(Math.max(Math.abs(x - h.x) - h.w / 2, 0), Math.max(Math.abs(z - h.z) - h.d / 2, 0));

/**
 * Neutrale Häuser: Sie stehen im Weg und lassen sich besetzen. Nur solange ein Trupp darin steckt, gibt es eine
 * Entity mit der id des Hauses; sie nimmt Schaden, zählt aber nirgends als Gebäude einer Seite.
 */
export class Haeuser {
  constructor(private w: World) {}

  /** Kacheln der Häuser für die Wegsuche sperren; muss vor dem ersten Gebäude geschehen */
  sperren(grund: Uint8Array): void {
    const { n, houses } = this.w.state.map;
    for (const h of houses) {
      const x0 = Math.round((h.x - h.w / 2) / TILE), z0 = Math.round((h.z - h.d / 2) / TILE), w = Math.round(h.w / TILE), d = Math.round(h.d / TILE);
      for (let z = Math.max(z0, 0); z < Math.min(z0 + d, n); z++) for (let x = Math.max(x0, 0); x < Math.min(x0 + w, n); x++) grund[z * n + x] = 1;
    }
  }

  /** Häuser der Karte übernehmen */
  setzen(): void {
    const { state } = this.w, hp = BUILDINGS.haus.hp;
    state.houses.clear();
    for (const s of state.map.houses) { const id = this.w.newId(); state.houses.set(id, { ...s, id, hp, maxHp: hp, side: null, ruine: false }); }
  }

  /** Warum Trupps dieser Seite nicht hineinkönnen, oder null */
  sperre(h: House, side: Side): Blocker {
    if (h.ruine) return 'Das Haus ist zerstört.';
    if (h.side !== null && h.side !== side) return 'Das Haus ist vom Gegner besetzt.';
    if (this.w.qualmt(h.id)) return QUALM;
    return this.frei(h) > 0 ? null : 'Hier ist kein Platz mehr frei.';
  }
  frei(h: House): number { return SEATS.haus! - (this.w.ent(h.id)?.aboard ?? 0); }

  /** Der erste Trupp ist da: Entity anlegen */
  beziehen(id: number, side: Side): Ent | undefined {
    const h = this.w.state.houses.get(id);
    if (!h || this.sperre(h, side)) return undefined;
    const e = new Ent(h.id, side, 'haus', true, h.x, h.z, 0, h.hp, h.maxHp, (h.w + h.d) * 0.225);
    e.half = Math.min(h.w, h.d) / 2;
    h.side = side;
    this.w.state.entities.set(e.id, e);
    this.w.buildings.push(e);
    return e;
  }

  /** Lebenspunkte übertragen und leere Häuser zurückgeben; World.sweep räumt die Entity danach weg */
  step(): void {
    if (!this.w.state.houses.size) return;
    for (const e of this.w.buildings) {
      if (e.kind !== 'haus' || e.dead) continue;
      const h = this.w.state.houses.get(e.id)!;
      h.hp = e.hp;
      if (!e.riders.length) { e.dead = true; h.side = null; }
    }
  }

  /** Zerschossen: bleibt als Ruine im Weg stehen */
  ruinieren(e: Ent): void {
    const h = this.w.state.houses.get(e.id)!;
    h.hp = 0; h.side = null; h.ruine = true;
    this.w.emit({ type: 'ruine', id: h.id, x: h.x, z: h.z });
  }

  /** Trifft die Grundfläche samt einer Kachel Gasse auf ein Haus? */
  imWeg(x: number, z: number, half: number): boolean {
    const g = half + TILE - 0.1;
    return this.w.state.map.houses.some((h) => Math.abs(h.x - x) < g + h.w / 2 && Math.abs(h.z - z) < g + h.d / 2);
  }
}
