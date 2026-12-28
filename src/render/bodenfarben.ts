import type { GameMap, Jahreszeit, MapKind } from '../shared/types';
import { NATUR } from './natur';

/* Farbgebung des Bodens: ein gemeinsamer Shader mit Einschüben je Landschaft, Jahreszeit und Straßenart. */

/** Eigene Farbstimmung je Kartentyp, vor Salz und Fels auf die Erde gerechnet. vInfo.w: Nähe zum Wasser, in der Stadt Pflaster */
const LAND: Record<MapKind, string> = {
  paesse: '',
  pfanne: 'erde = mix(erde, vec3(dot(erde, vec3(.34))) * vec3(1.42, 1.36, 1.22), .62);',
  schlucht: 'erde *= vec3(1.10, .80, .66);',
  oase: /* glsl */ `
schotter *= .2;
erde = mix(vec3(.54,.385,.235), vec3(.69,.525,.33), smoothstep(.30, .70, nA.g * .6 + nB.r * .4));
erde = mix(erde, vec3(.64,.385,.225), smoothstep(.52, .8, nA.r) * .5);
erde *= .93 + .14 * nC.r;
float gruen = smoothstep(.30, .62, vInfo.w + (nB.r - .5) * .55 + (nC.r - .5) * .22);
float sand = (1. - rock) * (1. - gruen);
// Dünen: flacher Anstieg, steile Leeseite; darauf feine Windrippeln
vec2 wd = vec2(.86, .51); float dl = dot(gp, wd) * .092 + .55 * sin(dot(gp, vec2(-.51, .86)) * .075 + 1.4 * sin(gp.x * .031)) + .16 * sin(gp.y * .19 + gp.x * .11) + (nB.r - .5) * .10, dp = fract(dl);
float duene = sand * smoothstep(.38, .6, nA.a * .4 + nA.b * .6 + (nB.r - .5) * .3 + .02), lee = smoothstep(.76, .83, dp) * (1. - smoothstep(.9, 1., dp));
erde *= 1. + duene * (.13 * smoothstep(.2, .8, dp) * (1. - lee) - .05 - .10 * lee);
float rl = dot(gp, vec2(.93, .37)) * 1.55 + (nB.r - .5) * 3.2 + (nC.g - .5) * .7, ripp = sin(rl * 6.2832) * sand * (1. - smoothstep(.12, .5, fwidth(rl)));
erde *= 1. + ripp * .05;
erde = mix(erde, mix(vec3(.165,.205,.075), vec3(.33,.345,.13), smoothstep(.3, .7, nC.g * .6 + nD.r * .4)), gruen * .92);
erde = mix(erde, vec3(.20,.15,.095), smoothstep(.90, .985, vInfo.w + (nC.r - .5) * .06) * .8);`,
  hochgebirge: /* glsl */ `
erde = mix(vec3(.15,.18,.21), vec3(.265,.30,.335), smoothstep(.30, .70, nA.g * .5 + nB.r * .5));
erde = mix(erde, mix(vec3(.125,.14,.155), vec3(.40,.42,.45), smoothstep(.35, .66, nC.g)), schotter * .6);
erde = mix(erde, vec3(.175,.20,.115), halm * .75); // Moos und Matten
erde *= .84 + .32 * mix(nC.r, nD.r, .5);`,
  revier: /* glsl */ `
erde = mix(vec3(.215,.19,.165), vec3(.365,.325,.275), smoothstep(.30, .70, nA.g * .55 + nB.r * .45));
erde = mix(erde, mix(vec3(.20,.18,.165), vec3(.385,.345,.295), smoothstep(.38, .66, nC.g)), schotter * .65);
float kohle = smoothstep(.56, .70, nA.r * .55 + nB.g * .45), rost = smoothstep(.57, .72, nA.g * .5 + nB.b * .2 + nB.r * .3);
erde = mix(erde, vec3(.085,.08,.08), kohle * .78); erde = mix(erde, vec3(.40,.175,.095), rost * .55);
erde = mix(erde, vec3(.33,.30,.155), halm * .22 * (1. - kohle));
erde *= .80 + .40 * mix(nC.r, nD.r, .5);`,
  stadt: /* glsl */ `
schotter *= .4;
erde = mix(vec3(.36,.315,.165), vec3(.52,.445,.25), smoothstep(.30, .70, nA.g * .5 + nB.r * .5));
// Parzellen: versetzte Felder mit Rain, jede mit eigener Frucht
vec2 pz = mat2(.978,.208,-.208,.978) * gp * vec2(.052, .078); pz.x += floor(pz.y) * .37; vec2 pi_ = floor(pz), pf = pz - pi_;
float ph = fract(sin(dot(pi_, vec2(12.9898, 78.233))) * 43758.5453), ph2 = fract(ph * 57.31), rain = min(min(pf.x, 1. - pf.x) / .052, min(pf.y, 1. - pf.y) / .078);
vec3 frucht = ph < .3 ? vec3(.335,.245,.16) : ph < .55 ? vec3(.58,.475,.255) : ph < .8 ? vec3(.33,.335,.155) : vec3(.44,.385,.205);
float fu = (ph2 < .5 ? dot(gp, vec2(.978, -.208)) : dot(gp, vec2(.208, .978))) * .95, furche = sin(fu * 6.2832) * (1. - smoothstep(.12, .5, fwidth(fu))) * step(ph, .55);
frucht *= 1. + furche * .13;
float feld = smoothstep(.35, .75, rain + (nC.r - .5) * .6) * smoothstep(.2, .32, ph2 + (nB.r - .5) * .1) * (1. - smoothstep(.0, .3, vInfo.w)) * (1. - rock);
erde = mix(erde, frucht, feld * .88);
erde *= .84 + .32 * mix(nC.r, nD.r, .5);`,
};

