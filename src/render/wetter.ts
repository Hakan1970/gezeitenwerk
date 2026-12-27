import * as THREE from 'three';
import { schneeAuf } from '../shared/data';
import type { CameraState, Jahreszeit, MapKind, Umwelt, WetterArt } from '../shared/types';
import { STIMMUNG, type Shared } from './materials';

/** Was die Szene an Licht braucht, fertig gemischt aus Tageszeit, Jahreszeit und Wetter */
export interface Licht {
  /** Richtung zur Sonne, Länge 1 */
  sonne: THREE.Vector3;
  farbe: THREE.Color; himmel: THREE.Color; boden: THREE.Color; dunst: THREE.Color; ferne: THREE.Color;
  kraft: number; umgebung: number; gegen: number; belichtung: number; fenster: number; glanz: number; lampen: number; weich: number;
  /** 1 bei Nacht: aufgedecktes Gelände wird heller gezeigt */
  nacht: number;
  /** Deckkraft der Schatten 0..1 */
  schatten: number;
  /** Farbe und Dichte des Dunstes in der Luft */
  schwebe: THREE.Color; dichte: number;
}

/** Jahreszeit verschiebt Höhe der Sonne und Farbe des Lichts nur leicht; der Sommer ist das Maß */
interface Jahr { hoehe: number; kraft: number; sonne: [number, number, number]; himmel: [number, number, number] }
const JAHR: Record<Jahreszeit, Jahr> = {
  fruehling: { hoehe: 0.95, kraft: 1, sonne: [0.95, 1.03, 0.99], himmel: [0.94, 1.05, 1.04] },
  sommer: { hoehe: 1, kraft: 1, sonne: [1, 1, 1], himmel: [1, 1, 1] },
  herbst: { hoehe: 0.8, kraft: 1.02, sonne: [1.06, 0.93, 0.76], himmel: [1.06, 0.97, 0.88] },
  winter: { hoehe: 0.62, kraft: 0.86, sonne: [0.93, 0.98, 1.1], himmel: [1.05, 1.01, 0.97] },
};
/** So tief steht die Sonne höchstens (Anteil nach oben), sonst liegt alles im Schatten */
const TIEF = 0.36;

interface Art {
  /** Deckkraft des Dunstes auf dem Höhepunkt; Farbton über der Tageszeit */
  dichte: number; ton: [number, number, number];
  /** Faktoren auf Sonne, Himmelslicht, Belichtung und Schatten */
  sonne: number; umgebung: number; belichtung: number; schatten: number;
  /** Wind in m/s längs und quer, Fallgeschwindigkeit, Streckung der Schwaden quer zum Wind */
  wind: number; quer: number; fall: number; streck: number;
  /** Teilchen: Breite in Metern, Länge in Sekunden Flug, Deckkraft; 0 = keine */
  dick: number; lang: number; deck: number;
}
export const WETTER: Record<Exclude<WetterArt, 'klar'>, Art> = {
  nebel: { dichte: 0.44, ton: [0.98, 1, 1.03], sonne: 0.5, umgebung: 1.08, belichtung: 1, schatten: 0.65, wind: 1.3, quer: 0.3, fall: 0, streck: 1.25, dick: 0, lang: 0, deck: 0 },
  schneesturm: { dichte: 0.36, ton: [0.96, 1.06, 1.18], sonne: 0.45, umgebung: 1.05, belichtung: 1, schatten: 0.6, wind: 13, quer: 2, fall: 7, streck: 3.2, dick: 0.075, lang: 0.03, deck: 0.85 },
  sandsturm: { dichte: 0.4, ton: [1.12, 0.74, 0.4], sonne: 0.55, umgebung: 0.95, belichtung: 1, schatten: 0.65, wind: 19, quer: 1.5, fall: 0.8, streck: 4, dick: 0.03, lang: 0.09, deck: 0.5 },
};
/** Mischfarbe, zu der hin Sonne und Himmel im Wetter kippen */
const grau = (c: THREE.Color, ton: readonly number[], k: number) => {
  const l = c.r * 0.3 + c.g * 0.55 + c.b * 0.15;
  c.setRGB(c.r + (l * ton[0]! - c.r) * k, c.g + (l * ton[1]! - c.g) * k, c.b + (l * ton[2]! - c.b) * k);
};
const misch = (k: number, ziel: number) => 1 + (ziel - 1) * k;

