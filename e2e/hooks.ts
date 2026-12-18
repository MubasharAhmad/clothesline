// Typed access to the test hooks the game publishes with `?test` (src/game/debug/testHooks.ts).
import type { Page } from '@playwright/test';

declare global {
  interface Window {
    __clothesline?: Record<string, unknown>;
  }
}

/** Calls `window.__clothesline[name][method]()` (or `[name]()` with no method) in the page. */
export async function callHook<T>(page: Page, name: string, method?: string): Promise<T> {
  return page.evaluate(
    ([hookName, hookMethod]) => {
      const hooks = window.__clothesline;
      if (hooks === undefined) throw new Error('Test hooks are off; add ?test to the address');
      const value = hooks[hookName];
      const target: unknown =
        hookMethod === undefined
          ? value
          : (value as Record<string, unknown> | undefined)?.[hookMethod];
      if (typeof target !== 'function')
        throw new Error(`No test hook ${hookName}.${hookMethod ?? ''}`);
      return (target as () => unknown)();
    },
    [name, method] as const,
  ) as Promise<T>;
}
