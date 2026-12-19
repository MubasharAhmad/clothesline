// Shared helpers for the gameplay browser tests (level.spec.ts, feel.spec.ts).
import { expect, type Page } from '@playwright/test';
import { deviceMatrix, type MatrixDevice } from './devices.ts';
import { callHook } from './hooks.ts';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}

export function deviceFor(projectName: string): MatrixDevice {
  const device = deviceMatrix.find((entry) => entry.id === projectName);
  if (device === undefined) throw new Error(`No matrix entry for project ${projectName}`);
  return device;
}

/** Opens a level straight away; `extra` adds page flags such as `motion=reduced`. */
export async function openLevel(
  page: Page,
  device: MatrixDevice,
  levelId: string,
  animSpeed?: number,
  extra = '',
): Promise<void> {
  const speed = animSpeed === undefined ? '' : `&animspeed=${String(animSpeed)}`;
  const more = extra === '' ? '' : `&${extra}`;
  await page.goto(`/?test&insets=${device.insets.join(',')}&level=${levelId}${speed}${more}`);
  await expect(page.locator('body[data-scene="Level"]')).toBeAttached();
  await expect.poll(async () => callHook<string>(page, 'level', 'id')).toBe(levelId);
}

export async function tapItem(page: Page, id: string, touch: boolean): Promise<void> {
  const point = await callHook<Point | undefined>(page, 'level', 'pointOf', [id]);
  if (point === undefined) throw new Error(`${id} is not on the pile`);
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

export async function press(page: Page, point: Point, touch: boolean): Promise<void> {
  if (touch) await page.touchscreen.tap(point.x, point.y);
  else await page.mouse.click(point.x, point.y);
}

export async function status(page: Page): Promise<string> {
  return (await callHook<{ status: string }>(page, 'level', 'state')).status;
}

// Animations run on the game clock, which crawls when CI's software renderer
// draws a large canvas, so waiting for them can take long on big screens.
export async function settled(page: Page): Promise<void> {
  await expect
    .poll(async () => callHook<boolean>(page, 'level', 'idle'), { timeout: 120_000 })
    .toBe(true);
}
