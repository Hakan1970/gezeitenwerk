import * as THREE from 'three';
import { upload, type Shared } from './materials';

/** So viele Lichter und Körper passen in ein Bild */
const LICHTER = 224, KOERPER = 1400;
/** Reichweite eines Scheinwerfers in Metern; das Viereck ist etwas breiter als die Streuung */
const WEITE = 17, BREIT = 10;
/** Farbe der Scheinwerfer */
const LAMPE = [1, 0.87, 0.68] as const;
/** Taschenlampen: Reichweite in Metern und Farbe, etwas kühler als die Scheinwerfer */
const HAND = 10.5, HANDLICHT = [1, 0.94, 0.8] as const;

/** Vierecke, von oben in ein kleines Bild des sichtbaren Ausschnitts gemalt */
class Stempel {
  readonly attr: THREE.InstancedBufferAttribute[];
  readonly scene = new THREE.Scene();
  private readonly geo = new THREE.InstancedBufferGeometry();
  n = 0;
  constructor(namen: string[], readonly cap: number, private readonly mat: THREE.ShaderMaterial) {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.attr = namen.map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(k, a); return a; });
    const m = new THREE.Mesh(this.geo, mat); m.frustumCulled = false; this.scene.add(m);
  }
  set(k: number, i: number, a: number, b: number, c: number, d: number): void { const t = this.attr[k]!.array as Float32Array, o = i * 4; t[o] = a; t[o + 1] = b; t[o + 2] = c; t[o + 3] = d; }
  hoch(): void { this.geo.instanceCount = this.n; if (this.n) for (const a of this.attr) upload(a, this.n); }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}

