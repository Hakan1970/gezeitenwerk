import * as THREE from 'three';
import { heightAt } from '../shared/terrain';
import type { GameMap, Kind } from '../shared/types';
import type { Lichtfeld } from './lichtfeld';
import { WAGEN_MASS as GESCHOSS } from './massstab';
import { FOW_GLSL, upload, type Batch, type Shared } from './materials';

/** Ein Viereck, instanziert, mit frei benannten vec4-Attributen */
class Quads {
  readonly mesh: THREE.Mesh;
  readonly attr: THREE.InstancedBufferAttribute[];
  private readonly geo = new THREE.InstancedBufferGeometry();
  n = 0;
  constructor(names: string[], readonly cap: number, private readonly mat: THREE.ShaderMaterial, order: number) {
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.attr = names.map((k) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
      a.setUsage(THREE.DynamicDrawUsage); this.geo.setAttribute(k, a); return a;
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; this.mesh.matrixAutoUpdate = false;
  }
  set(k: number, i: number, a: number, b: number, c: number, d: number): void {
    const t = this.attr[k]!.array as Float32Array, o = i * 4;
    t[o] = a; t[o + 1] = b; t[o + 2] = c; t[o + 3] = d;
  }
  flush(): void {
    this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0;
    if (this.n) for (let i = 0; i < this.attr.length; i++) upload(this.attr[i]!, this.n);
    this.n = 0;
  }
  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}

/** Vormultipliziertes Alpha: ein Zeichenaufruf für deckende UND additive Teile */
const premul = (vs: string, fs: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: fs, uniforms,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
});

export const SHAPE = { ring: 0, disc: 1, tile: 2, dash: 3, ping: 4, glow: 5, wave: 6, chevron: 7, tarn: 8, flieger: 9, pfeil: 7, feuer: 11, kette: 12, reifen: 13, krater: 14, kegel: 15, laser: 16, laserAus: 17 } as const;

const KRATER = 40, SPUREN = 320;
/** Markierungen am Boden: Auswahlringe, Schatten, Pings, Reichweite, Brandflecken */
export class Decals {
  private readonly q: Quads;
  // zeitlich begrenzte Marken
  private readonly live = new Float32Array(96 * 12); // x Drehung z r0 r1 age life shape r g b a
  private liveN = 0;
  /** Was im Boden bleibt: erst die Krater, dahinter die Fahrspuren, jeweils im Ring überschrieben. x y z r Drehung nx nz Alter Dauer Form */
  private readonly boden = new Float32Array((KRATER + SPUREN) * 10);
  private kn = 0; private sn = 0;
  constructor(sh: Shared, private readonly map: GameMap) {
    // Mit Kantenglättung reicht vU am Rand etwas über 1 hinaus: pow() nie mit negativer Zahl, sonst malen echte Grafikchips dort weiße Striche
    // Lichtkegel (15) sind lang und eben: sie liegen weiter vorn, sonst stechen Bodenwellen dunkel hindurch
    this.q = new Quads(['aP', 'aR', 'aC'], 1500, premul(
      /* glsl */ `attribute vec4 aP, aR, aC; varying vec2 vU; varying vec4 vC; varying float vS, vRad; varying vec3 vWP;
      void main(){ vec3 n = normalize(vec3(aR.x, 1., aR.y)); float c = cos(aR.z), s = sin(aR.z);
        vec3 f = normalize(vec3(s, 0., c) - n * dot(vec3(s,0.,c), n)); vec3 r = cross(n, f);
        float ax = aR.w > 2.5 && aR.w < 3.5 ? .42 : aR.w > 15.5 ? .1 / aP.w : 1.; // Laser: 10 cm Saum, egal wie lang
        vU = position.xy; vC = aC; vS = aR.w; vRad = aP.w;
        vec3 w = aP.xyz + (r * position.x * ax + f * position.y) * aP.w; vWP = w;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); gl_Position.z -= (aR.w > 14.5 ? .0085 : .0025) * gl_Position.w; }`,
      /* glsl */ `varying vec2 vU; varying vec4 vC; varying float vS, vRad; varying vec3 vWP; ${FOW_GLSL}
      float band(float d, float w){ float a = fwidth(d) + .0001; return 1. - smoothstep(w - a, w + a, abs(d)); }
      void main(){ float l = length(vU), a = 0., add = 0.; vec3 c = vC.rgb; int s = int(vS + .5);
        if (s == 0) { float w = max(.055 / max(vRad, .01) * 1.3, fwidth(l) * .9);
          float an = atan(vU.x, vU.y); float gap = smoothstep(.05, .12, abs(sin(an * 2.)));
          a = band(l - .92, w) * (.35 + .65 * gap) + (1. - smoothstep(.2, .92, l)) * 0. + smoothstep(.45, .92, l) * step(l, .92) * .22; }
        else if (s == 1) a = pow(max(1. - l, 0.), .8) * smoothstep(0., .35, 1. - l);
        else if (s == 2) { vec2 q = abs(vU); float m = max(q.x, q.y); a = step(m, .94) * .30 + (step(m, .94) - step(m, .82)) * .6; }
        else if (s == 3) { vec2 q = abs(vU); a = 1. - smoothstep(.9, 1., max(q.x, q.y)); c *= mix(.28, 1., (1. - smoothstep(.62, .78, q.x)) * (1. - smoothstep(.84, .92, q.y))); }
        else if (s == 4) { float an = atan(vU.x, vU.y); float w = .07;
          a = band(l - .55, w) + band(l - .9, .035) * .5;
          vec2 q = abs(vU); float ar = min(q.x, q.y); a = max(a, step(ar, (max(q.x, q.y) - .12) * .28) * step(max(q.x,q.y), .5) ); }
        else if (s == 5) { a = pow(max(1. - l, 0.), 2.); add = 1.; }
        else if (s == 6) { a = smoothstep(.55, .92, l) * (1. - smoothstep(.92, 1., l)); }
        else if (s == 8) { float q = fract((gl_FragCoord.x + gl_FragCoord.y) * .125); a = band(l - .9, max(.03, fwidth(l) * .7)) + step(l, .9) * step(q, .4) * .3; }
        else if (s == 9) { vec2 q = vec2(abs(vU.x), vU.y); a = step(q.x, 1.) * step(abs(q.y - .1), .14) + step(q.x, .13) * step(-.2, q.y) * step(q.y, .72) + step(abs(q.x - .28), .035) * step(-.8, q.y) * step(q.y, .1) + step(q.x, .3) * step(abs(q.y + .74), .08); a = min(a, 1.); }
        else if (s == 11) { vec2 q = vec2(vU.x + vU.y, vU.x - vU.y) * .7071; float m = min(abs(q.x), abs(q.y)); a = max(step(m, .1) * step(.2, l) * step(l, .72), band(l - .88, .08)); }
        else if (s == 12 || s == 13) { float q = abs(vU.x), i = s == 12 ? .5 : .74; // Fahrspur: zwei Bänder mit Abdruck der Glieder
          a = smoothstep(i, i + .06, q) * (1. - smoothstep(.92, .98, q)) * smoothstep(1., .72, abs(vU.y)) * (s == 12 ? .55 + .45 * step(0., sin(vU.y * vRad * 16.)) : .7); }
        else if (s == 14) { // Krater: dunkle Mulde, zur Sonne hin heller Erdwall, ausgeworfene Streifen
          float an = atan(vU.x, vU.y), z = vS + vWP.x * 0. + vRad * 9., k = l * (1. + .09 * sin(an * 5. + z) + .06 * sin(an * 9. - z * 2.));
          float wall = smoothstep(.36, .5, k) * (1. - smoothstep(.55, .74, k)), aus = smoothstep(1., .5, k) * (.35 + .65 * smoothstep(-.1, .8, sin(an * 13. + z) * sin(an * 4. - z)));
          float hell = .5 + .5 * dot(vU / max(l, .001), vec2(.8, -.6));
          c = mix(c, mix(c * .8, vec3(.74, .56, .40), hell), wall); a = max(max(1. - smoothstep(.34, .56, k), wall * .85), aus * .5); }
        else if (s == 15) { float t = vU.y * .5 + .5, w = mix(.03, .34, t), q = vU.x / w; a = exp(-q * q * 2.2) * pow(max(1. - t, 0.), 1.7) * smoothstep(0., .03, t) * step(abs(vU.x), .99); add = 1.; } // Scheinwerferstrahl in der Luft
        else if (s > 15) { a = (exp(-vU.x * vU.x * 60.) + .3 * exp(-vU.x * vU.x * 7.)) * (s == 17 ? 1. - smoothstep(-.6, 1., vU.y) : 1.); add = 1.; } // Laser: feiner Kern mit schwachem Saum; 17 läuft ins Leere aus
        else { float y = vU.y + abs(vU.x) * .8; a = band(y - .25, .22) * step(abs(vU.x), .8); }
        a *= vC.a; if (a < .004) discard;
        float f = smoothstep(.06, .46, texture2D(uFow, vWP.xz / uSize).r);
        if (add > .5) a *= a * 1.4; // Leuchten addiert sich linear
        gl_FragColor = vec4(c * c * mix(.55, 1.5, max(c.r, max(c.g, c.b))), 1.); // damit Ringe und Krater nach dem Umrechnen (nachbild.ts) ihre Farbe behalten
        a *= f; gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - add)); }`, { ...sh }), 3);
  }
  get mesh(): THREE.Mesh { return this.q.mesh; }

