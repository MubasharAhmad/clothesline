import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { checkLayoutReport, type LayoutReport } from '../src/layout/layoutReport.ts';
import { callHook } from './hooks.ts';
import {
  type Box,
  deviceFor,
  openLevel,
  type Point,
  press,
  settled,
  status,
  tapItem,
} from './levelHelpers.ts';
import { solutions } from './solutions.ts';

// Phase 6: one level per special piece (levels/pieces/). On every matrix size the piece's
// first-time intro shows with its demo and fits, and after "Got it" the level lays out with
// everything in its place. On three sizes each level is won by tapping.

interface PieceLevel {
  id: string;
  intro?: string;
}

const pieceLevels: PieceLevel[] = readdirSync(new URL('../levels/pieces/', import.meta.url))
  .filter((name) => name.endsWith('.json'))
  .sort()
  .map(
    (name) =>
      JSON.parse(
        readFileSync(new URL(`../levels/pieces/${name}`, import.meta.url), 'utf8'),
      ) as PieceLevel,
  );

interface IntroShown {
  piece: string;
  button: Point;
  demo: { box: Box; objects: number };
}

const shotProjects = ['standard-phone', 'laptop'];
const playProjects = ['standard-phone', 'phone-sideways', 'laptop'];

function inside(outer: Box, inner: Box): boolean {
  return (
    inner.x >= outer.x - 1 &&
    inner.y >= outer.y - 1 &&
    inner.x + inner.w <= outer.x + outer.w + 1 &&
    inner.y + inner.h <= outer.y + outer.h + 1
  );
}

async function layoutClean(page: import('@playwright/test').Page): Promise<void> {
  const reports = await callHook<LayoutReport[]>(page, 'layoutReport');
  for (const report of reports) expect(checkLayoutReport(report)).toEqual([]);
}

test('Phase 6: each piece level shows its intro, then lays out in place', async ({
  page,
}, testInfo) => {
  // One level per piece, each opened and drawn; the 4K and tablet sizes draw slowly on CI.
  test.setTimeout(120_000 + pieceLevels.length * 90_000);
  const device = deviceFor(testInfo.project.name);
  for (const level of pieceLevels) {
    await openLevel(page, device, level.id, 20);
    const intro = await callHook<IntroShown | null>(page, 'level', 'intro');
    // The mixed level introduces nothing; every other piece level introduces its piece.
    expect(intro?.piece ?? null, `${level.id} intro`).toBe(level.intro ?? null);
    if (intro === null) {
      await settled(page);
      expect(await callHook<string[]>(page, 'level', 'misplaced'), level.id).toEqual([]);
      await layoutClean(page);
      if (shotProjects.includes(testInfo.project.name)) {
        await page.screenshot({
          path: `e2e-screenshots/piece-level-${level.id}-${testInfo.project.name}.png`,
          scale: 'css',
        });
      }
      continue;
    }
    expect(intro.demo.objects, `${level.id} demo`).toBeGreaterThan(0);
    const spec = await callHook<{ viewport: Box }>(page, 'level', 'spec');
    expect(inside(spec.viewport, intro.demo.box)).toBe(true);
    await layoutClean(page);
    if (shotProjects.includes(testInfo.project.name)) {
      await page.screenshot({
        path: `e2e-screenshots/piece-intro-${level.id}-${testInfo.project.name}.png`,
        scale: 'css',
      });
    }
    await press(page, intro.button, device.touch);
    await expect.poll(async () => callHook<IntroShown | null>(page, 'level', 'intro')).toBeNull();
    await settled(page);
    expect(await callHook<string[]>(page, 'level', 'misplaced'), level.id).toEqual([]);
    await layoutClean(page);
    if (shotProjects.includes(testInfo.project.name)) {
      await page.screenshot({
        path: `e2e-screenshots/piece-level-${level.id}-${testInfo.project.name}.png`,
        scale: 'css',
      });
    }
  }
});

test('Phase 6: each piece level can be won by tapping', async ({ page }, testInfo) => {
  test.setTimeout(60_000 + pieceLevels.length * 120_000);
  test.skip(!playProjects.includes(testInfo.project.name), 'runs on three sizes');
  const device = deviceFor(testInfo.project.name);
  for (const level of pieceLevels) {
    await openLevel(page, device, level.id, 4, 'nointro');
    expect(await callHook<IntroShown | null>(page, 'level', 'intro')).toBeNull();
    const taps = solutions[level.id];
    expect(taps, `${level.id} has a stored solution`).toBeDefined();
    for (const tap of taps ?? []) await tapItem(page, tap, device.touch);
    await settled(page);
    expect(await status(page), level.id).toBe('won');
    expect(await callHook<number>(page, 'level', 'fixes')).toBe(0);
  }
});

test('Phase 6: an intro shows once per session', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'standard-phone', 'runs on one size');
  const device = deviceFor(testInfo.project.name);
  const level = pieceLevels.find((entry) => entry.intro !== undefined);
  if (level === undefined) return;
  await openLevel(page, device, level.id, 20);
  const intro = await callHook<IntroShown | null>(page, 'level', 'intro');
  expect(intro).not.toBeNull();
  // Board taps wait for the intro.
  const before = await callHook<{ pile: unknown[] }>(page, 'level', 'state');
  const first = solutions[level.id]?.[0];
  if (first !== undefined) await tapItem(page, first, device.touch);
  const after = await callHook<{ pile: unknown[] }>(page, 'level', 'state');
  expect(after.pile.length).toBe(before.pile.length);
  if (intro !== null) await press(page, intro.button, device.touch);
  await expect.poll(async () => callHook<IntroShown | null>(page, 'level', 'intro')).toBeNull();
  if (first !== undefined) await tapItem(page, first, device.touch);
  await expect
    .poll(async () => (await callHook<{ pile: unknown[] }>(page, 'level', 'state')).pile.length)
    .toBe(before.pile.length - 1);
  await callHook(page, 'level', 'restart');
  await expect.poll(async () => callHook<string>(page, 'level', 'id')).toBe(level.id);
  expect(await callHook<IntroShown | null>(page, 'level', 'intro')).toBeNull();
});
