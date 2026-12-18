// Small data checkers for level files and saves. Each check returns the typed value
// or throws a CheckError naming the exact field, e.g. "level.items[3].colour must be ...".
// src/config has its own copy because the core may not import from outside src/core (D11).

export class CheckError extends Error {
  override name = 'CheckError';
}

export type Check<T> = (value: unknown, path: string) => T;

function describe(value: unknown): string {
  return value === undefined ? 'nothing' : JSON.stringify(value);
}

/** Throws a CheckError for a field. */
export function fail(path: string, expected: string, value: unknown): never {
  throw new CheckError(`${path} must be ${expected}, got ${describe(value)}`);
}

interface NumberRules {
  min?: number;
  max?: number;
  integer?: boolean;
  /** Lowest value that is not allowed, for "more than 0". */
  above?: number;
}

export function num(rules: NumberRules = {}): Check<number> {
  const { min, max, above, integer = false } = rules;
  const parts = [integer ? 'a whole number' : 'a number'];
  if (min !== undefined) parts.push(`at least ${String(min)}`);
  if (above !== undefined) parts.push(`more than ${String(above)}`);
  if (max !== undefined) parts.push(`at most ${String(max)}`);
  const expected = parts.join(', ');
  return (value, path) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, expected, value);
    if (integer && !Number.isInteger(value)) fail(path, expected, value);
    if (min !== undefined && value < min) fail(path, expected, value);
    if (above !== undefined && value <= above) fail(path, expected, value);
    if (max !== undefined && value > max) fail(path, expected, value);
    return value;
  };
}

export function str(minLength = 0): Check<string> {
  const expected = minLength > 0 ? 'a non-empty string' : 'a string';
  return (value, path) => {
    if (typeof value !== 'string' || value.length < minLength) fail(path, expected, value);
    return value;
  };
}

export const bool: Check<boolean> = (value, path) => {
  if (typeof value !== 'boolean') fail(path, 'true or false', value);
  return value;
};

/** A string, a finite number or a boolean. */
export const scalar: Check<string | number | boolean> = (value, path) => {
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  return num()(value, path);
};

/** One of a fixed list of values. */
export function oneOf<const T extends string | number>(values: readonly T[]): Check<T> {
  const expected = `one of ${values.map((v) => JSON.stringify(v)).join(', ')}`;
  return (value, path) => {
    if (!values.includes(value as T)) fail(path, expected, value);
    return value as T;
  };
}

export function list<T>(item: Check<T>, minLength = 0): Check<T[]> {
  return (value, path) => {
    if (!Array.isArray(value)) fail(path, 'a list', value);
    if (value.length < minLength) fail(path, `a list of at least ${String(minLength)}`, value);
    return value.map((entry: unknown, index) => item(entry, `${path}[${String(index)}]`));
  };
}

/** A field that may be left out; returns undefined when it is missing. */
export function opt<T>(check: Check<T>): Check<T | undefined> {
  return (value, path) => (value === undefined ? undefined : check(value, path));
}

/** Allows null as well as the checked value. */
export function nullable<T>(check: Check<T>): Check<T | null> {
  return (value, path) => (value === null ? null : check(value, path));
}

type Shape = Record<string, Check<unknown>>;
type FromShape<S extends Shape> = { [K in keyof S]: S[K] extends Check<infer T> ? T : never };

/** An object with exactly these keys; unknown keys are rejected so typos are caught. */
export function obj<S extends Shape>(shape: S): Check<FromShape<S>> {
  return (value, path) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      fail(path, 'an object', value);
    }
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (!(key in shape)) throw new CheckError(`${path}.${key} is not a known field`);
    }
    const result: Record<string, unknown> = {};
    for (const [key, check] of Object.entries(shape)) {
      result[key] = check(record[key], `${path}.${key}`);
    }
    return result as FromShape<S>;
  };
}

/** An object whose keys are free but whose values all pass one check. */
export function record<T>(value: Check<T>): Check<Record<string, T>> {
  return (input, path) => {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      fail(path, 'an object', input);
    }
    const result: Record<string, T> = {};
    for (const [key, entry] of Object.entries(input as Record<string, unknown>)) {
      result[key] = value(entry, `${path}.${key}`);
    }
    return result;
  };
}
