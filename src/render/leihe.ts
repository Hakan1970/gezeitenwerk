import type { Kind } from '../shared/types';

/** Einheiten ohne eigene Aufnahmen sprechen mit der Stimme einer verwandten Einheit ihres Volks */
export const LEIHE: Partial<Record<Kind, Kind>> = {
  rollbunker: 'lkw', habicht: 'transport', lanze: 'werfer', zwilling: 'panzer', maulwurf: 'bohrer', flicken: 'panzer', hornisse: 'drohne', schild: 'soeldner', rausch: 'stoerer',
  besatzung: 'lkw', makler: 'laster', kumpel: 'sturm', krad: 'spaeher', kraehe: 'abfang', schuetzin: 'scharf', sprengmeister: 'sprenger', agentin: 'saboteure',
};
/** Schlüssel eines Funkspruchs, etwa krad_los wird spaeher_los */
export const stimme = (key: string): string => { const i = key.indexOf('_'), k = LEIHE[key.slice(0, i) as Kind]; return k ? k + key.slice(i) : key; };
