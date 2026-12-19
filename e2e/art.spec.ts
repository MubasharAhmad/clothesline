import { expect, test } from '@playwright/test';
import { callHook } from './hooks.ts';

// Step 3.1: the placeholder atlas loads and every item kind can be drawn in
// every colour with its pattern. The gallery picture is saved for a look.

const galleryProjects = ['small-phone', 'phone-sideways', 'laptop'];

test('the placeholder atlas has every frame and draws every kind and colour', async ({
  page,
}, testInfo) => {
  test.skip(!galleryProjects.includes(testInfo.project.name), 'runs on three sizes');
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/?test&demo=art');
  await expect(page.locator('body[data-scene="ArtGallery"]')).toBeAttached();
  expect(await callHook<string[]>(page, 'art', 'missingFrames')).toEqual([]);
  expect(await callHook<number>(page, 'art', 'drawn')).toBe(150);
  await page.screenshot({
    path: `e2e-screenshots/art-${testInfo.project.name}.png`,
    scale: 'css',
  });
  expect(errors).toEqual([]);
});
