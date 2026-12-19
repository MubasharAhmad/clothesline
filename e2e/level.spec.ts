import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { checkLayoutReport, type LayoutReport } from '../src/layout/layoutReport.ts';
import { deviceMatrix, type MatrixDevice } from './devices.ts';
import { callHook } from './hooks.ts';
import { losses, solutions } from './solutions.ts';

// Phase 3: the gameplay screen (LevelScene) with a real level.

const threeSizes = ['small-phone', 'phone-sideways', 'laptop'];
/** Taking two matching 4K pictures with software WebGL can take most of a minute. */
const screenshotTimeout = 90_000;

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

async function openLevel(
  page: Page,
  device: MatrixDevice,
  levelId: string,
  animSpeed?: number,
): Promise<void> {
  const speed = animSpeed === undefined ? '' : `&animspeed=${String(animSpeed)}`;
  await page.goto(`/?test&insets=${device.insets.join(',')}&level=${levelId}${speed}`);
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

interface ItemShown {
  id: string;
  rect: Box;
  visible: boolean;
  faceDown: boolean;
  covered: boolean;
}

interface LevelFileItem extends Box {
  id: string;
  layer: number;
  faceDown?: boolean;
}

const smallestAndLargest = ['minimum-window', 'desktop-4k'];

test('step 3.3: the pile matches the level file', async ({ page }, testInfo) => {
  test.skip(
    !smallestAndLargest.includes(testInfo.project.name),
    'runs on the smallest and largest',
  );
  const device = deviceFor(testInfo.project.name);
  await openLevel(page, device, 'test-queue');
  const file = JSON.parse(readFileSync('levels/test/queue.json', 'utf8')) as {
    items: LevelFileItem[];
  };
  const fit = await callHook<{ scale: number; rect: Box }>(page, 'level', 'fit');
  const shown = await callHook<ItemShown[]>(page, 'level', 'items');
  expect(shown).toHaveLength(file.items.length);
  for (const item of file.items) {
    const view = shown.find((entry) => entry.id === item.id);
    expect(view?.visible).toBe(true);
    const want = {
      x: fit.rect.x + item.x * fit.scale,
      y: fit.rect.y + item.y * fit.scale,
      w: item.w * fit.scale,
      h: item.h * fit.scale,
    };
    for (const key of ['x', 'y', 'w', 'h'] as const) {
      expect(Math.abs((view?.rect[key] ?? Number.NaN) - want[key])).toBeLessThan(0.5);
    }
    // Covered: some item on a higher layer overlaps it (FEATURES 4.3).
    const covered = file.items.some(
      (other) =>
        other.layer > item.layer &&
        other.x < item.x + item.w &&
        item.x < other.x + other.w &&
        other.y < item.y + item.h &&
        item.y < other.y + other.h,
    );
    expect(view?.covered, item.id).toBe(covered);
    expect(view?.faceDown, item.id).toBe(item.faceDown === true && covered);
  }
  expect(await callHook<string[]>(page, 'level', 'misplaced')).toEqual([]);
});

test('step 3.4: lines, pegs, tags and the preview stay in the line area', async ({
  page,
}, testInfo) => {
  test.skip(!threeSizes.includes(testInfo.project.name), 'runs on three sizes');
  const device = deviceFor(testInfo.project.name);
  await openLevel(page, device, 'test-queue');
  const spec = await callHook<{ regions: Record<string, Box> }>(page, 'level', 'spec');
  const parts = await callHook<{ name: string; rect: Box }[]>(page, 'level', 'lineParts');
  const lines = spec.regions.lines;
  expect(lines).toBeDefined();
  // 2 lines × (2 poles + tag + 3 pegs) and 2 preview tags.
  expect(parts).toHaveLength(14);
  for (const part of parts) {
    if (lines !== undefined) expect(inside(lines, part.rect), part.name).toBe(true);
  }
});

test('step 3.5: basket slots fit the basket and stay at least 40 px', async ({
  page,
}, testInfo) => {
  test.skip(!threeSizes.includes(testInfo.project.name), 'runs on three sizes');
  const device = deviceFor(testInfo.project.name);
  await openLevel(page, device, 'test-queue');
  const spec = await callHook<{ regions: Record<string, Box> }>(page, 'level', 'spec');
  const slots = await callHook<Box[]>(page, 'level', 'basketSlots');
  expect(slots).toHaveLength(5);
  const basket = spec.regions.basket;
  for (const slot of slots) {
    expect(Math.min(slot.w, slot.h)).toBeGreaterThanOrEqual(40);
    if (basket !== undefined) expect(inside(basket, slot)).toBe(true);
  }
  expect(await callHook<number>(page, 'level', 'warningSlot')).toBe(-1);
});

interface Point {
  x: number;
  y: number;
}

async function tapItem(page: Page, id: string, touch: boolean): Promise<void> {
  const point = await callHook<Point | undefined>(page, 'level', 'pointOf', [id]);
  if (point === undefined) throw new Error(`${id} is not on the pile`);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

async function status(page: Page): Promise<string> {
  return (await callHook<{ status: string }>(page, 'level', 'state')).status;
}

const twoSizes = ['standard-phone', 'laptop'];

test('step 3.6: tapping through a scripted level wins it', async ({ page }, testInfo) => {
  // Plays a level with animations; slow on CI's software renderer.
  test.slow();
  test.skip(!twoSizes.includes(testInfo.project.name), 'runs on two sizes');
  const device = deviceFor(testInfo.project.name);
  await openLevel(page, device, 'test-basic');
  const taps = solutions['test-basic'] ?? [];
  for (const [index, id] of taps.entries()) {
    await tapItem(page, id, device.touch);
    await expect
      .poll(
        async () =>
          (await callHook<{ stats: { moves: number } }>(page, 'level', 'state')).stats.moves,
      )
      .toBe(index + 1);
  }
  await expect.poll(async () => status(page)).toBe('won');
});

// Animations run on the game clock, which crawls when CI's software renderer
// draws a large canvas, so waiting for them can take long on big screens.
async function settled(page: Page): Promise<void> {
  await expect
    .poll(async () => callHook<boolean>(page, 'level', 'idle'), { timeout: 120_000 })
    .toBe(true);
}

test('step 3.7: fast taps end with every item in its place', async ({ page }, testInfo) => {
  // Plays a level with animations; slow on CI's software renderer.
  test.slow();
  test.skip(!twoSizes.includes(testInfo.project.name), 'runs on two sizes');
  const device = deviceFor(testInfo.project.name);
  await openLevel(page, device, 'test-queue');
  const taps = solutions['test-queue'] ?? [];
  // Half the level as fast as the browser can tap, then check mid-level.
  const half = Math.floor(taps.length / 2);
  for (const id of taps.slice(0, half)) await tapItem(page, id, device.touch);
  await settled(page);
  expect(await callHook<string[]>(page, 'level', 'misplaced')).toEqual([]);
  expect(await callHook<number>(page, 'level', 'fixes')).toBe(0);
  for (const id of taps.slice(half)) await tapItem(page, id, device.touch);
  await settled(page);
  expect(await status(page)).toBe('won');
  expect(await callHook<string | null>(page, 'level', 'result')).toBe('levelWon');
  expect(await callHook<number>(page, 'level', 'fixes')).toBe(0);
  expect(await callHook<string[]>(page, 'level', 'misplaced')).toEqual([]);
});

/** Animation speed-up for the panel test, so 4K software rendering doesn't wait minutes. */
const panelTestSpeed = 1000;

interface PanelShown {
  title: string;
  stars: number;
  button: Point;
}

async function press(page: Page, point: Point, touch: boolean): Promise<void> {
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

async function levelReport(page: Page): Promise<LayoutReport> {
  const [report] = await callHook<LayoutReport[]>(page, 'layoutReport');
  if (report === undefined) throw new Error('No layout report');
  return report;
}

test('step 3.8: the win and lose panels show and work', async ({ page }, testInfo) => {
  // Plays a level with animations; slow on CI's software renderer.
  test.slow();
  const device = deviceFor(testInfo.project.name);
  // This test is about the panels, not the animations before them.
  await openLevel(page, device, 'test-basic', panelTestSpeed);
  for (const id of solutions['test-basic'] ?? []) await tapItem(page, id, device.touch);
  await settled(page);
  const won = await callHook<PanelShown | null>(page, 'level', 'panel');
  expect(won?.title).toBe('Level complete!');
  expect(won?.stars).toBe(3);
  const report = await levelReport(page);
  expect(checkLayoutReport(report)).toEqual([]);
  expect(report.texts.map((text) => text.name)).toContain('Level/resultTitle');
  await expect(page).toHaveScreenshot('win-panel.png', { timeout: screenshotTimeout });
  if (won === null) return;
  const before = await callHook<string>(page, 'level', 'id');
  await press(page, won.button, device.touch);
  await expect.poll(async () => callHook<PanelShown | null>(page, 'level', 'panel')).toBeNull();
  const next = await callHook<string>(page, 'level', 'id');
  expect(typeof next).toBe('string');
  expect(before).toBe('test-basic');

  await openLevel(page, device, 'test-lose', panelTestSpeed);
  const taps = losses['test-lose'] ?? [];
  for (const id of taps.slice(0, -1)) await tapItem(page, id, device.touch);
  await settled(page);
  // One slot left: that slot glows (FEATURES 4.5).
  expect(await callHook<number>(page, 'level', 'warningSlot')).toBe(4);
  for (const id of taps.slice(-1)) await tapItem(page, id, device.touch);
  await settled(page);
  const lost = await callHook<PanelShown | null>(page, 'level', 'panel');
  expect(lost?.title).toBe('The basket is full');
  expect(lost?.stars).toBe(0);
  expect(checkLayoutReport(await levelReport(page))).toEqual([]);
  if (lost === null) return;
  await press(page, lost.button, device.touch);
  await expect.poll(async () => callHook<PanelShown | null>(page, 'level', 'panel')).toBeNull();
  expect(await callHook<string>(page, 'level', 'id')).toBe('test-lose');
  const state = await callHook<{ stats: { moves: number }; status: string }>(
    page,
    'level',
    'state',
  );
  expect(state.stats.moves).toBe(0);
  expect(state.status).toBe('playing');
});

const resizeSteps = [
  { width: 768, height: 1024 },
  { width: 1366, height: 768 },
  { width: 568, height: 320 },
  { width: 320, height: 568 },
  { width: 568, height: 320 },
] as const;

interface PlayState {
  pile: unknown;
  lines: unknown;
  basket: unknown;
  stats: { moves: number };
}

function playPart(state: PlayState): unknown {
  return { pile: state.pile, lines: state.lines, basket: state.basket, moves: state.stats.moves };
}

test('step 3.9: a level keeps its state and places through resizes and rotations', async ({
  page,
}, testInfo) => {
  // Plays a level with animations; slow on CI's software renderer.
  test.slow();
  test.skip(testInfo.project.name !== 'standard-phone', 'runs once, on a phone');
  const device = deviceFor(testInfo.project.name);
  await openLevel(page, device, 'test-queue');
  const taps = solutions['test-queue'] ?? [];
  for (const id of taps.slice(0, 3)) await tapItem(page, id, device.touch);
  await settled(page);
  const before = playPart(await callHook<PlayState>(page, 'level', 'state'));

  for (const step of resizeSteps) {
    await page.setViewportSize(step);
    await expect
      .poll(async () => {
        const spec = await callHook<{ viewport: Box }>(page, 'level', 'spec');
        return { w: spec.viewport.w, h: spec.viewport.h };
      })
      .toEqual({ w: step.width, h: step.height });
    await settled(page);
    expect(playPart(await callHook<PlayState>(page, 'level', 'state'))).toEqual(before);
    expect(await callHook<string[]>(page, 'level', 'misplaced')).toEqual([]);
    expect(checkLayoutReport(await levelReport(page))).toEqual([]);
  }

  // A resize while items are still flying: they end at the new places.
  for (const id of taps.slice(3, 6)) await tapItem(page, id, device.touch);
  await page.setViewportSize({ width: 375, height: 667 });
  await settled(page);
  expect(await callHook<string[]>(page, 'level', 'misplaced')).toEqual([]);
  expect(await callHook<number>(page, 'level', 'fixes')).toBe(0);
  const state = await callHook<PlayState>(page, 'level', 'state');
  expect(state.stats.moves).toBe(6);
});

test('step 3.10: a four-line level lays out on every size and matches its baseline', async ({
  page,
}, testInfo) => {
  const device = deviceFor(testInfo.project.name);
  await openLevel(page, device, 'dev-4');
  const report = await levelReport(page);
  expect(device.modes).toContain(report.mode);
  expect(checkLayoutReport(report)).toEqual([]);
  const spec = await callHook<{ regions: Record<string, Box> }>(page, 'level', 'spec');
  const parts = await callHook<{ name: string; rect: Box }[]>(page, 'level', 'lineParts');
  // 4 lines × (2 poles + tag + 3 pegs); the queue is empty, so no preview tags.
  expect(parts).toHaveLength(24);
  const lines = spec.regions.lines;
  for (const part of parts) {
    if (lines !== undefined) expect(inside(lines, part.rect), part.name).toBe(true);
  }
  expect(await callHook<string[]>(page, 'level', 'misplaced')).toEqual([]);
  await expect(page).toHaveScreenshot('level-start.png', { timeout: screenshotTimeout });
});

const playProjects = ['standard-phone', 'phone-sideways', 'laptop'];

test('step 3.10: all five test levels can be won by tapping, one after another', async ({
  page,
}, testInfo) => {
  // Five levels in a row with animations; slow on CI's software renderer.
  test.setTimeout(300_000);
  test.skip(!playProjects.includes(testInfo.project.name), 'runs on three sizes');
  const device = deviceFor(testInfo.project.name);
  await openLevel(page, device, 'dev-1');
  for (const id of ['dev-1', 'dev-2', 'dev-3', 'dev-4', 'dev-5']) {
    expect(await callHook<string>(page, 'level', 'id')).toBe(id);
    const taps = solutions[id] ?? [];
    for (const [index, tap] of taps.entries()) {
      await tapItem(page, tap, device.touch);
      if (id === 'dev-5' && index === 5) {
        // A level mid-play, saved for a look (not compared).
        await settled(page);
        await page.screenshot({
          path: `e2e-screenshots/level-played-${testInfo.project.name}.png`,
          scale: 'css',
        });
      }
    }
    await settled(page);
    expect(await status(page)).toBe('won');
    expect(await callHook<number>(page, 'level', 'fixes')).toBe(0);
    const panel = await callHook<PanelShown | null>(page, 'level', 'panel');
    expect(panel?.title).toBe('Level complete!');
    if (id === 'dev-5') {
      await page.screenshot({
        path: `e2e-screenshots/level-won-${testInfo.project.name}.png`,
        scale: 'css',
      });
    }
    if (panel === null) return;
    await press(page, panel.button, device.touch);
    await expect.poll(async () => callHook<PanelShown | null>(page, 'level', 'panel')).toBeNull();
  }
  // After the last test level, Next starts the first again.
  expect(await callHook<string>(page, 'level', 'id')).toBe('dev-1');
});
