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

/** Pegel der Dauerklänge für einen Ort; wind ist der Faktor auf den immer wehenden Grundwind, dumpf 0..1 nimmt der Ferne die Höhen */
export function mischung(o: Ort): { betten: Partial<Record<Bett, number>>; wind: number; dumpf: number } {
  const b: Partial<Record<Bett, number>> = {}, st = o.wetter === 'klar' ? 0 : Math.min(Math.max(o.staerke, 0), 1), ruhig = 1 - st;
  const warm = o.jahreszeit === 'sommer' || (o.jahreszeit !== 'winter' && o.karte === 'oase'), kalt = o.jahreszeit === 'winter' || o.karte === 'hochgebirge';
  // Tiere: Grillen in warmen Nächten, Zikaden in der Mittagshitze, Vögel am Morgen; im Sturm schweigen sie
  if (warm && !kalt) {
    if (o.tageszeit === 'nacht') b.grillen = 0.05; else if (o.tageszeit === 'abend') b.grillen = 0.018;
    if (o.tageszeit === 'mittag' && (o.karte === 'oase' || o.karte === 'pfanne')) b.zikaden = 0.022;
  }
  if (!kalt && o.karte !== 'pfanne') { const v = o.tageszeit === 'morgen' ? 0.07 : o.tageszeit === 'mittag' && o.jahreszeit === 'fruehling' ? 0.035 : 0; if (v) b.voegel = v * (o.karte === 'revier' || o.karte === 'oase' ? 0.6 : 1); }
  for (const k of ['grillen', 'zikaden', 'voegel'] as const) if (b[k]) b[k]! *= Math.max(1 - st * 1.6, 0);
  if (o.karte === 'stadt') b.stadt = (o.tageszeit === 'nacht' ? 0.05 : 0.09) * (1 - st * 0.6);
  if (o.karte === 'revier') b.werk = 0.055 * (1 - st * 0.5);
  if (o.karte === 'hochgebirge') b.schneewind = 0.05;
  if (o.wetter === 'sandsturm') { b.sandwind = 0.3 * st; b.sand = 0.1 * st * st; }
  if (o.wetter === 'schneesturm') { b.schneewind = (b.schneewind ?? 0) * ruhig + 0.34 * st; b.pfeifen = 0.06 * st * st; }
  const grund = { hochgebirge: 1.7, stadt: 0.55, pfanne: 1.25, oase: 0.9 }[o.karte] ?? 1;
  return { betten: b, wind: o.wetter === 'nebel' ? grund * (1 - 0.6 * st) : grund * (1 + 0.5 * st), dumpf: o.wetter === 'nebel' ? st : st * 0.35 };
}

/** Einzelne Rufe eines Orts mit ihrem Gewicht; leer im Sturm */
export function rufeVon(o: Ort): Partial<Record<Ruf, number>> {
  if (o.wetter !== 'klar' && o.staerke > 0.35) return o.wetter === 'nebel' && o.karte !== 'oase' ? { rabe: 1 } : {};
  const nacht = o.tageszeit === 'nacht', kalt = o.jahreszeit === 'winter' || o.jahreszeit === 'herbst';
  const tag: Partial<Record<Ruf, number>> = o.karte === 'oase' ? {} : kalt || o.karte === 'revier' ? { kraehe1: 2, kraehe2: 2, rabe: 1 } : { rabe: 1, meise: 2 };
  switch (o.karte) {
    case 'oase': return nacht ? { hund: 1 } : { hund: 0.4 };
    case 'hochgebirge': return nacht ? { wolf: 2, boe: 1 } : { rabe: 2, boe: 1 };
    case 'revier': return nacht ? { kran1: 1, kran2: 1, eule: 1 } : { ...tag, kran1: 1.5, kran2: 1.5 };
    case 'stadt': return nacht ? { hund: 2, glocke: 1 } : { ...tag, hund: 1.5, glocke: 2 };
    case 'pfanne': return nacht ? { wolf: 1 } : { rabe: 1 };
    default: return nacht ? { eule: 2, wolf: 0.5 } : tag;
  }
}
/** Lautstärke der Rufe: alles klingt weit weg */
const FERN: Record<Ruf, number> = { kraehe1: 0.05, kraehe2: 0.05, rabe: 0.055, eule: 0.09, hund: 0.05, wolf: 0.07, meise: 0.035, glocke: 0.075, kran1: 0.06, kran2: 0.05, boe: 0.12 };

