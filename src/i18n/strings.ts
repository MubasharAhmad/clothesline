import en from './en.json';

// English is the only table until Phase 16 adds languages and a language picker.
export type StringKey = keyof typeof en;

/** Returns the player-facing text for a key. */
export function t(key: StringKey): string {
  return en[key];
}