  /** Schein am Boden ist auch eine echte Lichtquelle für alles in der Nähe */
  feld: Lichtfeld | null = null;
  /** nx/nz: Bodenneigung (Gefälle) */
  put(shape: number, x: number, y: number, z: number, r: number, rot: number, nx: number, nz: number, cr: number, cg: number, cb: number, ca: number): void {
    if (shape === SHAPE.glow && r > 1.5) { this.feld?.punkt(x, y + 0.9 + r * 0.22, z, r * 2, cr ** 1.6, cg ** 1.6, cb ** 1.6, ca * 1.7); ca *= 0.5; }
    const q = this.q; if (q.n >= q.cap) return;
    const i = q.n++;
    q.set(0, i, x, y, z, r); q.set(1, i, nx, nz, rot, shape); q.set(2, i, cr, cg, cb, ca);
  }
  /** liegt auf dem Gelände */
  onGround(shape: number, x: number, z: number, r: number, rot: number, cr: number, cg: number, cb: number, ca: number): void {
    const m = this.map, e = Math.min(Math.max(r, 0.6), 3), h = heightAt(m, x, z);
    const nx = (heightAt(m, x - e, z) - heightAt(m, x + e, z)) / (2 * e), nz = (heightAt(m, x, z - e) - heightAt(m, x, z + e)) / (2 * e);
    this.put(shape, x, h + 0.08, z, r, rot, nx, nz, cr, cg, cb, ca);
  }
  timed(shape: number, x: number, z: number, r0: number, r1: number, life: number, cr: number, cg: number, cb: number, ca: number, rot = 0): void {
    let i = this.liveN;
    if (i >= 96) i = Math.floor(Math.random() * 96); else this.liveN++;
    const t = this.live, o = i * 12;
    t[o] = x; t[o + 1] = rot; t[o + 2] = z; t[o + 3] = r0; t[o + 4] = r1; t[o + 5] = 0; t[o + 6] = life; t[o + 7] = shape; t[o + 8] = cr; t[o + 9] = cg; t[o + 10] = cb; t[o + 11] = ca;
  }
  private bleib(i: number, shape: number, x: number, z: number, r: number, rot: number, life: number): void {
    const b = this.boden, o = i * 10, m = this.map, e = Math.max(r * 0.6, 0.6);
    b[o] = x; b[o + 1] = heightAt(m, x, z) + 0.06; b[o + 2] = z; b[o + 3] = r; b[o + 4] = rot;
    b[o + 5] = (heightAt(m, x - e, z) - heightAt(m, x + e, z)) / (2 * e); b[o + 6] = (heightAt(m, x, z - e) - heightAt(m, x, z + e)) / (2 * e);
    b[o + 7] = 0; b[o + 8] = life; b[o + 9] = shape;
  }
  /** Einschläge dicht beieinander vertiefen denselben Krater, statt sich zu stapeln */
  krater(x: number, z: number, r: number): void {
    const b = this.boden;
    for (let i = 0; i < KRATER; i++) {
      const o = i * 10; if (b[o + 7]! >= b[o + 8]! || Math.hypot(b[o]! - x, b[o + 2]! - z) > Math.max(b[o + 3]!, r) * 0.55) continue;
      b[o + 3] = Math.min(Math.max(b[o + 3]!, r) * 1.04, 4.5); b[o + 7] = Math.min(b[o + 7]!, 1); return;
    }
    this.bleib(this.kn, SHAPE.krater, x, z, r, 0, 70); this.kn = (this.kn + 1) % KRATER;
  }
  /** r: halbe Fahrzeugbreite */
  spur(x: number, z: number, r: number, rot: number, kette: boolean): void {
    this.bleib(KRATER + this.sn, kette ? SHAPE.kette : SHAPE.reifen, x, z, r, rot, kette ? 26 : 16); this.sn = (this.sn + 1) % SPUREN;
  }
  /** Krater und Spuren zuerst, damit Auswahlringe darüber liegen */
  drawBoden(dt: number, vx0: number, vx1: number, vz0: number, vz1: number): void {
    const b = this.boden;
    for (let i = 0; i < KRATER + SPUREN; i++) {
      const o = i * 10; if (b[o + 7]! >= b[o + 8]!) continue;
      b[o + 7]! += dt;
      const x = b[o]!, z = b[o + 2]!; if (x < vx0 - 4 || x > vx1 + 4 || z < vz0 - 4 || z > vz1 + 4) continue;
      const k = Math.min((1 - b[o + 7]! / b[o + 8]!) * (i < KRATER ? 4 : 1.4), 1); if (k <= 0) continue;
      this.put(b[o + 9]!, x, b[o + 1]!, z, b[o + 3]!, b[o + 4]!, b[o + 5]!, b[o + 6]!, 0.34, 0.22, 0.15, (i < KRATER ? 0.8 : 0.32) * k);
    }
  }
  flush(dt: number): void {
    const t = this.live;
    for (let i = 0; i < this.liveN; i++) {
      const o = i * 12, k = (t[o + 5]! += dt) / t[o + 6]!;
      if (k >= 1) { this.liveN--; t.copyWithin(o, this.liveN * 12, this.liveN * 12 + 12); i--; continue; }
      const e = 1 - (1 - k) * (1 - k), fade = t[o + 7] === SHAPE.disc ? Math.min((1 - k) * 2, 1) : 1 - k * k;
      this.onGround(t[o + 7]!, t[o]!, t[o + 2]!, t[o + 3]! + (t[o + 4]! - t[o + 3]!) * e, t[o + 1]!, t[o + 8]!, t[o + 9]!, t[o + 10]!, t[o + 11]! * fade);
    }
    this.q.flush();
  }
  dispose(): void { this.q.dispose(); }
}

