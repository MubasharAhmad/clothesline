import { expect, type Page, test } from '@playwright/test';
import { callHook } from './hooks.ts';

// Step 2.9: below 320 × 480 (and 480 × 320) the game pauses behind a panel
// asking for a bigger window, and carries on by itself when it grows.

const shotProject = 'desktop-hd';

async function panelVisible(page: Page): Promise<boolean> {
  return callHook<boolean>(page, 'tooSmall', 'visible');
}

test('a too-small window shows the panel and pauses, then recovers', async ({ page }, testInfo) => {
  await page.goto('/?test&home');
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  await page.setViewportSize({ width: 800, height: 600 });
  await expect.poll(async () => panelVisible(page)).toBe(false);

  await page.setViewportSize({ width: 300, height: 400 });
  await expect.poll(async () => panelVisible(page)).toBe(true);
  expect(await callHook<boolean>(page, 'tooSmall', 'paused')).toBe(true);
  expect(await callHook<string>(page, 'tooSmall', 'text')).toBe(
    'Please make the window a little bigger',
  );
  if (testInfo.project.name === shotProject) {
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'e2e-screenshots/too-small.png' });
  }

  await page.setViewportSize({ width: 480, height: 320 });
  await expect.poll(async () => panelVisible(page)).toBe(false);
  expect(await callHook<boolean>(page, 'tooSmall', 'paused')).toBe(false);
});
