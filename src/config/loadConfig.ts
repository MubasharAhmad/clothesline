import artJson from './art.json';
import audioJson from './audio.json';
import balanceJson from './balance.json';
import displayJson from './display.json';
import featuresJson from './features.json';
import layoutJson from './layout.json';
import saveJson from './save.json';
import type { Check } from './schema';
import {
  type ArtConfig,
  artSchema,
  type AudioConfig,
  audioSchema,
  type BalanceConfig,
  balanceSchema,
  type DisplayConfig,
  displaySchema,
  type FeaturesConfig,
  featuresSchema,
  type LayoutConfig,
  layoutSchema,
  type SaveConfig,
  saveSchema,
} from './schemas';

export interface GameConfig {
  balance: BalanceConfig;
  display: DisplayConfig;
  layout: LayoutConfig;
  features: FeaturesConfig;
  art: ArtConfig;
  audio: AudioConfig;
  save: SaveConfig;
}

export interface RawConfig {
  balance: unknown;
  display: unknown;
  layout: unknown;
  features: unknown;
  art: unknown;
  audio: unknown;
  save: unknown;
}

/** Checks one config file; errors start with the file name, e.g. "display.json.maxRenderScale must be ...". */
export function checkConfigFile<T>(fileName: string, raw: unknown, check: Check<T>): T {
  return check(raw, fileName);
}

/** Checks raw config data and returns it typed. Throws ConfigError on the first problem. */
export function parseConfig(raw: RawConfig): GameConfig {
  return {
    balance: checkConfigFile('balance.json', raw.balance, balanceSchema),
    display: checkConfigFile('display.json', raw.display, displaySchema),
    layout: checkConfigFile('layout.json', raw.layout, layoutSchema),
    features: checkConfigFile('features.json', raw.features, featuresSchema),
    art: checkConfigFile('art.json', raw.art, artSchema),
    audio: checkConfigFile('audio.json', raw.audio, audioSchema),
    save: checkConfigFile('save.json', raw.save, saveSchema),
  };
}

/** Loads and checks the config files bundled with the game. */
export function loadConfig(): GameConfig {
  return parseConfig({
    balance: balanceJson,
    display: displayJson,
    layout: layoutJson,
    features: featuresJson,
    art: artJson,
    audio: audioJson,
    save: saveJson,
  });
}
