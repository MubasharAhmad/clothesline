import { expect, type Page, test } from '@playwright/test';
import { checkLayoutReport, type LayoutReport } from '../src/layout/layoutReport.ts';
import type { MatrixDevice } from './devices.ts';
import { callHook } from './hooks.ts';
import { deviceFor, type Point, press, settled, status, tapItem } from './levelHelpers.ts';
import { solutions } from './solutions.ts';

// Phase 8: the splash, Home, settings, level start and pause screens on every size, the main
// flow (FEATURES 16.2) and keyboard-only play (PLAN 8.11).

const screenshotTimeout = 90_000;
/** Sizes whose screenshots are saved for people to look at (not compared). */
const lookSizes = ['standard-phone', 'laptop'];
const flowSizes = ['small-phone', 'phone-sideways', 'laptop'];
const animSpeed = 1000;

interface PopupShown {
  id: string;
  title: string;
  buttons: Record<string, Point>;
  text: Record<string, string>;
}

function insets(device: MatrixDevice): string {
  return `insets=${device.insets.join(',')}`;
}

async function onlyReport(page: Page, scene: string): Promise<LayoutReport> {
  const reports = await callHook<LayoutReport[]>(page, 'layoutReport');
  const report = reports.find((entry) => entry.scene === scene);
  if (report === undefined) throw new Error(`No layout report for ${scene}`);
  expect(reports.map((entry) => entry.scene)).toEqual([scene]);
  return report;
}

async function checkScreen(page: Page, scene: string, device: MatrixDevice): Promise<void> {
  const report = await onlyReport(page, scene);
  expect(device.modes).toContain(report.mode);
  expect(report.texts.length).toBeGreaterThan(0);
  expect(checkLayoutReport(report)).toEqual([]);
}

async function look(page: Page, name: string, project: string): Promise<void> {
  if (!lookSizes.includes(project)) return;
  await page.screenshot({ path: `e2e-screenshots/screen-${name}-${project}.png`, scale: 'css' });
}

function buttonOf(popup: PopupShown | null, id: string): Point {
  const point = popup?.buttons[id];
  if (point === undefined) throw new Error(`popup ${popup?.id ?? 'none'} has no ${id} button`);
  return point;
}

async function homeButton(page: Page, id: string): Promise<Point> {
  const buttons = await callHook<Record<string, Point>>(page, 'home', 'buttons');
  const point = buttons[id];
  if (point === undefined) throw new Error(`Home has no ${id} button`);
  return point;
}

async function homePopup(page: Page): Promise<PopupShown | null> {
  return callHook<PopupShown | null>(page, 'home', 'popup');
}

async function levelPopup(page: Page): Promise<PopupShown | null> {
  return callHook<PopupShown | null>(page, 'level', 'popup');
}

test('step 8.3: the splash lays out on every size', async ({ page }, testInfo) => {
  const device = deviceFor(testInfo.project.name);
  await page.goto(`/?test&splash&${insets(device)}`);
  await expect(page.locator('body[data-scene="Preload"]')).toBeAttached();
  await checkScreen(page, 'Preload', device);
  await look(page, 'splash', testInfo.project.name);
});

