import { ESLint } from 'eslint';
import tseslint from 'typescript-eslint';
import { describe, expect, it } from 'vitest';

// Lints source text as if it lived at the given path, with the real eslint.config.js.
// Type-aware rules are switched off because the fake file is not on disk.
async function ruleIdsFor(filePath: string, code: string): Promise<string[]> {
  const eslint = new ESLint({ overrideConfig: [tseslint.configs.disableTypeChecked] });
  const [result] = await eslint.lintText(code, { filePath });
  return (result?.messages ?? []).map((m) => m.ruleId ?? 'fatal');
}

const forbidden = [
  "import { Game } from 'phaser';\nexport const g = Game;\n",
  'export const w = window.innerWidth;\n',
  'export const t = document.title;\n',
  'export const r = Math.random();\n',
];

describe('pure code lint boundary', () => {
  for (const folder of ['src/core', 'src/layout']) {
    for (const code of forbidden) {
      it(`rejects ${code.split('\n')[0] ?? ''} in ${folder}`, async () => {
        const ids = await ruleIdsFor(`${folder}/sample.ts`, code);
        expect(ids.some((id) => id.startsWith('no-restricted-'))).toBe(true);
      });
    }
  }

  it('allows Phaser in src/game', async () => {
    const ids = await ruleIdsFor('src/game/sample.ts', forbidden[0] ?? '');
    expect(ids.filter((id) => id.startsWith('no-restricted-'))).toEqual([]);
  });
});
