import { nextRandom, Random, seedToState } from '@core/random';
import { describe, expect, it } from 'vitest';

function sequence(random: Random, count: number): number[] {
  return Array.from({ length: count }, () => random.next());
}

describe('Random', () => {
  it('gives the same sequence for the same seed', () => {
    expect(sequence(new Random(42), 20)).toEqual(sequence(new Random(42), 20));
  });

  it('gives a different sequence for a different seed', () => {
    expect(sequence(new Random(1), 5)).not.toEqual(sequence(new Random(2), 5));
  });

  it('keeps the mulberry32 output fixed, so saved games and levels stay valid', () => {
    const values = sequence(new Random(1), 3).map((value) => value.toFixed(10));
    expect(values).toMatchSnapshot();
  });

  it('returns numbers in [0, 1)', () => {
    for (const value of sequence(new Random(7), 1000)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('resumes exactly from a saved state', () => {
    const random = new Random(99);
    sequence(random, 10);
    const resumed = Random.fromState(random.state);
    expect(sequence(resumed, 10)).toEqual(sequence(random, 10));
  });

  it('matches the step function', () => {
    const random = new Random(5);
    const step = nextRandom(seedToState(5));
    expect(random.next()).toBe(step.value);
    expect(random.state).toBe(step.state);
  });

  it('turns any seed into a 32-bit state', () => {
    expect(seedToState(3.7)).toBe(3);
    expect(seedToState(2 ** 32 + 5)).toBe(5);
    expect(new Random(2 ** 32 + 5).next()).toBe(new Random(5).next());
  });

  it('picks whole numbers within the range, covering both ends', () => {
    const random = new Random(3);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const value = random.int(2, 5);
      expect(value).toBeGreaterThanOrEqual(2);
      expect(value).toBeLessThanOrEqual(5);
      seen.add(value);
    }
    expect([...seen].sort()).toEqual([2, 3, 4, 5]);
  });

  it('rejects a bad range', () => {
    const random = new Random(1);
    expect(() => random.int(5, 2)).toThrow(RangeError);
    expect(() => random.int(0.5, 2)).toThrow(RangeError);
  });

  it('picks from a list and refuses an empty one', () => {
    const random = new Random(8);
    expect(['a', 'b', 'c']).toContain(random.pick(['a', 'b', 'c']));
    expect(() => random.pick([])).toThrow(RangeError);
  });

  it('shuffles a copy with the same entries, the same way for the same seed', () => {
    const list = [1, 2, 3, 4, 5, 6, 7, 8];
    const shuffled = new Random(4).shuffle(list);
    expect(list).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect([...shuffled].sort()).toEqual(list);
    expect(new Random(4).shuffle(list)).toEqual(shuffled);
  });
});
