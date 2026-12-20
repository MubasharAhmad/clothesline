// The popup queue (PLAN 8.2, FEATURES 16.3): popups never stack more than one deep. A popup asked
// for while another is open waits; waiting popups show one at a time, higher priority first and
// in the order they were asked for within a priority. A held queue shows nothing until released,
// which is how popups for the home screen (daily reward, event news) wait until the player is back
// home. Pure, with no Phaser, so it is unit tested.

export interface Queued {
  readonly id: string;
  /** Higher shows first; 0 when not given. */
  readonly priority?: number;
}

export type RequestResult = 'shown' | 'queued' | 'duplicate';

export class PopupQueue<T extends Queued> {
  private current: T | undefined;
  private readonly waiting: T[] = [];
  private held: boolean;

  constructor(options: { held?: boolean } = {}) {
    this.held = options.held === true;
  }

  /** The popup on screen now. */
  get open(): T | undefined {
    return this.current;
  }

  /** Popups waiting their turn, next first. */
  get pending(): readonly T[] {
    return this.waiting;
  }

  get isHeld(): boolean {
    return this.held;
  }

  /** Asks for a popup: it shows at once if nothing is open and the queue is not held. */
  request(item: T): RequestResult {
    if (this.current?.id === item.id || this.waiting.some((entry) => entry.id === item.id)) {
      return 'duplicate';
    }
    if (this.current === undefined && !this.held) {
      this.current = item;
      return 'shown';
    }
    // After the last entry with the same or higher priority.
    const priority = item.priority ?? 0;
    const at = this.waiting.findIndex((entry) => (entry.priority ?? 0) < priority);
    if (at === -1) this.waiting.push(item);
    else this.waiting.splice(at, 0, item);
    return 'queued';
  }

  /** Closes the open popup; returns the next one, which is now open (or undefined). */
  close(): T | undefined {
    this.current = undefined;
    return this.showNext();
  }

  /** Stops showing popups (the player left the screen that shows them). */
  hold(): void {
    this.held = true;
  }

  /** Starts showing again; returns the popup that opens now, if any. */
  release(): T | undefined {
    this.held = false;
    return this.current === undefined ? this.showNext() : undefined;
  }

  /** Forgets every popup, open or waiting. */
  clear(): void {
    this.current = undefined;
    this.waiting.length = 0;
  }

  private showNext(): T | undefined {
    if (this.held) return undefined;
    this.current = this.waiting.shift();
    return this.current;
  }
}
