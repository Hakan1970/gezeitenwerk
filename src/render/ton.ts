import type { FactionId } from '../shared/types';
import EFFEKTE from './ton/effekte.json';
import effekte from './ton/effekte.mp3?url';
import { createMusik, type Musik } from './musik';
import menue from './ton/menue.mp3?url';
import STIMMEN from './ton/stimmen.json';
import stimmen from './ton/stimmen.mp3?url';

export type Effekt = keyof typeof EFFEKTE;
export type Spruch = 'trupp' | 'wagen' | 'bau' | 'laster' | 'pionier' | 'lage';
/** Tonlage der Funker je Volk */
const LAGE: Record<FactionId, number> = { halmark: 1, varnholt: 0.97, thalvor: 1.04 };

export interface Ton {
  /** Aufnahme abspielen; false, solange sie noch nicht geladen ist (dann springt der künstliche Klang ein) */
  spiele(name: Effekt, out: AudioNode, rate?: number, at?: number): boolean;
  schleife(name: Effekt, out: AudioNode): AudioBufferSourceNode | null;
  /** Funkspruch wie „trupp_wahl“; dringend unterbricht den laufenden */
  kennt(key: string): boolean;
  sage(key: string, volk: FactionId | null, dringend?: boolean): void;
  /** Musik der Partie, siehe musik.ts */
  readonly musik: Musik;
  /** Menümusik an oder aus */
  menue(an: boolean): void;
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

  const musik = createMusik(c, ziel);
  // Die Menümusik läuft als Audio-Element: ein langes Stück, das nicht entpackt im Speicher liegen soll
  let el: HTMLAudioElement | null = null, halt: ReturnType<typeof setTimeout> | undefined, laut = 0.5, imMenue = false;
  const mg = c.createGain(); mg.gain.value = 0; mg.connect(ziel);
  const spielt = () => { clearTimeout(halt); void el?.play().catch(() => { /* wartet auf die nächste Nutzergeste */ }); };
  const blende = (v: number, sek: number) => mg.gain.setTargetAtTime(v, c.currentTime, sek / 3);
  document.addEventListener('visibilitychange', () => {
    if (!imMenue || !el) return;
    if (document.hidden) el.pause(); else if (laut > 0) spielt();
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
      rede = { s, bis: t + dauer / rate + 0.15 }; musik.weiche(dauer / rate);
    },
    musik,
    menue(an) {
      if (an === imMenue) return;
      imMenue = an; if (!el) return;
      if (an) { if (laut > 0 && !document.hidden) spielt(); blende(laut * laut, 2.4); }
      else { blende(0, 1.6); clearTimeout(halt); halt = setTimeout(() => el?.pause(), 4000); }
    },
    setMusik(v) {
      laut = v; musik.setLaut(v); if (!imMenue || !el) return;
      blende(v * v, 0.2);
      if (v > 0) spielt(); else el.pause();
    },
    wecken() {
      if (el) { if (imMenue && laut > 0 && el.paused && !document.hidden) spielt(); return; }
      el = new Audio(menue); el.loop = true; el.preload = 'none';
      c.createMediaElementSource(el).connect(mg);
      // einmal in der Geste anspielen, damit das Stück später ohne Geste starten darf
      void el.play().then(() => { if (!imMenue || laut <= 0) el?.pause(); }).catch(() => { /* bleibt still */ });
      if (imMenue) blende(laut * laut, 1);
    },
  };
}
