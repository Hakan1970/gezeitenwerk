import * as THREE from 'three';
import { MANN, WAGEN_MASS } from './massstab';
import { MAX_ZOOM, MIN_ZOOM, TICK, UNITS, dirAngle, isUnitKind, liftOf, schneeAuf } from '../shared/data';
import { heightAt, tileIndex } from '../shared/terrain';
import { START, STUFEN, Takt, auto } from './takt';
import type { CameraState, GameEvent, GameState, Kind, MapKind, Quality, Renderer, Umwelt, Vec2 } from '../shared/types';
import { Baustoffe, baustoffUniformen } from './baustoff';
import { Modelle } from './modelle';
import { Army } from './army';
import { Bars, Decals, Effects, SHAPE } from './fx';
import { Fow, Ground } from './ground';
import { HAZE, SUN, machineMaterial, noiseTexture, type Shared, type StimmungName } from './materials';
import { Punkte } from './punkte';
import { Stadt } from './stadt';
import { Lichtfeld } from './lichtfeld';
import { Nachbild } from './nachbild';
import { lichtVon } from './scheinwerfer';
import { Wetter, type Licht } from './wetter';
import { Zonen } from './zones';
import { Eis } from './eis';
import { Viadukt } from './viadukt';
import { Zuege } from './zug';

import { gegner, ich } from '../shared/seite';
import { stromlos } from '../shared/strom';
const rad = Math.PI / 180;
const trupp = (k: Kind) => isUnitKind(k) && UNITS[k].armor === 'trupp';

/** Zusätzlich zum Vertrag: Kennzahlen für Messungen */
export interface RenderStats { calls: number; triangles: number; quality: Quality; stufe: number; fps: number; laedt: number }

