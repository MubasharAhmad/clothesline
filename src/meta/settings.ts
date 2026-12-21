// The player's settings (FEATURES 16.1 item 16, PLAN 8.9). Sound, music, reduced motion,
// left-handed layout and large text apply at once; haptics, colour-blind patterns and the
// language are kept and wired in later phases (21, 16). The save keeps them from Phase 9 on.

export interface Settings {
  sound: boolean;
  music: boolean;
  haptics: boolean;
  /** Colour-blind patterns on clothes and tags (FEATURES 20). */
  patterns: boolean;
  reducedMotion: boolean;
  leftHanded: boolean;
  largeText: boolean;
  language: string;
}

export type SettingKey = Exclude<keyof Settings, 'language'>;

/** The switches on the settings screen, top to bottom. */
export const settingSwitches: readonly SettingKey[] = [
  'sound',
  'music',
  'haptics',
  'patterns',
  'reducedMotion',
  'leftHanded',
  'largeText',
];

/** Starting settings: everything on except the ones the page flags or the system turn on. */
export function initialSettings(from: {
  reducedMotion: boolean;
  leftHanded: boolean;
  largeText: boolean;
}): Settings {
  return {
    sound: true,
    music: true,
    haptics: true,
    patterns: true,
    reducedMotion: from.reducedMotion,
    leftHanded: from.leftHanded,
    largeText: from.largeText,
    language: 'en',
  };
}

export function withSetting(settings: Settings, key: SettingKey, on: boolean): Settings {
  return { ...settings, [key]: on };
}

/** The settings in play: the saved ones, with the ones page flags force on top (PLAN 9.5). */
export function forcedSettings(saved: Settings, forced: Partial<Settings>): Settings {
  return { ...saved, ...forced };
}

/**
 * The settings to save: the ones in play, except that a setting still forced by a page flag keeps
 * its saved value, so a test or debug flag never changes what the player chose.
 */
export function settingsForSave(
  current: Settings,
  saved: Settings,
  forced: Partial<Settings>,
): Settings {
  const result = { ...current };
  for (const key of Object.keys(forced) as (keyof Settings)[]) {
    (result as Record<keyof Settings, unknown>)[key] = saved[key];
  }
  return result;
}
