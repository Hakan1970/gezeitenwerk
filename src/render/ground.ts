import * as THREE from 'three';
import { heightAt } from '../shared/terrain';
import type { GameMap, SaltNode } from '../shared/types';
import { ausfahrten, buildBahn, einschnitt, gleisAbstand, type Ausfahrt } from './bahn';
import { rng } from './geo';
import { patch, propMaterial, upload, type Shared } from './materials';
import { buildProps } from './models';

/** Stützstellen jenseits des Kartenrands für das Randgebirge */
const MARGIN = [92, 78, 66, 56, 47, 40, 34, 29, 24.5, 20.5, 17, 13.5, 10.5, 8, 5.5, 3.5, 1.6];
const glatt = (t: number) => { const c = t < 0 ? 0 : t > 1 ? 1 : t; return c * c * (3 - 2 * c); };

/** Höhe des Geländes auch außerhalb der Karte: dort steigen geschichtete Tafelberge auf, nach Süden niedrig, damit sie die Sicht nicht verstellen */
function randhoehe(map: GameMap, aus: Ausfahrt[]): (x: number, z: number) => number {
  return (x, z) => {
    const ox = Math.max(-x, x - map.size, 0), oz = Math.max(-z, z - map.size, 0), o = Math.hypot(ox, oz), h = heightAt(map, x, z);
    if (o <= 0) return h;
    const sued = z > map.size ? glatt((z - map.size) / (ox + 6)) : 0;
    const grat = 0.5 + 0.28 * Math.sin(x * 0.071 + 1.3 * Math.sin(z * 0.043)) + 0.22 * Math.sin(z * 0.113 + x * 0.037 + 2) + 0.12 * Math.sin(x * 0.23) * Math.cos(z * 0.19);
    let b = glatt((o - 2.5) / 34) * (13 + 17 * Math.max(grat, 0)) + Math.sin(x * 0.31) * Math.cos(z * 0.27) * Math.min(o * 0.06, 1.1);
    // Tafelberge: Stufen von gut drei Metern mit steilen Kanten
    const s = b / 3.4, f = s - Math.floor(s); b = (Math.floor(s) + glatt((f - 0.45) / 0.5)) * 3.4 * 0.75 + b * 0.25;
    b = b * (1 - sued) + Math.min(b, o * 0.24, 5) * sued;
    const frei = glatt((einschnitt(aus, x, z) - 7.5) / 7);
    return h * (1 - glatt(o / 14) * 0.4) + b * frei;
  };
}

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
  readonly small: THREE.InstancedMesh[] = [];
  readonly terrain: THREE.Mesh;

  constructor(map: GameMap, sh: Shared, salts: Iterable<SaltNode>) {
    const boden = randhoehe(map, ausfahrten(map)), felder = [...salts], still = propMaterial(sh, false), sway = propMaterial(sh, true);
    this.trash.push(still, sway);
    this.terrain = this.makeTerrain(map, sh, boden, felder);
    this.group.add(this.terrain);
    const bahn = buildBahn(map, boden);
    // ein Netz, aber Schatten werfen nur Masten, Signale und Wagen, nicht Gleis und Drähte
    const m = new THREE.Mesh(bahn.geo, still); m.receiveShadow = m.castShadow = true; m.matrixAutoUpdate = false; this.group.add(m); this.trash.push(bahn.geo);
    m.onBeforeShadow = () => bahn.geo.setDrawRange(0, bahn.schatten); m.onAfterShadow = () => bahn.geo.setDrawRange(0, Infinity);
    this.makeProps(map, boden, felder, still, sway);
  }

  private makeTerrain(map: GameMap, sh: Shared, boden: (x: number, z: number) => number, felder: SaltNode[]): THREE.Mesh {
    const cs: number[] = [];
    for (const m of MARGIN) cs.push(-m);
    for (let i = 0; i <= map.n; i++) cs.push(i * map.tile);
    for (let i = MARGIN.length - 1; i >= 0; i--) cs.push(map.size + MARGIN[i]!);
    const w = cs.length, pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), info = new Float32Array(w * w * 3);
    const t = map.tile, tief = tiefland(map);
    for (let iz = 0, o = 0; iz < w; iz++) for (let ix = 0; ix < w; ix++, o++) {
      const x = cs[ix]!, z = cs[iz]!;
      const h = boden(x, z);
      pos[o * 3] = x; pos[o * 3 + 1] = h; pos[o * 3 + 2] = z;
      const dx = boden(x - t, z) - boden(x + t, z), dz = boden(x, z - t) - boden(x, z + t);
      const l = Math.hypot(dx, 2 * t, dz);
      nor[o * 3] = dx / l; nor[o * 3 + 1] = (2 * t) / l; nor[o * 3 + 2] = dz / l;
      // Mulden (0) und Kuppen (1) für falsche Umgebungsverdeckung
      const r = t * 2.5;
      const avg = (boden(x - r, z) + boden(x + r, z) + boden(x, z - r) + boden(x, z + r)) / 4;
      info[o * 3] = Math.min(Math.max(0.5 + (h - avg) * 0.45, 0), 1);
      const bx = Math.floor(x / t), bz = Math.floor(z / t);
      let b = 0;
      for (let a = -1; a <= 0; a++) for (let c = -1; c <= 0; c++) {
        const qx = bx + a, qz = bz + c;
        if (qx >= 0 && qz >= 0 && qx < map.n && qz < map.n && map.blocked[qz * map.n + qx]) b += 0.25;
      }
      info[o * 3 + 1] = b;
      // Salzpfannen: rund um die Vorkommen und in den tiefsten flachen Senken, nie auf dem Bahndamm
      let s = 1e9; for (const f of felder) s = Math.min(s, Math.hypot(f.x - x, f.z - z));
      const flach = 1 - glatt((1 - nor[o * 3 + 1]!) * 30), senke = glatt((tief + 0.12 - h) / 0.5) * glatt((gleisAbstand(map.rail, x, z) - 4) / 5);
      info[o * 3 + 2] = Math.max(1 - glatt((s - 3.5) / 7.5), senke) * flach * (1 - b);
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
    g.setAttribute('aInfo', new THREE.BufferAttribute(info, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const mat = patch(new THREE.MeshLambertMaterial(), sh, `gw-terrain-${map.kind}`, (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aInfo; varying vec3 vInfo; varying vec3 vWN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInfo = aInfo; vWN = normal;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vInfo; varying vec3 vWN;')
        .replace('#include <color_fragment>', TERRAIN_COLOR.replace('/*LAND*/', LAND[map.kind]))
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gwN, 0.)).xyz);');
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    this.trash.push(g, mat);
    return mesh;
  }

  private makeProps(map: GameMap, boden: (x: number, z: number) => number, felder: SaltNode[], still: THREE.Material, sway: THREE.Material): void {
    const geos = buildProps();
    const rnd = rng(map.rocks.length * 31 + map.n + Math.floor(map.heights[map.n * 7]! * 100));
    type Put = [number, number, number, number, number, number]; // x y z rot scale radius
    const lists: Record<string, Put[]> = { gras: [], busch: [], felsA: [], felsB: [] };
    const blocked = (x: number, z: number) => {
      const ix = Math.floor(x / map.tile), iz = Math.floor(z / map.tile);
      return ix < 0 || iz < 0 || ix >= map.n || iz >= map.n || map.blocked[iz * map.n + ix] === 1;
    };
    for (const r of map.rocks) {
      const q = rng(r.seed * 7 + 3), k = q() < 0.6 ? 'felsA' : 'felsB';
      lists[k]!.push([r.x, heightAt(map, r.x, r.z) - 0.15, r.z, q() * 6.28, r.r, r.r]);
    }
    // Felsblöcke im Randgebirge
    for (let i = 0; i < 90; i++) {
      const o = 2 + rnd() * 26, u = rnd() * (map.size + 40) - 20, s = Math.floor(rnd() * 4), x = s === 0 ? -o : s === 1 ? map.size + o : u, z = s === 2 ? -o : s === 3 ? map.size + o : u;
      if (einschnitt(ausfahrten(map), x, z) > 8) lists[i % 3 ? 'felsA' : 'felsB']!.push([x, boden(x, z) - 0.4, z, rnd() * 6.28, 1 + rnd() * 1.7, 3]);
    }
    const tries = Math.min(Math.floor((map.size * map.size) / 9), 3200), salz = (x: number, z: number) => felder.reduce((d, f) => Math.min(d, Math.hypot(f.x - x, f.z - z)), 1e9);
    for (let i = 0; i < tries; i++) {
      const x = -12 + rnd() * (map.size + 24), z = -12 + rnd() * (map.size + 24);
      if (gleisAbstand(map.rail, x, z) < 2.7 || einschnitt(ausfahrten(map), x, z) < 5) continue;
      // Gras steht in Horsten beieinander, Büsche gern am Fuß der Felsen, auf dem Salz wächst fast nichts
      const horst = Math.sin(x * 0.17 + 2 + Math.sin(z * 0.09)) + Math.cos(z * 0.15 + x * 0.06) + rnd() * 1.3, fels = blocked(x + 3, z) || blocked(x - 3, z) || blocked(x, z + 3) || blocked(x, z - 3);
      if (salz(x, z) < 8) continue;
      if (horst < 1.35 && rnd() < 0.86) continue;
      const kind = rnd() < (fels ? 0.45 : 0.15) ? 'busch' : 'gras', cap = kind === 'gras' ? 700 : 210, l = lists[kind]!;
      if (l.length < cap) l.push([x, boden(x, z) - 0.05, z, rnd() * 6.28, (kind === 'busch' ? 0.6 : 0.75) + rnd() * 0.75, 0.6]);
    }
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const [name, list] of Object.entries(lists)) {
      const g = geos[name as keyof typeof geos];
      if (!list.length) { g.dispose(); continue; }
      const mesh = new THREE.InstancedMesh(g, name === 'gras' ? sway : still, list.length);
      list.forEach(([x, y, z, rot, s], i) => mesh.setMatrixAt(i, mt.compose(p.set(x, y, z), q.setFromAxisAngle(up, rot), sc.set(s, s, s))));
      mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = name !== 'gras';
      if (name === 'gras' || name === 'busch') this.small.push(mesh);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.props.push({ mesh, all: (mesh.instanceMatrix.array as Float32Array).slice(), pad: name.startsWith('fels') ? 7 : 2.5 });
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

  dispose(): void { for (const t of this.trash) t.dispose(); }
}

/** Höhe, unter der nur das tiefste Zehntel des freien Geländes liegt */
function tiefland(map: GameMap): number {
  const h: number[] = []; for (let i = 0; i < map.n * map.n; i++) if (!map.blocked[i]) h.push(map.heights[Math.floor(i / map.n) * (map.n + 1) + (i % map.n)]!);
  h.sort((a, b) => a - b); return h[Math.floor(h.length * 0.1)] ?? -99;
}

/** Eigene Farbstimmung je Kartentyp, vor Salz und Fels auf die Erde gerechnet */
const LAND: Record<GameMap['kind'], string> = {
  paesse: '',
  pfanne: 'erde = mix(erde, vec3(dot(erde, vec3(.34))) * vec3(1.42, 1.36, 1.22), .62);',
  schlucht: 'erde *= vec3(1.10, .80, .66);',
  oase: '', hochgebirge: '', revier: '', stadt: '',
};

const TERRAIN_COLOR = /* glsl */ `
vec2 gp = vWP.xz; float gH = vWP.y;
vec4 nA = texture2D(uNoise, gp * .0137);
vec4 nB = texture2D(uNoise, mat2(.819,.574,-.574,.819) * gp * .071);
vec4 nC = texture2D(uNoise, mat2(.602,-.799,.799,.602) * gp * .31);
vec3 gwN = normalize(vWN);
float slope = 1. - gwN.y;
float rock = smoothstep(.09, .22, slope + (nB.r - .5) * .12 + (nC.g - .5) * .06);
rock = max(rock, smoothstep(.30, .85, vInfo.y + (nB.r - .5) * .5 + (nC.r - .5) * .25) * .85);
// Trockener Boden: Staub, rötliche Erde, Schotterfelder, Matten aus altem Gras
vec3 erde = mix(vec3(.42,.30,.195), vec3(.62,.485,.335), smoothstep(.30, .70, nA.g * .6 + nB.r * .4));
erde = mix(erde, vec3(.47,.275,.18), smoothstep(.55, .8, nA.r) * .5);
float schotter = smoothstep(.50, .66, nA.b * .35 + nB.g * .65 + (.5 - vInfo.x) * .5) * (1. - rock);
erde = mix(erde, mix(vec3(.30,.245,.20), vec3(.55,.46,.37), smoothstep(.35, .65, nC.g)), schotter * .72);
float halm = smoothstep(.52, .72, nA.g * .4 + nB.b * .2 + nC.b * .45) * (1. - schotter);
erde = mix(erde, vec3(.46,.40,.20), halm * .55);
vec4 nD = texture2D(uNoise, mat2(.31,.95,-.95,.31) * gp * .83);
erde *= .80 + .40 * mix(nC.r, nD.r, .5);
erde *= mix(1., .62 + .76 * nD.g, .2 + schotter * .55);
/*LAND*/
gwN = normalize(gwN + vec3(nC.b - .5, 0., nC.a - .5) * (.30 + rock * .6 + schotter * .3) + vec3(nD.b - .5, 0., nD.a - .5) * (.05 + schotter * .35));
// Salzpfanne: heller Teller mit ausgefranstem Rand und Schwundrissen
float pfanne = smoothstep(.34, .60, vInfo.z + (nB.r - .5) * .55 + (nC.r - .5) * .16) * (1. - rock);
if (pfanne > .01) {
  vec2 q = gp * .62 + (nB.ba - .5) * .7, qi = floor(q), qf = q - qi; float d1 = 9., d2 = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y)), k = qi + o, h = fract(sin(vec2(dot(k, vec2(127.1, 311.7)), dot(k, vec2(269.5, 183.3)))) * 43758.5453);
    float d = length(o + .15 + h * .7 - qf); if (d < d1) { d2 = d1; d1 = d; } else d2 = min(d2, d);
  }
  float e = d2 - d1, fw = fwidth(q.x) + fwidth(q.y), riss = 1. - smoothstep(.02, .07 + fw, e), wulst = smoothstep(.04, .10, e) * (1. - smoothstep(.10, .26, e));
  vec3 sa = mix(vec3(.74,.67,.58), vec3(.93,.90,.86), smoothstep(.25, .7, nB.g + (nC.r - .5) * .4));
  sa = mix(sa * (1. + wulst * .12), vec3(.42,.32,.23), riss * .75 * (1. - smoothstep(.25, .8, fw)));
  sa = mix(sa, vec3(.78,.60,.55), smoothstep(.55, .8, nA.r) * .35);
  erde = mix(erde, sa, pfanne); gwN = normalize(mix(gwN, vec3(0., 1., 0.), pfanne * .7));
}
// Fels in waagerechten Schichten: jede Bank mit eigener Farbe, dunkle Fugen dazwischen
float lage = gH * 1.35 + (nB.r - .5) * .7 + (nA.r - .5) * 1.6, bank = floor(lage), lf = lage - bank, hs = fract(sin(bank * 12.9898) * 43758.5453);
vec3 rk = hs < .3 ? vec3(.37,.215,.15) : hs < .55 ? vec3(.54,.39,.27) : hs < .8 ? vec3(.32,.24,.195) : vec3(.68,.56,.43);
rk = mix(rk, vec3(.44,.31,.22), .28) * (.62 + .62 * mix(nC.r, nD.r, .4));
float lw = clamp(fwidth(lage) * 1.2, .02, .5), fuge = 1. - smoothstep(.05, .14 + lw, min(lf, 1. - lf));
rk *= 1. - fuge * .5 * (1. - smoothstep(.3, .9, lw)); rk *= .86 + .28 * lf;
rk = mix(rk, erde * .92, smoothstep(.80, .97, gwN.y) * .55);
vec3 gc = mix(erde, rk, rock);
gc *= mix(.70, 1.10, smoothstep(.18, .72, vInfo.x));
gc *= .88 + .2 * smoothstep(.3, .62, texture2D(uNoise, gp * .0042 + uTime * .0011).r); // Wolkenschatten
diffuseColor.rgb = gc;`;
