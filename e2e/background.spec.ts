import { expect, test } from '@playwright/test';
import { callHook } from './hooks.ts';

// Step 2.8: the background covers the whole viewport on every matrix device.

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

const shotProjects = new Set(['ultrawide', 'foldable-folded', 'phone-sideways']);

test('the background covers the whole viewport', async ({ page }, testInfo) => {
  await page.goto('/?test&home');
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  const viewport = page.viewportSize();
  expect(viewport).not.toBeNull();
  if (viewport === null) return;

  const bounds = await callHook<Box>(page, 'background', 'bounds');
  expect(bounds.x).toBeLessThanOrEqual(1e-6);
  expect(bounds.y).toBeLessThanOrEqual(1e-6);
  expect(bounds.x + bounds.w).toBeGreaterThanOrEqual(viewport.width - 1e-6);
  expect(bounds.y + bounds.h).toBeGreaterThanOrEqual(viewport.height - 1e-6);

  if (shotProjects.has(testInfo.project.name)) {
    await page.waitForTimeout(300);
    await page.screenshot({ path: `e2e-screenshots/background-${testInfo.project.name}.png` });
  }
});
