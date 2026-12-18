import { type FrameMonitorSettings, FrameTimeMonitor } from '@platform/performance';
import { Core, type Game } from 'phaser';
import { setTestHook } from './debug/testHooks';
import { renderScaleChoiceKey } from './gameRegistry';

// Feeds Phaser's frame times to the frame-time monitor (step 2.13) and lowers
// the render scale when it says so. The choice goes in the registry for the save.

export interface FrameWatchOptions {
  settings: FrameMonitorSettings;
  startScale: number;
  /**
   * Browser tests draw with slow software WebGL, so real frame times would
   * always lower the scale. With `?test` only frame times forced through the
   * `performance.forceFrameMs` hook count.
   */
  testMode: boolean;
  /** Called with the new, lower render scale. */
  onLower: (scale: number) => void;
}

export function watchFrameTimes(game: Game, options: FrameWatchOptions): FrameTimeMonitor {
  const monitor = new FrameTimeMonitor(options.settings, options.startScale);
  let forcedMs: number | undefined;
  game.events.on(Core.Events.STEP, (_time: number, delta: number) => {
    const frameMs = options.testMode ? forcedMs : delta;
    if (frameMs === undefined) return;
    const lower = monitor.frame(frameMs);
    if (lower === undefined) return;
    game.registry.set(renderScaleChoiceKey, lower);
    options.onLower(lower);
  });
  setTestHook('performance', {
    scale: () => monitor.scale,
    choice: () => monitor.choice,
    forceFrameMs: (ms: number) => {
      forcedMs = ms > 0 ? ms : undefined;
    },
  });
  return monitor;
}
