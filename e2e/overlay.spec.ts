import { expect, test } from '@playwright/test';
import { callHook } from './hooks.ts';

// Step 2.10: `?debug=layout` draws the layout and shows the mode, size and
// render scale. Checked on three matrix sizes, with screenshots to look at.

interface OverlayInfo {
  mode: string;
  screen: string;
  cssWidth: number;
  cssHeight: number;
  renderScale: number;
  regions: string[];
  hitAreas: number;
  text: string;
}

interface Spec {
  mode: string;
  regions: Record<string, unknown>;
  buttons: unknown[];
}

const checked = new Set(['small-phone', 'phone-sideways', 'desktop-hd']);

test('the layout overlay matches the layout on three sizes', async ({ page }, testInfo) => {
  test.skip(!checked.has(testInfo.project.name), 'Checked on three matrix sizes');
  await page.goto('/?demo=layout&debug=layout&test&scale=1.5');
  await expect(page.locator('body[data-scene="LayoutDemo"]')).toBeAttached();
  await expect
    .poll(async () => callHook<OverlayInfo | undefined>(page, 'layoutOverlay', 'info'))
    .toBeDefined();
  const info = await callHook<OverlayInfo>(page, 'layoutOverlay', 'info');
  const spec = await callHook<Spec>(page, 'layoutDemo', 'spec');
  const viewport = page.viewportSize();

  expect(info.mode).toBe(spec.mode);
  expect(info.screen).toBe('gameplay');
  expect(info.cssWidth).toBe(viewport?.width);
  expect(info.cssHeight).toBe(viewport?.height);
  expect(info.renderScale).toBe(1.5);
  expect(info.regions.sort()).toEqual(Object.keys(spec.regions).sort());
  expect(info.hitAreas).toBe(spec.buttons.length);
  expect(info.text).toContain(spec.mode);
  expect(info.text).toContain('render scale 1.5');

  await page.waitForTimeout(300);
  await page.screenshot({ path: `e2e-screenshots/overlay-${testInfo.project.name}.png` });
});
