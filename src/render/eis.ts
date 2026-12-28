import * as THREE from 'three';
import { heightAt } from '../shared/terrain';
import type { GameMap, GameState } from '../shared/types';
import { SHAPE, type Decals, type Effects } from './fx';
import { Geo, box, rng, type Mat } from './geo';
import { patch, propMaterial, type Shared } from './materials';

import { ich } from '../shared/seite';
const m = (c: string): Mat => ({ c, flat: true, metal: 0 });

/** Loch im Eis: dunkles Wasser, darum aufgestellte Schollen */
function loch(): THREE.BufferGeometry {
  const g = new Geo(), q = rng(19), n = 11, SCHOLLE = [m('#bcd6e2'), m('#a3c4d4'), m('#dbe9ef')], f = new THREE.Shape();
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = 2.1 + q() * 0.7; if (i) f.lineTo(Math.cos(a) * r, Math.sin(a) * r); else f.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.add(new THREE.ShapeGeometry(f), m('#07161f'), 0, 0.03, 0, -Math.PI / 2);
  for (let i = 0; i < 13; i++) { const a = (i / 13) * Math.PI * 2 + q() * 0.3, r = i % 3 ? 2.35 + q() * 0.5 : 0.7 + q(); g.add(box(0.7 + q() * 0.8, 0.16, 0.6 + q() * 0.7, 0, 0.75, 0.9), SCHOLLE[i % 3]!, Math.sin(a) * r, 0.1 + q() * 0.12, Math.cos(a) * r, (q() - 0.5) * 0.9, a, (q() - 0.5) * 0.7); }
  const o = g.build(0); o.deleteAttribute('aMask'); return o;
}

/** Zugefrorener See einer Mission: Eisfläche mit Schneerand, Risse wachsen mit der Belastung */
export class Eis {
  readonly group = new THREE.Group();
  private mesh: THREE.Mesh | null = null; private key = '';
  private readonly riss = { value: 0 };
  private lochGeo: THREE.BufferGeometry | null = null; private lochMat: THREE.Material | null = null;
  constructor(private readonly map: GameMap, private readonly sh: Shared, private readonly dec: Decals, private readonly fx: Effects) {}

