import * as THREE from 'three';
import type { Tageszeit } from '../shared/types';
import { rng } from './geo';
import { SCHEINWERFER, STUFEN_LICHT } from './scheinwerfer';

/** Richtung ZUR Sonne: tief, von links hinten */
export const SUN = new THREE.Vector3(-0.72, 0.6, -0.28).normalize();
export const HAZE = new THREE.Color(0.04, 0.03, 0.027);

/** Lichtstimmung: Sonne oder Mond, Himmelslicht und wie hell die Fenster leuchten */
export interface Stimmung {
  sonne: [number, number, number]; farbe: number; kraft: number; himmel: number; boden: number; umgebung: number; gegen: number; belichtung: number; fenster: number; dunst: [number, number, number]; ferne: [number, number, number];
  /** Farbe von beleuchtetem Nebel, Spiegelung des Himmels auf Blech und Fenstern, Stärke der Scheinwerfer, Weichheit der Schatten */
  schwebe: [number, number, number]; glanz: number; lampen: number; weich: number;
}
export type StimmungName = Tageszeit;
export const STIMMUNG: Record<StimmungName, Stimmung> = {
  morgen: { sonne: [0.84, 0.42, -0.26], farbe: 0xffb6a0, kraft: 5.4, himmel: 0x8fb0f4, boden: 0x7c5c6c, umgebung: 1.25, gegen: 0.5, belichtung: 1.08, fenster: 0.55, dunst: [0.03, 0.033, 0.046], ferne: [0.62, 0.5, 0.54], schwebe: [0.5, 0.45, 0.5], glanz: 0.9, lampen: 0, weich: 1 },
  mittag: { sonne: [-0.34, 0.9, -0.3], farbe: 0xfff0da, kraft: 4.3, himmel: 0xa6c6f2, boden: 0x94735a, umgebung: 1.1, gegen: 0.4, belichtung: 0.95, fenster: 0, dunst: [0.036, 0.034, 0.034], ferne: [0.58, 0.56, 0.54], schwebe: [0.4, 0.425, 0.46], glanz: 1, lampen: 0, weich: 1 },
  abend: { sonne: [-0.82, 0.4, -0.34], farbe: 0xffa452, kraft: 6.2, himmel: 0x7ea6f0, boden: 0x8a5548, umgebung: 1.15, gegen: 0.5, belichtung: 1.08, fenster: 0.9, dunst: [0.03, 0.032, 0.042], ferne: [0.7, 0.42, 0.26], schwebe: [0.6, 0.45, 0.36], glanz: 1, lampen: 0, weich: 1 },
  nacht: { sonne: [-0.58, 0.62, -0.42], farbe: 0xa9c1f2, kraft: 1.9, himmel: 0x6c8ccc, boden: 0x333f5c, umgebung: 1, gegen: 0.6, belichtung: 1.16, fenster: 1.9, dunst: [0.012, 0.017, 0.034], ferne: [0.09, 0.13, 0.25], schwebe: [0.13, 0.17, 0.26], glanz: 0.3, lampen: 1, weich: 2.2 },
};

/** Uniforms, die sich alle Materialien teilen */
export interface Shared {
  uFow: { value: THREE.Texture };
  uNoise: { value: THREE.Texture };
  uSize: { value: number };
  uTime: { value: number };
  /** Baustoffe (baustoff.ts): Farbe und Form, eine Lage je Stoff */
  uBauF: { value: THREE.DataArrayTexture };
  uBauN: { value: THREE.DataArrayTexture };
  uSun: { value: THREE.Vector3 };
  uHaze: { value: THREE.Color };
  /** Dunst in der Ferne und Helligkeit der Fenster */
  uFern: { value: THREE.Color };
  uFenster: { value: number };
  /** Schneedecke 0..1; der Boden und alle Dächer lesen sie */
  uSchnee: { value: number };
  /** Wetter: Farbe und Dichte des Dunstes; Zug der Schwaden (Versatz x/y, Streckung quer zum Wind, Anteil) */
  uDunst: { value: THREE.Vector4 };
  uZug: { value: THREE.Vector4 };
  /** Spiegelung des Himmels und Helligkeit von Rauch und Staub, nachts gering */
  uGlanz: { value: number };
  /** 0..1: bei Dunkelheit heller, was Truppen aufgedeckt haben */
  uNacht: { value: number };
  /** Licht aller Lampen und Feuer von oben, Weg dorthin, Körper im Weg (lichtfeld.ts) und der Ausschnitt der Karte: Ecke x/z, 1/Breite, 1/Tiefe */
  uLicht: { value: THREE.Texture | null };
  uLichtZu: { value: THREE.Texture | null };
  uUmfeld: { value: THREE.Texture | null };
  /** 1 = es brennt mindestens eine Lampe; 1 = Umfeld ist gemalt; 1 = Lampen werfen Schatten */
  uLichtAn: { value: number };
  uUmfeldAn: { value: number };
  uStrahl: { value: number };
  /** Umgebung, die sich in Blech und Glas spiegelt: Himmel oben, am Horizont, Boden der Landschaft */
  uHimO: { value: THREE.Color };
  uHimH: { value: THREE.Color };
  uHimB: { value: THREE.Color };
  /** Staub dieser Landschaft, der sich auf Fahrzeuge legt */
  uStaub: { value: THREE.Color };
  uLichtRaum: { value: THREE.Vector4 };
  /** 1 = feinste Körnung und Risse im Boden, 0 = ohne */
  uKorn: { value: number };
}

