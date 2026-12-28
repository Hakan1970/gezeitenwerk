/**
 * Texturierte Modelle aus Blender (tools/modelle/bauen.py), je Volk und Einheit oder Gebäude eines.
 * Bis eines geladen ist und wo es keines gibt, zeichnet army.ts die Baukastenteile.
 */
import * as THREE from 'three';
import type { AufsatzId, FactionId, Kind } from '../shared/types';
import type { Lichtfeld } from './lichtfeld';
import { Batch, patch, upload, type Shared } from './materials';
import { STUFEN_LICHT } from './scheinwerfer';

const NETZE = import.meta.glob<string>('./modelle/*.bin', { eager: true, query: '?url', import: 'default' });
const BILDER = import.meta.glob<string>('./modelle/*.webp', { eager: true, query: '?url', import: 'default' });

/** Name eines Modells nach Volk und Art, dazu für jede Art irgendeines */
const NAMEN = new Map<string, string>();
for (const p of Object.keys(NETZE)) { const k = p.slice(10, -4); NAMEN.set(k, k); NAMEN.set(k.slice(k.indexOf('_') + 1), k); }
/** Was ein Volk selbst nicht baut, etwa ein geflicktes Wrack, sieht aus wie bei dem Volk, das es baut */
const name = (volk: FactionId, art: Kind | AufsatzId): string | undefined => NAMEN.get(`${volk}_${art}`) ?? NAMEN.get(art);

type Ort = [number, number, number];
interface NetzKopf { punkte: number; ecken: number; skala: number; pos: number; nor: number; uv: number; glied: number; index: number; weg?: number }
interface Kopf {
  art: 'soldat' | 'gebaeude' | 'fahrzeug'; mass: Ort; hoch: number; glied: number; clips: Record<string, [zeile: number, zahl: number, dauer: number]>;
  turm: Ort[]; rohr: Ort[]; mund: [turm: number, rohr: number, x: number, y: number, z: number][]; netz: { a: NetzKopf; b: NetzKopf }; spalten: number; zeilen: number; maske: boolean; bewegung?: number;
}

/** Nach so vielen Kettengliedern beginnt der Weg von vorn, damit er als Zahl klein bleibt */
const RUNDE = 400;
/** So viele Exemplare eines Modells passen in ein Bild */
const MENGE = { soldat: 640, gebaeude: 64, fahrzeug: 130 } as const;

/**
 * iPose = (Turm, Rohrhebung, Rückstoß in Metern oder Ladung 0..1, Lenkung + 10 je Auswahl), iPose2 = (Weg links, Weg rechts, Zeile der Bewegung, zweite Zeile oder Drehwinkel)
 * Auswahl: 0 alles, 1 ohne Turm, 2 nur der Turm. aGlied = (Turm + 4 * Rohr + 128 Rückstoß, Art, Spalte der Bewegung + 128 zweite Zeile, 1 Teamfarbe + 2 Licht + 4 Ladung)
 * Art: 1/2 Rad links/rechts, 3/4 Kette, 5..7 ständige Drehung um x, y, z, +8 gegenläufig, +16 gelenkt. aWeg = Achse und Radius oder Weg eines Kettenglieds
 */
