import type { GameMap, HouseSpot, MapKind, Rohstoff, Vec2 } from '../shared/types';
import { heightAt, tileIndex } from '../shared/terrain';
import { capsuleDist, flood, lineDist, makeNoise, R2, smooth, SMALL, TILE, uv, type SaltSpot, type World0 } from './kartenwerkzeug';
import { makeRng, type Rng } from './rng';

// Landschaften ohne Bahn: Oase, Hochgebirge, Bergbaurevier und Handelsstadt.
// Jeder Entwurf füllt ein Land mit Bausteinen, neueKarte baut daraus Höhen, Häuser, Wege und Salz und prüft das Ergebnis.
// Alles entsteht für die Hälfte von Basis 0 (u < 0) und wird durch die Kartenmitte gespiegelt.

type NeueArt = 'oase' | 'hochgebirge' | 'revier' | 'stadt';
/** grat = schroffer Kamm, tafel = Tafelberg mit Stufe, kegel = Halde, fels = runder Buckel */
type Form = 'grat' | 'tafel' | 'kegel' | 'fels';
/** h = Höhe am Anfang, h2 = am Ende */
interface Berg { ax: number; az: number; bx: number; bz: number; r: number; h: number; h2: number; form: Form }
/** Eingeebneter Teller; ohne h bleibt er auf der Höhe des Bodens in seiner Mitte */
interface Teller { x: number; z: number; r: number; w: number; h: number }
interface Kreis { x: number; z: number; r: number }
/** Achsparallele Straße; halb = halbe Breite, die frei von Häusern bleibt */
interface Strasse { a: Vec2; b: Vec2; halb: number }

const ART: Record<NeueArt, Rohstoff> = { oase: 'wasser', hochgebirge: 'kohle', revier: 'erz', stadt: 'fracht' };
/** Umkreis der Basen ohne Häuser */
const BASIS_FREI = 34;
/** Ab dieser Höhe über dem Boden gilt Fels als gesperrt */
const FELS = 1.5;

interface Land {
  rng: Rng; j: (a: number) => number; s: 1 | -1; big: boolean; K: number; N: number; SIZE: number;
  at: (u: number, v: number) => Vec2; mirror: (p: Vec2) => Vec2;
  start0: Vec2;
  punkte: GameMap['points']; seen: Kreis[]; berge: Berg[]; teller: Teller[];
  /** hier wächst kein Fels */
  frei: Kreis[];
  strassen: Strasse[];
  salz: { near: Vec2; mid: Vec2; outer: Vec2; flank: Vec2 | null };
  boden: (x: number, z: number, u: number, v: number) => number;
  /** Höhe der Basisfläche und wie bucklig der Boden ist */
  basisH: number; rauh: number;
}

// --- Bausteine ---

function paar(L: Land, a: Vec2, b: Vec2, r: number, h: number, h2: number, form: Form): void {
  const a2 = L.mirror(a), b2 = L.mirror(b);
  L.berge.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, r, h, h2, form }, { ax: a2.x, az: a2.z, bx: b2.x, bz: b2.z, r, h, h2, form });
}

/** Berge zufällig verteilen, aber nie auf freie Flächen und immer mit einer Lücke von mindestens luecke Metern */
function streu(L: Land, form: Form, anzahl: number, uv0: { u: [number, number]; v: [number, number] }, r: [number, number], lang: [number, number], h: [number, number], luecke: number): void {
  const { rng } = L, wert = ([a, b]: [number, number]): number => a + rng() * (b - a);
  for (let k = 0, da = 0; k < anzahl * 25 && da < anzahl; k++) {
    const c = L.at(wert(uv0.u), wert(uv0.v)), w = rng() * Math.PI, l = wert(lang) / 2, rr = wert(r);
    if (c.x < -4 || c.z < -4 || c.x > L.SIZE + 4 || c.z > L.SIZE + 4) continue;
    const a = { x: c.x - Math.cos(w) * l, z: c.z - Math.sin(w) * l }, b = { x: c.x + Math.cos(w) * l, z: c.z + Math.sin(w) * l };
    const neu = { ax: a.x, az: a.z, bx: b.x, bz: b.z };
    if (L.frei.some((f) => capsuleDist(neu, f.x, f.z) < f.r + rr)) continue;
    let ok = true;
    for (let i = 0; i <= 4 && ok; i++) {
      const x = a.x + ((b.x - a.x) * i) / 4, z = a.z + ((b.z - a.z) * i) / 4, m = L.mirror({ x, z });
      if (capsuleDist(neu, m.x, m.z) < rr * 2 + luecke) ok = false;
      for (const o of L.berge) if (capsuleDist(o, x, z) < o.r + rr + luecke) { ok = false; break; }
    }
    if (!ok) continue;
    const hh = wert(h);
    paar(L, a, b, rr, hh, hh, form); da++;
  }
}

function bergHoehe(c: Berg, x: number, z: number, rauh: number): number {
  const dx = c.bx - c.ax, dz = c.bz - c.az;
  const t = Math.min(Math.max(((x - c.ax) * dx + (z - c.az) * dz) / (dx * dx + dz * dz || 1), 0), 1);
  const d = Math.hypot(x - c.ax - dx * t, z - c.az - dz * t), h = c.h + (c.h2 - c.h) * t;
  if (d > c.r * 1.6) return 0;
  switch (c.form) {
    case 'grat': return h * Math.max(0, 1 - d / (c.r * 1.25)) * (1 + rauh * 0.55);
    case 'tafel': { const e = d * (1 + rauh * 0.22); return h * (0.62 * smooth((c.r - e) / 2.6 + 0.5) + 0.38 * smooth((c.r * 0.66 - e) / 2.2 + 0.5)); }
    case 'kegel': return h * Math.min(0.88, Math.max(0, 1 - d / (c.r * (1 + rauh * 0.08))) * 1.1);
    case 'fels': return h * smooth(1.25 - d / c.r) * (1 + rauh * 0.35);
  }
}

