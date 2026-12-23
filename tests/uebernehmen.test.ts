import { beforeAll, describe, expect, it, vi } from 'vitest';
import { MISSIONS } from '../src/campaign/missions';
import type { Entity, UIContext, UnitKind } from '../src/shared/types';
import type { Controller as Bedienung } from '../src/ui/controller';
import type { Ent } from '../src/sim/world';
import { World } from '../src/sim/world';
import { leaves } from './bot';
import { inner, run } from './helpers';

/** Übernahmeziele so befehlen, wie ein Mensch es tut: über Auswahl und Klick statt direkt an die Simulation */
let Controller: typeof Bedienung;
beforeAll(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {} }));
  ({ Controller } = await import('../src/ui/controller'));
});

/** Blick senkrecht von oben, zehn Pixel je Meter */
function bediene(w: World): Bedienung {
  const sound = new Proxy({}, { get: () => () => {} });
  const renderer = { ping() {}, worldToScreen: (x: number, _y: number, z: number) => ({ x: x * 10, y: z * 10, visible: true }), screenToGround: (x: number, y: number) => ({ x: x / 10, z: y / 10 }) };
  return new Controller({ game: w, renderer, sound } as unknown as UIContext, {} as never);
}
const ziele = MISSIONS.flatMap((m) => {
  const tags = new Set(m.objectives.flatMap((o) => leaves(o.done)).flatMap((c) => (c.type === 'erobert' ? [c.tag] : [])));
  return [...tags].map((t) => [m.id, t] as const);
});
/** Mission nach der Eröffnung, das Ziel gehört dem Gegner; die Truppen stehen daneben */
function lage(id: string, tag: string, ...arten: UnitKind[]): { w: World; b: Ent; us: Ent[]; ctl: Bedienung } {
  const w = new World({ seed: 1, difficulty: 'leicht', mission: id });
  for (let i = 0; i < 40 && (i < 4 || w.state.mission!.szene); i++) { if (w.state.mission!.szene) w.command(0, { type: 'weiter' }); run(w, 0.5); }
  const lauf = w as unknown as { mission: { act(a: unknown): void; def: (typeof MISSIONS)[number]; group(t: string): Ent[] } };
  if (!lauf.mission.group(tag).length) lauf.mission.act(lauf.mission.def.triggers.flatMap((t) => t.actions).find((a) => a.type === 'baue' && a.tag === tag));
  const b = lauf.mission.group(tag).find((e) => e.isBuilding)!;
  if (b.side === 0) lauf.mission.act({ type: 'seite', tag, side: 1 });
  w.fogs[0].fill(2);
  const us = arten.map((k, i) => inner(w).addUnit(k, 0, b.x + 9, b.z + i * 2));
  const ctl = bediene(w);
  ctl.select(us.map((u) => u.id));
  return { w, b, us, ctl };
}
const klick = (ctl: Bedienung, b: Entity): void => { ctl.order(b.x * 10, b.z * 10, ctl.pick(b.x * 10, b.z * 10, 14)); };

it('es gibt Übernahmeziele zu prüfen', () => expect(ziele.length).toBeGreaterThanOrEqual(7));

describe.each(ziele)('%s: Ziel „%s“ übernehmen', (id, tag) => {
  it('Klick mit gewählten Pionieren', () => {
    const { b, us, ctl } = lage(id, tag, 'pioniere', 'pioniere');
    expect(ctl.canCapture(ctl.pick(b.x * 10, b.z * 10, 14))).toBe(true);
    klick(ctl, b);
    expect(us.map((u) => [u.state, u.targetId])).toEqual([['capture', b.id], ['capture', b.id]]);
  });
  it('Knopf „Reparatur“, dann das Gebäude', () => {
    const { b, us, ctl } = lage(id, tag, 'pioniere');
    ctl.setMode('repair');
    klick(ctl, b);
    expect([us[0]!.state, us[0]!.targetId, ctl.mode]).toEqual(['capture', b.id, 'normal']);
  });
  it('gemischte Auswahl: Pioniere übernehmen, die Kämpfer gehen mit und greifen nicht an', () => {
    const { b, us, ctl } = lage(id, tag, 'pioniere', 'schuetzen');
    klick(ctl, b);
    expect([us[0]!.state, us[0]!.targetId]).toEqual(['capture', b.id]);
    expect([us[1]!.state, us[1]!.targetId]).toEqual(['move', null]);
  });
});

it('Knopf „Pioniere schicken“ am Ziel übernimmt nacheinander alle drei Blockwerke', () => {
  const { w, us, ctl } = lage('dreital', 'werk', 'pioniere', 'pioniere', 'pioniere');
  const ort = () => w.state.mission!.objectives.find((o) => o.id === 'werke')!.marker!, gesehen = new Set<string>();
  expect(ctl.fuerPioniere('werke')).toBe(true);
  for (let i = 0; i < 3; i++) {
    gesehen.add(`${ort().x},${ort().z}`);
    ctl.schickePioniere('werke');
    const b = w.ent(us[0]!.targetId)!;
    expect([b.beute, b.side, us[0]!.state]).toEqual([true, 1, 'capture']);
    b.seized = 0.999; us[0]!.x = b.x + 5; us[0]!.z = b.z;
    for (let k = 0; k < 200 && b.side === 1; k++) w.step();
    expect(b.side).toBe(0);
    run(w, 0.2);
    for (let k = 0; k < 20 && w.state.mission!.szene; k++) { w.command(0, { type: 'weiter' }); w.step(); }
  }
  expect(gesehen.size).toBe(3);
});

it('geschützte Gebäude, die kein Ziel sind, bleiben unantastbar, und das Spiel sagt es', () => {
  const w = new World({ seed: 1, difficulty: 'leicht', mission: 'stumme-nacht' });
  while (w.state.mission!.szene) { w.command(0, { type: 'weiter' }); w.step(); }
  w.fogs[0].fill(2);
  const ctl = bediene(w), p = w.units.find((u) => u.side === 0 && u.kind === 'pioniere')!, b = w.buildings.find((e) => e.side === 1 && e.schutz)!;
  ctl.select([p.id]);
  expect(ctl.canCapture(ctl.pick(b.x * 10, b.z * 10, 14))).toBe(false);
  const texte: string[] = [];
  ctl.notify = (s) => { texte.push(s); };
  ctl.setMode('repair');
  klick(ctl, b);
  expect(texte).toEqual(['Dieses Gebäude musst du nicht übernehmen. Dein Ziel: Bring Veit in den markierten Kreis am Störsender.']);
  expect([p.state, ctl.mode]).toEqual(['idle', 'normal']);
});
