// Read-only hooks for browser tests, installed only with `?test` in the address.
// Playwright reads them with page.evaluate(() => window.__clothesline...).

type HookValue = unknown;
type TestHooks = Record<string, HookValue>;

declare global {
  interface Window {
    __clothesline?: TestHooks;
  }
}

let enabled = false;

/** Turns the hooks on; called once from main.ts when the `?test` flag is set. */
export function enableTestHooks(): void {
  enabled = true;
  window.__clothesline ??= {};
}

/** Publishes one named value or function for tests. Does nothing outside test runs. */
export function setTestHook(name: string, value: HookValue): void {
  if (!enabled) return;
  const hooks = (window.__clothesline ??= {});
  hooks[name] = value;
}
