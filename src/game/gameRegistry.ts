import type { GameConfig } from '@config/index';
import type { UrlFlags } from '@platform/urlFlags';
import type { Scene } from 'phaser';

const configKey = 'config';
const flagsKey = 'flags';

/** Stores the checked config where every scene can read it. */
export function setGameConfig(scene: Scene, config: GameConfig): void {
  scene.registry.set(configKey, config);
}

/** Reads the config that BootScene stored. */
export function getGameConfig(scene: Scene): GameConfig {
  const config: unknown = scene.registry.get(configKey);
  if (config === undefined) {
    throw new Error('Config is not loaded yet; BootScene must run first.');
  }
  // Safe: only setGameConfig writes this key, with a checked GameConfig.
  return config as GameConfig;
}

/** Reads the page address flags that main.ts stored (empty flags if none were stored). */
export function getUrlFlags(scene: Scene): UrlFlags {
  const flags: unknown = scene.registry.get(flagsKey);
  // Safe: only main.ts writes this key, with parsed UrlFlags.
  return flags === undefined ? { test: false } : (flags as UrlFlags);
}

export const urlFlagsKey = flagsKey;

/** Registry key for the render scale the frame-time monitor chose; the save (a later phase) stores it. */
export const renderScaleChoiceKey = 'renderScaleChoice';

/** The render scale the frame-time monitor lowered to, or undefined if it has not lowered it. */
export function getRenderScaleChoice(scene: Scene): number | undefined {
  const choice: unknown = scene.registry.get(renderScaleChoiceKey);
  return typeof choice === 'number' ? choice : undefined;
}
