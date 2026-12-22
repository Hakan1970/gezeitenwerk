import * as THREE from 'three';
import type { Mat } from './geo';
import { patch, type Shared } from './materials';

/** Oberflächen der Ortschaften; der Wert steckt in der Metallmaske und wählt im Shader das Muster */
export const FL = { glatt: 0, putz: 0.1, ziegel: 0.2, pfannen: 0.3, holz: 0.4, lehm: 0.5, stein: 0.6, blech: 0.7, glas: 0.77, kohle: 0.82, markise: 0.88, wasser: 0.94, lampe: 1 } as const;
/** glow ist bei Glas die Reihenfolge, in der abends Licht angeht: 0 = immer zuerst, 1 = bleibt dunkel */
export const fl = (c: string, art: keyof typeof FL, glow = 0, team = 0): Mat => ({ c, metal: FL[art], glow, team, flat: true });

/** Kennung für Geo.merge: Stoff, der im Wind schlägt (Mast bei x = 0) */
export const STOFF = 0.3;

/**
 * Häuser und Anlagen: Muster aus der Weltposition, Schnee auf allem, was nach oben zeigt, warmes Licht hinter den Scheiben.
 * instanz = Batch mit iTint (Besitzerfarbe, Volkskennung im Rotkanal wird entfernt), sonst zusammengefasstes Netz mit aRuss (Schaden 0..1).
 */