test('steps 8.4 to 8.6 and 8.9: Home, settings, level start and pause on every size', async ({
  page,
}, testInfo) => {
  test.slow();
  const project = testInfo.project.name;
  const device = deviceFor(project);
  await page.goto(`/?test&home&${insets(device)}`);
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  await checkScreen(page, 'Home', device);
  await look(page, 'home', project);

  // A side button says its screen comes later, in one popup.
  await press(page, await homeButton(page, 'shop'), device.touch);
  await expect.poll(async () => (await homePopup(page))?.title).toBe('Shop');
  await checkScreen(page, 'Home', device);
  await press(page, buttonOf(await homePopup(page), 'primary'), device.touch);
  await expect.poll(async () => homePopup(page)).toBeNull();

  // Settings: every setting as a control, laid out and scrolled if it does not fit.
  await press(page, await homeButton(page, 'settings'), device.touch);
  await expect(page.locator('body[data-scene="Settings"]')).toBeAttached();
  await checkScreen(page, 'Settings', device);
  await expect(page).toHaveScreenshot('settings.png', { timeout: screenshotTimeout });
  await look(page, 'settings', project);
  const view = await callHook<{ first: number; visible: number; lines: number }>(
    page,
    'settingsScreen',
    'view',
  );
  if (view.visible < view.lines) {
    const arrows = await callHook<{ down: Point }>(page, 'settingsScreen', 'arrows');
    await press(page, arrows.down, device.touch);
    await expect
      .poll(async () => (await callHook<{ first: number }>(page, 'settingsScreen', 'view')).first)
      .toBe(1);
    await checkScreen(page, 'Settings', device);
  }
  await press(page, await callHook<Point>(page, 'settingsScreen', 'back'), device.touch);
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();

  // Play opens the level start popup; its Play starts the level.
  await press(page, await homeButton(page, 'play'), device.touch);
  await expect.poll(async () => (await homePopup(page))?.id).toBe('levelStart');
  const start = await homePopup(page);
  expect(start?.title).toBe('Level 1');
  expect(start?.text.difficulty).toBe('Normal');
  await checkScreen(page, 'Home', device);
  await look(page, 'level-start', project);
  await press(page, buttonOf(start, 'primary'), device.touch);
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  await expect.poll(async () => callHook<string>(page, 'level', 'id')).toBe('dev-1');

  // Pause, then Home: no move was made, so it leaves without asking.
  await press(page, await pauseCentre(page), device.touch);
  await expect.poll(async () => (await levelPopup(page))?.id).toBe('pause');
  await checkScreen(page, 'Level', device);
  await look(page, 'pause', project);
  await press(page, buttonOf(await levelPopup(page), 'tertiary'), device.touch);
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
});

async function pauseCentre(page: Page): Promise<Point> {
  const spec = await callHook<{
    buttons: { id: string; rect: { x: number; y: number; w: number; h: number } }[];
  }>(page, 'level', 'spec');
  const pause = spec.buttons.find((button) => button.id === 'pause');
  if (pause === undefined) throw new Error('no pause button');
  return { x: pause.rect.x + pause.rect.w / 2, y: pause.rect.y + pause.rect.h / 2 };
}

