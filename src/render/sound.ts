import { UNITS, isSuper, isUnitKind } from '../shared/data';
import { tileIndex } from '../shared/terrain';
import { zeilenId } from '../campaign/sprechtext';
import { createStimmung, type Stimmung } from './stimmung';
import { createTon, dauer, type Effekt, type Ton } from './ton';
import { createBewegung, type Bewegung } from './bewegung';
import { createUmgebung, type Umgebung } from './umgebung';
import type { CameraState, GameEvent, GameState, Kind, PowerId, Sound } from '../shared/types';

import { gegner, ich } from '../shared/seite';
const MAX_VOICES = 18;
/** Waffen mit Kugeln statt Granaten: ihr Treffer ist einzeln zu hören */
const KUGEL: Partial<Record<Kind, 1>> = { rollbunker: 1, habicht: 1, hornisse: 1, schild: 1, schuetzen: 1, spaeher: 1, sturm: 1, saboteure: 1, scharf: 1, geleit: 1, soeldner: 1, elite: 1, besatzung: 1, kumpel: 1, krad: 1, schuetzin: 1, sprengmeister: 1 };
const trupp = (k: Kind) => isUnitKind(k) && UNITS[k].armor === 'trupp';
type Wave = OscillatorType;

/** Waffe -> Aufnahmen, Lautstärke, Tonhöhe, Zahl und Abstand der Schüsse. Solange die Aufnahmen laden, springt unten ein künstlicher Klang ein. */
export const WAFFE: Partial<Record<Kind, { n: Effekt[]; g: number; r?: number; mal?: number; takt?: number }>> = {
  schuetzen: { n: ['gewehr1', 'gewehr2', 'gewehr3'], g: 0.39, mal: 2, takt: 0.11 },
  spaeher: { n: ['mg'], g: 0.43, r: 1.08 }, sturm: { n: ['gewehr2', 'gewehr3'], g: 0.35, r: 0.86, mal: 3, takt: 0.075 },
  saboteure: { n: ['gedaempft'], g: 0.2, mal: 3, takt: 0.09 }, scharf: { n: ['scharf'], g: 0.52 },
  soeldner: { n: ['gewehr3', 'gewehr1'], g: 0.41, r: 0.93, mal: 3, takt: 0.09 }, elite: { n: ['gewehr2', 'gewehr1'], g: 0.41, r: 1.08, mal: 3, takt: 0.08 },
  rollbunker: { n: ['mg'], g: 0.44, r: 0.9 }, habicht: { n: ['bordkanone'], g: 0.27, r: 0.86 }, lanze: { n: ['jetrakete'], g: 0.62, r: 0.62 }, zwilling: { n: ['panzer1', 'panzer2'], g: 1.1, r: 0.86, mal: 2, takt: 0.16 }, flicken: { n: ['panzer2', 'panzer1'], g: 0.95, r: 1.14 },
  hornisse: { n: ['bordkanone'], g: 0.18, r: 1.4 }, schild: { n: ['gewehr3'], g: 0.38, r: 0.95, mal: 3, takt: 0.08 },
  besatzung: { n: ['gewehr3'], g: 0.24, r: 1.22 }, kumpel: { n: ['gewehr1', 'gewehr2', 'gewehr3'], g: 0.42, r: 0.84, mal: 3, takt: 0.1 }, krad: { n: ['mg'], g: 0.38, r: 1.2 },
  schuetzin: { n: ['scharf'], g: 0.58, r: 0.92 }, sprengmeister: { n: ['mg'], g: 0.44, r: 0.84 }, kraehe: { n: ['jetrakete'], g: 0.3, r: 0.75 },
  brand: { n: ['flamme'], g: 0.57 }, geleit: { n: ['kanone'], g: 0.44 }, flak: { n: ['flak'], g: 0.3, r: 1.3 }, flakburg: { n: ['flakburg'], g: 0.47 }, flakturm: { n: ['flakburg'], g: 0.4, r: 1.15 },
  raketen: { n: ['rakete'], g: 0.84 }, moerser: { n: ['moerser'], g: 0.58 }, werfer: { n: ['werfer'], g: 0.78 },
  panzer: { n: ['panzer1', 'panzer2'], g: 1.12 }, turm: { n: ['turm'], g: 0.67 }, jaeger: { n: ['jaeger'], g: 0.83 },
  haubitze: { n: ['haubitze'], g: 1.41 }, bastion: { n: ['bastion'], g: 0.93 }, belagerer: { n: ['belagerer'], g: 0.89 },
  bohrer: { n: ['bohrer'], g: 0.32 }, schlacke: { n: ['schlacke'], g: 0.52 },
  heli: { n: ['kleinrakete'], g: 0.28, r: 0.9 }, transport: { n: ['mg'], g: 0.34, r: 0.94 }, jet: { n: ['jetrakete'], g: 0.4 },
  abfang: { n: ['bordkanone'], g: 0.25 }, raketer: { n: ['kleinrakete'], g: 0.26 },
};
/** Womit eine Einheit fährt oder fliegt; ohne Eintrag auf Ketten */
export const MOTOR: Partial<Record<Kind, 'raeder' | 'rotor' | 'duese' | 'propeller' | 'drohne'>> = {
  habicht: 'rotor', hornisse: 'drohne', rausch: 'raeder', laster: 'raeder', krad: 'raeder', kraehe: 'duese', lkw: 'raeder', spaeher: 'raeder', moerser: 'raeder', stoerer: 'raeder', werkstatt: 'raeder', geleit: 'raeder', werfer: 'raeder', flakburg: 'raeder',
  heli: 'rotor', transport: 'rotor', kundschafter: 'rotor', jet: 'duese', abfang: 'duese', raketer: 'duese', frachter: 'propeller', drohne: 'drohne',
};
/** schwere Motoren sind lauter, der kleine Sprengkarren leiser */
const SCHWER: Partial<Record<Kind, number>> = { zwilling: 1.4, lanze: 1.4, rollbunker: 1.4, sprenger: 0.5, geleit: 1.3, bastion: 1.8, belagerer: 1.6, flakburg: 1.8, bohrer: 1.5 };