const frei = (L: Land, p: Vec2, r: number): void => { L.frei.push({ ...p, r }, { ...L.mirror(p), r }); };

// --- Entwürfe ---

/** Dünenwellen, dazwischen frei stehende Tafelberge; Teiche neben den Punkten */
function oase(L: Land): void {
  const { rng, j, s, K, big, at } = L;
  // die Mitte hat zwei Teiche, die übrigen Punkte je einen auf der neutralen Querachse
  const w = Math.PI / 4 + j(0.6), tr = 5.4 + rng() * 1.4, d = L.punkte[0]!.r + tr + 2.2;
  L.punkte.forEach((p, i) => {
    if (i === 0) for (const k of [1, -1]) L.seen.push({ x: p.x + Math.cos(w) * d * k, z: p.z + Math.sin(w) * d * k, r: tr });
    else { const q = Math.sign(p.x - L.SIZE / 2) * R2 * d; L.seen.push({ x: p.x + q, z: p.z + q, r: tr }); }
  });
  for (const t of L.seen) { L.teller.push({ ...t, r: t.r + 2.5, w: 7, h: 0.5 }); L.frei.push({ ...t, r: t.r + 11 }); }
  for (const p of L.punkte) { L.teller.push({ ...p, r: p.r + 1.5, w: 6, h: 0.5 }); L.frei.push({ ...p, r: p.r + (big ? 11 : 8) }); }
  // der Tafelberg auf der Hauptachse nimmt beiden Basen die Sicht aufeinander
  const u = -(big ? 48 : 27) + j(big ? 6 : 1.5), v = j(4), q = (big ? 9 : 6) + rng() * 3, dreh = j(4);
  paar(L, at(u - dreh, v - q), at(u + dreh, v + q), big ? 7 + rng() * 2 : 5.5 + rng(), 5.5 + rng() * 2, 5.5, 'tafel');
  if (big) { const v2 = s * (30 + j(5)); paar(L, at(-30 + j(4), v2), at(-24 + j(4), v2 + s * (8 + rng() * 5)), 5.5 + rng() * 2, 5, 6 + rng() * 2, 'tafel'); }
  // Bergzüge am Rand, einzelne Zeugenberge im Innern
  streu(L, 'tafel', big ? 5 : 3, { u: [-70 * K, 40 * K], v: [80 * K, 108 * K] }, [7, 11], [12, 26], [6, 9], 9);
  streu(L, 'tafel', big ? 5 : 3, { u: [-70 * K, 40 * K], v: [-108 * K, -80 * K] }, [7, 11], [12, 26], [6, 9], 9);
  streu(L, 'tafel', big ? 9 : 4, { u: [-85 * K, 0], v: [-80 * K, 80 * K] }, [4.5, 7], [2, 14], [4.5, 7.5], 13);
  // Dünen: Betrag des Sinus gibt scharfe Kämme und runde Täler; die Verwerfung ist ungerade, die Welle damit punktsymmetrisch
  const wind = rng() * Math.PI, lw = 19 + rng() * 7, n = makeNoise(rng, L.SIZE, Math.round(3 * K)), a = makeNoise(rng, L.SIZE, Math.round(4 * K));
  const kx = (Math.cos(wind) * Math.PI) / lw, kz = (Math.sin(wind) * Math.PI) / lw, c = L.SIZE / 2;
  L.boden = (x, z) => {
    const f = (x - c) * kx + (z - c) * kz + (n(x, z) - n(L.SIZE - x, L.SIZE - z)) * 1.1;
    return 0.5 + (1 - Math.abs(Math.sin(f))) * (1.5 + 0.7 * a(x, z));
  };
  L.basisH = 1.9; L.rauh = 0.22;
}

