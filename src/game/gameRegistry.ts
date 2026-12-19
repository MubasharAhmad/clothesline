import type { GameConfig } from '@config/index';
import type { UrlFlags } from '@platform/urlFlags';
import type { Scene } from 'phaser';
import { Motion } from './fx/motion';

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

const motionKey = 'motion';

/** The shared motion setting (step 4.9); made with the default the first time it is asked for. */
export function getMotion(scene: Scene): Motion {
  const stored: unknown = scene.registry.get(motionKey);
  if (stored instanceof Motion) return stored;
  const motion = new Motion();
  scene.registry.set(motionKey, motion);
  return motion;
}

/** Stores the motion setting main.ts made from the page flags and the system preference. */
export function setMotion(scene: { registry: Scene['registry'] }, motion: Motion): void {
  scene.registry.set(motionKey, motion);
}

const coinsKey = 'sessionCoins';

/** Coins won this session; the wallet in the save replaces this in Phases 9 and 10. */
export function getSessionCoins(scene: Scene): number {
  const coins: unknown = scene.registry.get(coinsKey);
  return typeof coins === 'number' ? coins : 0;
}

export function setSessionCoins(scene: Scene, coins: number): void {
  scene.registry.set(coinsKey, coins);
}

const introsKey = 'introsSeen';

/** Piece intros shown this session; the save keeps them from Phase 9 on. */
export function introSeen(scene: Scene, piece: string): boolean {
  const seen: unknown = scene.registry.get(introsKey);
  return Array.isArray(seen) && seen.includes(piece);
}

export function markIntroSeen(scene: Scene, piece: string): void {
  const seen: unknown = scene.registry.get(introsKey);
  const list = Array.isArray(seen) ? (seen as unknown[]).filter((x) => typeof x === 'string') : [];
  if (!list.includes(piece)) scene.registry.set(introsKey, [...list, piece]);
}
