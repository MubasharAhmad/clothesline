// Object pool (PLAN step 4.6, AGENTS.md section 9): effects that show many
// short-lived objects (confetti, coins) reuse them instead of making new ones,
// so a win makes no new objects once the pool is warmed up. Generic and free of
// Phaser, so it is unit tested.

export class Pool<T> {
  private readonly make: () => T;
  private readonly reset: (item: T) => void;
  private readonly free: T[] = [];
  private made = 0;
  private using = 0;

  /** `make` builds a new object; `reset` hides an object as it goes back. */
  constructor(make: () => T, reset: (item: T) => void) {
    this.make = make;
    this.reset = reset;
  }

  /** Objects made so far. */
  get created(): number {
    return this.made;
  }

  /** Objects handed out and not yet back. */
  get active(): number {
    return this.using;
  }

  /** Makes objects up front until `count` exist. */
  warm(count: number): void {
    while (this.made < count) this.free.push(this.build());
  }

  /** Hands out a free object, making one only if none is free. */
  acquire(): T {
    const item = this.free.pop() ?? this.build();
    this.using += 1;
    return item;
  }

  /** Takes an object back for later. */
  release(item: T): void {
    this.reset(item);
    this.free.push(item);
    this.using -= 1;
  }

  private build(): T {
    this.made += 1;
    const item = this.make();
    this.reset(item);
    return item;
  }
}
