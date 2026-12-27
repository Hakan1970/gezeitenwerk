/**
 * Landschaft aus gescannten Vorlagen: Felsen, Felswände, Nadelbäume und Bodenbilder (tools/landschaft, Quellen dort in quellen.md).
 * Solange die Bilder laden, zeigt der Boden einen Ersatz; misslingt es, setzt ground.ts die gebauten Körper.
 */
import * as THREE from 'three';
import type { MapKind } from '../shared/types';
import { rng } from './geo';
import { patch, type Shared } from './materials';
import { bild, entpackt } from './modelle';

/** Landschaften, die schon umgestellt sind */
export interface Stil { /** Ton der Felsen */ fels: string; /** Bilder für Hang und Boden */ hang: string; boden: string; /** Bäume und Büsche je 160 x 160 m */ baeume: number; buesche: number; horste: number; /** Anteil Fichten: true = gemischter Wald */ fichten: boolean }
export const STIL: Partial<Record<MapKind, Stil>> = {
  hochgebirge: { fels: 'vec3(.70, .76, .84)', hang: 'fels', boden: 'geroell', baeume: 640, buesche: 240, horste: 700, fichten: true },
  paesse: { fels: 'vec3(1.12, .76, .54)', hang: 'bank', boden: 'schotter', baeume: 110, buesche: 260, horste: 900, fichten: false },
};
export const NATUR: ReadonlySet<MapKind> = new Set(Object.keys(STIL) as MapKind[]);

const DATEI = import.meta.glob<string>('./natur/*', { eager: true, query: '?url', import: 'default' });
const ort = (n: string): string => { const u = DATEI[`./natur/${n}`]; if (!u) throw new Error(n); return u; };

export type Fels = 'wand' | 'hang' | 'stufe' | 'block' | 'klotz' | 'stein' | 'brocken';
export type Pflanze = 'fichte' | 'kiefer' | 'latsche' | 'horst';
export interface Stein { art: Fels; geo: THREE.BufferGeometry; mass: [number, number, number] }
/** Von den beiden Sätzen kleiner Steine genügen wenige Formen, jede kostet einen Zeichenaufruf */
const HOECHSTENS: Partial<Record<Fels, number>> = { stein: 3, brocken: 2, block: 0 };

/** Bilder des Bodens; bis sie da sind, ein einzelner grauer Punkt */
export interface Bodenbilder { uFelsF: THREE.IUniform; uFelsN: THREE.IUniform; uGerF: THREE.IUniform; uGerN: THREE.IUniform; uSchneeN: THREE.IUniform }
const punkt = (r: number, g: number, b: number): THREE.DataTexture => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; };

export class Natur {
  readonly boden: Bodenbilder = { uFelsF: { value: punkt(110, 110, 110) }, uFelsN: { value: punkt(128, 128, 128) }, uGerF: { value: punkt(105, 105, 95) }, uGerN: { value: punkt(128, 128, 128) }, uSchneeN: { value: punkt(128, 128, 128) } };
  readonly steine: Stein[] = [];
  readonly geos = {} as Record<Pflanze, THREE.BufferGeometry>;
  felsStoff!: THREE.Material; blattStoff!: THREE.Material; blattTiefe!: THREE.Material;
  private zu = false;
  private readonly weg: { dispose(): void }[] = [];
  constructor(private readonly sh: Shared, private readonly halb: boolean, readonly stil: Stil) { for (const u of Object.values(this.boden) as THREE.IUniform[]) this.weg.push(u.value as THREE.Texture); }