/** Kachelbares Rauschen: R/G zwei Wolkenfelder, B/A Gefälle von R */
export function noiseTexture(): THREE.DataTexture {
  const n = 256, r = rng(77);
  const field = (oct: number[][]) => {
    const out = new Float32Array(n * n);
    for (const [cells, amp] of oct as [number, number][]) {
      const g = new Float32Array(cells * cells).map(() => r());
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const fx = (x / n) * cells, fy = (y / n) * cells;
        const ix = Math.floor(fx), iy = Math.floor(fy);
        let tx = fx - ix, ty = fy - iy;
        tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
        const x1 = (ix + 1) % cells, y1 = (iy + 1) % cells;
        const a = g[iy * cells + ix]! * (1 - tx) + g[iy * cells + x1]! * tx;
        const b = g[y1 * cells + ix]! * (1 - tx) + g[y1 * cells + x1]! * tx;
        out[y * n + x]! += (a * (1 - ty) + b * ty) * amp;
      }
    }
    let lo = 1e9, hi = -1e9;
    for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
    return out.map((v) => (v - lo) / (hi - lo));
  };
  const a = field([[5, 1], [11, 0.55], [23, 0.3], [47, 0.16], [97, 0.09]]);
  const b = field([[7, 1], [13, 0.6], [29, 0.35], [64, 0.25], [128, 0.2]]);
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x;
    const gx = a[y * n + ((x + 1) % n)]! - a[y * n + ((x + n - 1) % n)]!;
    const gy = a[((y + 1) % n) * n + x]! - a[((y + n - 1) % n) * n + x]!;
    data[i * 4] = a[i]! * 255; data[i * 4 + 1] = b[i]! * 255;
    data[i * 4 + 2] = Math.min(Math.max(128 + gx * 1100, 0), 255);
    data[i * 4 + 3] = Math.min(Math.max(128 + gy * 1100, 0), 255);
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true;
  return t;
}

/** Kriegsnebel + Dunst; wird in jedes Material eingesetzt */
export const FOW_GLSL = /* glsl */ `
uniform sampler2D uFow; uniform vec3 uFern; uniform float uFenster; uniform float uSize; uniform vec3 uHaze; uniform float uTime; uniform sampler2D uNoise; uniform vec4 uDunst; uniform vec4 uZug; uniform float uNacht;
#ifndef GW_DUNST
#define GW_DUNST 1.
#endif
// Nebel, Schneetreiben, Sand: die Schwaden ziehen als Schicht über dem Boden, darum trifft der Blick sie vor dem Gelände
vec3 gwDunst(vec3 c, vec3 p){
  if (uDunst.a < .002) return c;
  vec3 v = cameraPosition - p; float d = 1., h = 1.;
  if (uZug.w > .01) {
    vec2 q = p.xz + v.xz / max(v.y, 1.) * max(4. - p.y, 0.), b = vec2(q.x * .95 + q.y * .31, (q.y * .95 - q.x * .31) * uZug.z) * .011;
    float s = texture2D(uNoise, b - uZug.xy).r * .5 + texture2D(uNoise, b * 3. - uZug.xy * 3.6).g * .22 + texture2D(uNoise, b * .25 - uZug.xy * .3).g * .42;
    s = smoothstep(.40, .72, s); d = mix(1., .1 + 1.35 * s, uZug.w); h = .88 + .24 * s;
  }
  d *= mix(1., .5, smoothstep(2., 12., p.y)) + .5 * smoothstep(60., 170., length(v));
  return mix(c, uDunst.rgb * h, min(uDunst.a * d, .46) * GW_DUNST);
}
vec3 gwFow(vec3 c, vec3 p){
  float f = texture2D(uFow, p.xz / uSize).r;
  vec2 o = max(max(-p.xz, p.xz - uSize), 0.);
  f *= 1. - smoothstep(12., 58., length(o));
  float cd = distance(cameraPosition, p);
  c = gwDunst(mix(c, uFern, smoothstep(55., 170., cd) * .30), p);
  float seen = smoothstep(.06, .46, f), lit = smoothstep(.52, .96, f);
  float l = dot(c, vec3(.3,.55,.15));
  vec3 dim = mix(vec3(l), c, .5) * vec3(.34,.42,.56) + vec3(.004,.010,.020);
  vec3 un = uHaze * (.75 + .9 * texture2D(uNoise, p.xz * .008 + uTime * .0025).r);
  // Nachts hebt sich das Sichtfeld der eigenen Leute deutlich ab, Erkundetes bleibt lesbar
  return mix(un, mix(dim * (1. + .7 * uNacht), c * (1. + .4 * uNacht), lit), seen);
}`;