const leer = (): Licht => ({
  sonne: new THREE.Vector3(), farbe: new THREE.Color(), himmel: new THREE.Color(), boden: new THREE.Color(), dunst: new THREE.Color(), ferne: new THREE.Color(), schwebe: new THREE.Color(),
  kraft: 0, umgebung: 0, gegen: 0, belichtung: 1, fenster: 0, glanz: 1, lampen: 0, weich: 1, nacht: 0, schatten: 1, dichte: 0,
});

/** Licht zu Tageszeit, Jahreszeit und Wetter. Abend im Sommer bei klarem Himmel ist unverändert STIMMUNG.abend. */
export function lichtFuer(u: Pick<Umwelt, 'tageszeit' | 'jahreszeit' | 'wetter' | 'staerke'>, l: Licht = leer()): Licht {
  const s = STIMMUNG[u.tageszeit], j = JAHR[u.jahreszeit], [x, y, z] = s.sonne;
  l.sonne.set(x, Math.max(y * j.hoehe, Math.min(y, TIEF)), z).normalize();
  l.farbe.set(s.farbe); l.farbe.setRGB(l.farbe.r * j.sonne[0], l.farbe.g * j.sonne[1], l.farbe.b * j.sonne[2]);
  l.himmel.set(s.himmel); l.himmel.setRGB(l.himmel.r * j.himmel[0], l.himmel.g * j.himmel[1], l.himmel.b * j.himmel[2]);
  l.boden.set(s.boden); l.dunst.setRGB(...s.dunst); l.ferne.setRGB(...s.ferne); l.schwebe.setRGB(...s.schwebe);
  l.kraft = s.kraft * j.kraft; l.umgebung = s.umgebung; l.gegen = s.gegen; l.belichtung = s.belichtung; l.fenster = s.fenster; l.glanz = s.glanz; l.lampen = s.lampen; l.weich = s.weich; l.nacht = u.tageszeit === 'nacht' ? 1 : 0; l.schatten = 1; l.dichte = 0;
  const k = u.wetter === 'klar' ? 0 : Math.min(Math.max(u.staerke, 0), 1);
  if (u.wetter === 'klar' || k <= 0) return l;
  const w = WETTER[u.wetter];
  l.schwebe.setRGB(l.schwebe.r * w.ton[0], l.schwebe.g * w.ton[1], l.schwebe.b * w.ton[2]);
  grau(l.farbe, w.ton, k * 0.6); grau(l.himmel, w.ton, k * 0.5);
  l.kraft *= misch(k, w.sonne); l.umgebung *= misch(k, w.umgebung); l.belichtung *= misch(k, w.belichtung); l.schatten = misch(k, w.schatten);
  l.weich += k * 1.2; l.glanz *= misch(k, 0.6); l.fenster += k * 0.5; l.lampen = Math.max(l.lampen, k * 0.8);
  l.ferne.lerp(l.schwebe, k * 0.8); l.dichte = w.dichte * k;
  return l;
}

/** Teilchen im besten Bild */
const MENGE = 4200;

/** Dunst, Treiben und Licht einer Partie. Die Teilchen sind ein Zeichenaufruf und bewegen sich nur im Vertex-Shader. */
export class Wetter {
  readonly mesh: THREE.Mesh;
  readonly licht = leer();
  private readonly geo = new THREE.InstancedBufferGeometry();
  private readonly mat: THREE.ShaderMaterial;
  private readonly u = {
    uWeg: { value: new THREE.Vector3() }, uMitte: { value: new THREE.Vector3() }, uKasten: { value: new THREE.Vector3(1, 1, 1) }, uFlug: { value: new THREE.Vector3() },
    uPx: { value: new THREE.Vector2(1, 1) }, uDick: { value: 0 }, uFarbe: { value: new THREE.Vector4() },
  };
  private art: WetterArt = 'klar';
  private staerke = -1;
  private schnee = 0;
  private stand = '';
  private dt = 0;
  private dichte = 1;
  private ruhig = false;
  private bereit = false;

