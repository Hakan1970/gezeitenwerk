import * as THREE from 'three';
import { heightAt } from '../shared/terrain';
import type { GameMap, GameState } from '../shared/types';
import { rng } from './geo';
import { FOW_GLSL, patch, propMaterial, upload, type Shared } from './materials';
import { buildProps } from './models';

const MARGIN = [80, 52, 34, 22, 14, 8, 4];

/** Weich überblendeter Kriegsnebel als kleine R8-Textur */
export class Fow {
  readonly tex: THREE.DataTexture;
  private readonly cur: Float32Array;
  private readonly goal: Float32Array;
  private readonly tmp: Float32Array;
  private readonly data: Uint8Array;
  private tick = -999;
  private busy = true;
  constructor(private readonly n: number) {
    this.cur = new Float32Array(n * n); this.goal = new Float32Array(n * n); this.tmp = new Float32Array(n * n);
    this.data = new Uint8Array(n * n);
    this.tex = new THREE.DataTexture(this.data, n, n, THREE.RedFormat);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.unpackAlignment = 1; this.tex.needsUpdate = true;
  }
  update(fog: Uint8Array, tick: number, dt: number): void {
    const n = this.n, { cur, goal, tmp, data } = this;
    if (tick - this.tick >= 3 || tick < this.tick) {
      const first = this.tick < 0;
      this.tick = tick; this.busy = true;
      for (let z = 0; z < n; z++) for (let x = 0, i = z * n; x < n; x++, i++)
        tmp[i] = fog[x ? i - 1 : i]! + 2 * fog[i]! + fog[x < n - 1 ? i + 1 : i]!;
      for (let z = 0; z < n; z++) for (let x = 0, i = z * n; x < n; x++, i++)
        goal[i] = (tmp[z ? i - n : i]! + 2 * tmp[i]! + tmp[z < n - 1 ? i + n : i]!) / 32;
      if (first) cur.set(goal);
    }
    if (!this.busy) return;
    const k = Math.min(dt * 4, 1);
    let moving = false;
    for (let i = 0; i < cur.length; i++) {
      const d = goal[i]! - cur[i]!;
      if (d > 0.004 || d < -0.004) { cur[i]! += d * k; moving = true; }
      data[i] = cur[i]! * 255;
    }
    this.busy = moving; this.tex.needsUpdate = true;
  }
}

export class Ground {
  readonly group = new THREE.Group();
  private readonly trash: { dispose(): void }[] = [];
  private readonly props: { mesh: THREE.InstancedMesh; all: Float32Array; pad: number }[] = [];
  private bx0 = 1; private bx1 = 0; private bz0 = 1; private bz1 = 0;
  readonly water: THREE.Mesh;
  private readonly waterMat: THREE.ShaderMaterial;
  readonly small: THREE.InstancedMesh[] = [];
  readonly terrain: THREE.Mesh;

  constructor(map: GameMap, sh: Shared) {
    this.terrain = this.makeTerrain(map, sh);
    const { mesh, mat } = this.makeWater(map, sh);
    this.water = mesh; this.waterMat = mat;
    this.group.add(this.terrain, this.water);
    this.makeProps(map, sh);
  }

