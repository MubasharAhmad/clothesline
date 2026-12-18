// One place that notices every change to the screen (RESPONSIVE.md section 6):
// window resize, orientation change, the mobile address bar (visualViewport),
// fullscreen and device pixel ratio changes. It waits until the changes settle
// (about 100 ms) and then reports one viewportChanged with the new values.

import type { DisplaySize } from './display';
import type { Insets } from './insets';

/** Everything the layout needs to know about the screen. */
export interface Viewport extends DisplaySize {
  insets: Insets;
}

/** Where the watcher gets its values and change signals from; the browser or a test fake. */
export interface ViewportSource {
  measure(): Viewport;
  /** Calls onChange whenever something may have changed; returns an unsubscribe function. */
  subscribe(onChange: () => void): () => void;
}

export interface Timers {
  set(callback: () => void, ms: number): number;
  clear(handle: number): void;
}

export type ViewportListener = (viewport: Viewport) => void;

function sameViewport(a: Viewport, b: Viewport): boolean {
  return (
    a.cssWidth === b.cssWidth &&
    a.cssHeight === b.cssHeight &&
    a.renderScale === b.renderScale &&
    a.insets.top === b.insets.top &&
    a.insets.right === b.insets.right &&
    a.insets.bottom === b.insets.bottom &&
    a.insets.left === b.insets.left
  );
}

/** Debounces change signals and emits viewportChanged once per settled change. */
export class ViewportWatcher {
  private readonly listeners = new Set<ViewportListener>();
  private unsubscribe: (() => void) | undefined;
  private pending: number | undefined;
  private last: Viewport;

  constructor(
    private readonly source: ViewportSource,
    private readonly timers: Timers,
    private readonly debounceMs: number,
  ) {
    this.last = source.measure();
  }

  /** The values from the last settled change (or from start). */
  get current(): Viewport {
    return this.last;
  }

  start(): void {
    this.unsubscribe ??= this.source.subscribe(this.schedule);
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    if (this.pending !== undefined) this.timers.clear(this.pending);
    this.pending = undefined;
  }

  onChange(listener: ViewportListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Measures now, for example when a setting such as the forced render scale changes. */
  refresh(): void {
    this.settle();
  }

  private readonly schedule = (): void => {
    if (this.pending !== undefined) this.timers.clear(this.pending);
    this.pending = this.timers.set(this.settle, this.debounceMs);
  };

  private readonly settle = (): void => {
    this.pending = undefined;
    const next = this.source.measure();
    if (sameViewport(next, this.last)) return;
    this.last = next;
    for (const listener of this.listeners) listener(next);
  };
}