export function createRenderer(canvas: HTMLCanvasElement, state: GameState): Renderer & { stats(): RenderStats; stimmung(name: StimmungName): void; umwelt(u: Partial<Umwelt> | null): void } {
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.shadowMap.autoUpdate = false; gl.info.autoReset = false;
  const map = state.map;
  const scene = new THREE.Scene(); scene.background = HAZE; scene.matrixAutoUpdate = false;
  const cam3 = new THREE.PerspectiveCamera(38, 1, 4, 320);

  const noise = noiseTexture(), fow = new Fow(map.n);
  const sh: Shared = {
    ...baustoffUniformen(),
    uFow: { value: fow.tex }, uNoise: { value: noise }, uSize: { value: map.size }, uTime: { value: 0 }, uSun: { value: SUN }, uHaze: { value: HAZE }, uFern: { value: new THREE.Color() }, uFenster: { value: 0 }, uSchnee: { value: schneeAuf(state.map.kind, state.umwelt.jahreszeit) },
    uDunst: { value: new THREE.Vector4() }, uZug: { value: new THREE.Vector4(0, 0, 1, 0) }, uGlanz: { value: 1 }, uKorn: { value: 1 }, uNacht: { value: 0 }, uLicht: { value: null }, uLichtZu: { value: null }, uUmfeld: { value: null }, uLichtRaum: { value: new THREE.Vector4() }, uLichtAn: { value: 0 }, uUmfeldAn: { value: 0 }, uStrahl: { value: 1 },
    uHimO: { value: new THREE.Color() }, uHimH: { value: new THREE.Color() }, uHimB: { value: new THREE.Color() }, uStaub: { value: new THREE.Color() },
  };
  const sun = new THREE.DirectionalLight(0xffc68c, 4.1);
  sun.castShadow = true; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; sun.shadow.camera.near = 1; sun.shadow.camera.far = 170;
  const sky = new THREE.HemisphereLight(0xa9c4e6, 0xb06a4a, 1.55);
  scene.add(sky, sun, sun.target);
  const fill = new THREE.DirectionalLight(0x9db8e8, 0.65); fill.position.set(0.5, 0.6, 1); scene.add(fill);

  const baustoffe = new Baustoffe(sh, coarse);
  const nach = new Nachbild(gl, coarse), modelle = new Modelle(sh, coarse);
  const mat = machineMaterial(sh), soldat = machineMaterial(sh, true), ground = new Ground(map, sh, state.salts.values(), state.umwelt.jahreszeit, coarse), dec = new Decals(sh, map), bars = new Bars(), fx = new Effects(sh, map, dec);
  const army = new Army(mat, soldat, modelle, state.factions, dec, bars, fx, ground);
  army.anfang(state);
  const feld = new Lichtfeld(sh, coarse);
  const zonen = new Zonen(map, army, dec, fx);
  fx.druck = (x, z, s) => army.stoss(x, z, s);
  const hart = (k?: Kind): boolean => !!k && !trupp(k);
  const stadt = new Stadt(map, sh, state), punkte = new Punkte(map, sh, state, army, dec, fx), wetter = new Wetter(sh, map.kind, fx.mesh.material as THREE.ShaderMaterial);
  const zuege = new Zuege(sh, dec, fx, map);
  const viadukt = new Viadukt(map, sh, fx), eis = new Eis(map, sh, dec, fx);
  scene.add(viadukt.group, eis.group, zuege.group, stadt.group, punkte.group, ground.group, army.group, dec.mesh, fx.mesh, wetter.mesh);
  const anzeige = new THREE.Scene(); anzeige.matrixAutoUpdate = false; anzeige.add(bars.mesh); // Balken kommen zuletzt unverändert auf das fertige Bild
  modelle.feld = dec.feld = fx.feld = stadt.feld = feld;

  for (const s of state.salts.values()) ground.clear(s.x, s.z, 2.2);

  // Startblick: eigene Basis
  const camera: CameraState = { x: map.size / 2, z: map.size / 2, dist: 48 };
  for (const e of state.entities.values()) if (e.side === ich && e.kind === 'kommando') { camera.x = e.x; camera.z = e.z; break; }

  const takt = new Takt();
  const geraet = navigator as Navigator & { deviceMemory?: number }, frei = auto(coarse, geraet.hardwareConcurrency, geraet.deviceMemory);
  const beste = () => (quality === 'auto' ? frei.best : START[quality]);
  let quality: Quality = 'auto', stufe: number = frei.start, gemessen = 60, bild = 0, lost = false, disposed = false;
  let time = 0, lastClock = -1, shadowR = 0;
  let schattenR = -1, letzter = -1;
  let cssW = 1, cssH = 1, left = 0, top = 0;

  const px = new THREE.Vector2();
  const applyQuality = () => {
    const q = STUFEN[stufe]!, s = q.schatten;
    fx.budget = q.teilchen; sh.uKorn.value = q.koernung ? 1 : 0; nach.glut = q.glut; sh.uStrahl.value = q.strahl ? 1 : 0; feld.an = q.umfeld;
    if (sun.shadow.mapSize.x !== s) { sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.mapSize.set(s, s); }
    for (const m of ground.small) m.castShadow = q.klein;
    shadowR = 0; schattenR = -1;
    resize();
  };
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    cssW = Math.max(r.width || canvas.clientWidth || innerWidth, 1); cssH = Math.max(r.height || canvas.clientHeight || innerHeight, 1); left = r.left; top = r.top;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, STUFEN[stufe]!.dpr));
    gl.setSize(cssW, cssH, false); gl.getDrawingBufferSize(px); nach.groesse(px.x, px.y);
    bars.px.set(cssW, cssH); bars.scale = Math.min(cssW, cssH) < 500 ? 0.8 : 1;
    placeCamera(0, 0, 0);
  };
  /** Hochformat: weiterer Winkel, mehr Abstand, etwas steiler, damit die Breite reicht */
  const placeCamera = (ox: number, oy: number, oz: number) => {
    const aspect = cssW / cssH, t = Math.min(Math.max((1 - aspect) / 0.54, 0), 1);
    const zoom = Math.min(Math.max((camera.dist - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM), 0), 1);
    const pitch = (45 + 9 * Math.sqrt(zoom) + 4 * t) * rad, d = camera.dist * (1 + 0.32 * t);
    let gy = Math.max(heightAt(map, camera.x, camera.z), 0) * 0.6;
    // Im Tal unter dem Viadukt folgt der Blick dem Boden; Szenen am Gleis schauen auf die Fahrbahn
    if (map.viadukt && !camera.szene) gy = Math.min(gy, heightAt(map, camera.x, camera.z) * 0.8);
    cam3.fov = 38 + 12 * t; cam3.aspect = aspect;
    cam3.position.set(camera.x + ox, gy + Math.sin(pitch) * d + oy, camera.z + Math.cos(pitch) * d + oz);
    cam3.rotation.set(-pitch, 0, 0, 'YXZ');
    const f = camera.szene;
    if (f) {
      const a = f.neigung * rad, b = f.drehung * rad, h = Math.cos(a) * camera.dist;
      // Im Hochformat weiter aufziehen; über Hängen nie im Boden stecken
      cam3.fov = Math.min(f.winkel * (1 + 0.4 * t), 75);
      const x = camera.x + Math.sin(b) * h, z = camera.z + Math.cos(b) * h, grund = heightAt(map, Math.min(Math.max(x, 0), map.size), Math.min(Math.max(z, 0), map.size));
      cam3.position.set(x + ox, Math.max(gy + Math.sin(a) * camera.dist, grund + 1.6) + oy, z + oz); cam3.rotation.set(-a, b, 0, 'YXZ');
    }
    cam3.near = f ? 1 : 4;
    cam3.updateProjectionMatrix(); cam3.updateMatrixWorld();
  };

  // sichtbarer Bodenausschnitt (achsenparallel)
  let vx0 = 0, vx1 = 0, vz0 = 0, vz1 = 0;
  const V = new THREE.Vector3(), O = new THREE.Vector3();
  const footprint = () => {
    vx0 = vz0 = 1e9; vx1 = vz1 = -1e9; O.setFromMatrixPosition(cam3.matrixWorld);
    for (let i = 0; i < 4; i++) {
      V.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, 0.5).unproject(cam3).sub(O);
      // Flache Kamera: Strahlen über den Horizont enden in der Ferne statt im Unendlichen
      const weit = camera.szene ? 150 / Math.hypot(V.x, V.z) : 1e4, t = V.y < -0.01 ? Math.min(-O.y / V.y, weit) : weit, x = O.x + V.x * t, z = O.z + V.z * t;
      vx0 = Math.min(vx0, x); vx1 = Math.max(vx1, x); vz0 = Math.min(vz0, z); vz1 = Math.max(vz1, z);
    }
    vz1 += 5; // hohe Modelle am unteren Rand
  };
  const lr = new THREE.Vector3(), lu = new THREE.Vector3();
  /** Boden dieser Landschaft: er färbt das Licht von unten, die Spiegelung im Blech und den Staub auf den Fahrzeugen */
  const grund = new THREE.Color(...GRUND[map.kind]), schneeig = new THREE.Color(0.62, 0.66, 0.72), ton = new THREE.Color(), hell = new THREE.Color();
  const umgebung = (l: Licht) => {
    ton.copy(grund).lerp(schneeig, Math.min(sh.uSchnee.value, 1) * 0.85); sh.uStaub.value.copy(ton);
    // Licht, das der besonnte Boden zurückwirft: Sonne mal Einfall plus Himmel, mal Bodenfarbe
    hell.copy(l.farbe).multiplyScalar(l.kraft * l.sonne.y * (0.4 + 0.6 * l.schatten)); hell.r += l.himmel.r * l.umgebung; hell.g += l.himmel.g * l.umgebung; hell.b += l.himmel.b * l.umgebung;
    hell.multiply(ton).multiplyScalar(1 / Math.PI); sh.uHimB.value.copy(hell);
    // three.js rechnet das Bodenlicht mal Stärke des Himmelslichts; zum gestimmten Ton kommt der wirkliche Boden
    const m = Math.max(l.umgebung, 0.2); sky.groundColor.copy(l.boden).multiplyScalar(0.55); sky.groundColor.r += (hell.r * 0.4) / m; sky.groundColor.g += (hell.g * 0.4) / m; sky.groundColor.b += (hell.b * 0.4) / m;
    sh.uHimO.value.copy(l.himmel).multiplyScalar(l.umgebung * 0.75); sh.uHimH.value.copy(l.ferne).multiplyScalar(1.15);
  };
  /** Übersteuerung für Tests und Bilder */
  let fest: Partial<Umwelt> | null = null;
  const beleuchten = (st: GameState, dt: number) => {
    const l = wetter.schritt(fest ? { ...st.umwelt, ...fest } : st.umwelt, dt, STUFEN[stufe]!.wetter, !!calm?.matches);
    if (!l) return;
    // Die Richtung hängt nur an Tages- und Jahreszeit, das Wetter ändert sie nie: die Schatten bleiben ruhig liegen
    if (!SUN.equals(l.sonne) || !lr.lengthSq()) { SUN.copy(l.sonne); lr.set(0, 1, 0).cross(SUN).normalize(); lu.crossVectors(SUN, lr); shadowR = 0; schattenR = -1; }
    sun.color.copy(l.farbe); sun.intensity = l.kraft; sun.shadow.radius = l.weich; sun.shadow.intensity = l.schatten; sky.color.copy(l.himmel); sky.groundColor.copy(l.boden); sky.intensity = l.umgebung; fill.intensity = l.gegen;
    gl.toneMappingExposure = l.belichtung; HAZE.copy(l.dunst); sh.uFern.value.copy(l.ferne); sh.uFenster.value = l.fenster; sh.uGlanz.value = l.glanz; sh.uNacht.value = l.nacht;
    umgebung(l);
  };
  beleuchten(state, 0);
  const aimSun = () => {
    const f = camera.szene, tief = f ? camera.dist * 1.7 + 16 : 0;
    // Szene: Schatten nur rund um das Motiv und dahinter, sonst reicht die Auflösung nicht
    const cx = f ? camera.x - Math.sin(f.drehung * rad) * tief * 0.45 : (vx0 + vx1) / 2, cz = f ? camera.z - Math.cos(f.drehung * rad) * tief * 0.45 : (vz0 + vz1) / 2;
    const need = Math.min(Math.ceil((f ? tief : Math.hypot(vx1 - vx0, vz1 - vz0) * 0.5 + 2) / 6) * 6, 78);
    if (need !== shadowR) {
      shadowR = need; const c = sun.shadow.camera; c.left = c.bottom = -need; c.right = c.top = need; c.updateProjectionMatrix();
    }
    // auf Schattentexel einrasten, sonst flimmern die Kanten beim Schwenken
    const step = (2 * need) / sun.shadow.mapSize.x;
    V.set(cx, 0, cz);
    const a = Math.round(V.dot(lr) / step) * step - V.dot(lr), b = Math.round(V.dot(lu) / step) * step - V.dot(lu);
    V.addScaledVector(lr, a).addScaledVector(lu, b);
    // weit genug zurück, damit bei tiefer Sonne auch hohe Felsen am sonnennahen Bildrand noch werfen
    sun.target.position.copy(V); sun.position.copy(V).addScaledVector(SUN, 105);
  };

  const onLost = (e: Event) => { e.preventDefault(); lost = true; };
  const onBack = () => { lost = false; shadowR = 0; };
  canvas.addEventListener('webglcontextlost', onLost); canvas.addEventListener('webglcontextrestored', onBack);

  const watchSpeed = (dt: number) => {
    gemessen += (1 / Math.max(dt, 0.001) - gemessen) * Math.min(dt, 0.2);
    const neu = Math.min(Math.max(stufe + takt.schritt(dt), beste()), STUFEN.length - 1);
    if (neu !== stufe) { stufe = neu; applyQuality(); }
  };
  const seen = (x: number, z: number) => state.fog[tileIndex(map, x, z)] === 2 || (!!state.mission?.szene && Math.hypot(x - camera.x, z - camera.z) < 70);

  /** Je Fahrzeug zwei Lampen: Licht auf Boden und Hindernissen (lichtfeld.ts), dazu ein Hauch Strahl in der Luft und der Glanz der Gläser */
  const scheinwerfer = (st: GameState, alpha: number) => {
    let n = 0; const dunst = 0.07 + 0.5 * wetter.licht.dichte;
    for (const e of st.entities.values()) {
      if (e.isBuilding || trupp(e.kind)) continue;
      const a = lichtVon(e, st, wetter.licht.lampen); if (a <= 0) continue;
      const x = e.px + (e.x - e.px) * alpha, z = e.pz + (e.z - e.pz) * alpha;
      if (x < vx0 - 9 || x > vx1 + 9 || z < vz0 - 9 || z > vz1 + 9 || (e.side === gegner && (e.hidden || !seen(x, z)))) continue;
      const w = e.pheading + Math.atan2(Math.sin(e.heading - e.pheading), Math.cos(e.heading - e.pheading)) * alpha, s = Math.sin(w), c = Math.cos(w), [quer, hoch, vor] = army.lampen(e), y = heightAt(map, x, z);
      for (const q of [-quer, quer]) {
        const lx = x + s * vor + c * q, lz = z + c * vor - s * q, r = 4.5;
        feld.lampe(lx, y + hoch, lz, s, c, 1.7 * a);
        dec.put(SHAPE.kegel, lx + s * r, y + hoch, lz + c * r, r, w, 0, 0, 1, 0.9, 0.74, dunst * a);
        dec.put(SHAPE.glow, lx + s * 0.06, y + hoch, lz + c * 0.06, 0.34 * WAGEN_MASS, 0, 0, 0.9, 1, 0.94, 0.82, 0.95 * a);
      }
      if (++n >= 60) break;
    }
  };

  /** Angebrachte Sprengladungen blinken, zum Ende hin immer schneller */
  const ladungen = (st: GameState) => {
    for (const c of st.ladungen) {
      if (c.side === gegner && !seen(c.x, c.z)) continue;
      const rest = Math.max(c.until - st.time, 0), an = Math.sin(sh.uTime.value * (8 + 26 / (rest + 0.6))) > 0, y = heightAt(map, c.x, c.z) + 0.6;
      dec.put(SHAPE.glow, c.x, y, c.z, an ? 0.9 : 0.35, 0, 0, 0, 1.6, 0.16, 0.06, an ? 1 : 0.5);
      dec.put(SHAPE.ring, c.x, y - 0.5, c.z, 1.1, 0, 0, 0, 1, 0.2, 0.08, an ? 0.8 : 0.3);
    }
  };

  applyQuality(); footprint();
  // Alle Shader übersetzen, solange das Ladebild steht: sonst stockt die Partie beim ersten Feuergefecht und bei der ersten Bauvorschau
  gl.setRenderTarget(nach.ziel); gl.compile(scene, cam3); gl.setRenderTarget(null);

  return {
    camera, resize,
    setQuality(q, zuletzt = null, bilder = 60) {
      quality = q; stufe = q === 'auto' ? Math.min(Math.max(zuletzt ?? frei.start, frei.best), STUFEN.length - 1) : START[q];
      takt.neu(bilder); applyQuality();
    },
    fertig: () => ground.fertig && army.bereit,
    messwert: () => ({ fps: gemessen, stufe, von: STUFEN.length }),

    render(st, view, alpha, dt) {
      if (lost || disposed) return;
      state = st; watchSpeed(dt);
      const clock = st.tick + alpha;
      // Spielzeit seit dem letzten Bild: steht bei Pause, läuft bei 2x doppelt
      const sim = lastClock < 0 ? 0 : Math.min(Math.max((clock - lastClock) * TICK, 0), 0.25);
      lastClock = clock; time += sim; sh.uTime.value = (sh.uTime.value + dt) % 3600;
      const sz = st.mission?.szene, schnitt = sz ? sz.schnitt : -1;
      fow.update(st.fog, st.tick, dt, sz ? { x: camera.x / map.size, z: camera.z / map.size, r: 70 / map.size, hart: schnitt !== letzter } : null); letzter = schnitt; beleuchten(st, dt);

      let ox = 0, oy = 0, oz = 0;
      if (fx.shake > 0.004 && !calm?.matches) { const t = sh.uTime.value; ox = Math.sin(t * 71) * fx.shake * 0.5; oy = Math.sin(t * 93 + 1) * fx.shake * 0.45; oz = Math.cos(t * 64) * fx.shake * 0.4; }
      placeCamera(ox, oy, oz); footprint(); aimSun(); ground.cull(vx0, vx1, vz0, vz1); feld.steht(ground.koerper, ground.koerperN, ground.stand);
      fx.cx = camera.x; fx.cz = camera.z; fx.cd = camera.dist; fx.rechts.setFromMatrixColumn(cam3.matrixWorld, 0); fx.hoch.setFromMatrixColumn(cam3.matrixWorld, 1);

      fx.update(sim, army.parts.geschoss, army.parts.rakete, army.parts.truemmer, army.tints);
      // Auf dem Handy bei weitem Zoom wachsen Soldaten leicht, sonst sind die Waffen kaum zwei Pixel breit
      army.mann = MANN * (1 + 0.4 * Math.min(Math.max((camera.dist * 620) / (cssH * 45) - 0.75, 0), 1));
      army.strich = Math.min(Math.max((camera.dist * 600) / (cssH * 40), 0.8), 1.7);
      const meter = (cssH * gl.getPixelRatio()) / (2 * Math.tan((cam3.fov * rad) / 2) * camera.dist); // Pixel je Meter
      army.fein(STUFEN[stufe]!.fein / meter);
      zonen.draw(st, sim, time, vx0, vx1, vz0, vz1);
      stadt.draw(st, dt, time, vx0, vx1, vz0, vz1); punkte.draw(st, sim, time, vx0, vx1, vz0, vz1);
      zuege.draw(st, alpha, sim, time, wetter.licht.lampen, vx0, vx1, vz0, vz1);
      viadukt.draw(st, sim, vx0, vx1, vz0, vz1); eis.draw(st, sim);
      army.bedarf = wetter.licht.lampen; army.draw(st, view, alpha, sim, dt, time, vx0, vx1, vz0, vz1);
      // Bei wenig Licht fällt der Schein der Fenster auf den Boden
      if (sh.uFenster.value > 0.3) { const aus = [stromlos(st, 0), stromlos(st, 1)]; for (const b of st.entities.values()) if (b.isBuilding && !b.jammed && (b.kind === 'haus' || !aus[b.side]) && b.progress >= 1 && b.kind !== 'turm' && b.kind !== 'minen' && b.kind !== 'bunker' && b.x > vx0 - 6 && b.x < vx1 + 6 && b.z > vz0 - 6 && b.z < vz1 + 6 && seen(b.x, b.z)) { const w = dirAngle(b.dir), v = b.radius + 2; feld.punkt(b.x + Math.sin(w) * v, heightAt(map, b.x, b.z) + 1.7, b.z + Math.cos(w) * v, 6 + b.radius * 1.6, 1, 0.42, 0.11, 0.36 * sh.uFenster.value); } }
      if (wetter.licht.lampen > 0.02 || st.mission?.licht) scheinwerfer(st, alpha);
      if (st.ladungen.length) ladungen(st);
      dec.flush(dt); wetter.draw(camera, cam3, cssW, cssH);
      if (shadowR !== schattenR || bild++ % STUFEN[stufe]!.jedes === 0) { gl.shadowMap.needsUpdate = true; schattenR = shadowR; }
      gl.info.reset(); feld.male(gl, vx0, vx1, vz0, vz1);
      gl.setRenderTarget(nach.ziel); gl.render(scene, cam3); nach.zeige();
      if (bars.mesh.visible) { const a = gl.autoClear; gl.autoClear = false; gl.render(anzeige, cam3); gl.autoClear = a; }
    },

    stimmung(name) { fest = { ...fest, tageszeit: name }; wetter.sofort(); },
    umwelt(u) { fest = u; wetter.sofort(); },

    handleEvents(events: GameEvent[], st) {
      state = st;
      for (const e of events) {
        switch (e.type) {
          case 'shot': { const u = st.entities.get(e.from), a = seen(e.x, e.z) && !(u?.side === gegner && u.hidden); if (a || seen(e.tx, e.tz)) army.shotFrom(e.from, e.kind, e.x, e.z, e.tx, e.tz, st, a, liftOf(st.entities.get(e.to) ?? {}), e.to < 0 || hart(st.entities.get(e.to)?.kind)); break; }
          case 'hit': { const a = seen(e.x, e.z); if (!zonen.einschlag(st, e.x, e.z, e.splash, a)) fx.hit(e.x, e.z, e.splash, a); break; }
          case 'power': zonen.power(e, st, seen(e.x, e.z)); break;
          case 'drone': zonen.drone(e, st); break;
          case 'collapse': zonen.einbruch(e.x, e.z, e.r); break;
          case 'death': {
            if (!seen(e.x, e.z)) break;
            if (trupp(e.kind)) { army.wipe(e.id, e.kind, e.side); fx.dust(e.x, heightAt(map, e.x, e.z), e.z, 1.2); break; }
            if (isUnitKind(e.kind) && UNITS[e.kind].armor === 'luft') { // Volltreffer in der Luft, dann schlagen die Trümmer auf
              const h = army.hoch(e.id, e.x, e.z, st);
              const klein = e.kind === 'drohne' || e.kind === 'kundschafter';
              fx.explode(e.x, e.z, klein ? 0.8 : 1.5, h); fx.debris(e.x, heightAt(map, e.x, e.z) + h + 1, e.z, klein ? 6 : 14, army.farbVon(e.id, e.side), klein ? 0.8 : 1.3);
              for (let i = 0; i < 6; i++) fx.smoke(e.x, heightAt(map, e.x, e.z) + (h * i) / 6, e.z, 1.4, 0.9);
              if (h > 2) fx.later(e.x, e.z, 0.55, 1.2, e.side);
              break;
            }
            const big = e.kind in DEATH ? DEATH[e.kind]! : 1.2, y = heightAt(map, e.x, e.z) + 1;
            fx.explode(e.x, e.z, big); fx.debris(e.x, y, e.z, big > 2 ? 14 : 7, army.farbVon(e.id, e.side), big > 2 ? 1.8 : 1);
            if (big > 2) for (let i = 1; i < 7; i++) fx.later(e.x + (Math.random() - 0.5) * big * 2.4, e.z + (Math.random() - 0.5) * big * 2.4, i * 0.13, 1 + Math.random() * 0.9, e.side);
            break;
          }
          case 'built': {
            const b = st.entities.get(e.id); if (!b || !seen(b.x, b.z)) break;
            for (let i = 0; i < 14; i++) { const a = i * 0.449; fx.dust(b.x + Math.sin(a) * b.radius * 1.2, heightAt(map, b.x, b.z), b.z + Math.cos(a) * b.radius * 1.2, 2.4); }
            dec.timed(SHAPE.wave, b.x, b.z, b.radius, b.radius * 2.3, 0.8, 1, 0.9, 0.7, 0.7);
            break;
          }
          case 'entgleist': zuege.entgleist(e.x, e.z); break;
          case 'eisbruch': eis.bruch(e.x, e.z); break;
          case 'absprung': army.absprung(e.ids); break;
          case 'trained': {
            const u = st.entities.get(e.id); if (!u || !seen(u.x, u.z)) break;
            const c = army.farbe[e.side]!; dec.timed(SHAPE.wave, u.x, u.z, 0.6, 3.2, 0.7, c[0]! * 1.3, c[1]! * 1.3, c[2]! * 1.3, 0.8);
            break;
          }
          case 'deposit': {
            if (!seen(e.x, e.z)) break;
            const y = heightAt(map, e.x, e.z) + 2.2;
            for (let i = 0; i < 9; i++) { const a = i * 0.7; fx.part(e.x + Math.sin(a) * 1.4, y, e.z + Math.cos(a) * 1.4, 0, 2 + (i % 3), 0, 0.8, 0.2, 0.05, 1, 0.94, 1, 0.8, 0.5, -3); }
            break;
          }
          case 'salvage': {
            if (!seen(e.x, e.z)) break;
            const y = heightAt(map, e.x, e.z) + 0.8;
            for (let i = 0; i < 3; i++) fx.schneiden(e.x + (Math.random() - 0.5) * 2, y, e.z + (Math.random() - 0.5) * 2);
            fx.gewinn(e.x, y, e.z, 7); dec.timed(SHAPE.wave, e.x, e.z, 0.6, 3, 0.7, 1, 0.8, 0.45, 0.6);
            break;
          }
          case 'gekapert': { const c = army.farbe[e.side]!; if (seen(e.x, e.z)) { dec.timed(SHAPE.wave, e.x, e.z, 1, 6, 0.9, c[0]! * 1.4, c[1]! * 1.4, c[2]! * 1.4, 0.9); for (let i = 0; i < 6; i++) fx.dust(e.x + Math.sin(i) * 1.4, heightAt(map, e.x, e.z), e.z + Math.cos(i) * 1.4, 1.2); } break; }
          case 'lahm': {
            if (!seen(e.x, e.z)) break;
            const y = heightAt(map, e.x, e.z) + 0.9;
            for (let i = 0; i < 4; i++) fx.zisch(e.x + (Math.random() - 0.5) * 1.4, y + Math.random() * 0.6, e.z + (Math.random() - 0.5) * 1.4);
            fx.smoke(e.x, y + 0.4, e.z, 0.8, 0.8); dec.timed(SHAPE.wave, e.x, e.z, 0.4, 3.4, 0.6, 0.55, 0.85, 1.3, 0.9);
            break;
          }
          case 'raub': if (seen(e.x, e.z)) { fx.gewinn(e.x, heightAt(map, e.x, e.z) + 1.4, e.z, 9); dec.timed(SHAPE.wave, e.x, e.z, 1, 6, 0.9, 0.85, 0.5, 1.2, 0.8); } break;
          case 'geraeumt': {
            if (!seen(e.x, e.z)) break;
            const y = heightAt(map, e.x, e.z);
            for (let i = 0; i < 12; i++) { const a = i * 0.5236; fx.smoke(e.x + Math.sin(a) * 1.8, y + 1 + (i % 3) * 0.9, e.z + Math.cos(a) * 1.8, 1.5, 0.9); }
            break;
          }
          case 'ruine': {
            if (!seen(e.x, e.z)) break;
            const y = heightAt(map, e.x, e.z);
            fx.explode(e.x, e.z, 1.6); fx.debris(e.x, y + 2.5, e.z, 18, 2, 0.6);
            for (let i = 0; i < 22; i++) { const a = i * 0.2856, r = 2.2 + (i % 3) * 0.7; fx.dust(e.x + Math.sin(a) * r, y + (i % 4) * 0.5, e.z + Math.cos(a) * r, 3.2); }
            for (let i = 1; i < 5; i++) fx.later(e.x + (Math.random() - 0.5) * 4, e.z + (Math.random() - 0.5) * 4, 0.25 + i * 0.22, 0.7 + Math.random() * 0.5, 2);
            break;
          }
          case 'captured': { const c = army.farbe[e.side]!; if (seen(e.x, e.z)) dec.timed(SHAPE.wave, e.x, e.z, 2, 11, 1.1, c[0]! * 1.3, c[1]! * 1.3, c[2]! * 1.3, 0.8); break; }
          case 'repair': {
            if (!seen(e.tx, e.tz)) break;
            const t = st.entities.get(e.to), d = Math.hypot(e.tx - e.x, e.tz - e.z) || 1, r = t ? t.radius * 0.75 : 1, mann = !!t && trupp(t.kind);
            const j = mann ? 0 : (Math.random() - 0.5) * r * 1.4, rx = e.tx - ((e.tx - e.x) / d) * r + ((e.tz - e.z) / d) * j, rz = e.tz - ((e.tz - e.z) / d) * r - ((e.tx - e.x) / d) * j;
            fx.repair(rx, heightAt(map, rx, rz) + (mann ? 0.9 : 0.8 + Math.random() * 0.8), rz, mann);
            break;
          }
          default:
        }
      }
    },

    ping(at, color) {
      const [r, g, b] = color === 'move' ? [0.45, 1, 0.82] : color === 'attack' ? [1, 0.2, 0.1] : color === 'repair' ? [1, 0.8, 0.25] : [0.75, 0.6, 1];
      dec.timed(SHAPE.ping, at.x, at.z, 2.3, 0.9, 0.7, r!, g!, b!, 1);
      dec.timed(SHAPE.wave, at.x, at.z, 0.4, 2.8, 0.5, r!, g!, b!, 0.6);
    },

    screenToGround(sx, sy): Vec2 | null {
      const r = canvas.getBoundingClientRect(); left = r.left; top = r.top;
      V.set(((sx - left) / r.width) * 2 - 1, 1 - ((sy - top) / r.height) * 2, 0.5).unproject(cam3);
      O.setFromMatrixPosition(cam3.matrixWorld); V.sub(O).normalize();
      if (V.y > -0.02) return null;
      let a = Math.max((14 - O.y) / V.y, 0), b = a;
      const end = (-9 - O.y) / V.y;
      while (b < end && O.y + V.y * b > heightAt(map, O.x + V.x * b, O.z + V.z * b)) { a = b; b += 0.6; }
      if (b >= end) return null;
      for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (O.y + V.y * m > heightAt(map, O.x + V.x * m, O.z + V.z * m)) a = m; else b = m; }
      const x = O.x + V.x * b, z = O.z + V.z * b;
      return x < 0 || z < 0 || x > map.size || z > map.size ? null : { x, z };
    },
    worldToScreen(x, y, z) {
      V.set(x, y, z).applyMatrix4(cam3.matrixWorldInverse);
      const front = V.z < -cam3.near;
      V.applyMatrix4(cam3.projectionMatrix);
      return { x: left + (V.x * 0.5 + 0.5) * cssW, y: top + (0.5 - V.y * 0.5) * cssH, visible: front && Math.abs(V.x) <= 1.05 && Math.abs(V.y) <= 1.05 };
    },
    stats: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, quality, stufe, fps: takt.fps, laedt: army.offen + +baustoffe.laedt }),

    dispose() {
      if (disposed) return;
      disposed = true;
      canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onBack);
      nach.dispose(); feld.dispose(); baustoffe.dispose(); viadukt.dispose(); eis.dispose(); zuege.dispose(); stadt.dispose(); punkte.dispose(); wetter.dispose(); army.dispose(); ground.dispose(); dec.dispose(); bars.dispose(); fx.dispose(); mat.dispose(); soldat.dispose(); noise.dispose(); fow.tex.dispose();
      sun.shadow.dispose(); sun.dispose(); scene.clear(); gl.dispose(); gl.forceContextLoss();
    },
  };
}