  private baue(cx: number, cz: number, r: number): THREE.Mesh {
    const pos: number[] = [], nor: number[] = [], rand: number[] = [], idx: number[] = [], K = Math.max(Math.round(r * 1.1), 8), S = 72, R = r + 2.4;
    for (let i = 0; i <= K; i++) for (let s = 0; s < S; s++) { const d = (R * i) / K, a = (s / S) * Math.PI * 2, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; pos.push(x, heightAt(this.map, x, z) + 0.07, z); nor.push(0, 1, 0); rand.push(r - d + 0.9 * Math.sin(a * 5 + cx) + 0.6 * Math.sin(a * 11 + cz)); }
    for (let i = 0; i < K; i++) for (let s = 0; s < S; s++) { const a = i * S + s, b = i * S + ((s + 1) % S), c = a + S, d = b + S; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aRand', new THREE.Float32BufferAttribute(rand, 1)); g.setIndex(idx);
    const mat = patch(new THREE.MeshPhongMaterial({ transparent: true, depthWrite: false, shininess: 90, specular: 0x303840, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), this.sh, 'gw-eis', (s) => {
      s.uniforms.uRiss = this.riss;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRand; varying float vRand;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRand = aRand;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
varying float vRand; uniform float uRiss; uniform vec3 uSun; ${/uniform sampler2D uNoise/.test(s.fragmentShader) ? '' : 'uniform sampler2D uNoise;'}
vec2 eisH(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
/* Abstand zur nächsten Kante zwischen zwei Schollen */
float eisK(vec2 p){ vec2 n = floor(p), f = fract(p), mr = vec2(0.); float d = 8.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + eisH(n + g) - f; float q = dot(r, r); if (q < d) { d = q; mr = r; } }
  d = 8.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = vec2(float(i), float(j)), r = g + eisH(n + g) - f; if (dot(mr - r, mr - r) > .0001) d = min(d, dot(.5 * (mr + r), normalize(r - mr))); }
  return d; }`)
        .replace('#include <color_fragment>', /* glsl */ `
vec2 ep = vWP.xz; vec4 e1 = texture2D(uNoise, ep * .021), e2 = texture2D(uNoise, ep * .11), e3 = texture2D(uNoise, ep * .43);
vec2 ew = ep + (e2.rg - .5) * 1.6; float fein = fwidth(ep.x) + fwidth(ep.y);
float k1 = eisK(ew * .16), k2 = eisK(ew * .42 + 7.);
vec3 ec = mix(vec3(.13, .27, .36), vec3(.30, .47, .55), smoothstep(.3, .7, e1.r * .7 + e2.b * .3));
ec += vec3(.10, .13, .14) * (1. - smoothstep(.0, .035 + fein * .1, k1)) * .55; // alte, verheilte Risse
float voll = clamp(uRiss, 0., 1.), an1 = smoothstep(0., .22, voll * 1.25 - e1.g * .75), an2 = smoothstep(0., .22, voll * 1.35 - .35 - e1.b * .7);
float b1 = .008 + .026 * voll, r1 = (1. - smoothstep(b1, b1 + .02 + fein * .16, k1)) * an1, r2 = (1. - smoothstep(.02, .055 + fein * .42, k2)) * an2;
ec = mix(ec, vec3(.80, .90, .95), max(r2 * .7, (1. - smoothstep(b1 + .02, b1 + .11 + fein * .16, k1)) * an1 * .75)); ec = mix(ec, vec3(.015, .05, .08), r1 * .92);
float weh = smoothstep(.60, .74, e1.a * .6 + e2.r * .4) * .75, ufer = 1. - smoothstep(.4, 2.6, vRand + (e2.g - .5) * 2.6), schnee = max(weh * (1. - max(r1, r2)), ufer);
ec = mix(ec, vec3(.74, .79, .85) * (.92 + .16 * e3.r), schnee);
diffuseColor = vec4(ec, smoothstep(-1.4, -.2, vRand + (e3.g - .5) * 1.4));`)
        .replace('#include <normal_fragment_maps>', 'vec3 en = normalize(vec3((e2.a - .5) * .10 + (e3.b - .5) * .05, 1., (e2.r - .5) * .10 + (e3.r - .5) * .05)); normal = normalize((viewMatrix * vec4(en, 0.)).xyz);')
        .replace('/*POST*/', /* glsl */ `/*POST*/
{ vec3 V = normalize(cameraPosition - vWP); float fr = (.10 + .7 * pow(max(1. - max(dot(V, en), 0.), 0.), 3.)) * (1. - schnee);
#if NUM_HEMI_LIGHTS > 0
  gl_FragColor.rgb = mix(gl_FragColor.rgb, hemisphereLights[0].skyColor * .34, fr);
#endif
#if NUM_DIR_LIGHTS > 0
  gl_FragColor.rgb += directionalLights[0].color * pow(max(dot(normalize(reflect(-V, en)), uSun), 0.), 40.) * .10 * (1. - schnee);
#endif
}`);
    });
    const o = new THREE.Mesh(g, mat); o.receiveShadow = true; o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = -1; o.name = 'eis'; return o;
  }

  draw(st: GameState, dt: number): void {
    const e = st.mission?.eis ?? null, key = e ? `${e.x.toFixed(1)} ${e.z.toFixed(1)} ${e.r}` : '';
    if (key !== this.key) { this.key = key; if (this.mesh) { this.group.clear(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); this.mesh = null; } if (e) { this.riss.value = e.riss; this.group.add((this.mesh = this.baue(e.x, e.z, e.r))); } }
    if (!e) return;
    // Risse springen auf und schließen sich nur langsam
    const d = e.riss - this.riss.value; this.riss.value += d * Math.min(dt * (d > 0 ? 6 : 1.5), 1);
    if (dt > 0 && e.riss > 0.5 && Math.random() < dt * 5 * e.riss) for (const u of st.entities.values()) {
      if (u.side !== ich || u.isBuilding || Math.hypot(u.x - e.x, u.z - e.z) > e.r || Math.random() < 0.5) continue;
      this.fx.part(u.x + (Math.random() - 0.5) * 3, heightAt(this.map, u.x, u.z) + 0.2, u.z + (Math.random() - 0.5) * 3, 0, 1.4, 0, 0.6, 0.12, 0.4, 0.85, 0.93, 1, 0.6, 0, -4);
    }
  }

  bruch(x: number, z: number): void {
    const { fx } = this, y = heightAt(this.map, x, z);
    this.lochGeo ??= loch(); this.lochMat ??= propMaterial(this.sh, false);
    const o = new THREE.Mesh(this.lochGeo, this.lochMat); o.position.set(x, y + 0.08, z); o.rotation.y = x * 1.7; o.receiveShadow = true; this.group.add(o);
    for (let i = 0; i < 46; i++) { const a = Math.random() * 6.283, v = 0.6 + Math.random() * 3.4, h = 0.75 + Math.random() * 0.25; fx.part(x + Math.sin(a) * 1.1, y + 0.2, z + Math.cos(a) * 1.1, Math.sin(a) * v, 5 + Math.random() * 7, Math.cos(a) * v, 0.9 + Math.random() * 0.8, 0.22, 0.75, h * 0.86, h * 0.95, h, 0.75, 0, -11); }
    for (let i = 0; i < 12; i++) { const a = i * 0.524; fx.part(x + Math.sin(a) * 1.8, y + 0.3, z + Math.cos(a) * 1.8, Math.sin(a) * 2.4, 0.9, Math.cos(a) * 2.4, 1.5, 0.7, 2.4, 0.8, 0.88, 0.94, 0.3, 0, 0); }
    fx.debris(x, y + 0.4, z, 6, 0, 0.6); fx.bump(x, z, 0.5);
    this.dec.timed(SHAPE.wave, x, z, 1.5, 9, 0.9, 0.8, 0.95, 1, 0.8);
  }
  dispose(): void { this.mesh?.geometry.dispose(); (this.mesh?.material as THREE.Material | undefined)?.dispose(); this.lochGeo?.dispose(); this.lochMat?.dispose(); }
}