/** Hohe, gewundene Kämme mit Pässen; Ausläufer machen aus dem Tal eine Schlangenlinie, Rampen verbinden die Höhenstufen */
function hochgebirge(L: Land): void {
  const { rng, j, s, K, big, at } = L;
  for (const p of L.punkte) { L.teller.push({ ...p, r: p.r + 2, w: 9, h: 2.4 }); L.frei.push({ ...p, r: p.r + 4 }); }
  const RU = big ? 46 : 31, ph1 = rng() * 6.28, ph2 = rng() * 6.28, A = big ? 8 : 4;
  // auf der Hauptachse bleibt der Kamm vor dem Bauland stehen
  const kamm = (v: number): number => -RU + (A * Math.sin(v / (13 * K) + ph1) + A * 0.5 * Math.sin(v / (6.5 * K) + ph2)) * smooth(Math.abs(v) / 20 - 0.2) + (big ? 0 : 4 * (1 - smooth(Math.abs(v) / 26)));
  // drei Pässe (klein) oder vier (groß), nie genau auf der Hauptachse
  const weite = big ? 9.5 : 8.6;
  const paesse = big
    ? [-92 + j(8), -44 + j(8), s * (18 + rng() * 8), 62 + j(10)]
    : [-52 + j(7), s * (15 + rng() * 5), 52 + j(7)];
  paesse.sort((a, b) => a - b);
  const r = big ? 6.5 : 5.2;
  let von = -112 * K, h = 8 + rng() * 2;
  const stueck = (a: number, b: number): void => {
    if (b - a < 2) return;
    const n = Math.max(1, Math.round((b - a) / 9));
    for (let k = 0; k < n; k++) {
      const v0 = a + ((b - a) * k) / n, v1 = a + ((b - a) * (k + 1)) / n, h2 = 7 + rng() * 4;
      paar(L, at(kamm(v0), v0), at(kamm(v1), v1), r + rng() * 1.4, h, h2, 'grat'); h = h2;
    }
  };
  for (const p of [...paesse, 0]) {
    const ende = p === 0 ? 112 * K : p - weite - r * 0.6;
    stueck(von, ende); von = p + weite + r * 0.6;
    if (p !== 0) frei(L, at(kamm(p), p), weite + 1);
  }
  // Ausläufer ins Tal, zwischen den Pässen
  const mitten = [paesse[0]! - 24, ...paesse.slice(1).map((p, i) => (p + paesse[i]!) / 2), paesse[paesse.length - 1]! + 24];
  for (const m of mitten) {
    const v0 = m + j(4), u0 = kamm(v0), lang = (big ? 20 : 12) + rng() * (big ? 16 : 9), v1 = v0 + j(12);
    const a = at(u0, v0), b = at(u0 + lang, v1), rr = r * 0.85;
    const c = { ax: a.x, az: a.z, bx: b.x, bz: b.z };
    if (L.frei.some((f) => capsuleDist(c, f.x, f.z) < f.r + rr)) continue;
    paar(L, a, b, rr, 8 + rng() * 2, 5.5 + rng() * 2, 'grat');
  }
  // Seitenkämme hinter dem Hauptkamm und lose Zacken im Tal
  streu(L, 'grat', big ? 7 : 3, { u: [-95 * K, -RU - 12], v: [-85 * K, 85 * K] }, [5, 7], [6, 20], [7, 11], 9);
  streu(L, 'grat', big ? 4 : 2, { u: [-RU + 10, 0], v: [-105 * K, 105 * K] }, [4.5, 6], [4, 16], [6, 9], 11);
  const hoch = 3 + rng() * 0.8, seite = 1.4 + rng() * 0.8, vs = (46 + j(6)) * K;
  L.boden = (_x, _z, u, v) => 0.8 + hoch * smooth((Math.abs(u) - RU + 9) / 14) + seite * smooth((Math.abs(v) - vs) / 13);
  L.basisH = 0.8 + hoch; L.rauh = 0.35;
}

interface Grube { x: number; z: number; r: number; rampen: number[]; tief: number; boden: number }

/** Terrassierte Gruben um die Erzpunkte, runde Halden und eine Abbruchkante mit Rampen */
function revier(L: Land): void {
  const { rng, j, s, K, big, at } = L;
  const gruben: Grube[] = [], stufe = big ? 6.5 : 5.5, tief = 4 + rng() * 0.6;
  const w0 = rng() * Math.PI, w1 = w0 + Math.PI / 2 + j(0.3), wr = rng() * 6.28;
  L.punkte.forEach((p, i) => {
    // die mittlere Grube ist in sich punktsymmetrisch, die beiden anderen sind Spiegelbilder
    const rampen = i === 0 ? [w0, w0 + Math.PI, w1, w1 + Math.PI] : [0, 2.1, 4.2].map((a) => a + wr + (i === 2 ? Math.PI : 0));
    gruben.push({ x: p.x, z: p.z, r: p.r + 2.4, rampen, tief, boden: 2.2 - tief });
    L.frei.push({ x: p.x, z: p.z, r: p.r + 2.4 + stufe * 1.5 });
    for (const a of rampen) L.frei.push({ x: p.x + Math.cos(a) * (p.r + stufe * 2 + 6), z: p.z + Math.sin(a) * (p.r + stufe * 2 + 6), r: 6.5 });
  });
  const h0 = 2.2, sprung = 2.3 + rng() * 0.4;
  // Abbruchkante vor den Basen; an drei Stellen ist sie zur Rampe abgeflacht
  const kx = big ? 52 : 30, ph = rng() * 6.28, kante = (v: number): number => kx + (big ? 7 : 3.5) * Math.sin(v / (12 * K) + ph) + 5 * K * smooth((Math.abs(v) - 30) / 30);
  const rampen = big ? [-84 + j(8), -28 + j(6), 26 + j(6), 80 + j(8)] : [-46 + j(6), s * (15 + j(4)), 44 + j(6)];
  for (const v of rampen) frei(L, at(-kante(v), v), 10);
  // Halde auf der Hauptachse als Sichtsperre, der Rest liegt verstreut
  const v = j(3), hu = -(big ? 40 : 29) + j(1.5);
  paar(L, at(hu, v), at(hu, v), big ? 13 + rng() * 3 : 10 + rng(), 7 + rng() * 1.5, 7, 'kegel');
  streu(L, 'kegel', big ? 6 : 3, { u: [-34 * K, 20 * K], v: [-100 * K, 100 * K] }, [8, 13], [0, 0], [5.5, 9], 8);
  streu(L, 'kegel', big ? 7 : 4, { u: [-95 * K, 0], v: [-105 * K, 105 * K] }, [6.5, 11], [0, 9], [4.5, 8], 9);
  L.boden = (x, z, u, vv) => {
    const vk = u < 0 ? vv : -vv; // die Kante der anderen Seite ist das Spiegelbild
    let flach = 0;
    for (const p of rampen) flach = Math.max(flach, 1 - smooth((Math.abs(vk - p) - 6.5) / 2.5));
    const breit = 1.2 + 12 * flach;
    let h = h0 + sprung * smooth((Math.abs(u) - kante(vk)) / breit + 0.5);
    for (const g of gruben) {
      const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz), aussen = g.r + stufe;
      if (d > aussen + 12) continue;
      const t = 0.5 * (smooth((d - g.r) / 1.2 + 0.5) + smooth((d - aussen) / 1.2 + 0.5));
      let rampe = 0;
      for (const a of g.rampen) {
        const l = dx * Math.cos(a) + dz * Math.sin(a), q = Math.abs(dz * Math.cos(a) - dx * Math.sin(a));
        if (l > 0) rampe = Math.max(rampe, 1 - smooth((q - 5.2) / 1.8));
      }
      const schraeg = Math.min(Math.max((d - g.r + 0.5) / (stufe + 6), 0), 1);
      h -= g.tief * (1 - (t + (schraeg - t) * rampe));
    }
    return h;
  };
  L.basisH = h0 + sprung; L.rauh = 0.25;
}

