// Rechnet dieselben Partien in Node und in jedem Browser und vergleicht die Prüfsummen. Nur wenn alle gleich sind,
// können Geräte mit verschiedenen Browsern gegeneinander spielen.
//   node e2e/gleichlauf.mjs [chromium firefox webkit]     MINUTEN=10 rechnet länger
import { build } from 'esbuild';
import * as pw from 'playwright';

const namen = process.argv.slice(2).length ? process.argv.slice(2) : ['chromium', 'firefox', 'webkit'], minuten = Number(process.env.MINUTEN ?? 10);
const { outputFiles: [js] } = await build({ entryPoints: ['tests/partie.ts'], bundle: true, write: false, format: 'iife', globalName: 'Partie', target: 'es2022' });
const soll = new Function(`${js.text}; return Partie.partien(${minuten});`)();
let schlecht = 0;
await Promise.all(namen.map(async name => {
  const b = await pw[name].launch(), p = await b.newPage(), t = Date.now();
  await p.addScriptTag({ content: js.text });
  const ist = await p.evaluate(m => Partie.partien(m), minuten);
  soll.forEach((z, i) => { const ok = z === ist[i]; if (!ok) { schlecht++; console.log(`  Node:   ${z}\n  ${name}: ${ist[i]}`); } console.log(`${ok ? 'gleich  ' : 'ANDERS  '} ${name} ${b.version()}  ${z.split(':')[0]}`); });
  console.log(`${name}: ${((Date.now() - t) / 1000).toFixed(1)} s`);
  await b.close();
}));
if (schlecht) { console.log(`${schlecht} Partien laufen auseinander`); process.exit(1); }
