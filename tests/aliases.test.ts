import { describe, expect, it } from 'vitest';
import { aliasModules } from './aliases';

describe('path aliases', () => {
  it('resolve every src folder at runtime', () => {
    expect(Object.keys(aliasModules).sort()).toEqual([
      'config',
      'core',
      'game',
      'i18n',
      'layout',
      'meta',
      'platform',
      'services',
      'ui',
    ]);
  });
});
