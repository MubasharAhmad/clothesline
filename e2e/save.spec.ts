import { expect, type Page, test } from '@playwright/test';
import { checkLayoutReport, type LayoutReport } from '../src/layout/layoutReport.ts';
import type { MatrixDevice } from './devices.ts';
import { callHook } from './hooks.ts';
import { deviceFor, type Point, press, settled, status, tapItem } from './levelHelpers.ts';
import { solutions } from './solutions.ts';

// Phase 9: progress and settings survive a reload, a level left in the middle resumes exactly,
// a broken newest copy falls back to the one before, saves too big for (or refused by)
// localStorage go to IndexedDB, and "Delete my data" starts the game again as new.

const animSpeed = 1000;
/** Sizes whose screenshots are saved for people to look at (not compared). */
const lookSizes = ['standard-phone', 'laptop'];

interface PopupShown {
  id: string;
  title: string;
  buttons: Record<string, Point>;
  text: Record<string, string>;
}

interface SaveInfo {
  kind: string;
  fromBackup: boolean;
  problems: { slot: string; reason: string }[];
  saving: boolean;
  errors: string[];
}

interface CoreState {
  status: string;
  stats: { moves: number; time: number };
  [key: string]: unknown;
}

function address(device: MatrixDevice): string {
  return `/?test&insets=${device.insets.join(',')}&animspeed=${String(animSpeed)}`;
}

async function look(page: Page, name: string, project: string): Promise<void> {
  if (!lookSizes.includes(project)) return;
  await page.screenshot({ path: `e2e-screenshots/save-${name}-${project}.png`, scale: 'css' });
}

async function checkScreen(page: Page, scene: string): Promise<void> {
  const reports = await callHook<LayoutReport[]>(page, 'layoutReport');
  const report = reports.find((entry) => entry.scene === scene);
  if (report === undefined) throw new Error(`No layout report for ${scene}`);
  expect(checkLayoutReport(report)).toEqual([]);
}

function buttonOf(popup: PopupShown | null, id: string): Point {
  const point = popup?.buttons[id];
  if (point === undefined) throw new Error(`popup ${popup?.id ?? 'none'} has no ${id} button`);
  return point;
}

async function levelPopup(page: Page): Promise<PopupShown | null> {
  return callHook<PopupShown | null>(page, 'level', 'popup');
}

async function homeButton(page: Page, id: string): Promise<Point> {
  const buttons = await callHook<Record<string, Point>>(page, 'home', 'buttons');
  const point = buttons[id];
  if (point === undefined) throw new Error(`Home has no ${id} button`);
  return point;
}

async function saveInfo(page: Page): Promise<SaveInfo> {
  return callHook<SaveInfo>(page, 'save', 'info');
}

/** Writes the waiting changes now, as hiding the page would. */
async function flush(page: Page): Promise<void> {
  await callHook(page, 'save', 'flush');
}

/** The copy written last (the higher write count). */
async function newestSlot(page: Page): Promise<string> {
  return page.evaluate(() => {
    const seq = (key: string): number => {
      try {
        const envelope = JSON.parse(window.localStorage.getItem(`clothesline.${key}`) ?? '') as {
          seq?: unknown;
        };
        return typeof envelope.seq === 'number' ? envelope.seq : 0;
      } catch {
        return 0;
      }
    };
    return seq('save-a') > seq('save-b') ? 'save-a' : 'save-b';
  });
}

async function coreState(page: Page): Promise<CoreState> {
  return callHook<CoreState>(page, 'level', 'state');
}

/** The state without the level clock, which runs on between the save and the check. */
function withoutClock(state: CoreState): unknown {
  return { ...state, stats: { ...state.stats, time: 0 } };
}

function steps(levelId: string): readonly string[] {
  const list = solutions[levelId];
  if (list === undefined || list.length < 3) throw new Error(`no solution for ${levelId}`);
  return list;
}

