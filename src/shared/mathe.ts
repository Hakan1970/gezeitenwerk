/**
 * Winkel- und Abstandsfunktionen, die in jedem Browser bis aufs letzte Bit dasselbe ergeben.
 * Die eingebauten (Math.sin, Math.hypot, Math.pow …) dürfen je nach Browser in der letzten Stelle
 * abweichen. Im Mehrspieler rechnen beide Geräte dieselbe Partie, dort würde das die Spiele langsam
 * auseinanderlaufen lassen. Hier kommen nur Grundrechenarten und Math.sqrt vor, die der Standard festlegt.
 * src/sim, src/shared und src/campaign benutzen deshalb nur diese Fassungen; tests/gleichlauf.test.ts wacht darüber.
 * Näherungen nach fdlibm (Sun Microsystems, frei verwendbar).
 */
const INV_PIO2 = 6.36619772367581382433e-1, PIO2_1 = 1.57079632673412561417, PIO2_1T = 6.07710050650619224932e-11;

/** sin auf [-π/4, π/4] */
function kSin(x: number): number {
  const z = x * x;
  return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10)))));
}
/** cos auf [-π/4, π/4] */
function kCos(x: number): number {
  const z = x * x;
  return 1 - 0.5 * z + z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 + z * -1.13596475577881948265e-11)))));
}
export function sin(x: number): number {
  const n = Math.floor(x * INV_PIO2 + 0.5), r = x - n * PIO2_1 - n * PIO2_1T, q = ((n % 4) + 4) % 4;
  return q === 0 ? kSin(r) : q === 1 ? kCos(r) : q === 2 ? -kSin(r) : -kCos(r);
}
export function cos(x: number): number {
  const n = Math.floor(x * INV_PIO2 + 0.5), r = x - n * PIO2_1 - n * PIO2_1T, q = ((n % 4) + 4) % 4;
  return q === 0 ? kCos(r) : q === 1 ? -kSin(r) : q === 2 ? -kCos(r) : kSin(r);
}

const AT = [3.33333333333329318027e-1, -1.99999999998764832476e-1, 1.42857142725034663711e-1, -1.11111104054623557880e-1, 9.09088713343650656196e-2, -7.69187620504482999495e-2, 6.66107313738753120669e-2, -5.83357013379057348645e-2, 4.97687799461593236017e-2, -3.65315727442169155270e-2, 1.62858201153657823623e-2] as const;
const kAtan = (x: number): number => {
  const z = x * x, w = z * z;
  return x - x * (z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10]))))) + w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9])))));
};
/** atan für x >= 0 */
function atanPos(x: number): number {
  if (x < 0.4375) return kAtan(x);
  if (x < 0.6875) return 4.63647609000806093515e-1 + kAtan((2 * x - 1) / (2 + x));
  if (x < 1.1875) return 7.85398163397448278999e-1 + kAtan((x - 1) / (x + 1));
  if (x < 2.4375) return 9.82793723247329054082e-1 + kAtan((x - 1.5) / (1 + 1.5 * x));
  return x === Infinity ? Math.PI / 2 : Math.PI / 2 + kAtan(-1 / x);
}
export function atan2(y: number, x: number): number {
  if (y === 0) return x > 0 || Object.is(x, 0) ? y : Object.is(y, -0) ? -Math.PI : Math.PI;
  const a = x === 0 ? Math.PI / 2 : atanPos(Math.abs(y / x)), w = x < 0 ? Math.PI - a : a;
  return y < 0 ? -w : w;
}

export const hypot = (x: number, z: number): number => Math.sqrt(x * x + z * z);
/** Abstand in der Vierernorm: Quadrat mit runden Ecken */
export const rundeck = (x: number, z: number): number => { const a = x * x, b = z * z; return Math.sqrt(Math.sqrt(a * a + b * b)); };

/** e hoch x für kleine Beträge: Halbieren, Reihe, Quadrieren */
function exp(x: number): number {
  let n = 0;
  while (Math.abs(x) > 0.125) { x /= 2; n++; }
  let s = 1, t = 1;
  for (let i = 1; i < 12; i++) { t *= x / i; s += t; }
  while (n--) s *= s;
  return s;
}
export function tanh(x: number): number {
  if (Math.abs(x) > 20) return x < 0 ? -1 : 1;
  const e = exp(2 * x);
  return (e - 1) / (e + 1);
}
