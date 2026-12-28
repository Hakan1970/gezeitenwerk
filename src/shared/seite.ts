import type { Entity, Side } from './types';

/**
 * Welche Seite an diesem Gerät gespielt wird. Gegen den Computer immer 0, im Mehrspieler
 * hat der Gast Seite 1. Nur Bedienung, Darstellung und Ton fragen danach, die Simulation nie:
 * Sie muss auf beiden Geräten dasselbe rechnen.
 */
export let ich: Side = 0;
export let gegner: Side = 1;
export function setzeSeite(s: Side): void { ich = s; gegner = s === 0 ? 1 : 0; }

/** So sieht es an diesem Gerät aus: Ein getarnter Sprengkarren des Gegners wirkt wie ein eigener Förderlaster, eine Attrappe wie ein Geschützturm. */
export function schein(e: Entity): Entity {
  if (!e.maske || e.side === ich) return e;
  return Object.create(e, { kind: { value: e.maske }, ...(e.isBuilding ? {} : { side: { value: ich }, volk: { value: null }, look: { value: null }, rank: { value: 0 }, tier: { value: 0 } }) }) as Entity;
}
