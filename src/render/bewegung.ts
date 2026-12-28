import { SCHRITT } from './massstab';
import { JETS, UNITS, isJet, isUnitKind, schneeAuf } from '../shared/data';
import { ortAuf, zugStrecke } from '../shared/gleise';
import { gegner, ich } from '../shared/seite';
import { stromlos } from '../shared/strom';
import { tileIndex } from '../shared/terrain';
import type { BuildingKind, CameraState, Entity, GameEvent, GameState, Kind, UnitKind, Vec2 } from '../shared/types';
import LISTE from './ton/bewegung.json';
import datei from './ton/bewegung.mp3?url';

export type Klang = keyof typeof LISTE;
export type Boden = 'erde' | 'schnee' | 'stein' | 'sand';
const trupp = (k: Kind) => isUnitKind(k) && UNITS[k].armor === 'trupp';

/** Aufnahmen der Schritte je Boden, reihum gespielt */
export const SCHRITTE: Record<Boden, Klang[]> = {
  erde: ['erde1', 'erde2', 'erde3', 'erde4'], schnee: ['schnee1', 'schnee2', 'schnee3', 'schnee4'],
  stein: ['stein1', 'stein2', 'stein3', 'stein4'], sand: ['sand1', 'sand2', 'sand3', 'sand4'],
};
/** Dauerklänge: Lautstärke bei vollem Betrieb */
export const DAUER = {
  kettenlauf: 0.15, kettenschwer: 0.18, turmdreh: 0.05, generator: 0.07, band: 0.06, halle: 0.075, schmelze: 0.08, radar: 0.03, mast: 0.035, seilrad: 0.07, zug: 0.19,
} as const satisfies Partial<Record<Klang, number>>;
type Dauer = keyof typeof DAUER;
/** Was an einem fertigen Gebäude läuft. arbeit: nur, solange es etwas herstellt; sonst immer, wenn es Strom hat */
export const BETRIEB: Partial<Record<BuildingKind, { n: Dauer; arbeit?: true; r?: number }>> = {
  kraftwerk: { n: 'generator' }, salzwerk: { n: 'band' }, fabrik: { n: 'halle', arbeit: true }, geschuetz: { n: 'halle', arbeit: true, r: 0.92 }, schmiede: { n: 'schmelze' },
  kommando: { n: 'radar' }, lage: { n: 'radar' }, flugplatz: { n: 'radar' }, mast: { n: 'mast' }, blockwerk: { n: 'seilrad' }, grubenkopf: { n: 'seilrad' }, schwarmhof: { n: 'mast' }, zoll: { n: 'radar' }, tiefschacht: { n: 'seilrad' }, kontor: { n: 'band', r: 1.1 },
};
/** Fahrzeuge auf Ketten: Gewicht im Klang, ab 1.5 mit den schweren Ketten */
export const KETTEN: Partial<Record<Kind, number>> = { rollbunker: 1.2, lanze: 1.1, zwilling: 1.5, maulwurf: 1.6, flicken: 1, panzer: 1, haubitze: 0.9, jaeger: 1, flak: 0.8, sprenger: 0.35, bauwagen: 0.8, bastion: 2, belagerer: 1.7, bohrer: 1.8, schlacke: 1.5 };
/** Trockener Stahl auf Stahl: so quietschen fahrende Ketten, reihum gespielt */
export const QUIETSCH: Klang[] = ['quietsch1', 'quietsch4', 'quietsch2', 'quietsch5', 'quietsch3'];
/** Drehbare Türme mit ihrem Gewicht im Klang */
const TURM: Partial<Record<Kind, number>> = { zwilling: 1.2, flicken: 0.9, rollbunker: 0.7, panzer: 1, bastion: 1.5, flak: 0.9, flakburg: 1.2, geleit: 0.6, werfer: 0.8, turm: 1.3, flakturm: 1.1 };
/** Schwere Rohre fahren vor dem ersten Schuss hoch */
const ROHR: Partial<Record<Kind, 1>> = { lanze: 1, haubitze: 1, belagerer: 1, werfer: 1, moerser: 1 };
/** Wer hier steht, wechselt im Gefecht hörbar das Magazin */
const MAGAZIN: Partial<Record<Kind, 1>> = { schild: 1, schuetzen: 1, sturm: 1, saboteure: 1, scharf: 1, soeldner: 1, elite: 1, kumpel: 1, schuetzin: 1, sprengmeister: 1 };