export interface Umgebung {
  /** etwa fünfmal je Sekunde; laerm = Sekunden seit dem letzten hörbaren Schuss */
  takt(s: GameState | null, cam: CameraState | null, laerm: number): void;
  ruf(name: Ruf, gain: number, pan?: number, rate?: number): boolean;
}

/**
 * Klänge der Landschaft. wind = Regler des Grundwinds, filter = Tiefpass über allen Geräuschen.
 * Geladen wird ein Dauerklang erst, wenn ihn die laufende Partie braucht; nach der Partie wird er wieder freigegeben.
 */
export function createUmgebung(c: AudioContext, out: AudioNode, wind: AudioParam, filter: AudioParam): Umgebung {
  interface Lauf { g: GainNode; s: AudioBufferSourceNode | null; still: number }
  const laeuft = new Map<Bett, Lauf>();
  let sprite: AudioBuffer | null = null, laedt = false, naechster = 0, letzter: Ruf | null = null, gesperrt = 0;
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

  return {
    ruf,
    takt(s, cam, laerm) {
      const t = c.currentTime;
      if (!s) { for (const n of [...laeuft.keys()]) pegel(n, 0, t); wind.setTargetAtTime(1, t, 1); filter.setTargetAtTime(18000, t, 0.5); naechster = t + 8; return; }
      if (!sprite && !laedt && t >= gesperrt) { laedt = true; hole(rufe).then(b => { sprite = b; }).catch(e => { laedt = false; gesperrt = c.currentTime + 20; console.warn('Umgebung nicht geladen', e); }); }
      const o = ortVon(s), m = mischung(o), soll: Partial<Record<Bett, number>> = m.betten;
      // Wasser und Förderanlagen klingen dort, wo sie stehen; Gruben nur, wenn jemand sie betreibt
      if (cam) {
        const p = s as unknown as Punkte, weit = cam.dist * 0.75, nah = Math.min(1.25 - cam.dist / 110, 1);
        const da = (x: number, z: number, r: number) => s.fog[tileIndex(s.map, x, z)] ? Math.max(1 - Math.max(Math.hypot(x - cam.x, z - cam.z) - r, 0) / weit, 0) ** 2 * Math.max(nah, 0) : 0;
        let bach = 0, foerder = 0;
        for (const w of p.map.water ?? []) bach = Math.max(bach, da(w.x, w.z, w.r));
        for (const q of p.points ?? []) { if (q.art === 'wasser') bach = Math.max(bach, da(q.x, q.z, q.r)); else if (q.art !== 'fracht' && q.side !== null) foerder = Math.max(foerder, da(q.x, q.z, q.r)); }
        if (bach > 0.02) soll.bach = bach * 0.13; if (foerder > 0.02) soll.foerder = foerder * 0.09;
      }
      for (const n of new Set([...laeuft.keys(), ...(Object.keys(soll) as Bett[])])) {
        // im Gefecht verstummen die Tiere
        const tier = n === 'grillen' || n === 'voegel' || n === 'zikaden';
        pegel(n, (soll[n] ?? 0) * (tier && laerm < 8 ? 0.15 : 1), t);
      }
      wind.setTargetAtTime(m.wind, t, 1.2); filter.setTargetAtTime(18000 * (0.16 ** m.dumpf), t, 1);

      if (!naechster) naechster = t + 6 + Math.random() * 8;
      if (t < naechster || laerm < 12) return;
      naechster = t + 14 + Math.random() * 26;
      const liste = Object.entries(rufeVon(o)) as [Ruf, number][], w = liste.filter(([n]) => liste.length < 2 || n !== letzter);
      let z = Math.random() * w.reduce((a, [, g]) => a + g, 0);
      for (const [n, g] of w) if ((z -= g) <= 0) { if (ruf(n, FERN[n] * (0.7 + Math.random() * 0.5), Math.random() * 1.4 - 0.7, 0.94 + Math.random() * 0.12)) letzter = n; break; }
    },
  };
}
