import { defineConfig } from 'vite';

// Rutas relativas: funciona tanto en usuario.github.io como en usuario.github.io/repo/
export default defineConfig({
  base: './',
  build: { outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 800 },
});
