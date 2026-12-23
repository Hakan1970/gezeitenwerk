import LISTE from './ton/geschichte/geschichte.json';

/** Ein Paket je Mission und eines für den Erzähler, siehe tools/ton/geschichte_schneiden.py */
const PAKETE = import.meta.glob('./ton/geschichte/*.bin', { query: '?url', import: 'default', eager: true }) as Record<string, string>;
/** je Zeile [Beginn, Länge in Byte, Dauer in Sekunden] */
const ZEILEN = LISTE as unknown as Record<string, Record<string, [number, number, number]>>;
/** laufende Mission und Erzähler; mehr muss nicht im Speicher liegen */
const BEHALTEN = 2;

export interface Geschichte {
  /** Paket schon einmal holen */
  lade(paket: string): void;
  /** Zeile sprechen, eine laufende bricht ab. Liefert die Dauer mit Wartezeit, 0 ohne Aufnahme. fertig kommt nur, wenn sie bis zum Ende lief. */
  sprich(id: string, warte: number, fertig?: () => void): number;
  still(): void;
  /** anhalten und an derselben Stelle weitersprechen */
  halt(an: boolean): void;
  readonly spricht: boolean;
}

/** Gesprochene Geschichte. dauer meldet, wie lange ab jetzt jemand redet (0 = Schluss), damit die Musik ausweicht. */
export function createGeschichte(c: AudioContext, ziel: AudioNode, dauer: (sek: number) => void): Geschichte {
  const da = new Map<string, Promise<ArrayBuffer>>();
  const hole = (paket: string): Promise<ArrayBuffer> => {
    const alt = da.get(paket); if (alt) { da.delete(paket); da.set(paket, alt); return alt; }
    const p = fetch(PAKETE[`./ton/geschichte/${paket}.bin`]!).then(r => { if (!r.ok) throw new Error(`${r.status} ${paket}`); return r.arrayBuffer(); });
    da.set(paket, p);
    p.catch(() => da.delete(paket)); // beim nächsten Satz neu versuchen
    for (const k of da.keys()) { if (da.size <= BEHALTEN) break; da.delete(k); }
    return p;
  };
  /** b fehlt, solange geladen wird; ab = Beginn im Takt der Uhr, pos = schon gesprochen */
  let jetzt: { b?: AudioBuffer; s?: AudioBufferSourceNode; ab: number; pos: number; fertig?: () => void } | null = null;
  let pause = false;
  const ruht = () => pause || document.hidden;

  function los(): void {
    const j = jetzt; if (!j?.b || j.s || ruht()) return;
    const s = c.createBufferSource(), t = Math.max(c.currentTime, j.ab);
    s.buffer = j.b; s.connect(ziel); s.start(t, j.pos); j.s = s; j.ab = t;
    dauer(t - c.currentTime + j.b.duration - j.pos);
    s.onended = () => { if (jetzt !== j || j.s !== s) return; jetzt = null; j.fertig?.(); };
  }
  function anhalten(): void {
    const j = jetzt; if (!j?.s || !ruht()) return;
    const s = j.s; j.s = undefined; j.pos += Math.max(c.currentTime - j.ab, 0); j.ab = 0;
    if (j.pos >= j.b!.duration) j.pos = Math.max(j.b!.duration - 0.05, 0);
    s.stop(); dauer(0);
  }
  function still(): void { const j = jetzt; jetzt = null; if (j?.s) { j.s.stop(); dauer(0); } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) anhalten(); else los(); });

  return {
    lade(paket) { if (paket in ZEILEN) hole(paket).catch(() => { /* der Text steht ja da */ }); },
    sprich(id, warte, fertig) {
      still();
      const paket = Object.keys(ZEILEN).find(p => id in ZEILEN[p]!); if (!paket) return 0;
      const [von, lang, sek] = ZEILEN[paket]![id]!, j: NonNullable<typeof jetzt> = { ab: c.currentTime + warte, pos: 0, fertig };
      jetzt = j;
      hole(paket).then(b => new Promise<AudioBuffer>((ok, no) => { if (jetzt === j) void c.decodeAudioData(b.slice(von, von + lang), ok, no); }))
        .then(b => { if (jetzt === j) { j.b = b; los(); } })
        .catch(e => { console.warn('Stimme nicht geladen', e); if (jetzt === j) jetzt = null; });
      return warte + sek;
    },
    still,
    halt(an) { pause = an; if (an) anhalten(); else los(); },
    get spricht() { return !!jetzt; },
  };
}
