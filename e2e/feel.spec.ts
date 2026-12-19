import { expect, type Page, test } from '@playwright/test';
import { callHook } from './hooks.ts';
import { type Box, deviceFor, openLevel, press, settled, status, tapItem } from './levelHelpers.ts';
import { losses, solutions } from './solutions.ts';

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

interface FxRecord {
  fx: string;
  path: 'full' | 'reduced';
}

async function fxLog(page: Page): Promise<FxRecord[]> {
  return callHook<FxRecord[]>(page, 'level', 'fxLog');
}

function pathsOf(log: FxRecord[], fx: string): string[] {
  return [...new Set(log.filter((record) => record.fx === fx).map((record) => record.path))];
}

for (const motion of ['full', 'reduced'] as const) {
  test(`step 4.2: clothes sway and lines dry with effects (${motion} motion)`, async ({
    page,
  }, testInfo) => {
    test.slow();
    test.skip(!twoSizes.includes(testInfo.project.name), 'runs on two sizes');
    const device = deviceFor(testInfo.project.name);
    await openLevel(page, device, 'test-basic', undefined, `motion=${motion}`);
    expect(await callHook<string>(page, 'level', 'motion')).toBe(motion);
    // b3 then r3: one item hangs on each line.
    for (const id of ['b3', 'r3']) await tapItem(page, id, device.touch);
    await settled(page);
    expect((await callHook<string[]>(page, 'level', 'swaying')).sort()).toEqual(['b3', 'r3']);
    const turned = await callHook<string[]>(page, 'level', 'rotations');
    if (motion === 'full') expect(turned.length).toBeGreaterThan(0);
    else expect(turned).toEqual([]);
    // b2, r1, b1: the blue line fills and dries.
    for (const id of ['b2', 'r1', 'b1']) await tapItem(page, id, device.touch);
    await expect.poll(async () => pathsOf(await fxLog(page), 'dry.puffs')).toEqual([motion]);
    await page.screenshot({
      path: `e2e-screenshots/fx-dry-${motion}-${testInfo.project.name}.png`,
      scale: 'css',
    });
    await settled(page);
    const log = await fxLog(page);
    expect(pathsOf(log, 'dry.glint')).toEqual([motion]);
    expect(pathsOf(log, 'dry.flutter')).toEqual([motion]);
    expect(pathsOf(log, 'flight.land')).toEqual([motion]);
    expect(pathsOf(log, 'line.sway')).toEqual([motion]);
    // The dried blue items stopped swinging; the red ones still hang.
    expect((await callHook<string[]>(page, 'level', 'swaying')).sort()).toEqual(['r1', 'r3']);
    expect(await callHook<string[]>(page, 'level', 'misplaced')).toEqual([]);
    expect(await callHook<number>(page, 'level', 'fixes')).toBe(0);
  });
}

interface ItemShown {
  id: string;
  rect: Box;
  covered: boolean;
}

for (const motion of ['full', 'reduced'] as const) {
  test(`step 4.3: face-down items unfold and covered items answer a tap (${motion} motion)`, async ({
    page,
  }, testInfo) => {
    test.slow();
    test.skip(testInfo.project.name !== 'standard-phone', 'runs on a phone');
    const device = deviceFor(testInfo.project.name);
    await openLevel(page, device, 'test-basic', undefined, `motion=${motion}`);
    // r1 lies under b2 and r3; its top-left corner is clear of every free item.
    const items = await callHook<ItemShown[]>(page, 'level', 'items');
    const r1 = items.find((item) => item.id === 'r1');
    expect(r1?.covered).toBe(true);
    if (r1 === undefined) return;
    await press(page, { x: r1.rect.x + 4, y: r1.rect.y + 4 }, device.touch);
    await expect.poll(async () => pathsOf(await fxLog(page), 'item.blocked')).toEqual([motion]);
    const state = await callHook<{ stats: { moves: number } }>(page, 'level', 'state');
    expect(state.stats.moves).toBe(0);

    await openLevel(page, device, 'test-queue', undefined, `motion=${motion}`);
    for (const id of solutions['test-queue'] ?? []) await tapItem(page, id, device.touch);
    await settled(page);
    expect(await status(page)).toBe('won');
    const log = await fxLog(page);
    // test-queue has two face-down items; each unfolds once.
    expect(log.filter((record) => record.fx === 'item.reveal')).toHaveLength(2);
    expect(pathsOf(log, 'item.reveal')).toEqual([motion]);
    expect(await callHook<number>(page, 'level', 'fixes')).toBe(0);
  });
}

interface WarningShown {
  slot: number;
  shaking: boolean;
  pulsing: boolean;
}

async function warning(page: Page): Promise<WarningShown> {
  return callHook<WarningShown>(page, 'level', 'basketWarning');
}

