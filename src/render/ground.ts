import * as THREE from 'three';
import { heightAt } from '../shared/terrain';
import type { GameMap, Jahreszeit, MapKind, SaltNode } from '../shared/types';
import { ausfahrten, buildBahn, einschnitt, gleisAbstand, schienenAbstand, type Ausfahrt } from './bahn';
import { rng } from './geo';
import { bodenShader } from './bodenfarben';
import { hausMaterial } from './hausmaterial';
import { NEU, angleichen, baueDeko, baueWasser, dekoMaterial, mitSchnee, wegeTextur, type Deko } from './landschaft';
import { patch, upload, type Shared } from './materials';
import { buildProps } from './models';
import { STIL, Natur, type Fels, type Pflanze } from './natur';

/** Stützstellen jenseits des Kartenrands für das Randgebirge */
const MARGIN = [92, 78, 66, 56, 47, 40, 34, 29, 24.5, 20.5, 17, 13.5, 10.5, 8, 5.5, 3.5, 1.6];
/** Dichtere Stützstellen für Landschaften mit Felsrelief */
const MARGIN_FEIN = [92, 80, 69, 60, 52, 46, 41, 37, 33.5, 30.5, 27.5, 25, 22.5, 20, 17.5, 15, 12.5, 10, 8, 6, 4.2, 2.6, 1.3];
const glatt = (t: number) => { const c = t < 0 ? 0 : t > 1 ? 1 : t; return c * c * (3 - 2 * c); };

/** Randgebirge der neuen Landschaften: Höhe über dem Kartenrand, o = Abstand vom Rand */
const RAND: Partial<Record<MapKind, (o: number, x: number, z: number, grat: number) => number>> = {
  // Dünenzüge mit steiler Leeseite, dahinter einzelne Tafelberge
  oase: (o, x, z, grat) => {
    const t = (x * 0.86 + z * 0.51) * 0.055 + 0.8 * Math.sin(z * 0.045) + 0.5 * Math.sin(x * 0.06), f = t - Math.floor(t), d = glatt((o - 1) / 16) * (1.2 + 3.4 * glatt(f / 0.74) * (1 - glatt((f - 0.74) / 0.26)));
    const tafel = glatt((0.5 * Math.sin(x * 0.052 + 0.6) + 0.5 * Math.sin(z * 0.061 + 2.1) + 0.25 * grat - 0.18) / 0.16) * glatt((o - 12) / 5);
    return d + tafel * (11 + 3 * Math.floor(grat * 2.5)) * (0.55 + 0.45 * glatt((o - 20) / 4));
  },
  // schroffe, hohe Gipfel
  hochgebirge: (o, x, z, grat) => {
    const zack = 1 - Math.abs(Math.sin(x * 0.083 + 1.1 * Math.sin(z * 0.05))) * 0.55 - Math.abs(Math.sin(z * 0.097 + 0.9 * Math.sin(x * 0.041) + 1)) * 0.45;
    return glatt((o - 2) / 38) * (14 + 30 * zack + 8 * grat) + Math.sin(x * 0.37) * Math.cos(z * 0.33) * Math.min(o * 0.1, 1.8);
  },
  // geschüttete Kegelhalden und Abbauterrassen
  revier: (o, x, z, grat) => {
    const cx = Math.round(x / 31) * 31 + 6 * Math.sin(z * 0.05), cz = Math.round(z / 31) * 31 + 6 * Math.sin(x * 0.05), kegel = Math.max(1 - Math.hypot(x - cx, z - cz) / 17, 0) * 12;
    const b = glatt((o - 2) / 30) * (6 + 9 * Math.max(grat, 0)), s = b / 2.6, f = s - Math.floor(s);
    return Math.max((Math.floor(s) + glatt((f - 0.5) / 0.45)) * 2.6, kegel * glatt((o - 4) / 12));
  },
  // sanfte, niedrige Hügel
  stadt: (o, x, z, grat) => glatt((o - 2) / 44) * (4 + 6 * Math.max(grat, 0)) + Math.sin(x * 0.09) * Math.cos(z * 0.08) * Math.min(o * 0.04, 0.8),
};

/** Straßen, die am Kartenrand enden, laufen dort gerade weiter und brauchen ebenfalls einen Einschnitt */
function strassenEnden(map: GameMap): Ausfahrt[] {
  const out: Ausfahrt[] = [];
  for (const r of map.roads) if (r.length > 1) for (const a of [r[0]!, r[r.length - 1]!]) {
    const d = [a.x, map.size - a.x, a.z, map.size - a.z], k = d.indexOf(Math.min(...d)); if (d[k]! > 4) continue;
    out.push({ x: a.x, z: a.z, dx: k === 0 ? -1 : k === 1 ? 1 : 0, dz: k === 2 ? -1 : k === 3 ? 1 : 0 });
  }
  return out;
}

