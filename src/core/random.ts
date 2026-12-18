// Seeded pseudo-random numbers (mulberry32). All randomness in the core, tools and
// levels goes through here so a seed always gives the same game (AGENTS.md rule 4).
// The whole generator is one 32-bit number, so it fits in GameState and saves.

/** Turns any number into a valid generator state (a 32-bit integer). */
export function seedToState(seed: number): number {
  return Math.trunc(seed) | 0;
}

/** One mulberry32 step: returns a number in [0, 1) and the next state. */
export function nextRandom(state: number): { value: number; state: number } {
  const next = (state + 0x6d2b79f5) | 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return { value: ((t ^ (t >>> 14)) >>> 0) / 4294967296, state: next };
}

/** A seeded generator with helpers. Read `state` to save it; pass it back to `Random.fromState` to resume. */
export class Random {
  private current: number;

  constructor(seed: number) {
    this.current = seedToState(seed);
  }

  /** Resumes a generator from a saved state. */
  static fromState(state: number): Random {
    return new Random(state);
  }

  /** Current state, for saving. */
  get state(): number {
    return this.current;
  }

  /** A number in [0, 1). */
  next(): number {
    const { value, state } = nextRandom(this.current);
    this.current = state;
    return value;
  }

  /** A whole number from min to max, both included. */
  int(min: number, max: number): number {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new RangeError(
        `int needs whole numbers with min <= max, got ${String(min)} and ${String(max)}`,
      );
    }
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** One entry of a non-empty list. */
  pick<T>(list: readonly T[]): T {
    if (list.length === 0) throw new RangeError('pick needs a non-empty list');
    return list[this.int(0, list.length - 1)] as T;
  }

  /** A shuffled copy of a list (Fisher-Yates); the input is not changed. */
  shuffle<T>(list: readonly T[]): T[] {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
    }
    return copy;
  }
}
