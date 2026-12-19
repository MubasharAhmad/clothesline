import { introNames } from '@core/index';
import { hasString } from '@i18n/index';
import { describe, expect, it } from 'vitest';
import { introDemoNames } from '../../src/game/views/pieces/introDemoNames';

// Every piece a level can introduce has a title, one sentence of rules and a demo (PLAN 6.2).
describe('piece intros', () => {
  for (const name of introNames) {
    it(`${name} has its strings and a demo`, () => {
      expect(hasString(`intro.${name}.title`)).toBe(true);
      expect(hasString(`intro.${name}.text`)).toBe(true);
      expect(introDemoNames as readonly string[]).toContain(name);
    });
  }
});
