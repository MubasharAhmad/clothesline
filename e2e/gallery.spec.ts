import { expect, test } from '@playwright/test';
import { checkLayoutReport, type LayoutReport } from '../src/layout/layoutReport.ts';
import { callHook } from './hooks.ts';
import { deviceFor, type Point, press } from './levelHelpers.ts';

// Step 8.1: the UI gallery page shows every UI kit component, and every page of it passes the
// layout report on the whole device matrix.

const pages = ['buttons', 'counters', 'controls', 'popup'];
const lookSizes = ['standard-phone', 'laptop'];

test('step 8.1: every UI gallery page passes the layout report', async ({ page }, testInfo) => {
  test.slow();
  const device = deviceFor(testInfo.project.name);
  await page.goto(`tools/ui-gallery/?test&insets=${device.insets.join(',')}`);
  await expect(page.locator('body[data-scene="UiGallery"]')).toBeAttached();
  const tabs = await callHook<Point[]>(page, 'gallery', 'tabs');
  expect(tabs).toHaveLength(pages.length);
  for (const [index, name] of pages.entries()) {
    const tab = tabs[index];
    if (tab === undefined) throw new Error(`no tab ${name}`);
    await press(page, tab, device.touch);
    await expect.poll(async () => callHook<string>(page, 'gallery', 'page')).toBe(name);
    const [report, ...others] = await callHook<LayoutReport[]>(page, 'layoutReport');
    expect(others).toEqual([]);
    expect(report?.scene).toBe('UiGallery');
    expect(device.modes).toContain(report?.mode);
    if (report !== undefined) expect(checkLayoutReport(report)).toEqual([]);
    if (name === 'popup') {
      const popup = await callHook<{ id: string } | null>(page, 'gallery', 'popup');
      expect(popup?.id).toBe('galleryPopup');
    }
    if (lookSizes.includes(testInfo.project.name)) {
      await page.screenshot({
        path: `e2e-screenshots/gallery-${name}-${testInfo.project.name}.png`,
        scale: 'css',
      });
    }
  }
});