  private makeTerrain(map: GameMap, sh: Shared): THREE.Mesh {
    const cs: number[] = [];
    for (const m of MARGIN) cs.push(-m);
    for (let i = 0; i <= map.n; i++) cs.push(i * map.tile);
    for (let i = MARGIN.length - 1; i >= 0; i--) cs.push(map.size + MARGIN[i]!);
    const w = cs.length, pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), info = new Float32Array(w * w * 2);
    const t = map.tile;
    for (let iz = 0, o = 0; iz < w; iz++) for (let ix = 0; ix < w; ix++, o++) {
      const x = cs[ix]!, z = cs[iz]!;
      const out = Math.max(-x, -z, x - map.size, z - map.size, 0);
      const h = heightAt(map, x, z);
      pos[o * 3] = x; pos[o * 3 + 2] = z;
      pos[o * 3 + 1] = h + (out > 0 ? Math.sin(x * 0.31) * Math.cos(z * 0.27) * Math.min(out * 0.06, 1.1) : 0);
      const dx = heightAt(map, x - t, z) - heightAt(map, x + t, z), dz = heightAt(map, x, z - t) - heightAt(map, x, z + t);
      const l = Math.hypot(dx, 2 * t, dz);
      nor[o * 3] = dx / l; nor[o * 3 + 1] = (2 * t) / l; nor[o * 3 + 2] = dz / l;
      // Mulden (0) und Kuppen (1) für falsche Umgebungsverdeckung
      const r = t * 2.5;
      const avg = (heightAt(map, x - r, z) + heightAt(map, x + r, z) + heightAt(map, x, z - r) + heightAt(map, x, z + r)) / 4;
      info[o * 2] = Math.min(Math.max(0.5 + (h - avg) * 0.45, 0), 1);
      const bx = Math.floor(x / t), bz = Math.floor(z / t);
      let b = 0;
      for (let a = -1; a <= 0; a++) for (let c = -1; c <= 0; c++) {
        const qx = bx + a, qz = bz + c;
        if (qx >= 0 && qz >= 0 && qx < map.n && qz < map.n && map.blocked[qz * map.n + qx]) b += 0.25;
      }
      info[o * 2 + 1] = b;
    }
    const idx = new Uint32Array((w - 1) * (w - 1) * 6);
    let k = 0;
    for (let iz = 0; iz < w - 1; iz++) for (let ix = 0; ix < w - 1; ix++) {
      const a = iz * w + ix, b = a + 1, c = a + w, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aInfo', new THREE.BufferAttribute(info, 2));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const mat = patch(new THREE.MeshLambertMaterial(), sh, 'gw-terrain', (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aInfo; varying vec2 vInfo; varying vec3 vWN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInfo = aInfo; vWN = normal;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vInfo; varying vec3 vWN; uniform float uLevel, uWet, uHigh; uniform vec3 uSun;')
        .replace('#include <color_fragment>', TERRAIN_COLOR)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gwN, 0.)).xyz);')
        .replace('/*POST*/', TERRAIN_POST);
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    this.trash.push(g, mat);
    return mesh;
  }

  private makeWater(map: GameMap, sh: Shared): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial } {
    const m = map.n + 1, half = new Uint16Array(m * m);
    for (let i = 0; i < half.length; i++) half[i] = THREE.DataUtils.toHalfFloat(map.heights[i]!);
    const tex = new THREE.DataTexture(half, m, m, THREE.RedFormat, THREE.HalfFloatType);
    tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const g = new THREE.PlaneGeometry(map.size + 160, map.size + 160).rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { ...sh, uHeight: { value: tex }, uTile: { value: map.tile }, uM: { value: m } },
      vertexShader: 'varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: WATER_FRAG,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(map.size / 2, 0, map.size / 2); mesh.renderOrder = 2; mesh.frustumCulled = false;
    this.trash.push(g, mat, tex);
    return { mesh, mat };
  }

  private makeProps(map: GameMap, sh: Shared): void {
    const geos = buildProps();
    const still = propMaterial(sh, false), sway = propMaterial(sh, true);
    this.trash.push(still, sway);
    const rnd = rng(map.rocks.length * 31 + map.n + Math.floor(map.heights[map.n * 7]! * 100));
    type Put = [number, number, number, number, number, number]; // x y z rot scale radius
    const lists: Record<string, Put[]> = { kelp: [], koralle: [], muschel: [], spanten: [], kiesel: [], basaltA: [], basaltB: [], basaltC: [] };
    const blocked = (x: number, z: number) => {
      const ix = Math.floor(x / map.tile), iz = Math.floor(z / map.tile);
      return ix < 0 || iz < 0 || ix >= map.n || iz >= map.n || map.blocked[iz * map.n + ix] === 1;
    };
    for (const r of map.rocks) {
      const q = rng(r.seed * 7 + 3), k = ['basaltA', 'basaltB', 'basaltC'][Math.floor(q() * 3)]!;
      lists[k]!.push([r.x, heightAt(map, r.x, r.z) - 0.15, r.z, q() * 6.28, r.r, r.r]);
    }
    // Schiffsgerippe nur dort, wo ohnehin niemand läuft: gesperrte Flächen oder jenseits des Rands
    const ribs = lists.spanten!;
    const far = (x: number, z: number, d: number) => ribs.every((p) => Math.hypot(p[0] - x, p[2] - z) > d);
    for (let i = 0; i < 500 && ribs.length < 3; i++) {
      const x = rnd() * map.size, z = rnd() * map.size;
      let c = 0;
      for (let a = 0; a < 8; a++) if (blocked(x + Math.sin(a * 0.785) * 4.5, z + Math.cos(a * 0.785) * 4.5)) c++;
      if (c >= 6 && blocked(x, z) && far(x, z, 28)) ribs.push([x, heightAt(map, x, z) - 0.2, z, rnd() * 6.28, 0.75 + rnd() * 0.3, 5]);
    }
    for (let i = 0; i < 40 && ribs.length < 7; i++) {
      const u = rnd() * map.size, o = -5 - rnd() * 3, s = Math.floor(rnd() * 4);
      const x = s === 0 ? o : s === 1 ? map.size - o : u, z = s === 2 ? o : s === 3 ? map.size - o : u;
      if (far(x, z, 30)) ribs.push([x, heightAt(map, x, z) - 0.3, z, s < 2 ? rnd() - 0.5 : 1.57 + rnd() - 0.5, 1, 6]);
    }
    const tries = Math.min(Math.floor((map.size * map.size) / 16), 2600);
    for (let i = 0; i < tries; i++) {
      const x = 1 + rnd() * (map.size - 2), z = 1 + rnd() * (map.size - 2), h = heightAt(map, x, z);
      const patchy = Math.sin(x * 0.13 + 2) + Math.cos(z * 0.11 + x * 0.05) + rnd() * 1.4;
      const kind = h < 0.45 ? (patchy > 1.15 ? 'kelp' : patchy > 0.85 ? 'koralle' : patchy > 0.78 ? 'muschel' : 'kiesel') : patchy > 1.9 ? 'koralle' : patchy > 1.62 ? 'muschel' : 'kiesel';
      if (kind === 'kiesel' && rnd() < 0.72) continue;
      const cap = kind === 'kelp' ? 260 : kind === 'kiesel' ? 220 : 110, l = lists[kind]!;
      if (l.length < cap) l.push([x, h - 0.04, z, rnd() * 6.28, 0.75 + rnd() * 0.7, 0.6]);
    }
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const [name, list] of Object.entries(lists)) {
      const g = geos[name as keyof typeof geos];
      if (!list.length) { g.dispose(); continue; }
      const mesh = new THREE.InstancedMesh(g, name === 'kelp' ? sway : still, list.length);
      list.forEach(([x, y, z, rot, s], i) => mesh.setMatrixAt(i, mt.compose(p.set(x, y, z), q.setFromAxisAngle(up, rot), sc.set(s, s, s))));
      mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = name !== 'kiesel';
      if (name === 'kelp' || name === 'koralle' || name === 'muschel') this.small.push(mesh);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.props.push({ mesh, all: (mesh.instanceMatrix.array as Float32Array).slice(), pad: name === 'spanten' ? 12 : name.startsWith('basalt') ? 7 : 2.5 });
      this.group.add(mesh); this.trash.push(g, mesh);
    }
  }

  /** Kleinzeug unter einem neuen Gebäude wegräumen */
  clear(x: number, z: number, r: number): void {
    for (const { all } of this.props) for (let i = 0; i < all.length; i += 16) {
      if (Math.abs(all[i + 12]! - x) < r && Math.abs(all[i + 14]! - z) < r) all[i + 13] = -1000;
    }
    this.bx0 = 1; this.bx1 = 0;
  }

  /** Nur Deko im Bild zeichnen; neu gefüllt wird erst, wenn die Kamera den Puffer verlässt */
  cull(x0: number, x1: number, z0: number, z1: number): void {
    const loose = (this.bx1 - this.bx0) * (this.bz1 - this.bz0) > (x1 - x0 + 12) * (z1 - z0 + 12) * 1.3;
    if (!loose && x0 >= this.bx0 && x1 <= this.bx1 && z0 >= this.bz0 && z1 <= this.bz1) return;
    this.bx0 = x0 - 6; this.bx1 = x1 + 6; this.bz0 = z0 - 6; this.bz1 = z1 + 6;
    for (let k = 0; k < this.props.length; k++) {
      const { mesh, all, pad } = this.props[k]!, out = mesh.instanceMatrix.array as Float32Array;
      let n = 0;
      for (let i = 0; i < all.length; i += 16) {
        const x = all[i + 12]!, z = all[i + 14]!;
        if (all[i + 13]! < -900 || x < this.bx0 - pad || x > this.bx1 + pad || z < this.bz0 - pad || z > this.bz1 + pad) continue;
        for (let j = 0; j < 16; j++) out[n * 16 + j] = all[i + j]!;
        n++;
      }
      mesh.count = n; mesh.visible = n > 0; if (n) upload(mesh.instanceMatrix, n);
    }
  }

  update(state: GameState): void { this.water.position.y = state.tide.level; }

  dispose(): void { for (const t of this.trash) t.dispose(); this.waterMat.dispose(); }
}

