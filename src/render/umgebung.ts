import { ich } from '../shared/seite';
import { tileIndex } from '../shared/terrain';
import type { CameraState, GameState } from '../shared/types';
import LAENGE from './ton/umgebung/laenge.json';
import RUFE from './ton/umgebung/rufe.json';
import rufe from './ton/umgebung/rufe.mp3?url';

export type Bett = keyof typeof LAENGE;
export type Ruf = keyof typeof RUFE;
const DATEIEN = import.meta.glob<string>('./ton/umgebung/*.mp3', { eager: true, query: '?url', import: 'default' });

/** Was die Klänge von Landschaft, Tageszeit und Wetter wissen müssen */
export interface Ort { karte: string; tageszeit: string; jahreszeit: string; wetter: string; staerke: number }
export const ortVon = (s: GameState): Ort => {
  const u = (s as { umwelt?: Partial<Ort> }).umwelt;
  return { karte: s.map.kind, tageszeit: u?.tageszeit ?? 'abend', jahreszeit: u?.jahreszeit ?? 'sommer', wetter: u?.wetter ?? 'klar', staerke: u?.staerke ?? 0 };
};
/** Quellen mit festem Platz: Rohstoffpunkte und Seen */
interface Punkte { points?: { art: string; x: number; z: number; r: number; side: number | null }[]; map: { water?: { x: number; z: number; r: number }[] } }

/** Klang des Geländes selbst: weht immer, solange kein Sturm darüber hinweggeht */
const GRUND: Record<string, [Bett, number]> = { paesse: ['hochebene', 0.11], schlucht: ['schlucht', 0.12], pfanne: ['wueste', 0.12], oase: ['wueste', 0.07], hochgebirge: ['schneewind', 0.13], revier: ['hochebene', 0.05], stadt: ['stadt', 0.13] };
export const grundVon = (o: Ort): [Bett, number] => o.jahreszeit === 'winter' && o.karte === 'paesse' ? ['schneewind', 0.1] : GRUND[o.karte] ?? GRUND.paesse!;

/**
 * Pegel der Dauerklänge für einen Ort; alle Dateien sind gleich laut, die Pegel also direkt vergleichbar.
 * wind ist der Faktor auf den künstlichen Grundwind, dumpf 0..1 nimmt der Ferne die Höhen.
 */
export function mischung(o: Ort): { betten: Partial<Record<Bett, number>>; wind: number; dumpf: number } {
  const b: Partial<Record<Bett, number>> = {}, st = o.wetter === 'klar' ? 0 : Math.min(Math.max(o.staerke, 0), 1), ruhig = 1 - st, nacht = o.tageszeit === 'nacht';
  const warm = o.jahreszeit === 'sommer' || (o.jahreszeit !== 'winter' && o.karte === 'oase'), kalt = o.jahreszeit === 'winter' || o.karte === 'hochgebirge';
  const [grund, laut] = grundVon(o); b[grund] = laut * (nacht ? 0.85 : 1) * (o.wetter === 'nebel' ? 1 - 0.5 * st : ruhig);
  // Tiere: Grillen in warmen Nächten, Zikaden in der Mittagshitze, Vögel am Morgen; im Sturm schweigen sie
  if (warm && !kalt) {
    if (nacht) b.grillen = 0.11; else if (o.tageszeit === 'abend') b.grillen = 0.04;
    if (o.tageszeit === 'mittag' && (o.karte === 'oase' || o.karte === 'pfanne')) b.zikaden = 0.05;
  }
  if (o.karte === 'oase') { if (!nacht) b.palmen = o.tageszeit === 'morgen' ? 0.1 : 0.07; }
  else if (!kalt && o.karte !== 'pfanne') { const v = o.tageszeit === 'morgen' ? 0.1 : o.tageszeit === 'mittag' && o.jahreszeit === 'fruehling' ? 0.05 : 0; if (v) b.voegel = v * (o.karte === 'revier' ? 0.6 : 1); }
  for (const k of TIERE) if (b[k]) b[k]! *= Math.max(1 - st * 1.6, 0);
  if (o.karte === 'revier') b.werk = 0.09 * (1 - st * 0.5);
  if (o.wetter === 'nebel') b.nebel = 0.09 * st;
  if (o.wetter === 'sandsturm') { b.sandwind = 0.36 * st; b.sand = 0.09 * st * st; }
  if (o.wetter === 'schneesturm') { b.schneesturm = 0.34 * st; b.pfeifen = 0.12 * st * st; }
  // Die Front hinter dem Horizont: nachts trägt der Schall weiter, Sturm deckt sie zu
  b.front = (nacht ? 0.11 : 0.075) * (1 - st * 0.8);
  const zug = { hochgebirge: 1.7, stadt: 0.55, pfanne: 1.25, oase: 0.9 }[o.karte] ?? 1;
  return { betten: b, wind: o.wetter === 'nebel' ? zug * (1 - 0.6 * st) : zug * (1 + 0.5 * st), dumpf: o.wetter === 'nebel' ? st : st * 0.35 };
}
const TIERE = ['grillen', 'zikaden', 'voegel', 'palmen'] as const;

