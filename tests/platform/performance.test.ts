import { describe, expect, it } from 'vitest';
import { FrameTimeMonitor, nextLowerScale } from '@platform/performance';

const settings = {
  slowFrameMs: 20,
  slowForMs: 3000,
  pauseFrameMs: 250,
  scaleSteps: [3, 2, 1.5, 1],
};

/** Feeds frames of one length for a stretch of time; returns every scale drop. */
function run(monitor: FrameTimeMonitor, frameMs: number, forMs: number): number[] {
  const drops: number[] = [];
  for (let t = 0; t < forMs; t += frameMs) {
    const drop = monitor.frame(frameMs);
    if (drop !== undefined) drops.push(drop);
  }
  return drops;
}

describe('nextLowerScale', () => {
  it('finds the next step down, even from a scale between steps', () => {
    expect(nextLowerScale(3, settings.scaleSteps)).toBe(2);
    expect(nextLowerScale(2, settings.scaleSteps)).toBe(1.5);
    expect(nextLowerScale(2.6, settings.scaleSteps)).toBe(2);
    expect(nextLowerScale(1, settings.scaleSteps)).toBeUndefined();
  });
});

describe('FrameTimeMonitor', () => {
  it('leaves a fast game alone', () => {
    const monitor = new FrameTimeMonitor(settings, 2);
    expect(run(monitor, 16, 60_000)).toEqual([]);
    expect(monitor.scale).toBe(2);
    expect(monitor.choice).toBeUndefined();
  });

  it('lowers one step after 3 seconds of slow frames, then stops when frames recover', () => {
    const monitor = new FrameTimeMonitor(settings, 2);
    expect(run(monitor, 25, 2900)).toEqual([]);
    expect(run(monitor, 25, 400)).toEqual([1.5]);
    expect(run(monitor, 16, 60_000)).toEqual([]);
    expect(monitor.scale).toBe(1.5);
    expect(monitor.choice).toBe(1.5);
  });

  it('needs a fresh 3 seconds of slowness before each further step', () => {
    const monitor = new FrameTimeMonitor(settings, 3);
    expect(run(monitor, 40, 3000)).toEqual([2]);
    expect(run(monitor, 40, 2900)).toEqual([]);
    expect(run(monitor, 40, 6100)).toEqual([1.5, 1]);
    expect(monitor.done).toBe(true);
    expect(run(monitor, 40, 30_000)).toEqual([]);
    expect(monitor.scale).toBe(1);
  });

  it('judges the average, so a few slow frames do not count', () => {
    const monitor = new FrameTimeMonitor(settings, 2);
    for (let i = 0; i < 1000; i += 1) monitor.frame(i % 10 === 0 ? 50 : 16);
    expect(monitor.scale).toBe(2);
  });

  it('treats a very long frame as a pause and starts watching again', () => {
    const monitor = new FrameTimeMonitor(settings, 2);
    run(monitor, 25, 2500);
    monitor.frame(1000);
    expect(run(monitor, 25, 2500)).toEqual([]);
    expect(monitor.scale).toBe(2);
  });

  it('does nothing at the lowest step and ignores bad frame times', () => {
    const monitor = new FrameTimeMonitor(settings, 1);
    expect(run(monitor, 100, 10_000)).toEqual([]);
    const other = new FrameTimeMonitor(settings, 2);
    expect(other.frame(Number.NaN)).toBeUndefined();
    expect(other.frame(-5)).toBeUndefined();
  });
});