async function storedKeys(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Object.keys(window.localStorage).filter((key) => key.startsWith('clothesline.')),
  );
}

test('steps 9.3 and 9.5: progress, coins and settings survive a reload', async ({
  page,
}, testInfo) => {
  test.slow();
  test.skip(!['small-phone', 'laptop'].includes(testInfo.project.name), 'runs on two sizes');
  const device = deviceFor(testInfo.project.name);
  await page.goto(address(device));
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  expect((await saveInfo(page)).kind).toBe('empty');
  for (const id of steps('dev-1')) await tapItem(page, id, device.touch);
  await settled(page);
  expect(await status(page)).toBe('won');
  await press(page, buttonOf(await levelPopup(page), 'secondary'), device.touch);
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();

  // Music off on the settings screen.
  await press(page, await homeButton(page, 'settings'), device.touch);
  await expect(page.locator('body[data-scene="Settings"]')).toBeAttached();
  const toggles = await callHook<Record<string, { centre: Point; on: boolean }>>(
    page,
    'settingsScreen',
    'toggles',
  );
  const music = toggles.music;
  if (music === undefined) throw new Error('no music switch');
  await press(page, music.centre, device.touch);
  await expect
    .poll(async () => (await callHook<{ music: boolean }>(page, 'settings')).music)
    .toBe(false);
  await flush(page);
  expect(await storedKeys(page)).toContain('clothesline.save-a');

  // A reload is no longer a first launch: Home, with level 2, the coins and music off.
  await page.reload();
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  expect((await saveInfo(page)).kind).toBe('loaded');
  expect(await callHook<number>(page, 'home', 'level')).toBe(2);
  expect(await callHook<number>(page, 'home', 'coins')).toBe(20);
  expect((await callHook<{ music: boolean }>(page, 'settings')).music).toBe(false);
  await press(page, await homeButton(page, 'settings'), device.touch);
  await expect(page.locator('body[data-scene="Settings"]')).toBeAttached();
  const after = await callHook<Record<string, { on: boolean }>>(page, 'settingsScreen', 'toggles');
  expect(after.music?.on).toBe(false);
});

test('step 9.4: a reload in the middle of a level resumes it exactly', async ({
  page,
}, testInfo) => {
  test.slow();
  const project = testInfo.project.name;
  test.skip(!['standard-phone', 'phone-sideways', 'laptop'].includes(project), 'three sizes');
  const device = deviceFor(project);
  await page.goto(address(device));
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  const taps = steps('dev-1');
  for (const id of taps.slice(0, 2)) await tapItem(page, id, device.touch);
  await settled(page);
  const before = await coreState(page);
  expect(before.stats.moves).toBe(2);
  await flush(page);

  await page.reload();
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  await expect.poll(async () => (await levelPopup(page))?.id).toBe('welcome');
  const welcome = await levelPopup(page);
  expect(welcome?.title).toBe('Welcome back!');
  expect(welcome?.text.text).toBe('Level 1 is just as you left it.');
  expect(withoutClock(await coreState(page))).toEqual(withoutClock(before));
  await checkScreen(page, 'Level');
  await look(page, 'resume-welcome', project);
  // Keep playing: the level goes on from where it was and can be won.
  await press(page, buttonOf(welcome, 'primary'), device.touch);
  await expect.poll(async () => levelPopup(page)).toBeNull();
  await look(page, 'resumed-level', project);
  for (const id of taps.slice(2)) await tapItem(page, id, device.touch);
  await settled(page);
  expect(await status(page)).toBe('won');
  await flush(page);

  // A won level leaves nothing to resume.
  await page.reload();
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  expect(await callHook<number>(page, 'home', 'level')).toBe(2);

  // Start over: level 2 again from its first move.
  await press(page, await homeButton(page, 'play'), device.touch);
  await expect
    .poll(async () => (await callHook<PopupShown | null>(page, 'home', 'popup'))?.id)
    .toBe('levelStart');
  await press(
    page,
    buttonOf(await callHook<PopupShown | null>(page, 'home', 'popup'), 'primary'),
    device.touch,
  );
  await expect.poll(async () => callHook<string>(page, 'level', 'id')).toBe('dev-2');
  const [first] = steps('dev-2');
  if (first === undefined) throw new Error('no first move');
  await tapItem(page, first, device.touch);
  await settled(page);
  await flush(page);
  await page.reload();
  await expect.poll(async () => (await levelPopup(page))?.id).toBe('welcome');
  expect((await levelPopup(page))?.text.text).toBe('Level 2 is just as you left it.');
  await press(page, buttonOf(await levelPopup(page), 'secondary'), device.touch);
  await expect.poll(async () => (await coreState(page)).stats.moves).toBe(0);
  await expect.poll(async () => levelPopup(page)).toBeNull();
});

