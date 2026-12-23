/**
 * Alle gesprochenen Zeilen der Geschichte als JSON, in der Reihenfolge der Kampagne. Eingabe für geschichte.py.
 *   node tools/ton/geschichte.mjs > /tmp/zeilen.json
 */
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const quelle = fileURLToPath(new URL('../../src/campaign/sprechtext.ts', import.meta.url));
const { outputFiles } = await build({ entryPoints: [quelle], bundle: true, format: 'esm', write: false });
const { sprechtexte } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));
console.log(JSON.stringify(sprechtexte(), null, 1));