const TERRAIN_COLOR = /* glsl */ `
vec2 gp = vWP.xz; float gH = vWP.y;
vec4 nA = texture2D(uNoise, gp * .0137);
vec4 nB = texture2D(uNoise, mat2(.819,.574,-.574,.819) * gp * .071);
vec4 nC = texture2D(uNoise, mat2(.602,-.799,.799,.602) * gp * .31);
vec3 gwN = normalize(vWN);
float slope = 1. - gwN.y;
float rock = smoothstep(.10, .24, slope + (nB.r - .5) * .12 + (nC.g - .5) * .06);
rock = max(rock, smoothstep(.30, .85, vInfo.y + (nB.r - .5) * .5 + (nC.r - .5) * .25) * .9);
float up = smoothstep(-1.3, 2.5, gH + (nA.g - .5) * .9 + (nB.r - .5) * .6);
vec3 sand = mix(vec3(.30,.165,.115), vec3(.60,.315,.165), smoothstep(0., .5, up));
sand = mix(sand, vec3(.80,.49,.27), smoothstep(.45, 1., up));
sand = mix(sand, vec3(.70,.30,.20), smoothstep(.52, .8, nA.r) * .42 * smoothstep(.2,.6,up));
sand = mix(sand, vec3(.20,.17,.09), smoothstep(.50, .78, nB.g) * (1. - smoothstep(.12, .42, up)) * .75);
sand *= .84 + .32 * nC.r;
sand *= .90 + .2 * nB.g;
// Riffelmuster, driftet in Feldern
vec2 rd = normalize(vec2(.42, 1.));
float rw = dot(gp + (nA.ba - .5) * 2.6 + (nB.ba - .5) * .5, rd) * 6.2;
float rf = (1. - smoothstep(.9, 2.4, fwidth(rw))) * smoothstep(.30, .52, nA.g + (nB.r - .5) * .3) * (1. - rock);
float rs = sin(rw);
gwN = normalize(gwN + vec3(rd.x, 0., rd.y) * cos(rw) * rf * .30 + vec3(nC.b - .5, 0., nC.a - .5) * (.28 + rock * .7));
sand *= 1. + rs * rf * .10;
// Fels mit Bänderung
float band = texture2D(uNoise, vec2(gH * .33 + nB.r * .25, gp.x * .01 + gp.y * .01)).g;
vec3 rk = mix(vec3(.065,.058,.078), vec3(.235,.165,.15), smoothstep(.25, .75, band)) * (.7 + .6 * nC.r);
rk = mix(rk, vec3(.42,.25,.17), smoothstep(.45, .9, vInfo.x) * .5);
vec3 gc = mix(sand, rk, rock);
gc *= mix(.68, 1.10, smoothstep(.18, .72, vInfo.x));
// Nässe: Spülsaum über der Wasserlinie, Tiefland bleibt feucht
float wl = uWet + (nB.r - .5) * .7;
float wet = max(1. - smoothstep(wl, wl + .45, gH), (1. - smoothstep(uHigh - 1.3, uHigh - .05, gH + (nA.r - .5) * .9)) * .62) * (1. - rock * .5);
gc *= mix(1., .56, wet);
float flat1 = 1. - smoothstep(.004, .022, slope);
float pv = nA.r * .5 + nB.g * .52 - smoothstep(-.35, .75, gH) * .32;
float pool = smoothstep(.555, .59, pv) * flat1 * step(uLevel, gH);
gc *= mix(1., .42, pool) * (1. - .35 * smoothstep(.49, .56, pv) * flat1 * step(uLevel, gH));
gwN = normalize(mix(gwN, vec3(0.,1.,0.), pool * .92));
// Kaustik unter Wasser
float under = uLevel - gH;
if (under > 0.) {
  float ca = abs(texture2D(uNoise, gp * .09 + uTime * .014).r - texture2D(uNoise, gp * .08 - uTime * .012 + .37).r);
  gc *= 1. + (1. - smoothstep(0., .06, ca)) * 1.5 * exp(-under * .7) * smoothstep(0., .3, under);
}
gc *= .86 + .22 * smoothstep(.3, .62, texture2D(uNoise, gp * .0042 + uTime * .0011).r);
diffuseColor.rgb = gc;`;