  async laden(): Promise<boolean> {
    const farbig = async (n: string) => { const t = await bild(ort(n), this.halb); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const kachel = (t: THREE.Texture) => { if (this.halb) t.anisotropy = 1; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
    const [daten, fF, fN, pF, bF, bN, gF, gN, sN] = await Promise.all([entpackt(ort('felsen.bin')), farbig('felsen_farbe.webp'), bild(ort('felsen_form.webp'), this.halb), farbig('pflanzen.webp'),
      farbig(`${this.stil.hang}_farbe.webp`), bild(ort(`${this.stil.hang}_form.webp`), this.halb), farbig(`${this.stil.boden}_farbe.webp`), bild(ort(`${this.stil.boden}_form.webp`), this.halb), bild(ort('schnee_form.webp'), false)]);
    const alle = [fF, fN, pF, bF, bN, gF, gN, sN]; this.weg.push(...alle);
    if (this.zu) { for (const t of alle) t.dispose(); return false; }
    this.boden.uFelsF.value = kachel(bF); this.boden.uFelsN.value = kachel(bN); this.boden.uGerF.value = kachel(gF); this.boden.uGerN.value = kachel(gN); this.boden.uSchneeN.value = kachel(sN);
    this.lies(daten);
    this.felsStoff = felsMaterial(this.sh, fF, fN, this.stil.fels); this.blattStoff = blattMaterial(this.sh, pF);
    this.blattTiefe = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: pF, alphaTest: 0.35, side: THREE.DoubleSide });
    this.geos.fichte = fichte(this.halb ? 8 : 11); this.geos.kiefer = kiefer(); this.geos.latsche = latsche(); this.geos.horst = horst();
    this.weg.push(this.felsStoff, this.blattStoff, this.blattTiefe, ...Object.values(this.geos), ...this.steine.map((s) => s.geo));
    return true;
  }
  private lies(daten: ArrayBuffer): void {
    const n = new DataView(daten).getUint32(0, true), ab = 4 + n, zahl: Partial<Record<Fels, number>> = {};
    const kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(daten, 4, n))) as { art: Fels; mass: [number, number, number]; skala: number; punkte: number; ecken: number; ab: number }[];
    for (const k of kopf) {
      const z = (zahl[k.art] = (zahl[k.art] ?? 0) + 1); if (z > (HOECHSTENS[k.art] ?? 9)) continue;
      const g = new THREE.BufferGeometry(), p = k.punkte, o = ab + k.ab, q = new Int16Array(daten, o, p * 4), pos = new Float32Array(p * 3);
      for (let i = 0; i < p; i++) for (let j = 0; j < 3; j++) pos[i * 3 + j] = q[i * 4 + j]! * k.skala;
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(daten, o + p * 8, p * 4), 4, true));
      g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(daten, o + p * 12, p * 2), 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(daten, o + p * 16, k.ecken), 1));
      this.steine.push({ art: k.art, geo: g, mass: k.mass });
    }
  }
  dispose(): void { this.zu = true; for (const x of this.weg) x.dispose(); }
}

