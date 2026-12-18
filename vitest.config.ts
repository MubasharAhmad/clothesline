import { defineConfig, mergeConfig } from 'vitest/config';
import viteConfig from './vite.config.ts';

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      include: ['tests/**/*.test.ts'],
      environment: 'node',
      coverage: {
        provider: 'v8',
        reporter: ['text', 'html'],
        include: ['src/**/*.ts'],
        exclude: ['src/main.ts'],
        // AGENTS.md section 10: at least 90% line coverage for pure code.
        thresholds: {
          'src/core/**': { lines: 90 },
          'src/layout/**': { lines: 90 },
        },
      },
    },
  }),
);
