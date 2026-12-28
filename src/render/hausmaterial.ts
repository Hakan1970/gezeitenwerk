import * as THREE from 'three';
import type { Mat } from './geo';
import { BAU_GLSL } from './baustoff';
import { patch, type Shared } from './materials';

/** Oberflächen der Ortschaften, Züge und Bahnbauten; der Wert steckt in der Metallmaske und wählt im Shader den Baustoff (gwBau in baustoff.ts) */
export const FL = { glatt: 0, stahl: 0.05, putz: 0.1, rost: 0.15, ziegel: 0.2, lack: 0.25, pfannen: 0.3, schiefer: 0.35, holz: 0.4, lehm: 0.5, quader: 0.55, stein: 0.6, schotter: 0.65, blech: 0.7, glas: 0.77, kohle: 0.82, markise: 0.88, wasser: 0.94, lampe: 1 } as const;
/** glow ist bei Glas die Reihenfolge, in der abends Licht angeht: 0 = immer zuerst, 1 = bleibt dunkel */
export const fl = (c: string, art: keyof typeof FL, glow = 0, team = 0): Mat => ({ c, metal: FL[art], glow, team, flat: true });

/** Kennung für Geo.merge: Stoff, der im Wind schlägt (Mast bei x = 0) */
export const STOFF = 0.3;

/** haus = zusammengefasstes Netz mit aRuss (Schaden 0..1), instanz = Batch mit iTint (Besitzerfarbe, Volkskennung im Rotkanal wird entfernt), zug = Batch ohne Besitzer, iTint.w = Licht an, fest = Bahnstrecke und Viadukt */
export type Verwendung = 'haus' | 'instanz' | 'zug' | 'fest';