/**
 * Licht der Umgebung für alle Materialien.
 * gwLampen: Licht der Lampen, Feuer und Explosionen (lichtfeld.ts) auf einer Fläche. Der Weg zur Lampe wird in Schritten durch das Umfeld verfolgt; steht dort etwas Höheres, bleibt die Stelle dunkel.
 * gwHimmel: was sich in Richtung r spiegelt, je rauer, desto verwaschener. gwGlanz: Sonnenglanz nach Rauheit (GGX).
 */
const UMFELD_GLSL = /* glsl */ `
uniform sampler2D uLicht, uLichtZu, uUmfeld; uniform vec4 uLichtRaum; uniform float uLichtAn, uUmfeldAn, uStrahl; uniform vec3 uHimO, uHimH, uHimB, uStaub;
float gwRau = .7, gwLicht0 = 0.; vec3 gwF0 = vec3(.04);
float gwOffen(vec3 p){
  if (uUmfeldAn < .5) return 1.;
  vec4 u = texture2D(uUmfeld, (p.xz - uLichtRaum.xy) * uLichtRaum.zw); float h = p.y - 40. + u.b;
  return 1. - u.r * (1. - smoothstep(0., 1.9, h)) * (1. - smoothstep(.4, 2.6, -h));
}
vec3 gwLampen(vec3 farbe, vec3 n, vec3 p){
  if (uLichtAn < .5) return vec3(0.);
  vec2 uv = (p.xz - uLichtRaum.xy) * uLichtRaum.zw; vec4 t = texture2D(uLicht, uv); float s = max(t.r, max(t.g, t.b));
  if (s < .004) return vec3(0.);
  vec4 z = texture2D(uLichtZu, uv); z.xyz /= z.w; vec3 l = vec3(z.x, z.z - p.y, z.y); float d = length(l.xz), frei = 1.;
  vec4 hier = texture2D(uUmfeld, uv);
  if (uStrahl > .5 && uUmfeldAn > .5 && s > .02 && d > .6 && (hier.a < .5 || hier.g < p.y + 40.12 || p.y + hier.b < 40.22)) { // Wände des Körpers selbst bekommen ihr Licht ungehindert
    float o = .85 + .3 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711, .00584))));
    for (int i = 0; i < 9; i++) { float k = (float(i) + o) * .1; vec3 q = p + l * k * .84; frei = min(frei, 1. - smoothstep(.0, 1.1, texture2D(uUmfeld, (q.xz - uLichtRaum.xy) * uLichtRaum.zw).g - 40. - q.y)); }
    frei = mix(1., frei, .85 * smoothstep(.6, 1.8, d));
  }
  float kegel = clamp(t.a / s, 0., 1.), hoch = 1. - kegel * smoothstep(.6, 3.1, -l.y); // Abblendlicht reicht nur bis Kühlerhöhe
  l.y = mix(max(l.y, .42 * d), l.y, smoothstep(.5, 2., -l.y)); vec3 r = normalize(l);
  return t.rgb / (1. + .55 * s) * farbe * (.12 + max(dot(n, r), 0.)) * hoch * frei;
}
vec3 gwHimmel(vec3 r, float rau){
  float w = .06 + .55 * rau; vec3 c = mix(uHimH, uHimO, smoothstep(-.05, .75, r.y));
  if (rau < .5 && r.y > .05) c *= 1. + (texture2D(uNoise, r.xz / (r.y + .35) * .16 + uTime * .0011).r - .5) * 1.5 * (1. - 2. * rau); // Wolken
  return mix(uHimB, c, smoothstep(-w, w, r.y));
}
float gwGlanz(vec3 l, vec3 v, vec3 n){
  vec3 h = normalize(l + v); float a = max(gwRau * gwRau, .02), a2 = a * a, nh = max(dot(n, h), 0.), nl = max(dot(n, l), 0.), nv = max(dot(n, v), 0.), d = nh * nh * (a2 - 1.) + 1., k = a * .5;
  return min(a2 / (3.1416 * d * d) * .25 / ((nl * (1. - k) + k) * (nv * (1. - k) + k)), 14.);
}
vec3 gwSchlick(float c){ float q = 1. - c, q2 = q * q; return gwF0 + (max(vec3(1. - gwRau), gwF0) - gwF0) * q2 * q2 * q; }`;

