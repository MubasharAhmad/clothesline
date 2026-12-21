import type { GameConfig } from '@config/index';
import { newProgress, type Progress } from '@meta/progress';
import type { ResumeLevel } from '@meta/save/SaveData';
import { initialSettings, type Settings } from '@meta/settings';
import type { UrlFlags } from '@platform/urlFlags';
import type { Scene } from 'phaser';
import { ScreenManager } from './flow/ScreenManager';
import { Motion } from './fx/motion';
import type { SaveBridge } from './save/SaveBridge';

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

/** Registry key for the render scale the frame-time monitor chose; the save keeps it (PLAN 9.5). */
export const renderScaleChoiceKey = 'renderScaleChoice';

/** The render scale the frame-time monitor lowered to, or undefined if it has not lowered it. */
export function getRenderScaleChoice(scene: HasRegistry): number | undefined {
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

export interface HasRegistry {
  registry: Scene['registry'];
}

export const coinsKey = 'sessionCoins';

/** The player's coins, kept in the save (PLAN 9.3); the wallet replaces this in Phase 10. */
export function getSessionCoins(scene: HasRegistry): number {
  const coins: unknown = scene.registry.get(coinsKey);
  return typeof coins === 'number' ? coins : 0;
}

export function setSessionCoins(scene: HasRegistry, coins: number): void {
  scene.registry.set(coinsKey, coins);
}

export const introsKey = 'introsSeen';

/** Piece intros already shown; the save keeps them (PLAN 9.3). */
export function introSeen(scene: Scene, piece: string): boolean {
  const seen: unknown = scene.registry.get(introsKey);
  return Array.isArray(seen) && seen.includes(piece);
}

/** The piece intros already shown. */
export function getIntrosSeen(scene: HasRegistry): string[] {
  const seen: unknown = scene.registry.get(introsKey);
  return Array.isArray(seen) ? seen.filter((x): x is string => typeof x === 'string') : [];
}

export function markIntroSeen(scene: Scene, piece: string): void {
  const seen: unknown = scene.registry.get(introsKey);
  const list = Array.isArray(seen) ? (seen as unknown[]).filter((x) => typeof x === 'string') : [];
  if (!list.includes(piece)) scene.registry.set(introsKey, [...list, piece]);
}

export const progressKey = 'progress';

/** The player's progress; the save keeps it (PLAN 9.3). */
export function getProgress(scene: HasRegistry): Progress {
  const stored: unknown = scene.registry.get(progressKey);
  // Safe: only setProgress writes this key.
  return stored === undefined ? newProgress() : (stored as Progress);
}

export function setProgress(scene: HasRegistry, progress: Progress): void {
  scene.registry.set(progressKey, progress);
}

export const settingsKey = 'settings';
/** Game event sent after the settings change; screens lay themselves out again. */
export const settingsChangedEvent = 'settingsChanged';

/** The player's settings; bootGame stores the first ones from the page flags. */
export function getSettings(scene: HasRegistry): Settings {
  const stored: unknown = scene.registry.get(settingsKey);
  // Safe: only setSettings writes this key. Before bootGame sets them (unit tests), the defaults.
  return stored === undefined
    ? initialSettings({ reducedMotion: false, leftHanded: false, largeText: false })
    : (stored as Settings);
}

/** Stores new settings; bootGame listens and applies them (sound, motion, layout). */
export function setSettings(scene: HasRegistry, settings: Settings): void {
  scene.registry.set(settingsKey, settings);
}

/** Registry change event for the settings, for the code that applies them. */
export const settingsDataEvent = `changedata-${settingsKey}`;

export const resumeKey = 'resume';

/** The level left in the middle, offered on the next launch (PLAN 9.4); null when there is none. */
export function getResume(scene: HasRegistry): ResumeLevel | null {
  const stored: unknown = scene.registry.get(resumeKey);
  // Safe: only setResume and the save bridge write this key, with a checked ResumeLevel.
  return stored === undefined ? null : (stored as ResumeLevel | null);
}

export function setResume(scene: HasRegistry, resume: ResumeLevel | null): void {
  scene.registry.set(resumeKey, resume);
}

const saveBridgeKey = 'saveBridge';

/** The save bridge bootGame made; undefined in unit tests and before boot. */
export function getSaveBridge(scene: HasRegistry): SaveBridge | undefined {
  const stored: unknown = scene.registry.get(saveBridgeKey);
  // Safe: only setSaveBridge writes this key.
  return stored === undefined ? undefined : (stored as SaveBridge);
}

export function setSaveBridge(scene: HasRegistry, bridge: SaveBridge): void {
  scene.registry.set(saveBridgeKey, bridge);
}

const screensKey = 'screens';

/** The screen manager (PLAN 8.2), made the first time it is asked for. */
export function getScreens(scene: HasRegistry): ScreenManager {
  const stored: unknown = scene.registry.get(screensKey);
  if (stored instanceof ScreenManager) return stored;
  const screens = new ScreenManager();
  scene.registry.set(screensKey, screens);
  return screens;
}
