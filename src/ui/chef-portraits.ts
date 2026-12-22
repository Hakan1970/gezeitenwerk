import type { ChefId } from '../shared/types';

/** Farben und Züge eines Gesichts im 80er Raster der Porträts; Kleidung, Haar und Beiwerk zeichnet jeder Kommandant selbst */
interface Kopf { haut: string; schatten: string; lippe: string; brauen: string; auge: string; /** Breite des Kiefers in Prozent */ breit?: number; mund?: string; braue?: string }
const kopf = (k: Kopf): string => {
  const w = (k.breit ?? 100) / 100, x = (v: number): string => (40 + (v - 40) * w).toFixed(1);
  return `<path d="M31.500 47h17v12q-8.500 7-17 0z" fill="${k.schatten}"/><path d="M${x(25)} 31q-3-.5-2.200 4.500t4 5zM${x(55)} 31q3-.5 2.200 4.500t-4 5z" fill="${k.schatten}"/>
<path d="M${x(25.5)} 23h${(29 * w).toFixed(1)}l.4 15q-.4 8.500-5.600 13.500-4.300 4.500-9.300 4.500t-9.300-4.500Q${x(26)} 46.500 ${x(25.2)} 38z" fill="${k.haut}"/>
<path d="M45 23h${(9.5 * w).toFixed(1)}l.4 15q-.4 8.500-5.600 13.500-4.300 4.500-9.300 4.500 7.500-7 7-18z" fill="${k.schatten}" opacity=".8"/>
<path d="${k.braue ?? 'M30.500 33.300q3.300-2 6.500-.5M43 32.800q3.300-1.500 6.500.5'}" stroke="${k.brauen}" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M31 37.300q2.800-2.300 5.600 0-2.800 1.500-5.600 0zM43.400 37.300q2.800-2.300 5.600 0-2.800 1.500-5.600 0z" fill="#f1e8dc"/><circle cx="34" cy="37" r="1.350" fill="${k.auge}"/><circle cx="46.300" cy="37" r="1.350" fill="${k.auge}"/>
<path d="M30.700 37q3-2.500 6.100.1M43.200 37.100q3-2.600 6.100-.1" stroke="#33231c" stroke-width="1.200" fill="none"/>
<path d="M40.400 36.500l1.600 6.500q-1.600 1.100-3.600.4" stroke="${k.lippe}" stroke-width="1.200" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>
<path d="${k.mund ?? 'M35.500 48.500q4.500 1.300 9-.3'}" stroke="${k.lippe}" stroke-width="1.700" fill="none" stroke-linecap="round"/>`;
};