/** Straßennetz mit Marktplatz in der Mitte, auf großen Karten zwei Vororte um die äußeren Frachtlager */
function stadt(L: Land): void {
  const { rng, s, big, N, start0 } = L, c = N / 2, T = TILE, ganz = (a: number, b: number): number => a + Math.floor(rng() * (b - a + 1));
  const strasse = (ax: number, az: number, bx: number, bz: number, halb = 2): void => {
    const a = { x: ax * T, z: az * T }, b = { x: bx * T, z: bz * T };
    L.strassen.push({ a, b, halb });
    if (ax + bx !== N || az + bz !== N) L.strassen.push({ a: L.mirror(a), b: L.mirror(b), halb });
  };
  // Abstand der Ringstraßen in Kacheln; Nebenstraßen liegen auf Kachelmitten und sind drei Kacheln breit
  const dx = ganz(9, big ? 13 : 11) + 0.5, dz = ganz(9, big ? 13 : 11) + 0.5, bx = start0.x / T, bz = start0.z / T;
  // Hauptstraßen: das Kreuz am Markt und die Wege zu den Basen, je nach Karte vorn oder an der Seite herum
  const art = ganz(0, 2), ex = dx + ganz(4, 7), ez = dz + ganz(4, 7);
  strasse(c, c - (art === 0 ? bz - c : ez), c, c + (art === 0 ? bz - c : ez));
  strasse(c - (art === 1 ? c - bx : ex), c, c + (art === 1 ? c - bx : ex), c);
  if (art === 0) strasse(bx + 5, bz, c, bz);
  if (art === 1) strasse(bx, bz - 5, bx, c);
  // Ring, mit unterschiedlich langen Ausläufern
  const l1 = dz + ganz(2, 6), l2 = dz + ganz(2, 6), l3 = dx + ganz(2, 6), l4 = dx + ganz(2, 6);
  strasse(c - dx, c - l1, c - dx, art === 1 ? c + l2 : bz, 1.5);
  strasse(c - l3, c + dz, c + l4, c + dz, 1.5);
  if (art !== 1) strasse(bx + 5, bz, c - dx, bz, 1.5);
  if (art === 2) strasse(bx, bz - 5, bx, c + dz, 1.5), strasse(bx, c + dz, c - l3, c + dz, 1.5);
  if (rng() < 0.5) { const q = Math.round(dx / 2) + 0.5; strasse(c + s * q, c, c + s * q, c - s * dz, 1.5); }
  for (const p of L.punkte.slice(1, 2)) {
    // Vorort am äußeren Lager: eigenes Kreuz und eine Straße in die Innenstadt
    const px = p.x / T, pz = p.z / T;
    if (rng() < 0.5) { strasse(c + dx, c + dz, c + dx, pz, 1.5); strasse(c + dx, pz, px + ganz(7, 9), pz); strasse(px, pz - ganz(7, 9), px, pz + ganz(7, 9)); }
    else { strasse(c + dx, c + dz, px, c + dz, 1.5); strasse(px, c + dz, px, pz + ganz(7, 9)); strasse(px - ganz(7, 9), pz, px + ganz(7, 9), pz); }
  }
  for (const p of L.punkte) { L.teller.push({ ...p, r: p.r + 3, w: 8, h: 1.2 }); L.frei.push({ ...p, r: p.r + 28 }); }
  streu(L, 'fels', big ? 8 : 4, { u: [-60 * L.K, 60 * L.K], v: [58 * L.K, 110 * L.K] }, [4, 8], [2, 14], [4, 7], 12);
  streu(L, 'fels', big ? 8 : 4, { u: [-60 * L.K, 60 * L.K], v: [-110 * L.K, -58 * L.K] }, [4, 8], [2, 14], [4, 7], 12);
  L.boden = () => 1.2;
  L.basisH = 1.7; L.rauh = 0.3;
}

const ENTWURF: Record<NeueArt, (L: Land) => void> = { oase, hochgebirge, revier, stadt };

// --- Häuser ---

const rechteckAbstand = (h: HouseSpot, x: number, z: number): number => Math.hypot(Math.max(Math.abs(x - h.x) - h.w / 2, 0), Math.max(Math.abs(z - h.z) - h.d / 2, 0));

