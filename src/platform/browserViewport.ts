// The browser side of the viewport watcher: measures the #game container and
// listens to every event that can change its size, insets or pixel ratio.

import { renderScaleFor } from './display';
import type { Insets } from './insets';
import { type InsetProbe, readSafeArea } from './safeArea';
import type { Timers, Viewport, ViewportSource } from './viewport';

export interface BrowserViewportOptions {
  container: HTMLElement;
  probe: InsetProbe;
  maxRenderScale: () => number;
  forcedScale?: number;
  forcedInsets?: Insets;
}

export function browserViewportSource(options: BrowserViewportOptions): ViewportSource {
  const { container, probe } = options;
  return {
    measure(): Viewport {
      return {
        cssWidth: container.clientWidth,
        cssHeight: container.clientHeight,
        renderScale: renderScaleFor(
          window.devicePixelRatio,
          options.maxRenderScale(),
          options.forcedScale,
        ),
        insets: readSafeArea(probe, options.forcedInsets),
      };
    },
    subscribe(onChange: () => void): () => void {
      const cleanups: (() => void)[] = [];
      const listen = (target: EventTarget | null, type: string): void => {
        if (target === null) return;
        target.addEventListener(type, onChange);
        cleanups.push(() => {
          target.removeEventListener(type, onChange);
        });
      };
      listen(window, 'resize');
      listen(window, 'orientationchange');
      listen(window.visualViewport, 'resize');
      listen(document, 'fullscreenchange');
      listen(document, 'webkitfullscreenchange');

      // A resolution query matches only the current ratio, so listen again after each change
      // (for example a window moved between a 1× and a 2× monitor).
      let ratioCleanup: (() => void) | undefined;
      const watchRatio = (): void => {
        ratioCleanup?.();
        const query = window.matchMedia(`(resolution: ${String(window.devicePixelRatio)}dppx)`);
        const changed = (): void => {
          watchRatio();
          onChange();
        };
        query.addEventListener('change', changed);
        ratioCleanup = () => {
          query.removeEventListener('change', changed);
        };
      };
      watchRatio();

      return () => {
        ratioCleanup?.();
        for (const cleanup of cleanups) cleanup();
      };
    },
  };
}

export const browserTimers: Timers = {
  set: (callback, ms) => window.setTimeout(callback, ms),
  clear: (handle) => {
    window.clearTimeout(handle);
  },
};
