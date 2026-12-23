import type { FactionId } from '../shared/types';
import type { Lage } from './stimmung';

/** Name eines Teils, z. B. kampf2; takt = Sekunden je Takt, takte = Länge */
type Verzeichnis = Record<string, { takt: number; takte: number }>;
const VERZEICHNIS = import.meta.glob<Verzeichnis>('./ton/musik/*.json', { eager: true, import: 'default' });
const DATEIEN = import.meta.glob<string>('./ton/musik/*.mp3', { eager: true, query: '?url', import: 'default' });
const teile = (v: FactionId): Verzeichnis => VERZEICHNIS[`./ton/musik/${v}.json`] ?? {};

/** Die Dateien beginnen mit einem Knack; so viele Sekunden dahinter liegt der erste Schlag (VORLAUF in tools/ton/musik/schneiden.py) */
const VORLAUF = 0.15;
/** Abtastrate der Dateien; so entpackt brauchen 40 Sekunden rund 10 MB */
const RATE = 32000;
const WUCHT: Record<Lage, number> = { ruhe: 0, spannung: 1, kampf: 2, krise: 3, triumph: 3 };

export interface Musik {
  /** Volk des Spielers; ein neuer Aufruf beginnt von vorn, null hört auf */
  volk(v: FactionId | null): void;
  lage(l: Lage): void;
  /** Schlussstück; danach geht es ruhig weiter */
  schluss(sieg: boolean): void;
  setLaut(v: number): void;
  /** Pause: dumpf und leise im Hintergrund */
  dumpf(an: boolean): void;
  /** unter einem Funkspruch kurz zurücktreten */
  weiche(sekunden: number, tiefe?: number): void;
  /** mehrmals je Sekunde aufrufen */
  takt(): void;
  /** für Tests: was gerade läuft */
  readonly laeuft: string | null;
}

/** Wählt den nächsten Teil einer Lage: reihum gemischt, nie zweimal derselbe hintereinander */
export function mischer(namen: string[], zufall: () => number = Math.random): () => string {
  let rest: string[] = [], letzter = '';
  return () => {
    if (!rest.length) {
      rest = [...namen];
      for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(zufall() * (i + 1)); [rest[i], rest[j]] = [rest[j]!, rest[i]!]; }
      if (rest.length > 1 && rest[0] === letzter) rest.push(rest.shift()!);
    }
    return letzter = rest.shift()!;
  };
}

/** Erste Taktgrenze ab frühestens; vor dem Beginn des Teils ist das sein Beginn. raster = nur jeder n-te Takt. */
export function taktgrenze(start: number, takt: number, takte: number, frueh: number, raster = 1): number {
  const n = Math.ceil(Math.max(frueh - start, 0) / (takt * raster) - 1e-6) * raster;
  return start + Math.min(n, takte) * takt;
}

interface Stimme { name: string; lage: Lage | 'schluss'; start: number; takt: number; takte: number; s: AudioBufferSourceNode; g: GainNode }

/**
 * Musik der Partie. Jedes Volk hat je Lage mehrere Teile, die auf dem Takt aneinander anschließen; der Hall des alten
 * klingt in den neuen hinein. Geladen wird nur das eigene Volk und immer nur, was als Nächstes gebraucht werden kann.
 */
