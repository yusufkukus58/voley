import { defineConfig } from 'vite';

// Relative base so the build works from any folder (CrazyGames upload).
// esnext target: main.js uses top-level await to preload models.
export default defineConfig(({ mode }) => ({
  plugins: mode === 'crazygames' ? [{
    name: 'portal-no-pwa',
    transformIndexHtml(html) {
      return html.replace(/<link rel="manifest"[^>]*>/g, '');
    },
    async writeBundle({ dir }) {
      const { unlink } = await import('node:fs/promises');
      const { join } = await import('node:path');
      for (const name of ['sw.js', 'manifest.webmanifest']) {
        await unlink(join(dir, name)).catch(err => { if (err.code !== 'ENOENT') throw err; });
      }
    },
  }] : [],
  base: './',
  server: { port: 5180, watch: { ignored: ['**/*.zip', '**/android/**', '**/sunucu/**', '**/dist/**', '**/telefon/**'] } },
  build: { target: 'esnext' },
}));