export function hausMaterial(sh: Shared, instanz: boolean): THREE.MeshPhongMaterial {
  const m = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 30, specular: 0xffdcb0, side: instanz ? THREE.DoubleSide : THREE.FrontSide });
  return patch(m, sh, instanz ? 'gw-haus-instanz' : 'gw-haus', (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aMask; varying vec4 vMask; varying vec3 vHN; varying vec3 vHP; varying vec4 vHT;
        ${instanz ? 'attribute vec4 iTint;' : 'attribute float aRuss;'}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vMask = aMask; vHN = normal; vHP = position;
        ${instanz ? `vHT = vec4(iTint.r - floor(iTint.r * .5 + .01) * 2., iTint.gba); vHN = mat3(instanceMatrix) * normal;
        if (aMask.w > .25) { float gW = uTime * 5.5 + instanceMatrix[3].x; transformed.z += sin(gW - position.x * 2.6 + position.y * .8) * .13 * min(position.x, 1.6); transformed.y -= position.x * position.x * .035; }`
    : 'vHT = vec4(0., 0., 0., aRuss);'}`)
      .replace('#include <color_vertex>', '#include <color_vertex>' + (instanz ? '' : '\nvColor.rgb *= vColor.rgb;'));
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSchnee; varying vec4 vMask; varying vec3 vHN; varying vec3 vHP; varying vec4 vHT;\nbool gwIst(float a){ return abs(vMask.z - a) < .024; }')
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 hN = normalize(vHN), hP = ${instanz ? 'vHP' : 'vWP'}; bool hGlas = gwIst(.77);
        float hU = abs(hN.x) > abs(hN.z) ? hP.z : hP.x, hRuss = ${instanz ? '0.' : 'vHT.w'};
        vec4 hD = texture2D(uNoise, vec2(hU + hP.y * .13, hP.y + hP.z * .4) * .11), hF = texture2D(uNoise, hP.xz * .09 + hP.y * vec2(.07, .11));
        ${instanz ? 'diffuseColor.rgb *= mix(vec3(1.), vHT.rgb * 1.2 + .02, vMask.x);' : ''}
        if (gwIst(.1)) { // Putz: Wasserfahnen und Flecken
          diffuseColor.rgb *= .86 + .26 * hD.r; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.66, .60, .55), smoothstep(.55, .72, texture2D(uNoise, vec2(hU * .34, hP.y * .045)).g) * .6); }
        else if (gwIst(.2) || gwIst(.6)) { // Ziegel im Verband, Bruchstein gröber
          bool st = gwIst(.6); vec2 q = vec2(hU, hP.y) * (st ? vec2(1.5, 2.3) : vec2(2.1, 4.4)); float r = floor(q.y); q.x += mod(r, 2.) * .5 + (st ? hD.g * .5 : 0.); vec2 f = abs(fract(q) - .5);
          float w = clamp(max(fwidth(q.y), fwidth(q.x)) * 1.3, 0., 1.), fu = max(smoothstep(.38, .45, f.y), smoothstep(.43, .47, f.x)) * step(abs(hN.y), .5);
          float z = fract(sin(dot(floor(q), vec2(12.9, 78.2))) * 43758.5);
          diffuseColor.rgb *= mix(mix((st ? .72 : .76) + .5 * z, st ? .5 : 1.3, fu), 1.02, w); diffuseColor.rgb *= .85 + .3 * hD.r; }
        else if (gwIst(.3)) { // Dachpfannen: Reihen folgen der Höhe
          vec2 q = vec2(hU * 1.9, hP.y * 2.5); q.x += mod(floor(q.y), 2.) * .5; float w = clamp(fwidth(q.y) * 1.4, 0., 1.);
          float z = fract(sin(dot(floor(q), vec2(12.9, 78.2))) * 43758.5);
          diffuseColor.rgb *= mix((.45 + .65 * smoothstep(0., .45, fract(q.y))) * (.72 + .5 * z), .98, w) * (.8 + .4 * hF.r); }
        else if (gwIst(.4)) { // Bretter
          float q = (abs(hN.y) > .5 ? hP.x : hP.y) * 3.6, w = clamp(fwidth(q) * 1.4, 0., 1.);
          diffuseColor.rgb *= mix(mix(1.06, .5, smoothstep(.40, .47, abs(fract(q) - .5))) * (.82 + .36 * fract(sin(floor(q) * 12.9) * 4375.5)), .95, w) * (.85 + .3 * hD.g); }
        else if (gwIst(.5)) { // Lehm: weich gescheckt, unten vom Spritzwasser dunkler
          diffuseColor.rgb *= .80 + .24 * hD.r + .16 * hF.g; diffuseColor.rgb *= 1. - .13 * smoothstep(.62, .75, hD.g); }
        else if (gwIst(.7)) { // Wellblech
          float q = hU * 3.4, w = clamp(fwidth(q), 0., 1.); diffuseColor.rgb *= mix(.8 + .35 * abs(fract(q) * 2. - 1.), .97, w); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .085, .04), smoothstep(.56, .74, hF.g) * .7); }
        else if (gwIst(.88)) { float q = hU * 1.7, w = fwidth(q); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .57, .48), smoothstep(.25 - w, .25 + w, abs(fract(q) - .5))); }
        else if (!hGlas) diffuseColor.rgb *= .84 + .3 * hF.r;
        float hRu = smoothstep(.85 - hRuss * .75, 1.1 - hRuss * .6, hD.g * .6 + hF.r * .5) * step(.01, hRuss);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.026, .023, .022), hRu * .88);
        vec2 hW = texture2D(uNoise, hP.xz * .16 + hP.y * .02).rg;
        float hS = uSchnee > .01 ? smoothstep(.0, .22, smoothstep(.22, .72, hN.y) * (uSchnee * 1.25 + .1) - (hW.r * .5 + hW.g * .3) * (1.12 - uSchnee * .7) - .06) : 0.;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .79, .87) * (.86 + .22 * hW.g), hS * (1. - hRu * .5) * (1. - vMask.x * .8) * (gwIst(.82) ? .12 : gwIst(.94) ? 0. : 1.));`)
      .replace('#include <specularmap_fragment>', 'float specularStrength = (hGlas || gwIst(.94) ? .9 : gwIst(.7) ? .1 : .03) * (1. - hS);')
      .replace('#include <emissivemap_fragment>', /* glsl */ `
        if (hGlas) { float an = step(vMask.y, min(uFenster * .62 + .04, .74)) * step(.05, uFenster) * step(hRuss, .7 - vMask.y * .5);
          totalEmissiveRadiance += mix(vec3(1., .33, .06), vec3(1., .52, .17), fract(vMask.y * 7.3)) * min(uFenster, 1.6) * an * (.45 + .5 * hD.r); }
        else if (gwIst(1.)) totalEmissiveRadiance += vec3(1., .52, .16) * min(uFenster * 1.3, 1.6) * step(hRuss, .7);`)
      .replace('/*POST*/', /* glsl */ `
        vec3 gN = inverseTransformDirection(normal, viewMatrix), gV = normalize(cameraPosition - vWP);
        if (hGlas) { vec3 gR = reflect(-gV, gN); gl_FragColor.rgb += mix(vec3(.30, .2, .14), vec3(.5, .62, .75), smoothstep(-.3, .5, gR.y)) * .11 * (1. - .6 * hRuss) / (1. + uFenster); }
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