const ziel = (k: number, count: number): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(k, k, { count, type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
const flach = { depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, glslVersion: THREE.GLSL3 } as const;

/**
 * Echte Lichtquellen und die Körper, die ihnen im Weg stehen, beides von oben in kleine Bilder gemalt:
 * - Licht: Farbe mal Stärke; dazu ein zweites Bild mit dem Weg zur Lampe. So kennt jeder Bildpunkt Richtung und Höhe des Lichts, egal wie viele Lampen brennen.
 * - Umfeld: R = wie sehr ein Körper den Himmel verdeckt, G = 40 + Höhe seiner Oberkante, außen schräg abfallend für weiche Schatten, B = 40 - Höhe seines Fußes, A = 1 im Körper. Leer ist 0.
 * Die Materialien lesen daraus (UMFELD_GLSL in materials.ts), auch die Schatten der Lampen: der Strahl zum Licht wird durch die Höhen im Umfeld verfolgt.
 */
export class Lichtfeld {
  private readonly zielL: THREE.WebGLRenderTarget;
  private readonly zielU: THREE.WebGLRenderTarget;
  private readonly licht: Stempel;
  private readonly umfeld: Stempel;
  private readonly cam = new THREE.Camera();
  private readonly alt = new THREE.Color();
  private fest = 0; private stand = -1;
  /** false: kein Umfeld malen, auf den einfachsten Stufen */
  an = true;

  constructor(private readonly sh: Shared, klein: boolean) {
    const k = klein ? 256 : 512;
    this.zielL = ziel(k, 2); this.zielU = ziel(k, 1);
    const raum = 'uniform vec4 uLichtRaum; vec4 gwOrt(vec2 p){ return vec4((p - uLichtRaum.xy) * uLichtRaum.zw * 2. - 1., 0., 1.); }';
    this.licht = new Stempel(['aL', 'aF', 'aR'], LICHTER, new THREE.ShaderMaterial({
      ...flach, uniforms: { uLichtRaum: sh.uLichtRaum },
      vertexShader: /* glsl */ `in vec4 aL, aF, aR; ${raum} out vec2 vM; out vec2 vZu; out vec4 vF; flat out vec3 vA;
      void main(){ vec2 v = aR.xy, q = vec2(v.y, -v.x), p; vF = aF; vA = vec3(aL.z, aL.w, aR.z);
        if (aR.z > .5) { vM = vec2(position.x, position.y * .5 + .5) * vec2(${BREIT.toFixed(1)}, ${WEITE.toFixed(1)}) * (aL.w / ${WEITE.toFixed(1)}); p = q * vM.x + v * vM.y; } else { vM = position.xy * aL.w; p = vM; }
        vZu = -p; gl_Position = gwOrt(aL.xy + p); }`,
      // Scheinwerfer: heller Kern geradeaus, breite schwache Streuung, kurz vor dem Wagen noch dunkel. Punktlicht: nimmt mit dem Abstand ab und läuft am Rand weich aus
      fragmentShader: /* glsl */ `in vec2 vM; in vec2 vZu; in vec4 vF; flat in vec3 vA; layout(location = 0) out vec4 oF; layout(location = 1) out vec4 oZ;
      void main(){ float d = length(vM), a;
        if (vA.z > .5) { float g = vA.y / ${WEITE.toFixed(1)}; d /= g; float w = atan(vM.x, vM.y + .15 * g);
          a = exp(-w * w * 38.) + .22 * exp(-w * w * 5.); a *= smoothstep(.1, 2.4, d) / (1. + d * d * .035) * (1. - smoothstep(${(WEITE * 0.5).toFixed(1)}, ${(WEITE * 0.98).toFixed(2)}, d)) * smoothstep(${BREIT.toFixed(1)}, ${(BREIT * 0.7).toFixed(1)}, abs(vM.x) / g); }
        else { float r = d / vA.y, e = max(1. - r * r, 0.); a = e * e / (1. + 7. * r * r); }
        a *= vF.a; float w = max(vF.r, max(vF.g, vF.b)) * a;
        oF = vec4(vF.rgb * a, w * vA.z); oZ = vec4(vZu, vA.x, 1.) * w; }`,
    }));
    this.umfeld = new Stempel(['aL', 'aR', 'aK'], KOERPER, new THREE.ShaderMaterial({
      ...flach, blendEquation: THREE.MaxEquation, blendEquationAlpha: THREE.MaxEquation, uniforms: { uLichtRaum: sh.uLichtRaum },
      vertexShader: /* glsl */ `in vec4 aL, aR, aK; ${raum} out vec2 vM; flat out vec4 vL, vK; flat out vec2 vH;
      void main(){ vec2 v = aR.xy, q = vec2(v.y, -v.x); vM = position.xy * (aL.zw + aK.y); vL = aL; vK = aK; vH = aR.zw; gl_Position = gwOrt(aL.xy + q * vM.x + v * vM.y); }`,
      fragmentShader: /* glsl */ `in vec2 vM; flat in vec4 vL, vK; flat in vec2 vH; out vec4 o;
      void main(){ float r = min(vL.z, vL.w) * vK.z; vec2 e = abs(vM) - vL.zw + r; float d = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - r;
        float s = clamp(1. - max(d, 0.) / vK.y, 0., 1.); if (s <= 0.) discard;
        o = vec4(vK.x * s * sqrt(s), d < 1.2 ? 40. + vH.y - max(d, 0.) * 3.5 : 0., 40. - vH.x, step(d, 0.)); }`,
    }));
    sh.uLicht.value = this.zielL.textures[0]!; sh.uLichtZu.value = this.zielL.textures[1]!; sh.uUmfeld.value = this.zielU.texture;
  }

  /** Scheinwerfer bei x/z, Glas auf Höhe y, Richtung (s, c), Stärke k */
  lampe(x: number, y: number, z: number, s: number, c: number, k: number): void { this.neu(x, y, z, WEITE, LAMPE[0], LAMPE[1], LAMPE[2], k, s, c, 1); }
  /** Taschenlampe: wie ein Scheinwerfer, nur kürzer und schmaler */
  handlampe(x: number, y: number, z: number, s: number, c: number, k: number): void { this.neu(x, y, z, HAND, HANDLICHT[0], HANDLICHT[1], HANDLICHT[2], k, s, c, 1); }
  /** Licht nach allen Seiten: Höhe y, Reichweite r in Metern, Farbe linear, Stärke k */
  punkt(x: number, y: number, z: number, r: number, cr: number, cg: number, cb: number, k: number): void { if (k > 0.004) this.neu(x, y, z, r, cr, cg, cb, k, 0, 1, 0); }
  private neu(x: number, y: number, z: number, r: number, cr: number, cg: number, cb: number, k: number, s: number, c: number, art: number): void {
    const l = this.licht; if (l.n >= l.cap) return;
    const i = l.n++; l.set(0, i, x, z, y, r); l.set(1, i, cr, cg, cb, k); l.set(2, i, s, c, art, 0);
  }

  /** Körper im Weg des Lichts: Mitte x/z, halbe Breite und Länge, Richtung (s, c), Fuß und Oberkante, Deckung 0..1, rund 0..1 */
  koerper(x: number, z: number, hb: number, hl: number, s: number, c: number, fuss: number, oben: number, deckung: number, rund: number): void {
    const u = this.umfeld; if (!this.an || u.n >= u.cap) return;
    const i = u.n++; u.set(0, i, x, z, hb, hl); u.set(1, i, s, c, fuss, oben); u.set(2, i, deckung, Math.min(Math.max((oben - fuss) * 0.5, 0.35), 2.6), rund, 0);
  }
  /** Was steht, ändert sich nur, wenn die Kamera weiterzieht: liste enthält je Körper x, z, Radius, Fuß, Oberkante, Deckung */
  steht(liste: Float32Array, n: number, stand: number): void {
    if (stand === this.stand || !this.an) return;
    this.stand = stand; this.umfeld.n = 0;
    for (let i = 0; i < n && this.umfeld.n < KOERPER - 300; i++) { const o = i * 6, r = liste[o + 2]!; this.koerper(liste[o]!, liste[o + 1]!, r, r, 0, 1, liste[o + 3]!, liste[o + 4]!, liste[o + 5]!, 1); }
    this.fest = this.umfeld.n;
  }

  /** Malt den sichtbaren Ausschnitt. Ohne Lampen entfällt das Lichtbild, die Materialien überspringen es dann. */
  male(gl: THREE.WebGLRenderer, x0: number, x1: number, z0: number, z1: number): void {
    const vor = gl.getRenderTarget(), schatten = gl.shadowMap.needsUpdate, deck = gl.getClearAlpha(); gl.getClearColor(this.alt); gl.shadowMap.needsUpdate = false;
    this.sh.uLichtRaum.value.set(x0, z0, 1 / Math.max(x1 - x0, 1), 1 / Math.max(z1 - z0, 1));
    this.sh.uLichtAn.value = this.licht.n ? 1 : 0; this.sh.uUmfeldAn.value = this.an ? 1 : 0;
    for (const [s, t] of [[this.licht, this.zielL], [this.umfeld, this.zielU]] as const) {
      if (s === this.licht ? !s.n : !this.an) continue;
      s.hoch(); gl.setRenderTarget(t); gl.setClearColor(0, 0); gl.clear(true, false, false); gl.render(s.scene, this.cam);
    }
    this.licht.n = 0; this.umfeld.n = this.fest;
    gl.setRenderTarget(vor); gl.setClearColor(this.alt, deck); gl.shadowMap.needsUpdate = schatten;
  }

  dispose(): void { this.zielL.dispose(); this.zielU.dispose(); this.licht.dispose(); this.umfeld.dispose(); }
}
