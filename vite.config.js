import { defineConfig } from 'vite';

// Relative base so the build works from any folder (CrazyGames upload).
// esnext target: main.js uses top-level await to preload models.
export default defineConfig({
  base: './',
  server: { port: 5180 },
  build: { target: 'esnext' },
});
