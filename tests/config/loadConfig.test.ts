import { ConfigError, loadConfig, parseConfig, type RawConfig } from '@config/index';
import { describe, expect, it } from 'vitest';
import art from '../../src/config/art.json';
import audio from '../../src/config/audio.json';
import balance from '../../src/config/balance.json';
import display from '../../src/config/display.json';
import features from '../../src/config/features.json';
import save from '../../src/config/save.json';
import layout from '../../src/config/layout.json';

const good: RawConfig = { balance, display, layout, features, art, audio, save };

describe('config loading', () => {
  it('loads every config file', () => {
    const config = loadConfig();
    expect(config.balance.basketSlots).toBe(5);
    expect(config.display.maxRenderScale).toBe(2);
    expect(config.layout.regions.topBar.min).toBe(44);
    expect(config.features.ads).toBe(false);
    expect(config.art.colours.red.pattern).toBe('stripes');
    expect(config.audio.spriteUrl).toMatch(/\.wav$/);
  });

  it('names the file and field when a value has the wrong type', () => {
    const broken = { ...good, display: { ...display, maxRenderScale: 'two' } };
    expect(() => parseConfig(broken)).toThrow(ConfigError);
    expect(() => parseConfig(broken)).toThrow(
      'display.json.maxRenderScale must be a number, at least 1, at most 4, got "two"',
    );
  });

  it('reports a missing field', () => {
    const rest: Record<string, unknown> = { ...balance };
    delete rest.basketSlots;
    expect(() => parseConfig({ ...good, balance: rest })).toThrow(
      'balance.json.basketSlots must be a whole number, at least 1, at most 10, got nothing',
    );
  });

  it('rejects unknown keys so typos are caught', () => {
    expect(() => parseConfig({ ...good, features: { ...features, shpo: true } })).toThrow(
      'features.json.shpo is not a known setting',
    );
  });

  it('checks nested values and list entries', () => {
    const badColour = { ...display, backgroundColour: 'blue' };
    expect(() => parseConfig({ ...good, display: badColour })).toThrow(
      'display.json.backgroundColour must be a colour like "#8ecae6", got "blue"',
    );
    const badList = { ...balance, continueCoins: [900, -1] };
    expect(() => parseConfig({ ...good, balance: badList })).toThrow(
      'balance.json.continueCoins[1] must be a whole number, at least 0, got -1',
    );
    expect(() => parseConfig({ ...good, layout: null })).toThrow(
      'layout.json must be an object, got null',
    );
  });
});
