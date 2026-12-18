import {
  type Timers,
  type Viewport,
  type ViewportSource,
  ViewportWatcher,
} from '@platform/viewport';
import { describe, expect, it } from 'vitest';

function viewport(cssWidth: number, cssHeight: number, renderScale = 2, top = 0): Viewport {
  return { cssWidth, cssHeight, renderScale, insets: { top, right: 0, bottom: 0, left: 0 } };
}

function setup(debounceMs = 100) {
  let now = 0;
  let nextHandle = 1;
  const queue = new Map<number, { at: number; callback: () => void }>();
  const timers: Timers = {
    set: (callback, ms) => {
      const handle = nextHandle++;
      queue.set(handle, { at: now + ms, callback });
      return handle;
    },
    clear: (handle) => queue.delete(handle),
  };
  const advance = (ms: number): void => {
    now += ms;
    for (const [handle, timer] of [...queue]) {
      if (timer.at <= now) {
        queue.delete(handle);
        timer.callback();
      }
    }
  };

  let current = viewport(375, 667);
  let signal: (() => void) | undefined;
  let unsubscribed = false;
  const source: ViewportSource = {
    measure: () => current,
    subscribe: (onChange) => {
      signal = onChange;
      return () => {
        unsubscribed = true;
      };
    },
  };
  const watcher = new ViewportWatcher(source, timers, debounceMs);
  const events: Viewport[] = [];
  watcher.onChange((value) => events.push(value));
  watcher.start();
  return {
    watcher,
    events,
    advance,
    change: (next: Viewport) => {
      current = next;
      signal?.();
    },
    poke: () => signal?.(),
    pendingTimers: () => queue.size,
    isUnsubscribed: () => unsubscribed,
  };
}

describe('ViewportWatcher', () => {
  it('measures at start', () => {
    expect(setup().watcher.current).toEqual(viewport(375, 667));
  });

  it('emits once after the changes settle, with the final values', () => {
    const t = setup();
    t.change(viewport(400, 700));
    t.advance(50);
    t.change(viewport(500, 800));
    t.advance(50);
    t.change(viewport(667, 375));
    expect(t.events).toEqual([]);
    t.advance(99);
    expect(t.events).toEqual([]);
    t.advance(1);
    expect(t.events).toEqual([viewport(667, 375)]);
    expect(t.watcher.current).toEqual(viewport(667, 375));
  });

  it('emits once per separate resize', () => {
    const t = setup();
    t.change(viewport(400, 700));
    t.advance(150);
    t.change(viewport(800, 400));
    t.advance(150);
    expect(t.events).toEqual([viewport(400, 700), viewport(800, 400)]);
  });

  it('notices insets and render scale changes', () => {
    const t = setup();
    t.change(viewport(375, 667, 2, 20));
    t.advance(100);
    t.change(viewport(375, 667, 1, 20));
    t.advance(100);
    expect(t.events.map((event) => [event.renderScale, event.insets.top])).toEqual([
      [2, 20],
      [1, 20],
    ]);
  });

  it('stays quiet when nothing really changed', () => {
    const t = setup();
    t.poke();
    t.advance(200);
    expect(t.events).toEqual([]);
  });

  it('refresh measures at once', () => {
    const t = setup();
    t.change(viewport(320, 480));
    t.watcher.refresh();
    expect(t.events).toEqual([viewport(320, 480)]);
  });

  it('stops listening and drops a pending change', () => {
    const t = setup();
    const unlisten = t.watcher.onChange(() => undefined);
    unlisten();
    t.change(viewport(400, 700));
    t.watcher.stop();
    expect(t.isUnsubscribed()).toBe(true);
    expect(t.pendingTimers()).toBe(0);
    t.advance(200);
    expect(t.events).toEqual([]);
  });
});
