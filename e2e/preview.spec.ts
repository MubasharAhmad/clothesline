// Level preview page (PLAN 5.7): auto-solve plays a level to a win; step back, reveal,
// metrics, a level file and the screen-size presets work. Desktop only (the acceptance asks for
// desktop), on the laptop and HD desktop sizes.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { callHook } from './hooks';

interface RawLevel {
  id: string;
  items: { faceDown?: boolean; layer: number }[];
  metrics?: unknown;
}
/** Playwright's loader needs an import attribute for JSON, so level files are read instead. */
const readLevel = (id: string): RawLevel =>
  JSON.parse(readFileSync(`levels/dev/${id}.json`, 'utf8')) as RawLevel;
const dev3 = readLevel('dev-3');
const dev5 = readLevel('dev-5');

const desktops = ['laptop', 'desktop-hd'];

test.beforeEach(({ page }, testInfo) => {
  test.skip(!desktops.includes(testInfo.project.name), 'desktop tool page');
  page.on('pageerror', (error) => {
    throw error;
  });
});

const status = '#status';

test('auto-solve plays a level to a win', async ({ page }, testInfo) => {
  test.slow();
  await page.goto('tools/preview/?level=dev-5&test&animspeed=20');
  await expect(page.locator(status)).toContainText('Playing: 0 moves');
  await expect(page.locator('#metrics')).toContainText('Greedy bot loses');
  await expect(page.locator('#metrics-title')).toHaveText('Metrics (from the file)');
  await page.click('#auto-solve');
  await expect(page.locator('#solver-note')).toContainText('taps to win from here');
  await expect(page.locator(status)).toContainText(`Won: ${String(dev5.items.length)} moves`, {
    timeout: 60_000,
  });
  // The game itself shows the win once its animations catch up.
  await expect
    .poll(() => callHook<string | null>(page, 'level', 'result'), { timeout: 60_000 })
    .toBe('levelWon');
  await page.screenshot({ path: `e2e-screenshots/preview-won-${testInfo.project.name}.png` });
});

test('step back, reveal face-down items and a picked level file', async ({ page }, testInfo) => {
  test.slow();
  await page.goto('tools/preview/?level=dev-3&test&animspeed=20');
  await expect(page.locator(status)).toContainText('Playing: 0 moves');
  await expect(page.locator('#step-back')).toBeDisabled();
  // A few solver taps, then stop and step back once.
  await page.click('#auto-solve');
  await expect(page.locator(status)).toContainText(/Playing: ([3-9]|\d\d) moves/, {
    timeout: 30_000,
  });
  await page.click('#auto-solve');
  const count = (await callHook<{ stats: { moves: number } }>(page, 'level', 'state')).stats.moves;
  await page.click('#step-back');
  await expect(page.locator(status)).toContainText(`Playing: ${String(count - 1)} moves`);
  expect((await callHook<{ pile: unknown[] }>(page, 'level', 'state')).pile).toHaveLength(
    dev3.items.length - (count - 1),
  );

  // A level file with a face-down item, revealed.
  const level = readLevel('dev-3');
  level.id = 'picked';
  delete level.metrics;
  const hidden = level.items.find((item) => item.layer === 0);
  if (hidden !== undefined) hidden.faceDown = true;
  await page.setInputFiles('#level-file', {
    name: 'picked.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(level)),
  });
  await expect(page.locator('#metrics-title')).toHaveText('Metrics (worked out now)');
  await expect(page.locator(status)).toContainText('Playing: 0 moves');
  expect(await callHook<string>(page, 'level', 'id')).toBe('picked');
  await page.check('#reveal');
  await expect(page.locator(status)).toContainText('Playing: 0 moves');
  await page.screenshot({ path: `e2e-screenshots/preview-reveal-${testInfo.project.name}.png` });

  // A broken file shows the loader's message and keeps the level.
  await page.setInputFiles('#level-file', {
    name: 'broken.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"version": 1}'),
  });
  await expect(page.locator('#level-error')).toContainText('broken.json: level.id must be');
  expect(await callHook<string>(page, 'level', 'id')).toBe('picked');
});

test('screen size presets resize the game to matrix sizes', async ({ page }) => {
  await page.goto('tools/preview/?level=dev-1&test');
  await expect(page.locator(status)).toContainText('Playing');
  await page.selectOption('#device', 'standard-phone');
  await expect
    .poll(async () => {
      const viewport = await callHook<{ cssWidth: number; cssHeight: number }>(page, 'display');
      return [viewport.cssWidth, viewport.cssHeight];
    })
    .toEqual([375, 667]);
  await expect
    .poll(async () => (await callHook<{ mode: string }>(page, 'level', 'spec')).mode)
    .toBe('portrait');
  await page.selectOption('#device', 'phone-sideways');
  await expect
    .poll(async () => (await callHook<{ mode: string }>(page, 'level', 'spec')).mode)
    .toBe('landscape-compact');
});