const TERRAIN_POST = /* glsl */ `
vec3 gV = normalize(cameraPosition - vWP), gR = reflect(-gV, gwN);
float gF = pow(1. - max(dot(gwN, gV), 0.), 3.);
vec3 gSky = mix(vec3(1.05,.60,.34), vec3(.42,.52,.62), smoothstep(.1, .85, gR.y));
float gG = pow(max(dot(gR, normalize(vec3(uSun.x * .5, .75, -.62))), 0.), 26.);
gl_FragColor.rgb += (1. - pool) * wet * step(uLevel, gH) * (gSky * (.035 + gF * .35) + vec3(1.,.66,.36) * gG * .28);
vec4 pn = texture2D(uNoise, gp * .16 + uTime * .02);
vec3 pR = reflect(-gV, normalize(vec3((pn.b - .5) * .12, 1., (pn.a - .5) * .12)));
vec3 pS = mix(vec3(.78,.58,.46), vec3(.13,.33,.38), smoothstep(.45, .88, pR.y));
pS += vec3(.75,.5,.28) * pow(max(dot(pR, normalize(vec3(uSun.x * .5, .75, -.62))), 0.), 90.);
gl_FragColor.rgb = mix(gl_FragColor.rgb, pS * .62, pool * (.58 + gF * .4));`;