/** Einzelne Rufe eines Orts mit ihrem Gewicht; leer im Sturm */
export function rufeVon(o: Ort): Partial<Record<Ruf, number>> {
  if (o.wetter !== 'klar' && o.staerke > 0.35) return o.wetter === 'nebel' && o.karte !== 'oase' ? { rabe: 1 } : {};
  const nacht = o.tageszeit === 'nacht', kalt = o.jahreszeit === 'winter' || o.jahreszeit === 'herbst';
  const tag: Partial<Record<Ruf, number>> = o.karte === 'oase' ? {} : kalt || o.karte === 'revier' ? { kraehe1: 2, kraehe2: 2, rabe: 1 } : { rabe: 1, meise: 2 };
  switch (o.karte) {
    case 'oase': return nacht ? { schakal: 2, hund: 1 } : { hund: 0.5, boe: 0.5 };
    case 'hochgebirge': return nacht ? { wolf: 2, eis: 2, boe: 1 } : { adler: 2, rabe: 1.5, eis: 1.5, boe: 1, zug: 0.7 };
    case 'revier': return nacht ? { stahl: 1, kran: 1, eule: 1, zug: 1 } : { ...tag, stahl: 1.5, kran: 1.5, blechdach: 1, zug: 1 };
    case 'stadt': return nacht ? { hund: 2, glocke: 1, blechdach: 1.5 } : { ...tag, hund: 1.5, glocke: 1.5, blechdach: 2 };
    case 'pfanne': return nacht ? { schakal: 2, boe: 1 } : { rabe: 1, boe: 1 };
    case 'schlucht': return nacht ? { eule: 1.5, geroell: 1.5, wolf: 0.5 } : { ...tag, adler: 1.5, geroell: 2, zug: 0.7 };
    default: return nacht ? { eule: 2, wolf: 0.5, zug: 0.7 } : { ...tag, adler: 1, zug: 0.7 };
  }
}
/** Gefecht hinter dem Horizont. Es hat nichts mit der Partie zu tun und muss darum immer weit weg klingen; im Sturm bleibt nur das Grollen */
export function gefechtVon(o: Ort): Partial<Record<Ruf, number>> {
  const st = o.wetter === 'klar' ? 0 : o.staerke, art = { artillerie1: 2, artillerie2: 2, artillerie3: 2 };
  return st > 0.35 ? art : { ...art, salve: 1.2, mgfern: 1, jetfern: 0.7, helifern: 0.6 };
}
/** Lautstärke der Rufe: alles klingt weit weg */
export const FERN: Record<Ruf, number> = {
  kraehe1: 0.1, kraehe2: 0.1, rabe: 0.09, eule: 0.1, hund: 0.07, wolf: 0.1, meise: 0.06, adler: 0.08, schakal: 0.08, glocke: 0.09, zug: 0.1, stahl: 0.08, kran: 0.08, blechdach: 0.08, geroell: 0.08, eis: 0.09, boe: 0.14,
  artillerie1: 0.13, artillerie2: 0.13, artillerie3: 0.13, salve: 0.08, mgfern: 0.05, jetfern: 0.08, helifern: 0.06,
};

export interface Umgebung {
  /** etwa fünfmal je Sekunde; laerm = Sekunden seit dem letzten hörbaren Schuss */
  takt(s: GameState | null, cam: CameraState | null, laerm: number): void;
  ruf(name: Ruf, gain: number, pan?: number, rate?: number): boolean;
  /** Rufe und fernes Gefecht sind geladen */
  bereit(): boolean;
}

/**
 * Klänge der Landschaft. wind = Regler des Grundwinds, filter = Tiefpass über allen Geräuschen.
 * Geladen wird ein Dauerklang erst, wenn ihn die laufende Partie braucht; nach der Partie wird er wieder freigegeben.
 */
