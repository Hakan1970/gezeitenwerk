import type { DataConnection, Peer, PeerOptions } from 'peerjs';
import type { Hoerer, Leitung } from './leitung';
import { neuerCode, type Nachricht } from './nachricht';

/**
 * Direkte Verbindung über WebRTC. Nur zum Finden brauchen die Geräte einen Vermittler: den freien Dienst
 * von PeerJS, ohne Konto und kostenlos. Befehle gehen danach verschlüsselt von Gerät zu Gerät. Lässt ein Netz
 * keine direkte Verbindung zu, leitet derselbe Dienst sie weiter.
 * Ein eigener Vermittler (npm-Paket „peer“) lässt sich beim Bauen mit VITE_VERMITTLER=host:port eintragen.
 */
const VORSILBE = 'kaltjoch-';
/** Millisekunden zwischen zwei Versuchen, bis zum Lebenszeichen und bis eine stumme Verbindung als tot gilt */
const ERNEUT = 2500, PULS = 1000, STUMM = 9000;
/** so lange darf der Aufbau einer Verbindung dauern */
const AUFBAU = 12000;

function wahl(): PeerOptions {
  const eigen = import.meta.env.VITE_VERMITTLER as string | undefined;
  if (!eigen) return { debug: 0 };
  const [host, port] = eigen.split(':');
  return { debug: 0, host, port: Number(port ?? 443), path: '/', secure: host !== 'localhost', ...(host === 'localhost' ? { config: { iceServers: [] } } : {}) };
}

/** code fehlt: Raum eröffnen. Sonst dem Raum mit diesem Code beitreten. */
export function verbinde(code: string | null): Leitung {
  const gast = code !== null;
  let h: Hoerer | null = null, peer: Peer | null = null, leitung: DataConnection | null = null, offen = false, zu = false;
  let gastWer = '', zuletzt = 0, letzterPuls = Date.now(), versuch = 0, verborgen = 0, uhr = 0, PeerKlasse: typeof Peer | null = null;

  const weg = () => { if (offen) { offen = false; h?.weg(); } };
  const kappe = () => { const l = leitung; leitung = null; weg(); try { l?.close(); } catch { /* schon zu */ } };

  function annehmen(l: DataConnection): void {
    if (location.hash === '#debug') ((window as unknown as { __verbindungen?: DataConnection[] }).__verbindungen ??= []).push(l); // für e2e/duell.mjs
    l.on('open', () => {
      if (zu || l !== leitung) return;
      offen = true; zuletzt = Date.now(); h?.offen();
    });
    l.on('data', d => {
      if (zu || !d || typeof d !== 'object') return;
      const m = d as Nachricht;
      if (!gast && l !== leitung) {
        // Wer den Raum betritt, stellt sich vor. Derselbe Gast darf seine abgerissene Verbindung ersetzen, ein Dritter nicht.
        if (m.t !== 'hallo' || typeof m.wer !== 'string') return;
        if (gastWer && m.wer !== gastWer && (offen || ich.fest)) { void l.send({ t: 'nein', grund: 'voll' } satisfies Nachricht); setTimeout(() => l.close(), 500); return; }
        const alt = leitung; leitung = l; weg(); try { alt?.close(); } catch { /* schon zu */ }
        gastWer = m.wer; offen = true; h?.offen();
      }
      if (l !== leitung) return;
      zuletzt = Date.now();
      if (!gast && m.t === 'tschuess') gastWer = '';
      h?.nachricht(m);
    });
    const ende = () => { if (l === leitung) { leitung = null; weg(); } };
    l.on('close', ende); l.on('error', ende);
  }
  function waehle(): void {
    if (!peer || peer.destroyed || peer.disconnected || !peer.open || !code) return;
    versuch = Date.now();
    const l = peer.connect(VORSILBE + code, { reliable: true, serialization: 'json' });
    if (l) { leitung = l; annehmen(l); }
  }
  function anmelden(): void {
    if (zu || !PeerKlasse) return;
    const eigen = gast ? null : neuerCode();
    const p = (peer = eigen ? new PeerKlasse(VORSILBE + eigen, wahl()) : new PeerKlasse(wahl()));
    let da = false;
    p.on('open', () => { if (p !== peer || zu) return; if (eigen && !da) h?.code?.(eigen); da = true; if (gast && !offen) waehle(); });
    p.on('connection', l => { if (!gast) annehmen(l); else l.close(); });
    p.on('error', e => {
      if (p !== peer || zu) return;
      const art = (e as { type?: string }).type;
      if (art === 'browser-incompatible') { h?.stoerung('browser'); schliesse(); return; }
      if (art === 'peer-unavailable') { if (!offen) { leitung = null; h?.stoerung('niemand'); } return; }
      if (art === 'unavailable-id' && !da) return; // Code vergeben: gleich mit einem neuen
      if (art !== 'webrtc' && !offen) h?.stoerung('vermittlung');
    });
  }
  /** Läuft jede Sekunde: Lebenszeichen, tote Verbindungen kappen, neu wählen */
  function puls(): void {
    if (zu) return;
    const t = Date.now();
    // War dieses Gerät selbst beschäftigt oder eingefroren, liegen die Lebenszeichen noch ungelesen bereit
    if (t - letzterPuls > PULS * 3) zuletzt = t;
    letzterPuls = t;
    if (offen) { if (t - zuletzt > STUMM) kappe(); else sende({ t: 'ping', z: t }); }
    if (!peer || t - versuch < ERNEUT) return;
    if (peer.destroyed) { versuch = t; anmelden(); }
    else if (peer.disconnected) { versuch = t; peer.reconnect(); }
    else if (gast && !offen && (!leitung || t - versuch > AUFBAU)) { kappe(); waehle(); }
  }
  /** Am Handy friert der Browser im Hintergrund ein; die Vermittlung hat uns dann vergessen */
  function sichtbar(): void {
    if (document.hidden) { verborgen = Date.now(); return; }
    if (peer && !peer.destroyed && !offen && Date.now() - verborgen > 5000) { if (!peer.disconnected && peer.open) peer.disconnect(); versuch = 0; }
    zuletzt = Date.now(); puls();
  }
  function sende(m: Nachricht): void { if (offen && leitung) try { void leitung.send(m); } catch { kappe(); } }
  function schliesse(): void {
    if (zu) return;
    zu = true; h = null; clearInterval(uhr); document.removeEventListener('visibilitychange', sichtbar);
    // kurz warten, damit eine letzte Nachricht noch hinausgeht
    const p = peer; setTimeout(() => p?.destroy(), 300);
  }

  document.addEventListener('visibilitychange', sichtbar);
  uhr = window.setInterval(puls, PULS);
  const lade = (): void => { import('peerjs').then(m => { PeerKlasse = m.Peer; versuch = Date.now(); anmelden(); }, () => { if (!zu) { h?.stoerung('vermittlung'); setTimeout(lade, ERNEUT); } }); };
  lade();
  const ich: Leitung = { sende, hoere(n) { h = n; }, schliesse, fest: false };
  return ich;
}