/** Feinere Normale nach der gemeinsamen Körnung */
const KORN: Partial<Record<MapKind, string>> = {
  oase: `gwN = normalize(mix(gwN, normalize(vWN), sand * .55)); gwN = normalize(gwN + vec3(wd.x, 0., wd.y) * duene * mix(-.07, .34, lee) + vec3(.93, 0., .37) * cos(rl * 6.2832) * sand * .09 * (1. - smoothstep(.12, .5, fwidth(rl))));`,
};

/** Fels und Hänge je Landschaft */
const FELS: Partial<Record<MapKind, string>> = {
  oase: 'rk = mix(rk * vec3(1.42, .90, .66), vec3(.60,.335,.20), .28); rk = mix(rk, erde, gruen * .8);',
  hochgebirge: 'rk = vec3(dot(rk, vec3(.36, .42, .22))) * vec3(.70, .82, 1.0); rk = mix(rk, mix(vec3(.13,.15,.18), vec3(.36,.39,.43), smoothstep(.3, .7, nC.r * .5 + nB.g * .5)), .6) * (.75 + .5 * nD.g);',
  revier: /* glsl */ `
{ // Halden: loses Material mit Rinnen, dazu Terrassenkanten alle anderthalb Meter
  float rinne = texture2D(uNoise, vec2(atan(gwN.x, gwN.z) * .9, gH * .03) + gp * .02).g, te = gH * .68 + (nB.r - .5) * .5, tf = fract(te), tw = clamp(fwidth(te) * 1.3, .03, .5);
  vec3 ha = mix(vec3(.10,.095,.095), vec3(.42,.175,.09), smoothstep(.44, .56, nA.r * .7 + nB.g * .3)); ha = mix(ha, vec3(.33,.27,.215), smoothstep(.54, .64, nA.g * .7 + nB.r * .3));
  ha *= (.66 + .7 * mix(nC.r, nD.r, .5)) * (.8 + .4 * rinne);
  float kante = (1. - smoothstep(.0, .10 + tw, tf)) * (1. - smoothstep(.3, .8, tw)); ha *= 1. - .45 * kante; ha += vec3(.10,.085,.07) * smoothstep(.72, .92, tf) * (1. - smoothstep(.3, .8, tw));
  rk = ha;
}`,
  stadt: 'rk = mix(rk * vec3(1.05, 1.10, 1.12), erde, .45);',
};

