import * as THREE from 'three';
import { heightAt } from '../shared/terrain';
import type { GameMap, Jahreszeit, MapKind, SaltNode } from '../shared/types';
import { ausfahrten, buildBahn, einschnitt, gleisAbstand, schienenAbstand, type Ausfahrt } from './bahn';
import { rng } from './geo';
import { bodenShader } from './bodenfarben';
import { NEU, angleichen, baueDeko, baueWasser, dekoMaterial, mitSchnee, wegeTextur, type Deko } from './landschaft';
import { patch, upload, type Shared } from './materials';
import { buildProps } from './models';

/** Stützstellen jenseits des Kartenrands für das Randgebirge */
const MARGIN = [92, 78, 66, 56, 47, 40, 34, 29, 24.5, 20.5, 17, 13.5, 10.5, 8, 5.5, 3.5, 1.6];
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
  private readonly props: { mesh: THREE.InstancedMesh; all: Float32Array; pad: number }[] = [];
  private bx0 = 1; private bx1 = 0; private bz0 = 1; private bz1 = 0;
  readonly small: THREE.InstancedMesh[] = [];
  readonly terrain: THREE.Mesh;

  constructor(map: GameMap, sh: Shared, salts: Iterable<SaltNode>, jahreszeit: Jahreszeit = 'sommer') {
    const aus = [...ausfahrten(map), ...strassenEnden(map)], boden = randhoehe(map, aus), felder = [...salts], still = dekoMaterial(sh, false), sway = dekoMaterial(sh, true);
    this.trash.push(still, sway);
    this.terrain = this.makeTerrain(map, sh, boden, felder, jahreszeit);
    this.group.add(this.terrain);
    const bahn = buildBahn(map, boden, aus), wasser = baueWasser(map, sh);
    if (wasser) { this.group.add(wasser); this.trash.push(wasser.geometry, wasser.material as THREE.Material); }
    // ein Netz, aber Schatten werfen nur Masten, Signale und Wagen, nicht Gleis und Drähte
    if (bahn.geo.getAttribute('position').count) {
    const m = new THREE.Mesh(bahn.geo, still); m.receiveShadow = m.castShadow = true; m.matrixAutoUpdate = false; this.group.add(m);
    m.onBeforeShadow = () => bahn.geo.setDrawRange(0, bahn.schatten); m.onAfterShadow = () => bahn.geo.setDrawRange(0, Infinity);
    }
    this.trash.push(bahn.geo);
    this.makeProps(map, boden, felder, still, sway, jahreszeit, aus);
  }

  private makeTerrain(map: GameMap, sh: Shared, boden: (x: number, z: number) => number, felder: SaltNode[], jahreszeit: Jahreszeit): THREE.Mesh {
    const cs: number[] = [];
    for (const m of MARGIN) cs.push(-m);
    for (let i = 0; i <= map.n; i++) cs.push(i * map.tile);
    for (let i = MARGIN.length - 1; i >= 0; i--) cs.push(map.size + MARGIN[i]!);
    const w = cs.length, pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), info = new Float32Array(w * w * 4), neu = NEU.has(map.kind);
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
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const land = bodenShader(map, jahreszeit), wege = map.roads.length ? wegeTextur(map) : null;
    if (wege) this.trash.push(wege);
    const mat = patch(new THREE.MeshLambertMaterial(), sh, land.key, (s) => {
      if (wege) s.uniforms.uWege = { value: wege };
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aInfo; varying vec4 vInfo; varying vec3 vWN;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvInfo = aInfo; vWN = normal;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uKorn; varying vec4 vInfo; varying vec3 vWN;' + land.kopf + mitSchnee(s.fragmentShader))
        .replace('#include <color_fragment>', land.farbe)
        .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gwN, 0.)).xyz);');
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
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
