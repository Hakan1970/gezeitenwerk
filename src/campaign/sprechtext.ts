import type { SpeakerId } from '../shared/types';
import { EPILOG } from './epilog';
import { ALLE, MISSIONS } from './missions';

export type Sprecher = SpeakerId | 'erzaehler';
/** funk: klingt nach Funkgerät; sonst stehen die Leute nebeneinander */
export interface Sprechzeile { paket: string; id: string; wo: 'briefing' | 'szene' | 'funk' | 'debriefing' | 'erzaehler'; sprecher: Sprecher; text: string; falsch: boolean; /** Zwischensequenz: so lange ist Zeit, in Sekunden */ platz?: number }

/** Kennung einer Zeile: Sprecher und Text (FNV-1a). Ändert sich der Text, passt die alte Aufnahme nicht mehr und bleibt still. */
export function zeilenId(sprecher: Sprecher, text: string): string {
  let h = 0x811c9dc5;
  for (const c of `${sprecher}|${text}`) h = Math.imul(h ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return h.toString(36);
}

/** liest Einleitungen und Ausgänge der Kampagnen und bei den Kommandanten den Anfang jedes Briefings */
export const ERZAEHLER = 'erzaehler';

/** Alles, was in der Geschichte gesprochen wird. Ein Paket je Mission, dazu eines für die Einleitungen und Ausgänge. */
export function sprechtexte(): Sprechzeile[] {
  const out: Sprechzeile[] = [];
  const dazu = (z: Omit<Sprechzeile, 'id'>) => out.push({ ...z, id: zeilenId(z.sprecher, z.text) });
  for (const c of ALLE) for (const text of [c.intro, c.outro]) dazu({ paket: ERZAEHLER, wo: 'erzaehler', sprecher: ERZAEHLER, text, falsch: false });
  for (const m of [...MISSIONS, EPILOG]) {
    if (m.erzaehler) dazu({ paket: m.id, wo: 'erzaehler', sprecher: ERZAEHLER, text: m.erzaehler, falsch: false });
    for (const z of m.briefing) dazu({ paket: m.id, wo: 'briefing', sprecher: z.speaker, text: z.text, falsch: false });
    for (const s of m.szenen ?? []) {
      const ende = s.bilder.reduce((n, b) => n + b.dauer, 0);
      s.zeilen.forEach((z, i) => dazu({ paket: m.id, wo: 'szene', sprecher: z.speaker, text: z.text, falsch: !!z.falsch, platz: +((s.zeilen[i + 1]?.ab ?? ende) - z.ab).toFixed(2) }));
    }
    for (const t of m.triggers) for (const a of t.actions) if (a.type === 'radio') dazu({ paket: m.id, wo: 'funk', sprecher: a.speaker, text: a.text, falsch: !!a.falsch });
    for (const z of m.debriefing) dazu({ paket: m.id, wo: 'debriefing', sprecher: z.speaker, text: z.text, falsch: false });
  }
  return out;
}
