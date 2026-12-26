/** Texturierte Modelle aus Blender (tools/modelle/bauen.py). Bis sie geladen sind, zeichnet army.ts die Baukastenteile. */
import * as THREE from 'three';
import type { FactionId } from '../shared/types';
import { Batch, patch, type Shared } from './materials';
import { STUFEN_LICHT } from './scheinwerfer';

const NETZE = import.meta.glob<string>('./modelle/*.bin', { eager: true, query: '?url', import: 'default' });
const BILDER = import.meta.glob<string>('./modelle/*.webp', { eager: true, query: '?url', import: 'default' });

export type Teil = 'wanne' | 'turm' | 'rohr' | 'ketteL' | 'ketteR';
interface TeilKopf { punkte: number; ecken: number; skala: number; pos: number; nor: number; uv: number; index: number; lauf?: number; achse?: number }
interface Kopf { teile: Record<string, TeilKopf>; gelenk: { turret: number[]; barrel: number[] }; muendung: number; lauf: number }

/** Radius der Laufrollen; die Drehung muss nur ungefähr zum Weg passen */
const ROLLE = 0.25;
/** Nach so vielen Kettengliedern beginnt der Weg von vorn, damit er als Zahl klein bleibt */
const RUNDE = 400;

function netz(daten: ArrayBuffer, o: number, t: TeilKopf, glied: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = t.punkte;
  const zahl = (ab: number, je: number, aus: number, k: number): THREE.BufferAttribute => {
    const q = new Int16Array(daten, o + ab, n * je), z = new Float32Array(n * aus);
    for (let i = 0; i < n; i++) for (let j = 0; j < aus; j++) z[i * aus + j] = q[i * je + j]! * k;
    return new THREE.BufferAttribute(z, aus);
  };
  g.setAttribute('position', zahl(t.pos, 4, 3, t.skala));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(daten, o + t.nor, n * 4), 4, true));
  g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(daten, o + t.uv, n * 2), 2, true));
  if (t.lauf !== undefined) g.setAttribute('aLauf', zahl(t.lauf, 4, 3, 0.5 / 32767 / glied));
  if (t.achse !== undefined) g.setAttribute('aAchse', zahl(t.achse, 2, 2, 8 / 32767));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(daten, o + t.index, t.ecken), 1));
  return g;
}

/** Bemalung aus den Bildern, dazu Teamfarbe, Scheinwerfer und Ruß. Bei Ketten ist iTint.w der gefahrene Weg in Metern, sonst wie bei machineMaterial. */
function material(sh: Shared, farbe: THREE.Texture, normal: THREE.Texture, maske: THREE.Texture, glied: number): THREE.MeshPhongMaterial {
  const kette = glied > 0, m = new THREE.MeshPhongMaterial({ map: farbe, normalMap: normal, normalScale: new THREE.Vector2(1, -1), shininess: 24, specular: 0xffdcb0 });
  return patch(m, sh, kette ? 'gw-modell-kette' : 'gw-modell', (s) => {
    s.uniforms.uMaske = { value: maske }; s.uniforms.uGlied = { value: glied };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 iTint; varying vec4 vTint; varying vec2 vArt; varying vec3 vLP;' + (kette ? ' attribute vec3 aLauf; attribute vec2 aAchse; uniform float uGlied;' : ''))
      .replace('#include <beginnormal_vertex>', kette ? /* glsl */ `#include <beginnormal_vertex>
        vec3 gwPos = position + aLauf * uGlied * fract(iTint.w / uGlied);
        if (aAchse.x > 0.) { float a = iTint.w / ${ROLLE}, c = cos(a), q = sin(a); vec2 r = gwPos.yz - aAchse;
          gwPos.yz = aAchse + vec2(r.x * c - r.y * q, r.y * c + r.x * q); objectNormal.yz = vec2(objectNormal.y * c - objectNormal.z * q, objectNormal.z * c + objectNormal.y * q); }` : '#include <beginnormal_vertex>\nvec3 gwPos = position;')
      .replace('#include <begin_vertex>', `vec3 transformed = gwPos; vLP = position;
        vArt = floor(iTint.rb * .5 + .01); vTint = vec4(iTint.r - vArt.x * 2., iTint.g, iTint.b - vArt.y * 2., ${kette ? '1.' : 'iTint.w'}); vArt.y /= ${STUFEN_LICHT.toFixed(1)};`);
    s.fragmentShader = '#define GW_DUNST .6\n' + s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlanz; uniform sampler2D uMaske; varying vec4 vTint; varying vec2 vArt; varying vec3 vLP;')
      .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
        vec3 gM = texture2D(uMaske, vMapUv).rgb; float gWr = step(3.5, vArt.x);
        vec4 gD = texture2D(uNoise, vLP.xz * .13 + vLP.y * vec2(.09, .06));
        if (gWr > .5) { float h = dot(diffuseColor.rgb, vec3(.3, .55, .15));
          vec3 ru = mix(vec3(.028, .025, .024), vec3(.15, .065, .03), smoothstep(.46, .7, gD.r));
          diffuseColor.rgb = mix(ru * (.6 + h * 2.5), vec3(.50, .36, .22), clamp(vTint.g * 1.2 * smoothstep(1.6, .2, vLP.y - vTint.g * 1.4), 0., 1.)); }
        else diffuseColor.rgb = mix(diffuseColor.rgb * 1.75, vTint.rgb * (.6 + dot(diffuseColor.rgb, vec3(.6))), gM.r); // im Abendlicht des Spiels wären die Bilder zu dunkel`)
      .replace('#include <specularmap_fragment>', 'float specularStrength = (1. - gM.g) * 1.1 * (1. - gWr);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gWr > .5 ? vec3(1.6, .28, .04) * smoothstep(.60, .74, gD.g) * step(vTint.w, 1.5) * vTint.w * (1. - smoothstep(.4, 2.2, vLP.y)) : diffuseColor.rgb * gM.b * (.6 + 2. * vArt.y) + vTint.rgb * gM.r * .22;')
      .replace('/*POST*/', /* glsl */ `
        vec3 gN = inverseTransformDirection(normal, viewMatrix), gV = normalize(cameraPosition - vWP), gR = reflect(-gV, gN);
        gl_FragColor.rgb += mix(vec3(.55,.30,.17), vec3(.62,.78,.92), smoothstep(-.25, .7, gR.y)) * diffuseColor.rgb * (1. - gM.g) * (1. - gWr) * .45 * uGlanz;
        gl_FragColor.rgb += vec3(.55,.62,.72) * pow(1. - max(dot(gN, gV), 0.), 3.) * .07 * (2.6 - 1.6 * uGlanz);`);
  });
}

