// Frame-time monitor (RESPONSIVE.md section 9): when the average frame time
// stays above the limit for the whole watch window, the render scale drops one
// step (3 → 2 → 1.5 → 1) and the watch starts again. The chosen scale is kept
// so the save (a later phase) can store it. Pure: fed frame times by the game.

export interface FrameMonitorSettings {
  /** Average frame time, in ms, above which a frame counts as slow (20 ms is 50 fps). */
  slowFrameMs: number;
  /** How long the average must stay slow before the scale drops, in ms. */
  slowForMs: number;
  /** A frame longer than this is a pause (a hidden tab), not slowness: the watch restarts. */
  pauseFrameMs: number;
  /** Render scales to step down through, from high to low. */
  scaleSteps: readonly number[];
}

/** The next step below `scale`, or undefined when it is already at the lowest step. */
export function nextLowerScale(scale: number, steps: readonly number[]): number | undefined {
  const lower = steps.filter((step) => step < scale);
  return lower.length === 0 ? undefined : Math.max(...lower);
}

export class FrameTimeMonitor {
  private readonly frames: number[] = [];
  private total = 0;
  private current: number;
  private chosen: number | undefined;

  constructor(
    private readonly settings: FrameMonitorSettings,
    startScale: number,
  ) {
    this.current = startScale;
  }

  /** The render scale the game should use now. */
  get scale(): number {
    return this.current;
  }

  /** The lowered scale to save, or undefined while the monitor has not lowered it. */
  get choice(): number | undefined {
    return this.chosen;
  }

  /** True once there is no lower step left to try. */
  get done(): boolean {
    return nextLowerScale(this.current, this.settings.scaleSteps) === undefined;
  }

  /** Feeds one frame's duration. Returns the new scale when it drops, otherwise undefined. */
  frame(durationMs: number): number | undefined {
    if (this.done || !Number.isFinite(durationMs) || durationMs <= 0) return undefined;
    if (durationMs > this.settings.pauseFrameMs) {
      this.reset();
      return undefined;
    }
    this.frames.push(durationMs);
    this.total += durationMs;
    // Keep just enough frames to cover the watch window.
    let first = this.frames[0];
    while (first !== undefined && this.total - first >= this.settings.slowForMs) {
      this.frames.shift();
      this.total -= first;
      first = this.frames[0];
    }
    if (this.total < this.settings.slowForMs) return undefined;
    if (this.total / this.frames.length <= this.settings.slowFrameMs) return undefined;
    const lower = nextLowerScale(this.current, this.settings.scaleSteps);
    if (lower === undefined) return undefined;
    this.current = lower;
    this.chosen = lower;
    this.reset();
    return lower;
  }

  private reset(): void {
    this.frames.length = 0;
    this.total = 0;
  }
}
