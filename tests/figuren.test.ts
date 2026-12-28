import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Army } from '../src/render/army';
import { Modelle } from '../src/render/modelle';
import { HELDEN, UNITS } from '../src/shared/data';
import type { UnitKind, ViewState } from '../src/shared/types';
import { World } from '../src/sim/world';

/** Nimmt jeden Aufruf an: Boden, Balken und Teilchen sind hier egal */
const stumm = (): never => new Proxy((() => undefined) as object, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : stumm()), apply: () => undefined }) as never;

const s = new World({ seed: 1, difficulty: 'leicht' }).state, mat = new THREE.MeshBasicMaterial();
const e = [...s.entities.values()].find((u) => u.side === 0 && !u.isBuilding)!;
for (const id of [...s.entities.keys()]) if (id !== e.id) s.entities.delete(id);
const army = new Army(mat, mat, new Modelle({} as never), s.factions, stumm(), stumm(), stumm(), stumm());
let gezeichnet: { x: number; z: number }[] = [];
for (const p of Object.values(army.parts)) if (p.geo.getAttribute('iPose')) {
  const push = p.push.bind(p);
  p.push = (m, t, g) => { gezeichnet.push({ x: m.elements[12]!, z: m.elements[14]! }); return push(m, t, g); };
}
/** Standorte aller Soldaten eines Trupps nach einem Bild */
function figuren(kind: UnitKind, tier: number, hidden: boolean): { x: number; z: number }[] {
  // jedes Mal eine neue Nummer, sonst gilt die Einheit als derselbe Trupp mit Verlusten
  s.entities.delete(e.id); Object.assign(e, { id: e.id + 1, kind, tier, hidden, hp: e.maxHp }); s.entities.set(e.id, e); gezeichnet = [];
  army.draw(s, { selected: new Set(), hoverId: null } as unknown as ViewState, 1, 0.016, 0.016, 1, 0, s.map.size, 0, s.map.size);
  return gezeichnet;
}

/** Helden und der Frachtmakler sind allein unterwegs */
const EINZELN: UnitKind[] = [...Object.values(HELDEN), 'makler'];

describe('Soldaten stehen dort, wo ihr Trupp steht', () => {
  const trupps = (Object.keys(UNITS) as UnitKind[]).filter((k) => UNITS[k].armor === 'trupp');
  for (const kind of trupps) it(UNITS[kind].name, () => {
    for (const tier of [0, 1, 2, 3, 4]) for (const hidden of [false, true]) {
      const l = figuren(kind, tier, hidden);
      expect(l.length, `Stufe ${tier}`).toBeGreaterThan(EINZELN.includes(kind) ? 0 : 1);
      for (const f of l) expect(Math.hypot(f.x - e.x, f.z - e.z), `Stufe ${tier}`).toBeLessThan(3);
    }
  });
});