/** Sucht Bauplätze paarweise aus; false, wenn nicht genug zusammenkommen */
function haeuser(L: Land, map: GameMap, art: NeueArt, salz: Vec2[]): boolean {
  const { rng, big, N } = L, m = N + 1, start1 = L.mirror(L.start0);
  const passt = (hx: number, hz: number, gasse: number): boolean => {
    if (hx < 5 || hz < 5 || hx > N - 5 || hz > N - 5) return false;
    const h: HouseSpot = { x: hx * TILE, z: hz * TILE, w: 5, d: 5, etagen: 1, seed: 0 };
    for (const b of [L.start0, start1]) if (rechteckAbstand(h, b.x, b.z) < BASIS_FREI + 1) return false;
    for (const p of L.punkte) if (rechteckAbstand(h, p.x, p.z) < p.r + 1.5) return false;
    for (const t of L.seen) if (rechteckAbstand(h, t.x, t.z) < t.r + 4) return false;
    for (const f of salz) if (rechteckAbstand(h, f.x, f.z) < 9) return false;
    for (const st of L.strassen) {
      const x0 = Math.min(st.a.x, st.b.x) / TILE - st.halb, x1 = Math.max(st.a.x, st.b.x) / TILE + st.halb, z0 = Math.min(st.a.z, st.b.z) / TILE - st.halb, z1 = Math.max(st.a.z, st.b.z) / TILE + st.halb;
      if (hx + 1 > x0 && hx - 1 < x1 && hz + 1 > z0 && hz - 1 < z1) return false;
    }
    for (const o of map.houses) if (Math.max(Math.abs(o.x / TILE - hx), Math.abs(o.z / TILE - hz)) < 2 + gasse) return false;
    if (Math.max(Math.abs(N - 2 * hx), Math.abs(N - 2 * hz)) < 2 + gasse) return false;
    // ebener Boden und ringsum eine Kachel frei
    let lo = Infinity, hi = -Infinity;
    for (let z = hz - 1; z <= hz + 1; z++) for (let x = hx - 1; x <= hx + 1; x++) { const y = map.heights[z * m + x]!; lo = Math.min(lo, y); hi = Math.max(hi, y); }
    if (hi - lo > 0.9) return false;
    for (let z = hz - 2; z < hz + 2; z++) for (let x = hx - 2; x < hx + 2; x++) if (map.blocked[z * N + x]) return false;
    return true;
  };
  const setze = (hx: number, hz: number, etagen: number): void => {
    const h = { x: hx * TILE, z: hz * TILE, w: 5, d: 5, etagen };
    const seed = Math.floor(rng() * 1e6);
    map.houses.push({ ...h, seed }, { ...h, ...L.mirror(h), seed });
    // Baugrund einebnen, beide Seiten gleich
    let y = 0;
    for (let z = hz - 1; z <= hz + 1; z++) for (let x = hx - 1; x <= hx + 1; x++) y += map.heights[z * m + x]! / 9;
    for (let z = hz - 1; z <= hz + 1; z++) for (let x = hx - 1; x <= hx + 1; x++) map.heights[z * m + x] = map.heights[m * m - 1 - (z * m + x)] = y;
  };
  if (art === 'stadt') {
    const soll = big ? 14 + Math.floor(rng() * 7) : 8 + Math.floor(rng() * 4);
    const plaetze: { x: number; z: number; rang: number; nah: number }[] = [];
    for (const st of L.strassen) {
      const laengs = st.a.x === st.b.x, q = (laengs ? st.a.x : st.a.z) / TILE, a = laengs ? st.a.z : st.a.x, b = laengs ? st.b.z : st.b.x;
      const von = Math.round(Math.min(a, b) / TILE) + Math.floor(rng() * 3), bis = Math.max(a, b) / TILE;
      for (let l = von; l <= bis; l++) for (const k of [-1, 1]) {
        const seite = q + k * (st.halb + 1), x = laengs ? seite : l, z = laengs ? l : seite;
        const nah = Math.min(...L.punkte.map((p) => Math.hypot(p.x - x * TILE, p.z - z * TILE)));
        // auf der Geraden zwischen den Basen steht bevorzugt ein Haus
        const v = ((x + z - N) * TILE) * R2;
        plaetze.push({ x, z, nah, rang: nah + rng() * 16 - (Math.abs(v) < 3 ? 24 : 0) });
      }
    }
    plaetze.sort((a, b) => a.rang - b.rang);
    for (const p of plaetze) {
      if (map.houses.length >= soll * 2) break;
      if (passt(p.x, p.z, 2)) setze(p.x, p.z, Math.min(4, Math.max(1, Math.round(4.2 - p.nah / 16 + L.j(1.1)))));
    }
    return map.houses.length >= (big ? 24 : 14);
  }
  // Siedlungen: ein Haus als Kern, die übrigen dicht dabei
  const soll = art === 'revier' ? 2 + Math.floor(rng() * 3) : art === 'oase' ? 2 + Math.floor(rng() * 2) : 1 + Math.floor(rng() * 2), hoch = art === 'revier' ? 3 : 2;
  let kern: Vec2 | null = null;
  for (let k = 0; k < 900 && map.houses.length < soll * 2; k++) {
    const p: Vec2 = kern ?? L.punkte[Math.floor(rng() * L.punkte.length)]!, w = rng() * 6.28;
    const d: number = kern ? 10 + rng() * 8 : art === 'oase' ? 13 + rng() * 16 : (art === 'revier' ? 22 : 14) + rng() * 26;
    const hx = Math.round((p.x + Math.cos(w) * d) / TILE), hz = Math.round((p.z + Math.sin(w) * d) / TILE);
    if (!passt(hx, hz, 2)) continue;
    setze(hx, hz, 1 + Math.floor(rng() * hoch));
    kern ??= { x: hx * TILE, z: hz * TILE };
  }
  return map.houses.length >= (art === 'hochgebirge' ? 2 : 4);
}

