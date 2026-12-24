import { defineConfig } from 'vitest/config';
import { assurerDecodeurs } from './tools/assets/copier-decodeurs';

// base relative : le build fonctionne aussi bien sur GitHub Pages que servi depuis un dossier.
export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'newship-decodeurs',
      configResolved(cfg) {
        if (process.env.VITEST) return;
        const r = assurerDecodeurs(cfg.root);
        if (r.copie) console.info('[newship] Décodeurs copiés dans', r.dest);
      },
    },
  ],
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 2500,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Certains tests bâtissent tout le village : 5 s ne suffisent pas sur une machine chargée.
    testTimeout: 30_000,
  },
});
