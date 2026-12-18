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
    rollupOptions: {
      output: {
        // Keep Phaser in its own file so game code changes don't bust its cache.
        manualChunks: (id: string) => (id.includes('node_modules/phaser') ? 'phaser' : undefined),
      },
    },
  },
  server: {
    host: true,
  },
});