export function createMusik(c: AudioContext, ziel: AudioNode): Musik {
  const filter = c.createBiquadFilter(), pegel = c.createGain(), platz = c.createGain();
  filter.type = 'lowpass'; filter.frequency.value = 16000; filter.Q.value = 0.4; pegel.gain.value = 0;
  filter.connect(platz); platz.connect(pegel); pegel.connect(ziel);

  let wer: FactionId | null = null, wunsch: Lage = 'ruhe', laut = 0, gedaempft = false, lauf: Stimme | null = null;
  /** zählt bei jedem Neubeginn hoch; was dann noch lädt, wird verworfen */
  let runde = 0, wartet = '';
  let zieh = {} as Record<Lage, () => string>, dran = {} as Record<Lage, string>;
  const roh = new Map<string, Promise<ArrayBuffer>>();
  /** entpackte Teile, die gleich drankommen; höchstens zwei, wegen des Speichers */
  const fertig = new Map<string, Promise<Entpackt>>();
  interface Entpackt { b: AudioBuffer; ab: number }

  const hole = (name: string): Promise<ArrayBuffer> => {
    const key = `${wer}-${name}`; let p = roh.get(key);
    if (!p) {
      const url = DATEIEN[`./ton/musik/${key}.mp3`];
      p = url ? fetch(url).then(r => { if (!r.ok) throw new Error(`${r.status} ${key}`); return r.arrayBuffer(); }) : Promise.reject(new Error(`fehlt: ${key}`));
      p.catch(() => { roh.delete(key); }); roh.set(key, p);
    }
    return p;
  };
  const entpacke = async (name: string): Promise<Entpackt> => {
    const daten = (await hole(name)).slice(0); // decodeAudioData leert den Puffer
    let kontext: BaseAudioContext = c;
    try { kontext = new OfflineAudioContext(2, 1, RATE); } catch { /* sehr alte Browser können nur ihre eigene Rate */ }
    const b = await new Promise<AudioBuffer>((ok, no) => { void kontext.decodeAudioData(daten, ok, no); });
    // Startmarke suchen: Browser setzen unterschiedlich viel Stille davor
    const d = b.getChannelData(0), n = Math.min(d.length, Math.floor(b.sampleRate * 0.14)); let i = 0;
    for (let k = 1; k < n; k++) if (Math.abs(d[k]!) > Math.abs(d[i]!)) i = k;
    return { b, ab: i / b.sampleRate + VORLAUF };
  };
  const bereite = (name: string): Promise<Entpackt> => {
    let p = fertig.get(name);
    if (!p) {
      p = entpacke(name); p.catch(() => { fertig.delete(name); }); fertig.set(name, p);
      for (const k of fertig.keys()) { if (fertig.size <= 2) break; if (k !== name && k !== wartet) fertig.delete(k); }
    }
    return p;
  };

  const spiele = (name: string, lage: Stimme['lage'], e: Entpackt, start: number, versatz = 0): Stimme => {
    const t = teile(wer!)[name]!, s = c.createBufferSource(), g = c.createGain();
    s.buffer = e.b; s.connect(g); g.connect(filter); s.start(start, e.ab + versatz);
    s.onended = () => g.disconnect();
    fertig.delete(name);
    return { name, lage, start, takt: t.takt, takte: t.takte, s, g };
  };
  const blendeAus = (x: Stimme, ab: number, sek: number) => {
    x.g.gain.cancelScheduledValues(ab); x.g.gain.setValueAtTime(1, ab); x.g.gain.linearRampToValueAtTime(0, ab + sek);
    try { x.s.stop(ab + sek + 0.05); } catch { /* schon zu Ende */ }
  };
  const still = (sek: number) => { runde++; wartet = ''; if (lauf) blendeAus(lauf, c.currentTime, sek); lauf = null; };

  /** Teil laden und dann an der passenden Stelle einsetzen */
  const setze = (lage: Lage) => {
    const name = dran[lage], r = runde; if (!name) return;
    wartet = name;
    bereite(name).then(async e => {
      if (r !== runde || wartet !== name) return;
      const jetzt = c.currentTime, alt = lauf;
      if (!alt) { lauf = spiele(name, lage, e, jetzt + 0.08); }
      else {
        const ende = alt.start + alt.takte * alt.takt, hoch = alt.lage !== 'schluss' && WUCHT[lage] > WUCHT[alt.lage];
        if (alt.lage === lage || alt.lage === 'schluss') lauf = spiele(name, lage, e, Math.max(ende, jetzt + 0.05));
        else {
          let t = taktgrenze(alt.start, alt.takt, alt.takte, jetzt + 0.2, hoch ? 1 : 4);
          const an = teile(wer!)['auftakt'];
          if (hoch && WUCHT[lage] >= 2 && WUCHT[alt.lage as Lage] < 2 && an) {
            // Anlauf: ein Takt Wirbel, der genau auf den Einsatz zuläuft; notfalls steigt er mittendrin ein
            const a = await bereite('auftakt').catch(() => null);
            if (r !== runde || wartet !== name) return;
            t = taktgrenze(alt.start, alt.takt, alt.takte, c.currentTime + 0.5);
            if (a) { const v = Math.max(c.currentTime + 0.05, t - an.takt), x = spiele('auftakt', lage, a, v, v - (t - an.takt)); x.g.gain.setValueAtTime(0, v); x.g.gain.linearRampToValueAtTime(1, v + 0.08); }
          }
          t = Math.max(t, c.currentTime + 0.03);
          if (t < ende - 0.01) blendeAus(alt, t, hoch ? 0.12 : 0.9); // kurz, sonst spielen zwei Orchester gegeneinander
          lauf = spiele(name, lage, e, t);
          if (!hoch) { lauf.g.gain.setValueAtTime(0.35, t); lauf.g.gain.linearRampToValueAtTime(1, t + 0.9); }
        }
      }
      wartet = ''; dran[lage] = zieh[lage](); void vorladen(r);
    }).catch(err => { if (r === runde && wartet === name) { wartet = ''; dran[lage] = zieh[lage](); pauseBis = c.currentTime + 5; console.warn('Musik nicht geladen', err); } });
  };
  /** nach einem Fehler nicht sofort wieder versuchen */
  let pauseBis = 0;
  /** nacheinander holen, was als Nächstes kommen kann; die nächsthöhere Lage liegt schon entpackt bereit */
  const vorladen = async (r: number) => {
    try {
      for (const n of ['auftakt', dran.kampf, dran.spannung, dran.krise, dran.ruhe, dran.triumph]) { await hole(n); if (r !== runde) return; }
      if (wunsch === 'spannung') { await bereite('auftakt'); if (r === runde) await bereite(dran.kampf); }
    } catch { /* wird bei Bedarf noch einmal versucht */ }
  };

  return {
    get laeuft() { return lauf?.name ?? null; },
    volk(v) {
      still(1.2); fertig.clear(); wunsch = 'ruhe'; pauseBis = 0;
      if (v !== wer) roh.clear();
      wer = v; if (!v) return;
      const namen = Object.keys(teile(v)); zieh = {} as typeof zieh; dran = {} as typeof dran;
      for (const l of Object.keys(WUCHT) as Lage[]) { zieh[l] = mischer(namen.filter(n => n.replace(/\d+$/, '') === l)); dran[l] = zieh[l](); }
    },
    lage(l) { wunsch = l; },
    schluss(sieg) {
      if (!wer || laut <= 0) return;
      const name = sieg ? 'sieg' : 'niederlage'; still(0.9); wunsch = 'ruhe'; const r = runde; wartet = name;
      bereite(name).then(e => { if (r !== runde) return; wartet = ''; lauf = spiele(name, 'schluss', e, c.currentTime + 0.1); })
        .catch(() => { if (r === runde) wartet = ''; });
    },
    setLaut(v) { laut = v; pegel.gain.setTargetAtTime(v * v, c.currentTime, 0.08); if (v <= 0) still(0.2); },
    dumpf(an) {
      if (an === gedaempft) return; gedaempft = an; const t = c.currentTime;
      filter.frequency.setTargetAtTime(an ? 520 : 16000, t, 0.18); filter.Q.setTargetAtTime(an ? 0.1 : 0.4, t, 0.2);
    },
    weiche(sek, tiefe = 0.6) { const g = platz.gain, t = c.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(tiefe, t, 0.06); g.setTargetAtTime(1, t + sek, 0.35); },
    takt() {
      if (!wer || laut <= 0 || c.state !== 'running') return;
      if (document.hidden) { if (lauf || wartet) still(0.3); return; }
      const t = c.currentTime; if (t < pauseBis) return;
      const ende = lauf ? lauf.start + lauf.takte * lauf.takt : 0;
      if (lauf && lauf.lage !== 'schluss' && lauf.lage !== wunsch) {
        if (wartet !== dran[wunsch]) { runde++; setze(wunsch); } // auch wenn gerade etwas anderes geladen wird: die neue Lage geht vor
      } else if (wartet && lauf && lauf.lage !== 'schluss' && !wartet.startsWith(wunsch)) {
        runde++; wartet = ''; // die Lage ist zurückgesprungen, bevor der Wechsel kam
      } else if (!wartet) {
        if (!lauf) setze(wunsch);
        else if (ende - t < 4 && lauf.start <= t) setze(wunsch);
      }
    },
  };
}
