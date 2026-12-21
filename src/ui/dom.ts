type Child = Node | string | null | undefined | false;
type Props = Record<string, string | number | boolean | ((e: any) => void) | undefined>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (typeof v === 'function') el.addEventListener(k, v as EventListener);
    else if (k === 'class') el.className = String(v);
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of kids) if (c) el.append(c);
  return el;
}

/** Schreibt nur, wenn sich der Wert geändert hat. */
const cache = new WeakMap<Element, Map<string, string>>();
function changed(el: Element, key: string, v: string): boolean {
  let m = cache.get(el);
  if (!m) cache.set(el, (m = new Map()));
  if (m.get(key) === v) return false;
  m.set(key, v);
  return true;
}
export const txt = (el: Element, v: string | number): void => { const s = String(v); if (changed(el, 't', s)) el.textContent = s; };
export const cls = (el: Element, name: string, on: boolean): void => { if (changed(el, 'c' + name, on ? '1' : '0')) el.classList.toggle(name, on); };
export const attr = (el: Element, name: string, v: string): void => { if (changed(el, 'a' + name, v)) el.setAttribute(name, v); };
export const show = (el: HTMLElement, on: boolean): void => { if (changed(el, 'h', on ? '1' : '0')) el.hidden = !on; };
export const css = (el: HTMLElement, name: string, v: string): void => { if (changed(el, 's' + name, v)) el.style.setProperty(name, v); };

export const reducedMotion = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v: number, a: number, b: number): number => Math.min(Math.max(v, a), b);
export const mmss = (s: number): string => { const t = Math.max(0, Math.ceil(s)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
export const vibrate = (ms: number | number[]): void => { try { navigator.vibrate?.(ms); } catch { /* egal */ } };