const BEWEGUNG = /* glsl */ `
attribute vec4 aGlied; attribute vec4 iPose; attribute vec4 iPose2; uniform highp sampler2D uFeld;
#ifdef GW_FAHRT
attribute vec4 aWeg; uniform float uKette; uniform vec3 uTurm[4]; uniform vec3 uRohr[8];
#endif
mat4 gwZeile(float spalte, float zeile){ ivec2 p = ivec2(int(spalte) * 3, int(zeile)); vec4 a = texelFetch(uFeld, p, 0), b = texelFetch(uFeld, p + ivec2(1, 0), 0), c = texelFetch(uFeld, p + ivec2(2, 0), 0);
  return mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.); }
vec2 gwDreh(vec2 v, float w){ float c = cos(w), s = sin(w); return vec2(v.x * c - v.y * s, v.y * c + v.x * s); }
void gwBewege(inout vec3 p, inout vec3 n){
#ifdef GW_MANN
  mat4 a = gwZeile(aGlied.x, iPose2.z), b = gwZeile(aGlied.y, iPose2.z); float g = aGlied.z / 255.;
  p = mix((b * vec4(p, 1.)).xyz, (a * vec4(p, 1.)).xyz, g); n = normalize(mix(mat3(b) * n, mat3(a) * n, g));
#else
  float zwei = step(127.5, aGlied.z), spalte = aGlied.z - 128. * zwei;
#ifdef GW_FAHRT
  float rueck = step(127.5, aGlied.x), tr = aGlied.x - 128. * rueck, rohr = floor(tr / 4.), turm = tr - rohr * 4., lenkt = step(15.5, aGlied.y), art = aGlied.y - 16. * lenkt, gegen = step(7.5, art); art -= 8. * gegen;
  float wahl = floor((iPose.w + 5.) / 10.), lenk = iPose.w - 10. * wahl;
  if (wahl > .5 && (turm > .5) == (wahl < 1.5)) { p = vec3(0.); return; }
  if (mod(aGlied.w, 8.) > 3.5) { if (iPose.z < .02) { p = vec3(0.); return; } p.y = mix(aWeg.y, p.y, iPose.z); }
  else if (rueck > .5) p.z -= iPose.z;
  if (art > 2.5 && art < 4.5) p += aWeg.xyz * fract((art < 3.5 ? iPose2.x : iPose2.y) / uKette);
  else if (art > .5 && art < 2.5) { float w = (art < 1.5 ? iPose2.x : iPose2.y) / max(aWeg.w, .05); p.yz = gwDreh(p.yz - aWeg.yz, w) + aWeg.yz; n.yz = gwDreh(n.yz, w); }
  else if (art > 4.5) { float w = iPose2.w * (1. - 2. * gegen); vec3 q = p - aWeg.xyz;
    if (art < 5.5) { q.yz = gwDreh(q.yz, w); n.yz = gwDreh(n.yz, w); } else if (art < 6.5) { q.zx = gwDreh(q.zx, w); n.zx = gwDreh(n.zx, w); } else { q.xy = gwDreh(q.xy, w); n.xy = gwDreh(n.xy, w); }
    p = q + aWeg.xyz; }
  if (lenkt > .5) { float w = lenk * sign(aWeg.z); p.zx = gwDreh(p.zx - aWeg.zx, w) + aWeg.zx; n.zx = gwDreh(n.zx, w); }
#endif
  if (spalte > .5) { float z = zwei > .5 ? iPose2.w : iPose2.z, f = fract(z); mat4 m = gwZeile(spalte, z); if (f > .01) m = m * (1. - f) + gwZeile(spalte, z + 1.) * f; p = (m * vec4(p, 1.)).xyz; n = normalize(mat3(m) * n); }
#ifdef GW_FAHRT
  if (rohr > .5) { vec3 o = uRohr[int(rohr) - 1]; p.yz = gwDreh(p.yz - o.yz, -iPose.y) + o.yz; n.yz = gwDreh(n.yz, -iPose.y); }
  if (turm > .5) { vec3 o = uTurm[int(turm) - 1]; p.zx = gwDreh(p.zx - o.zx, iPose.x) + o.zx; n.zx = gwDreh(n.zx, iPose.x); }
#endif
#endif
}`;
/** Gebäude im Bau: siehe KAPPE in materials.ts */
const KAPPE = 'if (iTint.w < -.5) transformed.y = min(transformed.y, -1. - iTint.w);';

function defines(k: Kopf): Record<string, string> {
  const d: Record<string, string> = {};
  if (k.art === 'soldat') d.GW_MANN = ''; else if (k.netz.a.weg !== undefined) d.GW_FAHRT = '';
  if (k.maske) d.GW_LOCH = '';
  return d;
}