for (const motion of ['full', 'reduced'] as const) {
  test(`steps 4.4 and 4.5: basket warning at 4 of 5, then a double dry (${motion} motion)`, async ({
    page,
  }, testInfo) => {
    test.slow();
    test.skip(!twoSizes.includes(testInfo.project.name), 'runs on two sizes');
    const device = deviceFor(testInfo.project.name);
    await openLevel(page, device, 'test-double', undefined, `motion=${motion}`);
    const taps = solutions['test-double'] ?? [];
    // Three blue items wait in the basket: no warning yet.
    for (const id of taps.slice(0, 3)) await tapItem(page, id, device.touch);
    await settled(page);
    expect((await warning(page)).slot).toBe(-1);
    // A yellow one makes 4 of 5: the basket shakes and the empty slot glows.
    for (const id of taps.slice(3, 4)) await tapItem(page, id, device.touch);
    await settled(page);
    const full = motion === 'full';
    expect(await warning(page)).toEqual({ slot: 4, shaking: full, pulsing: full });
    if (full) {
      await page.screenshot({
        path: `e2e-screenshots/fx-warning-${testInfo.project.name}.png`,
        scale: 'css',
      });
    }
    // The third green dries green; blue arrives, fills from the basket and dries too.
    for (const id of taps.slice(4, 7)) await tapItem(page, id, device.touch);
    await expect
      .poll(async () => callHook<string[]>(page, 'level', 'combos'))
      .toEqual(['Double dry!']);
    if (full) {
      await page.screenshot({
        path: `e2e-screenshots/fx-double-dry-${testInfo.project.name}.png`,
        scale: 'css',
      });
    }
    await settled(page);
    // Yellow arrived and took the last basket item: below 4, the warning stops.
    expect(await warning(page)).toEqual({ slot: -1, shaking: false, pulsing: false });
    const log = await fxLog(page);
    expect(pathsOf(log, 'basket.warning')).toEqual([motion]);
    expect(pathsOf(log, 'dry.glow')).toEqual([motion]);
    expect(pathsOf(log, 'dry.combo')).toEqual([motion]);
    for (const id of taps.slice(7)) await tapItem(page, id, device.touch);
    await settled(page);
    expect(await status(page)).toBe('won');
    expect(await callHook<string[]>(page, 'level', 'combos')).toEqual(['Double dry!']);
    expect(await callHook<number>(page, 'level', 'fixes')).toBe(0);
  });
}

interface WinShown {
  pools: {
    confetti: { created: number; active: number };
    coins: { created: number; active: number };
  };
  coins: number;
  sessionCoins: number;
}

test('step 4.6: a win throws confetti and flies coins to the counter, from pools', async ({
  page,
}, testInfo) => {
  test.slow();
  test.skip(!twoSizes.includes(testInfo.project.name), 'runs on two sizes');
  const device = deviceFor(testInfo.project.name);
  await openLevel(page, device, 'test-basic');
  const before = await callHook<WinShown>(page, 'level', 'win');
  // Warmed up when the level starts.
  expect(before.pools.confetti).toEqual({ created: 48, active: 0 });
  expect(before.pools.coins).toEqual({ created: 8, active: 0 });
  expect(before.coins).toBe(0);
  for (const id of solutions['test-basic'] ?? []) await tapItem(page, id, device.touch);
  await expect.poll(async () => pathsOf(await fxLog(page), 'win.confetti')).toEqual(['full']);
  const during = await callHook<WinShown>(page, 'level', 'win');
  expect(during.pools.confetti.created).toBe(48);
  await page.screenshot({
    path: `e2e-screenshots/fx-win-${testInfo.project.name}.png`,
    scale: 'css',
  });
  await settled(page);
  const after = await callHook<WinShown>(page, 'level', 'win');
  // test-basic is a normal level: 20 coins (balance.json).
  expect(after.coins).toBe(20);
  expect(after.sessionCoins).toBe(20);
  // No new objects after warm-up, and every one went back.
  expect(after.pools).toEqual(before.pools);
  expect(pathsOf(await fxLog(page), 'win.coins')).toEqual(['full']);
  const panel = await callHook<{ button: { x: number; y: number } } | null>(page, 'level', 'panel');
  expect(panel).not.toBeNull();
  if (panel === null) return;
  await press(page, panel.button, device.touch);
  await expect.poll(async () => callHook<string>(page, 'level', 'id')).not.toBe('test-basic');
  // The counter keeps the session's coins on the next level.
  expect((await callHook<WinShown>(page, 'level', 'win')).coins).toBe(20);
});

interface AudioShown {
  ready: boolean;
  unlocked: boolean;
  hidden: boolean;
  state: string;
  error: string;
  played: { key: string; rate: number }[];
}

async function audio(page: Page): Promise<AudioShown> {
  return callHook<AudioShown>(page, 'audio');
}

async function setHidden(page: Page, hidden: boolean): Promise<void> {
  await page.evaluate((value) => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (value ? 'hidden' : 'visible'),
    });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);
}

/** Each played sound's visual cue is in the effect log (FEATURES 20). */
const cues: Record<string, string> = {
  snap: 'flight.land',
  thump: 'flight.land',
  whoosh: 'flight.arc',
  dry: 'dry.puffs',
  warning: 'basket.warning',
  unfold: 'item.reveal',
  win: 'win.confetti',
  fail: 'fail.basket',
};

