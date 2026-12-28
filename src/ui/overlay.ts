import type { Difficulty, Quality, Renderer, Sound } from '../shared/types';
import { BUILDINGS, UNITS } from '../shared/data';
import { h } from './dom';
import { icon, type IconName } from './icons';
import { coarse, save, settings } from './settings';

/** Umschalter mit Radiogruppen-Verhalten */
export function segment<T extends string | number>(label: string, opts: [T, string, (Node | null)?][], value: T, pick: (v: T) => void): HTMLElement {
  const bs = opts.map(([v, name, pic]) => h('button', {
    type: 'button', role: 'radio', 'aria-checked': String(v === value), tabindex: v === value ? '0' : '-1',
    click: () => set(v),
    keydown: (e: KeyboardEvent) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!d) return;
      e.preventDefault(); e.stopPropagation();
      const i = (opts.findIndex(o => o[0] === value) + d + opts.length) % opts.length;
      set(opts[i]![0]); bs[i]!.focus();
    }, 'data-wert': pic ? String(v) : undefined,
  }, pic, pic ? h('span', {}, name) : name));
  const set = (v: T) => { value = v; bs.forEach((b, i) => { const on = opts[i]![0] === v; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }); pick(v); };
  return h('div', { class: 'field' }, h('span', { class: 'lab' }, label), h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label }, ...bs));
}

function regler(label: string, value: number, set: (v: number) => void, done: () => void): HTMLElement {
  const out = h('output', {}, `${Math.round(value * 100)} %`);
  const inp = h('input', {
    type: 'range', min: 0, max: 100, step: 5, value: Math.round(value * 100), 'aria-label': label,
    input: () => { out.textContent = `${inp.value} %`; inp.style.setProperty('--v', `${inp.value}%`); set(+inp.value / 100); },
    change: done,
  });
  inp.style.setProperty('--v', `${value * 100}%`);
  return h('label', { class: 'field vol' }, h('span', { class: 'lab' }, label), icon('ton'), inp, out);
}
export const volume = (sound: Sound): HTMLElement => regler('Lautstärke', settings.volume, v => { sound.setVolume(v); save({ volume: v }); }, () => sound.ui('click'));
/** Erzähler, Figuren und Funksprüche der Einheiten */
export const voice = (sound: Sound): HTMLElement => regler('Stimmen', settings.voice, v => { sound.setVoice(v); save({ voice: v }); }, () => undefined);
export const music = (sound: Sound): HTMLElement => regler('Musik', settings.music, v => { sound.setMusic(v); save({ music: v }); }, () => undefined);

export const difficulty = (pick: (d: Difficulty) => void): HTMLElement =>
  segment<Difficulty>('Schwierigkeit', [['leicht', 'Leicht'], ['normal', 'Mittel'], ['schwer', 'Schwer']], settings.difficulty, d => { save({ difficulty: d }); pick(d); });
export const mapSize = (pick: (big: boolean) => void): HTMLElement =>
  segment<'klein' | 'gross'>('Kartengröße', [['klein', 'Klein'], ['gross', 'Groß']], settings.big ? 'gross' : 'klein', v => { save({ big: v === 'gross' }); pick(v === 'gross'); });
/** Einstellungen des Bilds an die Darstellung geben */
export const applyGraphics = (r: Renderer): void => r.setQuality(settings.quality, settings.stufe, coarse ? settings.fps : 60);
/** Grafikstufe, am Handy dazu die Bildrate; in der Partie mit Messwert darunter */
export function graphics(r: Renderer | null, picked: () => void): HTMLElement {
  const done = () => { if (r) applyGraphics(r); picked(); }, m = r?.messwert();
  return h('div', { class: 'grafik' },
    segment<Quality>('Grafik', [['auto', 'Auto'], ['niedrig', 'Niedrig'], ['mittel', 'Mittel'], ['hoch', 'Hoch']], settings.quality, q => { save({ quality: q, stufe: null }); done(); }),
    coarse ? segment<30 | 60>('Bildrate', [[60, 'Flüssig'], [30, 'Akku sparen']], settings.fps, v => { save({ fps: v }); done(); }) : null,
    m ? h('p', { class: 'soft messwert' }, `Zuletzt ${Math.round(m.fps)} Bilder pro Sekunde, Darstellung ${m.von - m.stufe} von ${m.von}.`) : null);
}

export const speed = (pick: (v: number) => void): HTMLElement =>
  segment<number>('Tempo', [[1, '1x'], [1.5, '1,5x'], [2, '2x']], settings.speed, v => { save({ speed: v }); pick(v); });
