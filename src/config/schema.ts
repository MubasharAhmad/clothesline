// A small schema checker for config JSON. Each check returns the typed value or
// throws a ConfigError that names the file and the exact field.

export class ConfigError extends Error {
  override name = 'ConfigError';
}

export type Check<T> = (value: unknown, path: string) => T;

function describe(value: unknown): string {
  return value === undefined ? 'nothing' : JSON.stringify(value);
}

function fail(path: string, expected: string, value: unknown): never {
  throw new ConfigError(`${path} must be ${expected}, got ${describe(value)}`);
}

interface NumberRules {
  min?: number;
  max?: number;
  integer?: boolean;
}

export function num(rules: NumberRules = {}): Check<number> {
  const { min, max, integer = false } = rules;
  const parts = [integer ? 'a whole number' : 'a number'];
  if (min !== undefined) parts.push(`at least ${String(min)}`);
  if (max !== undefined) parts.push(`at most ${String(max)}`);
  const expected = parts.join(', ');
  return (value, path) => {
    if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, expected, value);
    if (integer && !Number.isInteger(value)) fail(path, expected, value);
    if (min !== undefined && value < min) fail(path, expected, value);
    if (max !== undefined && value > max) fail(path, expected, value);
    return value;
  };
}

export function str(pattern?: RegExp, label = 'a string'): Check<string> {
  return (value, path) => {
    if (typeof value !== 'string') fail(path, label, value);
    if (pattern !== undefined && !pattern.test(value)) fail(path, label, value);
    return value;
  };
}

export const bool: Check<boolean> = (value, path) => {
  if (typeof value !== 'boolean') fail(path, 'true or false', value);
  return value;
};

export function list<T>(item: Check<T>, minLength = 0): Check<T[]> {
  return (value, path) => {
    if (!Array.isArray(value)) fail(path, 'a list', value);
    if (value.length < minLength) fail(path, `a list of at least ${String(minLength)}`, value);
    return value.map((entry: unknown, index) => item(entry, `${path}[${String(index)}]`));
  };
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
      if (!(key in shape)) throw new ConfigError(`${path}.${key} is not a known setting`);
    }
    const result: Record<string, unknown> = {};
    for (const [key, check] of Object.entries(shape)) {
      result[key] = check(record[key], `${path}.${key}`);
    }
    return result as FromShape<S>;
  };
}