const ZEIT: Record<Jahreszeit, string> = {
  sommer: '',
  fruehling: /* glsl */ `
float trieb = smoothstep(.30, .62, nA.g * .45 + nB.b * .2 + nB.r * .35) * (1. - schotter * .7);
erde = mix(erde, mix(vec3(.23,.29,.105), vec3(.37,.40,.165), nC.g), trieb * ZK * .62);
{ vec2 bq = gp * 1.7, bi = floor(bq), bf = bq - bi - .5; vec3 bh = fract(sin(vec3(dot(bi, vec2(127.1, 311.7)), dot(bi, vec2(269.5, 183.3)), dot(bi, vec2(113.5, 271.9)))) * 43758.5453);
  float bl = step(.80, bh.z) * (1. - smoothstep(.08, .13 + fwidth(bq.x), length(bf - (bh.xy - .5) * .6))) * trieb * smoothstep(.5, .62, nB.g) * (1. - smoothstep(.25, .7, fwidth(bq.x)));
  erde = mix(erde, bh.x < .4 ? vec3(.85,.82,.74) : bh.x < .75 ? vec3(.86,.66,.17) : vec3(.62,.42,.66), bl * ZK); }`,
  herbst: /* glsl */ `
erde = mix(erde, erde * vec3(1.06, .95, .70), ZK * .7);
erde = mix(erde, mix(vec3(.42,.30,.11), vec3(.56,.43,.17), nC.g), smoothstep(.46, .70, nA.g * .4 + nB.b * .2 + nC.b * .4) * (1. - schotter) * ZK * .6);`,
  winter: 'erde = mix(erde, vec3(dot(erde, vec3(.33, .45, .22))) * vec3(1.10, 1.08, 1.08), ZK * .5);',
};
/** Wie stark die Jahreszeit durchschlägt */
const KRAFT: Partial<Record<MapKind, string>> = { oase: '.3', revier: '.6', hochgebirge: '.6' };

/** Pflaster der Plätze, danach die Straßen: uWege.r = Abstand zur Mittellinie / 8 m, g = Strichmuster */
const PFLASTER = /* glsl */ `
{ vec2 sq = mat2(.978,.208,-.208,.978) * gp * vec2(.95, 1.5); float sr = floor(sq.y); sq.x += mod(sr, 2.) * .5; vec2 si = floor(sq), sf = abs(sq - si - .5); float sw = max(fwidth(sq.x), fwidth(sq.y));
  float platz = smoothstep(.35, .55, vInfo.w + (nC.r - .5) * .35 + (nB.r - .5) * .25) * (1. - rock), sfu = smoothstep(.40, .47, max(sf.x, sf.y)) * (1. - smoothstep(.25, .7, sw));
  vec3 st = mix(vec3(.37,.335,.29), vec3(.50,.45,.385), mix(fract(sin(dot(si, vec2(41.3, 17.7))) * 9341.7), nB.g, smoothstep(.2, .7, sw) * .6 + .3)) * (.9 + .2 * nC.r);
  erde = mix(erde, st * (1. - .38 * sfu), platz); }`;
