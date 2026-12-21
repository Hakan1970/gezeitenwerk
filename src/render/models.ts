import type * as THREE from 'three';
import { CircleGeometry, CylinderGeometry as THREE_Cyl } from 'three';
import type { BuildingKind } from '../shared/types';
import { Geo, ball, box, cyl, lathe, torus, rng, type Mat } from './geo';

/* Alle Modelle blicken nach +z, Einheit Meter, y=0 ist der Boden. */
const CREAM: Mat = { c: '#ead9b6', metal: 0.18 };
const CREAMF: Mat = { ...CREAM, flat: true };
const CREAM2: Mat = { c: '#bfa67c', metal: 0.15 };
const TEAM: Mat = { c: '#ffffff', team: 1, metal: 0.3 };
const TEAMF: Mat = { ...TEAM, flat: true };
const TEAMD: Mat = { c: '#8f8f8f', team: 1, metal: 0.3 };
const BRASS: Mat = { c: '#c98f35', metal: 0.95 };
const DARK: Mat = { c: '#343a44', metal: 0.4 };
const STEEL: Mat = { c: '#6c7480', metal: 0.6 };
const TAR: Mat = { c: '#1d2026', metal: 0.12 };
const LAMP: Mat = { c: '#ffb648', glow: 1, metal: 0 };
const EYE: Mat = { c: '#ffc860', glow: 1, metal: 0 };
const SALT: Mat = { c: '#a98be8', glow: 0.7, metal: 0.5, flat: true };
const SALTD: Mat = { c: '#7d55d8', glow: 0.8, metal: 0.5, flat: true };
const CONC: Mat = { c: '#8d8073', metal: 0.05 };
const WOOD: Mat = { c: '#7a5238', metal: 0.05 };

const PI = Math.PI;

