import * as THREE from 'three';
import { upload, type Shared } from './materials';

/** So viele Lampen passen in ein Bild */
const LAMPEN = 128;
/** Reichweite eines Scheinwerfers in Metern; das Viereck ist etwas breiter als die Streuung */
const WEITE = 17, BREIT = 10;

/**
 * Scheinwerferlicht, von oben in ein kleines Bild gemalt: R = Stärke, G/B = Stärke mal Fahrtrichtung, A = Stärke mal Höhe des Bodens am Wagen.
 * Jedes Material liest daraus (gwLampen in materials.ts), darum beleuchten die Lampen Boden, Steine, Bäume und Fahrzeuge wirklich,
 * ohne dass es je Lampe eine echte Lichtquelle braucht.
 */
export class Lichtfeld {
  private readonly ziel: THREE.WebGLRenderTarget;
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly lage = new THREE.InstancedBufferAttribute(new Float32Array(LAMPEN * 4), 4);
  private readonly art = new THREE.InstancedBufferAttribute(new Float32Array(LAMPEN * 4), 4);
  private readonly mat: THREE.ShaderMaterial;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.Camera();
  private readonly alt = new THREE.Color();
  private n = 0;

  constructor(private readonly sh: Shared, klein: boolean) {
    const k = klein ? 256 : 512;
    this.ziel = new THREE.WebGLRenderTarget(k, k, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.lage.setUsage(THREE.DynamicDrawUsage); this.art.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('aL', this.lage); this.geo.setAttribute('aR', this.art);
    this.mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide,
      uniforms: { uLichtRaum: sh.uLichtRaum },
      vertexShader: /* glsl */ `attribute vec4 aL, aR; uniform vec4 uLichtRaum; varying vec2 vM; varying vec4 vR;
      void main(){ vec2 v = aR.xy, q = vec2(v.y, -v.x); vM = position.xy * vec2(${BREIT.toFixed(1)}, ${WEITE.toFixed(1)}); vR = vec4(v, aL.z, aL.w);
        gl_Position = vec4((aL.xy + q * vM.x + v * vM.y - uLichtRaum.xy) * uLichtRaum.zw * 2. - 1., 0., 1.); }`,
      // Abblendlicht: heller Kern geradeaus, breite schwache Streuung, kurz vor dem Wagen noch dunkel, nach vorn weich auslaufend
      fragmentShader: /* glsl */ `varying vec2 vM; varying vec4 vR;
      void main(){ float d = length(vM), w = atan(vM.x, vM.y + .15);
        float a = exp(-w * w * 38.) + .22 * exp(-w * w * 5.); a *= smoothstep(.1, 2.4, d) / (1. + d * d * .035) * (1. - smoothstep(${(WEITE * 0.5).toFixed(1)}, ${(WEITE * 0.98).toFixed(2)}, d)) * smoothstep(${BREIT.toFixed(1)}, ${(BREIT * 0.7).toFixed(1)}, abs(vM.x)) * vR.w;
        vec2 r = normalize(vR.xy + vec2(vR.y, -vR.x) * clamp(vM.x / max(vM.y, .5), -1., 1.));
        gl_FragColor = vec4(a, a * r, a * vR.z); }`,
    });
    const m = new THREE.Mesh(this.geo, this.mat); m.frustumCulled = false; this.scene.add(m);
    sh.uLicht.value = this.ziel.texture;
  }

  /** Lampe bei x/z, Boden dort auf Höhe y, Richtung (s, c), Stärke k */
  lampe(x: number, y: number, z: number, s: number, c: number, k: number): void {
    if (this.n >= LAMPEN) return;
    const o = this.n++ * 4, a = this.lage.array as Float32Array, b = this.art.array as Float32Array;
    a[o] = x; a[o + 1] = z; a[o + 2] = y; a[o + 3] = k; b[o] = s; b[o + 1] = c;
  }

  /** Malt die Lampen dieses Bildes in den sichtbaren Ausschnitt. Ohne Lampen kostet es nichts, die Materialien überspringen es dann. */
  male(gl: THREE.WebGLRenderer, x0: number, x1: number, z0: number, z1: number): void {
    const r = this.sh.uLichtRaum.value, n = this.n; this.n = 0;
    if (!n) { r.set(0, 0, 0, 0); return; }
    r.set(x0, z0, 1 / Math.max(x1 - x0, 1), 1 / Math.max(z1 - z0, 1));
    this.geo.instanceCount = n; upload(this.lage, n); upload(this.art, n);
    const vor = gl.getRenderTarget(), schatten = gl.shadowMap.needsUpdate, deck = gl.getClearAlpha(); gl.getClearColor(this.alt);
    gl.shadowMap.needsUpdate = false; gl.setRenderTarget(this.ziel); gl.setClearColor(0, 0); gl.clear(true, false, false); gl.render(this.scene, this.cam);
    gl.setRenderTarget(vor); gl.setClearColor(this.alt, deck); gl.shadowMap.needsUpdate = schatten;
  }

  dispose(): void { this.ziel.dispose(); this.geo.dispose(); this.mat.dispose(); }
}
