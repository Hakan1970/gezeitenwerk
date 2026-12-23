import { missionById } from '../campaign/missions';
import { CHEFS, FACTIONS, MAPS, SAVE_VERSION } from '../shared/data';
import type { ChefId, Difficulty, FactionId, SaveGame } from '../shared/types';
import { h, mmss } from './dom';
import { icon } from './icons';
import { sicon } from './screen-icons';

/** Spielstände im Browser. Jeder Platz hat seinen eigenen Schlüssel, damit ein voller Speicher nie die anderen mitreißt. */
export type Mode = 'kampagne' | 'gefecht' | 'tutorial';
export type Slot = 'auto' | 1 | 2 | 3;
export const SLOTS: Slot[] = [1, 2, 3];
export interface SaveRecord { at: number; mode: Mode; /** Spielzeit in Sekunden */ time: number; save: SaveGame; /** Laden ist schon einmal gescheitert */ bad?: boolean }
export type SlotState = { state: 'leer' } | { state: 'alt'; rec: SaveRecord | null } | { state: 'ok'; rec: SaveRecord };

const key = (s: Slot): string => `gezeitenwerk.stand.${s}`;

export function readSlot(s: Slot): SlotState {
  let raw: string | null = null;
  try { raw = localStorage.getItem(key(s)); } catch { /* privater Modus */ }
  if (!raw) return { state: 'leer' };
  try {
    const r = JSON.parse(raw) as SaveRecord, g = r.save;
    if (typeof r.at !== 'number' || typeof r.time !== 'number' || !g || !g.opts || typeof g.opts.seed !== 'number' || !Array.isArray(g.log)) return { state: 'alt', rec: null };
    const gone = g.opts.mission !== undefined && !missionById(g.opts.mission);
    return r.bad || gone || g.version !== SAVE_VERSION ? { state: 'alt', rec: r } : { state: 'ok', rec: r };
  } catch { return { state: 'alt', rec: null }; }
}
/** false, wenn der Speicher fehlt oder voll ist */
export function writeSlot(s: Slot, rec: SaveRecord): boolean {
  try { localStorage.setItem(key(s), JSON.stringify(rec)); return true; } catch { return false; }
}
export function clearSlot(s: Slot): void { try { localStorage.removeItem(key(s)); } catch { /* egal */ } }
export function markBad(s: Slot): void { const r = readSlot(s); if (r.state === 'ok') writeSlot(s, { ...r.rec, bad: true }); }

export const LEVEL: Record<Difficulty, string> = { leicht: 'Leicht', normal: 'Mittel', schwer: 'Schwer' };
export function saveTitle(r: SaveRecord): string {
  const o = r.save.opts;
  if (o.mission) return missionById(o.mission)?.title ?? 'Unbekannte Mission';
  const who = (f: FactionId, c?: ChefId): string => `${FACTIONS[f]?.name ?? 'Unbekannt'}${c && CHEFS[c] ? ` (${CHEFS[c].name})` : ''}`;
  return r.mode === 'tutorial' ? 'Tutorial' : `Gefecht${o.map && MAPS[o.map] ? `, ${MAPS[o.map].name}` : ''}: ${who(o.player ?? 'halmark', o.chef)} gegen ${who(o.enemy ?? 'varnholt', o.enemyChef)}`;
}
export const saveInfo = (r: SaveRecord): string => `${r.mode === 'kampagne' ? 'Kampagne, ' : ''}${LEVEL[r.save.opts.difficulty] ?? ''}, Spielzeit ${mmss(r.time)}`;
export function when(at: number): string {
  const d = new Date(at), t = d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === new Date().toDateString() ? `Heute, ${t}` : `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}, ${t}`;
}

export interface SlotActions { save?(s: Slot): boolean; load(r: SaveRecord, s: Slot): void; remove?: boolean }
/** Liste der Plätze; Überschreiben und Löschen fragen nach */
export function slotList(slots: Slot[], act: SlotActions): HTMLElement {
  const list = h('div', { class: 'slots' });
  const note = h('p', { class: 'slot-note', role: 'status' });
  const draw = () => list.replaceChildren(...slots.map(s => {
    const st = readSlot(s), rec = st.state === 'leer' ? null : st.rec, name = s === 'auto' ? 'Automatisch' : `Platz ${s}`;
    const again = (text: string, cls?: string) => { note.textContent = text; draw(); (list.querySelector<HTMLElement>(`[data-slot="${s}"] ${cls ?? 'button'}`) ?? null)?.focus(); };
    const store = () => again(act.save!(s) ? `Auf ${name} gespeichert.` : 'Speichern hat nicht geklappt. Der Speicher des Browsers ist voll oder gesperrt.', '.save');
    return h('div', { class: `slot-row ${st.state}`, 'data-slot': String(s) },
      h('div', { class: 'slot-t' }, h('span', { class: 'slot-n' }, name, rec ? h('time', {}, when(rec.at)) : null),
        h('b', {}, rec ? saveTitle(rec) : st.state === 'leer' ? 'Leer' : 'Nicht lesbar'),
        st.state === 'leer' ? null : h('span', { class: 'sub' }, st.state === 'alt' ? 'Dieser Stand ist veraltet und lässt sich nicht mehr laden.' : saveInfo(st.rec))),
      h('div', { class: 'slot-b' },
        act.save && s !== 'auto' ? twice('Speichern', st.state === 'leer' ? null : 'Ersetzen?', store, 'save', sicon('stand')) : null,
        st.state === 'ok' ? twice('Laden', act.save ? 'Sicher?' : null, () => act.load(st.rec, s), act.save ? '' : 'prime', icon('play')) : null,
        act.remove && st.state !== 'leer' ? twice('Löschen', 'Sicher?', () => { clearSlot(s); again(`${name} ist gelöscht.`); }, 'quiet', sicon('weg')) : null));
  }));
  draw();
  return h('div', {}, note, list);
}
/** Knopf, der bei gesetzter Frage erst beim zweiten Druck auslöst */
function twice(label: string, ask: string | null, f: () => void, cls: string, ic: SVGSVGElement): HTMLButtonElement {
  const t = h('span', {}, label);
  let armed = 0;
  const reset = () => { clearTimeout(armed); armed = 0; b.classList.remove('armed'); t.textContent = label; };
  const b: HTMLButtonElement = h('button', { type: 'button', class: `btn ${cls}`, blur: () => reset(), click: () => {
    if (!ask || armed) { reset(); f(); return; }
    t.textContent = ask; b.classList.add('armed'); armed = window.setTimeout(reset, 3000);
  } }, ic, t);
  return b;
}