const VERT_POS = /* glsl */ `
vec4 gwP = vec4(transformed, 1.);
#ifdef USE_INSTANCING
gwP = instanceMatrix * gwP;
#endif
vWP = (modelMatrix * gwP).xyz;`;

type Hook = (s: THREE.WebGLProgramParametersWithUniforms) => void;
/**
 * three.js liest für jeden Pixel 17 Schattenwerte, auch mitten im Licht oder mitten im Schatten. Das war am Handy der größte Posten des Bodens.
 * Sind Mitte und Ecken gleich hell, liegt keine Kante dazwischen: dann genügen diese fünf.
 */
export function schattenSparen(chunk: string): string {
  const t = (x: string, y: string) => `texture2DCompare( shadowMap, shadowCoord.xy + vec2( ${x}, ${y} ), shadowCoord.z )`;
  return chunk
    .replace(/shadow = \(\s*(?=texture2DCompare\( shadowMap, shadowCoord\.xy \+ vec2\( dx0, dy0 \))/, `shadow = ${t('0.0', '0.0')} + ${t('dx0', 'dy0')} + ${t('dx1', 'dy0')} + ${t('dx0', 'dy1')} + ${t('dx1', 'dy1')};
      if (shadow < 0.5 || shadow > 4.5) shadow = step(2.5, shadow); else shadow = (`);
}
THREE.ShaderChunk.shadowmap_pars_fragment = schattenSparen(THREE.ShaderChunk.shadowmap_pars_fragment);

/** Sonnenglanz nach Rauheit statt nach Phong */
export const PHONG = THREE.ShaderChunk.lights_phong_pars_fragment.replace(/BRDF_BlinnPhong\([^;]*\) \* material\.specularStrength/, 'gwGlanz( directLight.direction, geometryViewDir, geometryNormal ) * gwSchlick( max( dot( normalize( directLight.direction + geometryViewDir ), geometryViewDir ), 0. ) ) * material.specularStrength');

/** Hängt Weltposition und Kriegsnebel an ein eingebautes Material. */
export function patch<T extends THREE.Material>(mat: T, sh: Shared, key: string, extra?: Hook): T {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, sh);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform float uTime;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_POS);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + FOW_GLSL + UMFELD_GLSL)
      .replace('#include <lights_phong_pars_fragment>', PHONG)
      .replace('#include <aomap_fragment>', 'float gwAuf = gwOffen(vWP); reflectedLight.indirectDiffuse *= gwAuf; reflectedLight.directDiffuse *= .6 + .4 * gwAuf;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\n/*POST*/\ngl_FragColor.rgb += gwLampen(diffuseColor.rgb, inverseTransformDirection(normal, viewMatrix), vWP);\ngl_FragColor.rgb = gwFow(gl_FragColor.rgb, vWP);');
    extra?.(s);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/**
 * Soldaten sind ein einziges Netz je Truppengattung; bewegt wird im Vertex-Shader.
 * iPose = (Schrittphase, Schrittweite 0..1, Knien 0..1, Armwinkel), iPose2 = (Drehung des Oberkörpers, Rückstoß, Vorbeuge, -)
 */