test('step 9.6: a broken newest save falls back to the copy before it', async ({
  page,
}, testInfo) => {
  test.slow();
  test.skip(testInfo.project.name !== 'laptop', 'runs on the laptop');
  const device = deviceFor(testInfo.project.name);
  await page.goto(address(device));
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  const [first, second] = steps('dev-1');
  if (first === undefined || second === undefined) throw new Error('no moves');
  await tapItem(page, first, device.touch);
  await settled(page);
  await flush(page);
  const afterOne = await newestSlot(page);
  await tapItem(page, second, device.touch);
  await settled(page);
  await flush(page);
  // The second move went to the other copy; cut it short as a crash mid-write would.
  const afterTwo = await newestSlot(page);
  expect(afterTwo).not.toBe(afterOne);
  await page.evaluate((key) => {
    const text = window.localStorage.getItem(`clothesline.${key}`) ?? '';
    window.localStorage.setItem(`clothesline.${key}`, text.slice(0, text.length / 2));
  }, afterTwo);

  await page.reload();
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  const info = await saveInfo(page);
  expect(info.kind).toBe('loaded');
  expect(info.fromBackup).toBe(true);
  expect(info.problems.map((problem) => problem.slot)).toEqual([afterTwo]);
  await expect.poll(async () => (await levelPopup(page))?.id).toBe('welcome');
  expect((await coreState(page)).stats.moves).toBe(1);

  // Nothing readable at all: the game starts as new instead of failing.
  await flush(page);
  await page.evaluate(() => {
    window.localStorage.setItem('clothesline.save-a', 'not a save');
    window.localStorage.setItem('clothesline.save-b', '{"format":"clothesline-save"');
  });
  await page.reload();
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  expect((await saveInfo(page)).kind).toBe('broken');
  expect(await callHook<number>(page, 'level', 'number')).toBe(1);
  expect((await levelPopup(page))?.id ?? null).toBeNull();
});

test('step 9.1: saves that localStorage refuses go to IndexedDB', async ({ page }, testInfo) => {
  test.slow();
  test.skip(testInfo.project.name !== 'laptop', 'runs on the laptop');
  const device = deviceFor(testInfo.project.name);
  // localStorage turned off for the game, as some private windows do.
  await page.addInitScript(() => {
    const descriptor = Object.getOwnPropertyDescriptor(Storage.prototype, 'setItem');
    const original = descriptor?.value as (this: Storage, key: string, value: string) => void;
    Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
      if (key.startsWith('clothesline.')) throw new DOMException('full', 'QuotaExceededError');
      original.call(this, key, value);
    };
  });
  await page.goto(address(device));
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  const [first] = steps('dev-1');
  if (first === undefined) throw new Error('no first move');
  await tapItem(page, first, device.touch);
  await settled(page);
  await flush(page);
  expect((await saveInfo(page)).errors).toEqual([]);
  expect(await storedKeys(page)).toEqual([]);

  await page.reload();
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  expect((await saveInfo(page)).kind).toBe('loaded');
  await expect.poll(async () => (await levelPopup(page))?.id).toBe('welcome');
  expect((await coreState(page)).stats.moves).toBe(1);
});

