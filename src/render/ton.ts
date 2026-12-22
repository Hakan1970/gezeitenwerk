import type { FactionId } from '../shared/types';
import aufbau from './ton/aufbau.mp3?url';
import EFFEKTE from './ton/effekte.json';
import effekte from './ton/effekte.mp3?url';
import kampf from './ton/kampf.mp3?url';
import menue from './ton/menue.mp3?url';
import STIMMEN from './ton/stimmen.json';
import stimmen from './ton/stimmen.mp3?url';

export type Effekt = keyof typeof EFFEKTE;
export type Stueck = 'menue' | 'aufbau' | 'kampf';
export type Spruch = 'trupp' | 'wagen' | 'bau' | 'laster' | 'pionier' | 'lage';
const URLS: Record<Stueck, string> = { menue, aufbau, kampf };
/** Tonlage der Funker je Volk */
const LAGE: Record<FactionId, number> = { halmark: 1, varnholt: 0.97, thalvor: 1.04 };

export interface Ton {
  /** Aufnahme abspielen; false, solange sie noch nicht geladen ist (dann springt der künstliche Klang ein) */
  spiele(name: Effekt, out: AudioNode, rate?: number, at?: number): boolean;
  schleife(name: Effekt, out: AudioNode): AudioBufferSourceNode | null;
  /** Funkspruch wie „trupp_wahl“; dringend unterbricht den laufenden */
  kennt(key: string): boolean;
  sage(key: string, volk: FactionId | null, dringend?: boolean): void;
  musik(s: Stueck): void;
  setMusik(v: number): void;
  /** im selben Nutzergriff aufrufen, sonst bleibt die Musik auf manchen Handys stumm */
  wecken(): void;
}

/** Aufnahmen, Funksprüche und Musik. Lädt im Hintergrund und bleibt bei Fehlern still. */
export function createTon(c: AudioContext, funkBus: AudioNode, ziel: AudioNode, bereit: () => void): Ton {
  let fx: AudioBuffer | null = null, vo: AudioBuffer | null = null;
  const hole = async (url: string): Promise<AudioBuffer> => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); const b = await r.arrayBuffer(); return new Promise((ok, no) => { void c.decodeAudioData(b, ok, no); }); };
  hole(effekte).then(b => { fx = b; bereit(); return hole(stimmen); }).then(b => { vo = b; }).catch(e => console.warn('Ton nicht geladen', e));

  let rede: { s: AudioBufferSourceNode; bis: number } | null = null;
  const zuletzt = new Map<string, number>();

  const deck = {} as Record<Stueck, { el: HTMLAudioElement; g: GainNode; halt: ReturnType<typeof setTimeout> | undefined }>;
  let laut = 0.5, jetzt: Stueck | null = null, wach = false;
  const spielt = (s: Stueck) => {
    const d = deck[s]; if (!d) return;
    clearTimeout(d.halt); void d.el.play().catch(() => { /* wartet auf die nächste Nutzergeste */ });
  };
  const blende = (s: Stueck, v: number, sek: number) => { const d = deck[s]; if (d) d.g.gain.setTargetAtTime(v, c.currentTime, sek / 3); };
  document.addEventListener('visibilitychange', () => {
    if (!jetzt || !wach) return;
    if (document.hidden) (Object.keys(deck) as Stueck[]).forEach(s => deck[s].el.pause()); else if (laut > 0) spielt(jetzt);
  });

  return {
    spiele(name, out, rate = 1, at = 0) {
      if (!fx) return false;
      const [von, dauer] = EFFEKTE[name] as [number, number], s = c.createBufferSource();
      s.buffer = fx; s.playbackRate.value = rate; s.connect(out); s.start(c.currentTime + at, von, dauer);
      return true;
    },
    schleife(name, out) {
      if (!fx) return null;
      const [von, dauer] = EFFEKTE[name] as [number, number], s = c.createBufferSource(), n = Math.floor(dauer * fx.sampleRate);
      const b = c.createBuffer(1, n, fx.sampleRate); b.copyToChannel(fx.getChannelData(0).subarray(Math.floor(von * fx.sampleRate), Math.floor(von * fx.sampleRate) + n), 0);
      s.buffer = b; s.loop = true; s.connect(out); s.start(); return s;
    },
    kennt: (key) => `${key}1` in STIMMEN,
    sage(key, volk, dringend = false) {
      if (!vo || c.state !== 'running') return;
      const wahl = Object.entries(STIMMEN).filter(([k]) => k.replace(/\d+$/, '') === key), t = c.currentTime;
      if (!wahl.length || (rede && rede.bis > t && !dringend)) return;
      // nie zweimal hintereinander derselbe Satz
      let i = Math.floor(Math.random() * wahl.length); if (i === zuletzt.get(key)) i = (i + 1) % wahl.length; zuletzt.set(key, i);
      const [von, dauer] = wahl[i]![1] as [number, number], rate = volk ? LAGE[volk] : 1.03, s = c.createBufferSource();
      try { rede?.s.stop(); } catch { /* schon zu Ende */ }
      s.buffer = vo; s.playbackRate.value = rate; s.connect(funkBus); s.start(t, von, dauer);
      rede = { s, bis: t + dauer / rate + 0.15 };
    },
    musik(s) {
      if (s === jetzt) return;
      const alt = jetzt; jetzt = s;
      if (!wach) return;
      if (alt) { blende(alt, 0, 2.4); const d = deck[alt]; clearTimeout(d.halt); d.halt = setTimeout(() => d.el.pause(), 5000); }
      if (laut > 0 && !document.hidden) spielt(s);
      blende(s, laut * laut, alt ? 2.4 : 1);
    },
    setMusik(v) {
      laut = v; if (!jetzt || !wach) return;
      blende(jetzt, v * v, 0.2);
      if (v > 0) spielt(jetzt); else deck[jetzt].el.pause();
    },
    wecken() {
      if (wach) { if (jetzt && laut > 0 && deck[jetzt].el.paused && !document.hidden) spielt(jetzt); return; }
      wach = true;
      for (const s of Object.keys(URLS) as Stueck[]) {
        const el = new Audio(URLS[s]), g = c.createGain(); el.loop = true; el.preload = 'none'; g.gain.value = 0;
        c.createMediaElementSource(el).connect(g); g.connect(ziel); deck[s] = { el, g, halt: undefined };
        // jedes Stück einmal in der Geste anspielen, damit es später ohne Geste starten darf
        void el.play().then(() => { if (jetzt !== s || laut <= 0) el.pause(); }).catch(() => { /* bleibt still */ });
      }
      if (jetzt) blende(jetzt, laut * laut, 1);
    },
  };
}