export const edgeScroll = (): HTMLElement =>
  h('label', { class: 'field check' }, h('span', { class: 'lab' }, 'Karte am Bildrand bewegen'), h('input', { type: 'checkbox', checked: settings.edge, change: (e: Event) => save({ edge: (e.target as HTMLInputElement).checked }) }));

export const button = (label: string, cls: string, f: () => void, ic?: IconName): HTMLButtonElement =>
  h('button', { type: 'button', class: `btn ${cls}`, click: f }, ic ? icon(ic) : null, h('span', {}, label));

/** Erst beim zweiten Druck auslösen */
export function sure(label: string, ask: string, f: () => void, ic?: IconName): HTMLButtonElement {
  let armed = 0;
  const b = button(label, '', () => {
    if (armed) { clearTimeout(armed); armed = 0; f(); return; }
    b.classList.add('armed'); b.lastElementChild!.textContent = ask;
    armed = window.setTimeout(reset, 3000);
  }, ic);
  const reset = () => { armed = 0; b.classList.remove('armed'); b.lastElementChild!.textContent = label; };
  b.addEventListener('blur', reset);
  return b;
}

/** Dialog über allem; sperrt den Rest per inert und gibt den Fokus zurück */
export function dialog(host: HTMLElement, title: string, cls: string, ...kids: (Node | null)[]): { el: HTMLElement; close(): void } {
  const back = document.activeElement as HTMLElement | null;
  const head = h('h2', { tabindex: '-1' }, title);
  const el = h('div', { class: `over ${cls}` }, h('div', { class: 'dlg panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': title }, head, ...kids));
  const rest = [...host.children].filter(c => !c.hasAttribute('inert'));
  rest.forEach(c => c.setAttribute('inert', ''));
  host.append(el);
  head.focus({ preventScroll: true });
  return { el, close() { el.remove(); rest.forEach(c => c.removeAttribute('inert')); back?.focus?.({ preventScroll: true }); } };
}

