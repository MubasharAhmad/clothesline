import { describe, expect, it } from 'vitest';
import { PopupQueue } from '../../../src/game/flow/PopupQueue';

interface Entry {
  id: string;
  priority?: number;
}

function drain(queue: PopupQueue<Entry>): string[] {
  const order: string[] = [];
  let next = queue.open;
  while (next !== undefined) {
    order.push(next.id);
    next = queue.close();
  }
  return order;
}

describe('PopupQueue', () => {
  it('shows one popup at a time, in the order asked for', () => {
    const queue = new PopupQueue<Entry>();
    expect(queue.request({ id: 'a' })).toBe('shown');
    expect(queue.request({ id: 'b' })).toBe('queued');
    expect(queue.request({ id: 'c' })).toBe('queued');
    expect(queue.open?.id).toBe('a');
    expect(queue.pending.map((entry) => entry.id)).toEqual(['b', 'c']);
    expect(drain(queue)).toEqual(['a', 'b', 'c']);
    expect(queue.open).toBeUndefined();
  });

  it('puts higher priority first and keeps the asked order within a priority', () => {
    const queue = new PopupQueue<Entry>();
    queue.request({ id: 'open' });
    queue.request({ id: 'low1' });
    queue.request({ id: 'high1', priority: 2 });
    queue.request({ id: 'mid', priority: 1 });
    queue.request({ id: 'high2', priority: 2 });
    queue.request({ id: 'low2' });
    expect(drain(queue)).toEqual(['open', 'high1', 'high2', 'mid', 'low1', 'low2']);
  });

  it('ignores a popup that is already open or waiting', () => {
    const queue = new PopupQueue<Entry>();
    queue.request({ id: 'a' });
    queue.request({ id: 'b' });
    expect(queue.request({ id: 'a' })).toBe('duplicate');
    expect(queue.request({ id: 'b' })).toBe('duplicate');
    expect(drain(queue)).toEqual(['a', 'b']);
  });

  it('holds popups until released, then shows them one at a time', () => {
    const queue = new PopupQueue<Entry>({ held: true });
    expect(queue.request({ id: 'daily' })).toBe('queued');
    expect(queue.request({ id: 'event', priority: 1 })).toBe('queued');
    expect(queue.open).toBeUndefined();
    expect(queue.release()?.id).toBe('event');
    queue.hold();
    expect(queue.close()).toBeUndefined();
    expect(queue.open).toBeUndefined();
    expect(queue.release()?.id).toBe('daily');
    expect(queue.close()).toBeUndefined();
  });

  it('does not open a second popup when released while one is open', () => {
    const queue = new PopupQueue<Entry>();
    queue.request({ id: 'a' });
    queue.request({ id: 'b' });
    expect(queue.release()).toBeUndefined();
    expect(queue.open?.id).toBe('a');
    queue.clear();
    expect(queue.open).toBeUndefined();
    expect(queue.pending).toEqual([]);
  });
});