/** Bemalung aus den Bildern, dazu Teamfarbe, Lampen, Baustelle und Ruß */
function material(sh: Shared, k: Kopf, farbe: THREE.Texture, form: THREE.Texture, mehr: Record<string, THREE.IUniform>): THREE.MeshPhongMaterial {
  const m = new THREE.MeshPhongMaterial({ map: farbe, normalMap: form, normalScale: new THREE.Vector2(1, -1), shininess: 24, specular: 0xf4e6d4, side: k.maske ? THREE.DoubleSide : THREE.FrontSide });
  (m as { defines?: Record<string, unknown> }).defines = defines(k); const mann = k.art === 'soldat', haus = k.art === 'gebaeude';
  return patch(m, sh, 'gw-modell-' + k.art + Object.keys(defines(k)).join(), (s) => {
    Object.assign(s.uniforms, mehr);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 iTint; varying vec4 vTint; varying vec2 vArt; varying vec2 vTeil; varying vec3 vLP;' + BEWEGUNG)
      .replace('#include <beginnormal_vertex>', 'vec3 gwPos = position;\n#include <beginnormal_vertex>\ngwBewege(gwPos, objectNormal);')
      .replace('#include <begin_vertex>', `vec3 transformed = gwPos;\n${KAPPE}\nvLP = position; vTeil = vec2(mod(aGlied.w, 2.), mod(floor(aGlied.w * .5), 2.));
        vArt = floor(iTint.rb * .5 + .01); vTint = vec4(iTint.r - vArt.x * 2., iTint.g, iTint.b - vArt.y * 2., iTint.w); vArt.y /= ${STUFEN_LICHT.toFixed(1)};`);
    s.fragmentShader = '#define GW_DUNST .6\n' + s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlanz; uniform float uHell; varying vec4 vTint; varying vec2 vArt; varying vec2 vTeil; varying vec3 vLP;')
      .replace('#include <map_fragment>', /* glsl */ `
        vec4 gF = texture2D(map, vMapUv); vec3 gM = vec3(vTeil.x, texture2D(normalMap, vMapUv).b, vTeil.y); float gWr = step(3.5, vArt.x);
        #ifdef GW_LOCH
        if (gF.a < .45) discard;
        #endif
        ${mann ? 'if (vTint.w < .999 && fract(52.9829 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711, .00584)))) > vTint.w) discard;' : ''}
        diffuseColor.rgb = gF.rgb;
        vec4 gD = texture2D(uNoise, vLP.xz * .13 + vLP.y * vec2(.09, .06));
        if (gWr > .5) { float h = dot(diffuseColor.rgb, vec3(.3, .55, .15));
          vec3 ru = mix(vec3(.028, .025, .024), vec3(.15, .065, .03), smoothstep(.46, .7, gD.r));
          diffuseColor.rgb = mix(ru * (.6 + h * 2.5), vec3(.50, .36, .22), clamp(vTint.g * 1.2 * smoothstep(1.6, .2, vLP.y - vTint.g * 1.4), 0., 1.)); }
        else diffuseColor.rgb = mix(diffuseColor.rgb * uHell, vTint.rgb * (.6 + dot(diffuseColor.rgb, vec3(.6))), gM.r); // im Abendlicht des Spiels wären die Bilder zu dunkel
        // Staub der Landschaft setzt sich unten und auf waagerechten Flächen fest
        float gStaub = ${mann ? '0.' : `smoothstep(.25, .75, gD.r * .7 + gD.g * .3) * (${haus ? '1. - smoothstep(.0, 1.3, vLP.y)' : '.12 + .6 * (1. - smoothstep(.1, 1., vLP.y))'}) * .42 * (1. - gWr)`}; diffuseColor.rgb = mix(diffuseColor.rgb, uStaub * (.75 + .5 * gD.r), gStaub * (1. - .6 * gM.r));
        ${haus ? `if (vTint.w < -.5) { float gOb = step(-1.03 - vTint.w, (vWP.y - vBoden.x) / vBoden.y); vec2 gR2 = abs(fract(vLP.xz * 1.1) - .5);
          diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.40, .37, .33), .62), mix(vec3(.50, .47, .42), vec3(.24, .20, .16), smoothstep(.42, .47, max(gR2.x, gR2.y))) * (.8 + .4 * gD.r), gOb); }` : ''}`)
      .replace('#include <normal_fragment_maps>', `vec3 mapN; mapN.xy = texture2D(normalMap, vNormalMapUv).xy * 2. - 1.; mapN.z = sqrt(max(1. - dot(mapN.xy, mapN.xy), .05)); mapN.xy *= normalScale; normal = normalize(tbn * mapN);
        ${haus ? 'if (vTint.w < -.5) normal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));' : ''}`)
      .replace('#include <specularmap_fragment>', /* glsl */ `
        // Blech ist nie gleichmäßig: Staub macht stumpf, blanke Stellen glänzen; was glatt ist, gilt als Metall
        gwRau = clamp(gM.g + (gD.g - .5) * .26 + gStaub * .35, .14, 1.); gwRau = mix(gwRau, 1., gWr); gwF0 = mix(vec3(.04), diffuseColor.rgb, smoothstep(.62, .3, gM.g) * .75 * (1. - gM.r)); float specularStrength = 1. - gWr;`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += gWr > .5 ? vec3(1.6, .28, .04) * smoothstep(.60, .74, gD.g) * step(vTint.w, 1.5) * max(vTint.w, 0.) * (1. - smoothstep(.4, 2.2, vLP.y)) : diffuseColor.rgb * gM.b * max(vTint.w, 0.) * (.6 + ${haus ? '1.2 * uFenster' : '2. * vArt.y'}) + vTint.rgb * gM.r * .22;`)
      .replace('/*POST*/', /* glsl */ `
        vec3 gN = inverseTransformDirection(normal, viewMatrix), gV = normalize(cameraPosition - vWP), gR = reflect(-gV, gN);
        gl_FragColor.rgb += gwHimmel(gR, gwRau) * gwSchlick(max(dot(gN, gV), 0.)) * gwAuf * (1. - .8 * gWr);
        gl_FragColor.rgb += vec3(.55,.62,.72) * pow(max(1. - max(dot(gN, gV), 0.), 0.), 3.) * ${mann ? '.10' : '.07'} * (2.6 - 1.6 * uGlanz);
        ${mann ? `if (vTint.w > 1.5) gl_FragColor.rgb = gl_FragColor.rgb * 1.12 + vec3(.03, .07, .08) + vec3(.35, .75, .85) * pow(max(1. - max(dot(gN, gV), 0.), 0.), 2.) * .6;` : ''}`);
    if (haus) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vBoden;').replace('#include <project_vertex>', '#include <project_vertex>\nvBoden = vec2(instanceMatrix[3].y, length(instanceMatrix[1].xyz));');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vBoden;');
    }
  });
}

/** Der Schatten braucht dieselbe Bewegung wie das Bild */
function tiefe(k: Kopf, mehr: Record<string, THREE.IUniform>): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); const d = m as { defines?: Record<string, unknown> }; d.defines = { ...d.defines, ...defines(k) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, mehr);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iTint;' + BEWEGUNG).replace('#include <begin_vertex>', 'vec3 transformed = position, gwN = vec3(0., 1., 0.); gwBewege(transformed, gwN);\n' + KAPPE);
  };
  m.customProgramCacheKey = () => 'gw-modell-tiefe-' + k.art + Object.keys(defines(k)).join();
  return m;
}

function netz(daten: ArrayBuffer, o: number, t: NetzKopf): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = t.punkte;
  const zahl = (ab: number, je: number, aus: number, k: number): THREE.BufferAttribute => {
    const q = new Int16Array(daten, o + ab, n * je), z = new Float32Array(n * aus);
    for (let i = 0; i < n; i++) for (let j = 0; j < aus; j++) z[i * aus + j] = q[i * je + j]! * k;
    return new THREE.BufferAttribute(z, aus);
  };
  g.setAttribute('position', zahl(t.pos, 4, 3, t.skala));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(daten, o + t.nor, n * 4), 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(daten, o + t.uv, n * 2), 2, true));
  g.setAttribute('aGlied', new THREE.BufferAttribute(new Uint8Array(daten, o + t.glied, n * 4), 4));
  if (t.weg !== undefined) g.setAttribute('aWeg', zahl(t.weg, 4, 4, 8 / 32767));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(daten, o + t.index, t.ecken), 1));
  return g;
}

/** Wo die Scheinwerfer sitzen: Mitte der als Licht markierten Punkte im vorderen Viertel */
function lampenAn(daten: ArrayBuffer, ab: number, k: Kopf): Ort | null {
  const t = k.netz.a, p = new Int16Array(daten, ab + t.pos, t.punkte * 4), g = new Uint8Array(daten, ab + t.glied, t.punkte * 4);
  let vorn = -1e9; for (let i = 0; i < t.punkte; i++) vorn = Math.max(vorn, g[i * 4]! % 128 < 1 ? p[i * 4 + 2]! * t.skala : -1e9);
  let n = 0, x = 0, y = 0, z = 0;
  for (let i = 0; i < t.punkte; i++) {
    const v = p[i * 4 + 2]! * t.skala, q = Math.abs(p[i * 4]! * t.skala);
    if (g[i * 4]! || !((g[i * 4 + 3]! >> 1) & 1) || v < vorn * 0.5 || q < 0.2) continue;
    n++; x += q; y += p[i * 4 + 1]! * t.skala; z = Math.max(z, v);
  }
  return n ? [x / n, y / n, z] : null;
}

/** Das Glied, das in der Grundhaltung am höchsten reicht, ist bei Soldaten der Kopf */
function kopfglied(daten: ArrayBuffer, ab: number, k: Kopf): number {
  const t = k.netz.a, p = new Int16Array(daten, ab + t.pos, t.punkte * 4), g = new Uint8Array(daten, ab + t.glied, t.punkte * 4);
  let hoch = 0; for (let i = 1; i < t.punkte; i++) if (p[i * 4 + 1]! > p[hoch * 4 + 1]!) hoch = i;
  return g[hoch * 4 + (g[hoch * 4 + 2]! > 127 ? 0 : 1)]!;
}
const VERSATZ = new THREE.Matrix4();

/** Haltung eines Exemplars; push() liest sie und setzt sie danach zurück */
export interface Haltung { turm: number; heben: number; rueck: number; lenk: number; wahl: number; links: number; rechts: number; zeile: number; zweite: number }

/** Ein geladenes Modell in zwei Feinheiten, jede ein einziger Zeichenaufruf */
export class Modell {
  /** Körper für Schattenfugen und Lampenschatten */
  feld: Lichtfeld | null = null;
  readonly h: Haltung = { turm: 0, heben: 0, rueck: 0, lenk: 0, wahl: 0, links: 0, rechts: 0, zeile: 0, zweite: 0 };
  private readonly stapel: Batch[] = [];
  private readonly haltung: [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute][] = [];
  private readonly runde: number;
  private readonly roh: Uint16Array;
  /** Glied, an dem der Kopf hängt */
  private readonly kopf: number;
  /** vordere Lampen am Modell: seitlicher Abstand zur Mitte, Höhe, vorn; null = keine bemalten Gläser */
  readonly lampen: Ort | null;
  private readonly weg: { dispose(): void }[];
  constructor(readonly k: Kopf, daten: ArrayBuffer, ab: number, sh: Shared, bilder: THREE.Texture[], group: THREE.Group, name: string) {
    const roh = k.bewegung === undefined ? new Uint16Array(12) : new Uint16Array(daten, ab + k.bewegung, k.spalten * k.zeilen * 12);
    this.roh = roh; this.kopf = k.art === 'soldat' ? kopfglied(daten, ab, k) : -1;
    const feld = new THREE.DataTexture(roh, k.bewegung === undefined ? 3 : k.spalten * 3, k.bewegung === undefined ? 1 : k.zeilen, THREE.RGBAFormat, THREE.HalfFloatType); feld.needsUpdate = true;
    const fuelle = (o: Ort[], n: number): THREE.Vector3[] => Array.from({ length: n }, (_, i) => new THREE.Vector3(...(o[i] ?? [0, 0, 0])));
    const mehr = { uFeld: { value: feld }, uKette: { value: k.glied || 1 }, uTurm: { value: fuelle(k.turm, 4) }, uRohr: { value: fuelle(k.rohr, 8) }, uHell: { value: k.art === 'gebaeude' ? (name.startsWith('varnholt') ? 2.2 : 1.35) : 1.6 } };
    const stoff = material(sh, k, bilder[0]!, bilder[1]!, mehr), schatten = tiefe(k, mehr), cap = MENGE[k.art];
    this.lampen = k.art === 'fahrzeug' ? lampenAn(daten, ab, k) : null;
    this.runde = (k.glied || 0.1) * RUNDE; this.weg = [feld, stoff, schatten, ...bilder];
    for (const s of ['a', 'b'] as const) {
      const geo = netz(daten, ab, k.netz[s]);
      const paar = [0, 1].map((i) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(i ? 'iPose2' : 'iPose', a); return a; }) as [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute];
      const b = new Batch(geo, stoff, cap, true, schatten); b.mesh.name = name; group.add(b.mesh);
      this.stapel.push(b); this.haltung.push(paar);
    }
  }
  /** für die Bauvorschau */
  get umriss(): THREE.BufferGeometry { return this.stapel[1]!.geo; }
  /** Weg der Räder und Ketten, als Zahl klein gehalten */
  strecke(m: number): number { return ((m % this.runde) + this.runde) % this.runde; }
  /** Lage eines Punkts am Kopf (gemessen in der Grundhaltung) in dieser Zeile der Bewegung; false, wenn das Modell keinen Kopf hat */
  amKopf(zeile: number, x: number, y: number, z: number, aus: THREE.Matrix4): boolean {
    if (this.kopf < 0) return false;
    const o = (Math.floor(zeile) * this.k.spalten + this.kopf) * 12, f = (i: number): number => THREE.DataUtils.fromHalfFloat(this.roh[o + i]!);
    aus.set(f(0), f(1), f(2), f(3), f(4), f(5), f(6), f(7), f(8), f(9), f(10), f(11), 0, 0, 0, 1).multiply(VERSATZ.makeTranslation(x, y, z)); return true;
  }
  hat(clip: string): boolean { return clip in this.k.clips; }
  dauer(clip: string): number { return this.k.clips[clip]?.[2] ?? 1; }
  /** Zeile zu einem Zeitpunkt der Bewegung, 0..1; 0 = Ruhe, falls es sie nicht gibt */
  zeile(clip: string, t: number): number { const c = this.k.clips[clip]; return c ? c[0] + Math.min(Math.max(t, 0), 1) * (c[1] - 1) : 0; }
  /** Zeile einer Schleife nach so vielen Sekunden */
  schleife(clip: string, sekunden: number): number { const d = this.dauer(clip); return this.zeile(clip, (((sekunden % d) + d) % d) / d); }
  /** Mündung i, gemessen am Modell: seitlich, hoch, vor */
  mund(i: number, turm: number, heben: number): Ort {
    const m = this.k.mund[i % this.k.mund.length]!, r = this.k.rohr[m[1]], t = this.k.turm[m[0]]; let [, , x, y, z] = m;
    if (r) { const c = Math.cos(heben), s = Math.sin(heben), dy = y - r[1], dz = z - r[2]; y = r[1] + dy * c + dz * s; z = r[2] + dz * c - dy * s; }
    if (t) { const c = Math.cos(turm), s = Math.sin(turm), dx = x - t[0], dz = z - t[2]; x = t[0] + dx * c + dz * s; z = t[2] + dz * c - dx * s; }
    return [x, y, z];
  }
  push(grob: boolean, m: THREE.Matrix4, tint: ArrayLike<number>, glow: number): void {
    const i = grob ? 1 : 0, b = this.stapel[i]!, h = this.h;
    if (this.feld && h.wahl < 2) this.koerper(m, glow);
    if (b.push(m, tint, glow)) {
      const o = (b.n - 1) * 4, p = this.haltung[i]![0].array as Float32Array, q = this.haltung[i]![1].array as Float32Array;
      p[o] = h.turm; p[o + 1] = h.heben; p[o + 2] = h.rueck; p[o + 3] = h.lenk + 10 * h.wahl; q[o] = h.links; q[o + 1] = h.rechts; q[o + 2] = h.zeile; q[o + 3] = h.zweite;
    }
    h.turm = h.heben = h.rueck = h.lenk = h.wahl = h.links = h.rechts = h.zeile = h.zweite = 0;
  }
  private koerper(m: THREE.Matrix4, glow: number): void {
    const e = m.elements, g = Math.hypot(e[8]!, e[10]!) || 1, hoch = Math.hypot(e[4]!, e[5]!, e[6]!), y = e[13]!, [b, , l] = this.k.mass;
    if (this.k.art === 'soldat') { this.feld!.koerper(e[12]!, e[14]!, 0.3 * g, 0.3 * g, 0, 1, y, y + 0.45 * g, 0.5, 1); return; }
    const haus = this.k.art === 'gebaeude', oben = haus && glow < -0.5 ? Math.min(-1 - glow, this.k.hoch) : this.k.hoch * (haus ? 0.8 : 0.85);
    this.feld!.koerper(e[12]!, e[14]!, b * g * (haus ? 0.46 : 0.44), l * g * (haus ? 0.46 : 0.45), e[8]! / g, e[10]! / g, y, y + oben * hoch, haus ? 0.78 : 0.85, haus ? 0.1 : 0.4);
  }
  flush(): void { this.stapel.forEach((b, i) => { if (b.n) for (const a of this.haltung[i]!) upload(a, b.n); b.flush(); }); }
  dispose(): void { for (const b of this.stapel) { b.mesh.removeFromParent(); b.dispose(); } for (const x of this.weg) x.dispose(); }
}

/** Holt eine Datei. Nach einem Funkloch noch dreimal, erst dann gilt sie als nicht ladbar. */
export async function datei(url: string): Promise<Response> {
  for (const warte of [1000, 3000, 8000]) {
    try { const r = await fetch(url); if (r.ok) return r; } catch { /* gleich noch einmal */ }
    await new Promise((ok) => setTimeout(ok, warte));
  }
  const r = await fetch(url); if (!r.ok) throw new Error(url);
  return r;
}
export async function entpackt(url: string): Promise<ArrayBuffer> {
  const r = await datei(url); if (!r.body) throw new Error(url);
  return new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
}
export async function bild(url: string, halb: boolean): Promise<THREE.Texture> {
  const roh = await createImageBitmap(await (await datei(url)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  let b = roh; if (halb) { b = await createImageBitmap(roh, { resizeWidth: roh.width >> 1, resizeHeight: roh.height >> 1, resizeQuality: 'high', premultiplyAlpha: 'none' }); roh.close(); }
  const t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = halb ? 2 : 4; t.needsUpdate = true;
  t.addEventListener('dispose', () => b.close());
  return t;
}

/** Lädt Modelle, sobald sie zum ersten Mal gebraucht werden, höchstens vier zugleich */
export class Modelle {
  readonly group = new THREE.Group();
  private readonly da = new Map<string, Modell | null>();
  private readonly wartet: string[] = [];
  private readonly unterwegs = new Set<string>();
  private laeuft = 0;
  feld: Lichtfeld | null = null;
  private zu = false;
  /** halb: Bilder in halber Kantenlänge, für Handys */
  constructor(private readonly sh: Shared, private readonly halb = false) {}
  /** null, solange noch geladen wird, das Laden misslang oder es kein Modell gibt */
  holen(volk: FactionId, art: Kind | AufsatzId): Modell | null {
    const k = name(volk, art === 'attrappe' ? 'turm' : art); if (k === undefined) return null;
    const m = this.da.get(k); if (m !== undefined) return m;
    this.da.set(k, null); this.unterwegs.add(k); this.wartet.push(k); this.weiter();
    return null;
  }
  /** Lädt dieses Modell gerade oder wartet es darauf? */
  laedt(volk: FactionId, art: Kind): boolean { const k = name(volk, art === 'attrappe' ? 'turm' : art); return k !== undefined && this.unterwegs.has(k); }
  /** Wie viele Modelle noch geladen werden */
  get offen(): number { return this.laeuft + this.wartet.length; }
  private weiter(): void {
    while (this.laeuft < 4 && this.wartet.length && !this.zu) {
      const k = this.wartet.shift()!; this.laeuft++;
      void this.laden(k).catch(() => { /* dann bleiben die Baukastenteile */ }).finally(() => { this.unterwegs.delete(k); this.laeuft--; this.weiter(); });
    }
  }
  private async laden(k: string): Promise<void> {
    const [daten, farbe, form] = await Promise.all([entpackt(NETZE[`./modelle/${k}.bin`]!), bild(BILDER[`./modelle/${k}_farbe.webp`]!, this.halb), bild(BILDER[`./modelle/${k}_form.webp`]!, this.halb)]);
    if (this.zu) { farbe.dispose(); form.dispose(); return; }
    farbe.colorSpace = THREE.SRGBColorSpace;
    const n = new DataView(daten).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(daten, 4, n))) as Kopf;
    const m = new Modell(kopf, daten, 4 + n, this.sh, [farbe, form], this.group, k); m.feld = this.feld; this.da.set(k, m);
  }
  flush(): void { for (const m of this.da.values()) m?.flush(); }
  dispose(): void { this.zu = true; for (const m of this.da.values()) m?.dispose(); }
}