const ASPHALT = /* glsl */ `
vec4 wg = texture2D(uWege, gp / uSize); float wa = wg.r * 8., wf = fwidth(wa), weg = 1. - smoothstep(2.72 - wf * .6, 2.80 + wf * .6, wa + (nC.r - .5) * .12), fahr = 1. - smoothstep(2.22 - wf * .6, 2.30 + wf * .6, wa);
weg *= WR; fahr *= WR;
erde = mix(erde, erde * .80, (1. - smoothstep(2.7, 4.1, wa + (nB.r - .5) * 1.4)) * WR * .7);
erde = mix(erde, vec3(.47,.445,.40) * (.88 + .24 * nC.g), weg);
{ vec3 as = mix(vec3(.135,.135,.142), vec3(.215,.21,.205), nB.r * .6 + nD.r * .4); as *= 1. + .16 * (1. - smoothstep(.25, .65, abs(wa - 1.05))) - .12 * smoothstep(1.8, 2.2, wa);
  as = mix(as, vec3(.60,.565,.47), (1. - smoothstep(.14, .30 + wf, wa)) * smoothstep(.45, .6, wg.g) * (.55 + .3 * nC.g) * (1. - smoothstep(.2, .6, wf)));
  erde = mix(erde, as, fahr); }
rock *= 1. - weg; schotter *= 1. - weg; gwN = normalize(mix(gwN, normalize(vWN), weg * .85));`;
const PISTE = /* glsl */ `
vec4 wg = texture2D(uWege, gp / uSize); float wa = wg.r * 8., weg = (1. - smoothstep(1.55, 2.45, wa + (nB.r - .5) * 1.1 + (nC.r - .5) * .5)) * WR;
{ float spur = 1. - smoothstep(.16, .42, abs(wa - .85 + (nB.g - .5) * .3)), mitte = 1. - smoothstep(.1, .5, wa);
  vec3 pi2 = PC * (.86 + .28 * mix(nC.r, nB.g, .5)); pi2 *= 1. - .30 * spur; pi2 = mix(pi2, erde, mitte * .35 + (1. - smoothstep(.3, .7, nB.b + .25)) * .3);
  erde = mix(erde, pi2, weg * .9); }
rock *= 1. - weg * .9; gwN = normalize(mix(gwN, normalize(vWN), weg * .6));`;
const PISTENFARBE: Partial<Record<MapKind, string>> = { oase: 'vec3(.56,.42,.28)', hochgebirge: 'vec3(.27,.275,.28)', revier: 'vec3(.29,.24,.20)' };

/** Schneedecke: füllt erst Mulden und flache Stellen, bleibt an steilem Fels nicht liegen. Bei 0 läuft nichts davon. */
const schnee = (weg: string, hoch: boolean) => /* glsl */ `
if (uSchnee > 0.) {
  float sv = nA.r * .4 + nB.r * .45 + nC.r * .15 + (vInfo.x - .5) * .34 ${hoch ? '- clamp((gH - 2.) * .035, 0., .22) - smoothstep(.02, .3, vInfo.y) * .16' : ''}, sm = (.30 + .47 * uSchnee + .2 * smoothstep(.85, 1., uSchnee)) * smoothstep(0., .2, uSchnee), ny = normalize(vWN).y;
  float sl = smoothstep(-.05, .06, sm - sv) * smoothstep(.60, .84, ny + (nC.g - .5) * .22 + (nB.g - .5) * .12 + uSchnee * .06) * (1. - pfanne * .5)${weg};
  ${hoch ? `float eis = smoothstep(.60, .70, nA.b * .3 + nB.g * .7) * (1. - sl) * (1. - rock) * uSchnee * .9; gc = mix(gc, vec3(.40,.50,.57) * (.85 + .3 * nC.r), eis);
  sl *= 1. - .55 * smoothstep(.70, .76, nA.g * .4 + nB.g * .6);` : ''}
  float wr = dot(gp, vec2(.55, .83)) * .42 + (nB.r - .5) * 3.;
  vec3 sc = mix(vec3(.50,.565,.665), vec3(.70,.725,.755), smoothstep(.25, .75, nB.g * .5 + nC.g * .2 + vInfo.x * .3)); sc *= .96 + .05 * sin(wr * 6.2832);
  sc *= mix(.80, 1.04, smoothstep(.2, .7, vInfo.x));
  gc = mix(gc, sc, sl * .96); gwN = normalize(mix(gwN, normalize(vWN + vec3(nC.b - .5, 0., nC.a - .5) * .12), sl * .8));
}`;