/** Bauteile; jedes wird zu genau einem InstancedMesh. */
export function buildParts(): Record<PartName, THREE.BufferGeometry> {
  const r: Partial<Record<PartName, THREE.BufferGeometry>> = {};

  // ---- Sammler: runder Bauch, Schaufel vorn, offener Salztrichter hinten
  {
    const g = new Geo();
    g.add(box(1.5, 0.45, 2.3, 0.14), DARK, 0, 0.62, 0);
    g.add(ball(1.05, 14, 8), CREAM, 0, 1.18, 0.05, 0, 0, 0, 1.02, 0.72, 1.18);
    g.add(torus(1.06, 0.1, 16, PI * 2, 4), BRASS, 0, 1.18, 0.05, PI / 2, 0, 0, 1.02, 1.18, 1);
    // Trichter
    g.add(lathe([[0.55, 0], [1.02, 0.55], [1.12, 0.62], [1.02, 0.66], [0.9, 0.52], [0.4, 0.14], [0, 0.1]], 8), TEAMF, 0, 1.42, -0.5, 0, PI / 8, 0, 1, 1.15, 1);
    g.add(cyl(0.9, 0.9, 0.06, 8), TAR, 0, 1.95, -0.5, 0, PI / 8);
    // Kanzel
    g.add(ball(0.52, 12, 8), TEAM, 0, 1.72, 0.78, 0, 0, 0, 1.15, 0.8, 0.9);
    g.add(ball(0.42, 10, 6), EYE, 0, 1.7, 0.98, 0, 0, 0, 1.15, 0.6, 0.75);
    g.add(box(0.95, 0.12, 0.35, 0.04), CREAM, 0, 2.03, 1.0, 0.2);
    g.add(cyl(0.09, 0.12, 0.8, 6), BRASS, 0.82, 1.95, 0.25);
    g.add(cyl(0.15, 0.1, 0.16, 6), DARK, 0.82, 2.4, 0.25);
    for (const s of [-1, 1]) g.add(box(0.3, 0.34, 2.2, 0.1), TEAM, s * 1.02, 1.12, 0);
    r.laster = g.build();

    const w = new Geo();
    w.add(cyl(0.52, 0.52, 0.4, 12), TAR, 0, 0, 0, 0, 0, PI / 2);
    w.add(cyl(0.27, 0.27, 0.46, 6), BRASS, 0, 0, 0, 0, 0, PI / 2);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2; w.add(box(0.42, 0.12, 0.16, 0), TAR, 0, Math.cos(a) * 0.54, Math.sin(a) * 0.54, a); }
    r.rad = w.build(0);

    const s = new Geo();
    for (const x of [-0.72, 0.72]) s.beam(DARK, x, 0, 0, x, -0.2, 0.75, 0.1);
    s.add(box(2.3, 0.62, 0.16, 0.05), TEAMF, 0, -0.18, 0.78, -0.25);
    s.add(box(2.3, 0.14, 0.62, 0.05), STEEL, 0, -0.46, 1.08, 0.08);
    for (const x of [-1.12, 1.12]) s.add(box(0.12, 0.6, 0.66, 0.04), BRASS, x, -0.2, 1.02);
    for (let i = -2; i <= 2; i++) s.add(cyl(0, 0.1, 0.34, 4), STEEL, i * 0.46, -0.44, 1.5, PI / 2);
    r.schaufel = s.build(0.1);
  }

  // ---- Salzhaufen als Ladung (Grundradius 1)
  {
    const g = new Geo(), rnd = rng(5);
    g.add(cyl(0.15, 1, 0.75, 7), SALT, 0, 0.36, 0);
    for (let i = 0; i < 6; i++) { const a = i * 1.05, d = 0.35 + rnd() * 0.3; g.add(cyl(0, 0.24, 0.7, 5), i % 2 ? SALTD : SALT, Math.cos(a) * d, 0.55 - d * 0.35, Math.sin(a) * d, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); }
    g.add(cyl(0, 0.26, 0.8, 5), SALT, 0, 0.85, 0);
    r.ladung = g.build(0);
  }

  // ---- Beinsegmente, Länge 1 von y=0 nach y=1, Dicke 1
  {
    const u = new Geo();
    u.add(box(1, 1.04, 1.1, 0, 0.8), TEAM, 0, 0.5, 0);
    u.add(cyl(0.62, 0.62, 1.16, 7), BRASS, 0, 0.98, 0, 0, 0, PI / 2, 0.34, 1, 1);
    r.oberbein = u.build(0);
    const l = new Geo();
    l.add(box(0.42, 0.98, 0.5, 0, 1.7), DARK, 0, 0.5, 0, PI, 0, 0);
    l.add(box(0.95, 0.1, 1.05, 0, 0.7), STEEL, 0, 0.965, 0, PI);
    r.unterbein = l.build(0);
  }

  // ---- Strandläufer: Tropfenrumpf, ein Auge, Heckfinne, Zwillingslauf
  {
    const g = new Geo();
    g.add(ball(0.62, 10, 7), CREAM, 0, 0, 0.05, 0, 0, 0, 0.92, 0.78, 1.25);
    g.add(ball(0.66, 12, 4, PI / 2), TEAM, 0, 0.06, -0.02, 0, 0, 0, 0.96, 0.9, 1.3);
    g.add(torus(0.6, 0.06, 14, PI * 2, 4), BRASS, 0, 0.03, 0.03, PI / 2, 0, 0, 0.98, 1.3, 1);
    g.add(box(0.12, 0.85, 0.7, 0.05, 0.8, 0.45), TEAMF, 0, 0.72, -0.7, -0.55);
    g.add(cyl(0.27, 0.3, 0.2, 10), BRASS, 0, 0.12, 0.76, PI / 2);
    g.add(ball(0.23, 10, 6), EYE, 0, 0.12, 0.86);
    g.add(box(0.5, 0.24, 0.5, 0.08), DARK, 0, -0.45, 0);
    for (const s of [-1, 1]) {
      g.add(box(0.2, 0.26, 0.6, 0.06), DARK, s * 0.68, -0.02, 0.22);
      g.beam(STEEL, s * 0.68, -0.02, 0.4, s * 0.68, -0.02, 1.25, 0.075);
      g.add(cyl(0.11, 0.11, 0.16, 6), BRASS, s * 0.68, -0.02, 1.22, PI / 2);
    }
    r.spaeher = g.build(0.2);
  }

  // ---- Panzerkrabbe: breiter flacher Panzer, Scheren, Kanonenturm
  {
    const g = new Geo();
    g.add(box(2.9, 0.62, 2.1, 0.22, 0.92), DARK, 0, -0.18, 0);
    g.add(box(3.3, 0.55, 2.4, 0.24, 0.74, 0.7), TEAMF, 0, 0.32, -0.02);
    g.add(box(3.4, 0.2, 2.5, 0.09), CREAMF, 0, 0.06, 0);
    g.add(box(0.5, 0.34, 1.75, 0.12, 0.7), CREAMF, 0, 0.62, -0.05);
    for (const s of [-1, 1]) {
      g.add(box(0.36, 0.3, 1.5, 0.1, 0.7), TEAMD, s * 1.02, 0.58, -0.1, 0, 0, -s * 0.2);
      g.add(ball(0.17, 6, 4), EYE, s * 0.48, 0.2, 1.26);
      // Scheren
      g.beam(DARK, s * 1.15, -0.1, 0.9, s * 1.45, -0.2, 1.6, 0.2, 0.17);
      g.add(box(0.5, 0.42, 0.8, 0.14, 0.85), TEAMF, s * 1.42, -0.18, 1.85, 0, -s * 0.25);
      g.add(box(0.2, 0.3, 0.75, 0, 0.6), CREAMF, s * 1.5, -0.18, 2.42, 0, -s * 0.5);
      g.add(box(0.16, 0.26, 0.6, 0, 0.6), CREAMF, s * 1.1, -0.18, 2.34, 0, s * 0.18);
      g.add(cyl(0.12, 0.15, 0.55, 6), BRASS, s * 0.75, 0.62, -1.05, -0.5);
    }
    r.panzer = g.build(0.2);

    const t = new Geo();
    t.add(cyl(0.72, 0.86, 0.3, 10), BRASS, 0, 0.08, 0);
    t.add(box(1.35, 0.7, 1.45, 0.2, 0.78), CREAMF, 0, 0.52, -0.08);
    t.add(box(1.0, 0.16, 0.9, 0.06), TEAMF, 0, 0.9, -0.15);
    t.beam(DARK, 0, 0.55, 0.4, 0, 0.6, 2.0, 0.27, 0.22, 10);
    t.add(cyl(0.34, 0.3, 0.42, 10), BRASS, 0, 0.6, 2.05, PI / 2);
    t.add(cyl(0.2, 0.2, 0.06, 10), TAR, 0, 0.6, 2.27, PI / 2);
    t.add(cyl(0.38, 0.38, 0.3, 10), STEEL, 0, 0.56, 0.72, PI / 2);
    r.krabbenturm = t.build(0.1);
  }

  // ---- Reiher: kleiner Rumpf auf Stelzen, sehr langes Rohr, Federkamm
  {
    const g = new Geo();
    g.add(box(1.0, 0.8, 1.7, 0.24, 0.8), CREAMF, 0, 0.05, -0.1);
    g.add(box(1.15, 0.3, 1.3, 0.12, 0.75), TEAMF, 0, 0.5, -0.2);
    g.add(cyl(0.24, 0.24, 1.6, 8), BRASS, 0, -0.32, 0, 0, 0, PI / 2);
    for (const s of [-1, 1]) {
      g.add(cyl(0.36, 0.36, 0.22, 10), TEAM, s * 0.78, -0.32, 0, 0, 0, PI / 2);
      g.add(box(0.1, 0.6, 1.5, 0.04, 1, 0.5), TEAMF, s * 0.5, 0.4, -1.15, -1.05, s * 0.28, 0);
    }
    g.add(box(0.12, 0.7, 1.7, 0.04, 1, 0.5), TEAMF, 0, 0.62, -1.2, -0.95);
    g.add(ball(0.24, 10, 6), EYE, 0, 0.0, 0.78, 0, 0, 0, 1.5, 0.75, 0.8);
    r.haubitze = g.build(0.15);

    const k = new Geo();
    k.add(cyl(0.4, 0.46, 0.3, 8), DARK, 0, 0, 0);
    k.add(box(0.55, 0.55, 1.5, 0.14, 0.85), CREAMF, 0, 0.42, -0.25, -0.22);
    k.beam(DARK, 0, 0.5, 0.3, 0, 1.55, 4.4, 0.19, 0.13, 8);
    k.beam(TEAM, 0, 0.62, 0.7, 0, 1.0, 2.2, 0.26, 0.22, 8);
    k.add(cyl(0.24, 0.22, 0.5, 8), BRASS, 0, 1.56, 4.42, PI / 2 - 0.25);
    k.add(box(0.8, 0.62, 0.62, 0.14), TEAMF, 0, 0.22, -1.15, -0.22);
    k.beam(BRASS, 0.24, 0.2, -0.6, 0.24, 0.75, 1.2, 0.07);
    r.reiherrohr = k.build(0);
  }

  // ---- Leuchtfeuer
  {
    const g = new Geo();
    g.add(cyl(3.9, 4.3, 2.6, 8), { ...CONC, flat: true }, 0, -0.7, 0, 0, PI / 8);
    g.add(cyl(3.55, 3.75, 0.35, 8), CREAMF, 0, 0.75, 0, 0, PI / 8);
    g.add(cyl(3.62, 3.62, 0.12, 8), { ...BRASS, flat: true }, 0, 0.62, 0, 0, PI / 8);
    // Turm mit Farbbändern
    g.add(cyl(1.75, 2.25, 2.4, 12), CREAM, 0, 2.05, 0);
    g.add(cyl(1.45, 1.78, 1.9, 12), TEAM, 0, 4.15, 0);
    g.add(cyl(1.22, 1.45, 1.6, 12), CREAM, 0, 5.85, 0);
    g.add(cyl(1.85, 1.3, 0.5, 12), TEAM, 0, 6.85, 0);
    g.add(torus(1.82, 0.08, 20), BRASS, 0, 7.6, 0, PI / 2);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * PI * 2; g.beam(BRASS, Math.cos(a) * 1.8, 7.05, Math.sin(a) * 1.8, Math.cos(a) * 1.82, 7.6, Math.sin(a) * 1.82, 0.045, 0.045, 4); }
    g.add(cyl(0.85, 0.85, 1.35, 8), LAMP, 0, 7.75, 0);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + PI / 4; g.beam(DARK, Math.cos(a) * 0.95, 7.0, Math.sin(a) * 0.95, Math.cos(a) * 0.95, 8.5, Math.sin(a) * 0.95, 0.08, 0.08, 4); }
    g.add(lathe([[1.35, 0], [1.3, 0.12], [0.85, 0.6], [0.3, 0.95], [0, 1.05]], 12), TEAM, 0, 8.4, 0);
    g.add(ball(0.2, 8, 6), BRASS, 0, 9.55, 0); g.beam(BRASS, 0, 9.5, 0, 0, 10.5, 0, 0.05, 0.02, 4);
    // Hallen links/rechts, Tor nach vorn
    g.add(box(2.6, 1.7, 2.3, 0.2, 0.9), CREAMF, 0, 1.7, 2.1);
    g.add(box(2.8, 0.35, 2.5, 0.14, 0.85), TEAMF, 0, 2.68, 2.1);
    g.add(box(1.7, 1.25, 0.12, 0.04), TAR, 0, 1.5, 3.24);
    for (let i = 0; i < 3; i++) g.add(box(1.7, 0.07, 0.08, 0.02), BRASS, 0, 1.15 + i * 0.36, 3.31);
    g.add(box(1.8, 0.2, 1.6, 0.08), STEEL, 0, 0.72, 3.9, 0.24);
    for (const s of [-1, 1]) {
      g.add(cyl(0.95, 0.95, 1.8, 12), TEAM, s * 2.55, 1.75, -0.2);
      g.add(ball(0.95, 12, 5, PI / 2), CREAM, s * 2.55, 2.65, -0.2, 0, 0, 0, 1, 0.6, 1);
      g.add(torus(0.97, 0.07, 14), BRASS, s * 2.55, 2.0, -0.2, PI / 2);
      g.beam(BRASS, s * 2.55, 2.6, -0.9, s * 1.3, 3.6, -0.6, 0.13);
      for (const y of [3.0, 4.2, 5.7]) g.add(box(0.3, 0.42, 0.12, 0.04), LAMP, s * 0.75, y, 1.72 - (y - 3) * 0.19);
      g.add(ball(0.16, 6, 4), LAMP, s * 1.15, 2.2, 3.35);
    }
    r.kommando = g.build(0.4);
  }

  // ---- Gezeitenmühle: Rad (Achse z) + Turm
  {
    const g = new Geo();
    g.add(box(4.0, 2.4, 3.8, 0.35, 0.94), { ...CONC, flat: true }, 0, -0.65, 0);
    g.add(box(2.0, 3.0, 1.7, 0.25, 0.72), CREAMF, 0, 2.0, -0.85);
    g.add(box(1.75, 0.5, 1.6, 0.16, 0.7), TEAMF, 0, 3.7, -0.85);
    g.add(cyl(0.4, 0.34, 1.7, 10), BRASS, 0, 3.1, 0.4, PI / 2 - 0.4);
    for (const s of [-1, 1]) {
      g.add(cyl(0.55, 0.62, 1.3, 10), TEAM, s * 1.5, 1.1, 0.2);
      g.add(ball(0.55, 10, 4, PI / 2), BRASS, s * 1.5, 1.75, 0.2, 0, 0, 0, 1, 0.6, 1);
      g.add(box(0.3, 0.35, 0.1, 0.03), LAMP, s * 0.6, 1.3, 0.12);
      
    }
    r.kraftwerk = g.build(0.35);

    const w = new Geo(); // Nabe im Ursprung, dreht um z
    w.add(cyl(0.5, 0.5, 0.7, 10), BRASS, 0, 0, 0, PI / 2);
    w.add(torus(1.55, 0.1, 18, PI * 2, 4), BRASS, 0, 0, 0); w.add(torus(2.62, 0.13, 24, PI * 2, 4), CREAM, 0, 0, 0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2, c = Math.cos(a), s = Math.sin(a);
      w.beam(DARK, c * 0.3, s * 0.3, 0, c * 2.6, s * 2.6, 0, 0.09, 0.07, 4);
      w.add(box(1.35, 0.72, 0.13, 0.05, 1), i % 2 ? CREAMF : TEAMF, c * 1.9 - s * 0.36, s * 1.9 + c * 0.36, 0.04, 0.4, 0, a);
    }
    r.muehlrad = w.build(0);
  }

  // ---- Salzwerk: Doppelkuppel, Förderband, Salzhalde
  {
    const g = new Geo();
    g.add(box(6.2, 2.4, 5.8, 0.4, 0.96), { ...CONC, flat: true }, 0, -0.7, 0);
    const dome = (x: number, z: number, rad: number, h: number) => {
      g.add(cyl(rad, rad * 1.05, h, 14), CREAM, x, 0.5 + h / 2, z);
      g.add(ball(rad * 1.02, 14, 6, PI / 2), TEAM, x, 0.5 + h, z, 0, 0, 0, 1, 0.82, 1);
      g.add(torus(rad * 1.03, 0.1, 18), BRASS, x, 0.5 + h, z, PI / 2);
      g.add(cyl(0.3, 0.42, 0.45, 8), BRASS, x, 0.5 + h + rad * 0.86, z);
    };
    dome(-1.3, -1.15, 1.6, 1.5); dome(1.55, -1.5, 1.15, 1.1);
    g.add(cyl(0.24, 0.34, 3.4, 8), CREAM2, 2.65, 2.0, -0.2); g.add(cyl(0.36, 0.28, 0.35, 8), TEAM, 2.65, 3.7, -0.2);
    // Halde und Einfassung
    g.add(cyl(0.25, 1.35, 1.25, 8), SALT, 1.25, 1.05, 1.35);
    for (let i = 0; i < 7; i++) { const a = i * 0.9; g.add(cyl(0, 0.3, 0.85, 5), i % 2 ? SALTD : SALT, 1.25 + Math.cos(a) * 0.75, 0.95, 1.35 + Math.sin(a) * 0.75, Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); }
    g.add(torus(1.5, 0.14, 8), { ...BRASS, flat: true }, 1.25, 0.6, 1.35, PI / 2);
    // Förderband
    g.beam(DARK, 0.7, 1.9, 1.0, -1.35, 3.1, -0.3, 0.14); g.beam(DARK, 1.05, 1.9, 1.35, -1.0, 3.1, 0.05, 0.14);
    g.beam(STEEL, -0.2, 2.35, 0.55, -0.2, 0.4, 0.55, 0.12);
    // Annahme vorn links
    g.add(box(2.3, 1.0, 1.7, 0.18, 0.9), CREAMF, -1.55, 0.95, 1.75);
    g.add(box(2.0, 0.2, 1.2, 0.06), TAR, -1.55, 1.42, 1.85);
    g.add(box(2.5, 0.22, 0.3, 0.08), TEAMF, -1.55, 1.52, 2.6);
    for (const s of [-1, 1]) g.add(ball(0.15, 6, 4), LAMP, -1.55 + s * 1.05, 1.72, 2.6);
    r.salzwerk = g.build(0.35);
  }

  // ---- Werft: offene Helling, Bogenspanten, Portalkran (eigenes Teil)
  {
    const g = new Geo();
    g.add(box(6.8, 2.4, 6.6, 0.4, 0.97), { ...CONC, flat: true }, 0, -0.75, 0);
    g.add(box(3.4, 0.12, 6.4, 0.04), DARK, 0, 0.5, 0.2);
    g.add(box(3.4, 0.16, 1.8, 0.05), STEEL, 0, 0.22, 3.75, 0.32);
    for (const s of [-1, 1]) {
      g.add(box(0.2, 0.18, 6.4, 0.05), BRASS, s * 0.8, 0.62, 0.2);
      g.add(box(1.0, 2.1, 5.9, 0.2, 0.8, 0.97), CREAMF, s * 2.55, 1.5, 0);
      g.add(box(1.15, 0.3, 6.1, 0.1), TEAMF, s * 2.5, 2.62, 0);
      for (let i = 0; i < 3; i++) g.add(box(0.14, 0.5, 0.75, 0.05), LAMP, s * 2.06, 1.55, -1.7 + i * 1.7);
      g.add(box(1.1, 1.5, 0.3, 0.1), TEAMF, s * 2.55, 1.35, 3.0);
    }
    // hintere Hallenhälfte mit Tonnendach
    for (let i = 0; i < 3; i++) g.add(torus(2.5, 0.16, 12, PI, 5), i === 0 ? CREAM : BRASS, 0, 2.6, -0.5 - i * 1.2, 0, 0, 0, 1, 0.75, 1);
    g.add(new THREE_Cyl(2.46, 2.46, 2.4, 12, 1, true, PI / 2, PI), TEAMF, 0, 2.6, -1.72, PI / 2, 0, PI, 1, 1, 0.75);
    g.add(box(4.6, 2.2, 0.25, 0.08, 0.9), CREAM2, 0, 1.6, -2.85);
    g.add(cyl(0.2, 0.28, 1.6, 8), DARK, 2.5, 3.4, -2.3); g.add(cyl(0.3, 0.24, 0.3, 8), BRASS, 2.5, 4.2, -2.3);
    r.fabrik = g.build(0.35);

    const k = new Geo(); // Portalkran, fährt auf z
    for (const s of [-1, 1]) {
      k.beam(BRASS, s * 2.5, 2.7, -0.45, s * 2.3, 5.1, 0, 0.15); k.beam(BRASS, s * 2.5, 2.7, 0.45, s * 2.3, 5.1, 0, 0.15);
      k.add(box(0.5, 0.3, 1.3, 0.08), DARK, s * 2.5, 2.85, 0);
    }
    k.add(box(5.6, 0.5, 0.55, 0.12), TEAMF, 0, 5.2, 0);
    k.add(box(0.8, 0.55, 0.8, 0.12), CREAMF, 0.5, 4.75, 0);
    k.beam(TAR, 0.5, 4.6, 0, 0.5, 2.7, 0, 0.05, 0.05, 4);
    k.add(torus(0.24, 0.09, 8, PI * 1.5), STEEL, 0.5, 2.45, 0);
    k.add(ball(0.17, 6, 4), LAMP, -2.6, 5.6, 0);
    r.kran = k.build(0);
  }

  // ---- Harpunenturm
  {
    const g = new Geo();
    g.add(cyl(2.1, 2.35, 2.4, 6), { ...CONC, flat: true }, 0, -0.65, 0);
    g.add(cyl(1.25, 1.75, 1.7, 6), CREAMF, 0, 1.35, 0);
    g.add(cyl(1.5, 1.4, 0.35, 6), TEAMF, 0, 2.25, 0);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + PI / 6; g.add(box(0.36, 0.95, 0.4, 0.1, 0.6), i % 2 ? BRASS : TEAMF, Math.sin(a) * 1.72, 0.9, Math.cos(a) * 1.72, -0.3, a, 0); }
    r.turm = g.build(0.4);

    const h = new Geo(); // Kopf, Ursprung auf dem Drehkranz
    h.add(cyl(0.95, 1.05, 0.3, 10), BRASS, 0, 0.12, 0);
    h.add(box(1.25, 0.95, 1.7, 0.24, 0.78), TEAMF, 0, 0.72, -0.25);
    h.add(box(0.7, 0.26, 0.85, 0.1), CREAMF, 0, 1.28, -0.35);
    h.beam(DARK, 0, 0.78, 0.4, 0, 0.78, 1.5, 0.2, 0.2, 8);
    h.beam(STEEL, 0, 0.78, 1.0, 0, 0.78, 2.5, 0.09);
    h.add(cyl(0, 0.26, 0.75, 4), { ...BRASS, flat: true }, 0, 0.78, 2.75, PI / 2);
    for (const s of [-1, 1]) {
      h.beam(BRASS, 0, 0.78, 1.15, s * 1.15, 0.85, 0.75, 0.15, 0.13); h.beam(BRASS, s * 1.15, 0.85, 0.75, s * 1.55, 0.9, 0.0, 0.13, 0.06);
      h.beam(TAR, s * 1.55, 0.9, 0.0, 0, 0.85, -0.2, 0.035, 0.035, 4);
      h.add(cyl(0.34, 0.34, 0.3, 10), DARK, s * 0.78, 0.62, -0.6, 0, 0, PI / 2);
    }
    h.add(ball(0.14, 6, 4), EYE, 0, 1.2, 0.35);
    r.turmkopf = h.build(0);
  }

  // ---- Gerüst (Einheitswürfel, Grundfläche -0.5..0.5, Höhe 0..1)
  {
    const g = new Geo();
    const e = 0.5, t = 0.012;
    for (const x of [-e, e]) for (const z of [-e, e]) g.beam(WOOD, x, -0.15, z, x, 1.05, z, t * 1.3, t * 1.3, 4);
    for (const y of [0.3, 0.62, 0.94]) {
      for (const s of [-e, e]) { g.beam(WOOD, -0.54, y, s, 0.54, y, s, t, t, 4); g.beam(WOOD, s, y, -0.54, s, y, 0.54, t, t, 4); }
    }
    for (const s of [-e, e]) { g.beam(BRASS, -e, 0, s, e, 0.62, s, t * 0.7, t * 0.7, 4); g.beam(BRASS, s, 0, e, s, 0.62, -e, t * 0.7, t * 0.7, 4); }
    g.add(box(1.06, 0.012, 0.1, 0.004), CREAM2, 0, 0.63, 0.5); g.add(box(0.1, 0.012, 1.06, 0.004), CREAM2, -0.5, 0.31, 0);
    r.geruest = g.build(0);
  }

  // ---- Salzkristalle
  {
    const g = new Geo(), rnd = rng(11);
    const K: [number, number, number, number, number][] = [[0, 0, 0.62, 2.9, 0.05], [0.75, 0.25, 0.42, 1.9, 0.35], [-0.7, 0.35, 0.46, 2.1, 0.32], [0.15, -0.75, 0.44, 2.2, 0.3], [-0.25, 0.95, 0.34, 1.35, 0.5], [1.15, -0.55, 0.3, 1.1, 0.6], [-1.15, -0.4, 0.32, 1.25, 0.55]];
    K.forEach(([x, z, w, h, lean], i) => {
      const a = Math.atan2(x, z), m = i % 3 === 1 ? SALTD : SALT;
      const rx = Math.cos(a) * lean, rz = -Math.sin(a) * lean, ry = rnd() * 3;
      const top = h * 0.5 - 0.2;
      g.add(cyl(w * 0.85, w * 0.72, h, 6), m, x + Math.sin(a) * lean * top * 0.6, top, z + Math.cos(a) * lean * top * 0.6, rx, ry, rz);
      const tip = h - 0.2 + w * 0.42;
      g.add(cyl(0.05, w * 0.85, w * 0.9, 6), m, x + Math.sin(a) * lean * tip * 0.78, tip * Math.cos(lean) + 0.02, z + Math.cos(a) * lean * tip * 0.78, rx, ry, rz);
    });
    for (let i = 0; i < 6; i++) { const a = i * 1.1, d = 1.5 + rnd() * 0.5; g.add(box(0.36, 0.3, 0.36, 0.09), i % 2 ? SALT : SALTD, Math.cos(a) * d, 0.05, Math.sin(a) * d, rnd(), rnd() * 3, 0); }
    r.salz = g.build(0.25);
  }

  // ---- Kleinteile
  { const g = new Geo(); g.add(box(0.5, 0.12, 0.36, 0), TEAMF); g.add(box(0.22, 0.24, 0.4, 0), DARK, 0.1, 0.05, 0); r.truemmer = g.build(0); }
  { const g = new Geo(); g.add(box(1, 1, 1, 0.3), { c: '#ffffff', team: 1, glow: 1, metal: 0 }); r.geschoss = g.build(0); }
  {
    const g = new Geo();
    g.beam(BRASS, 0, 0, -0.9, 0, 0, 0.9, 0.06, 0.05, 5); g.add(cyl(0, 0.2, 0.6, 4), STEEL, 0, 0, 1.1, PI / 2);
    r.harpune = g.build(0);
  }
  {
    const g = new Geo();
    g.beam(BRASS, 0, 0, 0, 0, 3.1, 0, 0.09, 0.06, 6); g.add(ball(0.15, 8, 6), BRASS, 0, 3.15, 0);
    g.add(cyl(0.45, 0.6, 0.22, 8), DARK, 0, 0.08, 0);
    g.add(box(1.45, 0.85, 0.07, 0.03), { ...TEAMF, glow: 0.12 }, 0.78, 2.6, 0); g.add(box(0.3, 0.85, 0.09, 0.03), CREAMF, 0.4, 2.6, 0);
    r.flagge = g.build(0);
  }
  return r as Record<PartName, THREE.BufferGeometry>;
}


