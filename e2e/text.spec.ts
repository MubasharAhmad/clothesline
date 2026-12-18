import { expect, test } from '@playwright/test';
import { callHook } from './hooks.ts';

// Step 2.11: a long string fits its box at the smallest sizes with nothing cut off.

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface SampleText {
  box: Box;
  bounds: Box;
  fit: { fontSize: number; fits: boolean; wrapWidth?: number };
}

const tolerance = 0.5;

for (const largeText of [false, true]) {
  test(`a long string fits its box${largeText ? ' with large text' : ''}`, async ({ page }) => {
    await page.goto(`/?demo=layout&test${largeText ? '&largetext' : ''}`);
    await expect(page.locator('body[data-scene="LayoutDemo"]')).toBeAttached();
    const sample = await callHook<SampleText>(page, 'layoutDemo', 'sampleText');
    expect(sample.fit.fits).toBe(true);
    expect(sample.fit.fontSize).toBeGreaterThanOrEqual(14);
    expect(sample.fit.fontSize).toBeLessThanOrEqual(48);
    const { box, bounds } = sample;
    expect(bounds.x).toBeGreaterThanOrEqual(box.x - tolerance);
    expect(bounds.y).toBeGreaterThanOrEqual(box.y - tolerance);
    expect(bounds.x + bounds.w).toBeLessThanOrEqual(box.x + box.w + tolerance);
    expect(bounds.y + bounds.h).toBeLessThanOrEqual(box.y + box.h + tolerance);
  });
}