const SOLDAT_GLSL = /* glsl */ `
attribute float aBone; attribute vec4 iPose; attribute vec4 iPose2;
vec2 gwRot(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(v.x * c + v.y * s, v.y * c - v.x * s); } // (y, z); a > 0 schwingt Hängendes nach vorn
void gwBone(inout vec3 p, inout vec3 n){
  float walk = iPose.y, kn = iPose.z, drop = .43 * kn;
  if (aBone > .5 && aBone < 4.5) {
    float right = step(2.5, aBone), ph = (iPose.x + right * .5) * 6.2832;
    float thigh = mix(sin(ph) * .78 * walk, mix(1.5, -.12, right), kn);
    float knee = -mix((.18 + 1.25 * max(cos(ph), 0.)) * walk, mix(1.5, 1.42, right), kn);
    if (abs(aBone - 2.) < .5 || aBone > 3.5) { p.yz = gwRot(p.yz - vec2(.45, 0.), knee) + vec2(.45, 0.); n.yz = gwRot(n.yz, knee); }
    p.yz = gwRot(p.yz - vec2(.86, 0.), thigh) + vec2(.86, 0.); n.yz = gwRot(n.yz, thigh);
  }
  if (aBone > 5.5) { p.yz = gwRot(p.yz - vec2(1.36, 0.), iPose.w) + vec2(1.36, -iPose2.y * .1); n.yz = gwRot(n.yz, iPose.w); }
  if (aBone > 4.5) {
    float lean = -(iPose2.z + .22 * walk - iPose2.y * .08);
    p.yz = gwRot(p.yz - vec2(.86, 0.), lean) + vec2(.86, 0.); n.yz = gwRot(n.yz, lean);
    p.xz = gwRot(p.xz, iPose2.x); n.xz = gwRot(n.xz, iPose2.x);
  }
  p.y += abs(cos(iPose.x * 6.2832)) * .07 * walk - drop;
}`;

/** Rotkanal eines Wracks: verkohlt statt Volksanstrich, Grünkanal = versandet 0..1 */
export const WRACK = 8;
/** Im Blaukanal steckt ebenso die Helligkeit der Scheinwerfer, 2 je Stufe. Volk steckt als 2, 4 oder 6 im Rotkanal der Instanzfarbe und bestimmt Anstrich und Wände. Soldaten mit w = 2 sind getarnt (heller Saum). */
export const VOLK = { halmark: 2, varnholt: 4, thalvor: 6 } as const;

