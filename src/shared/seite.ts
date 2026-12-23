import type { Side } from './types';

/**
 * Welche Seite an diesem Gerät gespielt wird. Gegen den Computer immer 0, im Mehrspieler
 * hat der Gast Seite 1. Nur Bedienung, Darstellung und Ton fragen danach, die Simulation nie:
 * Sie muss auf beiden Geräten dasselbe rechnen.
 */
export let ich: Side = 0;
export let gegner: Side = 1;
export function setzeSeite(s: Side): void { ich = s; gegner = s === 0 ? 1 : 0; }