test('step 8.10: the main flow from a first launch, through a win, Home and back', async ({
  page,
}, testInfo) => {
  test.slow();
  test.skip(!flowSizes.includes(testInfo.project.name), 'runs on three sizes');
  const device = deviceFor(testInfo.project.name);
  // A first launch goes straight to level 1 (FEATURES 16.2).
  await page.goto(`/?test&${insets(device)}&animspeed=${String(animSpeed)}`);
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  expect(await callHook<string>(page, 'level', 'id')).toBe('dev-1');
  expect(await callHook<number>(page, 'level', 'number')).toBe(1);
  for (const id of solutions['dev-1'] ?? []) await tapItem(page, id, device.touch);
  await settled(page);
  expect(await status(page)).toBe('won');
  const win = await levelPopup(page);
  expect(win?.id).toBe('win');
  expect(win?.text.coins).toBe('20');

  // Home now offers level 2, and the coins won show on the counter.
  await press(page, buttonOf(win, 'secondary'), device.touch);
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  expect(await callHook<number>(page, 'home', 'level')).toBe(2);
  expect(await callHook<number>(page, 'home', 'coins')).toBe(20);

  // Popups queued for Home show one at a time (FEATURES 16.3).
  await callHook(page, 'home', 'queueForHome', ['first']);
  await callHook(page, 'home', 'queueForHome', ['second']);
  await expect.poll(async () => (await homePopup(page))?.id).toBe('notice-first');
  await press(page, buttonOf(await homePopup(page), 'primary'), device.touch);
  await expect.poll(async () => (await homePopup(page))?.id).toBe('notice-second');
  await press(page, buttonOf(await homePopup(page), 'primary'), device.touch);
  await expect.poll(async () => homePopup(page)).toBeNull();

  await press(page, await homeButton(page, 'play'), device.touch);
  await expect.poll(async () => (await homePopup(page))?.title).toBe('Level 2');
  await press(page, buttonOf(await homePopup(page), 'primary'), device.touch);
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  await expect.poll(async () => callHook<string>(page, 'level', 'id')).toBe('dev-2');

  // After a move, leaving asks first, because it costs a life (FEATURES 11).
  const [firstTap] = solutions['dev-2'] ?? [];
  if (firstTap === undefined) throw new Error('no solution for dev-2');
  await tapItem(page, firstTap, device.touch);
  await settled(page);
  await press(page, await pauseCentre(page), device.touch);
  await expect.poll(async () => (await levelPopup(page))?.id).toBe('pause');
  await press(page, buttonOf(await levelPopup(page), 'tertiary'), device.touch);
  await expect
    .poll(async () => (await levelPopup(page))?.text.warning)
    .toBe("You'll lose a life if you leave now.");
  await checkScreen(page, 'Level', device);
  // Keep playing goes back to the menu; Resume closes the popup.
  await press(page, buttonOf(await levelPopup(page), 'primary'), device.touch);
  await expect.poll(async () => (await levelPopup(page))?.title).toBe('Paused');
  await press(page, buttonOf(await levelPopup(page), 'primary'), device.touch);
  await expect.poll(async () => levelPopup(page)).toBeNull();
  expect(await status(page)).toBe('playing');
});

async function focused(page: Page): Promise<string | null> {
  return callHook<string | null>(page, 'level', 'focused');
}

async function moves(page: Page): Promise<number> {
  return (await callHook<{ stats: { moves: number } }>(page, 'level', 'state')).stats.moves;
}

test('step 8.11: a level can be played with the keyboard alone', async ({ page }, testInfo) => {
  test.slow();
  test.skip(testInfo.project.name !== 'laptop', 'runs on the laptop');
  await page.goto(`/?test&home&animspeed=${String(animSpeed)}`);
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  // Enter presses Play, then the level start popup's Play.
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await homePopup(page))?.id).toBe('levelStart');
  await page.keyboard.press('Enter');
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  await expect.poll(async () => callHook<string>(page, 'level', 'id')).toBe('dev-1');

  // Esc opens and closes the pause popup.
  await page.keyboard.press('Escape');
  await expect.poll(async () => (await levelPopup(page))?.id).toBe('pause');
  await page.keyboard.press('Escape');
  await expect.poll(async () => levelPopup(page)).toBeNull();

  const taps = solutions['dev-1'] ?? [];
  for (const [index, id] of taps.entries()) {
    // Tab moves the focus ring through the pause button and the items that can be tapped.
    for (let presses = 0; presses < 40 && (await focused(page)) !== id; presses += 1) {
      await page.keyboard.press('Tab');
    }
    expect(await focused(page)).toBe(id);
    await page.keyboard.press('Enter');
    await expect.poll(async () => moves(page)).toBe(index + 1);
    // Z takes the first move back once, and it is made again.
    if (index === 0) {
      await settled(page);
      await page.keyboard.press('z');
      await expect.poll(async () => moves(page)).toBe(0);
      for (let presses = 0; presses < 40 && (await focused(page)) !== id; presses += 1) {
        await page.keyboard.press('Tab');
      }
      await page.keyboard.press('Enter');
      await expect.poll(async () => moves(page)).toBe(1);
    }
  }
  await settled(page);
  expect(await status(page)).toBe('won');
  expect((await levelPopup(page))?.id).toBe('win');
  // Enter presses Next.
  await page.keyboard.press('Enter');
  await expect.poll(async () => callHook<string>(page, 'level', 'id')).toBe('dev-2');
});