/** Ein geladenes Modell: je Netzteil ein Stapel, Wanne, Turm und Rohr in zwei Feinheiten */
export class Modell {
  readonly turm: readonly [number, number, number];
  /** Rohrlager, gemessen ab Turmmitte */
  readonly rohr: readonly [number, number, number];
  readonly muendung: number;
  /** Mitte der Kette, seitlich */
  readonly spur: number;
  private readonly stapel: Record<string, Batch> = {};
  constructor(kopf: Kopf, daten: ArrayBuffer, ab: number, cap: number, sh: Shared, private readonly bilder: THREE.Texture[], group: THREE.Group, private readonly stoffe: THREE.Material[] = []) {
    const [farbe, normal, maske] = bilder as [THREE.Texture, THREE.Texture, THREE.Texture], t = kopf.gelenk.turret, r = kopf.gelenk.barrel;
    this.turm = [t[0]!, t[1]!, t[2]!]; this.rohr = [r[0]! - t[0]!, r[1]! - t[1]!, r[2]! - t[2]!]; this.muendung = kopf.muendung; this.runde = kopf.lauf * RUNDE;
    const stoff = material(sh, farbe, normal, maske, 0), kette = material(sh, farbe, normal, maske, kopf.lauf);
    stoffe.push(stoff, kette);
    for (const [k, v] of Object.entries(kopf.teile)) {
      const b = (this.stapel[k] = new Batch(netz(daten, ab, v, kopf.lauf), k.startsWith('kette') ? kette : stoff, cap));
      b.mesh.name = 'modell-' + k; group.add(b.mesh);
    }
    const g = this.stapel.ketteL2!.geo; g.computeBoundingBox(); this.spur = Math.abs(g.boundingBox!.min.x + g.boundingBox!.max.x) / 2;
  }
  private readonly runde: number;
  /** Weg der Kette, als Zahl klein gehalten */
  weg(m: number): number { return ((m % this.runde) + this.runde) % this.runde; }
  push(t: Teil, grob: boolean, m: THREE.Matrix4, tint: ArrayLike<number>, glow: number): void { this.stapel[t + (grob || t.startsWith('kette') ? 2 : 1)]!.push(m, tint, glow); }
  flush(): void { for (const k in this.stapel) this.stapel[k]!.flush(); }
  dispose(): void { this.flush(); for (const k in this.stapel) { this.stapel[k]!.mesh.removeFromParent(); this.stapel[k]!.dispose(); } for (const x of [...this.stoffe, ...this.bilder]) x.dispose(); }
}

/** Lädt je Volk den Kampfpanzer, sobald er zum ersten Mal gebraucht wird */
export class Modelle {
  readonly group = new THREE.Group();
  private readonly da: Partial<Record<FactionId, Modell | null>> = {};
  private zu = false;
  constructor(private readonly sh: Shared, private readonly cap: number) {}
  /** null, solange noch geladen wird oder das Laden misslang */
  holen(volk: FactionId): Modell | null {
    const m = this.da[volk]; if (m !== undefined) return m;
    this.da[volk] = null; void this.laden(volk, volk + '_kampfpanzer').catch(() => { /* dann bleiben die Baukastenteile */ });
    return null;
  }
  private async laden(volk: FactionId, id: string): Promise<void> {
    const bild = (n: string): Promise<THREE.Texture> => new THREE.TextureLoader().loadAsync(BILDER[`./modelle/${id}_${n}.webp`]!);
    const antwort = await fetch(NETZE[`./modelle/${id}.bin`]!); if (!antwort.ok) return;
    const daten = await antwort.arrayBuffer(), bilder = await Promise.all([bild('farbe'), bild('normal'), bild('maske')]);
    if (this.zu) { for (const t of bilder) t.dispose(); return; }
    for (const t of bilder) { t.flipY = false; t.anisotropy = 4; } bilder[0]!.colorSpace = THREE.SRGBColorSpace;
    const n = new DataView(daten).getUint32(0, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(daten, 4, n))) as Kopf;
    this.da[volk] = new Modell(kopf, daten, 4 + n, this.cap, this.sh, bilder, this.group);
  }
  flush(): void { for (const k in this.da) this.da[k as FactionId]?.flush(); }
  dispose(): void { this.zu = true; for (const k in this.da) this.da[k as FactionId]?.dispose(); }
}
