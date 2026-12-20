import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths so the same build works on a portal, a sub-folder or inside Capacitor.
  base: './',
  resolve: {
    // Path aliases (@core/*, @game/* and so on) come from tsconfig.json, so they are defined once.
    tsconfigPaths: true,
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    // Phaser alone is larger than Vite's default warning size.
    chunkSizeWarningLimit: 2000,
    rolldownOptions: {
      // The game, the level preview tool page (PLAN 5.7, D22) and the UI gallery (PLAN 8.1).
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        preview: fileURLToPath(new URL('tools/preview/index.html', import.meta.url)),
        uiGallery: fileURLToPath(new URL('tools/ui-gallery/index.html', import.meta.url)),
      },
      output: {
        // Keep Phaser in its own file so game code changes don't bust its cache.
        codeSplitting: {
          groups: [{ name: 'phaser', test: /node_modules[\\/]phaser/ }],
        },
      },
    },
  },
  server: {
    host: true,
  },
});
