import { expect, type Page, test } from '@playwright/test';
import { checkLayoutReport, type LayoutReport } from '../src/layout/layoutReport.ts';
import { deviceMatrix, type MatrixDevice } from './devices.ts';
import { callHook } from './hooks.ts';

// Step 2.12, RESPONSIVE.md section 10.1: on every matrix entry, with the
// entry's safe area insets, the runtime layout report must pass and the screen
// must match its stored baseline. Plus the resize test (check 4).

const scenes = [
  { name: 'home', scene: 'Home', query: '&home' },
  { name: 'gameplay-demo', scene: 'LayoutDemo', query: '&demo=layout' },
] as const;
const screenshotTimeout = 90_000;

function deviceFor(projectName: string): MatrixDevice {
  const device = deviceMatrix.find((entry) => entry.id === projectName);
  if (device === undefined) throw new Error(`No matrix entry for project ${projectName}`);
  return device;
}

function insetsQuery(device: MatrixDevice): string {
  return `insets=${device.insets.join(',')}`;
}

async function reports(page: Page): Promise<LayoutReport[]> {
  return callHook<LayoutReport[]>(page, 'layoutReport');
}

for (const entry of scenes) {
  test(`${entry.name} passes the layout report and matches its baseline`, async ({
    page,
  }, testInfo) => {
    const device = deviceFor(testInfo.project.name);
    await page.goto(`/?test&${insetsQuery(device)}${entry.query}`);
    await expect(page.locator(`body[data-scene="${entry.scene}"]`)).toBeAttached();

    const [report, ...others] = await reports(page);
    expect(others).toEqual([]);
    expect(report?.scene).toBe(entry.scene);
    expect(device.modes).toContain(report?.mode);
    if (report === undefined) return;
    expect(report.texts.length).toBeGreaterThan(0);
    expect(checkLayoutReport(report)).toEqual([]);

    // Taking two matching 4K pictures with software WebGL can take most of a minute.
    await expect(page).toHaveScreenshot(`${entry.name}.png`, { timeout: screenshotTimeout });
  });
}

interface DemoState {
  pile: { id: string }[];
  lines: unknown;
  basket: unknown;
  stats: { moves: number };
}

const resizeProject = 'standard-phone';
/** Three matrix sizes, then two rotations of the last one. */
const resizeSteps = [
  { width: 768, height: 1024 },
  { width: 1366, height: 768 },
  { width: 568, height: 320 },
  { width: 320, height: 568 },
  { width: 568, height: 320 },
] as const;

async function demoState(page: Page): Promise<DemoState> {
  return callHook<DemoState>(page, 'demoGame', 'state');
}

async function tapItem(page: Page, touch: boolean): Promise<void> {
  const [id] = await callHook<string[]>(page, 'demoGame', 'tappable');
  if (id === undefined) throw new Error('No item can be tapped');
  const point = await callHook<{ x: number; y: number }>(page, 'demoGame', 'pointOf', [id]);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

async function viewportOf(page: Page): Promise<{ w: number; h: number }> {
  const spec = await callHook<{ viewport: { w: number; h: number } }>(page, 'layoutDemo', 'spec');
  return { w: spec.viewport.w, h: spec.viewport.h };
}

test('a level keeps its state through resizes and rotations', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== resizeProject, 'runs once, on a phone');
  const device = deviceFor(testInfo.project.name);
  await page.goto(`/?test&demo=layout&${insetsQuery(device)}`);
  await expect(page.locator('body[data-scene="LayoutDemo"]')).toBeAttached();

  for (let move = 1; move <= 3; move += 1) {
    await tapItem(page, device.touch);
    await expect.poll(async () => (await demoState(page)).stats.moves).toBe(move);
  }
  const before = await demoState(page);
  expect(before.pile).toHaveLength(3);

  for (const step of resizeSteps) {
    await page.setViewportSize(step);
    await expect.poll(async () => viewportOf(page)).toEqual({ w: step.width, h: step.height });
    expect(await demoState(page)).toEqual(before);
    expect(await callHook<string[]>(page, 'demoGame', 'misplaced')).toEqual([]);
    const [report] = await reports(page);
    expect(report).toBeDefined();
    if (report !== undefined) expect(checkLayoutReport(report)).toEqual([]);
  }
});