/** Waffen, Explosionen, Motoren, Funk und Musik kommen aus Aufnahmen (src/render/ton), der Rest wird live erzeugt. Ohne AudioContext bleibt alles still. */
export function createSound(): Sound {
  let ac: AudioContext | null = null, master: GainNode | null = null, bus: GainNode | null = null, noise: AudioBuffer | null = null;
  let ton: Ton | null = null, umgebung: Umgebung | null = null, bewegung: Bewegung | null = null, schuss = -99, musikLaut = 0.5, szene: 'menue' | 'spiel' = 'menue', letzteWaffe = 0;
  let vol = 0.7, stimme = 0.8, funkBus: GainNode | null = null, storyBus: GainNode | null = null, voices = 0, failed = false;
  const last: Record<string, number> = {};

  /** Regler für alles Gesprochene; bei der Vorgabe von 80 % gelten die Werte hier */
  const stimmen = (weich = 0.04) => {
    if (!ac || !funkBus || !storyBus) return;
    const k = (stimme / 0.8) ** 2, t = ac.currentTime;
    for (const [g, v] of [[funkBus.gain, 0.5 * k], [storyBus.gain, 1.05 * k]] as const) if (weich) g.setTargetAtTime(v, t, weich); else g.value = v;
  };

  const build = () => {
    const w = globalThis as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
    const AC = w.AudioContext ?? w.webkitAudioContext;
    if (!AC) { failed = true; return; }
    const c = new AC();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.2;
    const m = c.createGain(), b = c.createGain();
    m.gain.value = vol * vol; b.gain.value = 1;
    // Nebel und Sturm nehmen allen Geräuschen etwas Höhe
    const lp = c.createBiquadFilter(), wg = c.createGain(); lp.type = 'lowpass'; lp.frequency.value = 18000; lp.Q.value = 0.3;
    b.connect(lp); lp.connect(comp); comp.connect(m); wg.connect(b); m.connect(c.destination);
    const len = c.sampleRate * 3, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] = d[i]! * k + d[len - 2000 + i]! * (1 - k); } // Schleife ohne Knack
    ac = c; master = m; bus = b; noise = buf;
    const fg = c.createGain(), sg = c.createGain(); fg.connect(comp); sg.connect(comp); funkBus = fg; storyBus = sg; stimmen(0);
    // Musik läuft am Kompressor vorbei, damit Explosionen sie nicht wegdrücken; ein eigener fängt nur die Spitzen bei voller Lautstärke
    const mg = c.createGain(), ml = c.createDynamicsCompressor(); mg.gain.value = 1.9; ml.threshold.value = -5; ml.knee.value = 4; ml.ratio.value = 14; ml.attack.value = 0.003; ml.release.value = 0.15;
    mg.connect(ml); ml.connect(m);
    ton = createTon(c, fg, sg, mg, () => aufnahmen(c)); ton.setMusik(musikLaut); ton.menue(szene === 'menue');
    umgebung = createUmgebung(c, b, wg.gain, lp.frequency); bewegung = createBewegung(c, b);
    ambience(c, wg, buf); motoren(c, b, buf);
  };

  /** Wind über der Hochebene: tiefes Wehen, dazu ein dünnes Pfeifen in den Felsen, beide mit langsamem Atem */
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
    layer('lowpass', 260, 0.5, 0.034, 0.07, 0.022, 120);
    layer('bandpass', 520, 1.6, 0.015, 0.11, 0.011, 210);
    layer('bandpass', 1350, 7, 0.0055, 0.045, 0.005, 420);
  };

  /** Fernes Grollen: Geschützfeuer hinter den Bergen, ein bis drei dumpfe Schläge. Springt ein, bis das ferne Gefecht aus umgebung.ts geladen ist */
  let grollt = 9;
  const grollen = () => {
    if (!ac || ac.currentTime < grollt) return;
    grollt = ac.currentTime + 11 + Math.random() * 20;
    const v = voice(0.1 + Math.random() * 0.09, Math.random() * 1.4 - 0.7, 5.2); if (!v) return;
    if (ton?.spiele('grollen', v, 0.7 + Math.random() * 0.25)) return;
    const n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) { const at = i * (0.45 + Math.random() * 0.5); tone(v, 'sine', 52 + Math.random() * 12, 26, at, 1.3, 0.8, 0.05); hiss(v, 'lowpass', 190, 55, 0.5, at, 2.6, 0.9, 0.14); }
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

  const GAP: Partial<Record<Kind, number>> = { rollbunker: 0.12, habicht: 0.12, lanze: 0.3, zwilling: 0.14, flicken: 0.12, hornisse: 0.12, schild: 0.1, rausch: 0.25, schuetzen: 0.075, spaeher: 0.1, haubitze: 0.14, bastion: 0.14, scharf: 0.2, sturm: 0.09, saboteure: 0.1, geleit: 0.12, moerser: 0.13, jaeger: 0.14, soeldner: 0.09, elite: 0.09, kumpel: 0.12, krad: 0.12, schuetzin: 0.2, sprengmeister: 0.12, besatzung: 0.1, brand: 0.3, flak: 0.12, flakburg: 0.2, werfer: 0.2, abfang: 0.2, raketer: 0.18, transport: 0.14, bohrer: 0.2 };
  const shot = (kind: Kind, g: number, pan: number) => {
    const j = 0.9 + Math.random() * 0.2;
    if (kind === 'sprenger') return; // zündet selbst, der Knall kommt mit dem Einschlag
    if (!ready('s' + kind, GAP[kind] ?? 0.1)) return;
    const w = WAFFE[kind];
    if (w && ton?.geladen()) {
      const mal = w.mal ?? 1, takt = w.takt ?? 0, v = voice(g * w.g, pan, Math.max(...w.n.map(dauer)) / ((w.r ?? 1) * 0.95) + (mal - 1) * takt); if (!v) return;
      for (let i = 0; i < mal; i++) ton.spiele(w.n[letzteWaffe++ % w.n.length]!, v, (w.r ?? 1) * (0.95 + Math.random() * 0.1), i * takt);
      return;
    }
    if (kind === 'brand') { // Flammenstrahl: Zischen aus der Düse, darunter breites Fauchen; die Stöße gehen ineinander über
      const v = voice(g * 0.34, pan, 0.95); if (!v) return;
      hiss(v, 'bandpass', 620 * j, 380, 0.5, 0, 0.75, 1, 0.09); hiss(v, 'lowpass', 260, 150, 0.6, 0, 0.8, 0.9, 0.1); hiss(v, 'highpass', 3400 * j, 2600, 0.6, 0, 0.4, 0.22, 0.05);
      for (let i = 0; i < 3; i++) hiss(v, 'bandpass', 900 + Math.random() * 700, 300, 1.4, 0.1 + Math.random() * 0.5, 0.06, 0.6, 0.002);
      return;
    }
    if (kind === 'schuetzen' || kind === 'soeldner' || kind === 'elite' || kind === 'besatzung' || kind === 'kumpel' || kind === 'schild') { // Gewehr: trockener Doppelschuss mit kurzem Nachhall
      const v = voice(g * 0.26, pan, 0.42); if (!v) return;
      for (const at of [0, 0.085]) { hiss(v, 'highpass', 2100 * j, 1300, 0.6, at, 0.035, 0.9, 0.0008); hiss(v, 'bandpass', 1150 * j, 420, 0.8, at, 0.09, 0.9, 0.001); tone(v, 'triangle', 330 * j, 90, at, 0.045, 0.5, 0.001); }
      hiss(v, 'lowpass', 1300, 260, 0.4, 0.1, 0.28, 0.12);
    } else if (kind === 'spaeher' || kind === 'krad' || kind === 'rollbunker' || kind === 'habicht' || kind === 'hornisse' || kind === 'sprengmeister') { // Maschinengewehr: kurzer Feuerstoß
      const v = voice(g * 0.3, pan, 0.5); if (!v) return;
      for (let i = 0; i < 4; i++) { const at = i * 0.068, q = j * (0.96 + Math.random() * 0.08); hiss(v, 'bandpass', 900 * q, 300, 0.7, at, 0.075, 1, 0.001); hiss(v, 'highpass', 2600, 1800, 0.6, at, 0.022, 0.45, 0.0008); tone(v, 'sine', 210 * q, 70, at, 0.06, 0.8, 0.001); }
    } else if (kind === 'rausch') { // Funkstoß: ansteigendes Sirren, das in Rauschen zerfällt
      const v = voice(g * 0.34, pan, 0.9); if (!v) return;
      tone(v, 'sawtooth', 220 * j, 1900 * j, 0, 0.22, 0.4, 0.02); tone(v, 'sine', 90, 60, 0.18, 0.3, 0.8, 0.01); hiss(v, 'bandpass', 2400 * j, 700, 1.6, 0.2, 0.55, 0.8, 0.01);
    } else if (kind === 'raketen') { // Rakete: Ausstoß und wegziehendes Fauchen
      const v = voice(g * 0.46, pan, 1); if (!v) return;
      hiss(v, 'lowpass', 1500 * j, 300, 0.6, 0, 0.12, 1, 0.002); tone(v, 'sine', 140 * j, 50, 0, 0.14, 0.7);
      hiss(v, 'bandpass', 2600 * j, 520, 0.9, 0.05, 0.8, 0.75, 0.05);
    } else if (kind === 'haubitze' || kind === 'bastion') { // schweres Geschütz: Knall, Druckwelle, langes Rollen
      const art = kind === 'haubitze', v = voice(g * (art ? 0.6 : 0.64), pan, 1.6); if (!v) return;
      hiss(v, 'highpass', 1600, 700, 0.5, 0, 0.05, 0.6, 0.001); tone(v, 'sine', (art ? 105 : 88) * j, 27, 0, 0.6, 1, 0.002);
      hiss(v, 'lowpass', 3200 * j, 130, 0.5, 0, 0.55, 1, 0.002); hiss(v, 'lowpass', 420, 70, 0.5, 0.16, 1.25, 0.55, 0.09);
    } else if (kind === 'scharf' || kind === 'schuetzin') { // Präzisionsgewehr: ein harter Knall, der lange von den Felswänden zurückkommt
      const v = voice(g * 0.42, pan, 1.3); if (!v) return;
      hiss(v, 'highpass', 2600 * j, 1500, 0.6, 0, 0.03, 1, 0.0006); hiss(v, 'bandpass', 1300 * j, 300, 0.7, 0, 0.13, 1, 0.001); tone(v, 'triangle', 260 * j, 60, 0, 0.1, 0.8, 0.001);
      hiss(v, 'bandpass', 720, 260, 0.6, 0.12, 1.0, 0.24, 0.05);
    } else if (kind === 'sturm' || kind === 'saboteure') { // kurze Waffe: dumpfer Dreierstoß, bei den Saboteuren gedämpft
      const leise = kind === 'saboteure', v = voice(g * (leise ? 0.17 : 0.27), pan, 0.42); if (!v) return;
      for (let i = 0; i < 3; i++) { const at = i * 0.06; hiss(v, 'bandpass', (leise ? 620 : 800) * j, 260, 0.8, at, 0.07, 1, 0.001); if (!leise) hiss(v, 'highpass', 1900, 1200, 0.6, at, 0.022, 0.6, 0.0008); tone(v, 'sine', 190 * j, 65, at, 0.055, 0.8, 0.001); }
    } else if (kind === 'geleit') { // Maschinenkanone: drei harte, trockene Schläge
      const v = voice(g * 0.36, pan, 0.6); if (!v) return;
      for (let i = 0; i < 3; i++) { const at = i * 0.1; hiss(v, 'bandpass', 760 * j, 210, 0.7, at, 0.11, 1, 0.001); hiss(v, 'highpass', 2300, 1500, 0.6, at, 0.025, 0.5, 0.0008); tone(v, 'sine', 185 * j, 52, at, 0.1, 1, 0.001); }
      hiss(v, 'lowpass', 700, 160, 0.4, 0.3, 0.25, 0.16);
    } else if (kind === 'moerser') { // hohler Abschuss aus dem Rohr
      const v = voice(g * 0.5, pan, 0.8); if (!v) return;
      tone(v, 'sine', 210 * j, 62, 0, 0.26, 1, 0.002); tone(v, 'triangle', 420 * j, 130, 0, 0.12, 0.35, 0.002); hiss(v, 'bandpass', 520 * j, 150, 1.1, 0, 0.3, 0.9, 0.003); hiss(v, 'lowpass', 400, 90, 0.5, 0.1, 0.5, 0.25, 0.05);
    } else { // Kanone von Panzer und Geschützturm
      const v = voice(g * (kind === 'turm' ? 0.5 : 0.58), pan, 0.85); if (!v) return;
      hiss(v, 'highpass', 2200, 900, 0.5, 0, 0.035, 0.6, 0.001); tone(v, 'sine', 165 * j, 40, 0, 0.32, 1, 0.002); hiss(v, 'lowpass', 2700 * j, 190, 0.6, 0, 0.3, 0.95, 0.002);
      hiss(v, 'lowpass', 520, 90, 0.5, 0.1, 0.65, 0.3, 0.05);
    }
  };
  const MACHT: Record<Exclude<PowerId, 'trommelfeuer'>, [Effekt, number]> = {
    aufklaerung: ['aufklaerung', 0.2], versorgung: ['versorgung', 0.3], bergung: ['bergung', 0.2], konvoi: ['konvoi', 0.16], funkstoerung: ['stoer', 0.14],
    absetzung: ['aufklaerung', 0.22], minensperre: ['aufklaerung', 0.2], ausbruch: ['grubenbruch', 0.2], grubengas: ['stoer', 0.12], tiefflug: ['duese', 0.3], kurzschluss: ['stoer', 0.2],
    steinschlag: ['steinschlag', 0.36], grubenbruch: ['grubenbruch', 0.27], frachtschwarm: ['frachtschwarm', 0.2],
  };
  /** Kommandofähigkeiten: ein kurzes Klangbild je Fähigkeit, höchstens zwei Stimmen */
  const macht = (p: PowerId, g: number, pan: number, eigen: boolean) => {
    if (!ready('macht' + p, 1)) return;
    const l = eigen ? Math.max(g, 0.55) : g;
    if (ton?.geladen()) {
      if (p === 'trommelfeuer') { // Warnton, dann kommen die Granaten herunter
        const v = voice(0.26 * Math.max(l, 0.5), pan, 4.2); if (!v) return;
        ton.spiele('alarm', v, 0.8); ton.spiele('pfiff1', v, 0.95, 1.2); ton.spiele('pfiff2', v, 1.05, 1.7); return;
      }
      const [n, laut] = MACHT[p], v = voice(laut * l, pan, dauer(n)); if (v) ton.spiele(n, v);
      return;
    }
    if (p === 'aufklaerung' || p === 'absetzung' || p === 'minensperre' || p === 'tiefflug') { // Kolbenmotor zieht vorbei
      const v = voice(0.2 * l, pan, 6); if (!v || !ac) return;
      const c = ac, t = c.currentTime, o = c.createOscillator(), f = c.createBiquadFilter(), a = c.createGain(), lfo = c.createOscillator(), lg = c.createGain(), trem = c.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(118, t); o.frequency.linearRampToValueAtTime(96, t + 5.6); f.type = 'lowpass'; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(900, t + 2.4); f.frequency.linearRampToValueAtTime(240, t + 5.6);
      a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(0.7, t + 2.2); a.gain.linearRampToValueAtTime(0.0001, t + 5.7); lfo.frequency.value = 27; lg.gain.value = 0.35; trem.gain.value = 0.65; lfo.connect(lg); lg.connect(trem.gain);
      o.connect(f); f.connect(trem); trem.connect(a); a.connect(v); o.start(t); lfo.start(t); o.stop(t + 5.8); lfo.stop(t + 5.8);
    } else if (p === 'versorgung') { // Kisten poltern auf, dann ein freundlicher Zweiklang
      const v = voice(0.3 * l, pan, 1.6); if (!v) return;
      for (let i = 0; i < 4; i++) { const at = 0.3 + i * 0.16; tone(v, 'sine', 130 - i * 8, 55, at, 0.12, 0.9, 0.002); hiss(v, 'bandpass', 900, 400, 1.2, at, 0.07, 0.5); }
      tone(v, 'triangle', 523, 522, 1.0, 0.3, 0.4, 0.01); tone(v, 'triangle', 784, 782, 1.12, 0.4, 0.4, 0.01);
    } else if (p === 'trommelfeuer') { // Warnung: drei Signaltöne, darüber anschwellendes Pfeifen der Granaten
      const v = voice(0.26 * Math.max(l, 0.5), pan, 3.6); if (!v) return;
      for (let i = 0; i < 3; i++) { tone(v, 'square', 370, 366, i * 0.5, 0.22, 0.28, 0.02); tone(v, 'square', 555, 550, i * 0.5, 0.22, 0.14, 0.02); }
      tone(v, 'sine', 2100, 620, 1.7, 1.6, 0.34, 0.9); tone(v, 'sine', 1800, 540, 1.95, 1.4, 0.28, 0.8); hiss(v, 'bandpass', 2400, 800, 3, 1.7, 1.6, 0.3, 1);
    } else if (p === 'bergung') { // Kranwinde zieht an, Trennscheibe, dann rieselt Salz
      const v = voice(0.28 * l, pan, 3.4); if (!v) return;
      tone(v, 'sawtooth', 58, 128, 0, 1.3, 0.35, 0.2); tone(v, 'square', 87, 190, 0, 1.3, 0.12, 0.2); hiss(v, 'bandpass', 3400, 2700, 5, 0.6, 1.3, 0.7, 0.15);
      for (let i = 0; i < 4; i++) { const f = 640 + Math.random() * 500; tone(v, 'triangle', f, f * 0.97, 0.9 + i * 0.28, 0.35, 0.4, 0.002); hiss(v, 'bandpass', 1300, 500, 1, 0.9 + i * 0.28, 0.12, 0.8); }
      hiss(v, 'highpass', 5200, 4200, 0.7, 1.9, 1.2, 0.35, 0.3);
    } else if (p === 'konvoi') { // zwei Drucklufthörner, dahinter Dieselmotoren, die näher kommen
      const v = voice(0.26 * l, pan, 5); if (!v) return;
      for (const [at, d] of [[0, 0.32], [0.45, 0.85]] as const) for (const f of [233, 294, 349]) { tone(v, 'sawtooth', f, f * 0.985, at, d, 0.17, 0.03); tone(v, 'square', f * 0.5, f * 0.49, at, d, 0.07, 0.03); }
      tone(v, 'sawtooth', 41, 64, 1.2, 3.4, 0.5, 1.4); tone(v, 'square', 31, 47, 1.3, 3.2, 0.3, 1.4); hiss(v, 'lowpass', 180, 420, 0.8, 1.2, 3.5, 0.9, 1.6);
    } else if (p === 'steinschlag') { // Seile knarren, die Bahn schlägt an, dann fernes Rollen
      const v = voice(0.36 * l, pan, 8); if (!v) return;
      tone(v, 'sawtooth', 70, 150, 0, 0.7, 0.3, 0.1); for (let i = 0; i < 7; i++) { const at = 0.5 + i * 0.35; tone(v, 'sine', 95, 34, at, 0.3, 1, 0.002); hiss(v, 'bandpass', 700, 240, 0.8, at, 0.18, 0.8, 0.002); }
      hiss(v, 'lowpass', 90, 340, 0.7, 4.5, 3.4, 0.9, 2.4);
    } else if (p === 'grubenbruch') { // Schneidrad läuft an, Grollen unter Tage
      const v = voice(0.34 * l, pan, 9); if (!v) return;
      tone(v, 'sawtooth', 26, 62, 0, 2.2, 0.5, 0.6); tone(v, 'sawtooth', 62, 55, 2.1, 6, 0.35, 0.2); hiss(v, 'lowpass', 120, 260, 0.9, 0.3, 8, 1, 1.5);
      for (let i = 0; i < 9; i++) hiss(v, 'bandpass', 420 + Math.random() * 300, 200, 2, 1 + i * 0.8, 0.25, 0.4, 0.02);
    } else if (p === 'frachtschwarm') { // viele kleine Rotoren steigen auf
      const v = voice(0.2 * l, pan, 9); if (!v) return;
      for (let i = 0; i < 7; i++) { const f = 210 + i * 23; tone(v, 'sawtooth', f * 0.7, f * 1.25, i * 0.22, 7.5 - i * 0.3, 0.16, 1.2); } hiss(v, 'bandpass', 900, 2100, 0.9, 0.4, 8, 0.4, 2.5);
    } else { // Funkstörung: zerhacktes Brummen und fallende Pfeiftöne
      const v = voice(0.22 * l, pan, 1.9); if (!v) return;
      for (let i = 0; i < 10; i++) { const at = i * 0.14 + Math.random() * 0.05; hiss(v, 'bandpass', 900 + Math.random() * 2600, 700, 3, at, 0.08, 0.9, 0.003); tone(v, 'square', 70 + Math.random() * 60, 60, at, 0.07, 0.35, 0.003); }
      tone(v, 'sine', 3000, 340, 0, 1.4, 0.22, 0.02);
    }
  };
  /** Alarm zum Countdown einer Superwaffe; bereit = die eigene ist geladen */
  const sirene = (bereit: boolean) => {
    if (!ready('sirene', 2)) return;
    if (bereit) { bells([262, 392, 523, 784], 0.14, 0.3, 'triangle', 0.9); return; }
    const v = voice(0.19, 0, 3.5); if (!v || ton?.spiele('sirene', v)) return;
    for (let i = 0; i < 3; i++) { tone(v, 'sawtooth', 300, 520, i * 0.9, 0.5, 0.3, 0.12); tone(v, 'sawtooth', 520, 300, i * 0.9 + 0.45, 0.45, 0.3, 0.05); }
  };
  /** Knistern über gestörten Gebäuden */
  const knistern = (g: number, pan: number) => {
    if (!ready('knister', 0.9 + Math.random() * 0.8)) return;
    const v = voice(0.06 * g, pan, 0.7); if (!v || ton?.spiele(Math.random() < 0.5 ? 'knistern1' : 'knistern2', v, 0.95 + Math.random() * 0.1)) return;
    for (let i = 0; i < 5; i++) hiss(v, 'highpass', 3200, 2400, 1.5, i * 0.05 + Math.random() * 0.05, 0.025, 0.8, 0.001);
    tone(v, 'sawtooth', 100, 96, 0, 0.3, 0.2, 0.02);
  };
  /** Sprechfunk: zwei Pieptöne und das Knacken der Sprechtaste */
  const funk = () => {
    if (!ready('radio', 0.8)) return;
    const v = voice(0.24, 0, 0.7); if (!v || ton?.spiele('funk', v)) return;
    hiss(v, 'bandpass', 1900, 1900, 1.4, 0, 0.09, 0.5); tone(v, 'sine', 1180, 1180, 0.06, 0.075, 0.55, 0.006); tone(v, 'sine', 1480, 1480, 0.16, 0.09, 0.55, 0.006);
    hiss(v, 'bandpass', 2100, 1700, 1.2, 0.27, 0.28, 0.22, 0.02);
  };
  /** Leise Kleinigkeiten: nur nah an der Kamera und nur, solange genug Stimmen für das Gefecht frei sind */
  const klein = (key: string, gap: number, gain: number, pan: number, dur: number): AudioNode | null =>
    !view || view.dist > 74 || voices > MAX_VOICES * 0.6 || !ready(key, gap) ? null : voice(gain * Math.min(1.3 - view.dist / 90, 1), pan, dur);
  /** Nach dem Schuss: Hülsen klimpern auf Stein, im Panzer fällt der Verschluss zu */
  const nachher = (kind: Kind, g: number, pan: number) => {
    if (kind === 'panzer' || kind === 'zwilling' || kind === 'flicken' || kind === 'bastion' || kind === 'haubitze' || kind === 'jaeger' || kind === 'belagerer') {
      const v = klein('laden', 0.5, 0.17 * g, pan, 1.6), at = 0.75 + Math.random() * 0.25, j = 0.92 + Math.random() * 0.16; if (!v || ton?.spiele('laden', v, j, at - 0.2)) return;
      hiss(v, 'bandpass', 1500 * j, 1000, 2, at - 0.22, 0.16, 0.5, 0.05);
      for (const [t, f] of [[at, 310], [at + 0.13, 235]] as const) { tone(v, 'triangle', f * j, f * 0.93 * j, t, 0.13, 0.8, 0.001); tone(v, 'sine', f * 3.1 * j, f * 3 * j, t, 0.07, 0.25, 0.001); hiss(v, 'bandpass', 1900, 900, 1.2, t, 0.04, 0.8, 0.001); }
    } else if (kind === 'schuetzen' || kind === 'spaeher' || kind === 'geleit' || kind === 'sturm' || kind === 'scharf' || kind === 'flak' || kind === 'flakburg' || kind === 'flakturm' || kind === 'soeldner' || kind === 'elite' || kind === 'kumpel' || kind === 'krad' || kind === 'schuetzin' || kind === 'sprengmeister') {
      const v = klein('huelse', 0.22, 0.075 * g, pan, 1.4), tief = kind === 'geleit' || kind === 'flak' || kind === 'flakburg' || kind === 'flakturm' ? 0.6 : 1; if (!v || ton?.spiele(Math.random() < 0.5 ? 'huelse1' : 'huelse2', v, tief < 1 ? 0.82 : 0.95 + Math.random() * 0.1, 0.35)) return;
      for (let i = 0; i < 3; i++) { const f = (3400 + Math.random() * 1900) * tief, at = 0.38 + i * 0.09 + Math.random() * 0.06; tone(v, 'sine', f, f * 0.985, at, 0.09, 0.8, 0.001); tone(v, 'sine', f * 1.52, f * 1.5, at, 0.05, 0.3, 0.001); }
    }
  };
  /** Kugel trifft Blech: heller Schlag, ab und zu ein davonsirrender Abpraller; sonst spritzt Erde */
  const treffer = (hart: boolean, delay: number, g: number, pan: number) => {
    if (hart) {
      const v = klein('blech', 0.13, 0.13 * g, pan, 1); if (!v || ton?.spiele(Math.random() < 0.22 ? 'abpraller' : (['blech1', 'blech2', 'blech3'] as const)[Math.floor(Math.random() * 3)]!, v, 0.92 + Math.random() * 0.16, delay)) return;
      const f = 1500 + Math.random() * 1300; tone(v, 'triangle', f, f * 0.94, delay, 0.1, 0.8, 0.001); tone(v, 'sine', f * 2.4, f * 2.3, delay, 0.06, 0.35, 0.001); hiss(v, 'highpass', 3600, 2600, 0.7, delay, 0.03, 0.7, 0.0008);
      if (Math.random() < 0.22) tone(v, 'sine', 2900 + Math.random() * 900, 850, delay + 0.02, 0.42, 0.22, 0.02);
    } else { const v = klein('erde', 0.16, 0.12 * g, pan, 0.7); if (v && !ton?.spiele(Math.random() < 0.5 ? 'erde1' : 'erde2', v, 0.9 + Math.random() * 0.2, delay)) hiss(v, 'bandpass', 900 + Math.random() * 500, 300, 0.8, delay, 0.11, 0.9, 0.002); }
  };
  /** Nach dem Einschlag prasseln Erde und Steine zu Boden */
  const prasseln = (g: number, pan: number) => {
    const v = klein('prassel', 0.3, 0.2 * g, pan, 2.2); if (!v || ton?.spiele('prasseln', v, 0.9 + Math.random() * 0.2, 0.4)) return;
    for (let i = 0; i < 9; i++) { const at = 0.45 + Math.random() * 0.9; hiss(v, 'bandpass', 500 + Math.random() * 1600, 260, 1.1, at, 0.05 + Math.random() * 0.05, 0.35 + Math.random() * 0.5, 0.002); }
  };
  /** Fahrzeug rollt aus dem Werk: Motor des Rolltors, dann der Anschlag */
  const rolltor = (g: number, pan: number) => {
    const v = klein('tor', 0.6, 0.085 * g, pan, 1.5); if (!v || ton?.spiele('tor', v)) return;
    tone(v, 'sawtooth', 74, 96, 0, 0.8, 0.3, 0.1); hiss(v, 'bandpass', 1500, 1900, 2.5, 0, 0.8, 0.4, 0.1); tone(v, 'sine', 120, 52, 0.82, 0.18, 1, 0.002); hiss(v, 'bandpass', 800, 300, 1, 0.82, 0.16, 0.9, 0.002);
  };
  /** Baubeginn: Pfosten werden eingeschlagen, Bleche abgelegt */
  const spatenstich = (g: number, pan: number) => {
    const v = klein('beginn', 0.5, 0.24 * g, pan, 1.4); if (!v || ton?.spiele('beginn', v)) return;
    for (const at of [0, 0.24, 0.48]) { tone(v, 'sine', 150, 58, at, 0.13, 1, 0.002); tone(v, 'triangle', 760, 720, at, 0.09, 0.4, 0.001); }
    hiss(v, 'bandpass', 1300, 500, 0.9, 0.72, 0.35, 0.8, 0.02); tone(v, 'triangle', 380, 355, 0.74, 0.3, 0.45, 0.001);
  };
  /** Ausgewählt: Soldaten nehmen das Gewehr auf, Fahrzeuge geben kurz Gas */
  const griff = (kind: Kind) => {
    if (!isUnitKind(kind)) return;
    const j = 0.93 + Math.random() * 0.14;
    if (trupp(kind)) { const v = klein('griff', 0.25, 0.16, 0, 0.5); if (!v) return; for (const [at, f] of [[0, 2100], [0.09, 1500]] as const) { hiss(v, 'bandpass', f * j, f * 0.7, 1.6, at, 0.05, 1, 0.001); tone(v, 'triangle', f * 0.42 * j, f * 0.4, at, 0.04, 0.4, 0.001); } return; }
    const v = klein('griff', 0.4, 0.16, 0, 0.8); if (!v) return;
    const f = kind === 'bastion' ? 34 : kind === 'panzer' || kind === 'haubitze' || kind === 'jaeger' ? 42 : kind === 'drohne' ? 110 : 58;
    tone(v, 'sawtooth', f * j, f * 1.75 * j, 0, 0.3, 0.55, 0.05); tone(v, 'sawtooth', f * 1.75 * j, f * j, 0.26, 0.36, 0.4, 0.04); hiss(v, 'lowpass', 420, 240, 0.6, 0, 0.6, 0.6, 0.08);
  };
  /** Propeller der Spähdrohne: dünnes, leicht schwebendes Surren */
  const surren = (g: number, pan: number) => {
    if (lauf.drohne) return;
    const v = klein('surren', 0.75, 0.045 * g, pan, 1.3); if (!v) return;
    const f = 172 + Math.random() * 8;
    tone(v, 'sawtooth', f, f * 1.02, 0, 1.2, 0.5, 0.3); tone(v, 'sawtooth', f * 1.013, f, 0, 1.2, 0.4, 0.3); tone(v, 'triangle', f * 3.02, f * 3, 0, 1.2, 0.2, 0.3);
  };
  /** Brennender Boden: tiefes Lodern und unregelmäßiges Knacken */
  const lodern = (g: number, pan: number) => {
    if (lauf.feuer) return;
    const v = klein('feuer', 0.55, 0.13 * g, pan, 1.1); if (!v) return;
    hiss(v, 'lowpass', 340, 260, 0.5, 0, 0.95, 0.7, 0.25);
    for (let i = 0; i < 5; i++) hiss(v, 'bandpass', 1400 + Math.random() * 2400, 900, 1.6, Math.random() * 0.8, 0.025, 0.5 + Math.random() * 0.5, 0.001);
  };

  /** Hammerschlag auf Stahl und Schweißknistern */
  const werkstatt = (g: number, pan: number) => {
    if (!ready('repair', 0.28)) return;
    const v = voice(0.11 * g, pan, 0.6); if (!v || ton?.spiele('reparatur', v, 0.92 + Math.random() * 0.16)) return;
    const f = 1500 + Math.random() * 500;
    tone(v, 'triangle', f, f * 0.98, 0, 0.16, 0.5, 0.001); tone(v, 'sine', f * 2.76, f * 2.7, 0, 0.09, 0.25, 0.001); hiss(v, 'highpass', 3000, 2200, 0.7, 0, 0.02, 0.5, 0.001);
    for (let i = 0; i < 5; i++) hiss(v, 'highpass', 4200, 3600, 0.8, 0.12 + i * 0.06 + Math.random() * 0.03, 0.03, 0.3, 0.001);
  };

  /** Baustelle: Hydraulik, Schaufel im Schotter, Hammerschläge und Schweißen im Wechsel */
  let takt = 0;
  const baustelle = (g: number, pan: number) => {
    if (!ready('bau', 0.42 + Math.random() * 0.2)) return;
    const v = voice(0.12 * g, pan, 1.2); if (!v) return;
    const j = 0.92 + Math.random() * 0.16, n = takt++ % 5;
    if (ton?.spiele((['hydraulik', 'schaufel', 'hammer', 'schweissen', 'hammer'] as const)[n]!, v, j)) return;
    switch (n) {
      case 0: tone(v, 'sawtooth', 150 * j, 245 * j, 0, 0.5, 0.2, 0.08); tone(v, 'sine', 610 * j, 830 * j, 0, 0.5, 0.12, 0.08); break;
      case 1: hiss(v, 'bandpass', 900 * j, 380, 0.8, 0, 0.42, 1, 0.04); hiss(v, 'highpass', 2600, 1800, 0.6, 0.1, 0.3, 0.3, 0.05); break;
      case 3: for (let i = 0; i < 6; i++) hiss(v, 'highpass', 4300, 3500, 0.8, i * 0.06 + Math.random() * 0.03, 0.04, 0.4, 0.001); break;
      default: for (const at of [0, 0.2]) { tone(v, 'triangle', 980 * j, 950 * j, at, 0.14, 0.5, 0.001); tone(v, 'sine', 2640 * j, 2600 * j, at, 0.07, 0.2, 0.001); tone(v, 'sine', 120, 60, at, 0.08, 0.6, 0.001); }
    }
  };
  /** Schneidbrenner am Wrack: anhaltendes Fauchen, ab und zu fällt Blech */
  const brenner = (g: number, pan: number) => {
    if (!ready('brenner', 0.55)) return;
    const v = voice(0.1 * g, pan, 1.2); if (!v) return;
    if (ton?.spiele('schweissen', v, 0.9 + Math.random() * 0.2)) return;
    hiss(v, 'bandpass', 2700, 3100, 2.2, 0, 0.8, 0.8, 0.1); hiss(v, 'highpass', 5200, 4600, 0.7, 0.05, 0.7, 0.25, 0.1);
    if (Math.random() < 0.35) { const f = 420 + Math.random() * 300; tone(v, 'triangle', f, f * 0.96, 0.4, 0.3, 0.7, 0.001); hiss(v, 'bandpass', 1100, 500, 1, 0.4, 0.12, 0.8, 0.001); }
  };
  /** Wrack geborgen: Blech kracht zusammen, Salz rieselt, heller Klang für den Gewinn */
  const geborgen = (g: number, pan: number, eigen: boolean) => {
    if (!ready('geborgen', 0.18)) return;
    const v = voice(0.1 + 0.24 * g, pan, 1.7); if (!v) return;
    if (ton?.spiele('geborgen', v, 0.94 + Math.random() * 0.12)) { if (eigen) ton.spiele('salz', v, 1, 0.35); return; }
    for (const at of [0, 0.09, 0.2]) { const f = 300 + Math.random() * 380; tone(v, 'triangle', f, f * 0.94, at, 0.3, 0.45, 0.001); hiss(v, 'bandpass', 1200, 420, 0.9, at, 0.14, 0.7, 0.001); }
    hiss(v, 'highpass', 5600, 4300, 0.6, 0.25, 0.6, 0.3, 0.08);
    if (eigen) for (let i = 0; i < 4; i++) tone(v, 'sine', 1300 + i * 260, 1500 + i * 260, 0.35 + i * 0.05, 0.18, 0.4);
  };

  // ---- Motoren: zwei Dauerschleifen (Räder, Ketten), deren Lautstärke der Bildausschnitt bestimmt
  let world: GameState | null = null, view: CameraState | null = null, seenTick = -1, timer: ReturnType<typeof setInterval> | null = null;
  let baustellen: { st: GameState; ids: Set<number> } | null = null;
  const motor: { g: GainNode; o: OscillatorNode; f: BiquadFilterNode }[] = [];
  const motoren = (c: AudioContext, out: AudioNode, buf: AudioBuffer) => {
    for (const [hz, cut] of [[62, 420], [34, 260]] as const) {
      const g = c.createGain(), f = c.createBiquadFilter(), o = c.createOscillator(), o2 = c.createOscillator(), n = c.createBufferSource(), ng = c.createGain(), trem = c.createGain(), l = c.createOscillator(), lg = c.createGain();
      g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.8;
      o.type = 'sawtooth'; o.frequency.value = hz; o2.type = 'square'; o2.frequency.value = hz * 0.502;
      n.buffer = buf; n.loop = true; n.playbackRate.value = 0.5; ng.gain.value = 0.5;
      l.frequency.value = hz / 4; lg.gain.value = 0.25; trem.gain.value = 0.7; l.connect(lg); lg.connect(trem.gain); // Zündfolge
      o.connect(f); o2.connect(f); n.connect(ng); ng.connect(f); f.connect(trem); trem.connect(g); g.connect(out);
      o.start(); o2.start(); n.start(); l.start(); motor.push({ g, o, f });
    }
    timer ??= setInterval(horchen, 200);
  };
  /** echte Motoren, sobald die Aufnahmen da sind; die künstlichen verstummen dann. Dazu Lautstärke im Bild und Tonhöhe bei wenig und viel Betrieb */
  const LAUF = { raeder: [0.13, 0.85, 0.4], ketten: [0.17, 0.85, 0.4], rotor: [0.17, 1, 0], duese: [0.17, 0.9, 0.25], propeller: [0.19, 0.95, 0.1], drohne: [0.08, 1, 0.05], feuer: [0.13, 1, 0] } as const;
  type Lauf = keyof typeof LAUF;
  const lauf: Partial<Record<Lauf, { g: GainNode; s: AudioBufferSourceNode }>> = {};
  const aufnahmen = (c: AudioContext) => {
    if (!bus || !ton || lauf.raeder) return;
    for (const n of Object.keys(LAUF) as Lauf[]) { const g = c.createGain(); g.gain.value = 0; g.connect(bus); const s = ton.schleife(n, g); if (s) lauf[n] = { g, s }; }
  };
  /** Die Musik folgt der Lage der Partie; steht die Spielzeit, rückt sie in den Hintergrund */
  let partie: { st: GameState; stimmung: Stimmung; tick: number; seit: number; naechste: number } | null = null;
  const dirigiere = (t: number) => {
    if (!ton) return;
    if (szene === 'menue' || !world) { if (partie) { partie = null; ton.musik.volk(null); } return; }
    if (partie?.st !== world) { partie = { st: world, stimmung: createStimmung(), tick: -1, seit: t, naechste: 0 }; ton.musik.volk(world.factions[ich]); }
    if (world.tick !== partie.tick) { partie.tick = world.tick; partie.seit = t; }
    ton.musik.dumpf(world.winner === null && t - partie.seit > 0.7);
    if (t >= partie.naechste) { partie.naechste = t + 0.45; ton.musik.lage(world.winner === null ? partie.stimmung.lage(world) : 'ruhe'); }
    ton.musik.takt();
  };
  const horchen = () => {
    if (!ac || ac.state !== 'running' || motor.length < 2) return;
    dirigiere(ac.currentTime); umgebung?.takt(szene === 'spiel' ? world : null, view, ac.currentTime - schuss);
    if (szene === 'spiel' && !umgebung?.bereit()) grollen();
    const viel: Record<Lauf, number> = { raeder: 0, ketten: 0, rotor: 0, duese: 0, propeller: 0, drohne: 0, feuer: 0 };
    // Steht die Spielzeit (Pause, Menü), gehen die Motoren aus
    bewegung?.takt(szene === 'spiel' ? world : null, view, !!world && world.tick !== seenTick);
    if (world && view && world.tick !== seenTick) {
      const reach = view.dist * 0.7;
      if (baustellen && baustellen.st !== world) baustellen = null;
      const erste = !baustellen; baustellen ??= { st: world, ids: new Set() };
      for (const e of world.entities.values()) {
        if (e.isBuilding && e.progress < 1 && !baustellen.ids.has(e.id)) {
          baustellen.ids.add(e.id);
          const dx = e.x - view.x, k = 1 - Math.hypot(dx, e.z - view.z) / reach;
          if (!erste && k > 0 && world.fog[tileIndex(world.map, e.x, e.z)] === 2) spatenstich(k, Math.min(Math.max(dx / view.dist, -0.8), 0.8));
        }
        if (e.isBuilding ? !e.jammed : (trupp(e.kind) && e.state !== 'salvage') || (e.side === gegner && e.hidden)) continue;
        const dx = e.x - view.x, dz = e.z - view.z, d2 = dx * dx + dz * dz; if (d2 > reach * reach || world.fog[tileIndex(world.map, e.x, e.z)] !== 2) continue;
        if (e.isBuilding) { knistern(1 - d2 / (reach * reach), Math.min(Math.max(dx / view.dist, -0.8), 0.8)); continue; }
        const nahe = 1 - d2 / (reach * reach), steht = Math.abs(e.x - e.px) + Math.abs(e.z - e.pz) < 0.02;
        if (trupp(e.kind)) { if (steht) brenner(nahe, Math.min(Math.max(dx / view.dist, -0.8), 0.8)); continue; }
        if (steht && e.kind === 'bauwagen' && e.state === 'build') baustelle(nahe, Math.min(Math.max(dx / view.dist, -0.8), 0.8));
        const k = nahe * (steht ? (e.state === 'build' ? 0.7 : 0.18) : 1);
        const l = MOTOR[e.kind];
        if (l === 'duese' || l === 'propeller') { if (e.alt) viel[l] += nahe * 1.4; continue; } // auf dem Stellplatz ist Ruhe
        if (l === 'drohne') surren(nahe, Math.min(Math.max(dx / view.dist, -0.8), 0.8));
        viel[l ?? 'ketten'] += l === 'rotor' || l === 'drohne' ? nahe : k * (SCHWER[e.kind] ?? 1);
      }
      // nur das lauteste Feuer im Bild ist zu hören
      let heiss = 0, seite = 0;
      for (const f of world.fires) { const dx = f.x - view.x, k = 1 - Math.hypot(dx, f.z - view.z) / reach; if (k > heiss && world.fog[tileIndex(world.map, f.x, f.z)] === 2) { heiss = k; seite = dx / view.dist; } }
      viel.feuer = heiss * 2; if (heiss > 0) lodern(heiss, Math.min(Math.max(seite, -0.8), 0.8));
      seenTick = world.tick;
    }
    const nah = view ? Math.min(1.25 - view.dist / 100, 1) : 0;
    const t = ac.currentTime;
    for (const n of Object.keys(LAUF) as Lauf[]) {
      const l = lauf[n], [laut, tief, hub] = LAUF[n], k = 1 - Math.exp(-viel[n] * 0.6); if (!l) continue;
      // Flugzeuge hört man auch von weit oben noch
      l.g.gain.setTargetAtTime(k * laut * (n === 'raeder' || n === 'ketten' || n === 'feuer' ? nah : Math.max(nah, 0.15)), t, n === 'duese' ? 0.35 : 0.25);
      l.s.playbackRate.setTargetAtTime(tief + k * hub, t, 0.4);
    }
    [viel.raeder, viel.ketten].forEach((x, i) => { const m = motor[i]!, k = lauf.raeder ? 0 : 1 - Math.exp(-x * 0.55);
      m.g.gain.setTargetAtTime(k * nah * (i ? 0.036 : 0.024), t, 0.25); m.o.detune.setTargetAtTime(k * 260 - 100, t, 0.4); });
  };
  const boom = (size: number, g: number, pan: number) => {
    if (!ready('b' + (size > 1 ? 1 : 0), size > 1 ? 0.12 : 0.07)) return;
    const dur = 0.45 + size * 0.55, echt = !!ton?.geladen(), v = voice(g * Math.min(0.42 + size * 0.24, 0.95) * (!echt ? 1 : size > 1.5 ? 1 : size > 1 ? 0.8 : 1.45), pan, echt ? (size > 1.5 ? 5.8 : size > 1 ? 2.1 : 1) : dur + 0.3); if (!v) return;
    const j = 0.9 + Math.random() * 0.2;
    if (echt && ton) {
      const n: Effekt = size > 1.5 ? 'einsturz' : size > 1 ? (['explosion1', 'explosion2', 'explosion3'] as const)[Math.floor(Math.random() * 3)]! : Math.random() < 0.5 ? 'knall1' : 'knall2';
      ton.spiele(n, v, j * (size > 0.8 ? 0.95 : 1.15)); if (size > 1.5) ton.spiele('explosion1', v, 0.85 * j);
      return;
    }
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
  /** Signal der Leitstelle; false, solange die Aufnahme fehlt */
  const signal = (n: Effekt, gain: number, rate = 1): boolean => { if (!ton?.geladen()) return false; const v = voice(gain, 0, dauer(n) / rate); if (v) ton.spiele(n, v, rate); return true; };
  const bells = (notes: number[], step: number, gain: number, wave: Wave = 'triangle', ring = 0.5) => {
    const v = voice(gain, 0, notes.length * step + ring + 0.2); if (!v) return;
    notes.forEach((f, i) => { tone(v, wave, f, f * 0.998, i * step, ring, 0.6, 0.008); tone(v, 'sine', f * 2.76, f * 2.7, i * step, ring * 0.35, 0.12); });
  };

  /** Ereignisse der Landschaft: Wetter zieht auf oder ab, Rohstoffpunkt wechselt den Besitzer, Haus wird zerschossen */
  type Ereignis = { type: 'wetter'; art: string; auf: boolean } | { type: 'punkt'; art: string; side: 0 | 1; vorher: 0 | 1 | null; x: number; z: number } | { type: 'ruine'; x: number; z: number };
  const KLANG: Record<string, number[]> = { wasser: [659, 880, 988], kohle: [294, 392, 494], erz: [330, 440, 659], fracht: [440, 554, 740] };
  const landschaft = (e: Ereignis, nah: (x: number, z: number) => [number, number] | null): boolean => {
    if (e.type === 'wetter') {
      if (e.auf && ready('wetter', 5)) { if (e.art !== 'nebel') umgebung?.ruf('boe', 0.45); horn(e.art === 'nebel' ? 82 : 65, 3, 0.13); }
      return true;
    }
    if (e.type === 'punkt') {
      const k = KLANG[e.art] ?? KLANG.fracht!;
      if (e.side === ich) { if (ready('punkt', 0.6)) { bells(k, 0.11, 0.26, 'triangle', 0.8); const v = voice(0.2, 0, 0.6); if (v) { tone(v, 'sine', 120, 52, 0, 0.25, 1, 0.002); hiss(v, 'bandpass', 900, 400, 1, 0, 0.12, 0.6, 0.002); } } }
      else if (e.vorher === ich && ready('punktweg', 0.6)) bells([...k].reverse(), 0.17, 0.28, 'triangle', 0.7);
      return true;
    }
    if (e.type === 'ruine') { const n = nah(e.x, e.z); if (n) boom(2, n[0], n[1]); return true; }
    return false;
  };

  const safe = (fn: () => void) => { try { fn(); } catch { /* Ton darf das Spiel nie anhalten */ } };

  return {
    unlock() {
      safe(() => {
        if (!ac && !failed) build();
        if (ac && ac.state !== 'running') void ac.resume().catch(() => undefined);
        ton?.wecken();
      });
    },
    setVolume(v) {
      vol = Math.min(Math.max(v, 0), 1);
      safe(() => { if (ac && master) master.gain.setTargetAtTime(vol * vol, ac.currentTime, 0.04); });
    },
    setMusic(v) { musikLaut = Math.min(Math.max(v, 0), 1); safe(() => ton?.setMusik(musikLaut)); },
    setVoice(v) { stimme = Math.min(Math.max(v, 0), 1); safe(() => { stimmen(); if (!stimme) ton?.geschichte.still(); }); },
    story(paket) { if (stimme > 0) safe(() => ton?.geschichte.lade(paket)); },
    tell(sprecher, text, o = {}) {
      let sek = 0;
      safe(() => {
        ton?.geschichte.still();
        if (ton && stimme > 0) sek = ton.geschichte.sprich(zeilenId(sprecher, text), o.nachFunk ? ton.funkt : o.warte ?? 0, o.fertig);
      });
      return sek;
    },
    hush() { safe(() => { ton?.geschichte.still(); ton?.geschichte.halt(false); }); },
    halt(an) { safe(() => ton?.geschichte.halt(an)); },
    scene(s) { szene = s; world = null; view = null; safe(() => { ton?.menue(s === 'menue'); if (ac) dirigiere(ac.currentTime); }); },
    say(what, kind, faction) {
      safe(() => ton?.volk(faction));
      safe(() => { if (what === 'wahl') griff(kind); if (ready('spruch', 0.5)) ton?.sage(ton.kennt(`${kind}_${what}`) ? `${kind}_${what}` : `${kind}_los`); });
    },
    handleEvents(events: GameEvent[], state: GameState, cam: CameraState) {
      world = state; view = cam;
      if (!ac || ac.state !== 'running') return;
      safe(() => {
        ton?.volk(state.factions[ich]);
        if (partie?.st === state) partie.stimmung.hoere(events, state);
        bewegung?.hoere(events, state, cam);
        let g = 0, pan = 0;
        /** Lautstärke nach Entfernung zur Kamera; im Nebel bleibt es still */
        const at = (x: number, z: number, fog = true): boolean => {
          if (fog && state.fog[tileIndex(state.map, x, z)] !== 2) return false;
          const dx = x - cam.x, r = Math.hypot(dx, z - cam.z) / (cam.dist * 0.55);
          g = (1 / (1 + r * r)) * Math.min(1.25 - cam.dist / 170, 1.1); pan = Math.min(Math.max(dx / cam.dist, -0.8), 0.8);
          return g > 0.03;
        };
        for (const e of events) {
          if (landschaft(e as unknown as Ereignis, (x, z) => (at(x, z) ? [g, pan] : null))) continue;
          switch (e.type) {
            case 'shot': if (at(e.x, e.z)) { schuss = ac!.currentTime; shot(e.kind, g, pan); nachher(e.kind, g, pan); }
              if (e.kind in KUGEL && at(e.tx, e.tz)) { const t = state.entities.get(e.to); treffer(!!t && !trupp(t.kind), Math.hypot(e.tx - e.x, e.tz - e.z) / 90, g, pan); }
              break;
            case 'hit': if (e.splash > 0 && at(e.x, e.z)) { boom(e.splash > 3 ? 1.1 : e.splash >= 3 ? 0.9 : 0.4, g * 0.8, pan); prasseln(g, pan); } break;
            case 'death':
              if (e.side === ich && !isUnitKind(e.kind) && ready('verlust', 5)) ton?.sage('lage_verloren', true);
              if (!at(e.x, e.z)) break;
              if (trupp(e.kind)) { if (ready('fall', 0.15)) { const v = voice(0.18 * g, pan, 0.6); if (v && !ton?.spiele('fall', v, 0.92 + Math.random() * 0.16, 0.08)) { hiss(v, 'lowpass', 600, 120, 0.6, 0.18, 0.18, 0.9); tone(v, 'sine', 95, 45, 0.18, 0.14, 0.6); } } }
              else boom(e.kind in BIG ? 2.2 : 1.1, g, pan);
              break;
            case 'salvage': { const nah = at(e.x, e.z); if (nah || e.side === ich) geborgen(nah ? g : 0, nah ? pan : 0, e.side === ich); break; }
            case 'repair': if (at(e.tx, e.tz)) werkstatt(g, pan); break;
            case 'power': {
              // eigene Fähigkeiten hört man immer, Trommelfeuer warnt auch vor fremdem
              const nah = at(e.x, e.z), laut = e.side === ich || e.power === 'trommelfeuer' || isSuper(e.power);
              if (nah || laut) macht(e.power, nah ? g : 0, nah ? pan : 0, laut); break;
            }
            case 'countdown': if (e.left ? e.side === gegner : true) sirene(e.left === 0 && e.side === ich); break;
            case 'collapse': { const nah = at(e.x, e.z); boom(2.4, nah ? Math.max(g, 0.5) : 0.3, nah ? pan : 0); break; }
            case 'drone': if (e.shot && at(e.x, e.z) && ready('drohne', 0.12)) boom(0.35, g * 0.6, pan); break;
            case 'radio': funk(); break;
            case 'objective':
              if (e.status === 'erfuellt') { if (ready('ziel', 0.4) && !signal('ziel', 0.36)) bells([523, 659, 784, 1047], 0.1, 0.26, 'triangle', 0.7); }
              else if (e.status === 'gescheitert') { if (ready('ziel', 0.4) && !signal('gescheitert', 0.28)) bells([392, 330, 247], 0.2, 0.28, 'triangle', 0.8); }
              else if (ready('zielneu', 0.6)) bells([659, 659], 0.13, 0.15, 'sine', 0.25);
              break;
            case 'built': if (e.side === ich) { if (ready('fertig', 3)) ton?.sage('lage_fertig'); const b = state.entities.get(e.id); if (b && ready('built', 0.3)) { at(b.x, b.z); if (signal('fertig', 0.3 + 0.16 * g)) break; bells([392, 523, 784], 0.09, 0.22 + 0.12 * g); const v = voice(0.2, 0, 0.4); if (v) hiss(v, 'lowpass', 900, 120, 0.7, 0, 0.3, 0.9); } } break;
            case 'trained': { const u = state.entities.get(e.id); if (u && !trupp(e.kind) && UNITS[e.kind].armor !== 'luft' && at(u.x, u.z)) rolltor(g, pan); } if (e.side === ich && ready('neu', 14)) ton?.sage('lage_einheit'); if (e.side === ich && ready('trained', 0.25) && !signal('einheit', 0.36)) bells([587, 880], 0.08, 0.2, 'triangle', 0.28); break;
            case 'deposit': if (e.side === ich && ready('dep', ton?.geladen() ? 0.35 : 0.12)) { at(e.x, e.z, false); const v = voice(0.05 + 0.13 * g, pan, 1.3); if (v && !ton?.spiele('salz', v, 1 + Math.random() * 0.1)) for (let i = 0; i < 4; i++) tone(v, 'sine', 1300 + i * 260 + Math.random() * 90, 1500 + i * 260, i * 0.045, 0.16, 0.5); } break;
            case 'underAttack': if (e.side === ich && ready('alarm', 6)) {
              if (ready('hilfe', 20)) {
                // Wer getroffen wird, meldet sich selbst; sonst warnt die Leitstelle
                let heim = false, opfer = ''; for (const b of state.entities.values()) { if (b.side !== ich) continue; const d = Math.hypot(b.x - e.x, b.z - e.z); if (b.isBuilding && d < 22) heim = true; if (!b.isBuilding && d < 0.5) opfer = `${b.kind}_beschuss`; }
                ton?.sage(!heim && ton.kennt(opfer) ? opfer : heim ? 'lage_basis' : 'lage_angriff', true);
              }
              if (signal('alarm', 0.13)) break;
              const v = voice(0.2, 0, 1); if (v) for (let i = 0; i < 4; i++) tone(v, 'square', i % 2 ? 440 : 587, i % 2 ? 436 : 583, i * 0.16, 0.15, 0.4, 0.01); } break;
            case 'gekapert': if (e.side === ich && !signal('erobert', 0.4, 1.1)) bells([392, 587], 0.1, 0.2); if (at(e.x, e.z)) werkstatt(g, pan); if (e.side === ich) ton?.sage('pioniere_erobern'); break;
            case 'befoerdert': if (e.side === ich && !signal('forschung', 0.32)) bells([392, 523, 659, 784], 0.1, 0.24); break;
            case 'vorteil': if (e.side === ich && !signal('fertig', 0.3)) bells([523, 784], 0.09, 0.2); break;
            case 'lahm': if (at(e.x, e.z) && ready('lahm', 0.3)) { const v = voice(0.2 * g, pan, 0.7); if (v) { hiss(v, 'bandpass', 2400, 700, 2.2, 0, 0.35, 0.8, 0.002); tone(v, 'sawtooth', 190, 38, 0.04, 0.55, 0.5, 0.004); } } break;
            case 'raub': if (e.side === ich && !signal('bergung', 0.3)) bells([784, 988, 1175], 0.07, 0.18); break;
            case 'entgleist': if (at(e.x, e.z)) { boom(2, g, pan); prasseln(g, pan); } break;
            case 'geraeumt': if (at(e.x, e.z)) { boom(0.5, g * 0.8, pan); prasseln(g, pan); } break;
            case 'captured': if (e.side === ich && !signal('erobert', 0.46)) bells([392, 587, 784], 0.1, 0.24); ton?.sage(e.side === ich ? 'lage_erobert' : 'lage_weg', true); break;
            case 'researched': if (e.side === ich) { if (!signal('forschung', 0.2)) bells([523, 659, 784], 0.09, 0.2); ton?.sage('lage_forschung'); } break;
            case 'gameOver':
              ton?.sage(e.winner === ich ? 'lage_sieg' : 'lage_niederlage', true);
              if (ton && musikLaut > 0 && partie) { ton.musik.schluss(e.winner === ich); break; }
              if (e.winner === ich) { bells([392, 494, 587, 784, 988], 0.17, 0.36, 'triangle', 1.3); horn(98, 2.6, 0.22); }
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
        else if (kind === 'tab') tone(v, 'triangle', 940, 880, 0, 0.035, 0.4);
        else if (kind === 'open') { hiss(v, 'bandpass', 900, 2600, 0.8, 0, 0.09, 0.28); tone(v, 'sine', 420, 630, 0.01, 0.08, 0.38); }
        else if (kind === 'close') { hiss(v, 'bandpass', 2400, 800, 0.8, 0, 0.08, 0.24); tone(v, 'sine', 600, 400, 0, 0.08, 0.36); }
        else if (kind === 'start') { tone(v, 'sine', 110, 62, 0, 0.22, 0.8); tone(v, 'triangle', 392, 394, 0.02, 0.16, 0.4); tone(v, 'triangle', 587, 590, 0.1, 0.24, 0.4); }
        else if (kind === 'queue') { hiss(v, 'highpass', 2600, 4200, 0.7, 0, 0.025, 0.4); tone(v, 'triangle', 300, 220, 0, 0.05, 0.6); tone(v, 'triangle', 520, 516, 0.05, 0.07, 0.38); }
        else if (kind === 'select') { tone(v, 'sine', 620, 760, 0, 0.09, 0.6); }
        else if (kind === 'order') { tone(v, 'triangle', 440, 445, 0, 0.07, 0.6); tone(v, 'triangle', 660, 668, 0.06, 0.1, 0.55); }
        else if (kind === 'error') { tone(v, 'square', 185, 150, 0, 0.12, 0.35); tone(v, 'square', 150, 120, 0.12, 0.16, 0.35); }
        else { tone(v, 'sine', 150, 55, 0, 0.2, 1); hiss(v, 'lowpass', 1400, 200, 0.7, 0, 0.14, 0.7); tone(v, 'triangle', 980, 940, 0.05, 0.16, 0.25); }
      });
    },
  };
}

const BIG = { bastion: 1, kommando: 1, kraftwerk: 1, salzwerk: 1, kaserne: 1, fabrik: 1, turm: 1, flakturm: 1, lage: 1, flugplatz: 1, bunker: 1, stollen: 1, mast: 1, blockwerk: 1, grubenkopf: 1, schwarmhof: 1 };
