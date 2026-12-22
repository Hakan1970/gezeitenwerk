// Hört beim Spiel mit: welche Dauerklänge laufen, wie laut, und welche Dateien geladen wurden (window.__umg)
import { readFileSync } from 'node:fs';

export const laenge = JSON.parse(readFileSync(new URL('../src/render/ton/umgebung/laenge.json', import.meta.url)));
export const lauschen = (page) => page.addInitScript((namen) => {
  const log = window.__umg = { laeuft: {}, puffer: {}, rufe: 0, bytes: 0, filter: [] };
  const f0 = window.fetch; window.fetch = async (...a) => {
    const r = await f0(...a), n = /\/(\w+)-[\w-]{8}\.mp3/.exec(String(a[0]))?.[1]; if (!namen.includes(n) && n !== 'rufe') return r;
    const lies = r.arrayBuffer.bind(r); r.arrayBuffer = async () => { const b = await lies(); b.__n = n; log.bytes += b.byteLength; return b; }; return r;
  };
  const d0 = BaseAudioContext.prototype.decodeAudioData; BaseAudioContext.prototype.decodeAudioData = function (b, ok, no) { const n = b.__n; return d0.call(this, b, (x) => { x.__n = n; if (n) log.puffer[n] = x; ok(x); }, no); };
  const v0 = AudioNode.prototype.connect; AudioNode.prototype.connect = function (z, ...r) { if (z instanceof AudioNode) this.__z = z; return v0.call(this, z, ...r); };
  const s0 = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...r) { const n = this.buffer?.__n; if (n === 'rufe') log.rufe++; else if (n) log.laeuft[n] = this.__z.gain; return s0.call(this, ...r); };
  const e0 = AudioBufferSourceNode.prototype.stop; AudioBufferSourceNode.prototype.stop = function (...r) { const n = this.buffer?.__n; if (n && n !== 'rufe') delete log.laeuft[n]; return e0.call(this, ...r); };
  const b0 = BaseAudioContext.prototype.createBiquadFilter; BaseAudioContext.prototype.createBiquadFilter = function () { const f = b0.call(this); if (log.filter.length < 200) log.filter.push(f); return f; };
}, Object.keys(laenge));
/** laufende Dauerklänge mit ihrem Pegel */
export const hoerbar = (page) => page.evaluate(() => Object.fromEntries(Object.entries(window.__umg.laeuft).map(([n, g]) => [n, +g.value.toFixed(3)]).filter(([, v]) => v > 0.004)));