export function howTo(touch: boolean): HTMLElement {
  // Tasten wie auf den Karten der Auswahl, siehe hud.ts
  const li = (a: string, b: string) => h('li', {}, h('b', {}, a), h('span', {}, b));
  const ctrl = touch
    ? [li('Tippen', 'Wählen, bewegen, angreifen, Salz abbauen, weiterbauen und Wracks bergen'), li('Doppelt tippen', 'Alle gleichen Einheiten im Bild oder alle Gebäude derselben Art'), li('Halten und ziehen', 'Mehrere Einheiten einrahmen'), li('Ein Finger', 'Karte verschieben'), li('Zwei Finger', 'Näher heran oder weiter weg'), li('Baufahrzeug antippen', 'Zeigt, was es bauen kann. Jedes Gebäude und jede Einheit zeigt so ihre eigenen Möglichkeiten'), li('Bauvorschau', 'Ziehen verschiebt, langes Drücken dreht, „Hier bauen“ startet den Bau'), li('Karte halten', 'Eine Karte lange drücken zeigt ihre Werte')]
    : [li('Linksklick', 'Wählen, ziehen rahmt ein'), li('Doppelklick oder Strg', 'Alle derselben Art wählen, Einheiten im Bild, Gebäude überall'), li('Umschalt und Klick', 'Einzelne dazunehmen oder weglassen'), li('Rechtsklick', 'Bewegen, angreifen, Salz abbauen, weiterbauen und Wracks bergen'), li('A und S', 'Angriffsmarsch und Stopp'), li('D', 'Zum nächsten Baufahrzeug ohne Arbeit'), li('Mausrad oder R', 'Beim Bauen die Vorschau drehen, Linksklick startet den Bau'), li('F und G', 'Reparieren oder Kapern, Ein- und Aussteigen'), li('K', 'Fenster des Kommandanten mit allen Forschungen'), li('Q W E R T, Y X C V, P Ü', 'Einheiten bestellen, wenn ihr Gebäude gewählt ist. Die Taste steht auf jeder Karte'), li('Z U I O, H J L Ä, ß', 'Gebäude bauen, wenn ein Baufahrzeug gewählt ist, ß für die Superwaffe'), li('N, M und Punkt', 'Kommandofähigkeiten und Superwaffe'), li('Strg + 1 bis 9', 'Gruppe speichern, Zahl ruft sie auf (auch Umschalt + Zahl)'), li('Pfeile, Rand, Mausrad', 'Karte bewegen, näher heran oder weiter weg'), li('Leertaste', 'Zum letzten Alarm')];
  return h('div', { class: 'how' },
    h('p', {}, 'Lass deine Laster Salz abbauen, errichte mit Baufahrzeugen eine Basis und stelle eine Truppe auf. Im Gefecht gewinnst du, wenn alle Gebäude des Gegners zerstört sind. In der Kampagne zählen die Ziele der Mission.'),
    h('p', {}, `Jedes Gebäude errichtet ein ${UNITS.bauwagen.name}. Es fährt selbst zum Bauplatz, den du irgendwo im freien Gelände wählst. Mehrere bauen schneller. Wird es abgezogen oder zerstört, ruht der Bau, bis ein anderes weitermacht. Neue bildest du im Gebäude „${BUILDINGS.kommando.name}“ aus.`),
    h('p', {}, `Fast jedes Gebäude braucht Strom aus dem Gebäude „${BUILDINGS.kraftwerk.name}“. Der Strombalken ist grün, wenn genug da ist, gelb, wenn es eng wird, und rot, wenn er fehlt. Dann tragen betroffene Gebäude einen Blitz: Türme schießen nicht, Produktion und Forschung laufen halb so schnell.`),
    h('p', {}, `Trupps bildest du im Gebäude „${BUILDINGS.kaserne.name}“ aus, Fahrzeuge kommen aus dem Gebäude „${BUILDINGS.fabrik.name}“. Schützen halten Infanterie auf, Raketen stoppen Panzer.`),
    h('p', {}, `Das Gebäude „${BUILDINGS.lage.name}“ schaltet schwere Einheiten und zwei Kommandofähigkeiten frei. Jede Fähigkeit kostet Salz und braucht danach Zeit, bis sie wieder bereit ist. ${touch ? 'Wenn sie ein Ziel braucht, ziehst du den Kreis an die richtige Stelle und bestätigst.' : 'Wenn sie ein Ziel braucht, klickst du an die richtige Stelle.'} Karten mit einem Schloss brauchen noch ein anderes Gebäude oder ein Baufahrzeug.`),
    h('p', {}, 'Trupps fahren im Transport-Lkw mit und schießen von der Ladefläche: Trupp wählen, „Einsteigen“, dann den Lkw. Genauso verschanzen sie sich in eigenen Gebäuden und in leeren Wohnhäusern. Ein besetztes Gebäude lässt sich nicht übernehmen. Brandtrupps und Artillerie treiben die Trupps hinaus, und ein zerschossenes Haus stürzt ein.'),
    h('p', {}, 'Pioniere übernehmen unbesetzte gegnerische Gebäude. Pioniere und Elitetrupps übernehmen auch gegnerische Bodenfahrzeuge, wenn diese schwer beschädigt sind. Der Trupp wird dabei zur Besatzung.'),
    h('p', {}, 'Vor dem Gefecht wählst du einen Kommandanten. Jeder stärkt dein Volk an einer Stelle und schwächt es an einer anderen, manche bringen eigene Einheiten mit oder verzichten auf welche.'),
    h('p', {}, `Nur Thalvor hat einen Flugplatz mit Flugzeugen. Sie greifen ein Ziel an und laden dann auf ihrem Stellplatz nach, bis es zerstört ist. Frachtflugzeuge holen Salz und setzen Trupps per Fallschirm ab. Halmark fliegt mit Hubschraubern nur Transport und Aufklärung und baut dafür schwere Artillerie, Varnholt rüstet in der Grubenschmiede Bergbaumaschinen um. Gegen alles, was fliegt, helfen Raketentrupps und vor allem ${UNITS.flak.name} und ${UNITS.flakburg.name}. Panzer und Haubitzen treffen nichts in der Luft.`),
    h('p', {}, 'Manche Landschaften haben umkämpfte Rohstoffe: Wasser, Kohle, Erz oder Fracht. Stelle Truppen in den Kreis, bis er deine Farbe trägt. Danach wirkt der Rohstoff für dich, auch wenn deine Truppen weiterziehen. Jedes Volk hat davon denselben Nutzen.'),
    h('p', {}, 'Nebel, Schneesturm und Sandsturm ziehen auf und wieder ab. Solange sehen beide Seiten weniger weit.'),
    h('p', {}, 'Nach dem Lagezentrum kann jedes Volk im Gefecht ein großes Bauwerk errichten, das seine Superwaffe lädt. Beide Seiten sehen das Bauwerk und seinen Countdown. Wer es zerstört, übernimmt, stört oder vom Strom trennt, hält ihn auf. Zu jeder Superwaffe gehört ein eigenes Gegenmittel, es steht beim Volk.'),
    h('p', {}, 'Zerstörte Fahrzeuge lassen Wracks zurück. Pioniere von Varnholt bergen sie und gewinnen daraus Salz. Alle Pioniere reparieren Fahrzeuge und Gebäude.'),
    h('ul', {}, ...ctrl));
}
