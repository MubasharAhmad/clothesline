import { expect, type Page, test } from '@playwright/test';
import { callHook } from './hooks.ts';

// Step 2.13: forced slow frames lower the render scale one step, and it stays
// there once frames are fast again. Runs on a 2× phone (2 → 1.5).

const project = 'small-phone';
const slowFrameMs = 40;
/** Long enough for several more 3-second watches at CI's frame rate. */
const settleMs = 8000;

interface Display {
  renderScale: number;
  cssWidth: number;
}

async function display(page: Page): Promise<Display> {
  return callHook<Display>(page, 'display');
}

test('slow frames lower the render scale once and then it stays', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== project, 'needs a 2× screen');
  test.setTimeout(90_000);
  await page.goto('/?test&home');
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  expect((await display(page)).renderScale).toBe(2);
  expect(await callHook<number | undefined>(page, 'performance', 'choice')).toBeUndefined();

  await callHook(page, 'performance', 'forceFrameMs', [slowFrameMs]);
  await expect
    .poll(async () => callHook<number>(page, 'performance', 'scale'), { timeout: 45_000 })
    .toBe(1.5);
  await callHook(page, 'performance', 'forceFrameMs', [0]);

  await expect.poll(async () => (await display(page)).renderScale).toBe(1.5);
  const canvas = await page.locator('canvas').evaluate((node: HTMLCanvasElement) => node.width);
  expect(canvas).toBe(Math.round((await display(page)).cssWidth * 1.5));

  await page.waitForTimeout(settleMs);
  expect(await callHook<number>(page, 'performance', 'scale')).toBe(1.5);
  expect(await callHook<number>(page, 'performance', 'choice')).toBe(1.5);
  expect((await display(page)).renderScale).toBe(1.5);
});