/** Porträts der neun Kommandanten, gleiche Machart wie die Sprecher: flächig, ein Licht von links oben, alles frei erfunden */
export const CHEF_FACE: Record<ChefId, { back: string; art: string }> = {
  // Mauer im Rücken, grauer Zopfkranz, dicker Wollkragen
  thoma: { back: '#7f8c8a', art: `<path d="M0 0h80v80H0z" fill="#8b9896"/><path d="M0 0h24v13H0zM27 0h30v13H27zM60 0h20v13H60zM0 16h12v14H0zM15 16h24v14H15zM42 16h26v14H42zM71 16h9v14h-9zM0 33h26v14H0zM54 33h26v14H54zM0 50h14v14H0zM66 50h14v14H66z" fill="#74827f"/>
<path d="M5 80q0-16 14-19l13-4h16l13 4q14 3 14 19z" fill="#355554"/><path d="M50 57l11 4q14 3 14 19H53z" fill="#284341"/>
${kopf({ haut: '#dcae90', schatten: '#bd8a6c', lippe: '#8c4f40', brauen: '#8c8a86', auge: '#3d5560', mund: 'M35.500 48.500h9' })}
<path d="M29 41.500l3 1M51 41.500l-3 1M31 45.500q-1 2-.3 4M49 45.500q1 2 .3 4" stroke="#a87659" stroke-width=".9" fill="none"/>
<path d="M27 58q3-5 13-5t13 5q2 6-2 9-11 4-22 0-4-3-2-9z" fill="#c9c2ae"/><path d="M31 56v11M36 54.500v14M41 54v14.500M46 55v13M50.500 57v9" stroke="#a49c86" stroke-width="1.300"/>
<path d="M24 34q-3-20 16-21 19 1 16 21l-2 1q-1-9-5-12-9 3-18 0-4 3-5 12z" fill="#b9b8b3"/><path d="M23 24q1-13 17-14t17 14q-4-6-9-7-8-2-16 0-5 1-9 7z" fill="#d3d2cc"/><path d="M26 20l5 1M30 15.500l4 3.500M37 13l2 4.500M45 13l-1.500 4.500M51 16l-4 3M55 20.500l-5 1" stroke="#9b9a95" stroke-width="1.300" stroke-linecap="round"/>
<path d="M11 67l10-4 2 4-10 5z" fill="#d6b25c"/><path d="M69 67l-10-4-2 4 10 5z" fill="#ad8f45"/>` },
  // Fahrtwind, Fliegerbrille auf der Stirn, grünes Halstuch
  rabenau: { back: '#7fa3b0', art: `<path d="M0 0h80v80H0z" fill="#94b6c0"/><path d="M0 44l16-12 13 9 21-17 30 20v36H0z" fill="#6e929b"/><path d="M4 10h44M54 14h20M8 20h22" stroke="#b7d0d6" stroke-width="2" stroke-linecap="round"/>
<path d="M6 80q0-15 14-18l12-5h16l12 5q14 3 14 18z" fill="#6b6a48"/><path d="M50 58l10 4q14 3 14 18H53z" fill="#545339"/>
${kopf({ haut: '#d9a47e', schatten: '#b98260', lippe: '#8a4c39', brauen: '#4a2f1f', auge: '#4a5a34', breit: 95, mund: 'M35 47.700q5 2.800 10-1' })}
<path d="M30 57q10 7 20 0l3 5q-13 8-26 0z" fill="#3f7a5c"/><path d="M47 61l14 5-3 6-13-7z" fill="#4c8f6c"/>
<path d="M25 32q-5-19 12-22 12-3 24 4-4 0-5 2 5 2 6 6-4-1-6 0 1 6-1 11l-2-1q0-6-3-9-9 2-18 0-4 3-5 9z" fill="#5b3a26"/><path d="M31 14q7-4 17-1" stroke="#86593b" stroke-width="1.800" fill="none" stroke-linecap="round"/>
<path d="M24 22q16-5 32 0v4q-16-5-32 0z" fill="#2c2620"/><rect x="28" y="17.500" width="11" height="8.500" rx="4" fill="#d9a441"/><rect x="41.500" y="17.500" width="11" height="8.500" rx="4" fill="#d9a441"/><rect x="29.700" y="19.200" width="7.600" height="5" rx="2.500" fill="#365a66"/><rect x="43.200" y="19.200" width="7.600" height="5" rx="2.500" fill="#365a66"/><path d="M31.500 22.800l2.500-2.600M45 22.800l2.500-2.600" stroke="#a9ccd4" stroke-width="1"/>` },
  // Rechenblatt mit Flugbahn, schwarzer Pagenkopf, runde Brille
  vessin: { back: '#4d6d73', art: `<path d="M0 0h80v80H0z" fill="#486970"/><path d="M0 14h80M0 30h80M0 46h80M12 0v80M28 0v80M52 0v80M68 0v80" stroke="#5d7f86" stroke-width="1"/><path d="M2 58Q30-22 78 40" stroke="#e8c36a" stroke-width="1.800" fill="none" stroke-dasharray="4 3"/><path d="M74 33l5 8-9-1z" fill="#e8c36a"/>
<path d="M8 80q0-14 13-18l12-4h14l12 4q13 4 13 18z" fill="#253a45"/><path d="M50 59l9 3q13 4 13 18H53z" fill="#1b2c35"/>
<path d="M23 30q-1-17 17-17.500T57 30v18q-3 4-8 4H31q-5 0-8-4z" fill="#1d1c22"/>
${kopf({ haut: '#e6c0a4', schatten: '#c99a7c', lippe: '#9a4346', brauen: '#25222a', auge: '#2b2a30', breit: 90 })}
<path d="M23 34q-1-21 17-22 18 1 17 22l-1 14q-3 2-5 1 2-10 1-20-12 2-24 0-1 10 1 20-2 1-5-1z" fill="#29272f"/><path d="M29 18q5-4 11-4" stroke="#575363" stroke-width="1.700" fill="none" stroke-linecap="round"/>
<circle cx="34" cy="37.200" r="5.200" fill="#cfe4e6" fill-opacity=".22" stroke="#d9b65e" stroke-width="1.300"/><circle cx="46.300" cy="37.200" r="5.200" fill="#cfe4e6" fill-opacity=".22" stroke="#d9b65e" stroke-width="1.300"/><path d="M39.200 36.700q1-.8 1.900 0M28.800 36.500l-2-.8M51.500 36.500l2-.8" stroke="#d9b65e" stroke-width="1.200"/>
<path d="M32 58l8 8 8-8 3 3-8 12h-6l-8-12z" fill="#dfe0d2"/><path d="M38 68h4l1 12h-6z" fill="#2fa294"/>` },
  // Esse im Rücken, kahl, breiter roter Bart, Lederschürze
  stahr: { back: '#8a4b30', art: `<path d="M0 0h80v80H0z" fill="#6b3a2a"/><circle cx="66" cy="34" r="24" fill="#a8512c"/><circle cx="68" cy="36" r="14" fill="#e08a3c"/><path d="M50 12l1.500 2M58 4l1 3M72 6l-1 3M46 26l2 1" stroke="#ffc56a" stroke-width="1.800" stroke-linecap="round"/>
<path d="M0 80q0-19 17-22l14-3h18l14 3q17 3 17 22z" fill="#8f8674"/><path d="M52 55l11 3q17 3 17 22H54z" fill="#736b5b"/><path d="M20 57l9-2 3 14h16l3-14 9 2-2 23H22z" fill="#5a3523"/><path d="M27 72h26" stroke="#7d4d33" stroke-width="1.500" stroke-dasharray="3 2"/>
${kopf({ haut: '#cf9474', schatten: '#ab6e50', lippe: '#7c3d2c', brauen: '#8d3f1d', auge: '#3a2a1e', breit: 112, braue: 'M29.500 34.500l7.500-.8M43 33.700l7.500.8' })}
<path d="M24 24q0-14 16-14.500T56 24z" fill="#cf9474"/><path d="M46 11q10 3 10.400 13H48q1-8-2-13z" fill="#ab6e50"/><path d="M30 15q5-3.500 10-3.300" stroke="#ecc0a4" stroke-width="2" fill="none" stroke-linecap="round"/>
<path d="M23 39q2 6 5 7 5-3.500 12-1.800 7-1.700 12 1.800 3-1 5-7 2 15-4 21-6 9-13 10-7-1-13-10-6-6-4-21z" fill="#a84a20"/><path d="M57 39q2 15-4 21-6 9-13 10 9-9 9-24.500l3 .5q3-1 5-7z" fill="#853616"/><path d="M36 50q4 1.500 8 0" stroke="#5e2411" stroke-width="1.600" fill="none" stroke-linecap="round"/><path d="M32 54l2 8M40 55v10M48 54l-2 8" stroke="#c9683a" stroke-width="1.200" stroke-linecap="round"/>` },
  // Stollenbogen, rotes Kopftuch, Locken, Ruß auf der Wange
  flinz: { back: '#3f3a3a', art: `<path d="M0 0h80v80H0z" fill="#4c4543"/><path d="M8 80V34Q10 6 40 5t32 29v46z" fill="#2b2728"/><path d="M8 34l6 2M13 18l5 4M25 8l3 6M55 8l-3 6M67 18l-5 4M72 34l-6 2" stroke="#6d625c" stroke-width="2"/><circle cx="64" cy="26" r="3" fill="#ffd27a"/><circle cx="64" cy="26" r="7" fill="#ffd27a" opacity=".22"/>
<path d="M8 80q0-14 13-18l12-4h14l12 4q13 4 13 18z" fill="#4e5f74"/><path d="M50 59l9 3q13 4 13 18H53z" fill="#3c4a5c"/><path d="M24 62l4-1v19h-5zM56 62l-4-1v19h5z" fill="#c98a3a"/>
<path d="M22 30q-5 8-1 14-3 5 2 9 1 5 7 5V26zM58 30q5 8 1 14 3 5-2 9-1 5-7 5V26z" fill="#2e1d18"/>
${kopf({ haut: '#a96f4c', schatten: '#875334', lippe: '#6d2f28', brauen: '#2a1914', auge: '#1f1613', breit: 94, mund: 'M35 48q4 .3 9.500-1.500' })}
<path d="M46 42q3-1.500 6 0-.5 3-3.500 3.500-2.500-1-2.500-3.500z" fill="#2b2322" opacity=".5"/><path d="M29 29q3-1 5 0" stroke="#2b2322" stroke-width="2" opacity=".35"/>
<path d="M23 29q-1-17 17-18 18 1 17 18-17-6-34 0z" fill="#b83a2b"/><path d="M45 11.700Q57.500 14 57 29q-5-2-9-2.500 2-8-3-14.800z" fill="#8f2a1f"/><path d="M56 26l9-4-1 6 4 4-10-1z" fill="#a23224"/><path d="M29 20h.1M35 16h.1M41 20h.1M36 24h.1M48 23h.1" stroke="#f0cfa0" stroke-width="2" stroke-linecap="round"/>
<path d="M25 28q3 3 1.500 7M55 28q-3 3-1.500 7" stroke="#2e1d18" stroke-width="2.600" fill="none" stroke-linecap="round"/>` },
  // Schrotthaufen, Schweißerbrille, Schnauzbart, geflickte Jacke
  krahl: { back: '#8d8168', art: `<path d="M0 0h80v80H0z" fill="#a39678"/><circle cx="12" cy="30" r="10" fill="none" stroke="#7d7157" stroke-width="5"/><path d="M12 16v5M12 39v5M-2 30h5M21 30h5M2 20l4 4M22 40l-4-4M22 20l-4 4M2 40l4-4" stroke="#7d7157" stroke-width="4"/><path d="M58 50V14h7v36zM68 50V26h12v24z" fill="#8a7d61"/><path d="M58 22h7M58 32h7M72 32v14" stroke="#6b604a" stroke-width="1.500"/>
<path d="M9 80q0-14 12-18l12-4h14l12 4q12 4 12 18z" fill="#54606a"/><path d="M50 59l9 3q12 4 12 18H53z" fill="#414b54"/><path d="M15 68l9-2 1 9-9 2z" fill="#a8623a"/><path d="M15 68l9-2 1 9-9 2z" fill="none" stroke="#e0c08a" stroke-width=".9" stroke-dasharray="1.500 1.500"/><path d="M33 58l7 7 7-7 2 3-7 10h-4l-7-10z" fill="#c8b48a"/>
<path d="M24 26q-5 6-3 14l5 3V26zM56 26q5 6 3 14l-5 3V26z" fill="#8d8a80"/>
${kopf({ haut: '#d8a888', schatten: '#b7836a', lippe: '#8f5341', brauen: '#77746a', auge: '#33463f', breit: 86, braue: 'M30.500 32.500q3-3 6.500-.3M43 32.200q4-2.500 6.500.8' })}
<path d="M28 47.500q3 3 7 1.500 3-3.500 5-2.500 2-1 5 2.500 4 1.500 7-1.500-1 5-7 5-3 0-5-2-2 2-5 2-6 0-7-5z" fill="#8d8a80"/><path d="M31 41.500l3 .8M49 41.500l-3 .8" stroke="#a87659" stroke-width=".9"/>
<path d="M25 28q-3-9 2-13-2-3 1-5 3 1 5 1 3-4 7-3 4-1 6 2 4-2 6 1 4 3 2 6 4 4 1 11-15-6-30 0z" fill="#a5a297"/>
<path d="M23 24q17-7 34 0v4q-17-6-34 0z" fill="#3a3229"/><rect x="26.500" y="18" width="12.500" height="10.500" rx="5" fill="#8b5a33"/><rect x="41" y="18" width="12.500" height="10.500" rx="5" fill="#8b5a33"/><circle cx="32.700" cy="23.200" r="3.700" fill="#1e2a2c"/><circle cx="47.300" cy="23.200" r="3.700" fill="#1e2a2c"/><path d="M31 24.500l3-3M45.600 24.500l3-3" stroke="#6fa08f" stroke-width="1.100"/>` },
  // Rollbahn, hoher Zopf, Sprechgarnitur, helles Jackett mit Anstecker
  serrano: { back: '#8b83a8', art: `<path d="M0 0h80v80H0z" fill="#c69fa0"/><path d="M0 0h80v26q-40 9-80 0z" fill="#9088b4"/><path d="M0 46h80v34H0z" fill="#6c6684"/><path d="M34 46h12l22 34H12z" fill="#524d68"/><path d="M39.500 48h1l.6 5h-2.200zM38.500 58h3l1 8h-5z" fill="#efe9d6"/><path d="M60 14l14-5-4 6 5 3-7 1z" fill="#efe9d6"/>
<path d="M52 16q14 4 11 24 0 8-5 12 2-14-3-24z" fill="#3b211a"/>
<path d="M8 80q0-15 13-18l12-4h14l12 4q13 3 13 18z" fill="#e4dccb"/><path d="M50 59l9 3q13 3 13 18H53z" fill="#c3b9a6"/><path d="M33 58l7 9 7-9 4 3-9 19h-4l-9-19z" fill="#6d4bb0"/><path d="M57 69l5-2 5 2-5 1.500z" fill="#d6b25c"/>
${kopf({ haut: '#c68c63', schatten: '#a36b46', lippe: '#9c3d3a', brauen: '#331c15', auge: '#2b1a12', breit: 92, mund: 'M35 47.500q5 3 10-.5' })}
<path d="M24.500 33q-3-20 15.500-21 18.500 1 15.500 21l-2 1q0-8-6-13-10 7-20 6-1 3-1 7z" fill="#4a2a20"/><path d="M30 17q6-4 14-2" stroke="#7a4a37" stroke-width="1.700" fill="none" stroke-linecap="round"/><circle cx="54" cy="16" r="4" fill="#6d4bb0"/>
<path d="M24 34Q22 10 41 9" stroke="#efe9d6" stroke-width="2.200" fill="none"/><rect x="21" y="31" width="6.500" height="11" rx="3" fill="#efe9d6"/><path d="M24 42q1 8 9 9" stroke="#efe9d6" stroke-width="1.500" fill="none"/><circle cx="34" cy="51" r="1.700" fill="#6d4bb0"/><circle cx="54.500" cy="42.500" r="1.200" fill="#d6b25c"/>` },
  // Werktor, dunkler Vollbart, Barett, Schutzweste
  aydar: { back: '#69707f', art: `<path d="M0 0h80v80H0z" fill="#7d8494"/><path d="M0 0h10v80H0zM16 0h10v80H16zM54 0h10v80H54zM70 0h10v80H70z" fill="#6a7080"/><path d="M0 12h80v5H0z" fill="#d9a83e"/><path d="M4 12l5 5h5l-5-5zM20 12l5 5h5l-5-5zM52 12l5 5h5l-5-5zM68 12l5 5h5l-5-5z" fill="#2c2f38"/>
<path d="M3 80q0-17 15-20l14-4h16l14 4q15 3 15 20z" fill="#4a4460"/><path d="M50 56.500l12 3.500q15 3 15 20H54z" fill="#383349"/><path d="M21 60l8-3 4 9h14l4-9 8 3 1 20H20z" fill="#23222c"/><path d="M25 71h10v6H25zM45 71h10v6H45z" fill="#34323f"/><path d="M37 60h6v6h-6z" fill="#9a6cf0"/>
${kopf({ haut: '#b87f59', schatten: '#94603f', lippe: '#6d362a', brauen: '#17120f', auge: '#1b1411', breit: 104, braue: 'M30 33.600q3.500-1.800 7.300.2M42.700 33.800q3.800-2 7.300-.2' })}
<path d="M24.500 35q2 6 4 8.500 5-1.500 7-.5 2.500 1.500 4.500 1.500T44.500 43q2-1 7 .5 2-2.500 4-8.500.8 12-5 17.500-4.500 5-10.500 5t-10.500-5q-5.800-5.500-5-17.500z" fill="#211915"/><path d="M36 48.500q4 1.200 8 0-4 2.500-8 0z" fill="#9b5a48"/>
<path d="M23 25q0-14 20-15 20 0 19 9 0 6-9 6-15-2-30 0z" fill="#5a3f93"/><path d="M43 10q20 0 19 9 0 6-9 6 2-9-10-15z" fill="#442e73"/><path d="M23.500 23.500q16-3.500 32 0v3q-16-3.500-32 0z" fill="#1f1b2a"/><path d="M29 14.500h7l-1 6-2.500 1.500-2.500-1.500z" fill="#d6b25c"/>` },
  // Funkwellen, weißblondes Haar auf einer Seite kurz, große Kopfhörer
  lindqvist: { back: '#2f3350', art: `<path d="M0 0h80v80H0z" fill="#2d3150"/><path d="M0 30q5-14 10 0t10 0 10 0 10 0 10 0 10 0 10 0 10 0" stroke="#6b62b8" stroke-width="1.600" fill="none"/><path d="M0 48q8-26 16 0t16 0 16 0 16 0 16 0" stroke="#4a4a80" stroke-width="1.600" fill="none"/><path d="M0 14h80" stroke="#4a4a80" stroke-width="1" stroke-dasharray="2 4"/>
<path d="M53 18q9 6 7 24 2 12-4 20l-9-2z" fill="#cfc7b0"/>
<path d="M9 80q0-14 12-18l12-4h14l12 4q12 4 12 18z" fill="#20222f"/><path d="M50 59l9 3q12 4 12 18H53z" fill="#171923"/><path d="M31 57q9 6 18 0l2 6q-11 7-22 0z" fill="#3b3f57"/><path d="M40 67v13" stroke="#9a6cf0" stroke-width="1.500"/>
${kopf({ haut: '#f0d3c0', schatten: '#d1a794', lippe: '#b0606a', brauen: '#b9ad92', auge: '#4b7fa0', breit: 90, mund: 'M36.500 48.300q3.500.8 7 0' })}
<path d="M26 32q-2-10 3-15l5-2-3 10q-3 2-3 8z" fill="#a89f88"/><path d="M29 17q8-8 20-4 10 4 9.500 20 1 14-2.500 21-3-8-3-18 0-7-6-12-8 1-15-1z" fill="#ece5cf"/><path d="M36 15q9-3 15 4 4 6 4 14" stroke="#fffaf0" stroke-width="1.500" fill="none" stroke-linecap="round"/>
<path d="M23 34Q20 8 40 8t17 26" stroke="#14151d" stroke-width="3.600" fill="none"/><rect x="18" y="29" width="10" height="17" rx="4.500" fill="#14151d"/><rect x="52.500" y="29" width="10" height="17" rx="4.500" fill="#0e0f16"/><rect x="20" y="32.500" width="3.500" height="10" rx="1.700" fill="#9a6cf0"/><rect x="57" y="32.500" width="3.500" height="10" rx="1.700" fill="#7450c4"/>` },
};