/** Bequemster Weg für eine Piste: meidet Fels und Steigung. Dijkstra mit kleinem Heap, danach geglättet */
function piste(map: GameMap, sperre: Uint8Array, von: Vec2, nach: Vec2, r: number): Vec2[] | null {
  const N = map.n, dist = new Float64Array(N * N).fill(Infinity), vor = new Int32Array(N * N).fill(-1), start = tileIndex(map, von.x, von.z), ziel = tileIndex(map, nach.x, nach.z);
  const heap: [number, number][] = [[0, start]];
  dist[start] = 0;
  const hoehe = (i: number): number => map.heights[Math.floor(i / N) * (N + 1) + (i % N)]!;
  while (heap.length) {
    const [d, t] = heap[0]!, letzt = heap.pop()!;
    if (heap.length) {
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1]![0] < heap[c]![0]) c++;
        if (heap[c]![0] >= letzt[0]) break;
        heap[i] = heap[c]!; i = c;
      }
      heap[i] = letzt;
    }
    if (t === ziel) break;
    if (d > dist[t]!) continue;
    for (const [s, l] of [[1, 1], [-1, 1], [N, 1], [-N, 1], [N + 1, 1.414], [N - 1, 1.414], [-N + 1, 1.414], [-N - 1, 1.414]] as const) {
      const o = t + s;
      if (sperre[o]) continue;
      const c = d + l + Math.abs(hoehe(o) - hoehe(t)) * 2;
      if (c >= dist[o]!) continue;
      dist[o] = c; vor[o] = t;
      let i = heap.length;
      heap.push([c, o]);
      while (i > 0) { const p = (i - 1) >> 1; if (heap[p]![0] <= c) break; heap[i] = heap[p]!; i = p; }
      heap[i] = [c, o];
    }
  }
  if (vor[ziel]! < 0) return null;
  let weg: Vec2[] = [];
  for (let t = ziel; t >= 0; t = vor[t]!) weg.push({ x: ((t % N) + 0.5) * TILE, z: (Math.floor(t / N) + 0.5) * TILE });
  weg.reverse();
  for (let k = 0; k < 3; k++) weg = weg.map((p, i) => (i === 0 || i === weg.length - 1 ? p : { x: (weg[i - 1]!.x + 2 * p.x + weg[i + 1]!.x) / 4, z: (weg[i - 1]!.z + 2 * p.z + weg[i + 1]!.z) / 4 }));
  weg = weg.filter((p) => Math.hypot(p.x - nach.x, p.z - nach.z) > r && Math.hypot(p.x - von.x, p.z - von.z) > 12);
  const aus = weg.filter((_, i) => i % 3 === 0 || i === weg.length - 1);
  return aus.length > 1 ? aus : null;
}

/** Fels und Häuser um eine Kachel aufgeblasen: was frei bleibt, liegt in einem mindestens drei Kacheln breiten Weg */
export function engstellen(sperre: Uint8Array, N: number): Uint8Array {
  const fat = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) if (sperre[i]) {
    const x = i % N, z = (i - x) / N;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, nz = z + dz;
      if (nx >= 0 && nz >= 0 && nx < N && nz < N) fat[nz * N + nx] = 1;
    }
  }
  return fat;
}
/** blocked samt Häusern */
export function mitHaeusern(map: GameMap): Uint8Array {
  const sperre = map.blocked.slice(), N = map.n;
  for (const h of map.houses) {
    const x0 = Math.round((h.x - h.w / 2) / TILE), z0 = Math.round((h.z - h.d / 2) / TILE), x1 = Math.round((h.x + h.w / 2) / TILE), z1 = Math.round((h.z + h.d / 2) / TILE);
    for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) sperre[z * N + x] = 1;
  }
  return sperre;
}

/** Führen breite Wege aus mindestens zwei Richtungen zum Punkt? Kein Sektor von 90 Grad darf ihn allein abriegeln. */
export function zweiZugaenge(map: GameMap, fat: Uint8Array, p: { x: number; z: number; r: number }, start: Vec2): boolean {
  const N = map.n, ziel = tileIndex(map, p.x, p.z), t0 = tileIndex(map, start.x, start.z);
  for (let k = 0; k < 8; k++) {
    const zu = fat.slice(), w = (k * Math.PI) / 4, R = p.r + 16;
    for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
      const dx = (ix + 0.5) * TILE - p.x, dz = (iz + 0.5) * TILE - p.z, d = Math.hypot(dx, dz);
      if (d > p.r && d < R && (dx * Math.cos(w) + dz * Math.sin(w)) / d > R2) zu[iz * N + ix] = 1;
    }
    if (!flood(zu, t0, N)[ziel]) return false;
  }
  return true;
}

