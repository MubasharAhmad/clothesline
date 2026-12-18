import { expect, test } from '@playwright/test';
import { deviceMatrix } from './devices.ts';
import { callHook } from './hooks.ts';
import { readPng } from './png.ts';

// Step 2.1: the display setup (D4) draws a 1 CSS px grid sharply at whole
// render scales and maps taps to the right CSS px.

interface Point {
  x: number;
  y: number;
}

function deviceFor(projectName: string) {
  const device = deviceMatrix.find((entry) => entry.id === projectName);
  if (device === undefined) throw new Error(`No matrix device named ${projectName}`);
  return device;
}

test('a 1 CSS px grid is sharp when the render scale matches the density', async ({
  page,
}, testInfo) => {
  const device = deviceFor(testInfo.project.name);
  test.skip(!Number.isInteger(device.scale), 'A fractional density cannot show a whole-pixel line');

  await page.goto(`/?demo=grid&test&scale=${String(device.scale)}`);
  await expect(page.locator('body[data-scene="GridTest"]')).toBeAttached();
  await page.waitForTimeout(200);

  const shot = readPng(await page.screenshot());
  expect(shot.width).toBe(device.width * device.scale);

  // Away from the markers, every pixel is black or white: a blurred line would
  // leave grey pixels next to it.
  let grey = 0;
  let black = 0;
  const rows = [0.25, 0.5, 0.75].map((share) => Math.floor(shot.height * share) + 3);
  for (const y of rows) {
    for (let x = 0; x < shot.width; x++) {
      const i = (y * shot.width + x) * 4;
      const r = shot.data[i] ?? 0;
      const g = shot.data[i + 1] ?? 0;
      const b = shot.data[i + 2] ?? 0;
      const isRed = r > 150 && g < 120 && b < 120;
      if (isRed) continue;
      const level = (r + g + b) / 3;
      if (level < 30) black++;
      else if (level < 225) grey++;
    }
  }
  expect(black).toBeGreaterThan(0);
  expect(grey).toBe(0);
});

test('taps land exactly on the marked points', async ({ page }, testInfo) => {
  const device = deviceFor(testInfo.project.name);
  await page.goto('/?demo=grid&test');
  await expect(page.locator('body[data-scene="GridTest"]')).toBeAttached();

  const markers = await callHook<Point[]>(page, 'gridTest', 'markers');
  expect(markers).toHaveLength(3);

  for (const marker of markers) {
    if (device.touch) await page.touchscreen.tap(marker.x, marker.y);
    else await page.mouse.click(marker.x, marker.y);
  }
  const taps = await callHook<Point[]>(page, 'gridTest', 'taps');
  expect(taps).toHaveLength(3);
  taps.forEach((tap, index) => {
    const marker = markers[index];
    expect(marker).toBeDefined();
    if (marker === undefined) return;
    expect(Math.abs(tap.x - marker.x)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(tap.y - marker.y)).toBeLessThanOrEqual(0.5);
  });

  if (['small-phone', 'phone-sideways', 'desktop-hd'].includes(device.id)) {
    await page.screenshot({ path: `e2e-screenshots/grid-${device.id}.png` });
  }
});
