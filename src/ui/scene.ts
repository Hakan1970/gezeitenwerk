/** Titelszene: Küste bei Nacht mit Leuchtfeuer und auflaufendem Wasser */
const wave = (y: number, a: number, w: number): string => { let d = `M${-w * 2} ${y}`; for (let x = -w * 2; x < 1200 + w * 2; x += w) d += `q${w / 4} ${-a} ${w / 2} 0t${w / 2} 0`; return `${d}V900H${-w * 2}z`; };

export const SCENE = `<svg class="scene" viewBox="0 0 1200 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#07202b"/><stop offset=".55" stop-color="#17505a"/><stop offset=".85" stop-color="#b98a55"/><stop offset="1" stop-color="#e7bf83"/></linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b6a72"/><stop offset=".3" stop-color="#0f414d"/><stop offset="1" stop-color="#081f2a"/></linearGradient>
<linearGradient id="beam" x1="0" x2="1"><stop offset="0" stop-color="#fff2c9" stop-opacity=".75"/><stop offset="1" stop-color="#fff2c9" stop-opacity="0"/></linearGradient>
</defs>
<rect y="-900" width="1200" height="901" fill="#07202b"/><rect width="1200" height="480" fill="url(#sky)"/>
<g class="moon"><g fill="none" stroke="#f4efe2" stroke-opacity=".16"><circle cx="560" cy="330" r="92"/><circle cx="560" cy="330" r="132" stroke-dasharray="2 8"/><circle cx="560" cy="330" r="176"/><path d="M560 130v400M360 330h400" stroke-dasharray="1 7"/></g>
<circle cx="560" cy="330" r="54" fill="#f6e7c4"/><path d="M560 276a54 54 0 0 1 0 108a70 70 0 0 0 0-108z" fill="#d9c08e"/></g>
<path d="M0 470l120-26 90 14 130-30 120 34 150-12 130 20 160-34 120 22 180-20v70H0z" fill="#35606a"/>
<path d="M0 492l200-20 170 14 200-10 190 12 180-18 260 16v360H0z" fill="#7b6a4c"/>
<path d="M0 520l240-16 220 18 260-14 200 14 280-12v340H0z" fill="#574f40"/>
<g class="tower"><g class="beam"><path d="M700 372L1250 300v150z" fill="url(#beam)"/></g>
<g fill="#0c2a35"><path d="M686 388h28l12 138h-52z"/><path d="M682 384h36v7h-36z"/><path d="M688 362h24v22h-24z" fill="#ffe9ad"/><path d="M684 362l16-14 16 14z"/><path d="M640 506h118l12 24H630z"/></g>
<path d="M680 440h40l1.500 16h-43z" fill="#2fc6b5"/></g>
<g fill="#f3ece0"><path d="M588 540l6-34 9-8 8 12-2 30z"/><path d="M604 540l8-22 8 2 2 20z" fill="#c9d8d4"/><path d="M400 544l5-22 8-5 5 9v18z" fill="#c9d8d4"/><path d="M842 540l8-40 12-10 9 16-3 34z"/><path d="M864 540l8-22 9 4 1 18z" fill="#c9d8d4"/></g>
<g class="tidewater"><path class="w1" d="${wave(520, 7, 200)}" fill="#2b8a8c" opacity=".55"/><path class="w2" d="${wave(534, 8, 260)}" fill="url(#sea)" opacity=".9"/><path class="w3" d="${wave(560, 9, 320)}" fill="#0a2835" opacity=".8"/></g>
</svg>`;
