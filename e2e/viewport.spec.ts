import { expect, type Page, test } from '@playwright/test';
import { callHook } from './hooks.ts';

// Step 2.4: one viewportChanged per resize, after the changes settle, with the right values.
// The CI browser draws in software and each emulated resize takes 100 to 500 ms, longer
// than the real 100 ms debounce, so this test runs with a longer debounce (`?debounce=`).
// The debounce itself is unit tested with fake timers in tests/platform/viewport.test.ts.
const testDebounceMs = 1500;

interface ViewportEvent {
  cssWidth: number;
  cssHeight: number;
  renderScale: number;
  insets: { top: number; right: number; bottom: number; left: number };
}

async function events(page: Page): Promise<ViewportEvent[]> {
  return callHook<ViewportEvent[]>(page, 'viewportEvents');
}

test('a resize sends one viewportChanged with the new size', async ({ page }) => {
  await page.goto(`/?test&home&insets=10,0,20,0&debounce=${String(testDebounceMs)}`);
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  const start = (await events(page)).length;
  const scale = await page.evaluate(() => window.devicePixelRatio);
  const maxScale = 2;

  await page.setViewportSize({ width: 600, height: 400 });
  await expect.poll(async () => (await events(page)).length).toBe(start + 1);
  const first = (await events(page)).at(-1);
  expect(first).toEqual({
    cssWidth: 600,
    cssHeight: 400,
    renderScale: Math.min(scale, maxScale),
    insets: { top: 10, right: 0, bottom: 20, left: 0 },
  });

  // Several quick resizes in a row (like dragging a window edge) settle into one event.
  for (const width of [610, 640, 700, 760]) {
    await page.setViewportSize({ width, height: 500 });
    await page.waitForTimeout(20);
  }
  await expect.poll(async () => (await events(page)).length).toBe(start + 2);
  await page.waitForTimeout(testDebounceMs);
  const after = await events(page);
  expect(after).toHaveLength(start + 2);
  expect(after.at(-1)?.cssWidth).toBe(760);
  expect(after.at(-1)?.cssHeight).toBe(500);

  // The canvas follows: CSS size = viewport, backing store = CSS size × render scale.
  const canvas = await page.locator('#game canvas').evaluate((element) => {
    const box = element.getBoundingClientRect();
    return {
      cssWidth: box.width,
      cssHeight: box.height,
      width: (element as HTMLCanvasElement).width,
    };
  });
  expect(canvas.cssWidth).toBe(760);
  expect(canvas.cssHeight).toBe(500);
  expect(canvas.width).toBe(Math.round(760 * Math.min(scale, maxScale)));
});
