import { BUILDINGS, KAPER_HP, POWERS, UNITS, isJet, isSuper, madeAt } from '../shared/data';
import type { BuildingKind, Entity, PowerId, UnitKind } from '../shared/types';
import { armed, foot, kaperer, mender, type Controller } from './controller';
import { kindIcon, type IconName } from './icons';

import { ich } from '../shared/seite';
/**
 * Was die Auswahl anbietet. Die Leiste zeigt immer nur die Möglichkeiten dessen, was gerade gewählt ist.
 *
 * Neues hängt sich so ein:
 * - Einheit: Eintrag in UNITS genügt. Ihre Karte erscheint bei dem Gebäude, das in `from` steht.
 * - Gebäude: Eintrag in BUILDINGS und BUILD_ORDER genügt. Seine Karte erscheint beim Baufahrzeug.
 * - Ausbau eines Gebäudes: Eintrag in AUSBAU genügt.
 * - Eigener Befehl, etwa eine Fähigkeit (Beispiel: superwaffe): hier eine Zeile in BEFEHLE.
 */
export interface Befehl {
  id: string;
  icon: IconName;
  label: string;
  /** Überschrift und Text des Kastens beim Zeigen; title fehlt, wenn sie gleich label ist */
  title?: string;
  info: string | ((c: Controller) => string);
  key?: string;
  /** passt der Befehl zur Auswahl? us: gewählte eigene Einheiten, b: gewähltes eigenes Gebäude */
  when(c: Controller, us: Entity[], b: Entity | null): boolean;
  run(c: Controller, b: Entity | null): void;
  /** Schalter: gerade aktiv? */
  on?(c: Controller): boolean;
  /** warum es gerade nicht geht; leer, wenn es geht */
  why?(c: Controller): string;
}

const load = (c: Controller): boolean => c.list().some(e => e.side === ich && e.aboard > 0);

/** Superwaffe, die zu diesem Bauwerk gehört */
const superOf = (b: Entity | null): PowerId | undefined => (b && b.progress >= 1 && BUILDINGS[b.kind as BuildingKind].volk ? (Object.keys(POWERS) as PowerId[]).find(id => isSuper(id) && POWERS[id].site === b.kind) : undefined);

export const BEFEHLE: Befehl[] = [
  { id: 'superwaffe', icon: 'angriff', label: 'Auslösen', title: 'Superwaffe auslösen', info: c => { const id = superOf(c.building()); return id ? POWERS[id].info : ''; },
    when: (_c, _us, b) => !!superOf(b), run: (c, b) => { const id = superOf(b); if (id) c.usePower(id); }, on: c => !!c.aiming && c.aiming === superOf(c.building()), why: c => { const id = superOf(c.building()); return id ? c.whyNotPower(id) : ''; } },
  { id: 'angriff', icon: 'angriff', label: 'Angriff', title: 'Angriffsmarsch', key: 'A', info: 'Rückt vor und bekämpft alles auf dem Weg.',
    when: (_, us) => us.some(armed), run: c => c.setMode('attack', c.touch), on: c => c.mode === 'attack' },
  { id: 'reparatur', icon: 'reparieren', label: 'Reparatur', title: 'Reparieren und übernehmen', key: 'F', info: `Danach ein beschädigtes eigenes Ziel wählen. Pioniere übernehmen damit auch gegnerische Gebäude und Fahrzeuge, die höchstens noch ${KAPER_HP * 100} % haben, und arbeiten an markierten Orten der Mission. Rechtsklick darauf geht auch direkt.`,
    when: (_, us) => us.some(mender), run: c => c.setMode('repair'), on: c => c.mode === 'repair' },
  { id: 'uebernehmen', icon: kindIcon('panzer'), label: 'Kapern', title: 'Übernehmen', key: 'F', info: c => c.units().some(e => e.kind === 'agentin') ? 'Danach ein gegnerisches Gebäude oder Fahrzeug wählen. Die Agentin übernimmt Gebäude aus der Ferne, stiehlt Salz aus Salzwerk, Zentrale und Handelsgebäuden und legt Fahrzeuge lahm. Rechtsklick geht auch direkt.' : `Danach ein gegnerisches Bodenfahrzeug wählen, das höchstens noch ${KAPER_HP * 100} % hat. Der Trupp wird seine Besatzung und ist danach weg.`,
    when: (_, us) => us.some(kaperer) && !us.some(mender), run: c => c.setMode('repair'), on: c => c.mode === 'repair' },
  { id: 'aussteigen', icon: 'aussteigen', label: 'Aussteigen', key: 'G', info: 'Alle Trupps an Bord steigen aus.',
    when: load, run: c => c.hop() },
  { id: 'einsteigen', icon: 'einsteigen', label: 'Einsteigen', key: 'G', info: 'Danach ein Transportfahrzeug, ein eigenes Gebäude oder ein leeres Haus wählen. Von dort schießen die Trupps weiter. Ein besetztes Gebäude kann niemand übernehmen, aber Feuer und Artillerie treiben die Trupps hinaus. Rechtsklick geht auch direkt.',
    when: (c, us) => !load(c) && us.some(foot), run: c => c.setMode('enter'), on: c => c.mode === 'enter' },
  { id: 'stopp', icon: 'stopp', label: 'Stopp', key: 'S', info: c => `Bricht den laufenden Befehl ab.${c.units().some(e => isJet(e.kind)) ? ' Flugzeuge kehren zum Flugplatz zurück.' : ''}`,
    when: (_, us) => us.length > 0, run: c => c.stop() },
  { id: 'treff', icon: 'sammelpunkt', label: 'Treff', title: 'Treffpunkt', info: 'Neue Einheiten sammeln sich dort. Rechtsklick ins Gelände geht auch direkt.',
    when: (c, _, b) => !!b && b.progress >= 1 && c.trainables(b).length > 0, run: c => c.setMode('rally'), on: c => c.mode === 'rally' },
  { id: 'weiterbauen', icon: kindIcon('bauwagen'), label: 'Weiterbauen', info: 'Schickt das nächste freie Baufahrzeug zu dieser Baustelle.',
    when: (c, _, b) => !!b && b.progress < 1 && c.resting().includes(b), run: (c, b) => { if (b) c.resume(b); }, why: c => c.whyNoBuilder() },
];

/** Befehle, die zur aktuellen Auswahl gehören, in fester Reihenfolge */
export const befehle = (c: Controller): Befehl[] => { const us = c.units(), b = c.building(); return BEFEHLE.filter(o => o.when(c, us, b)); };

/** Überschrift über den Karten */
export const kartenTitel = (b: Entity | null): string => (!b ? 'Bauen' : b.kind === 'lage' ? 'Forschung' : (Object.keys(UNITS) as UnitKind[]).some(k => madeAt(k, b.kind)) ? (b.kind === 'kaserne' ? 'Ausbilden' : 'Herstellen') : 'Ausbau');