/** Häuser, Züge und Anlagen: Baustoffe aus der Lage im Raum, Schnee auf allem, was nach oben zeigt, warmes Licht hinter den Scheiben. */
export function hausMaterial(sh: Shared, art: Verwendung): THREE.MeshPhongMaterial {
  const batch = art === 'instanz' || art === 'zug', haus = art === 'haus';
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 30, specular: 0xffdcb0, side: batch ? THREE.DoubleSide : THREE.FrontSide });
  return patch(m, sh, `gw-haus-${art}`, (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aMask; varying vec4 vMask; varying vec3 vHN; varying vec3 vHP; varying vec4 vHT; varying vec2 vHD;
        ${batch ? 'attribute vec4 iTint;' : haus ? 'attribute float aRuss;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMask = aMask; vHN = normal; vHP = position; vHD = vec2(1., 0.);
        ${batch ? `vHT = vec4(iTint.r - floor(iTint.r * .5 + .01) * 2., iTint.gba); vHD = normalize(vec2(instanceMatrix[2].z, instanceMatrix[2].x) + 1e-5);
        if (aMask.w > .25) { float gW = uTime * 5.5 + instanceMatrix[3].x; transformed.z += sin(gW - position.x * 2.6 + position.y * .8) * .13 * min(position.x, 1.6); transformed.y -= position.x * position.x * .035; }`
    : haus ? 'vHT = vec4(0., 0., 0., aRuss);' : 'vHT = vec4(0.);'}`)
      .replace('#include <color_vertex>', '#include <color_vertex>' + (haus ? '\nvColor.rgb *= vColor.rgb;' : ''));
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSchnee; varying vec4 vMask; varying vec3 vHN; varying vec3 vHP; varying vec4 vHT; varying vec2 vHD;\nbool gwIst(float a){ return abs(vMask.z - a) < .024; }\nvec3 gwDreh(vec3 v){ return vec3(v.x * vHD.x + v.z * vHD.y, v.y, v.z * vHD.x - v.x * vHD.y); } // Bauteil nach Welt')
      .replace('void main() {', BAU_GLSL + 'void main() {')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 hO = normalize(vHN), hN = gwDreh(hO), hP = ${batch ? 'vHP' : 'vWP'}; bool hGlas = gwIst(.77);
        float hU = abs(hO.x) > abs(hO.z) ? hP.z : hP.x, hRuss = ${haus ? 'vHT.w' : '0.'};
        vec4 hD = texture2D(uNoise, vec2(hU + hP.y * .13, hP.y + hP.z * .4) * .11), hF = texture2D(uNoise, hP.xz * .09 + hP.y * vec2(.07, .11));
        ${art === 'instanz' ? 'diffuseColor.rgb *= mix(vec3(1.), vHT.rgb * 1.2 + .02, vMask.x);' : ''}
        Bau hB = gwBau(vMask.z, hP, hO, ${haus ? 'smoothstep(.63, .70, hD.g + hRuss * .25) * step(abs(hO.y), .5)' : '0.'}); diffuseColor.rgb *= hB.farbe;
        if (gwIst(.1)) { // Putz: Wasserfahnen und Flecken
          diffuseColor.rgb *= .86 + .26 * hD.r; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.66, .60, .55), smoothstep(.55, .72, texture2D(uNoise, vec2(hU * .34, hP.y * .045)).g) * .6); }
        else if (gwIst(.5)) { // Lehm: weich gescheckt, unten vom Spritzwasser dunkler
          diffuseColor.rgb *= .80 + .24 * hD.r + .16 * hF.g; diffuseColor.rgb *= 1. - .13 * smoothstep(.62, .75, hD.g); }
        else if (gwIst(.7)) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .085, .04) * hB.farbe, smoothstep(.56, .74, hF.g) * .7);
        else if (gwIst(.25)) { // Lack: Staub von unten, Rost an wenigen Stellen
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .125, .085), (1. - smoothstep(.7, 2.1, hP.y)) * .4 * smoothstep(.2, .7, hD.r) + max(hN.y, 0.) * .22 * hF.r); }
        else if (gwIst(.88)) { float q = hU * 1.7, w = fwidth(q); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .57, .48), smoothstep(.25 - w, .25 + w, abs(fract(q) - .5))); }
        else if (!hGlas) diffuseColor.rgb *= .84 + .3 * hF.r;
        float hRu = smoothstep(.85 - hRuss * .75, 1.1 - hRuss * .6, hD.g * .6 + hF.r * .5) * step(.01, hRuss);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.026, .023, .022), hRu * .88);
        vec2 hW = texture2D(uNoise, hP.xz * .16 + hP.y * .02).rg;
        float hS = uSchnee > .01 ? smoothstep(.0, .22, smoothstep(.22, .72, hN.y) * (uSchnee * 1.25 + .1) - (hW.r * .5 + hW.g * .3) * (1.12 - uSchnee * .7) - .06) : 0.;
        hS *= (1. - hRu * .5) * (1. - vMask.x * .8) * (gwIst(.82) ? .12 : gwIst(.94) || gwIst(.05) ? 0. : ${art === 'fest' ? "gwIst(.4) ? .5 : gwIst(.65) ? .75 :" : ''} ${art === 'zug' ? '.6' : art === 'fest' ? '.85' : '1.'});
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .79, .87) * (.86 + .22 * hW.g), hS);`)
      .replace('#include <specularmap_fragment>', 'float specularStrength = (hGlas || gwIst(.94) ? .9 : gwIst(.05) ? .6 : gwIst(.25) ? .22 * hB.glanz : gwIst(.7) ? .1 : .03) * (1. - hS);')
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        normal = normalize(normal + mat3(viewMatrix) * gwDreh(hB.neigung) * (1. - hS * .75));`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        ${art === 'zug' ? 'totalEmissiveRadiance += diffuseColor.rgb * vMask.y * vHT.w * 1.6;' : art === 'fest' ? 'if (gwIst(1.)) totalEmissiveRadiance += diffuseColor.rgb * vMask.y;' : `
        if (hGlas) { float an = step(vMask.y, min(uFenster * .62 + .04, .74)) * step(.05, uFenster) * step(hRuss, .7 - vMask.y * .5);
          totalEmissiveRadiance += mix(vec3(1., .33, .06), vec3(1., .52, .17), fract(vMask.y * 7.3)) * min(uFenster, 1.6) * an * (.45 + .5 * hD.r); }
        else if (gwIst(1.)) totalEmissiveRadiance += vec3(1., .52, .16) * min(uFenster * 1.3, 1.6) * step(hRuss, .7);`}`)
      .replace('/*POST*/', /* glsl */ `
        vec3 gN = inverseTransformDirection(normal, viewMatrix), gV = normalize(cameraPosition - vWP);
        if (hGlas) { vec3 gR = reflect(-gV, gN); gl_FragColor.rgb += mix(vec3(.16, .15, .14), vec3(.5, .62, .75), smoothstep(-.3, .5, gR.y)) * .11 * (1. - .6 * hRuss) / (1. + uFenster); }
        gl_FragColor.rgb += vec3(.55, .62, .72) * pow(1. - max(dot(gN, gV), 0.), 3.) * .05;`);
  });
}

/** Lichtkegel der Laternen auf dem Pflaster: rein additiv, unter Kriegsnebel aus */
export function scheinMaterial(sh: Shared): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...sh }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8,
    vertexShader: 'attribute float aK; varying float vK; varying vec3 vWP; void main(){ vK = aK; vWP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */ `uniform sampler2D uFow; uniform float uSize, uFenster; varying float vK; varying vec3 vWP;
      void main(){ float f = smoothstep(.45, .96, texture2D(uFow, vWP.xz / uSize).r);
        gl_FragColor = vec4(vec3(1., .55, .2) * vK * vK * min(uFenster, 1.6) * .34 * f, 1.); }`,
  });
}
