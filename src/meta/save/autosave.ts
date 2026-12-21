import type { SaveData } from './SaveData';

// When to save (PLAN 9.3): the game asks for a save after each level end, purchase, setting
// change and move; writes wait `delayMs` so a burst of changes makes one write, and only one
// write runs at a time. When the page is hidden or closed the waiting write goes out at once.

export interface AutosaveTimers {
  set(callback: () => void, ms: number): number;
  clear(handle: number): void;
}

export interface AutosaveOptions {
  /** The save as it stands now. */
  snapshot: () => SaveData;
  /** Writes one save (SaveStore.write). */
  write: (save: SaveData) => Promise<void>;
  timers: AutosaveTimers;
  delayMs: number;
  /** Called when a write fails (storage full); the next change tries again. */
  onError?: (error: unknown) => void;
}

export class Autosave {
  private readonly options: AutosaveOptions;
  private timer: number | undefined;
  private running: Promise<void> | undefined;
  /** A change came in while a write was running: write again when it ends. */
  private again = false;
  private stopped = false;
  /** A change waits to be written. */
  private dirty = false;
  /** Writes finished, for tests. */
  written = 0;

  constructor(options: AutosaveOptions) {
    this.options = options;
  }

  /** Something changed: write within `delayMs`. */
  request(): void {
    if (this.stopped) return;
    this.dirty = true;
    if (this.timer !== undefined) this.options.timers.clear(this.timer);
    this.timer = this.options.timers.set(() => {
      this.timer = undefined;
      void this.flush();
    }, this.options.delayMs);
  }

  /** True while a change waits to be written or a write runs. */
  get pending(): boolean {
    return this.timer !== undefined || this.running !== undefined;
  }

  /**
   * Writes the waiting change now (page hidden or closing); nothing to write, nothing happens.
   * The write starts before this returns, so a synchronous store keeps it even if the page goes
   * away. A change that came in during a running write is written right after it.
   */
  flush(): Promise<void> {
    if (this.stopped) return Promise.resolve();
    if (this.timer !== undefined) {
      this.options.timers.clear(this.timer);
      this.timer = undefined;
    }
    if (this.running !== undefined) {
      if (this.dirty) this.again = true;
      return this.running;
    }
    if (!this.dirty) return Promise.resolve();
    this.running = this.writeNow();
    return this.running;
  }

  /** No more writes (after "Delete my data", or when the save belongs to a newer game). */
  stop(): void {
    this.stopped = true;
    if (this.timer !== undefined) this.options.timers.clear(this.timer);
    this.timer = undefined;
  }

  private halted(): boolean {
    return this.stopped;
  }

  private wantsAgain(): boolean {
    return this.again;
  }

  private async writeNow(): Promise<void> {
    try {
      do {
        this.again = false;
        // stop() may have been called while the last write ran.
        if (this.halted()) break;
        this.dirty = false;
        try {
          await this.options.write(this.options.snapshot());
          this.written++;
        } catch (error) {
          // Still waiting to be written: the next change or page hide tries again.
          this.dirty = true;
          this.options.onError?.(error);
        }
        // A change came in while that write ran: write once more.
      } while (this.wantsAgain());
    } finally {
      this.running = undefined;
    }
  }
}