/** Höhe des Geländes auch außerhalb der Karte: dort steigen geschichtete Tafelberge auf, nach Süden niedrig, damit sie die Sicht nicht verstellen */
function randhoehe(map: GameMap, aus: Ausfahrt[]): (x: number, z: number) => number {
  const form = RAND[map.kind];
  return (x, z) => {
    const ox = Math.max(-x, x - map.size, 0), oz = Math.max(-z, z - map.size, 0), o = Math.hypot(ox, oz), h = heightAt(map, x, z);
    if (o <= 0) return h;
    const sued = z > map.size ? glatt((z - map.size) / (ox + 6)) : 0;
    const grat = 0.5 + 0.28 * Math.sin(x * 0.071 + 1.3 * Math.sin(z * 0.043)) + 0.22 * Math.sin(z * 0.113 + x * 0.037 + 2) + 0.12 * Math.sin(x * 0.23) * Math.cos(z * 0.19);
    let b: number;
    if (form) b = form(o, x, z, grat);
    else {
    b = glatt((o - 2.5) / 34) * (13 + 17 * Math.max(grat, 0)) + Math.sin(x * 0.31) * Math.cos(z * 0.27) * Math.min(o * 0.06, 1.1);
    // Tafelberge: Stufen von gut drei Metern mit steilen Kanten
    const s = b / 3.4, f = s - Math.floor(s); b = (Math.floor(s) + glatt((f - 0.45) / 0.5)) * 3.4 * 0.75 + b * 0.25;
    }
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
  private szene = false;
  constructor(private readonly n: number) {
    this.cur = new Float32Array(n * n); this.goal = new Float32Array(n * n); this.tmp = new Float32Array(n * n);
    this.data = new Uint8Array(n * n);
    this.tex = new THREE.DataTexture(this.data, n, n, THREE.RedFormat);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.unpackAlignment = 1; this.tex.needsUpdate = true;
  }
  /** blick: Kamera einer Zwischensequenz; ihr Umkreis ist hell, bei hart sofort */
  update(fog: Uint8Array, tick: number, dt: number, blick: { x: number; z: number; r: number; hart: boolean } | null = null): void {
    const n = this.n, { cur, goal, tmp, data } = this;
    if (!blick !== !this.szene || blick?.hart) { this.szene = !!blick; this.tick = -9; }
    if (blick || tick - this.tick >= 3 || tick < this.tick) {
      const first = this.tick === -999;
      this.tick = tick; this.busy = true;
      for (let z = 0; z < n; z++) for (let x = 0, i = z * n; x < n; x++, i++)
        tmp[i] = fog[x ? i - 1 : i]! + 2 * fog[i]! + fog[x < n - 1 ? i + 1 : i]!;
      for (let z = 0; z < n; z++) for (let x = 0, i = z * n; x < n; x++, i++)
        goal[i] = (tmp[z ? i - n : i]! + 2 * tmp[i]! + tmp[z < n - 1 ? i + n : i]!) / 32;
      if (blick) for (let z = 0; z < n; z++) for (let x = 0, i = z * n; x < n; x++, i++) {
        const d = Math.hypot(x + 0.5 - blick.x * n, z + 0.5 - blick.z * n) / (blick.r * n), k = Math.min(Math.max((1.5 - d) * 2, 0), 1);
        goal[i] = Math.max(goal[i]!, 0.45 + 0.55 * k);
      }
      if (first || blick?.hart) cur.set(goal);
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
  private readonly props: { mesh: THREE.InstancedMesh; all: Float32Array; pad: number; /** Radius, Höhe und Deckung bei Größe 1, für die Schattenfuge am Fuß */ fuss?: Fuss }[] = [];
  /** Körper im Bild für lichtfeld.ts: x, z, Radius, Fuß, Oberkante, Deckung */
  readonly koerper = new Float32Array(1100 * 6); koerperN = 0; stand = 0;
  /** Kacheln des Geländes mit ihren Grenzen; gezeichnet werden nur die im Bild */
  private stuecke: Stueck[] = [];
  private bx0 = 1; private bx1 = 0; private bz0 = 1; private bz1 = 0;
  readonly small: THREE.InstancedMesh[] = [];
  readonly terrain: THREE.Mesh;
  private readonly natur: Natur | null = null;
  private netz!: (x: number, z: number) => number;
  private readonly geraeumt: [number, number, number][] = [];
  /** false, solange Bilder und Felsen dieser Landschaft noch laden */
  fertig = true;

  constructor(map: GameMap, sh: Shared, salts: Iterable<SaltNode>, jahreszeit: Jahreszeit = 'sommer', halb = false) {
    const aus = [...ausfahrten(map), ...strassenEnden(map)], eben = randhoehe(map, aus), stil = STIL[map.kind], boden = stil ? relief(map, eben, aus) : eben, felder = [...salts], still = dekoMaterial(sh, false), sway = dekoMaterial(sh, true);
    this.trash.push(still, sway);
    if (stil) this.natur = new Natur(sh, halb, stil, jahreszeit);
    this.terrain = this.makeTerrain(map, sh, halb, boden, felder, jahreszeit);
    this.group.add(this.terrain);
    const bahn = buildBahn(map, boden, aus), wasser = baueWasser(map, sh);
    if (wasser) { this.group.add(wasser); this.trash.push(wasser.geometry, wasser.material as THREE.Material); }
    // ein Netz, aber Schatten werfen nur Masten, Signale und Wagen, nicht Gleis und Drähte
    if (bahn.geo.getAttribute('position').count) {
    const m = new THREE.Mesh(bahn.geo, hausMaterial(sh, 'fest')); this.trash.push(m.material as THREE.Material); m.receiveShadow = m.castShadow = true; m.matrixAutoUpdate = false; this.group.add(m);
    m.onBeforeShadow = () => bahn.geo.setDrawRange(0, bahn.schatten); m.onAfterShadow = () => bahn.geo.setDrawRange(0, Infinity);
    }
    this.trash.push(bahn.geo);
    const n = this.natur; if (!n) { this.makeProps(map, boden, felder, still, sway, jahreszeit, aus); return; }
    this.trash.push(n); this.fertig = false;
    void n.laden().then((da) => { if (da) this.setzeNatur(map, this.netz, felder, jahreszeit, aus, n, still); }, () => this.makeProps(map, boden, felder, still, sway, jahreszeit, aus)).then(() => {
      for (const g of this.geraeumt.splice(0)) this.raeume(...g);
      this.bx0 = 1; this.bx1 = 0; this.fertig = true;
    });
  }

  private makeTerrain(map: GameMap, sh: Shared, halb: boolean, boden: (x: number, z: number) => number, felder: SaltNode[], jahreszeit: Jahreszeit): THREE.Mesh {
    const cs: number[] = [];
    const fein = this.natur && !halb ? 2 : 1, rand = this.natur && !halb ? MARGIN_FEIN : MARGIN;
    for (const m of rand) cs.push(-m);
    for (let i = 0; i <= map.n * fein; i++) cs.push((i * map.tile) / fein);
    for (let i = rand.length - 1; i >= 0; i--) cs.push(map.size + rand[i]!);
    const w = cs.length, pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), info = new Float32Array(w * w * 4), neu = NEU.has(map.kind);
    const t = map.tile, nt = t / fein, tief = tiefland(map);
    for (let iz = 0, o = 0; iz < w; iz++) for (let ix = 0; ix < w; ix++, o++) {
      const x = cs[ix]!, z = cs[iz]!;
      const h = boden(x, z);
      pos[o * 3] = x; pos[o * 3 + 1] = h; pos[o * 3 + 2] = z;
      const dx = boden(x - nt, z) - boden(x + nt, z), dz = boden(x, z - nt) - boden(x, z + nt);
      const l = Math.hypot(dx, 2 * nt, dz);
      nor[o * 3] = dx / l; nor[o * 3 + 1] = (2 * nt) / l; nor[o * 3 + 2] = dz / l;
      // Mulden (0) und Kuppen (1) für falsche Umgebungsverdeckung
      const r = t * 2.5;
      const avg = (boden(x - r, z) + boden(x + r, z) + boden(x, z - r) + boden(x, z + r)) / 4;
      info[o * 4] = Math.min(Math.max(0.5 + (h - avg) * 0.45, 0), 1);
      const bx = Math.floor(x / t), bz = Math.floor(z / t);
      let b = 0;
      for (let a = -1; a <= 0; a++) for (let c = -1; c <= 0; c++) {
        const qx = bx + a, qz = bz + c;
        if (qx >= 0 && qz >= 0 && qx < map.n && qz < map.n && map.blocked[qz * map.n + qx]) b += 0.25;
      }
      // vierter Wert: grüner Saum am Wasser, in der Stadt gepflasterte Plätze
      let saum = 0;
      for (const s of map.water) { const d = Math.hypot(s.x - x, s.z - z) - s.r; saum = Math.max(saum, 1 - glatt((d + 0.5) / (7 + s.r * 0.55))); if (d < 5 && h < s.y + 0.12) saum = 1; if (d < 4) b *= glatt((h - s.y - 0.5) / 1.2); }
      if (map.kind === 'stadt') {
        for (const s of map.houses) saum = Math.max(saum, 1 - glatt((Math.hypot(Math.max(Math.abs(s.x - x) - s.w / 2, 0), Math.max(Math.abs(s.z - z) - s.d / 2, 0)) - 0.6) / 4.2));
        for (const s of map.points) saum = Math.max(saum, 1 - glatt((Math.hypot(s.x - x, s.z - z) - s.r) / 3.5));
      }
      info[o * 4 + 3] = saum;
      info[o * 4 + 1] = b;
      // Salzpfannen: rund um die Vorkommen und in den tiefsten flachen Senken, nie auf dem Bahndamm
      let s = 1e9; for (const f of felder) s = Math.min(s, Math.hypot(f.x - x, f.z - z));
      const flach = 1 - glatt((1 - nor[o * 3 + 1]!) * 30), senke = neu || map.viadukt ? 0 : glatt((tief + 0.12 - h) / 0.5) * glatt((schienenAbstand(map, x, z) - 4) / 5);
      info[o * 4 + 2] = Math.max(1 - glatt((s - 3.5) / 7.5), senke) * flach * (1 - b);
    }
    const idx = new Uint32Array((w - 1) * (w - 1) * 6);
    let k = 0;
    for (let iz = 0; iz < w - 1; iz++) for (let ix = 0; ix < w - 1; ix++) {
      const a = iz * w + ix, b = a + 1, c = a + w, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
    // Höhe auf dem gezeichneten Netz; am Handy ist es gröber als das Gelände selbst, sonst schweben Felsen darüber
    const feld = (v: number) => { let a = 0, b = w - 2; while (a < b) { const c = (a + b + 1) >> 1; if (cs[c]! <= v) a = c; else b = c - 1; } return a; };
    this.netz = (x, z) => {
      const ix = feld(x), iz = feld(z), u = Math.min(Math.max((x - cs[ix]!) / (cs[ix + 1]! - cs[ix]!), 0), 1), v = Math.min(Math.max((z - cs[iz]!) / (cs[iz + 1]! - cs[iz]!), 0), 1), y = (a: number, b: number) => pos[((iz + b) * w + ix + a) * 3 + 1]!;
      return u + v <= 1 ? y(0, 0) + (y(1, 0) - y(0, 0)) * u + (y(0, 1) - y(0, 0)) * v : y(1, 1) + (y(0, 1) - y(1, 1)) * (1 - u) + (y(1, 0) - y(1, 1)) * (1 - v);
    };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const land = bodenShader(map, jahreszeit), wege = map.roads.length ? wegeTextur(map) : null;
    if (wege) this.trash.push(wege);
    const mat = patch(new THREE.MeshLambertMaterial(), sh, land.key, (s) => {
      if (wege) s.uniforms.uWege = { value: wege };
      if (this.natur) Object.assign(s.uniforms, this.natur.boden);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aInfo; varying vec4 vInfo; varying vec3 vWN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInfo = aInfo; vWN = normal;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uKorn; uniform vec3 uSun; float gwGlitzer = 0.; varying vec4 vInfo; varying vec3 vWN;' + land.kopf + mitSchnee(s.fragmentShader))
        .replace('#include <color_fragment>', land.farbe)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gwN, 0.)).xyz);')
        // Schnee- und Salzkristalle blitzen einzeln auf, wo die Sonne hinkommt; aus der Ferne verschwimmt es
        .replace('/*POST*/', /* glsl */ `if (gwGlitzer > .05 && uKorn > .5) {
          vec2 q = vWP.xz * 9., z = floor(q), h = fract(sin(vec2(dot(z, vec2(127.1, 311.7)), dot(z, vec2(269.5, 183.3)))) * 43758.5453); float fern = 1. - smoothstep(.35, 1.1, fwidth(q.x) + fwidth(q.y));
          if (fern > 0.) { vec3 v = normalize(cameraPosition - vWP), k = normalize(gwN + vec3(h.x - .5, 0., h.y - .5) * 1.5); float b = pow(max(dot(k, normalize(v + uSun)), 0.), 420.) * (1. - smoothstep(.1, .32, length(q - z - .5)));
            gl_FragColor.rgb += reflectedLight.directDiffuse * b * gwGlitzer * fern * 14.; } }`);
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; if (this.natur) this.stuecke = teile(cs, w, idx);
    mesh.renderOrder = 1; // nach Gebäuden und Fahrzeugen: verdeckter Boden wird gar nicht erst berechnet
    this.trash.push(g, mat);
    return mesh;
  }

  private makeProps(map: GameMap, boden: (x: number, z: number) => number, felder: SaltNode[], still: THREE.Material, sway: THREE.Material, jahreszeit: Jahreszeit, aus: Ausfahrt[]): void {
    const geos: Partial<Record<string, THREE.BufferGeometry>> & ReturnType<typeof buildProps> = buildProps(); angleichen(geos, map.kind, jahreszeit);
    const neu = NEU.has(map.kind), winter = jahreszeit === 'winter';
    const rnd = rng(map.rocks.length * 31 + map.n + Math.floor(map.heights[map.n * 7]! * 100));
    type Put = [number, number, number, number, number, number]; // x y z rot scale radius
    const frei = platz(map, felder), lists: Record<string, Put[]> = { gras: [], busch: [], felsA: [], felsB: [] };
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
      if (einschnitt(aus, x, z) > 8) lists[i % 3 ? 'felsA' : 'felsB']!.push([x, boden(x, z) - 0.4, z, rnd() * 6.28, 1 + rnd() * 1.7, 3]);
    }
    const tries = Math.min(Math.floor((map.size * map.size) / 9), 3200), salz = (x: number, z: number) => felder.reduce((d, f) => Math.min(d, Math.hypot(f.x - x, f.z - z)), 1e9);
    for (let i = 0; i < tries; i++) {
      const x = -12 + rnd() * (map.size + 24), z = -12 + rnd() * (map.size + 24);
      if (schienenAbstand(map, x, z) < 2.7 || einschnitt(aus, x, z) < 5) continue;
      // Gras steht in Horsten beieinander, Büsche gern am Fuß der Felsen, auf dem Salz wächst fast nichts
      const horst = Math.sin(x * 0.17 + 2 + Math.sin(z * 0.09)) + Math.cos(z * 0.15 + x * 0.06) + rnd() * 1.3, fels = blocked(x + 3, z) || blocked(x - 3, z) || blocked(x, z + 3) || blocked(x, z - 3);
      if (salz(x, z) < 8) continue;
      if (neu && !frei(x, z, 0.7) || winter && rnd() < 0.45 || map.kind === 'oase' && rnd() < 0.62 || map.kind === 'hochgebirge' && rnd() < 0.35) continue;
      if (horst < 1.35 && rnd() < 0.86) continue;
      const kind = rnd() < (fels ? 0.45 : 0.15) ? 'busch' : 'gras', cap = kind === 'gras' ? 700 : 210, l = lists[kind]!;
      if (l.length < cap) l.push([x, boden(x, z) - 0.05, z, rnd() * 6.28, (kind === 'busch' ? 0.6 : 0.75) + rnd() * 0.75, 0.6]);
    }
    if (neu) for (const [name, liste] of Object.entries(pflanzen(map, boden, frei, aus, jahreszeit))) if (liste.length) { lists[name] = liste; geos[name] = baueDeko(name as Deko, jahreszeit); }
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (const [name, list] of Object.entries(lists)) {
      const g = geos[name]!;
      if (!list.length) { g.dispose(); continue; }
      const mesh = new THREE.InstancedMesh(g, name === 'gras' || name === 'schilf' ? sway : still, list.length);
      list.forEach(([x, y, z, rot, s], i) => mesh.setMatrixAt(i, mt.compose(p.set(x, y, z), q.setFromAxisAngle(up, rot), sc.set(s, s, s))));
      mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = !FLACH.has(name);
      if (KLEIN.has(name)) this.small.push(mesh);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.props.push({ mesh, all: (mesh.instanceMatrix.array as Float32Array).slice(), pad: KLEIN.has(name) ? 2.5 : 7 });
      this.group.add(mesh); this.trash.push(g, mesh);
    }
  }

  /** Gescannte Felsen, Wände an den Hängen und Nadelbäume setzen */
  private setzeNatur(map: GameMap, boden: (x: number, z: number) => number, felder: SaltNode[], zeit: Jahreszeit, aus: Ausfahrt[], n: Natur, still: THREE.Material): void {
    const q = rng(map.rocks.length * 17 + map.n), S = map.size, frei = platz(map, felder), dicht = gesperrt(map), nass = ufer(map), zu = (x: number, z: number) => dicht(x, z) && nass(x, z) > 1.5, anteil = n.stil.wenigFels ?? 1;
    type Put = { x: number; y: number; z: number; rot: number; kipp: number; s: number };
    const lagen = new Map<THREE.BufferGeometry, Put[]>(), auf = (g: THREE.BufferGeometry, p: Put) => { const l = lagen.get(g); if (l) l.push(p); else lagen.set(g, [p]); };
    const von = (a: Fels) => n.steine.filter((s) => s.art === a), klein = [...von('stein'), ...von('brocken')], mittel = [...von('klotz'), ...von('block'), ...von('stein')];
    const stein = (l: typeof klein, x: number, z: number, weit: number, tief = 0.28) => { const f = l[Math.floor(q() * l.length)]!, s = weit / Math.max(f.mass[0], f.mass[2]); let y = boden(x, z); const mitte = y; for (let k = 0; k < 6; k++) y = Math.min(y, boden(x + Math.cos(k * 1.047) * weit * 0.42, z + Math.sin(k * 1.047) * weit * 0.42)); /* am Hang zählt die tiefste Stelle, sonst steht die Talseite in der Luft */ auf(f.geo, { x, y: Math.max(y - f.mass[1] * s * tief * 0.8, mitte - f.mass[1] * s * 0.62) - 0.05, z, rot: q() * 6.28, kipp: (q() - 0.5) * 0.35, s }); };
    // Felswände: Blick hangabwärts, der Rücken muss ganz im Hang stecken und der Fuß auf gesperrtem Boden stehen
    const waende: { x: number; z: number; b: number }[] = [], arten = [...von('wand'), ...von('hang'), ...von('stufe')];
    for (let i = 0, viele = Math.floor(((S + 60) / 3) ** 2 * 1.4 * anteil); i < viele; i++) {
      const x = -30 + q() * (S + 60), z = -30 + q() * (S + 42), e = 2.2, gx = boden(x - e, z) - boden(x + e, z), gz = boden(x, z - e) - boden(x, z + e), st = Math.hypot(gx, gz) / (2 * e);
      if (st < 0.5 || !zu(x, z) || einschnitt(aus, x, z) < 14 || schienenAbstand(map, x, z) < 9) continue;
      const dx = gx / (st * 2 * e), dz = gz / (st * 2 * e), f = arten[Math.floor(q() * arten.length)]!, [mb, mh, mt] = f.mass;
      let s = 0; for (const v of [1.15, 0.9, 0.7, 0.55, 0.42, 0.32]) { // so groß, wie der Hang es verbirgt
        const t = (mt * v) / 2, b = (mb * v) / 2, fuss = boden(x + dx * t * 0.7, z + dz * t * 0.7), h = mh * v - 0.12 * mh * v;
        if ([-0.6, 0, 0.6].every((k) => boden(x - dx * t - dz * b * k, z - dz * t + dx * b * k) + 0.1 > fuss + h * 0.95) && [-0.9, -0.45, 0, 0.45, 0.9].every((k) => zu(x + dx * (t + 0.4) - dz * b * k, z + dz * (t + 0.4) + dx * b * k))) { s = v * (0.94 + q() * 0.12); break; }
      }
      if (!s || waende.some((w) => Math.hypot(w.x - x, w.z - z) < (w.b + mb * s) * 0.36)) continue;
      const t = (mt * s) / 2; waende.push({ x, z, b: mb * s });
      auf(f.geo, { x, y: Math.min(...[-0.42, -0.2, 0, 0.2, 0.42].map((k) => boden(x + dx * t * 0.9 - dz * mb * s * k, z + dz * t * 0.9 + dx * mb * s * k))) - mh * s * 0.1, z, rot: Math.atan2(dx, dz), kipp: 0, s });
      for (let j = 0; j < 3; j++) { const sx = x + dx * (t + q() * 2) - dz * (q() - 0.5) * mb * s, sz = z + dz * (t + q() * 2) + dx * (q() - 0.5) * mb * s; if (zu(sx, sz)) stein(klein, sx, sz, 0.5 + q() * 1.3); }
    }
    for (const r of map.rocks) { const k = rng(r.seed)(); if (waende.some((w) => Math.hypot(w.x - r.x, w.z - r.z) < w.b * 0.3) || k > 0.2 + anteil * 0.8 || nass(r.x, r.z) < 0.5) continue; stein(k < 0.45 ? mittel : klein, r.x, r.z, Math.min(r.r * (k < 0.45 ? 2.5 : 1.7), 3.6)); }
    // Geröll auf freiem Boden bleibt flach, es sperrt nichts
    for (let i = 0; i < Math.min((S * S) / 60, 700); i++) { const x = q() * S, z = q() * S; if (Math.sin(x * 0.13) + Math.cos(z * 0.11 + 1) + q() > 0.7 && frei(x, z, 0.6)) stein(klein, x, z, 0.25 + q() * q() * 0.75, 0.45); }

    const pfl: Record<Pflanze, Put[]> = { fichte: [], kiefer: [], latsche: [], horst: [], busch: [], baum: [], birke: [], palme: [], schilf: [] }, flaeche = (S / 160) ** 2, kisten = new Map<number, number[]>();
    const steil = (x: number, z: number) => Math.hypot(boden(x + 1, z) - boden(x - 1, z), boden(x, z + 1) - boden(x, z - 1)) / 2;
    /** Mindestabstand über ein Raster, sonst wird das Setzen auf großen Karten langsam */
    const eng = (x: number, z: number, d: number) => { const kx = Math.floor(x / 3), kz = Math.floor(z / 3); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = kisten.get((kx + a) * 4096 + kz + b); if (l) for (let i = 0; i < l.length; i += 2) if (Math.hypot(l[i]! - x, l[i + 1]! - z) < d) return true; } const s = kx * 4096 + kz, l = kisten.get(s); if (l) l.push(x, z); else kisten.set(s, [x, z]); return false; };
    const tief = tiefland(map), baeume = n.stil.baeume * flaeche;
    for (let i = 0; i < 9000 * flaeche && pfl.fichte.length + pfl.kiefer.length < baeume; i++) {
      const x = -26 + q() * (S + 52), z = -26 + q() * (S + 34), wald = Math.sin(x * 0.11 + 1.7 * Math.sin(z * 0.06)) + Math.cos(z * 0.13 + 0.8) + q() * 0.7;
      if (wald < 0.25 || !zu(x, z) || steil(x, z) > 1.15 || !frei(x, z, 0.9) || einschnitt(aus, x, z) < 5 || waende.some((w) => Math.hypot(w.x - x, w.z - z) < w.b * 0.34) || eng(x, z, 1.25)) continue;
      const art = !n.stil.fichten || Math.sin(x * 0.05 + z * 0.07) + q() * 0.8 > 0.75 ? 'kiefer' : 'fichte'; pfl[art].push({ x, y: boden(x, z) - 0.12, z, rot: q() * 6.28, kipp: (q() - 0.5) * 0.07, s: 0.55 + q() * 0.35 + 0.35 * q() * q() });
    }
    for (let i = 0; i < 3200 * flaeche; i++) {
      const x = -14 + q() * (S + 28), z = -14 + q() * (S + 28), horste = Math.sin(x * 0.17 + 2 + Math.sin(z * 0.09)) + Math.cos(z * 0.15 + x * 0.06) + q() * 1.3; if (!frei(x, z, 0.7) || einschnitt(aus, x, z) < 5 || steil(x, z) > 1 || (!NEU.has(map.kind) && boden(x, z) < tief + 0.2)) continue; // auf dem Salz wächst nichts
      const hang = zu(x, z), strauch = n.stil.zweige === 'laub' ? 'busch' : 'latsche', art = hang && q() < 0.35 ? strauch : 'horst', l = pfl[art]; if ((horste < 1.2 && q() < 0.88) || l.length > (art === 'horst' ? n.stil.horste : n.stil.buesche) * flaeche || (zeit === 'winter' && art === 'horst' && q() < 0.5)) continue;
      l.push({ x, y: boden(x, z) - 0.05, z, rot: q() * 6.28, kipp: 0, s: art === 'horst' ? 0.7 + q() * 0.7 : 0.6 + q() * 0.6 });
    }
    // Palmen, Laubbäume und Schilf stehen, wo sie immer standen; Loren, Schrott und Mauern bleiben gebaute Körper
    const gebaut: [Deko, Put[]][] = [];
    if (n.stil.zweige === 'laub') for (const [k, l] of Object.entries(pflanzen(map, boden, frei, aus, zeit)) as [Deko, Setzung[]][]) {
      const puts = l.map(([x, y, z, rot, s]): Put => ({ x, y, z, rot, kipp: 0, s }));
      if (k === 'palme' || k === 'baum' || k === 'birke' || k === 'schilf') pfl[k].push(...puts); else gebaut.push([k, puts]);
    }
    const mt = new THREE.Matrix4(), dr = new THREE.Quaternion(), eu = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    const baue = (g: THREE.BufferGeometry, l: Put[], stoff: THREE.Material, pad: number, tiefe?: THREE.Material, winzig = false, fuss?: Fuss) => {
      if (!l.length) return; const mesh = new THREE.InstancedMesh(g, stoff, l.length);
      l.forEach((o, i) => mesh.setMatrixAt(i, mt.compose(p.set(o.x, o.y, o.z), dr.setFromEuler(eu.set(o.kipp, o.rot, o.kipp * 0.6, 'YXZ')), sc.setScalar(o.s))));
      mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = !winzig; if (tiefe) mesh.customDepthMaterial = tiefe;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.props.push({ mesh, all: (mesh.instanceMatrix.array as Float32Array).slice(), pad, fuss }); this.group.add(mesh); this.trash.push(mesh);
    };
    for (const [g, l] of lagen) { g.computeBoundingSphere(); const r = g.boundingSphere!.radius; baue(g, l, n.felsStoff, r * 1.2 + 3, undefined, false, [r * 0.6, r * 0.6, 0.7]); }
    for (const [k, l] of Object.entries(pfl) as [Pflanze, Put[]][]) { const g = n.geos[k], winzig = k === 'horst' || k === 'schilf'; if (g) baue(g, l, n.blattStoff, winzig ? 2 : 6, n.blattTiefe, winzig, KRONE[k]); }
    for (const [k, l] of gebaut) { const g = baueDeko(k, zeit); this.trash.push(g); baue(g, l, still, 7); }
  }

  /** Kleinzeug unter einem neuen Gebäude wegräumen */
  clear(x: number, z: number, r: number): void { if (this.fertig) this.raeume(x, z, r); else this.geraeumt.push([x, z, r]); }
  private raeume(x: number, z: number, r: number): void {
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
    if (this.stuecke.length) this.waehle();
    this.koerperN = 0; this.stand++;
    for (let k = 0; k < this.props.length; k++) {
      const { mesh, all, pad, fuss } = this.props[k]!, out = mesh.instanceMatrix.array as Float32Array;
      let n = 0;
      for (let i = 0; i < all.length; i += 16) {
        const x = all[i + 12]!, z = all[i + 14]!;
        if (all[i + 13]! < -900 || x < this.bx0 - pad || x > this.bx1 + pad || z < this.bz0 - pad || z > this.bz1 + pad) continue;
        for (let j = 0; j < 16; j++) out[n * 16 + j] = all[i + j]!;
        n++;
        if (fuss && this.koerperN < 1100 && x > x0 - 8 && x < x1 + 8 && z > z0 - 8 && z < z1 + 8) {
          const g = Math.hypot(all[i + 4]!, all[i + 5]!, all[i + 6]!), o = this.koerperN++ * 6, a = this.koerper, y = all[i + 13]!; if (g * fuss[0] < 0.3) { this.koerperN--; continue; }
          a[o] = x; a[o + 1] = z; a[o + 2] = fuss[0] * g; a[o + 3] = y; a[o + 4] = y + fuss[1] * g; a[o + 5] = fuss[2];
        }
      }
      mesh.count = n; mesh.visible = n > 0; if (n) upload(mesh.instanceMatrix, n);
    }
  }

  /** Sichtbare Stücke hintereinander in den Index schreiben: ein Zeichenaufruf statt vieler. Berge am Horizont ragen von hinten ins Bild, darum reicht der Rand dort weiter. */
  private waehle(): void {
    const a = this.terrain.geometry.index!, ziel = a.array as Uint32Array; let n = 0;
    for (const s of this.stuecke) if (s.x1 > this.bx0 - 3 && s.x0 < this.bx1 + 3 && s.z1 > this.bz0 - 3 && s.z0 < this.bz1 + 20) { ziel.set(s.ix, n); n += s.ix.length; }
    this.terrain.geometry.setDrawRange(0, n); if (n) upload(a, n);
  }

  dispose(): void { for (const t of this.trash) t.dispose(); }
}