const abstand = (linie: readonly Vec2[], x: number, z: number): number => {
  let best = Infinity;
  for (let i = 1; i < linie.length; i++) {
    const a = linie[i - 1]!, dx = linie[i]!.x - a.x, dz = linie[i]!.z - a.z, k = Math.min(Math.max(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0), 1);
    best = Math.min(best, Math.hypot(x - a.x - dx * k, z - a.z - dz * k));
  }
  return best;
};
/** Worauf jemand an dieser Stelle läuft; Schnee deckt auch die Straßen zu */
export function bodenVon(s: Pick<GameState, 'map' | 'umwelt'>, x: number, z: number): Boden {
  const m = s.map;
  if (schneeAuf(m.kind, s.umwelt.jahreszeit) >= 0.5) return 'schnee';
  if (m.roads.some(w => abstand(w, x, z) < 2.6)) return 'stein';
  return m.kind === 'oase' || m.kind === 'pfanne' ? 'sand' : 'erde';
}

const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
/** Ein Durchlauf der Laufbewegung sind zwei Tritte */
const TRITT = SCHRITT / 2;
const STIMMEN = 14, SCHRITTE_ZUGLEICH = 4;

interface Spur { x: number; z: number; blick: number; rumpf: number; weg: number; steht: number; faehrt: number; ziel: boolean; bord: number; oben: boolean; stufe: number; naechst: number }

export interface Bewegung {
  /** etwa fünfmal je Sekunde; laeuft = false, solange die Spielzeit steht */
  takt(s: GameState | null, cam: CameraState | null, laeuft: boolean): void;
  hoere(events: readonly GameEvent[], s: GameState, cam: CameraState): void;
}

/**
 * Geräusche zu den kleinen Bewegungen: Schritte, Ketten, Türme, Anfahren und Bremsen, laufende Gebäude, Züge.
 * Liest nur den Spielstand. Eigene Stimmen, damit im Gefecht kein Schuss ausfällt. Die Aufnahmen lädt erst die erste Partie.
 */