export function bodenShader(map: GameMap, zeit: Jahreszeit): { key: string; kopf: string; farbe: string } {
  const k = map.kind, wege = map.roads.length > 0, teer = k === 'stadt';
  const rand = '(1. - smoothstep(6., 20., length(max(max(-gp, gp - uSize), 0.))))';
  const weg = wege ? (teer ? ASPHALT : PISTE.replace('PC', NATUR.has(k) && k !== 'oase' ? '(gF * 1.15 * vec3(.86,.84,.80))' : PISTENFARBE[k] ?? 'vec3(.45,.36,.26)')).replaceAll('WR', rand) : '';
  return {
    key: `gw-terrain-${k}-${zeit}-${wege ? 1 : 0}`,
    kopf: (wege ? '\nuniform sampler2D uWege;' : '') + (NATUR.has(k) ? '\nuniform sampler2D uFelsF, uFelsN, uGerF, uGerN, uSchneeN;' : ''),
    farbe: (NATUR.has(k) ? naturBoden(k) : TERRAIN_COLOR).replace('/*SALZ*/', SALZ).replace('/*LAND*/', (NATUR.has(k) ? NATUR_LAND[k] ?? '' : LAND[k]) + ZEIT[zeit].replaceAll('ZK', KRAFT[k] ?? '1.') + (teer ? PFLASTER : ''))
      .replace('/*KORN*/', (NATUR.has(k) ? '' : KORN[k] ?? '') + weg).replace('/*FELS*/', (NATUR.has(k) ? NATUR_FELS[k] : FELS[k]) ?? '')
      .replace('/*WEG*/', wege ? ' * (1. - weg * .6)' : '')
      .replace('/*SCHNEE*/', schnee(wege ? (teer ? ' * (1. - weg * mix(.2, .8, fahr * (1. - smoothstep(1.5, 2.2, wa + (nB.r - .5)))))' : ' * (1. - weg * .6)') : '', k === 'hochgebirge')),
  };
}

