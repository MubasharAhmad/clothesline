// Typed access to the test hooks the game publishes with `?test` (src/game/debug/testHooks.ts).
import type { Page } from '@playwright/test';

declare global {
  interface Window {
    __clothesline?: Record<string, unknown>;
  }
}

/**
 * Calls `window.__clothesline[name][method](...args)` (or `[name](...args)` with
 * no method) in the page. Arguments must be JSON-safe.
 */
export async function callHook<T>(
  page: Page,
  name: string,
  method?: string,
  args: readonly (string | number)[] = [],
): Promise<T> {
  return page.evaluate(
    ([hookName, hookMethod, hookArgs]) => {
      const hooks = window.__clothesline;
      if (hooks === undefined) throw new Error('Test hooks are off; add ?test to the address');
      const value = hooks[hookName];
      const target: unknown =
        hookMethod === undefined
          ? value
          : (value as Record<string, unknown> | undefined)?.[hookMethod];
      if (typeof target !== 'function')
        throw new Error(`No test hook ${hookName}.${hookMethod ?? ''}`);
      return (target as (...values: unknown[]) => unknown)(...hookArgs);
    },
    [name, method, args] as const,
  ) as Promise<T>;
}