export function createBewegung(c: AudioContext, out: AudioNode): Bewegung {
  let puffer: AudioBuffer | null = null, laedt = false, gesperrt = 0, stimmen = 0, tritt = 0, quietsch = 0;
  let welt: GameState | null = null, spuren = new Map<number, Spur>(), alt = 0, strom: boolean | null = null;
  const zuletzt = new Map<string, number>();
  interface Lauf { s: AudioBufferSourceNode; g: GainNode; p: StereoPannerNode | null; still: number }
  const laeufe = new Map<Dauer, Lauf>();

  const lade = () => {
    if (laedt || c.currentTime < gesperrt) return;
    laedt = true;
    let k: BaseAudioContext = c; try { k = new OfflineAudioContext(1, 1, 32000); } catch { /* alte Browser: eigene Rate */ }
    fetch(datei).then(r => { if (!r.ok) throw new Error(`${r.status} ${datei}`); return r.arrayBuffer(); })
      .then(b => new Promise<AudioBuffer>((ok, no) => { void k.decodeAudioData(b, ok, no); }))
      .then(b => { puffer = b; }).catch(e => { laedt = false; gesperrt = c.currentTime + 20; console.warn('Bewegung nicht geladen', e); });
  };
  const frei = (key: string, pause: number): boolean => { const t = c.currentTime; if (t - (zuletzt.get(key) ?? -99) < pause) return false; zuletzt.set(key, t); return true; };
  const spiele = (n: Klang, laut: number, pan: number, rate = 1, in_ = 0): void => {
    if (!puffer || stimmen >= STIMMEN || laut < 0.004) return;
    const [von, dauer] = LISTE[n] as [number, number], s = c.createBufferSource(), g = c.createGain(); g.gain.value = laut; s.buffer = puffer; s.playbackRate.value = rate; s.connect(g);
    let ende: AudioNode = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); ende = p; }
    ende.connect(out); stimmen++; s.onended = () => { stimmen--; ende.disconnect(); }; s.start(c.currentTime + in_, von, dauer);
  };
  const dauerton = (n: Dauer, laut: number, pan: number, rate: number): void => {
    const t = c.currentTime; let l = laeufe.get(n);
    if (!l) {
      if (!puffer || laut < 0.002) return;
      const [von, dauer] = LISTE[n] as [number, number], s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null;
      g.gain.value = 0; s.buffer = puffer; s.loop = true; s.loopStart = von; s.loopEnd = von + dauer; s.playbackRate.value = rate; s.connect(g); if (p) { g.connect(p); p.connect(out); } else g.connect(out);
      s.start(0, von + Math.random() * dauer * 0.9); l = { s, g, p, still: t }; laeufe.set(n, l);
    }
    if (laut >= 0.002) l.still = t;
    else if (t - l.still > 6) { l.s.stop(); (l.p ?? l.g).disconnect(); laeufe.delete(n); return; }
    l.g.gain.setTargetAtTime(laut, t, 0.18); if (laut < 0.002) return;
    l.s.playbackRate.setTargetAtTime(rate, t, 0.3); l.p?.pan.setTargetAtTime(pan, t, 0.2);
  };
  const seite = (x: number, cam: CameraState) => Math.min(Math.max((x - cam.x) / cam.dist, -0.8), 0.8);
  /** Nähe zur Bildmitte 0..1, im Nebel des Krieges 0 */
  const nahe = (x: number, z: number, s: GameState, cam: CameraState): number => {
    const k = 1 - Math.hypot(x - cam.x, z - cam.z) / (cam.dist * 0.7);
    return k > 0 && s.fog[tileIndex(s.map, x, z)] === 2 ? k : 0;
  };
  const hoehe = (cam: CameraState) => Math.min(1.25 - cam.dist / 100, 1);

  return {
    takt(s, cam, laeuft) {
      if (s !== welt) { welt = s; spuren = new Map(); strom = null; }
      if (s) lade();
      const summe = new Map<Dauer, { k: number; pan: number; r: number }>();
      const dazu = (n: Dauer, k: number, pan: number, r = 1) => { const a = summe.get(n) ?? { k: 0, pan: 0, r: 0 }; a.k += k; a.pan += k * pan; a.r += k * r; summe.set(n, a); };
      const t = c.currentTime, dt = Math.min(Math.max(t - alt, 0.05), 0.6);
      if (s && cam && laeuft) {
        const zoom = hoehe(cam), mangel = ([0, 1] as const).map(i => stromlos(s, i));
        if (strom !== null && strom !== mangel[ich] && frei('strom', 3)) spiele(mangel[ich] ? 'stromaus' : 'stroman', 0.3, 0);
        strom = mangel[ich]!;
        const laeufer: { e: Entity; k: number; n: number }[] = [], da = new Set<number>();
        for (const e of s.entities.values()) {
          da.add(e.id);
          let v = spuren.get(e.id); const neu = !v;
          if (!v) { v = { x: e.x, z: e.z, blick: 0, rumpf: e.heading, weg: Math.random() * TRITT, steht: 9, faehrt: 0, ziel: e.targetId !== null, bord: e.aboard, oben: e.alt > 0, stufe: 0, naechst: t + 2 + Math.random() * 6 }; spuren.set(e.id, v); }
          const weg = Math.hypot(e.x - v.x, e.z - v.z), war = { steht: v.steht, faehrt: v.faehrt, bord: v.bord, ziel: v.ziel, oben: v.oben, stufe: v.stufe }, blick = wrap(e.aim - e.heading), dreh = Math.abs(wrap(blick - v.blick)) / dt, kurve = Math.abs(wrap(e.heading - v.rumpf)) / dt;
          const faehrt = weg / dt > 0.4; if (faehrt) { v.faehrt += dt; v.steht = 0; } else { v.steht += dt; v.faehrt = 0; }
          v.x = e.x; v.z = e.z; v.blick = blick; v.rumpf = e.heading; v.ziel = e.targetId !== null; v.bord = e.aboard; v.oben = e.alt > 0; v.stufe = Math.floor(e.progress * 5);
          const k = e.side === gegner && e.hidden ? 0 : nahe(e.x, e.z, s, cam);
          if (neu || !k) continue;
          const pan = seite(e.x, cam), l = k * zoom;
          if (e.aboard !== war.bord && frei('luke', 0.35)) spiele('luke', 0.16 * l, pan, e.isBuilding ? 0.85 : 0.95 + Math.random() * 0.1);
          if (TURM[e.kind] && dreh > 0.25 && !e.jammed && e.progress >= 1) dazu('turmdreh', k * TURM[e.kind]! * Math.min(dreh / 1.5, 1), pan, e.kind === 'bastion' || e.kind === 'turm' || e.kind === 'flakturm' ? 0.85 : 1);
          if (e.isBuilding) {
            if (e.progress < 1) { if (v.stufe > war.stufe && frei('geruest', 0.4)) spiele('geruest', 0.2 * l, pan, 0.94 + Math.random() * 0.12); continue; }
            const b = BETRIEB[e.kind as BuildingKind], aus = e.jammed || (mangel[e.side]! && e.kind !== 'kraftwerk');
            if (b && !aus && (!b.arbeit || e.queue.length)) dazu(b.n, k * k * (e.kind === 'schmiede' && !e.queue.length ? 0.45 : 1), pan, b.r);
            if (e.kind === 'kaserne' && e.queue.length && !aus && t > v.naechst) { v.naechst = t + 3 + Math.random() * 4; spiele(Math.random() < 0.5 ? 'magazin' : 'ausruestung', 0.09 * l, pan, 0.95 + Math.random() * 0.1); }
            continue;
          }
          if (trupp(e.kind)) {
            if (faehrt) { const n = Math.floor((v.weg + weg) / TRITT); v.weg = (v.weg + weg) % TRITT; if (n) laeufer.push({ e, k, n }); }
            else if ((war.faehrt > 0.6 || (v.ziel && !war.ziel)) && frei('ausruestung', 0.3)) spiele('ausruestung', 0.1 * l, pan, 0.92 + Math.random() * 0.16);
            else if (v.ziel && MAGAZIN[e.kind] && t > v.naechst) { v.naechst = t + 5 + Math.random() * 5; if (frei('magazin', 1.2)) spiele('magazin', 0.11 * l, pan, 0.94 + Math.random() * 0.12); }
            continue;
          }
          if (UNITS[e.kind as UnitKind].armor === 'luft') {
            if (isJet(e.kind) && v.oben !== war.oben) { if (!v.oben) spiele('aufsetzen', 0.2 * l, pan); else if (JETS[e.kind] && frei('jetstart', 0.4)) spiele('jetstart', 0.36 * l, pan, 0.95 + Math.random() * 0.1); }
            continue;
          }
          const kette = KETTEN[e.kind];
          if (faehrt) {
            if (kette) dazu(kette >= 1.5 ? 'kettenschwer' : 'kettenlauf', k * kette, pan, Math.min(0.75 + weg / dt / 24, 1.25));
            // Ketten quietschen beim Fahren immer wieder, leise unter dem Rasseln, in Kurven öfter; schwere tiefer
            if (kette && kette >= 0.5 && (t > v.naechst || (kurve > 0.5 && t > v.naechst - 2.5)) && frei('quietsch', 0.7)) {
              v.naechst = t + 4 + Math.random() * 4;
              spiele(QUIETSCH[quietsch++ % QUIETSCH.length]!, (kurve > 0.5 ? 0.07 : 0.05) * (0.8 + Math.random() * 0.4) * l, pan, (kette >= 1.5 ? 0.76 : 0.94) + Math.random() * 0.14);
            }
            if (kette && war.steht > 0.8) v.naechst = t + 2.2 + Math.random() * 1.5; // das Anfahren quietscht selbst schon
            if (war.steht > 0.8 && frei(kette ? 'los' : 'losrad', 0.45)) spiele(kette ? 'anfahrkette' : 'anfahrrad', (kette ? 0.13 : 0.17) * l, pan, (kette && kette >= 1.5 ? 0.82 : 0.95) + Math.random() * 0.1);
          } else {
            if (war.faehrt > 1 && frei(kette ? 'halt' : 'haltrad', 0.45)) spiele(kette ? 'haltkette' : 'haltrad', 0.12 * l, pan, (kette && kette >= 1.5 ? 0.82 : 0.95) + Math.random() * 0.1);
            if (ROHR[e.kind] && v.ziel && !war.ziel && frei('rohr', 0.8)) spiele('rohr', 0.17 * l, pan, e.kind === 'moerser' ? 1.15 : e.kind === 'belagerer' ? 0.85 : 1);
            // im Takt der Schaufel, die sich in army.ts alle 1,85 Sekunden senkt
            if (e.kind === 'laster' && e.state === 'harvest' && t > v.naechst) { v.naechst = t + 1.85 + Math.random() * 0.2; if (frei('abbau', 0.4)) spiele('abbau', 0.15 * l, pan, 0.92 + Math.random() * 0.16); }
          }
        }
        for (const id of spuren.keys()) if (!da.has(id)) spuren.delete(id);
        // Schritte: die nächsten Trupps einzeln, ihre Tritte über den Takt verteilt; mehr würde nur rauschen
        laeufer.sort((a, b) => b.k - a.k);
        for (const { e, k, n } of laeufer.slice(0, SCHRITTE_ZUGLEICH)) {
          const liste = SCHRITTE[bodenVon(s, e.x, e.z)], tritte = Math.min(n, 2);
          for (let i = 0; i < tritte; i++) spiele(liste[tritt++ % liste.length]!, (0.11 + Math.random() * 0.05) * k * zoom, seite(e.x, cam), 0.9 + Math.random() * 0.2, (i + Math.random() * 0.5) * (0.2 / tritte));
        }
        for (const z of s.zuege) {
          if (Math.abs(z.s - z.ps) < 0.005) continue;
          const weg = zugStrecke(s.map, z); let best = 0, x = 0;
          for (let i = 0; i <= z.wagen.length; i += 2) { const o = ortAuf(weg, z.s - i * 6.6), k = nahe(o.x, o.z, s, cam); if (k > best) { best = k; x = o.x; } }
          if (best) dazu('zug', best * 1.6, seite(x, cam), Math.min(0.75 + z.v / 40, 1.2));
        }
        for (const n of Object.keys(DAUER) as Dauer[]) { const a = summe.get(n); if (a) dauerton(n, DAUER[n] * (1 - Math.exp(-a.k * 1.3)) * zoom, a.pan / a.k, a.r / a.k); }
      }
      alt = t;
      for (const n of [...laeufe.keys()]) if (!summe.has(n)) dauerton(n, 0, 0, 1);
    },
    hoere(events, s, cam) {
      const zoom = hoehe(cam);
      for (const e of events) {
        if (e.type === 'deposit') { const k = nahe(e.x, e.z, s, cam); if (k && frei('kippen', 0.8)) spiele('kippen', 0.15 * k * zoom, seite(e.x, cam), 0.95 + Math.random() * 0.1); }
        else if (e.type === 'absprung') { const k = nahe(e.x, e.z, s, cam); if (k) e.ids.slice(0, 3).forEach((_, i) => spiele('schirm', 0.2 * k * zoom, seite(e.x, cam), 0.92 + i * 0.08, i * 0.22)); }
        // Lawine und brechendes Eis trägt es weit: auch am Bildrand und in unerkundetem Gelände leise zu hören
        else if (e.type === 'lawine') { if (frei('lawine', 1)) spiele('lawine', 0.6 * Math.max(nahe(e.x, e.z, s, cam), 0.35), seite(e.x, cam)); }
        else if (e.type === 'eisbruch') spiele('eisbruch', 0.5 * Math.max(nahe(e.x, e.z, s, cam), 0.3), seite(e.x, cam));
      }
    },
  };
}