const SALZ = /* glsl */ `
// Salzpfanne: heller Teller mit ausgefranstem Rand und Schwundrissen
pfanne = smoothstep(.34, .60, vInfo.z + (nB.r - .5) * .55 + (nC.r - .5) * .16) * (1. - rock);
if (pfanne > .01) {
  vec2 q = gp * .62 + (nB.ba - .5) * .7, qi = floor(q), qf = q - qi; float d1 = 9., d2 = 9.;
  if (uKorn > .5) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 o = vec2(float(x), float(y)), k = qi + o, h = fract(sin(vec2(dot(k, vec2(127.1, 311.7)), dot(k, vec2(269.5, 183.3)))) * 43758.5453);
    float d = length(o + .15 + h * .7 - qf); if (d < d1) { d2 = d1; d1 = d; } else d2 = min(d2, d);
  }
  float e = uKorn > .5 ? d2 - d1 : 1., fw = fwidth(q.x) + fwidth(q.y), riss = 1. - smoothstep(.02, .07 + fw, e), wulst = smoothstep(.04, .10, e) * (1. - smoothstep(.10, .26, e));
  vec3 sa = mix(vec3(.74,.67,.58), vec3(.93,.90,.86), smoothstep(.25, .7, nB.g + (nC.r - .5) * .4));
  sa = mix(sa * (1. + wulst * .12), vec3(.42,.32,.23), riss * .75 * (1. - smoothstep(.25, .8, fw)));
  sa = mix(sa, vec3(.78,.60,.55), smoothstep(.55, .8, nA.r) * .35);
  gwGlitzer = pfanne * .55; erde = mix(erde, sa, pfanne); gwN = normalize(mix(gwN, vec3(0., 1., 0.), pfanne * .7));
}`;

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
float pfanne = 0., schotter = smoothstep(.50, .66, nA.b * .35 + nB.g * .65 + (.5 - vInfo.x) * .5) * (1. - rock);
erde = mix(erde, mix(vec3(.30,.245,.20), vec3(.55,.46,.37), smoothstep(.35, .65, nC.g)), schotter * .72);
float halm = smoothstep(.52, .72, nA.g * .4 + nB.b * .2 + nC.b * .45) * (1. - schotter);
erde = mix(erde, vec3(.46,.40,.20), halm * .55);
vec4 nD = nC.grab; if (uKorn > .5) nD = texture2D(uNoise, mat2(.31,.95,-.95,.31) * gp * .83);
erde *= .80 + .40 * mix(nC.r, nD.r, .5);
erde *= mix(1., .62 + .76 * nD.g, .2 + schotter * .55);
/*LAND*/
gwN = normalize(gwN + vec3(nC.b - .5, 0., nC.a - .5) * (.30 + rock * .6 + schotter * .3) + vec3(nD.b - .5, 0., nD.a - .5) * (.05 + schotter * .35));
/*KORN*/
/*SALZ*/
// Fels in waagerechten Schichten: jede Bank mit eigener Farbe, dunkle Fugen dazwischen
float lage = gH * 1.35 + (nB.r - .5) * .7 + (nA.r - .5) * 1.6, bank = floor(lage), lf = lage - bank, hs = fract(sin(bank * 12.9898) * 43758.5453);
vec3 rk = hs < .3 ? vec3(.37,.215,.15) : hs < .55 ? vec3(.54,.39,.27) : hs < .8 ? vec3(.32,.24,.195) : vec3(.68,.56,.43);
rk = mix(rk, vec3(.44,.31,.22), .28) * (.62 + .62 * mix(nC.r, nD.r, .4));
float lw = clamp(fwidth(lage) * 1.2, .02, .5), fuge = 1. - smoothstep(.05, .14 + lw, min(lf, 1. - lf));
rk *= 1. - fuge * .5 * (1. - smoothstep(.3, .9, lw)); rk *= .86 + .28 * lf;
rk = mix(rk, erde * .92, smoothstep(.80, .97, gwN.y) * .55);
/*FELS*/
vec3 gc = mix(erde, rk, rock);
gc *= mix(.70, 1.10, smoothstep(.18, .72, vInfo.x));
gc *= .88 + .2 * smoothstep(.3, .62, texture2D(uNoise, gp * .0042 + uTime * .0011).r); // Wolkenschatten
/*SCHNEE*/
diffuseColor.rgb = gc;`;

/**
 * Boden aus Bildern: Geröll und Matten von oben, Fels an den Hängen von der Seite aufgelegt, Schnee füllt die Tiefen.
 * Rauschen mischt nur noch große Flächen, die Einzelheiten kommen aus den Bildern.
 */
const NATUR_BODEN = /* glsl */ `
vec2 gp = vWP.xz; float gH = vWP.y;
vec4 nA = texture2D(uNoise, gp * .0137);
vec4 nB = texture2D(uNoise, mat2(.819,.574,-.574,.819) * gp * .071);
vec4 nC = texture2D(uNoise, mat2(.602,-.799,.799,.602) * gp * .31), nD = nC;
vec3 wN = normalize(vWN), gwN = wN;
float schotter = 0., halm = 0., pfanne = 0.;
// Geröll: zwei Maßstäbe, damit sich kein Muster wiederholt
vec2 ug = mat2(.94,.34,-.34,.94) * gp * GROESSE;
vec4 gN = texture2D(uGerN, ug); vec3 gF = texture2D(uGerF, ug).rgb, gW = vec3(.24 + .4 * nB.g); if (uKorn > .5) gW = texture2D(uGerF, mat2(.5,-.866,.866,.5) * gp * .0131).rgb; // uKorn 0: Handys und einfache Stufen sparen Bildzugriffe
vec3 erde = gF * (.9 + 1.5 * gW.g) * mix(ERDE, nA.g);
erde = mix(erde, erde * MATTE, smoothstep(.45, .68, nA.g * .45 + nB.b * .15 + nB.r * .4) * .8); // Matten
gwN = normalize(gwN + vec3(gN.r - .5, 0., .5 - gN.g) * 1.5);
float tiefe = gN.b;
/*STAUB*/
// Fels
float rock = smoothstep(.13, .27, 1. - wN.y + (nB.r - .5) * .14 + (tiefe - .5) * .06);
rock = max(rock, smoothstep(.45, .95, vInfo.y + (nB.r - .5) * .6 + (nC.r - .5) * .3) * .8);
/*LAND*/
/*KORN*/
vec3 rk = vec3(.3);
{ vec2 ux = vec2(gp.y, -gH) * .078, uz = vec2(gp.x, -gH) * .078, uy = gp * .078; vec3 bw = pow(abs(wN), vec3(4.)); bw.y *= .6 * step(.5, uKorn); bw /= bw.x + bw.y + bw.z; if (uKorn < .5) { bw = max(bw - .4, 0.); bw /= max(bw.x + bw.z, .01); }
  vec4 dx = vec4(dFdx(ux), dFdy(ux)), dz = vec4(dFdx(uz), dFdy(uz)), dy = vec4(dFdx(uy), dFdy(uy));
  if (rock > .01) { vec3 c = vec3(0.), n = vec3(0.); float h = 0., ws = 0.;
    if (bw.x > .04) { ws += bw.x; vec4 t = textureGrad(uFelsN, ux, dx.xy, dx.zw); c += bw.x * textureGrad(uFelsF, ux, dx.xy, dx.zw).rgb; n += bw.x * vec3(0., t.g - .5, t.r - .5); h += bw.x * t.b; }
    if (bw.z > .04) { ws += bw.z; vec4 t = textureGrad(uFelsN, uz, dz.xy, dz.zw); c += bw.z * textureGrad(uFelsF, uz, dz.xy, dz.zw).rgb; n += bw.z * vec3(t.r - .5, t.g - .5, 0.); h += bw.z * t.b; }
    if (bw.y > .04) { ws += bw.y; vec4 t = textureGrad(uFelsN, uy, dy.xy, dy.zw); c += bw.y * textureGrad(uFelsF, uy, dy.xy, dy.zw).rgb; n += bw.y * vec3(t.r - .5, 0., .5 - t.g); h += bw.y * t.b; }
    c /= max(ws, .01); n /= max(ws, .01); h /= max(ws, .01); rk = c * mix(HANG, smoothstep(.3, .7, nB.r * .6 + nA.r * .4)); gwN = normalize(mix(gwN, normalize(wN + n * 1.9), rock)); tiefe = mix(tiefe, h, rock); } }
