import { expect, test } from '@playwright/test';
import { callHook } from './hooks.ts';
import { deviceFor, openLevel, settled, tapItem } from './levelHelpers.ts';

// Phase 4: game feel and sound basics.

const twoSizes = ['standard-phone', 'laptop'];

interface Timing {
  taps: number[];
  flights: { created: number; firstFrame?: number }[];
}

test('step 4.1: the flight starts in the same frame as the tap', async ({ page }, testInfo) => {
  test.skip(!twoSizes.includes(testInfo.project.name), 'runs on two sizes');
  const device = deviceFor(testInfo.project.name);
  await openLevel(page, device, 'test-basic');
  // r3 lies on top, b2 is under it; tap them one at a time from a still board.
  for (const id of ['r3', 'b2']) {
    await settled(page);
    await tapItem(page, id, device.touch);
    await expect
      .poll(
        async () => (await callHook<Timing>(page, 'level', 'timing')).flights.at(-1)?.firstFrame,
      )
      .toBeDefined();
    const timing = await callHook<Timing>(page, 'level', 'timing');
    const tap = timing.taps.at(-1);
    const flight = timing.flights.at(-1);
    // Made inside the tap handler, and moving in the frame that handles the tap.
    expect(flight?.created).toBe(tap);
    expect(flight?.firstFrame).toBe(tap);
  }
  await settled(page);
  expect(await callHook<string[]>(page, 'level', 'misplaced')).toEqual([]);
  expect(await callHook<number>(page, 'level', 'fixes')).toBe(0);
});