export type PartName =
  | 'laster' | 'rad' | 'schaufel' | 'ladung' | 'oberbein' | 'unterbein' | 'spaeher' | 'panzer' | 'krabbenturm' | 'haubitze' | 'reiherrohr'
  | 'kommando' | 'kraftwerk' | 'muehlrad' | 'salzwerk' | 'fabrik' | 'kran' | 'turm' | 'turmkopf'
  | 'geruest' | 'salz' | 'truemmer' | 'geschoss' | 'harpune' | 'flagge';

/** Höhe und Grundfläche für Gerüst, Balken und Bauvorschau */
export const DIM: Record<BuildingKind, { h: number; w: number }> = {
  kommando: { h: 9.6, w: 7.6 }, kraftwerk: { h: 5.6, w: 4.4 }, salzwerk: { h: 4.4, w: 6.6 }, fabrik: { h: 5.6, w: 7 }, turm: { h: 3.8, w: 4.2 },
};
/** Zusatzteile der Gebäude in Ruhelage, für die Bauvorschau */
export const EXTRA: Partial<Record<BuildingKind, [PartName, number, number, number]>> = {
  kraftwerk: ['muehlrad', 0, 3.4, 1.2], fabrik: ['kran', 0, 0, 1.4], turm: ['turmkopf', 0, 2.45, 0],
};
/** kelp, coral, shell, ribs, pebbles, anchor, basalt */
export function buildProps(): Record<'kelp' | 'koralle' | 'muschel' | 'spanten' | 'kiesel' | 'basaltA' | 'basaltB' | 'basaltC', THREE.BufferGeometry> {
  const m = (c: string, flat = true): Mat => ({ c, flat, metal: 0 });
  const strip = (g: THREE.BufferGeometry) => { g.deleteAttribute('aMask'); return g; };
  const rnd = rng(21);

  const kelp = new Geo();
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + rnd() * 0.5, d = 0.15 + rnd() * 0.35, h = 1.0 + rnd() * 1.1, c = ['#7d7a2c', '#5f6b2c', '#8c6a28'][i % 3]!;
kelp.add(new THREE_Cyl(0.03, 0.15, h, 3, 2, true), m(c), Math.cos(a) * d, h / 2 - 0.05, Math.sin(a) * d, Math.sin(a) * 0.28, -a, -Math.cos(a) * 0.28, 1.2, 1, 0.45);
  }
  const coral = new Geo();
  const cc = ['#e8745a', '#d9566a', '#f0a07a'];
  const branch = (x: number, y: number, z: number, dx: number, dz: number, len: number, r: number, depth: number, c: string) => {
    const X = x + dx * len, Y = y + len * 0.85, Z = z + dz * len;
    coral.beam(m(c, false), x, y, z, X, Y, Z, r, r * 0.75, 4);
    if (depth > 0) for (let i = 0; i < 2; i++) branch(X, Y, Z, (rnd() - 0.5) * 1.5, (rnd() - 0.5) * 1.5, len * 0.7, r * 0.72, depth - 1, c);
    else coral.add(ball(r * 1.4, 4, 2), m(c, false), X, Y, Z);
  };
  for (let i = 0; i < 3; i++) { const a = i * 2.1; branch(Math.cos(a) * 0.25, -0.1, Math.sin(a) * 0.25, Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.5, 0.13, 2, cc[i]!); }

  const shell = new Geo(); // Spiralschnecke, halb eingesunken
  for (let i = 0; i < 6; i++) shell.add(cyl(0.34 - i * 0.055, 0.44 - i * 0.06, 0.24, 8), m(i % 2 ? '#e9c9a4' : '#c98568'), 0.1 * i - 0.1, 0.2 + i * 0.03, i * 0.2 - 0.4, PI / 2 - 0.1, 0.15, 0);
  shell.add(ball(0.34, 8, 5), m('#f3dfc4', false), -0.12, 0.2, -0.5);

  const ribs = new Geo(); // Schiffsgerippe
  ribs.beam(m('#4a3526'), 0, 0.1, -7, 0, 0.1, 7, 0.32, 0.32, 5);
  for (let i = 0; i < 8; i++) {
    const z = -6 + i * 1.7, s = Math.sin(((i + 1) / 9) * PI), rad = 1.5 + s * 1.7, br = i === 3 || i === 6;
    for (const side of [-1, 1]) {
      const arc = br && side > 0 ? 0.75 : 1.75 + rnd() * 0.25; let px = 0, py = 0;
      for (let k = 1; k <= 5; k++) {
        const a = (k / 5) * arc, x = Math.sin(a) * rad * side, y = (1 - Math.cos(a)) * rad * 0.95;
        ribs.beam(m(k % 2 ? '#5c4230' : '#6a4d38'), px, py, z, x, y, z, 0.24 - k * 0.022, 0.22 - k * 0.022, 5); px = x; py = y;
      }
    }
  }
  for (const s of [-1, 1]) ribs.beam(m('#76563c'), s * 2.2, 1.0, -4.4, s * 2.6, 1.05, 2.2, 0.14, 0.14, 4);

  const peb = new Geo();
  for (let i = 0; i < 5; i++) { const a = rnd() * 7, d = rnd() * 0.9, s = 0.08 + rnd() * 0.16; peb.add(ball(1, 5, 3), m(['#8c7a72', '#5f5a62', '#b39a84'][i % 3]!), Math.cos(a) * d, s * 0.15, Math.sin(a) * d, rnd() * 0.4, rnd() * 6, 0, s); }

  const basalt = (seed: number, tall: number) => {
    const g = new Geo(), q = rng(seed), hex: Mat[] = [m('#625e68'), m('#504d58'), m('#736c74')];
    for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) {
      const x = (u + v * 0.5) * 0.4, z = v * 0.347, d = Math.hypot(x, z);
      if (d > 0.95 || (d > 0.75 && q() < 0.3)) continue;
      const h = Math.max(0.16, (1.0 - d * 0.78) * tall * (0.65 + q() * 0.6)), lean = 0.1;
      const px = x + x * h * lean, pz = z + z * h * lean, rx = z * lean * 1.5, rz = -x * lean * 1.5, k = Math.floor(q() * 3);
      g.add(cyl(0.215, 0.24, h + 0.8, 6, true), hex[k]!, px, h / 2 - 0.4, pz, rx, 0, rz);
      g.add(new CircleGeometry(0.215, 6, PI / 2).rotateX(-PI / 2).translate(0, (h + 0.8) / 2, 0), q() < 0.5 ? m('#a8907c') : hex[k]!, px, h / 2 - 0.4, pz, rx, 0, rz);
    }
    for (let i = 0; i < 5; i++) { const a = q() * 7; g.add(box(0.42, 0.3, 0.34, 0), hex[i % 3]!, Math.cos(a) * 1.0, 0.05, Math.sin(a) * 1.0, q(), q() * 6, q()); }
    return strip(g.build(0.45));
  };
  return {
    kelp: strip(kelp.build(0.5)), koralle: strip(coral.build(0.4)), muschel: strip(shell.build(0.3)), spanten: strip(ribs.build(0.4)), kiesel: strip(peb.build(0.3)),
    basaltA: basalt(3, 1.5), basaltB: basalt(8, 1.0), basaltC: basalt(15, 2.0),
  };
}