float slope = 1. - wN.y;
/*FELS*/
/*SALZ*/
vec3 gc = mix(erde, rk, rock);
gc *= mix(.62, 1.10, smoothstep(.18, .72, vInfo.x));
gc *= .88 + .2 * smoothstep(.3, .62, texture2D(uNoise, gp * .0042 + uTime * .0011).r); // Wolkenschatten
if (uSchnee > 0.) {
  float sv = nA.r * .42 + nB.r * .38 + nC.r * .10 + (vInfo.x - .5) * .30 + (tiefe - .5) * mix(.34, .22, rock) - clamp((gH - 2.) * .03, 0., .2), sm = (.32 + .45 * uSchnee + .2 * smoothstep(.85, 1., uSchnee)) * smoothstep(0., .2, uSchnee);
  float sl = smoothstep(-.035, .045, sm - sv) * smoothstep(.62, .78, mix(wN.y, gwN.y, .55) + (nB.g - .5) * .16 + uSchnee * .06)/*WEG*/;
  float wr = dot(gp, vec2(.55, .83)) * .34 + (nB.r - .5) * 3.4; vec4 sN = vec4(.5); if (uKorn > .5) sN = texture2D(uSchneeN, gp * .13); vec3 sc = mix(vec3(.45,.505,.60), vec3(.655,.675,.705), smoothstep(.25, .85, nA.b * .25 + nB.g * .45 + vInfo.x * .2 + sN.b * .25));
  sc *= mix(.80, 1.04, smoothstep(.2, .7, vInfo.x));
  gwGlitzer = max(gwGlitzer * (1. - sl), sl); gc = mix(gc * (1. - .25 * smoothstep(0., .5, sl) * (1. - sl)), sc, sl); gwN = normalize(mix(gwN, normalize(wN + vec3(nB.b - .5, 0., nB.a - .5) * .42 + vec3(nC.b - .5, 0., nC.a - .5) * .16 + vec3(sN.r - .5, 0., .5 - sN.g) * .8 + vec3(.55, 0., .83) * cos(wr * 6.2832) * .05), sl * .92));
}
diffuseColor.rgb = gc;`;

/** Töne je Landschaft: [Erde dunkel, hell], Matten, [Hang dunkel, hell], Maßstab des Bodenbilds */
const TON: Partial<Record<MapKind, [erde: string, matte: string, hang: string, groesse: string]>> = {
  hochgebirge: ['vec3(.62,.66,.70), vec3(.80,.80,.76)', 'vec3(.80,.98,.58)', 'vec3(.50,.55,.61), vec3(.80,.82,.84)', '.042'],
  pfanne: ['vec3(.90,.76,.62), vec3(1.16,1.02,.88)', 'vec3(.90,.90,.74)', 'vec3(.74,.62,.52), vec3(1.16,1.02,.88)', '.060'],
  schlucht: ['vec3(1.0,.58,.36), vec3(1.26,.80,.52)', 'vec3(.82,.84,.52)', 'vec3(.94,.46,.29), vec3(1.26,.76,.50)', '.085'],
  oase: ['vec3(1.0,.76,.50), vec3(1.2,.94,.66)', 'vec3(1.)', 'vec3(1.34,.70,.42), vec3(1.72,1.06,.70)', '.060'],
  revier: ['vec3(.70,.64,.58), vec3(.96,.88,.78)', 'vec3(.9,.92,.7)', 'vec3(.7), vec3(1.)', '.075'],
  stadt: ['vec3(.80,.86,.50), vec3(1.06,1.08,.66)', 'vec3(.80,.94,.62)', 'vec3(.74,.70,.62), vec3(1.02,.98,.88)', '.110'],
  paesse: ['vec3(.98,.68,.46), vec3(1.22,.94,.67)', 'vec3(.80,.86,.52)', 'vec3(.80,.49,.33), vec3(1.16,.84,.60)', '.085'],
};
const naturBoden = (k: MapKind): string => { const [erde, matte, hang, groesse] = TON[k]!; return NATUR_BODEN.replace('ERDE', erde).replace('MATTE', matte).replace('HANG', hang).replace('GROESSE', groesse).replace('/*STAUB*/', STAUB[k] ?? ''); };
/** Feiner Staub liegt in weiten Feldern über dem Schotter, nur die größeren Steine schauen heraus */
const staub = (dunkel: string, hell: string, deckt = '.86') => /* glsl */ `{ float st = smoothstep(.30, .58, nA.r * .5 + nB.g * .35 + nC.g * .15) * (1. - .75 * smoothstep(.55, .85, tiefe));
  vec3 sand = mix(vec3(${dunkel}), vec3(${hell}), smoothstep(.25, .75, nA.g * .5 + nB.r * .5)) * (.84 + .32 * nC.r);
  erde = mix(erde * 1.12, sand, st * ${deckt}); gwN = normalize(mix(gwN, normalize(wN + vec3(nC.b - .5, 0., nC.a - .5) * .3), st * .8)); }`;
const STAUB: Partial<Record<MapKind, string>> = {
  paesse: staub('.50,.355,.23', '.70,.545,.375'), schlucht: staub('.50,.27,.145', '.70,.42,.245'), pfanne: staub('.52,.455,.375', '.72,.655,.565', '.7'),
};
/** Eigene Zeichnung der Landschaft (Dünen, Kohle, Felder) behält die Körnung des Bodenbilds */
const mitBild = (k: MapKind, kraft: string) => LAND[k] + `\nerde *= mix(1., .28 + 3.3 * dot(gF, vec3(.3, .5, .2)), ${kraft});\n`;
const NATUR_LAND: Partial<Record<MapKind, string>> = {
  oase: mitBild('oase', '.55') + KORN.oase!, revier: mitBild('revier', '.95'), stadt: mitBild('stadt', '.9'),
};
const NATUR_FELS: Partial<Record<MapKind, string>> = {
  oase: 'rk = mix(rk, erde, gruen * .8);',
  revier: 'float rkh = .30 + 3.1 * dot(rk, vec3(.333));' + FELS.revier! + 'rk *= rkh;',
  stadt: 'rk = mix(rk, erde * .9, smoothstep(.30, .62, wN.y * .55 + nB.g * .35 + nC.r * .12));',
};
