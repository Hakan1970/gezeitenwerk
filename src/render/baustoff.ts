import * as THREE from 'three';
import FARBE from './baustoff/farbe.webp?url';
import FORM from './baustoff/form.webp?url';
import type { Shared } from './materials';
import { datei } from './modelle';

/*
 * Baustoffe aus echten Aufnahmen für alles, was im Code gebaut wird: Häuser, Bahnstrecke, Viadukt, Züge.
 * Ein Bildstapel, eine Lage je Stoff (Reihenfolge wie LAGEN in tools/baustoff/packen.py). Die Farbe des Bauteils bleibt, der Stapel bringt Zeichnung und Relief.
 */
const KANTE = 512, LAGEN = 11;

const stapel = (d: Uint8Array<ArrayBuffer>, n: number, lagen: number): THREE.DataArrayTexture => { const t = new THREE.DataArrayTexture(d, n, n, lagen); t.needsUpdate = true; return t; };
/** solange die Bilder laden: jede Farbe unverändert, alles eben */
export const baustoffUniformen = (): Pick<Shared, 'uBauF' | 'uBauN'> => ({ uBauF: { value: stapel(new Uint8Array([128, 128, 128, 255]), 1, 1) }, uBauN: { value: stapel(new Uint8Array([128, 128, 255, 255]), 1, 1) } });

/** Bildstreifen als Stapel; halb = halbe Kantenlänge, für Handys */
async function hole(url: string, halb: boolean): Promise<THREE.DataArrayTexture> {
  const r = await datei(url);
  const roh = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), n = halb ? KANTE / 2 : KANTE;
  const c = document.createElement('canvas'); c.width = n; c.height = n * LAGEN;
  const x = c.getContext('2d', { willReadFrequently: true })!; x.imageSmoothingQuality = 'high';
  // Lage für Lage, sonst mischen sich beim Verkleinern die Ränder
  for (let i = 0; i < LAGEN; i++) x.drawImage(roh, 0, i * KANTE, KANTE, KANTE, 0, i * n, n, n);
  roh.close();
  const t = stapel(new Uint8Array(x.getImageData(0, 0, n, n * LAGEN).data), n, LAGEN); c.width = 0;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = halb ? 2 : 4;
  return t;
}

/** Lädt die Baustoffe in die gemeinsamen Uniformen. Schlägt es fehl, bleiben die glatten Farben. */
export class Baustoffe {
  private zu = false;
  /** wahr, solange geladen wird */
  laedt = true;
  constructor(private readonly sh: Shared, halb: boolean) {
    void Promise.all([hole(FARBE, halb), hole(FORM, halb)]).then(([f, n]) => {
      if (this.zu) { f.dispose(); n.dispose(); return; }
      sh.uBauF.value.dispose(); sh.uBauN.value.dispose(); sh.uBauF.value = f; sh.uBauN.value = n;
    }).catch((e: unknown) => console.warn('Baustoffe fehlen', e)).finally(() => { this.laedt = false; });
  }
  dispose(): void { this.zu = true; this.sh.uBauF.value.dispose(); this.sh.uBauN.value.dispose(); }
}

/**
 * gwBau(art, p, n, ab): Baustoff zur Kennung FL (hausmaterial.ts) an der Stelle p mit der Flächennormalen n; ab = 0..1 abgeplatzter Putz, darunter kommt Ziegel hervor.
 * Die Bilder liegen waagrecht zur Fläche und steigen mit ihr an, so laufen Pfannen das Dach hinauf.
 */
export const BAU_GLSL = /* glsl */ `
uniform highp sampler2DArray uBauF, uBauN;
struct Bau { vec3 farbe; vec3 neigung; float glanz; };
Bau gwBau(float art, vec3 p, vec3 n, float ab) {
  // Lage, Kachel je Meter, Stärke von Farbe und Relief
  vec4 k = vec4(0., .25, .55, .5);
  #define GW_ART(a) (abs(art - a) < .024)
  if (GW_ART(.1)) k = vec4(0., .25, 1., 1.);
  else if (GW_ART(.2)) k = vec4(1., .36, 1., 1.3);
  else if (GW_ART(.3)) k = vec4(2., .30, 1., 1.3);
  else if (GW_ART(.35)) k = vec4(3., .36, 1., 1.3);
  else if (GW_ART(.4)) k = vec4(4., .30, 1., 1.3);
  else if (GW_ART(.5)) k = vec4(5., .22, 1., 1.6);
  else if (GW_ART(.55)) k = vec4(7., .36, 1.15, 1.5);
  else if (GW_ART(.6)) k = vec4(6., .26, .9, 1.);
  else if (GW_ART(.7)) k = vec4(8., .30, 1., 1.2);
  else if (GW_ART(.65)) k = vec4(9., .55, 1., 1.1);
  else if (GW_ART(.25)) k = vec4(10., .21, 1., .6);
  else if (GW_ART(.15)) k = vec4(10., .5, .8, 1.);
  else if (art > .74) k.zw = vec2(0.);
  // Kuppeln, Kessel und Rohre haben keine feste Fläche, dort zählt die nächste Achse
  vec3 e = n; if (GW_ART(.5) || k.x > 9.5) { vec3 q = abs(n); e = q.y > .75 ? vec3(0., sign(n.y), 0.) : q.x > q.z ? vec3(sign(n.x), 0., 0.) : vec3(0., 0., sign(n.z)); }
  vec3 u = abs(e.y) > .985 ? vec3(1., 0., 0.) : normalize(vec3(e.z, 0., -e.x)), v = cross(e, u);
  vec2 w = vec2(dot(p, u), -dot(p, v)), dx = dFdx(w), dy = dFdy(w);
  if (ab > .5 && GW_ART(.1)) k = vec4(1., .36, 1., 1.3);
  vec3 o = vec3(w * k.y, k.x), f = textureGrad(uBauF, o, dx * k.y, dy * k.y).rgb, r = textureGrad(uBauN, o, dx * k.y, dy * k.y).rgb;
  f = f * f * 3.985; Bau b; b.glanz = 1.;
  if (k.x > 9.5) { // Lack und Eisen: wo die Aufnahme rostet, kommt Rost durch
    float ro = smoothstep(.45, .8, 1. - f.b); b.glanz = 1. - ro;
    float viel = GW_ART(.15) ? .85 : .55 * smoothstep(.45, .7, texture2D(uNoise, w * .13).g);
    b.farbe = mix(vec3(1.), mix(vec3(1.), vec3(1.25, .75, .5), .6) * (.55 + .5 * f.g), ro * viel);
  } else b.farbe = mix(vec3(1.), f, k.z);
  b.farbe *= mix(1., min(r.b * 1.05, 1.), .75 * min(k.z, 1.));
  if (GW_ART(.1)) b.farbe *= mix(vec3(1.), vec3(.62, .46, .38), step(.5, ab)) * (1. - .5 * smoothstep(.25, .5, ab) * (1. - step(.5, ab)));
  vec2 g = (r.rg * 2. - 1.) * k.w; b.neigung = u * g.x + v * g.y;
  return b;
}
`;
