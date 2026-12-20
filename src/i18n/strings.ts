import en from './en.json';

// English is the only table until Phase 16 adds languages and a language picker.
export type StringKey = keyof typeof en;

/** Returns the player-facing text for a key. */
export function t(key: StringKey): string {
  return en[key];
}

/** True when the table has a key; for keys built from data, such as a piece name. */
export function hasString(key: string): key is StringKey {
  return Object.hasOwn(en, key);
}

/** Text for a key built from data, or the fallback when the table has no such key. */
export function tOr(key: string, fallback: string): string {
  return hasString(key) ? t(key) : fallback;
}

/** Text for a key with `{name}` placeholders filled in. */
export function tf(key: StringKey, values: Readonly<Record<string, string | number>>): string {
  return t(key).replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.hasOwn(values, name) ? String(values[name]) : whole,
  );
}
