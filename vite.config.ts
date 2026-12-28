import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

// "--mode single" packt das ganze Spiel in eine einzige HTML-Datei.
export default defineConfig(({ mode }) => ({
  base: './',
  // Fassung für den Mehrspieler: Beide Geräte müssen denselben Bau haben. Auf GitHub der Commit, sonst ein fester Name.
  define: { __BAU__: JSON.stringify((process.env.GITHUB_SHA ?? 'lokal').slice(0, 10)) },
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', chunkSizeWarningLimit: 1200 },
  // Die Rechner von GitHub sind deutlich langsamer als ein PC: fünf Sekunden je Test reichen dort nicht immer
  test: { include: ['tests/**/*.test.ts'], testTimeout: 20_000 },
}));