/** Lebensbalken: feste Pixelgröße, immer lesbar */
export class Bars {
  private readonly q: Quads;
  readonly px = new THREE.Vector2(1, 1);
  scale = 1;
  constructor() {
    this.q = new Quads(['aP', 'aD', 'aC'], 160, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { uPx: { value: this.px } },
      vertexShader: /* glsl */ `attribute vec4 aP, aD, aC; uniform vec2 uPx; varying vec2 vQ; varying vec4 vD, vC; varying vec2 vSz;
        void main(){ vec4 c = projectionMatrix * viewMatrix * vec4(aP.xyz, 1.); float two = step(0., aD.y);
          vSz = aD.w > .5 ? vec2(aP.w) : vec2(aP.w, 7. + two * 5.); vD = aD; vC = aC; vQ = (position.xy * .5 + .5) * vSz;
          if (aD.w > 2.5) c.xy += vec2(aC.x, 0.) * 2. / uPx * c.w;
          c.xy += position.xy * vSz / uPx * c.w; gl_Position = c; }`,
      fragmentShader: /* glsl */ `varying vec2 vQ; varying vec4 vD, vC; varying vec2 vSz;
        void main(){
          if (vD.w > 2.5) { // Dienstgrad: ein bis drei Winkel
            vec2 q = vQ / vSz * 2. - 1.; float m = 0., o = 0.;
            for (int i = 0; i < 3; i++) if (float(i) < vD.y - .5) { float d = abs(q.y + .75 - float(i) * .55 - (.75 - abs(q.x)) * .5); m = max(m, step(d, .15) * step(abs(q.x), .72)); o = max(o, step(d, .32) * step(abs(q.x), .95)); }
            if (o < .5) discard;
            gl_FragColor = vec4(mix(vec3(.02,.02,.015), vD.y > 2.5 ? vec3(1.,.72,.12) : vec3(.95,.93,.85), m), vD.x);
            #include <colorspace_fragment>
            return; }
          if (vD.w > 1.5) { // Bau ruht: Warndreieck mit Bagger wäre zu klein, darum zwei Balken im gelben Rautenschild
            vec2 q = vQ / vSz * 2. - 1.; float m = abs(q.x) + abs(q.y), e = 2.4 / vSz.x; if (m > 1.) discard;
            vec3 c = mix(vec3(1.,.55,.05), vec3(.03,.02,.01), max(step(1. - e * 1.3, m), step(abs(abs(q.x) - .2), .1) * step(abs(q.y), .36)));
            gl_FragColor = vec4(c, vD.x);
            #include <colorspace_fragment>
            return; }
          if (vD.w > .5) { // Funkstörung: Mast mit Wellen, durchgestrichen, auf dunkler Scheibe
            vec2 q = vQ / vSz * 2. - 1.; float l = length(q), w = 2.6 / vSz.x; if (l > 1.) discard;
            vec2 k = q - vec2(0., .15); float kl = length(k), m = 0.;
            m = max(m, step(abs(q.x), w) * step(-.62, q.y) * step(q.y, .15)); m = max(m, step(kl, .16));
            m = max(m, step(abs(kl - .42), w) * step(abs(k.y), abs(k.x) * .9)); m = max(m, step(abs(kl - .68), w) * step(abs(k.y), abs(k.x) * .75) * step(l, .86));
            float d = abs(q.x - q.y) * .707; vec3 c = mix(vec3(.05,.02,.10), vec3(.72,.50,1.), m); c = mix(c, vec3(.05,.02,.10), step(d, w * 2.4)); c = mix(c, vec3(1.,.32,.30), step(d, w * 1.25) * step(l, .84)); c = mix(c, vec3(.72,.50,1.), step(.88, l));
            gl_FragColor = vec4(c, vD.x);
            #include <colorspace_fragment>
            return; }
          float y = vSz.y - vQ.y; vec3 c = vec3(.012,.022,.034); float a = .82;
          vec2 e = min(vQ, vSz - vQ); if (min(e.x, e.y) < .6 && max(e.x, e.y) < 1.6) a = 0.;
          float x = (vQ.x - 1.2) / (vSz.x - 2.4);
          if (x > 0. && x < 1.) {
            if (y > 1.2 && y < 5.8) { c = x < vD.x ? vC.rgb * (y < 3. ? 1.25 : .85) : vec3(.05,.06,.075); if (x < vD.x) a = 1.;
              float seg = fract(x * vD.z); if (vD.z > 1.5 && x < vD.x && seg * (vSz.x - 2.4) / vD.z < 1.) c *= .45; }
            else if (vD.y >= 0. && y > 6.8 && y < 10.8) { c = x < vD.y ? (vC.a > .5 ? vec3(.72,.55,1.) : vec3(1.,.70,.22)) : vec3(.05,.06,.075); a = x < vD.y ? 1. : a; }
          }
          gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    }), 9);
  }
  get mesh(): THREE.Mesh { return this.q.mesh; }
  /** alles bisher Eingereihte verwerfen */
  leeren(): void { this.q.n = 0; }
  /** second < 0: keine zweite Zeile; salt: Ladung statt Fortschritt */
  put(x: number, y: number, z: number, w: number, hp: number, second: number, segs: number, side: number, salt: boolean): void {
    const q = this.q; if (q.n >= q.cap) return;
    const i = q.n++;
    q.set(0, i, x, y, z, w * this.scale); q.set(1, i, hp, second, segs, 0);
    if (side === 1) q.set(2, i, 0.85, 0.1, 0.04, salt ? 1 : 0);
    else if (hp > 0.55) q.set(2, i, 0.1, 0.72, 0.42, salt ? 1 : 0);
    else if (hp > 0.28) q.set(2, i, 0.95, 0.55, 0.06, salt ? 1 : 0);
    else q.set(2, i, 0.95, 0.12, 0.05, salt ? 1 : 0);
  }
  /** Zeichen über einem Gebäude, w in Pixeln: 1 = gestört, 2 = Bau ruht */
  sign(x: number, y: number, z: number, w: number, a: number, art = 1): void {
    const q = this.q; if (q.n >= q.cap) return;
    const i = q.n++; q.set(0, i, x, y, z, w * this.scale); q.set(1, i, a, -1, 0, art); q.set(2, i, 1, 1, 1, 0);
  }
  /** Winkel links neben dem Lebensbalken; w = dessen Breite */
  rank(x: number, y: number, z: number, w: number, rank: number): void {
    const q = this.q; if (q.n >= q.cap) return;
    const i = q.n++; q.set(0, i, x, y, z, 15 * this.scale); q.set(1, i, 1, rank, 0, 3); q.set(2, i, -(w / 2 + 9) * this.scale, 0, 0, 0);
  }
  flush(): void { this.q.flush(); }
  dispose(): void { this.q.dispose(); }
}

const PMAX = 900, PF = 16; // x y z vx vy vz age life s0 s1 r g b a add grav
/** side: 0 und 1 Blech in Volksfarbe, 2 Erdbrocken, 3 Patronenhülse */
const DMAX = 190, DF = 14; // x y z vx vy vz rx ry rz spin age life side scale
const ERDE = [0.36, 0.25, 0.17], MESSING = [0.95, 0.66, 0.22];
const SMAX = 128;
interface Shot { on: boolean; kind: Kind; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; t: number; dur: number; arc: number; boom: number; trail: number; seen: boolean; hart: boolean }

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), D = new THREE.Vector3();
const FWD = new THREE.Vector3(0, 0, 1);
const rand = (a: number, b: number) => a + Math.random() * (b - a);
/** Geschosse je Waffe: v = Tempo in m/s (wie SHOT_SPEED der Simulation), w/l = Dicke und Länge der Leuchtspur, flash = Mündungsfeuer, boom = Mindestgröße des Einschlags */
interface Ammo { v: number; w: number; l: number; flash: number; boom: number }
const AMMO: Partial<Record<Kind, Ammo>> = {
  schuetzen: { v: 90, w: 0.05, l: 1.3, flash: 0.32, boom: 0 }, spaeher: { v: 90, w: 0.07, l: 1.7, flash: 0.45, boom: 0 },
  raketen: { v: 38, w: 1, l: 1, flash: 0.75, boom: 0.65 }, panzer: { v: 60, w: 0.14, l: 1.5, flash: 1.2, boom: 0.8 }, turm: { v: 55, w: 0.14, l: 1.5, flash: 1.1, boom: 0.6 },
  bastion: { v: 45, w: 0.22, l: 1.7, flash: 1.9, boom: 1.3 }, haubitze: { v: 30, w: 0.24, l: 0.8, flash: 1.6, boom: 1.4 },
  scharf: { v: 140, w: 0.06, l: 2.6, flash: 0.4, boom: 0 }, sturm: { v: 45, w: 0.07, l: 1.1, flash: 0.42, boom: 0 }, saboteure: { v: 45, w: 0.05, l: 1.1, flash: 0.26, boom: 0 },
  moerser: { v: 24, w: 0.18, l: 0.6, flash: 1.05, boom: 1.1 }, geleit: { v: 90, w: 0.1, l: 1.7, flash: 0.62, boom: 0 },
  flak: { v: 120, w: 0.08, l: 2.1, flash: 0.5, boom: 0 }, heli: { v: 45, w: 0.8, l: 0.8, flash: 0.6, boom: 0.6 }, jaeger: { v: 75, w: 0.17, l: 2, flash: 1.5, boom: 1 }, soeldner: { v: 90, w: 0.07, l: 1.5, flash: 0.45, boom: 0 }, elite: { v: 90, w: 0.07, l: 1.8, flash: 0.4, boom: 0 }, jet: { v: 50, w: 1.7, l: 1.7, flash: 1, boom: 2 },
  abfang: { v: 120, w: 0.09, l: 2.4, flash: 0.45, boom: 0 }, raketer: { v: 48, w: 0.95, l: 0.95, flash: 0.7, boom: 0.8 }, transport: { v: 90, w: 0.07, l: 1.6, flash: 0.4, boom: 0 },
  rollbunker: { v: 90, w: 0.07, l: 1.7, flash: 0.45, boom: 0 }, habicht: { v: 90, w: 0.09, l: 1.8, flash: 0.5, boom: 0 }, lanze: { v: 36, w: 2.6, l: 2.6, flash: 2.6, boom: 3.4 }, zwilling: { v: 60, w: 0.15, l: 1.5, flash: 1.3, boom: 0.9 }, flicken: { v: 55, w: 0.13, l: 1.4, flash: 1.1, boom: 0.7 },
  hornisse: { v: 100, w: 0.06, l: 1.5, flash: 0.32, boom: 0 }, schild: { v: 90, w: 0.06, l: 1.3, flash: 0.36, boom: 0 }, rausch: { v: 200, w: 0.3, l: 6, flash: 0.9, boom: 0 },
  besatzung: { v: 90, w: 0.05, l: 1.1, flash: 0.26, boom: 0 }, kumpel: { v: 90, w: 0.06, l: 1.4, flash: 0.4, boom: 0 }, krad: { v: 90, w: 0.07, l: 1.7, flash: 0.42, boom: 0 }, schuetzin: { v: 140, w: 0.07, l: 3, flash: 0.45, boom: 0 }, sprengmeister: { v: 90, w: 0.07, l: 1.6, flash: 0.45, boom: 0 }, kraehe: { v: 42, w: 1.5, l: 1.5, flash: 0.35, boom: 1.6 },
  belagerer: { v: 34, w: 0.38, l: 1.1, flash: 3, boom: 2.3 }, werfer: { v: 32, w: 1.25, l: 1.25, flash: 0.95, boom: 1 }, flakburg: { v: 120, w: 0.11, l: 2.5, flash: 0.7, boom: 0 }, flakturm: { v: 120, w: 0.1, l: 2.3, flash: 0.65, boom: 0 }, schlacke: { v: 20, w: 0.5, l: 0.62, flash: 0.9, boom: 0.9 },
};
const ROCKET: ReadonlySet<Kind> = new Set<Kind>(['raketen', 'heli', 'jet', 'raketer', 'werfer', 'lanze']);
/** Geschosse mit Sprengwirkung im flachen Flug; Steilfeuer erkennt man am Bogen */
const KNALL: ReadonlySet<Kind> = new Set<Kind>(['panzer', 'zwilling', 'flicken', 'bastion', 'heli', 'jet', 'raketer', 'kraehe']);
/** Steilfeuer: Scheitelhöhe fest und je Meter Entfernung */
const BOGEN: Partial<Record<Kind, [number, number]>> = { haubitze: [3, 0.2], moerser: [5, 0.28], belagerer: [5, 0.24], werfer: [2, 0.2], schlacke: [3, 0.24], lanze: [6, 0.32] };
const TRACER = [1, 0.5, 0.12], GRANATE = [0.5, 0.2, 0.06], GLUT = [1.6, 0.62, 0.12];

export class Effects {
  private readonly q: Quads;
  private readonly p = new Float32Array(PMAX * PF);
  private n = 0;
  feld: Lichtfeld | null = null;
  private readonly feuer = new Map<number, number[]>();
  private readonly d = new Float32Array(DMAX * DF);
  private dn = 0;
  private readonly shots: Shot[] = [];
  private readonly pending = new Float32Array(48 * 5); // verzögerte Teilexplosionen: x z t scale side
  private pn = 0;
  budget = 1;
  shake = 0;
  /** Kamera, für die Stärke des Ruckelns */
  cx = 0; cz = 0; cd = 40;
  /** Achsen des Bildes in der Welt, damit Erdfontänen in Flugrichtung zeigen */
  readonly rechts = new THREE.Vector3(1, 0, 0);
  readonly hoch = new THREE.Vector3(0, 1, 0);
  /** Druckwelle eines Einschlags am Boden, z. B. damit Fahrzeuge in der Nähe wanken */
  druck: ((x: number, z: number, s: number) => void) | null = null;

  constructor(sh: Shared, private readonly map: GameMap, private readonly dec: Decals) {
    this.q = new Quads(['aP', 'aC', 'aX'], PMAX, premul(
      /* glsl */ `attribute vec4 aP, aC, aX; varying vec2 vU; varying vec4 vC; varying vec4 vX; varying vec3 vWP;
      void main(){ vec4 v = viewMatrix * vec4(aP.xyz, 1.); float c = cos(aX.y), s = sin(aX.y);
        v.xy += mat2(c, s, -s, c) * (position.xy * vec2(1., aX.x < 0. ? 3.6 : 1.)) * aP.w; v.z += aP.w * .4; vU = position.xy; vC = aC; vX = aX; vWP = aP.xyz; gl_Position = projectionMatrix * v; }`,
      /* glsl */ `varying vec2 vU; varying vec4 vC; varying vec4 vX; varying vec3 vWP; ${FOW_GLSL}
      void main(){ float l = length(vU); if (l > 1.) discard;
        float n = texture2D(uNoise, vU * .16 + vec2(vX.z, vX.z * 1.7)).r;
        float puff = smoothstep(0., .55, (1. - l) - (1. - n) * .55 * (.4 + vX.w));
        float glow = pow(max(1. - l, 0.), 3.6), add = max(vX.x, 0.), feuer = step(.28, vX.x) * step(vX.x, .45);
        float a = mix(puff, glow, add * (1. - feuer)) * vC.a;
        vec3 c = vC.rgb * mix(.72 + .42 * smoothstep(.8, -.8, vU.x * .5 - vU.y + (n - .5)), 1., add);
        // Feuer: innen weißglühend, nach außen und mit dem Alter rot und rußig
        float h = 1.25 * (1. - l) + (n - .5) * 1.5 + .4 - vX.w * .95;
        c = mix(c, mix(mix(vec3(.20, .05, .02), vec3(1., .40, .05), smoothstep(.05, .5, h)), vec3(1., .90, .56), smoothstep(.55, 1.1, h)), feuer);
        gl_FragColor = vec4(gwFow(c, vWP), 1.);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, c * c * mix(2.4, 3.4, feuer * smoothstep(.5, 1.1, h)), step(.2, vX.x)); // Glut ist heller als alles, was die Sonne bescheint
        gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1. - add)); }`, { ...sh }), 6);
    for (let i = 0; i < SMAX; i++) this.shots.push({ on: false, kind: 'spaeher', x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, t: 0, dur: 1, arc: 0, boom: 0, trail: 0, seen: true, hart: false });
  }
  get mesh(): THREE.Mesh { return this.q.mesh; }

  /** add: 0 deckend, 1 leuchtend, um 0.35 Feuer mit eigenem Farbverlauf, -1 langer Strahl in Flugrichtung */
  part(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, r: number, g: number, b: number, a: number, add: number, grav: number, warte = 0): void {
    let i = this.n;
    if (i >= PMAX * this.budget) i = Math.floor(Math.random() * i); else this.n++;
    const p = this.p, o = i * PF;
    p[o] = x; p[o + 1] = y; p[o + 2] = z; p[o + 3] = vx; p[o + 4] = vy; p[o + 5] = vz; p[o + 6] = -warte; p[o + 7] = life; p[o + 8] = s0; p[o + 9] = s1;
    p[o + 10] = r; p[o + 11] = g; p[o + 12] = b; p[o + 13] = a; p[o + 14] = add; p[o + 15] = grav;
  }
  smoke(x: number, y: number, z: number, s: number, dark: number): void {
    const c = 0.05 + (1 - dark) * 0.35;
    this.part(x, y, z, rand(0.3, 1.0), rand(1.4, 2.4), rand(-0.4, 0.2), rand(1.3, 2.2), s * 0.45, s * 1.6, c * 1.05, c, c * 0.98, 0.62, 0, 0.1);
  }
  fire(x: number, y: number, z: number, s: number): void {
    this.part(x, y, z, rand(-0.2, 0.4), rand(1.2, 2.2), rand(-0.2, 0.2), rand(0.35, 0.6), s * 0.8, s * 0.3, 1, 0.48, 0.1, 0.9, 0.4, 0);
  }
  /** Öliger Qualm eines brennenden Wracks, steigt hoch auf und zieht mit dem Wind */
  qualm(x: number, y: number, z: number, s: number): void {
    const c = rand(0.05, 0.11);
    this.part(x, y, z, rand(0.7, 1.5), rand(2.6, 3.8), rand(-0.5, 0.1), rand(2.2, 3.4), s * 0.5, s * 1.9, c * 1.05, c, c * 0.98, 0.7, 0, 0.9);
  }
  /** Stichflamme aus dem offenen Turmkranz */
  stichflamme(x: number, y: number, z: number, s: number): void {
    this.part(x + rand(-0.2, 0.2), y, z + rand(-0.2, 0.2), rand(-0.5, 0.5), rand(6, 10) * s, rand(-0.5, 0.5), rand(0.25, 0.45), 0.4 * s, 1.1 * s, 1, 0.5, 0.1, 0.95, 0.35, 0);
  }
  dust(x: number, y: number, z: number, s: number): void {
    this.part(x, y + 0.15, z, rand(-0.5, 0.5), rand(0.3, 0.9), rand(-0.5, 0.5), rand(0.7, 1.3), s * 0.35, s, 0.62, 0.42, 0.28, 0.3, 0, 0.2);
  }
  spark(x: number, y: number, z: number, n: number, v: number): void {
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28); this.part(x, y, z, Math.cos(a) * v * rand(0.4, 1), rand(0.3, 1.1) * v, Math.sin(a) * v * rand(0.4, 1), rand(0.25, 0.6), 0.2, 0.06, 1, 0.78, 0.35, 1, 0.8, -14); }
  }
  /** Elektroschweißen am Bau: blauweißer Blitz, gelbe Funken */
  schweissen(x: number, y: number, z: number): void {
    this.part(x, y, z, 0, 0, 0, 0.1, 1.1, 0.7, 0.7, 0.85, 1, 0.9, 1, 0); this.spark(x, y, z, 5, 3.2);
  }
  /** Schneidbrenner am Wrack: gelber Kern, lange Funken nach unten, etwas Qualm */
  schneiden(x: number, y: number, z: number): void {
    this.part(x, y, z, 0, 0, 0, 0.14, 0.75, 0.4, 1, 0.8, 0.45, 0.85, 1, 0); this.spark(x, y, z, 6, 4.2);
    this.part(x, y + 0.2, z, 0.3, 1, 0, 1.2, 0.2, 0.9, 0.28, 0.25, 0.23, 0.35, 0, 0);
  }
  /** Salz steigt aus einem Wrack auf */
  gewinn(x: number, y: number, z: number, n: number): void {
    for (let i = 0; i < n; i++) { const a = i * 2.4; this.part(x + Math.sin(a) * 0.9, y, z + Math.cos(a) * 0.9, 0, 2.2 + (i % 3) * 0.7, 0, 0.9, 0.2, 0.05, 1, 0.94, 1, 0.85, 0.5, -3); }
  }
  /** kurze violette Entladung an gestörten Gebäuden */
  zisch(x: number, y: number, z: number): void {
    this.part(x, y, z, 0, 0, 0, 0.12, 0.9, 0.5, 0.62, 0.4, 1, 0.9, 1, 0);
    for (let i = 0; i < 4; i++) this.part(x, y, z, rand(-3, 3), rand(0, 3), rand(-3, 3), rand(0.2, 0.45), 0.13, 0.05, 0.85, 0.72, 1, 1, 0.8, -9);
  }
  debris(x: number, y: number, z: number, n: number, side: number, scale: number): void {
    for (let i = 0; i < n; i++) {
      if (this.dn >= DMAX) return;
      const o = this.dn++ * DF, d = this.d, a = rand(0, 6.28), v = rand(2, 7);
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = Math.cos(a) * v; d[o + 4] = rand(5, 11); d[o + 5] = Math.sin(a) * v;
      d[o + 6] = rand(0, 6); d[o + 7] = rand(0, 6); d[o + 8] = rand(0, 6); d[o + 9] = rand(4, 12); d[o + 10] = 0; d[o + 11] = rand(1.6, 2.8); d[o + 12] = side; d[o + 13] = scale * rand(0.6, 1.5);
    }
  }
  private stueck(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, art: number, s: number): void {
    if (this.dn >= DMAX * (0.4 + 0.6 * this.budget)) return;
    const o = this.dn++ * DF, d = this.d;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = vx; d[o + 4] = vy; d[o + 5] = vz;
    d[o + 6] = rand(0, 6); d[o + 7] = rand(0, 6); d[o + 8] = rand(0, 6); d[o + 9] = rand(6, 16); d[o + 10] = 0; d[o + 11] = life; d[o + 12] = art; d[o + 13] = s;
  }
  /** Erdbrocken fliegen aus dem Einschlag */
  private brocken(x: number, y: number, z: number, s: number): void {
    const n = Math.round((3 + s * 4) * this.budget);
    for (let i = 0; i < n; i++) { const a = rand(0, 6.28), v = rand(1.5, 4.5) * (0.6 + s * 0.4); this.stueck(x, y, z, Math.cos(a) * v, rand(5, 10) * (0.55 + s * 0.35), Math.sin(a) * v, rand(1.1, 2), 2, rand(0.12, 0.3) * (0.7 + s * 0.3)); }
  }
  /** Patronenhülse springt rechts aus der Waffe; aus der Ferne sieht man sie ohnehin nicht */
  huelse(x: number, y: number, z: number, dx: number, dz: number, s: number): void {
    if (this.cd > 62) return;
    this.stueck(x, y, z, -dz * rand(1.2, 2.4), rand(2, 3.4), dx * rand(1.2, 2.4), rand(0.9, 1.5), 3, s);
  }
  bump(x: number, z: number, amt: number): void {
    const f = 1 - Math.hypot(x - this.cx, z - this.cz) / (this.cd * 0.9);
    if (f > 0) this.shake = Math.min(this.shake + amt * f, 0.9);
  }
  /** h: Höhe über Grund, in der Luft ohne Staub und Brandfleck */
  explode(x: number, z: number, s: number, h = 0): void {
    const g = heightAt(this.map, x, z), y = g + h + 0.4 * s;
    this.part(x, y + 0.3, z, 0, 0, 0, 0.16, 2.4 * s, 3.6 * s, 1, 0.78, 0.42, 1, 1, 0);
    // Feuerball, daraus löst sich etwas später dunkler Rauch
    const n = Math.round((5 + s * 3) * (0.4 + 0.6 * this.budget));
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.28), v = rand(0.6, 2.8) * s;
      this.part(x + Math.cos(a) * 0.3 * s, y, z + Math.sin(a) * 0.3 * s, Math.cos(a) * v, rand(1, 4.2) * s, Math.sin(a) * v, rand(0.35, 0.8), 0.65 * s, 1.6 * s, 1, 0.5, 0.1, 0.95, 0.35, 0);
      const c = rand(0.06, 0.13);
      this.part(x + Math.cos(a) * 0.4 * s, y + 0.5 * s, z + Math.sin(a) * 0.4 * s, Math.cos(a) * v, rand(1.4, 3.4) * s, Math.sin(a) * v, rand(1.1, 2.3), 0.6 * s, 1.9 * s, c * 1.08, c, c * 0.96, 0.66, 0, 0.6, rand(0.08, 0.3));
    }
    this.spark(x, y, z, Math.round(5 + s * 4), 7 + s * 2);
    if (h > 2) return;
    for (let i = 0; i < 3 + s * 2; i++) this.dust(x + rand(-1, 1) * s, g, z + rand(-1, 1) * s, 1.6 * s);
    this.brocken(x, g + 0.3, z, s);
    // Dreck spritzt in langen Strahlen hoch und fällt zurück
    const m = Math.round((4 + s * 4) * (0.4 + 0.6 * this.budget)), k = 0.55 + 0.35 * s;
    for (let i = 0; i < m; i++) { const a = (i + rand(0, 0.8)) * (6.28 / m), v = rand(1.5, 6) * k, e = rand(0.75, 1.15); this.part(x + Math.cos(a) * 0.3 * s, g + 0.3, z + Math.sin(a) * 0.3 * s, Math.cos(a) * v, rand(7, 13) * k, Math.sin(a) * v, rand(0.55, 0.95), 0.13 * s, 0.42 * s, 0.25 * e, 0.17 * e, 0.11 * e, 1, -1, -17); }
    this.dec.krater(x, z, 1.25 * s);
    this.dec.timed(SHAPE.glow, x, z, 2.6 * s, 3.4 * s, 0.35, 1, 0.66, 0.3, 0.6);
    this.dec.timed(SHAPE.glow, x, z, 0.8 * s, 0.7 * s, 3.2, 1, 0.34, 0.08, 0.4);
    this.druck?.(x, z, s);
    this.dec.timed(SHAPE.wave, x, z, 0.5 * s, 3.2 * s, 0.4, 1, 0.9, 0.75, 0.32);
    this.bump(x, z, 0.07 * s * s);
  }
  later(x: number, z: number, t: number, s: number, side: number): void {
    if (this.pn >= 48) return;
    const o = this.pn++ * 5, q = this.pending; q[o] = x; q[o + 1] = z; q[o + 2] = t; q[o + 3] = s; q[o + 4] = side;
  }

  shot(kind: Kind, x: number, y: number, z: number, tx: number, ty: number, tz: number, visible: boolean, hart = false): void {
    if (kind === 'sprenger') return; // zündet selbst, der Einschlag kommt als Treffer
    if (kind === 'brand') { if (visible) this.flamme(x, y, z, tx, ty, tz); return; }
    if (kind === 'bohrer') { if (visible) this.fraesen(tx, ty, tz, tx - x, tz - z); return; }
    const m = AMMO[kind] ?? AMMO.panzer!, f = m.flash, bg = BOGEN[kind], dist = Math.hypot(tx - x, tz - z) || 1, dx = (tx - x) / dist, dz = (tz - z) / dist, arc = bg ? bg[0] + dist * bg[1] : 0, up = arc ? 0.6 : 0;
    if (visible) {
      // Stichflamme: heller Kern, zwei Zungen in Schussrichtung
      this.part(x, y, z, 0, 0, 0, 0.07, 1.5 * f, 0.9 * f, 1, 0.62, 0.24, 0.8, 1, 0);
      this.part(x + dx * 0.3 * f, y + up * 0.3 * f, z + dz * 0.3 * f, dx * 4, 0, dz * 4, 0.08, 0.6 * f, 0.25 * f, 1, 0.86, 0.55, 1, 0.7, 0);
      if (f > 0.5) this.part(x + dx * 0.8 * f, y + up * 0.8 * f, z + dz * 0.8 * f, dx * 5, 0, dz * 5, 0.1, 0.42 * f, 0.15 * f, 1, 0.7, 0.3, 0.9, 0.7, 0);
      if (f > 1) {
        this.dec.timed(SHAPE.glow, x, z, 3.4 * f, 2.6 * f, 0.13, 1, 0.68, 0.32, 0.55); // der Boden leuchtet kurz auf
        for (let i = 0; i < 5; i++) this.part(x, y, z, dx * rand(1, 6), rand(0.2, 1.2) + up * 3, dz * rand(1, 6), rand(0.6, 1.2), 0.3 * f, 0.95 * f, 0.6, 0.55, 0.48, 0.42, 0, 0);
        const g = heightAt(this.map, x, z); if (y - g < 3.5) for (let i = 0; i < 3; i++) this.dust(x + rand(-0.6, 0.6), g, z + rand(-0.6, 0.6), 1.1 * f);
      }
      if (ROCKET.has(kind)) for (let i = 0; i < 4; i++) this.part(x - dx * 1.4, y, z - dz * 1.4, -dx * rand(2, 5), rand(0, 0.8), -dz * rand(2, 5), rand(0.5, 0.9), 0.25, 0.85, 0.7, 0.66, 0.6, 0.5, 0, 0); // Rückstrahl
    }
    let s: Shot | null = null;
    for (let i = 0; i < SMAX; i++) if (!this.shots[i]!.on) { s = this.shots[i]!; break; }
    if (!s) return;
    s.on = true; s.kind = kind; s.seen = visible; s.hart = hart; s.x0 = x; s.y0 = y; s.z0 = z; s.x1 = tx + rand(-0.35, 0.35); s.y1 = ty; s.z1 = tz + rand(-0.35, 0.35);
    s.t = 0; s.boom = 0; s.trail = 0; s.arc = arc; s.dur = dist / m.v;
  }
  /** Bohrkopf im Ziel: Funkenregen, Splitter und Steinstaub quer zur Vortriebsrichtung */
  private fraesen(x: number, y: number, z: number, dx: number, dz: number): void {
    const l = Math.hypot(dx, dz) || 1, qx = -dz / l, qz = dx / l, bx = x - (dx / l) * 1.5, bz = z - (dz / l) * 1.5;
    for (let i = 0; i < 9 * this.budget; i++) { const s = i % 2 ? 1 : -1, v = rand(3, 9); this.part(bx, y + rand(0, 1.2), bz, qx * s * v - (dx / l) * rand(0, 3), rand(1, 5), qz * s * v - (dz / l) * rand(0, 3), rand(0.25, 0.55), 0.17, 0.05, 1, 0.72, 0.28, 1, 0.8, -14); }
    for (let i = 0; i < 2; i++) this.part(bx, y, bz, rand(-1, 1), rand(0.6, 1.8), rand(-1, 1), rand(0.7, 1.2), 0.5, 1.5, 0.5, 0.42, 0.35, 0.45, 0, 0.2);
    this.brocken(bx, y, bz, 0.2);
  }
  /** Schlacke zerplatzt: glühende Klumpen spritzen umher und kühlen am Boden aus */
  private glut(x: number, z: number): void {
    const y = heightAt(this.map, x, z) + 0.4;
    for (let i = 0; i < 12 * this.budget; i++) { const a = rand(0, 6.28), v = rand(2, 6); this.part(x, y, z, Math.cos(a) * v, rand(3, 7), Math.sin(a) * v, rand(0.7, 1.2), 0.34, 0.1, 1, 0.5, 0.1, 1, 0.7, -13); }
    this.dec.timed(SHAPE.glow, x, z, 3.4, 2.8, 4.5, 1, 0.42, 0.08, 0.6);
  }
  /** Flammenstrahl: dichter heller Kern, der auf das Ziel zu breiter, röter und rußiger wird */
  private flamme(x: number, y: number, z: number, tx: number, ty: number, tz: number): void {
    const l = Math.hypot(tx - x, tz - z) || 1, n = Math.max(Math.round(13 * this.budget), 5), t = 0.42, vx = (tx - x) / t, vy = (ty - 0.5 - y) / t, vz = (tz - z) / t;
    for (let i = 0; i < n; i++) { // über den Weg verteilt, damit der Strahl zwischen zwei Schüssen nicht abreißt
      const k = i / n, s = 0.12 + k * 0.5, q = k * 0.35;
      this.part(x + (tx - x) * k * 0.7 + rand(-q, q), y + (ty - 0.5 - y) * k * 0.7 + rand(-q, q) * 0.6, z + (tz - z) * k * 0.7 + rand(-q, q), vx * rand(0.5, 0.75), vy * 0.6 + 0.8, vz * rand(0.5, 0.75), rand(0.28, 0.46), s, s * 1.9 + 0.15, 1, 0.72 - k * 0.32, 0.26 - k * 0.18, 0.85, 0.5, 0);
    }
    this.part(x, y, z, 0, 0, 0, 0.12, 0.5, 0.25, 1, 0.8, 0.4, 0.8, 1, 0);
    this.smoke(x + (tx - x) * 0.8, y + 0.5, z + (tz - z) * 0.8, 0.7, 0.75);
    this.dec.timed(SHAPE.glow, x + (tx - x) * 0.6, z + (tz - z) * 0.6, l * 0.4, l * 0.45, 0.32, 1, 0.5, 0.14, 0.35);
  }
  /** Einschlag: läuft noch ein passendes Geschoss, knallt es erst bei dessen Ankunft (dann true) */
  hit(x: number, z: number, splash: number, seen: boolean): boolean {
    const s = splash >= 3 ? 1.5 : splash > 0 ? 0.85 : 0;
    for (let i = 0; i < SMAX; i++) {
      const p = this.shots[i]!;
      if (p.on && p.boom === 0 && p.t < p.dur * 1.2 && Math.abs(p.x1 - x) < 2 && Math.abs(p.z1 - z) < 2 && (splash > 0) === (p.arc > 0 || KNALL.has(p.kind))) { p.boom = s || -1; return true; }
    }
    if (seen && s > 0) this.impact(x, z, s);
    return false;
  }
  /** Schweißfunken und Dunst an der Reparaturstelle; trupp: Verbandszeug statt Funken */
  repair(x: number, y: number, z: number, trupp: boolean): void {
    if (trupp) { for (let i = 0; i < 3; i++) this.part(x + rand(-0.5, 0.5), y + 0.4, z + rand(-0.5, 0.5), 0, rand(0.6, 1.1), 0, 0.8, 0.12, 0.05, 0.55, 0.95, 0.6, 0.8, 0.6, 0); return; }
    this.part(x, y, z, 0, 0, 0, 0.16, 0.9, 0.5, 0.7, 0.85, 1, 0.8, 1, 0); this.spark(x, y, z, 7, 3.4);
    this.part(x, y + 0.2, z, 0.3, 0.9, 0, 1.1, 0.2, 0.8, 0.5, 0.5, 0.5, 0.3, 0, 0);
  }
  private impact(x: number, z: number, s: number, y = heightAt(this.map, x, z) + 0.7, hart = false): void {
    if (hart) { // Metall: greller Punkt und weit spritzende Funken
      this.part(x, y, z, 0, 0, 0, 0.09, 0.5 + s * 0.9, 0.3, 1, 0.9, 0.7, 0.9, 1, 0); this.spark(x, y, z, Math.round((3 + s * 7) * this.budget), 4.5 + s * 4);
    }
    if (s > 0) { this.explode(x, z, s, Math.max(y - heightAt(this.map, x, z) - 1, 0)); return; }
    if (hart) return;
    this.spark(x, y - 0.3, z, 1, 3);
    for (let i = 0; i < 2; i++) this.part(x, y - 0.6, z, rand(-1, 1), rand(2.4, 4.2), rand(-1, 1), 0.45, 0.1, 0.16, 0.42, 0.3, 0.2, 0.9, 0, -11); // Erdspritzer
    if (Math.random() < 0.6) this.part(x, y - 0.4, z, 0, 0.8, 0, 0.5, 0.15, 0.55, 0.6, 0.45, 0.32, 0.4, 0, 0);
  }

  private trail(s: Shot, x: number, y: number, z: number, every: number, s0: number, s1: number, life: number, c: number, dt: number): void {
    s.trail += dt; if (s.trail < every) return;
    s.trail = 0; this.part(x, y, z, 0.1, 0.25, 0, life * rand(0.8, 1.2), s0, s1, c, c * 0.95, c * 0.9, 0.5, 0, 0);
  }

  update(dt: number, bolt: Batch, rocket: Batch, chunk: Batch, tints: ArrayLike<number>[]): void {
    for (let i = 0; i < SMAX; i++) {
      const s = this.shots[i]!; if (!s.on) continue;
      s.t += dt; if (s.t < 0) continue;
      const k = Math.min(s.t / s.dur, 1);
      const y = s.y0 + (s.y1 - s.y0) * k + s.arc * 4 * k * (1 - k);
      P.set(s.x0 + (s.x1 - s.x0) * k, y, s.z0 + (s.z1 - s.z0) * k);
      const m = AMMO[s.kind] ?? AMMO.panzer!;
      // Das Treffer-Ereignis kommt auf den Tick genau, das Geschoss darf darum kurz darauf warten
      if (k >= 1) { if (s.boom === 0 && s.t < s.dur + 0.06) continue; s.on = false; if (s.seen && s.kind === 'schlacke') this.glut(s.x1, s.z1); if (s.seen) this.impact(s.x1, s.z1, s.boom === 0 ? 0 : Math.max(s.boom, m.boom), s.y1, s.hart); continue; }
      if (!s.seen) continue;
      D.set(s.x1 - s.x0, s.y1 - s.y0 + s.arc * 4 * (1 - 2 * k), s.z1 - s.z0).normalize();
      Q.setFromUnitVectors(FWD, D);
      if (ROCKET.has(s.kind)) rocket.push(M.compose(P, Q, S.setScalar((s.kind === 'raketen' ? 1.25 : m.w) * GESCHOSS)), tints[0]!, 1);
      else bolt.push(M.compose(P, Q, S.set(m.w * GESCHOSS, m.w * GESCHOSS, m.l * GESCHOSS)), s.kind === 'schlacke' ? GLUT : s.arc ? GRANATE : TRACER, 1);
      if (ROCKET.has(s.kind)) {
        this.trail(s, P.x - D.x * 0.5, P.y - D.y * 0.5, P.z - D.z * 0.5, 0.02, 0.22, 0.6, 0.95, 0.78, dt);
        this.part(P.x - D.x * 0.55, P.y - D.y * 0.55, P.z - D.z * 0.55, 0, 0, 0, 0.05, 0.42, 0.2, 1, 0.6, 0.2, 0.9, 0.9, 0);
      } else if (s.kind === 'schlacke') { if ((s.trail += dt) > 0.025) { s.trail = 0; this.fire(P.x, P.y, P.z, 0.75); this.part(P.x, P.y, P.z, 0.2, 0.5, 0, 0.9, 0.2, 0.7, 0.16, 0.14, 0.13, 0.4, 0, 0); } }
      else if (s.arc) this.trail(s, P.x, P.y, P.z, 0.035, 0.12, 0.45, 0.7, 0.6, dt);
    }
    for (let i = 0; i < this.pn; i++) {
      const o = i * 5, q = this.pending;
      if ((q[o + 2]! -= dt) > 0) continue;
      const x = q[o]!, z = q[o + 1]!, s = q[o + 3]!, side = q[o + 4]!;
      this.pn--; q.copyWithin(o, this.pn * 5, this.pn * 5 + 5); i--;
      this.explode(x, z, s); this.debris(x, heightAt(this.map, x, z) + 1.5, z, 5, side, s);
    }
    const d = this.d;
    for (let i = 0; i < this.dn; i++) {
      const o = i * DF; d[o + 10]! += dt;
      if (d[o + 10]! > d[o + 11]!) { this.dn--; d.copyWithin(o, this.dn * DF, this.dn * DF + DF); i--; continue; }
      d[o + 4]! -= 20 * dt; d[o]! += d[o + 3]! * dt; d[o + 1]! += d[o + 4]! * dt; d[o + 2]! += d[o + 5]! * dt;
      const g = heightAt(this.map, d[o]!, d[o + 2]!) + 0.1;
      if (d[o + 1]! < g) { d[o + 1] = g; d[o + 4]! *= -0.32; d[o + 3]! *= 0.55; d[o + 5]! *= 0.55; d[o + 9]! *= 0.4; }
      d[o + 6]! += d[o + 9]! * dt; d[o + 7]! += d[o + 9]! * dt * 0.7;
      const s = d[o + 13]! * Math.min((d[o + 11]! - d[o + 10]!) * 2.5, 1), art = d[o + 12]!;
      M.compose(P.set(d[o]!, d[o + 1]!, d[o + 2]!), Q.setFromEuler(EU.set(d[o + 6]!, d[o + 7]!, d[o + 8]!)), S.set(s, art === 3 ? s : s * (art === 2 ? 0.8 : 1), art === 3 ? s * 2.6 : s));
      if (art > 1) bolt.push(M, art === 2 ? ERDE : MESSING, 0); else chunk.push(M, tints[art]!, 0);
    }
    const p = this.p, q = this.q, feuer = this.feuer; feuer.clear();
    for (let i = 0; i < this.n; i++) {
      const o = i * PF, k = (p[o + 6]! += dt) / p[o + 7]!;
      if (k >= 1) { this.n--; p.copyWithin(o, this.n * PF, this.n * PF + PF); i--; continue; }
      if (k < 0) continue; // kommt erst noch
      p[o + 4]! += p[o + 15]! * dt;
      const f = 1 - Math.min(dt * 1.6, 0.5); p[o + 3]! *= f; p[o + 5]! *= f; if (p[o + 15]! > -1) p[o + 4]! *= f;
      p[o]! += p[o + 3]! * dt; p[o + 1]! += p[o + 4]! * dt; p[o + 2]! += p[o + 5]! * dt;
      const add = p[o + 14]!, sz = p[o + 8]! + (p[o + 9]! - p[o + 8]!) * (add > 0 ? k : 1 - (1 - k) * (1 - k));
      const a = p[o + 13]! * (add > 0 ? 1 - k * k : Math.min(k * 9, 1) * (1 - (add ? k * k : k)));
      // Flammen und Blitze, die dicht beieinander brennen, werden zu einer Lichtquelle
      if (add > 0.28 && sz > 0.45 && this.feld) {
        const kx = Math.floor(p[o]! / 3), kz = Math.floor(p[o + 2]! / 3), key = kx * 4096 + kz, m = sz * sz * a; let g = feuer.get(key);
        if (!g) feuer.set(key, (g = [0, 0, 0, 0, 0, 0, 0]));
        g[0]! += p[o]! * m; g[1]! += p[o + 1]! * m; g[2]! += p[o + 2]! * m; g[3]! += p[o + 10]! ** 1.5 * m; g[4]! += p[o + 11]! ** 1.5 * m; g[5]! += p[o + 12]! ** 1.5 * m; g[6]! += m;
      }
      const j = q.n++, seed = (p[o + 7]! * 37.7) % 1;
      q.set(0, j, p[o]!, p[o + 1]!, p[o + 2]!, sz); q.set(1, j, p[o + 10]!, p[o + 11]!, p[o + 12]!, a); let w = seed * 6.28 + k * 0.5;
      if (add < 0) { D.set(p[o + 3]!, p[o + 4]!, p[o + 5]!); w = Math.atan2(-D.dot(this.rechts), D.dot(this.hoch)); }
      q.set(2, j, add, w, seed, k);
    }
    for (const g of feuer.values()) { const m = g[6]!, k = Math.sqrt(m); this.feld!.punkt(g[0]! / m, g[1]! / m + 1.2, g[2]! / m, Math.min(5 + k * 3.2, 20), g[3]! / m, g[4]! / m, g[5]! / m, Math.min(0.5 * k, 3.2)); }
    q.flush();
    this.shake *= Math.exp(-dt * 6);
  }
  dispose(): void { this.q.dispose(); }
}