test('step 9.7: "Delete my data" asks first, then starts the game again as new', async ({
  page,
}, testInfo) => {
  test.slow();
  const project = testInfo.project.name;
  test.skip(!lookSizes.includes(project), 'runs on two sizes');
  const device = deviceFor(project);
  await page.goto(address(device));
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  for (const id of steps('dev-1')) await tapItem(page, id, device.touch);
  await settled(page);
  await press(page, buttonOf(await levelPopup(page), 'secondary'), device.touch);
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  await press(page, await homeButton(page, 'settings'), device.touch);
  await expect(page.locator('body[data-scene="Settings"]')).toBeAttached();
  await look(page, 'settings', project);

  // The button is the last row; the list scrolls to it on short screens.
  await callHook(page, 'settingsScreen', 'scrollTo', ['deleteData']);
  await expect
    .poll(
      async () =>
        (await callHook<{ shown: boolean }>(page, 'settingsScreen', 'button', ['deleteData']))
          .shown,
    )
    .toBe(true);
  await checkScreen(page, 'Settings');
  await look(page, 'settings-delete-row', project);
  const button = await callHook<{ centre: Point }>(page, 'settingsScreen', 'button', [
    'deleteData',
  ]);
  await press(page, button.centre, device.touch);
  const popup = (): Promise<PopupShown | null> =>
    callHook<PopupShown | null>(page, 'settingsScreen', 'popup');
  await expect.poll(async () => (await popup())?.id).toBe('deleteData');
  expect((await popup())?.title).toBe('Delete your data?');
  await checkScreen(page, 'Settings');
  await look(page, 'delete-confirm', project);

  // Cancel (the main button, so Enter and Esc never delete) keeps everything.
  await press(page, buttonOf(await popup(), 'primary'), device.touch);
  await expect.poll(async () => popup()).toBeNull();
  expect(await storedKeys(page)).not.toEqual([]);

  // Delete removes the save and starts again: a first launch opens level 1.
  await press(page, button.centre, device.touch);
  await expect.poll(async () => (await popup())?.id).toBe('deleteData');
  await press(page, buttonOf(await popup(), 'secondary'), device.touch);
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached({ timeout: 60_000 });
  expect((await saveInfo(page)).kind).toBe('empty');
  expect(await callHook<number>(page, 'level', 'number')).toBe(1);
  expect((await callHook<{ music: boolean }>(page, 'settings')).music).toBe(true);
});

test('steps 9.4 and 9.7: the welcome-back and delete popups lay out on every size', async ({
  page,
}, testInfo) => {
  test.slow();
  const device = deviceFor(testInfo.project.name);
  await page.goto(address(device));
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  const [first] = steps('dev-1');
  if (first === undefined) throw new Error('no first move');
  await tapItem(page, first, device.touch);
  await settled(page);
  await flush(page);
  await page.reload();
  await expect.poll(async () => (await levelPopup(page))?.id).toBe('welcome');
  await checkScreen(page, 'Level');

  await page.goto(`/?test&home&insets=${device.insets.join(',')}`);
  await expect(page.locator('body[data-scene="Home"]')).toBeAttached();
  await press(page, await homeButton(page, 'settings'), device.touch);
  await expect(page.locator('body[data-scene="Settings"]')).toBeAttached();
  await callHook(page, 'settingsScreen', 'scrollTo', ['deleteData']);
  const row = await callHook<{ centre: Point; shown: boolean }>(page, 'settingsScreen', 'button', [
    'deleteData',
  ]);
  expect(row.shown).toBe(true);
  await checkScreen(page, 'Settings');
  await press(page, row.centre, device.touch);
  await expect
    .poll(async () => (await callHook<PopupShown | null>(page, 'settingsScreen', 'popup'))?.id)
    .toBe('deleteData');
  await checkScreen(page, 'Settings');
});