/** Fahrzeuge, Gebäude, Soldaten: Fraktionsfarbe pro Instanz; Glanz, Glut und Tarnlack pro Vertex */
export function machineMaterial(sh: Shared, soldat = false): THREE.MeshPhongMaterial {
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 24, specular: 0xffdcb0, side: THREE.FrontSide });
  return patch(m, sh, soldat ? 'gw-soldat' : 'gw-machine', (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aMask; attribute vec4 iTint; varying vec4 vMask; varying vec4 vTint; varying vec3 vLP; varying float gwVolk; varying float gwLicht;' + (soldat ? SOLDAT_GLSL : GELENK))
      .replace('#include <beginnormal_vertex>', soldat ? 'vec3 gwPos = position, objectNormal = normal; gwBone(gwPos, objectNormal);' : 'vec3 gwPos = position;\n#include <beginnormal_vertex>\ngwGelenk(gwPos, objectNormal, aMask.w, iTint.w);')
      .replace('#include <begin_vertex>', 'vec3 transformed = gwPos;\n' + (soldat ? '' : KAPPE) + '\nvMask = aMask; vLP = position; gwVolk = floor(iTint.r * .5 + .01); gwLicht = floor(iTint.b * .5 + .01); vTint = vec4(iTint.r - gwVolk * 2., iTint.g, iTint.b - gwLicht * 2., iTint.a); gwLicht /= ' + STUFEN_LICHT.toFixed(1) + ';');
    // Einheiten und Gebäude stechen aus Nebel und Sturm heraus
    s.fragmentShader = '#define GW_DUNST .6\n' + s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlanz; varying vec4 vMask; varying vec4 vTint; varying vec3 vLP; varying float gwVolk; varying float gwLicht;')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        ${soldat ? `if (vTint.w < .999 && fract(52.9829 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711, .00584)))) > vTint.w) discard;` : ''}
        vec4 gD = texture2D(uNoise, vLP.xz * .13 + vLP.y * vec2(.09, .06));
        float gLk = step(.02, vMask.w) * (1. - step(.12, vMask.w)), gWd = gLk * step(.07, vMask.w), gVk = floor(gwVolk + .5);
        float gHell = dot(diffuseColor.rgb, vec3(.3, .55, .15));
        if (gVk < 1.5) { // Halmark: heller, sauberer Anstrich
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb * vec3(1.26, 1.29, 1.24), vec3(.80, .79, .73) * (.45 + gHell), gWd), gLk * step(.5, gVk)); }
        else if (gVk < 2.5) { // Varnholt: dunkler Stahl mit Rost, Wände aus Ziegeln
          vec3 st = mix(vec3(.23, .22, .23), vec3(.46, .20, .09), smoothstep(.5, .72, gD.r) * ${soldat ? '.0' : '.85'}) * (.35 + gHell * 2.1);
          vec2 zq = vec2(vLP.x + vLP.z, vLP.y) * vec2(2.4, 5.); float zr = floor(zq.y); zq.x += mod(zr, 2.) * .5; vec2 zf = abs(fract(zq) - .5);
          float zw = clamp(fwidth(zq.y) * 1.5, 0., 1.), zm = max(smoothstep(.40, .46, zf.y), smoothstep(.44, .48, zf.x)) * (1. - zw);
          vec3 zi = mix(vec3(.40, .13, .075) * (.75 + .5 * fract(sin(dot(floor(zq), vec2(12.9, 78.2))) * 43758.5)), vec3(.42, .36, .30), zm);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(st, zi, gWd), gLk); }
        else if (gVk > 3.5) { // Wrack: Ruß, blanke Brandstellen, Rost, zuletzt Sand
          vec3 ru = mix(vec3(.028, .025, .024), vec3(.15, .065, .03), smoothstep(.46, .7, gD.r)); ru = mix(ru, vec3(.15, .14, .135), smoothstep(.62, .8, gD.g) * .7);
          diffuseColor.rgb = mix(ru * (.7 + gHell * 1.3), vec3(.50, .36, .22), clamp(vTint.g * 1.2 * smoothstep(1.6, .2, vLP.y - vTint.g * 1.4), 0., 1.)); }
        else { // Thalvor: glattes dunkles Blech mit feinen Fugen
          vec3 bl = vec3(.115, .145, .19) * (.5 + gHell * 2.2);
          vec2 fq = abs(fract(vec2(vLP.x + vLP.z, vLP.y) * vec2(.9, 1.5)) - .5); float fw = fwidth(vLP.y) * 1.5;
          bl *= 1. - gWd * .55 * smoothstep(.485 - fw, .5, max(fq.x, fq.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, bl, gLk); }
        if (gVk < 3.5) diffuseColor.rgb *= mix(vec3(1.), vTint.rgb * 1.25 + .02, vMask.x);
        // Tarnflecken: bei Thalvor kaum, auf Wänden gar nicht
        diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.60,.64,.56), vec3(1.), smoothstep(.45, .53, gD.g)), gLk * (1. - gWd) * (gVk > 3.5 ? 0. : gVk > 2.5 ? .15 : ${soldat ? '.5' : '.75'}));
        diffuseColor.rgb *= .84 + .3 * gD.r;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.40,.27,.17), (1. - smoothstep(.1, 1.1, vLP.y)) * (gVk > 2.5 || gVk > .5 && gVk < 1.5 ? .22 : .38) * smoothstep(.2, .7, gD.r) * (1. - smoothstep(.24, .29, vMask.z)));
        ${soldat ? '' : `if (vTint.w < -.5) { // Rohbau: Beton und Grundierung, der Deckel zeigt Decke mit Schalungsraster
          float gOb = step(-1.03 - vTint.w, vLP.y); vec2 gR2 = abs(fract(vLP.xz * 1.1) - .5);
          diffuseColor.rgb = mix(mix(diffuseColor.rgb, vec3(.40, .37, .33), .62), mix(vec3(.50, .47, .42), vec3(.24, .20, .16), smoothstep(.42, .47, max(gR2.x, gR2.y))) * (.8 + .4 * gD.r), gOb); }
        float w = fwidth(vMask.w) * 45.;
        if (vMask.w > .19) { float q = fract((vMask.w - .2) * 45. + vTint.w);
          diffuseColor.rgb *= mix(mix(1.35, .35, smoothstep(.5 - w, .5 + w, abs(q * 2. - 1.))), .8, smoothstep(.4, 1., w)); }`}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (vTint.w < -.5) normal = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));')
      .replace('#include <specularmap_fragment>', 'float specularStrength = 1.; gwRau = clamp(.86 - .62 * vMask.z - gLk * step(2.5, gVk) * .2 + (gD.g - .5) * .3, .16, .95); gwF0 = mix(vec3(.04), diffuseColor.rgb, smoothstep(.2, .8, vMask.z) * .8);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1., .43, .11) * uFenster * step(abs(vMask.z - .77), .004) * step(gVk, 3.5) * step(-.5, vTint.w) * (.7 + .5 * gD.r);\ntotalEmissiveRadiance += gVk > 3.5 ? vec3(1.6, .28, .04) * smoothstep(.60, .74, gD.g) * step(vTint.w, 1.5) * vTint.w * (1. - smoothstep(.4, 2.2, vLP.y)) : diffuseColor.rgb * vMask.y * max(vTint.w, 0.) * 1.5;' + (soldat ? '' : `\nif (gVk < 3.5 && abs(vMask.w - ${SCHEINWERFER}) < .003) totalEmissiveRadiance += vec3(3.2, 2.5, 1.5) * gwLicht;`))
      .replace('/*POST*/', /* glsl */ `
        vec3 gN = inverseTransformDirection(normal, viewMatrix);
        vec3 gV = normalize(cameraPosition - vWP);
        vec3 gR = reflect(-gV, gN);
        gl_FragColor.rgb += gwHimmel(gR, gwRau) * gwSchlick(max(dot(gN, gV), 0.)) * gwAuf * (gVk > 3.5 ? .3 : 1.);
        // Scheiben von Fahrzeugen und Hubschraubern (KANZEL) spiegeln den Himmel, statt wie Fenster zu leuchten
        if (gVk < 3.5) gl_FragColor.rgb += gwHimmel(gR, .05) * step(abs(vMask.z - .86), .004) * (.12 + .7 * pow(max(1. - max(dot(gN, gV), 0.), 0.), 2.));
        gl_FragColor.rgb += vec3(.55,.62,.72) * pow(max(1. - max(dot(gN, gV), 0.), 0.), 3.) * ${soldat ? '.10' : '.07'} * (2.6 - 1.6 * uGlanz); // nachts hebt der helle Saum Einheiten vom Boden ab
        ${soldat ? `// getarnt: heller, kühler Saum. Der Körper bleibt ganz, sonst sieht man die eigenen Leute nicht (die gegnerischen zeichnet niemand)
        if (vTint.w > 1.5) gl_FragColor.rgb = gl_FragColor.rgb * 1.12 + vec3(.03, .07, .08) + vec3(.35, .75, .85) * pow(max(1. - max(dot(gN, gV), 0.), 0.), 2.) * (.55 + .15 * sin(uTime * 2.4 + vWP.y * 3.));` : ''}`);
  });
}