/** Gescannter Fels, von der Landschaft getönt; Schnee liegt auf allem, was nach oben schaut */
function felsMaterial(sh: Shared, farbe: THREE.Texture, form: THREE.Texture, ton: string): THREE.MeshLambertMaterial {
  // Die Felsen sind unten offen: Schatten von der Vorderseite, sonst bleibt am Fuß ein heller Streifen
  return patch(new THREE.MeshLambertMaterial({ map: farbe, normalMap: form, normalScale: new THREE.Vector2(1.1, -1.1), shadowSide: THREE.DoubleSide }), sh, 'gw-natur-fels-' + ton, (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFuss;').replace('#include <project_vertex>', '#include <project_vertex>\nvFuss = vWP.y - instanceMatrix[3].y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSchnee; varying float vFuss;')
      .replace('#include <map_fragment>', 'vec4 gD = texture2D(uNoise, vWP.xz * .07 + vWP.y * vec2(.05, .03));\ndiffuseColor.rgb = texture2D(map, vMapUv).rgb * ' + ton + ' * (.78 + .44 * gD.r);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `vec3 mapN; mapN.xy = texture2D(normalMap, vNormalMapUv).xy * 2. - 1.; mapN.z = sqrt(max(1. - dot(mapN.xy, mapN.xy), .05)); mapN.xy *= normalScale; vec3 glattN = normal; normal = normalize(tbn * mapN);
        if (uSchnee > 0.) { float ob = inverseTransformDirection(normal, viewMatrix).y * .65 + inverseTransformDirection(glattN, viewMatrix).y * .35;
          float sl = smoothstep(.60, .74, ob + (gD.g - .5) * .30 + (uSchnee - .6) * .35 - smoothstep(.5, .0, uSchnee)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.61,.64,.685), sl * .96); normal = normalize(mix(normal, glattN, sl * .7)); }`);
  });
}

/**
 * Zweige, Gras und Rinde aus einem Bild. Die Normalen zeigen aus der Krone heraus, damit ein Baum als Körper Licht und Schatten bekommt.
 * Kleiner werdende Bilder verlieren Deckung, darum wächst die Deckkraft mit der Verkleinerung.
 */
function blattMaterial(sh: Shared, bilder: THREE.Texture): THREE.MeshLambertMaterial {
  return patch(new THREE.MeshLambertMaterial({ map: bilder, vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: true }), sh, 'gw-natur-blatt', (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vOben; varying float vTon;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vOben = normalize(mat3(instanceMatrix) * normal).y; vTon = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
        float gwO = instanceMatrix[3].x * .7 + instanceMatrix[3].z * .5, gwK = position.y * position.y * .0022;
        transformed.x += sin(uTime * 1.5 + gwO) * gwK; transformed.z += cos(uTime * 1.2 + gwO) * gwK * .7;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSchnee; varying float vOben; varying float vTon;')
      .replace('#include <map_fragment>', /* glsl */ `vec4 gF = texture2D(map, vMapUv, -1.4); vec2 gT = vMapUv * vec2(textureSize(map, 0)); float gL = max(.5 * log2(max(dot(dFdx(gT), dFdx(gT)), dot(dFdy(gT), dFdy(gT)))), 0.) - 1.4;
        float gA = gF.a * (1. + max(gL, 0.) * .16); gA = clamp((gA - .40) / max(fwidth(gA), .0001) + .5, 0., 1.); if (gA < .1) discard;
        diffuseColor = vec4(gF.rgb, gA);`)
      .replace('#include <color_fragment>', /* glsl */ `bool rinde = vMapUv.y > .853 && vMapUv.x > .5; float gHell = dot(gF.rgb, vec3(.3, .55, .15));
        if (!rinde) diffuseColor.rgb *= vMapUv.y < .5 ? mix(vec3(.62, .82, .70), vec3(.92, 1.0, .74), vTon) : vMapUv.x < .5 ? mix(vec3(.50, .72, .56), vec3(.72, .86, .60), vTon) : vec3(.74, .72, .60);
        diffuseColor.rgb *= vColor.rgb;
        if (uSchnee > 0. && !rinde) { float sn = texture2D(uNoise, vWP.xz * .37 + vWP.y * vec2(.21, .13)).g * .55 + texture2D(uNoise, vWP.xz * .11).r * .25 + gHell * 1.1;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62,.655,.70), smoothstep(.52, .74, sn + (uSchnee - .3) * .42 + (vColor.g - .8) * .5) * smoothstep(.1, .6, vOben) * .85); }`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(vNormal);');
  });
}

/* ---- Bäume aus Zweigkarten ---- */
type UV = [u0: number, v0: number, u1: number, v1: number];
const AST: Record<'fichteA' | 'fichteB' | 'kiefer' | 'gras', UV> = { fichteA: [0, 0, 0.5, 0.488], fichteB: [0.5, 0, 1, 0.488], kiefer: [0, 0.5, 0.5, 0.988], gras: [0.506, 0.506, 0.994, 0.826] };
class Karten {
  private readonly p: number[] = []; private readonly n: number[] = []; private readonly u: number[] = []; private readonly c: number[] = []; private readonly ix: number[] = [];
  /** cy: Mitte der Krone, von dort zeigen die Normalen nach außen */
  constructor(private readonly cy: number, private readonly hoch = 0.75) {}
  private ecke(x: number, y: number, z: number, u: number, v: number, hell: number): number {
    const l = Math.hypot(x, z) || 1, dy = (y - this.cy) * 0.25 + this.hoch, nx = x / l * 0.8, nz = z / l * 0.8, k = Math.hypot(nx, dy, nz);
    this.p.push(x, y, z); this.n.push(nx / k, dy / k, nz / k); this.u.push(u, v); this.c.push(hell, hell, hell); return this.p.length / 3 - 1;
  }
  /** Ast vom Stamm nach außen: a Richtung, neig Steigung, len, breit; längs der Mitte geknickt, die Seiten hängen */
  ast(uv: UV, y: number, a: number, neig: number, len: number, breit: number, hell: number, haengt = 0.18, x0 = 0, z0 = 0): void {
    const c = Math.cos(a), s = Math.sin(a), cn = Math.cos(neig), sn = Math.sin(neig), [u0, v0, u1, v1] = uv, um = (u0 + u1) / 2;
    const P = (t: number, q: number, u: number, h: number) => { const r = len * t * cn, b = q * breit / 2; return this.ecke(x0 + c * r - s * b, y + len * t * sn - Math.abs(q) * haengt * breit, z0 + s * r + c * b, u, v1 + (v0 - v1) * t, h); };
    const i = [P(0, -1, u0, hell * 0.55), P(0, 0, um, hell * 0.5), P(0, 1, u1, hell * 0.55), P(1, -1, u0, hell), P(1, 0, um, hell), P(1, 1, u1, hell)] as const;
    this.ix.push(i[0], i[1], i[4], i[0], i[4], i[3], i[1], i[2], i[5], i[1], i[5], i[4]);
  }
  /** aufrechte Karte durch die Achse */
  steh(uv: UV, y: number, a: number, h: number, breit: number, hell: number, x0 = 0, z0 = 0, unten = 0.55): void {
    const c = Math.cos(a) * breit / 2, s = Math.sin(a) * breit / 2, [u0, v0, u1, v1] = uv;
    const A = this.ecke(x0 - c, y, z0 - s, u0, v1, hell * unten), B = this.ecke(x0 + c, y, z0 + s, u1, v1, hell * unten), C = this.ecke(x0 + c, y + h, z0 + s, u1, v0, hell), D = this.ecke(x0 - c, y + h, z0 - s, u0, v0, hell);
    this.ix.push(A, B, C, A, C, D);
  }
  stamm(y0: number, y1: number, r0: number, r1: number, hell: number, seiten = 5): void {
    for (let i = 0; i < seiten; i++) {
      const a = (i / seiten) * 6.2832, b = ((i + 1) / seiten) * 6.2832, u = 0.52 + (i / seiten) * 0.4, w = 0.52 + ((i + 1) / seiten) * 0.4;
      const A = this.ecke(Math.cos(a) * r0, y0, Math.sin(a) * r0, u, 0.99, hell), B = this.ecke(Math.cos(b) * r0, y0, Math.sin(b) * r0, w, 0.99, hell), C = this.ecke(Math.cos(b) * r1, y1, Math.sin(b) * r1, w, 0.87, hell), D = this.ecke(Math.cos(a) * r1, y1, Math.sin(a) * r1, u, 0.87, hell);
      this.ix.push(A, D, C, A, C, B);
    }
  }
  fertig(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.ix); return g;
  }
}
function fichte(lagen: number): THREE.BufferGeometry {
  const k = new Karten(2.6), q = rng(21); k.stamm(-0.5, 4.6, 0.15, 0.03, 1.1);
  let dreh = 0;
  for (let i = 0; i < lagen; i++) {
    const t = i / (lagen - 1), y = 0.75 + 4.2 * t, r = 1.62 * Math.pow(1 - t, 0.8) + 0.3, n = t < 0.45 ? 5 : t < 0.8 ? 4 : 3; dreh += 0.7;
    for (let j = 0; j < n; j++) k.ast(q() < 0.5 ? AST.fichteA : AST.fichteB, y + (q() - 0.5) * 0.16, dreh + (j / n) * 6.2832 + (q() - 0.5) * 0.35, -0.38 + 0.85 * t + (q() - 0.5) * 0.14, r * (0.88 + q() * 0.24), r * (t > 0.8 ? 1 : 1.12), 0.72 + 0.5 * t);
  }
  k.steh(AST.fichteA, 4.7, 0.4, 0.95, 0.5, 1.2); k.steh(AST.fichteB, 4.7, 1.97, 0.95, 0.5, 1.2);
  return k.fertig();
}
function kiefer(): THREE.BufferGeometry {
  const k = new Karten(3.4), q = rng(5); k.stamm(-0.5, 4.3, 0.17, 0.05, 1.5);
  for (const [y, r, n, neig, h] of [[1.7, 1.25, 3, 0.0, 0.7], [2.45, 1.75, 4, 0.08, 0.8], [3.2, 1.65, 4, 0.2, 0.95], [3.85, 1.35, 4, 0.36, 1.1], [4.3, 0.95, 3, 0.7, 1.25]] as const)
    for (let j = 0; j < n; j++) k.ast(AST.kiefer, y + (q() - 0.5) * 0.3, y * 2.1 + (j / n) * 6.2832 + (q() - 0.5) * 0.5, neig + (q() - 0.5) * 0.2, r * (0.8 + q() * 0.4), r * 1.05, h);
  k.steh(AST.kiefer, 4.0, 0.3, 1.0, 0.9, 1.2);
  return k.fertig();
}
/** Bergkiefer als niedriger Busch */
function latsche(): THREE.BufferGeometry {
  const k = new Karten(0.1, 0.95), q = rng(12);
  for (let j = 0; j < 7; j++) k.ast(AST.kiefer, 0.02, j * 0.8976 + q() * 0.4, 0.42 + q() * 0.25, 1.0 + q() * 0.3, 1.0, 0.85, 0.12);
  for (let j = 0; j < 4; j++) k.ast(AST.kiefer, 0.12, j * 1.57 + 0.5, 0.95 + q() * 0.2, 0.85, 0.8, 1.1, 0.08);
  return k.fertig();
}
function horst(): THREE.BufferGeometry {
  const k = new Karten(-1, 1.6), q = rng(3);
  for (let j = 0; j < 4; j++) k.steh(AST.gras, -0.04, j * 0.785 + q() * 0.3, 0.52 + q() * 0.16, 0.95 + q() * 0.25, 1.35, (q() - 0.5) * 0.3, (q() - 0.5) * 0.3);
  return k.fertig();
}