const WATER_FRAG = /* glsl */ `
varying vec3 vWP; uniform sampler2D uHeight; uniform float uTile, uM, uLevel; uniform vec3 uSun;
${FOW_GLSL}
void main(){
  vec2 p = vWP.xz;
  float d = uLevel - texture2D(uHeight, (p / uTile + .5) / uM).r;
  float sl = length(vec2(dFdx(d), dFdy(d))) / max(length(vec4(dFdx(p), dFdy(p))) * .7, 1e-4);
  vec4 a = texture2D(uNoise, p * .034 + vec2(uTime * .010, uTime * .007));
  vec4 b = texture2D(uNoise, p * .083 + vec2(-uTime * .015, uTime * .012));
  vec4 c = texture2D(uNoise, p * .29 + vec2(uTime * .02, -uTime * .026));
  d -= (.10 * b.r + .10 * c.r) * (1. - smoothstep(.25, .6, d)); // ausgefranste Uferlinie statt Dreieckskanten
  if (d < 0.) discard;
  vec2 g = (a.ba - .5) * 1.1 + (b.ba - .5) * .8 + (c.ba - .5) * .45;
  vec3 N = normalize(vec3(g.x * .34, 1., g.y * .34));
  vec3 V = normalize(cameraPosition - vWP), R = reflect(-V, N);
  float nv = max(dot(N, V), 0.);
  vec3 sky = mix(vec3(1.05,.66,.42), vec3(.30,.52,.62), smoothstep(.25, .9, R.y));
  float dk = 1. - exp(-d * .85);
  vec3 col = mix(vec3(.105,.36,.335), vec3(.010,.105,.145), smoothstep(.1, 1., dk));
  col *= .82 + .4 * a.r;
  float fr = .10 + .62 * pow(1. - nv, 2.6);
  col = mix(col, sky, fr);
  // Sonnenfunkeln: künstlich vor die Kamera gelegt, damit es aus der Schrägsicht wirkt
  vec3 L = normalize(vec3(uSun.x * .55, .78, -.60));
  float s = max(dot(R, L), 0.);
  col += vec3(1.,.74,.45) * (pow(s, 34.) * .20 + smoothstep(.55, .95, pow(s, 200.) * (.5 + c.r)) * 1.1);
  // Schaum: Brandungslinien, die auf das Ufer zulaufen
  float n = b.r * .6 + c.g * .55;
  float w1 = sin(d * 6. + uTime * 1.15 + a.r * 9.);
  float sd = d / clamp(sl, .05, .6); // Abstand zum Ufer in Metern
  float edge = 1. - smoothstep(.12 + n * n * 1.1, .30 + n * n * 1.5, sd);
  float lines = smoothstep(.72, .98, w1) * (1. - smoothstep(.15, 1.0, d)) * smoothstep(.42, .68, n);
  float caps = smoothstep(.80, .92, b.r * .5 + c.r * .55) * smoothstep(.5, 1.6, d) * .35;
  float foam = clamp(edge * smoothstep(.30, .62, c.r * .6 + n * .5) + lines * .85 + caps, 0., 1.);
  col = mix(col, vec3(.98,.90,.80), foam * .88);
  float al = mix(.30, .90, smoothstep(0., .85, dk)) + fr * .25;
  al = max(al, foam * .92) * smoothstep(0., .05, d);
  gl_FragColor = vec4(gwFow(col, vWP), clamp(al, 0., 1.));
  // im Unbekannten deckend, sonst verrät der Rand die Karte
  gl_FragColor.a = mix(1., gl_FragColor.a, smoothstep(.06, .46, texture2D(uFow, p / uSize).r)) * step(0., d);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
