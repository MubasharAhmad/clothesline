// @ts-check
import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Pure folders: game rules and layout must run without Phaser or a browser (AGENTS.md section 7).
const pureFolders = ['src/core/**/*.ts', 'src/layout/**/*.ts'];

export default tseslint.config(
  {
    ignores: ['dist/', 'coverage/', 'playwright-report/', 'test-results/', 'node_modules/'],
  },
  eslint.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      globals: { ...globals.browser },
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'no-console': 'error',
    },
  },
  {
    files: pureFolders,
    languageOptions: {
      // No browser globals in pure code.
      globals: {},
    },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [{ name: 'phaser', message: 'src/core and src/layout must not import Phaser.' }],
          patterns: [
            { group: ['phaser/*'], message: 'src/core and src/layout must not import Phaser.' },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'src/core and src/layout must not use window.' },
        { name: 'document', message: 'src/core and src/layout must not use document.' },
        { name: 'localStorage', message: 'src/core and src/layout must not use storage.' },
        { name: 'sessionStorage', message: 'src/core and src/layout must not use storage.' },
        { name: 'setTimeout', message: 'src/core and src/layout must not use timers.' },
        { name: 'setInterval', message: 'src/core and src/layout must not use timers.' },
        { name: 'requestAnimationFrame', message: 'src/core and src/layout must not use timers.' },
      ],
      'no-restricted-properties': [
        'error',
        {
          object: 'globalThis',
          property: 'window',
          message: 'src/core and src/layout must not use window.',
        },
        {
          object: 'globalThis',
          property: 'document',
          message: 'src/core and src/layout must not use document.',
        },
        {
          object: 'Math',
          property: 'random',
          message: 'Use the seeded PRNG from src/core/random.ts.',
        },
      ],
    },
  },
  {
    // Command line tools print their results.
    files: ['tools/**'],
    rules: { 'no-console': 'off' },
  },
  {
    files: ['**/*.js', '**/*.mjs'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: { ...globals.node } },
  },
  prettier,
);
