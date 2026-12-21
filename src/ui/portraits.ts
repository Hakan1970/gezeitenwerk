import type { SpeakerId } from '../shared/types';

/**
 * Porträts der vier Sprecher, 80er Raster. Flächige Zeichnung mit einem Licht von links oben:
 * erst Hintergrund, Schultern, Hals, Kopf, dann Schatten und wenige Linien. Uniformen, Mützen und
 * Schulterstücke sind frei erfunden.
 */
const FACE: Record<SpeakerId, { back: string; art: string }> = {
  brandt: { back: '#5f7f7c', art: `
<path d="M0 0h80v80H0z" fill="#6d8b86"/><path d="M0 46q20-7 40-3t40-5v42H0z" fill="#58766f"/>
<path d="M4 80q1-15 14-19l14-5h16l14 5q13 4 14 19z" fill="#2c4a4d"/><path d="M48 56l14 5q13 4 14 19H52z" fill="#223b3f"/>
<path d="M31 50h18v9l-9 10-9-10z" fill="#b98663"/><path d="M31 55l9 11 9-11 5 4-14 17-14-17z" fill="#dfe0d2"/><path d="M37.5 66h5l2 14h-9z" fill="#17282b"/>
<path d="M9 66l14-6 3 5-15 7z" fill="#d6b25c"/><path d="M12.5 67l12-5" stroke="#2c4a4d" stroke-width="1.3"/><path d="M71 66l-14-6-3 5 15 7z" fill="#b08f44"/><path d="M67.5 67l-12-5" stroke="#223b3f" stroke-width="1.3"/>
<path d="M25 30q-3 0-2 5t4 5zM55 30q3 0 2 5t-4 5z" fill="#bd8a68"/>
<path d="M25.5 24h29l.5 14q-.5 9-6 14-4 4.5-9 4.5T31 52q-5.5-5-6-14z" fill="#d3a27d"/><path d="M44 24h10.5l.5 14q-.5 9-6 14-4 4.5-9 4.5 7-6 7-16z" fill="#b98663"/>
<path d="M25 25h4q-.5 7-1.5 12-2-2-2.5-5zM55 25h-4q.5 7 1.5 12 2-2 2.5-5z" fill="#c9cbc4"/>
<path d="M30 34.5q3.5-2.8 7.5-.8M42.5 33.7q4-2 7.5.8" stroke="#dadbd3" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<path d="M31 38.2q2.8-2.2 5.6 0-2.8 1.4-5.6 0zM43.4 38.2q2.8-2.2 5.6 0-2.8 1.4-5.6 0z" fill="#efe6d6"/><circle cx="34.2" cy="37.9" r="1.25" fill="#2b2a2a"/><circle cx="46.2" cy="37.9" r="1.25" fill="#2b2a2a"/><path d="M30.8 37.9q3-2.3 6 .2M43.2 38.1q3-2.5 6-.2" stroke="#5c3f30" stroke-width="1.1" fill="none"/><path d="M31 41q2.5 1.3 5 .3M44 41.3q2.5 1 5-.3" stroke="#a87757" stroke-width=".9" fill="none"/>
<path d="M40.5 37l1.8 7q-1.8 1.2-4 .5" stroke="#9c6b4c" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M32 48.5q3.5-3.5 8-2 4.5-1.5 8 2-4 1.2-8 .7-4 .5-8-.7z" fill="#cfd0c8"/><path d="M36.5 51.3q3.5 1 7 0" stroke="#8a5a43" stroke-width="1.3" fill="none" stroke-linecap="round"/>
<path d="M20 20q1-10 20-11.5T60 20l-4.5 5.5h-31z" fill="#35595b"/><path d="M40 8.5Q59 10 60 20l-4.5 5.5H46q2-10-6-17z" fill="#294648"/>
<path d="M24.5 21.5h31V27h-31z" fill="#16282b"/><path d="M24 26.5q16-3.5 32 0 1 3.5-1.5 4.5-14-4.5-29 0-2.5-1-1.5-4.5z" fill="#101d20"/><path d="M27 28.3q12-2.6 23-.6" stroke="#3f5a5c" stroke-width="1" fill="none"/>
<path d="M40 12l4 4.5-4 4.5-4-4.5z" fill="#d6b25c"/><path d="M37.3 16.8q1.3-1.2 2.7 0t2.7 0" stroke="#35595b" stroke-width="1.1" fill="none"/>` },
  veit: { back: '#7d9a86', art: `
<path d="M0 0h80v80H0z" fill="#8ba48d"/><path d="M0 40q18 5 38 0t42 2v38H0z" fill="#748e79"/>
<path d="M7 80q0-14 12-17l14-5h14l14 5q12 3 12 17z" fill="#4a6a62"/><path d="M47 58l14 5q12 3 12 17H50z" fill="#3a554f"/>
<path d="M33 50h14v10q-7 7-14 0z" fill="#9a6544"/><path d="M29 60l4-3q7 8 14 0l4 3-6 8q-5 2-10 0z" fill="#2f4742"/><path d="M40 69v11" stroke="#2b413d" stroke-width="1.3"/>
<path d="M12 68l12-5 2.5 4.5-12.5 6z" fill="#c9b36a"/><path d="M68 68l-12-5-2.5 4.5 12.5 6z" fill="#a6924f"/>
<path d="M27 20h26v12H27z" fill="#b07850"/><path d="M26 27h28v13q-1 9-7 13.5-3.5 3-7 3t-7-3Q27 49 26 40z" fill="#bd8259"/><path d="M45 27h9v13q-1 9-7 13.5-3.5 3-7 3 7-6 7-17z" fill="#a26b46"/>
<path d="M24.5 33q-2.5-19 15-20.5Q58 11.5 55.5 33l-2.5 3q0-8-4-11.5-8 2.5-16.5.5-4.5 3-5 11z" fill="#2b201b"/><path d="M29 20q7-6 15-4.5" stroke="#4b382e" stroke-width="1.7" fill="none" stroke-linecap="round"/>
<path d="M31 33.3q3-1.8 6-.6M43.5 32.7q3-1.2 6 .6" stroke="#2b201b" stroke-width="1.9" fill="none" stroke-linecap="round"/>
<path d="M31.5 37.8q2.7-2.6 5.3 0-2.6 1.6-5.3 0zM43.7 37.8q2.7-2.6 5.3 0-2.6 1.6-5.3 0z" fill="#efe6d6"/><circle cx="34.4" cy="37.5" r="1.5" fill="#221813"/><circle cx="46.6" cy="37.5" r="1.5" fill="#221813"/>
<path d="M40.5 37l1.4 6.3q-1.5 1-3.3.3" stroke="#86543a" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M35.5 48.3q4.7 2.7 9.3-.6" stroke="#6d3d2c" stroke-width="1.5" fill="none" stroke-linecap="round"/>
<path d="M22 35Q19 8.5 40 8.5T58 35" stroke="#1d2b28" stroke-width="3.4" fill="none"/><path d="M25 26q2-14 15-14.3" stroke="#51635d" stroke-width="1" fill="none"/>
<rect x="18" y="29" width="9" height="15" rx="3.5" fill="#1d2b28"/><rect x="53" y="29" width="9" height="15" rx="3.5" fill="#14201e"/><path d="M20.5 32v9" stroke="#5d7069" stroke-width="1.4" stroke-linecap="round"/>
<path d="M22.5 43q1 9 11.5 9.5" stroke="#1d2b28" stroke-width="1.8" fill="none"/><rect x="32.5" y="50" width="6.5" height="4" rx="2" fill="#1d2b28"/>` },
  grat: { back: '#8f7462', art: `
<path d="M0 0h80v80H0z" fill="#a08370"/><path d="M0 50l22-14 14 9 18-13 26 17v31H0z" fill="#8a6c5a"/>
<path d="M0 80q0-17 14-21l16-5h20l16 5q14 4 14 21z" fill="#5d4a39"/><path d="M50 54l16 5q14 4 14 21H53z" fill="#4a3a2d"/>
<path d="M28 48h24v11q-12 9-24 0z" fill="#b37a5c"/><path d="M25 59l4-4q11 9 22 0l4 4-9 9H34z" fill="#3b2e24"/><path d="M40 68v12" stroke="#3b2e24" stroke-width="1.4"/><path d="M18 72h12v8H18zM50 72h12v8H50z" fill="#4f3e30"/>
<path d="M5 65l15-6 3 6-16 7z" fill="#a8402b"/><path d="M8 66.5l13-5M9.5 69.5l12.5-5" stroke="#e0c78f" stroke-width="1"/><path d="M75 65l-15-6-3 6 16 7z" fill="#86331f"/><path d="M72 66.5l-13-5M70.5 69.5l-12.5-5" stroke="#b79e6a" stroke-width="1"/>
<path d="M22.5 31q-3 0-2 5t4 5zM57.5 31q3 0 2 5t-4 5z" fill="#b37a5c"/>
<path d="M23 24h34l.5 16q0 7-4.5 12-5 6-13 6t-13-6q-4.5-5-4.5-12z" fill="#cd9674"/><path d="M46 24h11l.5 16q0 7-4.5 12-5 6-13 6 9-7 9-18z" fill="#b37a5c"/>
<path d="M23 41q1 7 5 11 5 6 12 6t12-6q4-4 5-11-2.5 4-6 4.5-3-2.5-11-2.5t-11 2.5q-3.5-.5-6-4.5z" fill="#6b4630"/><path d="M34.5 49.3q5.5-2 11 0-5.5 2.2-11 0z" fill="#b4705a"/>
<path d="M28.5 34.5l8.5 1M43 35.5l3-.4M48.8 34.7l3.2-.6" stroke="#54341f" stroke-width="2.7" fill="none" stroke-linecap="round"/><path d="M45.8 30.5l3 8.5" stroke="#f0c9ae" stroke-width="1.5" stroke-linecap="round"/>
<path d="M30 39.3q2.8-2 5.6 0-2.8 1.5-5.6 0zM44.4 39.3q2.8-2 5.6 0-2.8 1.5-5.6 0z" fill="#efe2d2"/><circle cx="33.2" cy="39.1" r="1.25" fill="#241811"/><circle cx="47.2" cy="39.1" r="1.25" fill="#241811"/><path d="M29.7 39q3-2.2 6.2 0M44.1 39q3-2.2 6.2 0" stroke="#2c1c13" stroke-width="1.4" fill="none"/>
<path d="M41 37l2.2 6.5q-2.2 1.6-5.4.6" stroke="#935d43" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M22 27q-1.5-13 4-15.5 14-4 28 0 5.5 2.5 4 15.5-18-5-36 0z" fill="#6e5a43"/><path d="M45 9.8q5 .5 9 1.7 5.5 2.5 4 15.5-5-1.5-10-2 2-9-3-15.2z" fill="#58472f"/><path d="M22 26q18-6 36 0" stroke="#4a3a28" stroke-width="1.4" fill="none"/>
<path d="M20.5 27.5q19.5-7.5 39 0l1 4Q40 25.5 19.5 31.5z" fill="#4a3a28"/><path d="M36.5 14h7l-1 6.5h-5z" fill="#a8402b"/><path d="M38.3 18.5l1.7-2.7 1.7 2.7" stroke="#e0c78f" stroke-width="1" fill="none"/>` },
  arn: { back: '#85819a', art: `
<path d="M0 0h80v80H0z" fill="#9a97ab"/><path d="M0 0h13v80H0zM19 0h5v80h-5z" fill="#8a879d"/><path d="M58 0h22v80H58z" fill="#a9a6b8"/>
<path d="M31 9q1-6 9-6t9 6-9 7-9-7z" fill="#3a2f33"/>
<path d="M9 80q0-14 12-18l13-5h12l13 5q12 4 12 18z" fill="#2f2c3b"/><path d="M46 57l13 5q12 4 12 18H48z" fill="#252330"/>
<path d="M34.5 48h11v11L40 68l-5.5-9z" fill="#c59a83"/><path d="M34 57l6 12 6-12 3 2-6 21h-6l-6-21z" fill="#e9e6e4"/><path d="M34 57l-6 3 3 8-2 2 8 10h2zM46 57l6 3-3 8 2 2-8 10h-2z" fill="#413d52"/><path d="M52 72h6v3h-6z" fill="#8f78c9"/>
<path d="M27 26q0-15 13-15t13 15l-.5 12q-1 8-6 13-3 3.5-6.5 3.5T33.5 51q-5-5-6-13z" fill="#e2bda6"/><path d="M45 13q8 4 8 13l-.5 12q-1 8-6 13-3 3.5-6.5 3.5 6-6 6.5-17z" fill="#cda28b"/>
<path d="M26 34q-3-22 14-23 17 1 14 23l-1.5 1q0-9-3-13Q44 16.5 40 16.5T30.5 22q-3 4-3 13z" fill="#3a2f33"/><path d="M40 11.5q-7 1.5-10.5 9M40 11.5q7 1.5 10.5 9" stroke="#66565a" stroke-width=".9" fill="none"/>
<path d="M30.5 31.7l6.5-1M43 30.7l6.5 1" stroke="#3a2f33" stroke-width="1.5" fill="none" stroke-linecap="round"/>
<path d="M31 36q2.7-2.4 5.5.2-2.8 1.4-5.5-.2zM43.5 36.2q2.8-2.6 5.5-.2-2.7 1.6-5.5.2z" fill="#f6f0ea"/><circle cx="34" cy="35.7" r="1.4" fill="#2c2733"/><circle cx="46" cy="35.7" r="1.4" fill="#2c2733"/><path d="M30.8 35.7q2.9-2.7 5.9.2M43.3 35.9q3-2.9 5.9-.2" stroke="#2c2126" stroke-width="1.2" fill="none"/>
<path d="M40.3 35l1.2 6.3q-1.2 1-2.9.4" stroke="#a87866" stroke-width="1.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M36 46.8q2.5-1.4 4-.6 1.5-.8 4 .6-4 2-8 0z" fill="#9c4a4c"/>
<circle cx="27" cy="41" r="1.2" fill="#e8e2d6"/><circle cx="53" cy="41" r="1.2" fill="#d2cbbd"/>` },
};

export function portrait(id: SpeakerId, cls = ''): HTMLElement {
  const f = FACE[id], el = document.createElement('span');
  el.className = `face ${cls}`;
  el.style.background = f?.back ?? '#6d8b86';
  el.innerHTML = f ? `<svg viewBox="0 0 80 80" aria-hidden="true">${f.art}</svg>` : '';
  return el;
}