  constructor(private readonly sh: Shared, private readonly karte: MapKind, rauch: THREE.ShaderMaterial) {
    // Rauch und Staub leuchten nicht von selbst: ohne Sonne sind sie so dunkel wie der Rest, Glut bleibt hell
    rauch.fragmentShader = rauch.fragmentShader.replace('void main(){', 'uniform float uGlanz;\nvoid main(){').replace('gwFow(c, vWP)', 'gwFow(c * mix(uGlanz, 1., step(.1, vX.x)), vWP)');
    const r = new Float32Array(MENGE * 4); let q = 9177;
    for (let i = 0; i < r.length; i++) { q = (Math.imul(q, 1103515245) + 12345) >>> 0; r[i] = (q >>> 8) / 16777216; }
    this.geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.setAttribute('aZ', new THREE.InstancedBufferAttribute(r, 4));
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...sh, ...this.u },
      vertexShader: /* glsl */ `attribute vec4 aZ; uniform vec3 uWeg, uMitte, uKasten, uFlug; uniform vec2 uPx; uniform float uDick, uTime, uSize; uniform sampler2D uFow; varying vec2 vU; varying float vA;
      void main(){
        // Der Kasten wandert mit der Kamera, die Flocken bleiben in der Welt stehen und treiben nur im Wind
        vec3 b = fract(aZ.xyz + uWeg * (aZ.w > .7 ? 2. : 1.) - uMitte / uKasten) - .5, p = uMitte + b * uKasten;
        p += vec3(sin(uTime * 1.7 + aZ.w * 40.), sin(uTime * 2.3 + aZ.x * 40.) * .6, cos(uTime * 1.9 + aZ.y * 40.)) * .25;
        vec4 c0 = projectionMatrix * viewMatrix * vec4(p, 1.), c1 = projectionMatrix * viewMatrix * vec4(p + uFlug * (.7 + .6 * aZ.w), 1.);
        vec3 r = abs(b) * 2.; float rand = 1. - smoothstep(.8, 1., max(r.x, max(r.y, r.z)));
        vec2 s0 = c0.xy / c0.w * uPx, s1 = c1.xy / c1.w * uPx, d = s1 - s0; float l = length(d); d = l > .01 ? d / l : vec2(1., 0.);
        float w = uDick * (.55 + .9 * aZ.w) * projectionMatrix[1][1] * uPx.y / c0.w, dick = clamp(w, .8, 4.);
        vA = rand * smoothstep(6., 16., c0.w) * step(6., c1.w) * min(w / .8, 1.) * mix(.25, 1., smoothstep(.1, .8, texture2D(uFow, p.xz / uSize).r));
        vU = position.xy; vec2 s = mix(s0, s1, position.x * .5 + .5) + d * position.x * dick + vec2(-d.y, d.x) * position.y * dick;
        gl_Position = vA < .01 ? vec4(2., 2., 2., 1.) : vec4(s / uPx * c0.w, c0.zw); }`,
      fragmentShader: /* glsl */ `uniform vec4 uFarbe; varying vec2 vU; varying float vA;
      void main(){ float a = (1. - vU.y * vU.y) * (1. - vU.x * vU.x) * vA * uFarbe.a; if (a < .01) discard;
        gl_FragColor = vec4(uFarbe.rgb, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
  }

  /** nächster Schritt springt ohne Überblendung auf den Zielwert */
  sofort(): void { this.staerke = -1; this.stand = ''; }

  /** Führt Stärke und Wind nach; liefert das Licht, wenn es sich geändert hat */
  schritt(u: Umwelt, dt: number, dichte: number, ruhig: boolean): Licht | null {
    this.dt = dt; this.dichte = dichte; this.ruhig = ruhig;
    const ziel = u.wetter === 'klar' ? 0 : u.staerke, sturm = u.wetter === 'schneesturm' ? 1 : 0;
    if (this.staerke < 0) { this.art = u.wetter; this.staerke = ziel; this.schnee = ziel * sturm; }
    // Ein anderes Wetter kommt erst, wenn das alte abgezogen ist
    const naechste = this.art === u.wetter ? ziel : 0, weite = naechste - this.staerke;
    this.staerke = Math.abs(weite) < 0.001 ? naechste : this.staerke + weite * Math.min(dt * 1.5, 1);
    if (this.art !== u.wetter && this.staerke < 0.01) this.art = u.wetter;
    // Neuschnee legt sich langsam und taut langsam
    this.schnee += Math.min(Math.max(ziel * sturm - this.schnee, -dt * 0.02), dt * 0.05);
    const s = schneeAuf(this.karte, u.jahreszeit); this.sh.uSchnee.value = s + (1 - s) * 0.4 * this.schnee;

    const stand = `${u.tageszeit} ${u.jahreszeit} ${this.art} ${this.staerke}`;
    if (stand === this.stand) return null;
    this.stand = stand;
    const l = lichtFuer({ tageszeit: u.tageszeit, jahreszeit: u.jahreszeit, wetter: this.art, staerke: this.staerke }, this.licht);
    this.sh.uDunst.value.set(l.schwebe.r, l.schwebe.g, l.schwebe.b, l.dichte);
    return l;
  }

  /** Schwaden und Teilchen im Bild */
  draw(cam: CameraState, cam3: THREE.PerspectiveCamera, w: number, h: number): void {
    const zug = this.sh.uZug.value, { uWeg, uMitte, uKasten, uFlug, uPx, uDick, uFarbe } = this.u;
    if (this.art === 'klar' || this.staerke <= 0) {
      // einmal leer zeichnen: der Shader ist dann fertig, bevor der Sturm aufzieht
      this.mesh.visible = this.art !== 'klar' && WETTER[this.art].dick > 0 && !this.bereit; this.bereit ||= this.mesh.visible; this.geo.instanceCount = 0; return;
    }
    const a = WETTER[this.art], t = this.dt * (this.ruhig ? 0.15 : 1) * (0.5 + 0.5 * this.staerke);
    // Versätze laufen alle 20 Einheiten um, dann passen auch die Bruchteile im Shader wieder
    zug.set((zug.x + a.wind * 0.55 * 0.011 * t) % 20, (zug.y + a.quer * 0.3 * 0.011 * t) % 20, a.streck, this.dichte > 0 ? Math.min(0.55 + this.dichte * 0.4, 0.9) : 0);
    const n = a.dick ? Math.round(MENGE * this.dichte * (this.ruhig ? 0.3 : 1) * Math.min(this.staerke * 1.1, 1)) : 0;
    this.mesh.visible = n > 0; if (!n) return;
    this.geo.instanceCount = n;
    const b = cam.dist * 1.9; uKasten.value.set(b, b * 0.42, b); uMitte.value.set(cam.x, cam3.position.y * 0.3, cam.z);
    uFlug.value.set(a.wind * 0.95, -a.fall, a.wind * 0.31);
    const f = uWeg.value; f.set((f.x + uFlug.value.x * t / b) % 1, (f.y + uFlug.value.y * t / (b * 0.42)) % 1, (f.z + uFlug.value.z * t / b) % 1);
    uFlug.value.multiplyScalar(a.lang * (this.ruhig ? 0.35 : 1));
    uPx.value.set(w / 2, h / 2); uDick.value = a.dick;
    const c = this.licht.schwebe; uFarbe.value.set(c.r * 1.7 + 0.04, c.g * 1.7 + 0.04, c.b * 1.7 + 0.04, a.deck * Math.min(0.4 + this.staerke, 1));
  }

  dispose(): void { this.geo.dispose(); this.mat.dispose(); }
}
