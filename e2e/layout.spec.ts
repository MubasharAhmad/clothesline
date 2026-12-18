import { expect, type Page, test } from '@playwright/test';
import { callHook } from './hooks.ts';

// Step 2.7: the layout demo scene re-lays out live on resize, with no restart.

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Spec {
  mode: string;
  viewport: Box;
  content: Box;
  regions: Record<string, Box>;
}

const steps = [
  { width: 390, height: 844, mode: 'portrait', shot: 'portrait' },
  { width: 844, height: 390, mode: 'landscape-compact', shot: 'sideways' },
  { width: 1280, height: 800, mode: 'landscape-frame', shot: 'desktop' },
] as const;
const shotProject = 'desktop-hd';

async function layouts(page: Page): Promise<number> {
  return callHook<number>(page, 'layoutDemo', 'layouts');
}

test('the layout demo moves its boxes on resize without restarting', async ({ page }, testInfo) => {
  await page.goto('/?demo=layout&test');
  await expect(page.locator('body[data-scene="LayoutDemo"]')).toBeAttached();

  for (const step of steps) {
    const before = await layouts(page);
    await page.setViewportSize({ width: step.width, height: step.height });
    await expect.poll(async () => layouts(page)).toBeGreaterThan(before);
    const spec = await callHook<Spec>(page, 'layoutDemo', 'spec');
    expect(spec.mode).toBe(step.mode);
    expect(spec.viewport).toEqual({ x: 0, y: 0, w: step.width, h: step.height });
    expect(Object.keys(spec.regions).sort()).toEqual(
      ['basket', 'boosterBar', 'lines', 'pile', 'topBar'].sort(),
    );
    for (const region of Object.values(spec.regions)) {
      expect(region.x).toBeGreaterThanOrEqual(spec.content.x - 1e-6);
      expect(region.x + region.w).toBeLessThanOrEqual(spec.content.x + spec.content.w + 1e-6);
      expect(region.y + region.h).toBeLessThanOrEqual(spec.content.y + spec.content.h + 1e-6);
    }
    if (testInfo.project.name === shotProject) {
      await page.screenshot({ path: `e2e-screenshots/layout-${step.shot}.png` });
    }
  }

  expect(await callHook<number>(page, 'layoutDemo', 'creates')).toBe(1);
});
