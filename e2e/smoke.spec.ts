import { expect, test } from '@playwright/test';

test('boots to Home and the canvas fills the viewport', async ({ page }, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  await page.goto('/?home');
  const canvas = page.locator('#game canvas');
  await expect(canvas).toBeVisible();
  // Boot, Preload and Home have run (step 0.9).
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  // Give Phaser a few frames to draw.
  await page.waitForTimeout(300);

  const viewport = page.viewportSize();
  expect(viewport).not.toBeNull();
  const box = await canvas.boundingBox();
  expect(box).not.toBeNull();
  if (viewport === null || box === null) return;

  expect(Math.round(box.x)).toBe(0);
  expect(Math.round(box.y)).toBe(0);
  expect(Math.round(box.width)).toBe(viewport.width);
  expect(Math.round(box.height)).toBe(viewport.height);

  // Saved per device so CI can upload them for a look (not compared yet; baselines come in step 2.12).
  await page.screenshot({ path: `e2e-screenshots/${testInfo.project.name}.png`, scale: 'css' });

  expect(errors).toEqual([]);
});
