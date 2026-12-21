import { tileIndex } from '../shared/terrain';
import type { CameraState, GameEvent, GameState, Kind, Sound } from '../shared/types';

const MAX_VOICES = 16;
type Wave = OscillatorType;

/** Alles wird live erzeugt, keine Audiodateien. Ohne AudioContext bleibt alles still. */
export function createSound(): Sound {
  let ac: AudioContext | null = null, master: GainNode | null = null, bus: GainNode | null = null, noise: AudioBuffer | null = null;
  let vol = 0.7, voices = 0, failed = false;
  const last: Record<string, number> = {};

  const build = () => {
    const w = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const AC = w.AudioContext ?? w.webkitAudioContext;
    if (!AC) { failed = true; return; }
    const c = new AC();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    const m = c.createGain(), b = c.createGain();
    m.gain.value = vol * vol; b.gain.value = 1;
    b.connect(comp); comp.connect(m); m.connect(c.destination);
    const len = c.sampleRate * 3, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] = d[i]! * k + d[len - 2000 + i]! * (1 - k); } // Schleife ohne Knack
    ac = c; master = m; bus = b; noise = buf;
    ambience(c, b, buf);
  };

  /** Brandung und Wind: zwei gefilterte Rauschbänder mit sehr langsamem Atem */
  const ambience = (c: AudioContext, out: AudioNode, buf: AudioBuffer) => {
    const layer = (type: BiquadFilterType, freq: number, q: number, gain: number, lfoHz: number, depth: number, fDepth: number) => {
      const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = buf.duration - 0.05; s.playbackRate.value = 0.7 + lfoHz;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(gain, c.currentTime, 2.5);
      const l = c.createOscillator(); l.frequency.value = lfoHz;
      const lg = c.createGain(); lg.gain.value = depth; l.connect(lg); lg.connect(g.gain);
      const lf = c.createGain(); lf.gain.value = fDepth; l.connect(lf); lf.connect(f.frequency);
      s.connect(f); f.connect(g); g.connect(out); s.start(); l.start();
    };
    layer('lowpass', 420, 0.4, 0.034, 0.09, 0.02, 180);
    layer('lowpass', 900, 0.3, 0.012, 0.13, 0.009, 350);
    layer('bandpass', 620, 2.2, 0.010, 0.05, 0.006, 220);
  };

  /** Eine Stimme: Ziel mit Lautstärke und Panorama; zählt sich nach dur selbst ab */
  const voice = (gain: number, pan: number, dur: number): AudioNode | null => {
    if (!ac || !bus || voices >= MAX_VOICES) return null;
    const c = ac, g = c.createGain(); g.gain.value = gain;
    let end: AudioNode = g;
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); end = p; }
    end.connect(bus); voices++;
    setTimeout(() => { voices--; end.disconnect(); g.disconnect(); }, dur * 1000 + 80);
    return g;
  };
  const env = (g: AudioParam, t: number, a: number, peak: number, dur: number) => {
    g.setValueAtTime(0.0001, t); g.linearRampToValueAtTime(peak, t + a); g.exponentialRampToValueAtTime(0.0001, t + dur);
  };
  const tone = (out: AudioNode, wave: Wave, f0: number, f1: number, at: number, dur: number, peak: number, attack = 0.004) => {
    const c = ac!, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.type = wave; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
    env(g.gain, t, attack, peak, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
  };
  const hiss = (out: AudioNode, type: BiquadFilterType, f0: number, f1: number, q: number, at: number, dur: number, peak: number, attack = 0.002) => {
    const c = ac!, t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noise; s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(f1, 30), t + dur);
    env(g.gain, t, attack, peak, dur); s.connect(f); f.connect(g); g.connect(out);
    s.start(t, Math.random() * 2); s.stop(t + dur + 0.02);
  };
  /** gleiche Geräusche nicht dichter als gap Sekunden */
  const ready = (key: string, gap: number): boolean => {
    if (!ac || ac.state !== 'running') return false;
    const t = ac.currentTime; if (t - (last[key] ?? -9) < gap) return false;
    last[key] = t; return true;
  };

  const shot = (kind: Kind, g: number, pan: number) => {
    const j = 0.92 + Math.random() * 0.16;
    if (!ready('s' + kind, kind === 'spaeher' ? 0.06 : 0.09)) return;
    if (kind === 'spaeher') { // trockenes Doppelticken
      const v = voice(g * 0.34, pan, 0.2); if (!v) return;
      for (const at of [0, 0.065]) { hiss(v, 'bandpass', 2600 * j, 900, 1.2, at, 0.07, 0.9); tone(v, 'square', 520 * j, 130, at, 0.06, 0.35); }
    } else if (kind === 'panzer') { // dumpfer Kanonenschlag
      const v = voice(g * 0.6, pan, 0.5); if (!v) return;
      tone(v, 'sine', 170 * j, 42, 0, 0.32, 1); hiss(v, 'lowpass', 2400 * j, 200, 0.7, 0, 0.24, 0.9);
    } else if (kind === 'haubitze') { // weiter Knall mit Pfeifen
      const v = voice(g * 0.7, pan, 1.1); if (!v) return;
      tone(v, 'sine', 120 * j, 32, 0, 0.55, 1); hiss(v, 'lowpass', 3800 * j, 160, 0.6, 0, 0.5, 1);
      tone(v, 'sine', 1500 * j, 620, 0.12, 0.8, 0.07, 0.15);
    } else { // Harpune: Feder, Zischen, Kette
      const v = voice(g * 0.5, pan, 0.5); if (!v) return;
      tone(v, 'triangle', 330 * j, 88, 0, 0.22, 0.9); hiss(v, 'highpass', 1800, 4200, 0.8, 0.02, 0.25, 0.4);
      for (let i = 0; i < 4; i++) tone(v, 'square', 1900 * j + i * 130, 1200, 0.09 + i * 0.045, 0.03, 0.07);
    }
  };
  const boom = (size: number, g: number, pan: number) => {
    if (!ready('b' + (size > 1 ? 1 : 0), size > 1 ? 0.12 : 0.07)) return;
    const dur = 0.45 + size * 0.55, v = voice(g * Math.min(0.42 + size * 0.24, 0.95), pan, dur + 0.3); if (!v) return;
    const j = 0.9 + Math.random() * 0.2;
    tone(v, 'sine', 125 * j / (0.7 + size * 0.3), 28, 0, dur * 0.8, 1);
    hiss(v, 'lowpass', (2600 * j) / (0.6 + size * 0.4), 90, 0.5, 0, dur, 1);
    hiss(v, 'bandpass', 3200, 1200, 0.8, 0.05, dur * 0.5, 0.16);
    if (size > 1.5) hiss(v, 'lowpass', 500, 60, 0.6, 0.18, dur, 0.8, 0.08);
  };
  const horn = (f: number, dur: number, gain: number) => {
    const v = voice(gain, 0, dur + 0.4); if (!v || !ac) return;
    const c = ac, t = c.currentTime, lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.5;
    lp.frequency.setValueAtTime(140, t); lp.frequency.linearRampToValueAtTime(760, t + dur * 0.35); lp.frequency.linearRampToValueAtTime(160, t + dur);
    lp.connect(v);
    for (const [m, a] of [[1, 0.5], [1.006, 0.4], [1.5, 0.22], [2.01, 0.1]] as const) {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = f * m;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(a, t + 0.35); g.gain.setValueAtTime(a, t + dur * 0.65); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(lp); o.start(t); o.stop(t + dur + 0.05);
    }
  };
  const bells = (notes: number[], step: number, gain: number, wave: Wave = 'triangle', ring = 0.5) => {
    const v = voice(gain, 0, notes.length * step + ring + 0.2); if (!v) return;
    notes.forEach((f, i) => { tone(v, wave, f, f * 0.998, i * step, ring, 0.6, 0.008); tone(v, 'sine', f * 2.76, f * 2.7, i * step, ring * 0.35, 0.12); });
  };

  const safe = (fn: () => void) => { try { fn(); } catch { /* Ton darf das Spiel nie anhalten */ } };

  return {
    unlock() {
      safe(() => {
        if (!ac && !failed) build();
        if (ac && ac.state !== 'running') void ac.resume().catch(() => undefined);
      });
    },
    setVolume(v) {
      vol = Math.min(Math.max(v, 0), 1);
      safe(() => { if (ac && master) master.gain.setTargetAtTime(vol * vol, ac.currentTime, 0.04); });
    },
    handleEvents(events: GameEvent[], state: GameState, cam: CameraState) {
      if (!ac || ac.state !== 'running') return;
      safe(() => {
        let g = 0, pan = 0;
        /** Lautstärke nach Entfernung zur Kamera; im Nebel bleibt es still */
        const at = (x: number, z: number, fog = true): boolean => {
          if (fog && state.fog[tileIndex(state.map, x, z)] !== 2) return false;
          const dx = x - cam.x, r = Math.hypot(dx, z - cam.z) / (cam.dist * 0.55);
          g = (1 / (1 + r * r)) * Math.min(1.25 - cam.dist / 170, 1.1); pan = Math.min(Math.max(dx / cam.dist, -0.8), 0.8);
          return g > 0.03;
        };
        for (const e of events) {
          switch (e.type) {
            case 'shot': if (at(e.x, e.z)) shot(e.kind, g, pan); break;
            case 'hit': if (e.splash > 0 && at(e.x, e.z)) boom(e.splash > 3 ? 1 : 0.4, g * 0.8, pan); break;
            case 'death': if (at(e.x, e.z)) boom(e.kind in BIG ? 2.2 : 1.1, g, pan); break;
            case 'built': if (e.side === 0) { const b = state.entities.get(e.id); if (b && ready('built', 0.3)) { at(b.x, b.z); bells([392, 523, 784], 0.09, 0.22 + 0.12 * g); const v = voice(0.2, 0, 0.4); if (v) hiss(v, 'lowpass', 900, 120, 0.7, 0, 0.3, 0.9); } } break;
            case 'trained': if (e.side === 0 && ready('trained', 0.25)) bells([587, 880], 0.08, 0.2, 'triangle', 0.28); break;
            case 'deposit': if (e.side === 0 && ready('dep', 0.12)) { at(e.x, e.z, false); const v = voice(0.05 + 0.13 * g, pan, 0.5); if (v) for (let i = 0; i < 4; i++) tone(v, 'sine', 1300 + i * 260 + Math.random() * 90, 1500 + i * 260, i * 0.045, 0.16, 0.5); } break;
            case 'underAttack': if (e.side === 0 && ready('alarm', 6)) { const v = voice(0.2, 0, 1); if (v) for (let i = 0; i < 4; i++) tone(v, 'square', i % 2 ? 440 : 587, i % 2 ? 436 : 583, i * 0.16, 0.15, 0.4, 0.01); } break;
            case 'tide':
              if (!ready('tide', 1)) break;
              if (e.phase === 'steigt') { horn(73.4, 3.2, 0.42); const v = voice(0.34, 0, 7.5); if (v) hiss(v, 'lowpass', 240, 1300, 0.4, 0.8, 6.2, 0.9, 3); }
              else if (e.phase === 'flut') { const v = voice(0.26, 0, 4); if (v) { hiss(v, 'lowpass', 1500, 260, 0.4, 0, 3.4, 0.9, 0.7); hiss(v, 'highpass', 3000, 5200, 0.4, 0.3, 2.6, 0.12, 0.9); } }
              else if (e.phase === 'faellt') { horn(98, 1.8, 0.24); const v = voice(0.24, 0, 5); if (v) hiss(v, 'lowpass', 1100, 180, 0.4, 0.3, 4.4, 0.9, 0.8); }
              break;
            case 'gameOver':
              if (e.winner === 0) { bells([392, 494, 587, 784, 988], 0.17, 0.36, 'triangle', 1.3); horn(98, 2.6, 0.22); }
              else { bells([392, 370, 311, 233], 0.34, 0.3, 'triangle', 1.5); horn(58, 3.6, 0.36); }
              break;
          }
        }
      });
    },
    ui(kind) {
      safe(() => {
        if (!ready('ui' + kind, 0.04)) return;
        const v = voice(0.2, 0, 0.35); if (!v) return;
        if (kind === 'click') { tone(v, 'triangle', 720, 480, 0, 0.06, 0.6); hiss(v, 'highpass', 3000, 5000, 0.7, 0, 0.02, 0.3); }
        else if (kind === 'select') { tone(v, 'sine', 620, 760, 0, 0.09, 0.6); }
        else if (kind === 'order') { tone(v, 'triangle', 440, 445, 0, 0.07, 0.6); tone(v, 'triangle', 660, 668, 0.06, 0.1, 0.55); }
        else if (kind === 'error') { tone(v, 'square', 185, 150, 0, 0.12, 0.35); tone(v, 'square', 150, 120, 0.12, 0.16, 0.35); }
        else { tone(v, 'sine', 150, 55, 0, 0.2, 1); hiss(v, 'lowpass', 1400, 200, 0.7, 0, 0.14, 0.7); tone(v, 'triangle', 980, 940, 0.05, 0.16, 0.25); }
      });
    },
  };
}

const BIG = { kommando: 1, kraftwerk: 1, salzwerk: 1, fabrik: 1, turm: 1 };