/**
 * Bewegliche Teile innerhalb eines Netzes, damit sie keinen eigenen Zeichenaufruf kosten: iTint.w = 10 + Winkel.
 * LUEFTER dreht um die Hochachse des Kraftwerkslüfters, TOR rollt am Fahrzeugwerk hoch
 * (statt eines Winkels 0..1), STIEL knickt am Ende des Baggerarms.
 */
export const LUEFTER = 0.13, TOR = 0.145, STIEL = 0.16;
const GELENK = /* glsl */ `
void gwGelenk(inout vec3 p, inout vec3 n, float art, float w){
  if (art < .11 || art > .18) return;
  float a = w > 5. ? w - 10. : art > .152 ? 1.1 : 0., c = cos(a), s = sin(a);
  if (art < .137) { p.xz -= vec2(-1.15, -.75); p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s) + vec2(-1.15, -.75); n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s); }
  else if (art < .152) p.y = 2.68 + (p.y - 2.68) * (1. - .86 * a);
  else { p.z -= 2.7; p.yz = vec2(p.y * c - p.z * s, p.y * s + p.z * c) + vec2(0., 2.7); n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c); }
}`;

/** Gebäude im Bau: iTint.w = -(1 + Bauhöhe). Alles darüber wird auf die Bauhöhe gedrückt und bildet so einen sauberen Deckel. */
const KAPPE = 'if (iTint.w < -.5) transformed.y = min(transformed.y, -1. - iTint.w);';
export function bauDepth(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iTint; attribute vec4 aMask;' + GELENK).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 gwN = vec3(0., 1., 0.); gwGelenk(transformed, gwN, aMask.w, iTint.w);\n' + KAPPE);
  };
  m.customProgramCacheKey = () => 'gw-bau-tiefe';
  return m;
}

/** Schatten der Soldaten braucht dieselbe Bewegung wie das Bild */
export function soldatDepth(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>' + SOLDAT_GLSL)
      .replace('#include <begin_vertex>', 'vec3 transformed = position, gwN = vec3(0., 1., 0.); gwBone(transformed, gwN);');
  };
  m.customProgramCacheKey = () => 'gw-soldat-tiefe';
  return m;
}