/** Ein Versuch mit diesem Zufallskeim; null, wenn die Karte eine der Regeln verletzt */
export function neueKarte(keim: number, kind: NeueArt & MapKind, N: number, rich: number | null): World0 | null {
  const rng = makeRng(keim), SIZE = N * TILE, big = N > SMALL, K = N / SMALL, m = N + 1;
  const mirror = (p: Vec2): Vec2 => ({ x: SIZE - p.x, z: SIZE - p.z }), at = (u: number, v: number): Vec2 => uv(u, v, SIZE);
  const j = (a: number): number => (rng() * 2 - 1) * a, s = rng() < 0.5 ? 1 : -1;
  const start0: Vec2 = { x: 32.5, z: SIZE - 32.5 }, start1 = mirror(start0), base = -(SIZE / 2 - 32.5) * Math.SQRT2;

  // --- Rohstoffpunkte: die Mitte, auf großen Karten dazu ein Paar auf der Querachse, genau gleich weit von beiden Basen ---
  const c = SIZE / 2, pr = 7.2 + rng() * 0.8, punkte: GameMap['points'] = [{ x: c, z: c, r: pr, art: ART[kind] }];
  if (big) {
    const q = Math.round(((72 + j(6)) * R2) / TILE) * TILE;
    punkte.push({ x: c + q, z: c + q, r: pr, art: ART[kind] }, { x: c - q, z: c - q, r: pr, art: ART[kind] });
  }

  // --- Salzfelder, gleiche Anzahl und Menge wie auf den alten Karten ---
  const fern = kind === 'stadt' && !big ? 8 : 0;
  const home = s > 0 ? { x: start0.x - 20, z: start0.z + 3 } : { x: start0.x - 3, z: start0.z + 20 };
  const near = big ? at(base + 32 + j(3), s * (43 + j(5))) : at(-49 + j(2), s * (38 + j(4)));
  const mid = big ? at(-22 + j(9), -s * (39 + j(3))) : at(-13 + j(5), -s * (38 + fern + j(4)));
  const outer = big ? at(-18 + j(10), s * (103 + j(4))) : at(-12 + j(6), s * (66 + j(6)));
  const flank = big ? at(-56 + j(5), -s * (88 + j(7))) : null;

  const L: Land = {
    rng, j, s, big, K, N, SIZE, at, mirror, start0, punkte, seen: [], berge: [], teller: [], frei: [], strassen: [],
    salz: { near, mid, outer, flank }, boden: () => 0, basisH: 2, rauh: 0.3,
  };
  const felder = [near, mid, outer, ...(flank ? [flank] : [])];
  frei(L, start0, big ? 40 : 33);
  for (const f of felder) frei(L, f, 9);
  ENTWURF[kind](L);

  // --- Höhen ---
  const n1 = makeNoise(rng, SIZE, Math.round(6 * K)), n2 = makeNoise(rng, SIZE, Math.round(13 * K)), n3 = makeNoise(rng, SIZE, Math.round(26 * K));
  const roh = (x: number, z: number): number => L.boden(x, z, (x - z) * R2, (x + z - SIZE) * R2);
  // zuerst die Salzpfannen, damit Ufer und Punkte das letzte Wort haben
  for (const f of felder) {
    const t = { r: 7.5, w: 7, h: (roh(f.x, f.z) + roh(SIZE - f.x, SIZE - f.z)) / 2 - 0.2 };
    L.teller.unshift({ ...f, ...t }, { ...mirror(f), ...t });
  }
  const heights = new Float32Array(m * m), fels = new Float32Array(m * m);
  for (let iz = 0; iz <= N; iz++) for (let ix = 0; ix <= N; ix++) {
    const i = iz * m + ix, o = m * m - 1 - i;
    if (o < i) { heights[i] = heights[o]!; fels[i] = fels[o]!; continue; }
    const x = ix * TILE, z = iz * TILE, x2 = SIZE - x, z2 = SIZE - z;
    // Straßen liegen eben und frei von Fels
    let strasse = 1;
    for (const st of L.strassen) strasse = Math.min(strasse, smooth((lineDist([st.a, st.b], x, z) - 5) / 4));
    const rauh = (n3(x, z) + n3(x2, z2)) / 2, noise = ((n1(x, z) + n1(x2, z2)) * 0.5 + (n2(x, z) + n2(x2, z2)) * 0.3 + rauh * 0.2) * strasse;
    let h = (roh(x, z) + roh(x2, z2)) / 2 + noise * L.rauh, r = 0;
    for (const b of L.berge) r = Math.max(r, bergHoehe(b, x, z, rauh));
    for (const b of [start0, start1]) {
      const d = Math.pow(Math.pow(Math.abs(x - b.x), 4) + Math.pow(Math.abs(z - b.z), 4), 0.25);
      h += (L.basisH + noise * 0.2 - h) * (1 - smooth((d - 28) / 11));
    }
    for (const t of L.teller) {
      const k = 1 - smooth((Math.hypot(x - t.x, z - t.z) - t.r) / t.w);
      h += (t.h + noise * 0.06 - h) * k; r *= 1 - k;
    }
    for (const t of L.seen) h -= 0.8 * smooth((t.r + 1.2 - Math.hypot(x - t.x, z - t.z)) / 4);
    const edge = Math.min(ix, iz, N - ix, N - iz);
    r *= strasse;
    fels[i] = r;
    heights[i] = h + r + (edge === 0 ? 2.6 + rauh * 1.2 : edge === 1 ? 0.7 + rauh * 0.3 : 0);
  }
  const blocked = new Uint8Array(N * N);
  const map: GameMap = { kind, size: SIZE, tile: TILE, n: N, heights, blocked, rocks: [], rail: [], roads: [], water: [], points: punkte, houses: [] };
  const imSee = (x: number, z: number, rand = 0.4): boolean => L.seen.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + rand);
  const sperren = (): void => {
    for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
      const i = iz * m + ix, a = heights[i]!, b = heights[i + 1]!, d = heights[i + m]!, e = heights[i + m + 1]!;
      const zu = Math.max(a, b, d, e) - Math.min(a, b, d, e) > 1.7 || (fels[i]! + fels[i + 1]! + fels[i + m]! + fels[i + m + 1]!) / 4 > FELS
        || ix === 0 || iz === 0 || ix === N - 1 || iz === N - 1 || imSee((ix + 0.5) * TILE, (iz + 0.5) * TILE);
      blocked[iz * N + ix] = zu ? 1 : 0;
    }
  };
  sperren();
  if (!haeuser(L, map, kind, [home, mirror(home), ...felder, ...felder.map(mirror)])) return null;
  sperren();

  // --- Wege ---
  const t0 = tileIndex(map, start0.x, start0.z), t1 = tileIndex(map, start1.x, start1.z);
  let sperre = mitHaeusern(map);
  const haus = sperre.map((v, i) => v - blocked[i]!);
  // Häuser auf nachträglich steilem Boden würden ihre Kacheln doppelt sperren
  if (haus.reduce((a, b) => a + b, 0) !== map.houses.length * 4) return null;
  // abgeschnittene Taschen auffüllen: alles Freie ist danach verbunden
  const main = flood(sperre, t0, N);
  if (!main[t1]) return null;
  for (let i = 0; i < N * N; i++) if (!main[i] && !haus[i]) blocked[i] = 1;
  sperre = mitHaeusern(map);
  const fat = engstellen(sperre, N), breit = flood(fat, t0, N);
  if (!breit[t1]) return null;

  // --- Punkte: eben, begehbar, von mehreren Seiten erreichbar ---
  for (const p of punkte) {
    let alle = 0, offen = 0, lo = Infinity, hi = -Infinity;
    for (let iz = 0; iz < N; iz++) for (let ix = 0; ix < N; ix++) {
      const x = (ix + 0.5) * TILE, z = (iz + 0.5) * TILE;
      if (Math.hypot(x - p.x, z - p.z) > p.r) continue;
      alle++; if (!sperre[iz * N + ix]) offen++;
      const h = heightAt(map, x, z); lo = Math.min(lo, h); hi = Math.max(hi, h);
    }
    if (offen < alle || hi - lo > 0.6 || !zweiZugaenge(map, fat, p, start0)) return null;
  }

  // --- keine freie Gerade von Basis zu Basis, auch nicht knapp daneben ---
  for (const v of [-5, 0, 5]) {
    let frei = true;
    for (let u = base; u <= -base && frei; u += 1) { const p = at(u, v); if (sperre[tileIndex(map, p.x, p.z)]) frei = false; }
    if (frei) return null;
  }

  // --- Salz ---
  const salts: SaltSpot[] = [];
  const feld = (o: Vec2, count: number, amount: number, spread: number, f = rich ?? 1): boolean => {
    const placed: Vec2[] = [];
    for (let k = 0; k < 160 && placed.length < count; k++) {
      const a = rng() * Math.PI * 2, d = Math.sqrt(rng()) * (spread + k * 0.04), x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d;
      if (x < 6 || z < 6 || x > SIZE - 6 || z > SIZE - 6) continue;
      let ok = true, nah = false;
      const t = tileIndex(map, x, z);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const i = t + dz * N + dx; if (sperre[i]) ok = false; if (breit[i]) nah = true; }
      if (!ok || !nah || placed.some((p) => Math.hypot(p.x - x, p.z - z) < 3.6)) continue;
      if (punkte.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 6.2) || L.strassen.some((st) => lineDist([st.a, st.b], x, z) < 4.5)) continue;
      placed.push({ x, z });
    }
    if (placed.length < count) return false;
    for (const p of placed) salts.push({ ...p, amount: Math.round(amount * f) }, { ...mirror(p), amount: Math.round(amount * f) });
    return true;
  };
  const old = rich === null;
  if (!feld(home, old ? 6 : 5, 1000, 6, (1 + (rich ?? 1)) / 2)) return null;
  if (!feld(near, old ? 5 : 4, old ? 1300 : 1000, 6)) return null;
  if (!feld(mid, old ? 5 : 4, old ? 1500 : 1200, 6)) return null;
  if (!feld(outer, old ? 5 : 4, old ? 1500 : 1200, 6)) return null;
  if (flank && !feld(flank, 4, 1200, 6)) return null;

  // rund um die Basis muss genug ebenes Bauland liegen
  let land = 0;
  for (let i = 0; i < N * N; i++) {
    const ix = i % N, iz = (i - ix) / N, k = iz * m + ix;
    if (sperre[i] || Math.abs((ix + 0.5) * TILE - start0.x) > 28 || Math.abs((iz + 0.5) * TILE - start0.z) > 28) continue;
    const h = [heights[k]!, heights[k + 1]!, heights[k + m]!, heights[k + m + 1]!];
    if (Math.max(...h) - Math.min(...h) < 0.45) land++;
  }
  if (land < 330) return null;

  // --- Wasser, Straßen und Deko ---
  for (const t of L.seen) map.water.push({ ...t, y: 0.5 - 0.2 });
  const beide = (w: Vec2[]): void => { map.roads.push(w, w.map(mirror)); };
  if (kind === 'stadt') map.roads = L.strassen.map((st) => [st.a, st.b]);
  else {
    // Salz bleibt neben der Piste liegen
    const zu = sperre.slice();
    for (const f of salts) zu[tileIndex(map, f.x, f.z)] = 1;
    const eng = engstellen(zu, N), w = piste(map, eng, start0, punkte[0]!, 3.5);
    if (!w) return null;
    beide(w);
    if (kind === 'revier' && big) { const w2 = piste(map, eng, start0, punkte[s > 0 ? 1 : 2]!, 3.5); if (!w2) return null; beide(w2); }
  }
  for (let i = 0; i < N * N; i++) if (blocked[i]) {
    const ix = i % N, iz = (i - ix) / N, edge = ix === 0 || iz === 0 || ix === N - 1 || iz === N - 1;
    if (rng() >= (edge ? 0.3 : kind === 'revier' ? 0.22 : 0.4)) continue;
    const x = (ix + 0.2 + rng() * 0.6) * TILE, z = (iz + 0.2 + rng() * 0.6) * TILE;
    if (!imSee(x, z, 3)) map.rocks.push({ x, z, r: 0.7 + rng() * 1.3, seed: Math.floor(rng() * 1e6) });
  }
  return { map, starts: [start0, start1], homeFields: [home, mirror(home)], salts };
}