type Fuss = readonly [radius: number, hoch: number, deckung: number];
/** Kronen verdecken weit, aber locker; Felsen eng und dicht */
const KRONE: Partial<Record<Pflanze, Fuss>> = { fichte: [1, 5, 0.6], kiefer: [1.1, 4.5, 0.5], latsche: [0.7, 0.9, 0.6], busch: [0.7, 0.9, 0.55], baum: [1.4, 4, 0.55], birke: [1, 4, 0.4], palme: [0.5, 1, 0.4] };
interface Stueck { x0: number; x1: number; z0: number; z1: number; ix: Uint32Array }
/** Das Netz in Stücke zu 16 x 16 Feldern teilen */
function teile(cs: number[], w: number, idx: Uint32Array): Stueck[] {
  const out: Stueck[] = [], K = 16;
  for (let z = 0; z < w - 1; z += K) for (let x = 0; x < w - 1; x += K) {
    const bx = Math.min(x + K, w - 1), bz = Math.min(z + K, w - 1), ix = new Uint32Array((bx - x) * (bz - z) * 6);
    for (let j = z, o = 0; j < bz; j++, o += (bx - x) * 6) ix.set(idx.subarray((j * (w - 1) + x) * 6, (j * (w - 1) + bx) * 6), o);
    out.push({ x0: cs[x]!, x1: cs[bx]!, z0: cs[z]!, z1: cs[bz]!, ix });
  }
  return out;
}

