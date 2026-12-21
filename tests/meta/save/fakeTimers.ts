import type { AutosaveTimers } from '@meta/save/index';

/** Timers that fire only when a test moves the clock. */
export class ManualTimers implements AutosaveTimers {
  now = 0;
  private next = 1;
  private readonly waiting = new Map<number, { at: number; callback: () => void }>();

  set(callback: () => void, ms: number): number {
    const handle = this.next++;
    this.waiting.set(handle, { at: this.now + ms, callback });
    return handle;
  }

  clear(handle: number): void {
    this.waiting.delete(handle);
  }

  get count(): number {
    return this.waiting.size;
  }

  advance(ms: number): void {
    this.now += ms;
    for (const [handle, entry] of [...this.waiting]) {
      if (entry.at <= this.now) {
        this.waiting.delete(handle);
        entry.callback();
      }
    }
  }
}