/** Deko: matte Vertexfarben, optional im Wind schwingend */
export function propMaterial(sh: Shared, sway: boolean): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: sway ? THREE.DoubleSide : THREE.FrontSide });
  return patch(m, sh, sway ? 'gw-prop-sway' : 'gw-prop', (s) => {
    // Halme von beiden Seiten gleich hell
    if (sway) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', 'normal = normalize(vNormal);');
    if (sway) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float gwO = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .5;
      float gwK = position.y * position.y * .16;
      transformed.x += sin(uTime * 2.1 + gwO + position.y) * gwK; transformed.z += cos(uTime * 1.7 + gwO) * gwK * .7;`);
  });
}

/** Bauvorschau */
export function ghostMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: true,
    uniforms: { uC: { value: new THREE.Color() }, uT: { value: 0 } },
    vertexShader: /* glsl */ `varying vec3 vN; varying vec3 vP; varying vec3 vC; attribute vec3 color;
      void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.); vP = w.xyz; vC = color; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `uniform vec3 uC; uniform float uT; varying vec3 vN; varying vec3 vP; varying vec3 vC;
      void main(){ vec3 V = normalize(cameraPosition - vP); float r = pow(max(1. - abs(dot(normalize(vN), V)), 0.), 1.6);
        float li = .45 + .55 * max(dot(vN, normalize(vec3(-.7,.7,.1))), 0.);
        float b = .9 + .1 * sin(vP.y * 9. - uT * 5.);
        gl_FragColor = vec4(uC * (li * (.18 + dot(vC, vec3(.28))) + r * .5) * b, .66 + r * .3);
        #include <colorspace_fragment>
      }`,
  });
}

/** Instanzierter Bauteil-Stapel: pro Bild neu gefüllt, ohne Allokation. */
export class Batch {
  readonly mesh: THREE.InstancedMesh;
  private readonly tint: THREE.InstancedBufferAttribute;
  private readonly pose: [THREE.InstancedBufferAttribute, THREE.InstancedBufferAttribute] | null = null;
  n = 0;
  constructor(readonly geo: THREE.BufferGeometry, mat: THREE.Material, readonly cap: number, shadow = true, depth?: THREE.Material, pose = false) {
    if (pose) {
      this.pose = [new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4)];
      this.pose.forEach((a, i) => { a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(i ? 'iPose2' : 'iPose', a); });
    }
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.tint.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('iTint', this.tint);
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    if (depth) this.mesh.customDepthMaterial = depth;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = shadow; this.mesh.receiveShadow = true;
    this.mesh.count = 0; this.mesh.visible = false;
    this.mesh.matrixAutoUpdate = false;
  }
  push(m: THREE.Matrix4, tint: ArrayLike<number>, glow: number): boolean {
    if (this.n >= this.cap) return false;
    const a = this.mesh.instanceMatrix.array as Float32Array, e = m.elements, o = this.n * 16;
    for (let i = 0; i < 16; i++) a[o + i] = e[i]!;
    const t = this.tint.array as Float32Array, p = this.n * 4;
    t[p] = tint[0]!; t[p + 1] = tint[1]!; t[p + 2] = tint[2]!; t[p + 3] = glow;
    this.n++;
    return true;
  }
  /** Haltung des zuletzt eingereihten Soldaten */
  setPose(phase: number, walk: number, kneel: number, arms: number, twist: number, kick: number, lean: number): void {
    const o = (this.n - 1) * 4, a = this.pose![0].array as Float32Array, b = this.pose![1].array as Float32Array;
    a[o] = phase; a[o + 1] = walk; a[o + 2] = kneel; a[o + 3] = arms; b[o] = twist; b[o + 1] = kick; b[o + 2] = lean;
  }
  /** Körper, die kleiner als mass sind, weglassen; mindestens ein Viertel des Modells bleibt */
  fein(mass: number): void {
    const l = this.geo.userData.stufen as { mass: number; bis: number }[] | undefined; if (!l?.length) return;
    const all = l[l.length - 1]!.bis; let n = 0;
    for (const t of l) { if (t.mass < mass && n >= all * 0.25) break; n = t.bis; }
    this.geo.setDrawRange(0, n);
  }
  flush(): void {
    this.mesh.count = this.n; this.mesh.visible = this.n > 0;
    if (this.n) { upload(this.mesh.instanceMatrix, this.n); upload(this.tint, this.n); if (this.pose) { upload(this.pose[0], this.n); upload(this.pose[1], this.n); } }
    this.n = 0;
  }
  dispose(): void { this.geo.dispose(); this.mesh.dispose(); }
}

/** Nur den benutzten Teil eines Instanzpuffers hochladen */
export function upload(a: THREE.BufferAttribute, n: number): void {
  const r = a.updateRanges as { start: number; count: number }[];
  if (r.length) r[0]!.count = n * a.itemSize; else r.push({ start: 0, count: n * a.itemSize });
  a.needsUpdate = true;
}
