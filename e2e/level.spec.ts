import { expect, type Page, test } from '@playwright/test';
import { checkLayoutReport, type LayoutReport } from '../src/layout/layoutReport.ts';
import { deviceMatrix, type MatrixDevice } from './devices.ts';
import { callHook } from './hooks.ts';

// Phase 3: the gameplay screen (LevelScene) with a real level.

const threeSizes = ['small-phone', 'phone-sideways', 'laptop'];

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function deviceFor(projectName: string): MatrixDevice {
  const device = deviceMatrix.find((entry) => entry.id === projectName);
  if (device === undefined) throw new Error(`No matrix entry for project ${projectName}`);
  return device;
}

async function openLevel(page: Page, device: MatrixDevice, levelId: string): Promise<void> {
  await page.goto(`/?test&insets=${device.insets.join(',')}&level=${levelId}`);
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  await expect.poll(async () => callHook<string>(page, 'level', 'id')).toBe(levelId);
}

function inside(outer: Box, inner: Box, tolerance = 1): boolean {
  return (
    inner.x >= outer.x - tolerance &&
    inner.y >= outer.y - tolerance &&
    inner.x + inner.w <= outer.x + outer.w + tolerance &&
    inner.y + inner.h <= outer.y + outer.h + tolerance
  );
}

test('step 3.2: a level shows every region in its place', async ({ page }, testInfo) => {
  test.skip(!threeSizes.includes(testInfo.project.name), 'runs on three sizes');
  const device = deviceFor(testInfo.project.name);
  await openLevel(page, device, 'test-basic');
  const [report, ...others] = await callHook<LayoutReport[]>(page, 'layoutReport');
  expect(others).toEqual([]);
  expect(report?.scene).toBe('Level');
  expect(device.modes).toContain(report?.mode);
  if (report === undefined) return;
  expect(checkLayoutReport(report)).toEqual([]);
  const spec = await callHook<{ regions: Record<string, Box> }>(page, 'level', 'spec');
  const title = report.texts.find((text) => text.name === 'Level/levelTitle');
  expect(title).toBeDefined();
  const topBar = spec.regions.topBar;
  if (title !== undefined && topBar !== undefined) expect(inside(topBar, title.bounds)).toBe(true);
  for (const region of ['topBar', 'lines', 'basket', 'pile', 'boosterBar']) {
    expect(spec.regions[region], region).toBeDefined();
  }
});