/** mittlere Farbe des Bodens je Landschaft, linear */
const GRUND: Record<MapKind, [number, number, number]> = { paesse: [0.5, 0.36, 0.24], pfanne: [0.56, 0.49, 0.4], schlucht: [0.52, 0.28, 0.16], oase: [0.56, 0.42, 0.27], hochgebirge: [0.27, 0.28, 0.27], revier: [0.2, 0.17, 0.15], stadt: [0.26, 0.27, 0.15] };

const DEATH: Partial<Record<string, number>> = { laster: 1.4, lkw: 1.4, spaeher: 0.95, panzer: 1.6, haubitze: 1.5, bastion: 2.4, kommando: 3.4, kraftwerk: 2.3, salzwerk: 2.8, kaserne: 2.3, fabrik: 2.9, turm: 2.1, flakturm: 2.1, attrappe: 1.2, lage: 2.4, flugplatz: 3.2, moerser: 1.25, geleit: 1.3, stoerer: 1.4, bauwagen: 1.5, werkstatt: 1.4, jaeger: 1.5, sprenger: 2.4, bunker: 2.2, minen: 0.8, stollen: 2.3, mast: 2, blockwerk: 3.4, grubenkopf: 3.4, schwarmhof: 3.4,
  rollbunker: 1.8, habicht: 2, lanze: 2.6, zwilling: 1.9, maulwurf: 1.7, flicken: 1.4, hornisse: 0.8, rausch: 1.4,
  zoll: 2.4, tiefschacht: 2.8, kontor: 2.5, krad: 0.8,
  hubplatz: 2.6, geschuetz: 3.1, schmiede: 3.3, belagerer: 2, werfer: 2.1, bohrer: 2.1, flakburg: 1.9, schlacke: 2 };
