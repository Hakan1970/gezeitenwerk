import type { ChefId, SpeakerId } from '../shared/types';
import { CHEF_FACE } from './chef-portraits';

/**
 * Porträts der zehn Sprecher, 80er Raster. Flächige Zeichnung mit einem Licht von links oben:
 * erst Hintergrund, Schultern, Hals, Kopf, dann Schatten und wenige Linien. Uniformen, Mützen und
 * Schulterstücke sind frei erfunden.
 */
const FACE: Record<Exclude<SpeakerId, ChefId>, { back: string; art: string }> = {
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
<path d="M40 12l4 4.5-4 4.5-4-4.5z" fill="#d6b25c"/><path d="M37.400 18l2.600-3.200 2.600 3.200" stroke="#35595b" stroke-width="1.100" fill="none"/>` },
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
  hedda: { back: '#9a8468', art: `
<path d="M0 0h80v80H0z" fill="#a8916f"/><path d="M0 34l18-9 15 12 20-14 27 12v45H0z" fill="#8f7857"/><path d="M58 0h4v80h-4zM70 0h3v80h-3z" fill="#7d6848"/><path d="M55 14h25v4H55z" fill="#6c593d"/>
<path d="M6 80q0-15 13-19l14-5h14l14 5q13 4 13 19z" fill="#b5562b"/><path d="M48 56l13 5q13 4 13 19H51z" fill="#974421"/>
<path d="M20 61.500l5-2 3 20.500h-6zM60 61.500l-5-2-3 20.500h6z" fill="#dcd6b4"/>
<path d="M32.500 49h15v10q-7.500 7-15 0z" fill="#b58063"/><path d="M29.500 58l3.500-3q7 9 14 0l3.500 3-5 9q-5.500 2.500-11 0z" fill="#4c4f49"/><path d="M40 67.500V80" stroke="#7c3719" stroke-width="1.400"/>
<path d="M25 30q-2 12 2.500 21l4 3-1-24zM55 30q2 12-2.500 21l-4 3 1-24z" fill="#8f4a2c"/>
<path d="M27 25h26l.5 13q-.5 8.500-6 13.500-3.500 3.500-7.500 3.500t-7.500-3.500q-5.500-5-6-13.500z" fill="#d7a585"/><path d="M45 25h8l.5 13q-.5 8.500-6 13.500-3.500 3.500-7.500 3.500 6.500-7 6.500-17z" fill="#bd876a"/>
<path d="M26.500 29q-1 9 1.500 17l2.500 4q-1.500-10-.5-20zM53.500 29q1 9-1.500 17l-2.500 4q1.500-10 .5-20z" fill="#a9583a"/><path d="M27.800 33q-.4 6 1 11" stroke="#d9b49a" stroke-width=".9" fill="none"/>
<path d="M31 33.600q3-2 6-.8M43 32.800q3-1.200 6 .8" stroke="#7c4028" stroke-width="1.700" fill="none" stroke-linecap="round"/>
<path d="M31.200 37.300q2.700-2.300 5.400 0-2.700 1.500-5.400 0zM43.400 37.300q2.700-2.300 5.400 0-2.700 1.500-5.400 0z" fill="#f1e7da"/><circle cx="34.100" cy="37" r="1.300" fill="#33423a"/><circle cx="46.100" cy="37" r="1.300" fill="#33423a"/><path d="M30.900 37q3-2.500 5.900.2M43.200 37.200q2.900-2.700 5.900-.2" stroke="#53301f" stroke-width="1.200" fill="none"/>
<path d="M31.200 40q2.400 1.100 4.700.3M44.200 40.300q2.400.8 4.700-.3" stroke="#aa7255" stroke-width=".9" fill="none"/><path d="M29.700 38l-1.500 1.200M50.300 38l1.500 1.200" stroke="#aa7255" stroke-width=".8"/>
<path d="M40.400 36.500l1.500 6.500q-1.500 1.100-3.500.4" stroke="#a16a4d" stroke-width="1.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M35.500 48.200q4.500 1.300 9-.4" stroke="#8c4a37" stroke-width="1.700" fill="none" stroke-linecap="round"/><path d="M34.200 45.500q-.8 1.500 0 3" stroke="#aa7255" stroke-width=".9" fill="none"/>
<path d="M45 44.500q2.500-2 4.800-1.800.2 1.800-1 2.600-2 .6-3.800-.8z" fill="#5e4a3b" opacity=".35"/>
<path d="M22.500 27q0-18.500 17.500-19 17.500.5 17.500 19z" fill="#e0b13c"/><path d="M43 8.200Q57.300 10 57.500 27H48q1-11-5-18.800z" fill="#bd8f28"/><path d="M37.500 8h5l1 7h-7z" fill="#c99c30"/>
<path d="M19.500 26.500q20.500-6.500 41 0l-.5 4q-20-5.500-40 0z" fill="#a87d20"/>
<path d="M34 14.500h12v9H34z" fill="#3d3b36"/><circle cx="40" cy="19" r="3.900" fill="#fff3cb"/><circle cx="40" cy="19" r="2.100" fill="#ffd873"/><path d="M27 24.500q1-8 6-11.500" stroke="#f3d27a" stroke-width="1.500" fill="none" stroke-linecap="round"/>` },
  kolb: { back: '#83808f', art: `
<path d="M0 0h80v80H0z" fill="#8d8a9c"/><path d="M0 0h80v30q-40-9-80 0z" fill="#a5a3b2"/><path d="M8 0h5v80H8z" fill="#5d5b6b"/><path d="M0 52h80v28H0z" fill="#75727f"/>
<path d="M1 80q1-16 15-20l16-5h16l16 5q14 4 15 20z" fill="#474356"/><path d="M50 55.500l14 4.500q14 4 15 20H54z" fill="#383445"/>
<path d="M13 62l13-4 4 22H17z" fill="#5f5a75"/><path d="M59 66h11v7H59z" fill="#8f78c9"/><path d="M61 68.500h7M61 70.700h5" stroke="#2d293a" stroke-width=".9"/>
<path d="M31 50h18v9l-9 8-9-8z" fill="#a26c4d"/><path d="M27.500 58l4.500-4 8 11 8-11 4.500 4-6.500 12-6-4-6 4z" fill="#2d293a"/><path d="M40 66v14" stroke="#25212f" stroke-width="1.400"/>
<path d="M24.500 32q-3-.5-2.200 4.500t4 5zM55.500 32q3-.5 2.200 4.500t-4 5z" fill="#a87253"/>
<path d="M25 25h30l.8 14q-.3 8.500-5.300 13.500-4.500 4.500-10.500 4.500t-10.500-4.500q-5-5-5.300-13.500z" fill="#c48c69"/><path d="M45.500 25H55l.8 14q-.3 8.500-5.300 13.500-4.500 4.500-10.500 4.500 7.500-7 7.500-18z" fill="#a87253"/>
<path d="M24.800 41q.6 7 4.700 11.500 4.500 4.500 10.500 4.500t10.500-4.500q4.100-4.500 4.700-11.500-2 5-5.200 6.500-5-2.500-10-2.500t-10 2.500q-3.200-1.500-5.200-6.500z" fill="#7d5943" opacity=".55"/>
<path d="M30 35q3.500-2 7-.4M43 34.600q3.500-1.600 7 .4" stroke="#3b2a22" stroke-width="2.300" fill="none" stroke-linecap="round"/>
<path d="M30.500 38.900q2.900-1.900 5.800 0-2.900 1.500-5.800 0zM43.700 38.900q2.900-1.900 5.800 0-2.900 1.500-5.800 0z" fill="#efe3d3"/><circle cx="33.800" cy="38.700" r="1.300" fill="#2a1f19"/><circle cx="46.800" cy="38.700" r="1.300" fill="#2a1f19"/><path d="M30.200 38.600q3.100-2.100 6.400.1M43.400 38.700q3.300-2.200 6.400-.1" stroke="#3b2519" stroke-width="1.300" fill="none"/>
<path d="M30.800 41.600q2.700 1.400 5.400.4M44 42q2.700 1 5.400-.4" stroke="#94613f" stroke-width="1" fill="none"/>
<path d="M40.700 37.500l2.300 6.300q-2 1.700-5.500.6" stroke="#8a5839" stroke-width="1.500" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M31.500 49q2.500-3.500 8.500-2.600 6-.9 8.500 2.600-2 .9-4 .3-2.500-.9-4.500-.2-2-.7-4.500.2-2 .6-4-.3z" fill="#3b2a22"/><path d="M36.500 51.700q4 1.500 7.500-.4" stroke="#7a4a36" stroke-width="1.400" fill="none" stroke-linecap="round"/>
<path d="M23.500 26.500Q22 10 40 9.500T56.500 26.500q-16.500-4.500-33 0z" fill="#38344a"/><path d="M42 9.500q15 1 14.500 17-4.500-1.300-9-1.800Q49 16 42 9.500z" fill="#2a2738"/><path d="M34.500 13.500h11v6.500h-11z" fill="#8f78c9"/><path d="M37 15l2 1.800-2 1.800M40.500 15l2 1.800-2 1.800" stroke="#f0ecf8" stroke-width="1.100" fill="none"/>
<path d="M22 27q15.500-7 34-1.500 3.500 1 2.500 3.500-17-5.500-36 1.500-2-1.500-.5-3.500z" fill="#1f1c2a"/>
<path d="M27 23.800q5-2 11-2.200l.5 3.600q-5 .3-10.500 2.200zM42 21.600q6 .2 11 2.200l-1 3.400q-5-1.700-9.500-2z" fill="#15131c"/><path d="M38 22.800h4" stroke="#15131c" stroke-width="1.200"/><path d="M29 24.700l4-1.300M44 23.300l4 .9" stroke="#77738d" stroke-width=".9"/>` },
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
  marrek: { back: '#8b8f86', art: `
<path d="M0 0h80v80H0z" fill="#9a9d92"/><path d="M52 0h28v80H52z" fill="#8a8e84"/><path d="M58 6h16v34H58z" fill="#c3c0aa"/><path d="M60 32l5-9 4 5 3-6 2 10z" fill="#8d8a70"/><path d="M60 14q6 4 13 1" stroke="#a5452f" stroke-width="1.2" fill="none"/>
<path d="M5 80q0-15 13-20l14-5h16l14 5q13 5 13 20z" fill="#3b5257"/><path d="M48 55l14 5q13 5 13 20H52z" fill="#2d4146"/>
<path d="M32 48h16v11l-8 9-8-9z" fill="#c1957d"/><path d="M30.500 56l9.500 11 9.500-11 4.500 3-9 13h-10l-9-13z" fill="#26383c"/><path d="M34 60l6 6.500 6-6.500" stroke="#c9a94f" stroke-width="1.300" fill="none"/>
<path d="M10 66l14-6 3 5-15 7zM70 66l-14-6-3 5 15 7z" fill="#c9a94f"/><path d="M15 67l3-1.300 1 2-3 1.300zM20 65l3-1.300 1 2-3 1.300zM65 67l-3-1.300-1 2 3 1.300zM60 65l-3-1.300-1 2 3 1.300z" fill="#2d4146"/>
<path d="M56 72h11v2H56z" fill="#a5452f"/><path d="M56 75h11v2H56z" fill="#c9a94f"/>
<path d="M24 32q-2-21 16-21.500 18 .5 16 21.500l-2 12-3 1H29l-3-1z" fill="#b9bab8"/><path d="M42 10.500q15 1.500 14 21.500l-2 12-3 1q3-20-9-34.500z" fill="#9b9d9d"/>
<path d="M27.500 26q12.500-6 25 0l.5 12q-.5 8-5.500 13.500-3.500 4-7.500 4t-7.500-4Q27.500 46 27 38z" fill="#dcb399"/><path d="M45 23.500q4 .5 7.500 2.500l.5 12q-.5 8-5.500 13.500-3.500 4-7.500 4 7-8 7-19z" fill="#c1957d"/>
<path d="M27 33q0-11 9-14.500 8 5.500 17 6.500V20q-5-8-13-8-12 0-15 13z" fill="#c9cac7"/><path d="M27.500 28q2-7 8-9.500M37 18q7 4.500 14.500 6" stroke="#8b8e8f" stroke-width=".9" fill="none"/>
<path d="M30 33.500l7 1.300M43 34.800l7-1.300" stroke="#7d7873" stroke-width="1.700" fill="none" stroke-linecap="round"/><path d="M39 31.500v2.500M41.300 31.800v2" stroke="#a87b64" stroke-width=".9"/>
<path d="M31 38.300q2.700-1.900 5.500 0-2.700 1.300-5.500 0zM43.500 38.300q2.800-1.900 5.500 0-2.800 1.300-5.500 0z" fill="#f0e8dc"/><circle cx="34" cy="38" r="1.200" fill="#3c4a50"/><circle cx="46" cy="38" r="1.200" fill="#3c4a50"/><path d="M30.500 38q3-2 6.200 0M43.300 38q3.200-2 6.200 0" stroke="#5d463b" stroke-width="1.200" fill="none"/>
<path d="M31 41.300q2.500 1.400 5 .4M44 41.700q2.500 1 5-.4M29.500 37l-1.500-.8M50.500 37l1.500-.8" stroke="#a87b64" stroke-width=".9" fill="none"/>
<path d="M40.500 37l1.500 7q-1.600 1.100-3.800.4" stroke="#a87358" stroke-width="1.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M34 44.500q-1.800 2-1.600 4.500M46 44.500q1.800 2 1.600 4.500" stroke="#b38770" stroke-width=".9" fill="none"/>
<path d="M35.500 49.800q4.500-1.300 9 0" stroke="#8c4d42" stroke-width="1.700" fill="none" stroke-linecap="round"/>` },
  weller: { back: '#b09a72', art: `
<path d="M0 0h80v80H0z" fill="#bba67e"/><path d="M0 0h22v80H0z" fill="#a8926a"/><path d="M3 8h13v9H3zM3 21h13v9H3zM3 34h13v9H3z" fill="#7f6d4e"/><path d="M7 12h5M7 25h5M7 38h5" stroke="#d9c9a2" stroke-width="1.300"/>
<path d="M3 80q0-14 13-19l15-5h18l15 5q13 5 13 19z" fill="#7a6a58"/><path d="M50 56l14 5q13 5 13 19H52z" fill="#665745"/>
<path d="M31 50h18v9l-9 9-9-9z" fill="#c98f74"/><path d="M29.500 57L40 68l10.500-11 4 3.500L44 80h-8L25.500 60.500z" fill="#ece5d4"/><path d="M37.500 67h5l1.500 13h-8z" fill="#8d3b2c"/><path d="M36.500 73l7-3M36.800 77.500l7-3" stroke="#d6b36a" stroke-width="1.300"/>
<path d="M29.500 57l-5 3 7 20h4zM50.500 57l5 3-7 20h-4z" fill="#5a4c3d"/><circle cx="60" cy="69" r="3.200" fill="#d6b36a"/><circle cx="60" cy="69" r="1.500" fill="#8a6d2f"/>
<path d="M22.500 33q-3 0-2 5.500t4.500 5.500zM57.500 33q3 0 2 5.500T55 44z" fill="#cd9277"/>
<path d="M23.500 26q16.500-8 33 0l.5 14q0 8-5.500 13-5 4.500-11.500 4.500T28.500 53Q23 48 23 40z" fill="#e6b495"/><path d="M46 22.500q6 1 10.500 3.500l.5 14q0 8-5.500 13-5 4.500-11.500 4.500 9.500-8 9.500-20z" fill="#cf9679"/>
<path d="M23 33q-2-14 8-18.500 9-4 18 0 10 4.500 8 18.500l-2 1q0-8-4-11-11-4-22 0-4 3-4 11z" fill="#8c6a45"/><path d="M32 17q8-3.500 17 .5M29 20q3-2.500 6-3" stroke="#b08a5d" stroke-width="1" fill="none"/>
<path d="M29.500 32.500q3.500-3.300 7.500-1.300M43 31.200q4-2 7.500 1.300" stroke="#7a5a39" stroke-width="1.700" fill="none" stroke-linecap="round"/>
<path d="M30.500 37.500q2.800-2.600 5.600 0M43.900 37.500q2.800-2.600 5.600 0" stroke="#3c2a1e" stroke-width="1.700" fill="none" stroke-linecap="round"/><path d="M29 38.500l-2-.8M29 40l-1.800.6M51 38.500l2-.8M51 40l1.800.6" stroke="#b97f63" stroke-width=".9"/>
<circle cx="30" cy="44" r="3" fill="#dd9579" opacity=".7"/><circle cx="50.500" cy="44" r="3" fill="#c47c63" opacity=".7"/>
<path d="M39 38q-3.500 6-1 7.300 2.500 1 5 0" stroke="#b5795c" stroke-width="1.400" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M33.500 48q6.500 5.500 13 0-1.500 5-6.500 5t-6.500-5z" fill="#fbf3e8"/><path d="M33 47.700q7 5 14 0" stroke="#94503b" stroke-width="1.300" fill="none" stroke-linecap="round"/><path d="M34 54.800q6 2.300 12 0" stroke="#bd8267" stroke-width=".9" fill="none"/>` },
  losch: { back: '#5d6474', art: `
<path d="M0 0h80v80H0z" fill="#697082"/><path d="M0 0h80v26H0z" fill="#565d6e"/><circle cx="14" cy="26" r="9" fill="#434958"/><circle cx="14" cy="26" r="3" fill="#8a91a3"/><circle cx="67" cy="26" r="9" fill="#434958"/><circle cx="67" cy="26" r="3" fill="#8a91a3"/><path d="M14 35q26 6 53 0" stroke="#3a2f2b" stroke-width="1.500" fill="none"/>
<path d="M8 80q0-15 12-19l13-5h14l13 5q12 4 12 19z" fill="#262a35"/><path d="M47 56l13 5q12 4 12 19H50z" fill="#1c1f28"/>
<path d="M33.500 48h13v11L40 68l-6.500-9z" fill="#c9a48f"/><path d="M32 56l8 11 8-11 3.500 3L45 80H35l-6.500-21z" fill="#f0eeea"/><path d="M37.800 66.500h4.400l1.800 13.500h-8z" fill="#5a4a86"/><path d="M32 56l-6 3.500 4 7-2.500 2.500L35 80h2zM48 56l6 3.500-4 7 2.500 2.500L45 80h-2z" fill="#343a48"/><path d="M55 72l7-1.500 1 4-7 1z" fill="#e9e6e0"/>
<path d="M27 32q-2.500 0-1.700 5t3.700 5zM53 32q2.500 0 1.700 5T51 42z" fill="#cda792"/>
<path d="M28.500 18.500h23l1.500 19.500q-.5 8-5.500 14-3.500 4.500-7.500 4.500T32.500 52Q27.500 46 27 38z" fill="#e5c6b2"/><path d="M44.500 18.500h7l1.500 19.500q-.5 8-5.500 14-3.500 4.500-7.500 4.500 6.500-8 6.500-19z" fill="#cda792"/>
<path d="M27 31q-1.500-18 13-18.500Q54.500 13 53 31l-1.500.5q.5-7-3-10.500Q38 23 31 20q-2.500 4-2.500 11.500z" fill="#4b433f"/><path d="M31 20q7-6 18 1M33 17.500q7-4 14 .5" stroke="#776b64" stroke-width=".9" fill="none"/>
<path d="M31 32.700q3-1.300 6-.3M43 32.400q3-1 6 .3" stroke="#4b433f" stroke-width="1.300" fill="none" stroke-linecap="round"/>
<path d="M31.300 37.300q2.500-2 5.200 0-2.600 1.500-5.200 0zM43.500 37.300q2.700-2 5.200 0-2.600 1.500-5.200 0z" fill="#f5f0ea"/><circle cx="34" cy="37" r="1.250" fill="#4d6070"/><circle cx="46" cy="37" r="1.250" fill="#4d6070"/><path d="M31 37q2.800-2.200 5.700 0M43.300 37q2.900-2.200 5.700 0" stroke="#5a4438" stroke-width="1" fill="none"/>
<path d="M29.500 34.500h8.500v6h-7q-1.500-1-1.500-6zM42 34.500h8.500q0 5-1.500 6h-7z" fill="#fff" fill-opacity=".13" stroke="#c9ced8" stroke-width="1"/><path d="M38 36h4M29.500 35.500l-2-.5M50.500 35.500l2-.5" stroke="#c9ced8" stroke-width="1"/>
<path d="M40.300 37l1.200 6.700q-1.300 1-3.200.4" stroke="#b08772" stroke-width="1.100" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M35.500 48.300q4 1.500 9-1" stroke="#96594e" stroke-width="1.400" fill="none" stroke-linecap="round"/><path d="M45.300 46q1.200.8.8 2.300" stroke="#b08772" stroke-width=".9" fill="none"/>` },
  jaro: { back: '#8a6f58', art: `
<path d="M0 0h80v80H0z" fill="#8d755f"/><path d="M0 8h16v32H0zM64 8h16v32H64z" fill="#c4d0cd"/><path d="M0 28l8-9 8 7v14H0zM64 26l7-6 9 9v11H64z" fill="#7f938f"/><path d="M16 4h4v40h-4zM60 4h4v40h-4z" fill="#6b5542"/>
<path d="M5 80q0-15 13-19l14-5h16l14 5q13 4 13 19z" fill="#35445f"/><path d="M48 56l14 5q13 4 13 19H52z" fill="#28354c"/><path d="M22 60l5-2 3 22h-7zM58 60l-5-2-3 22h7z" fill="#54678a"/><circle cx="26.500" cy="72" r="1.600" fill="#d2b06a"/><circle cx="53.500" cy="72" r="1.600" fill="#d2b06a"/>
<path d="M32 49h16v10q-8 8-16 0z" fill="#b98468"/><path d="M28.500 58l4-3.500q7.500 10 15 0l4 3.500q-3 9-11.500 10-8.500-1-11.500-10z" fill="#b5482f"/><path d="M37 66l6-.500 3 10-5-1.500-3 3z" fill="#97381f"/>
<path d="M25.500 32q-3 0-2 5t4 5zM54.500 32q3 0 2 5t-4 5z" fill="#bd876a"/>
<path d="M26.500 25h27l.5 13q-.5 8.500-6 13.500-4 4-8 4t-8-4Q26.500 46.500 26 38z" fill="#d9a686"/><path d="M45 25h8.500l.5 13q-.5 8.500-6 13.500-4 4-8 4 7-7 7-18z" fill="#bd876a"/>
<path d="M26 38q1 9 6 13.500 4 4 8 4t8-4q5-4.500 6-13.500-1 5-4 7-3.500-2-10-2t-10 2q-3-2-4-7z" fill="#8f4a2c" opacity=".55"/><path d="M26.500 29q-1 5 0 11l1.500 2V29zM53.500 29q1 5 0 11L52 42V29z" fill="#9a5030"/>
<path d="M30.500 34.200q3-2 6.300-.7M43.200 33.500q3.300-1.300 6.300.7" stroke="#7c4028" stroke-width="1.900" fill="none" stroke-linecap="round"/>
<path d="M31 38q2.700-2.200 5.400 0-2.700 1.500-5.400 0zM43.600 38q2.700-2.200 5.400 0-2.700 1.500-5.400 0z" fill="#f1e7da"/><circle cx="33.800" cy="37.800" r="1.300" fill="#33423a"/><circle cx="46.200" cy="37.800" r="1.300" fill="#33423a"/><path d="M30.700 37.800q3-2.400 5.900.1M43.400 37.900q2.900-2.500 5.900-.1" stroke="#532f1f" stroke-width="1.100" fill="none"/>
<path d="M31.200 41q2.300 1.300 4.700.3M44.200 41.300q2.400 1 4.700-.3" stroke="#a16a4d" stroke-width="1" fill="none"/><path d="M40.500 37l1.600 6.500q-1.600 1.200-3.700.4" stroke="#a16a4d" stroke-width="1.200" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M36 49.300q4 .8 8-.4" stroke="#84402f" stroke-width="1.500" fill="none" stroke-linecap="round"/>
<path d="M23 24q-2-12 17-13t17 13l-3 4H26z" fill="#2b3346"/><path d="M43 11q16 2 14 13l-3 4h-9q2-9-2-17z" fill="#1f2636"/><path d="M25 22.500h30V28H25z" fill="#8c2f22"/><path d="M24.500 27.500q15.500-4 31 0 1.500 4-1 4.500-14.500-4-29 0-2.500-.5-1-4.500z" fill="#161b27"/>
<path d="M33 18.500h14M35 16.500h10" stroke="#d2b06a" stroke-width="1.300" stroke-linecap="round"/><circle cx="40" cy="17.500" r="2.600" fill="#d2b06a"/><circle cx="40" cy="17.500" r="1.100" fill="#2b3346"/><path d="M30 46l2.500-1.500" stroke="#5b4236" stroke-width="1.600" stroke-linecap="round" opacity=".5"/>` },
};

export function portrait(id: SpeakerId | ChefId, cls = ''): HTMLElement {
  const f = id in CHEF_FACE ? CHEF_FACE[id as ChefId] : FACE[id as Exclude<SpeakerId, ChefId>], el = document.createElement('span');
  el.className = `face ${cls}`;
  el.style.background = f?.back ?? '#6d8b86';
  el.innerHTML = f ? `<svg viewBox="0 0 80 80" aria-hidden="true">${f.art}</svg>` : '';
  return el;
}