/** Liegt die Stelle auf einer gesperrten Kachel oder jenseits des Rands? */
const gesperrt = (map: GameMap) => (x: number, z: number): boolean => { const ix = Math.floor(x / map.tile), iz = Math.floor(z / map.tile); return ix < 0 || iz < 0 || ix >= map.n || iz >= map.n || map.blocked[iz * map.n + ix] === 1; };

/** Meter bis zum nächsten Ufer, im Wasser negativ */
const ufer = (map: GameMap) => (x: number, z: number): number => map.water.reduce((d, w) => Math.min(d, Math.hypot(w.x - x, w.z - z) - w.r * 1.15), 1e9);

/** Grate und Rinnen auf gesperrtem Fels, nur fürs Auge: begehbarer Boden und sein Saum bleiben, wie die Regeln ihn kennen */
function relief(map: GameMap, eben: (x: number, z: number) => number, aus: Ausfahrt[]): (x: number, z: number) => number {
  const m = map.n + 1, innen = new Float32Array(m * m), zu = (x: number, z: number) => x < 0 || z < 0 || x >= map.n || z >= map.n || map.blocked[z * map.n + x] === 1;
  for (let z = 0; z < m; z++) for (let x = 0; x < m; x++) innen[z * m + x] = zu(x, z) && zu(x - 1, z) && zu(x, z - 1) && zu(x - 1, z - 1) ? 1 : 0;
  const nass = ufer(map), grat = (x: number, z: number) => 1 - Math.abs(Math.sin(x + 1.3 * Math.sin(z * 0.7)) * Math.cos(z * 0.9 + 0.8 * Math.sin(x * 0.6)));
  // Zwischen den Stützstellen der Karte weich gerundet statt in ebenen Dreiecken
  const w = (t: number, i: number) => (i === 0 ? (1 - t) ** 3 : i === 1 ? 3 * t ** 3 - 6 * t * t + 4 : i === 2 ? -3 * t ** 3 + 3 * t * t + 3 * t + 1 : t ** 3) / 6;
  const rund = (ix: number, iz: number, tx: number, tz: number) => { let s = 0; for (let b = 0; b < 4; b++) { const z = Math.min(Math.max(iz + b - 1, 0), map.n), wz = w(tz, b); for (let a = 0; a < 4; a++) s += map.heights[z * m + Math.min(Math.max(ix + a - 1, 0), map.n)]! * wz * w(tx, a); } return s; };
  return (x, z) => {
    const h = eben(x, z), fx = Math.min(Math.max(x / map.tile, 0), map.n - 1e-4), fz = Math.min(Math.max(z / map.tile, 0), map.n - 1e-4), ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, i = iz * m + ix;
    let k = (innen[i]! * (1 - tx) + innen[i + 1]! * tx) * (1 - tz) + (innen[i + m]! * (1 - tx) + innen[i + m + 1]! * tx) * tz; if (k < 0.01) return h;
    // Gleise und Straßen behalten ihren Einschnitt
    const frei = glatt((Math.min(einschnitt(aus, x, z), schienenAbstand(map, x, z)) - 6) / 6) * glatt((nass(x, z) - 1) / 4); if (frei <= 0) return h; k *= frei;
    const draussen = Math.max(-x, x - map.size, -z, z - map.size, 0), g = grat(x * 0.31, z * 0.31) * 1.5 + grat(z * 0.67 + 4, x * 0.67) * 0.75 - 1.1;
    return h + (draussen > 0 ? 0 : (rund(ix, iz, tx, tz) - h) * k) + g * k * k * (1 + Math.min(draussen / 12, 1.6));
  };
}