export function createUmgebung(c: AudioContext, out: AudioNode, wind: AudioParam, filter: AudioParam): Umgebung {
  interface Lauf { g: GainNode; s: AudioBufferSourceNode | null; still: number }
  const laeuft = new Map<Bett, Lauf>();
  let sprite: AudioBuffer | null = null, laedt = false, naechster = 0, letzter: Ruf | null = null, gesperrt = 0, gefecht = 0, letztes: Ruf | null = null;
  const hole = async (url: string): Promise<AudioBuffer> => {
    const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); const d = await r.arrayBuffer();
    let k: BaseAudioContext = c; try { k = new OfflineAudioContext(1, 1, 32000); } catch { /* alte Browser: eigene Rate */ }
    return new Promise((ok, no) => { void k.decodeAudioData(d, ok, no); });
  };
  const pegel = (n: Bett, v: number, t: number) => {
    let l = laeuft.get(n);
    if (!l) {
      if (v < 0.002 || t < gesperrt) return;
      const g = c.createGain(); g.gain.value = 0; g.connect(out); const neu: Lauf = l = { g, s: null, still: t }; laeuft.set(n, neu);
      hole(DATEIEN[`./ton/umgebung/${n}.mp3`]!).then(b => {
        if (laeuft.get(n) !== neu) return;
        const s = c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = 0.1; s.loopEnd = 0.1 + LAENGE[n]; s.connect(g); s.start(0, 0.1 + Math.random() * LAENGE[n] * 0.9); neu.s = s;
      }).catch(e => { laeuft.delete(n); g.disconnect(); gesperrt = c.currentTime + 20; console.warn('Umgebung nicht geladen', e); });
    }
    if (v >= 0.002) l.still = t;
    else if (t - l.still > 12) { try { l.s?.stop(); } catch { /* lief noch nicht */ } l.g.disconnect(); laeuft.delete(n); return; }
    l.g.gain.setTargetAtTime(v, t, 0.7);
  };
  const ruf = (name: Ruf, gain: number, pan = 0, rate = 1): boolean => {
    if (!sprite) return false;
    const [von, dauer] = RUFE[name] as [number, number], s = c.createBufferSource(), g = c.createGain(); g.gain.value = gain; s.buffer = sprite; s.playbackRate.value = rate; s.connect(g);
    let ende: AudioNode = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); ende = p; }
    ende.connect(out); s.onended = () => ende.disconnect(); s.start(c.currentTime, von, dauer); return true;
  };

  /** würfelt nach Gewicht, nicht zweimal hintereinander dasselbe */
  const wuerfle = (aus: Partial<Record<Ruf, number>>, zuletzt: Ruf | null): Ruf | null => {
    const liste = Object.entries(aus) as [Ruf, number][], w = liste.filter(([n]) => liste.length < 2 || n !== zuletzt);
    let z = Math.random() * w.reduce((a, [, g]) => a + g, 0);
    for (const [n, g] of w) if ((z -= g) <= 0) return n;
    return null;
  };
  const fern = (n: Ruf | null): boolean => !!n && ruf(n, FERN[n] * (0.7 + Math.random() * 0.5), Math.random() * 1.4 - 0.7, 0.94 + Math.random() * 0.12);

  return {
    ruf, bereit: () => !!sprite,
    takt(s, cam, laerm) {
      const t = c.currentTime;
      if (!s) { for (const n of [...laeuft.keys()]) pegel(n, 0, t); wind.setTargetAtTime(1, t, 1); filter.setTargetAtTime(18000, t, 0.5); naechster = t + 8; gefecht = t + 9; return; }
      if (!sprite && !laedt && t >= gesperrt) { laedt = true; hole(rufe).then(b => { sprite = b; }).catch(e => { laedt = false; gesperrt = c.currentTime + 20; console.warn('Umgebung nicht geladen', e); }); }
      const o = ortVon(s), m = mischung(o), soll: Partial<Record<Bett, number>> = m.betten;
      // Wasser, Förderanlagen und das eigene Hauptquartier klingen dort, wo sie stehen; Gruben nur, wenn jemand sie betreibt
      if (cam) {
        const p = s as unknown as Punkte, weit = cam.dist * 0.75, nah = Math.min(1.25 - cam.dist / 110, 1);
        const da = (x: number, z: number, r: number) => s.fog[tileIndex(s.map, x, z)] ? Math.max(1 - Math.max(Math.hypot(x - cam.x, z - cam.z) - r, 0) / weit, 0) ** 2 * Math.max(nah, 0) : 0;
        let bach = 0, foerder = 0, lager = 0;
        for (const w of p.map.water ?? []) bach = Math.max(bach, da(w.x, w.z, w.r));
        for (const q of p.points ?? []) { if (q.art === 'wasser') bach = Math.max(bach, da(q.x, q.z, q.r)); else if (q.art !== 'fracht' && q.side !== null) foerder = Math.max(foerder, da(q.x, q.z, q.r)); }
        for (const e of s.entities.values()) if (e.kind === 'kommando' && e.side === ich) lager = Math.max(lager, da(e.x, e.z, 4));
        if (bach > 0.02) soll.bach = bach * 0.12; if (foerder > 0.02) soll.foerder = foerder * 0.13; if (lager > 0.02) soll.lager = lager * 0.09;
      }
      for (const n of new Set([...laeuft.keys(), ...(Object.keys(soll) as Bett[])])) {
        // im Gefecht verstummen die Tiere
        const tier = (TIERE as readonly Bett[]).includes(n);
        pegel(n, (soll[n] ?? 0) * (tier && laerm < 8 ? 0.15 : 1), t);
      }
      // der künstliche Wind trägt nur, bis die Aufnahme des Geländes läuft
      wind.setTargetAtTime(m.wind * (laeuft.get(grundVon(o)[0])?.s ? 0.35 : 1), t, 1.2); filter.setTargetAtTime(18000 * (0.16 ** m.dumpf), t, 1);

      if (!naechster) { naechster = t + 6 + Math.random() * 8; gefecht = t + 9; }
      if (t >= gefecht) {
        gefecht = t + 12 + Math.random() * 20;
        const n = wuerfle(gefechtVon(o), letztes); if (fern(n)) letztes = n;
      }
      if (t < naechster || laerm < 12) return;
      naechster = t + 14 + Math.random() * 26;
      const n = wuerfle(rufeVon(o), letzter); if (fern(n)) letzter = n;
    },
  };
}