test('steps 4.7 and 4.8: sounds play after the first tap, stay silent when hidden, and each has a visual cue', async ({
  page,
}, testInfo) => {
  test.slow();
  test.skip(testInfo.project.name !== 'standard-phone', 'runs on a phone (mobile emulation)');
  const device = deviceFor(testInfo.project.name);
  await openLevel(page, device, 'test-basic');
  await expect.poll(async () => (await audio(page)).ready).toBe(true);
  const start = await audio(page);
  expect(start.error).toBe('');
  expect(start.unlocked).toBe(false);
  expect(start.played).toEqual([]);

  // The first tap unlocks sound: the whoosh plays at once, the snap as it lands.
  await tapItem(page, 'b3', device.touch);
  await expect
    .poll(async () => (await audio(page)).played.map((entry) => entry.key))
    .toEqual(['whoosh', 'snap']);
  expect((await audio(page)).unlocked).toBe(true);
  await expect.poll(async () => (await audio(page)).state).toBe('running');

  // A hidden page is silent, though the game still shows every move.
  await setHidden(page, true);
  await expect.poll(async () => (await audio(page)).state).toBe('suspended');
  const flightsBefore = (await fxLog(page)).filter((r) => r.fx === 'flight.arc').length;
  await tapItem(page, 'r3', device.touch);
  await settled(page);
  expect((await fxLog(page)).filter((r) => r.fx === 'flight.arc').length).toBe(flightsBefore + 1);
  expect((await audio(page)).played).toHaveLength(2);
  await setHidden(page, false);
  await expect.poll(async () => (await audio(page)).state).toBe('running');

  // The rest of the level: the snap rises with each peg on a line; dry and win sound.
  for (const id of ['b2', 'r1', 'b1', 'r2']) await tapItem(page, id, device.touch);
  await settled(page);
  const played = (await audio(page)).played;
  // b3 (first peg), b2 and r1 (second pegs), b1 and r2 (third pegs); r3 was silent.
  const snaps = played
    .filter((entry) => entry.key === 'snap')
    .map((entry) => Math.round(entry.rate * 100) / 100);
  expect(snaps).toEqual([1, 1.06, 1.06, 1.12, 1.12]);
  const keys = new Set(played.map((entry) => entry.key));
  for (const key of ['whoosh', 'snap', 'dry', 'win']) expect(keys.has(key), key).toBe(true);

  // A loss: basket thumps, the warning at 4 of 5, then the gentle fail sound.
  await openLevel(page, device, 'test-lose', 20);
  await expect.poll(async () => (await audio(page)).ready).toBe(true);
  await tapItem(page, 'g1', device.touch);
  for (const id of (losses['test-lose'] ?? []).slice(1)) await tapItem(page, id, device.touch);
  await settled(page);
  const lost = new Set((await audio(page)).played.map((entry) => entry.key));
  for (const key of ['thump', 'warning', 'fail']) expect(lost.has(key), key).toBe(true);
  const loseLog = await fxLog(page);
  for (const key of lost)
    expect(
      loseLog.some((r) => r.fx === cues[key]),
      key,
    ).toBe(true);

  // Face-down items unfold with a sound.
  await openLevel(page, device, 'test-queue', 20);
  await expect.poll(async () => (await audio(page)).ready).toBe(true);
  for (const id of solutions['test-queue'] ?? []) await tapItem(page, id, device.touch);
  await settled(page);
  const queued = new Set((await audio(page)).played.map((entry) => entry.key));
  expect(queued.has('unfold')).toBe(true);
  const queueLog = await fxLog(page);
  for (const key of queued)
    expect(
      queueLog.some((r) => r.fx === cues[key]),
      key,
    ).toBe(true);
});

test.describe('step 4.9: the system reduced-motion setting', () => {
  test.use({ reducedMotion: 'reduce' });

  test('turns every effect to its still version: no shake, flash or sway', async ({
    page,
  }, testInfo) => {
    test.slow();
    test.skip(!twoSizes.includes(testInfo.project.name), 'runs on two sizes');
    const device = deviceFor(testInfo.project.name);
    // No page flag: the setting comes from the system preference.
    await openLevel(page, device, 'test-double');
    expect(await callHook<string>(page, 'level', 'motion')).toBe('reduced');
    const taps = solutions['test-double'] ?? [];
    for (const [index, id] of taps.entries()) {
      await tapItem(page, id, device.touch);
      if (index === 3) {
        await settled(page);
        expect(await warning(page)).toEqual({ slot: 4, shaking: false, pulsing: false });
        expect(await callHook<string[]>(page, 'level', 'rotations')).toEqual([]);
      }
    }
    await settled(page);
    expect(await status(page)).toBe('won');
    expect(await callHook<string[]>(page, 'level', 'rotations')).toEqual([]);
    const log = await fxLog(page);
    const kinds = new Set(log.map((record) => record.fx));
    for (const fx of ['flight.land', 'line.sway', 'dry.glint', 'dry.glow', 'basket.warning'])
      expect(kinds.has(fx), fx).toBe(true);
    expect(log.filter((record) => record.path === 'full')).toEqual([]);
  });
});