/** Deko ganz ohne Schatten, und Kleinzeug, das nur auf hoher Stufe einen wirft */
const FLACH = new Set(['gras', 'schilf']), KLEIN = new Set(['gras', 'busch', 'schilf', 'schrott']);

/** Prüft, ob Deko mit Radius r auf Straßen, Gleisen, Rohstoffkreisen, Häusern, Salz oder im Wasser stünde */
function platz(map: GameMap, felder: SaltNode[]): (x: number, z: number, r: number) => boolean {
  const strasse = map.kind === 'stadt' ? 2.9 : 2.3;
  return (x, z, r) => !(
    map.points.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + r)
    || map.houses.some((h) => Math.abs(h.x - x) < h.w / 2 + 0.5 + r && Math.abs(h.z - z) < h.d / 2 + 0.5 + r)
    || map.water.some((w) => Math.hypot(w.x - x, w.z - z) < w.r * 1.3 && heightAt(map, x, z) < w.y + 0.06)
    || felder.some((f) => Math.hypot(f.x - x, f.z - z) < 3 + r)
    || schienenAbstand(map, x, z) < 2.4 + r
    || map.roads.some((w) => gleisAbstand(w, x, z) < strasse + r));
}

type Setzung = [number, number, number, number, number, number];
/** Bäume und Gerät der neuen Landschaften. Was massiv aussieht, steht auf gesperrten Kacheln oder jenseits des Rands. */
function pflanzen(map: GameMap, boden: (x: number, z: number) => number, frei: (x: number, z: number, r: number) => boolean, aus: Ausfahrt[], zeit: Jahreszeit): Partial<Record<Deko, Setzung[]>> {
  const q = rng(map.n * 131 + Math.floor(map.heights[map.n * 5 + 3]! * 1000)), k = map.kind, S = map.size, out: Partial<Record<Deko, Setzung[]>> = {};
  const zu = (x: number, z: number) => { const ix = Math.floor(x / map.tile), iz = Math.floor(z / map.tile); return ix < 0 || iz < 0 || ix >= map.n || iz >= map.n || map.blocked[iz * map.n + ix] === 1; };
  const steil = (x: number, z: number) => Math.hypot(boden(x + 1, z) - boden(x - 1, z), boden(x, z + 1) - boden(x, z - 1)) / 2;
  const setze = (d: Deko, x: number, z: number, s: number, r: number, cap: number, tiefer = 0.1, rot = q() * 6.28): boolean => {
    const l = (out[d] ??= []); if (l.length >= cap || !frei(x, z, r) || einschnitt(aus, x, z) < 4 + r) return false;
    l.push([x, boden(x, z) - tiefer, z, rot, s, r]); return true;
  };
  /** Rand nach Süden nur dünn bepflanzen, dort stünde es vor der Kamera */
  const streu = (rand: number) => { const x = -rand + q() * (S + 2 * rand), z = -rand + q() * (S + 1.3 * rand); return [x, z] as const; };
  const flaeche = (S / 160) ** 2;
  if (k === 'oase') {
    for (const w of map.water) {
      for (let i = 0, n = Math.min(26 + w.r * 5, 110); i < n; i++) { // Palmen in Gruppen am Ufer
        const gr = Math.floor(q() * 7), a = gr * 0.9 + q() * 0.55, d = w.r * (0.92 + q() * 0.3) + q() * q() * 9, x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d;
        if (zu(x, z) || q() < 0.3) setze('palme', x, z, 0.8 + q() * 0.5, 0.5, 170);
      }
      for (let i = 0, n = 60 + w.r * 14; i < n; i++) { // Schilf dicht am Wasser, Gras weiter draußen
        const a = q() * 6.28, d = w.r * (0.85 + q() * 0.25) + q() * q() * (6 + w.r * 0.4), x = w.x + Math.cos(a) * d, z = w.z + Math.sin(a) * d; setze('schilf', x, z, 0.6 + q() * 0.55, 0.2, 520, 0.08);
      }
    }
  } else if (k === 'hochgebirge') {
    for (let i = 0; i < 5200 * flaeche; i++) {
      const [x, z] = streu(24), wald = Math.sin(x * 0.11 + 1.7 * Math.sin(z * 0.06)) + Math.cos(z * 0.13 + 0.8) + q() * 0.7, st = steil(x, z); if (wald < 0.25 || !zu(x, z) || st > 1.5) continue;
      setze(Math.sin(x * 0.05 + z * 0.07) + q() * 0.8 > 0.75 ? 'kiefer' : 'tanne', x, z, 0.62 + q() * 0.55, 0.9, 520 * flaeche, 0.25);
    }
  } else if (k === 'revier') {
    for (let i = 0; i < 1500 * flaeche; i++) { const [x, z] = streu(16); if (Math.sin(x * 0.14) + Math.cos(z * 0.12 + 1) + q() * 0.8 > 0.95 && zu(x, z) && steil(x, z) < 1) setze('birke', x, z, 0.75 + q() * 0.5, 0.6, 130 * flaeche, 0.15); }
    for (let i = 0; i < 700 * flaeche; i++) { const [x, z] = streu(7); if (zu(x, z) && steil(x, z) < 0.6 && !(out.lore ?? []).some((l) => Math.hypot(l[0] - x, l[2] - z) < 11)) setze('lore', x, z, 1, 2, 26 * flaeche, 0.02); }
    for (let i = 0; i < 260 * flaeche; i++) { const [x, z] = streu(5); if ((zu(x + 3, z) || zu(x - 3, z) || zu(x, z + 3) || zu(x, z - 3)) && steil(x, z) < 0.6) setze('schrott', x, z, 0.7 + q() * 0.4, 0.8, 80 * flaeche, 0.03); }
  } else if (k === 'stadt') {
    for (const w of map.roads) for (let j = 1, rest = 6; j < w.length; j++) { // lockere Reihe neben der Straße
      const a = w[j - 1]!, b = w[j]!, l = Math.hypot(b.x - a.x, b.z - a.z) || 1, rx = (b.z - a.z) / l, rz = -(b.x - a.x) / l;
      for (; rest < l; rest += 7 + q() * 6) { const t = rest / l, s = q() < 0.5 ? -1 : 1, o = 4.1 + q() * 0.5; setze('baum', a.x + (b.x - a.x) * t + rx * o * s, a.z + (b.z - a.z) * t + rz * o * s, 0.62 + q() * 0.2, 0.7, 90 * flaeche); }
      rest -= l;
    }
    for (let i = 0; i < 1500 * flaeche; i++) { const [x, z] = streu(24); if (zu(x, z) && Math.sin(x * 0.1 + 2) + Math.cos(z * 0.11) + q() * 0.9 > 0.95 && steil(x, z) < 0.8) setze('baum', x, z, 0.8 + q() * 0.55, 0.9, 210 * flaeche, 0.15); }
    // Feldmauern nur auf dem gesperrten Randstreifen und in den Hügeln
    for (let i = 0; i < 260 * flaeche; i++) {
      const [x, z] = streu(20), rot = q() < 0.5 ? -0.21 : 1.36, n = 2 + Math.floor(q() * 4);
      for (let j = 0; j < n; j++) { const mx = x + Math.cos(rot) * 4 * j, mz = z - Math.sin(rot) * 4 * j; if (![-2, 0, 2].every((o) => zu(mx + Math.cos(rot) * o, mz - Math.sin(rot) * o)) || steil(mx, mz) > 0.3) break; setze('mauer', mx, mz, 1, 1.2, 80 * flaeche, 0.12, rot); }
    }
  }
  if (zeit === 'winter' && k !== 'hochgebirge') delete out.schilf;
  return out;
}

/** Höhe, unter der nur das tiefste Zehntel des freien Geländes liegt */
function tiefland(map: GameMap): number {
  const h: number[] = []; for (let i = 0; i < map.n * map.n; i++) if (!map.blocked[i]) h.push(map.heights[Math.floor(i / map.n) * (map.n + 1) + (i % map.n)]!);
  h.sort((a, b) => a - b); return h[Math.floor(h.length * 0.1)] ?? -99;
}
