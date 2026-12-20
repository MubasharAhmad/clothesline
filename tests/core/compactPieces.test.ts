import { describe, expect, it } from 'vitest';
import { playBoth } from './compactCompare';
import { randomLevel, type RandomLevelOptions } from './randomLevel';

// The compact rules against the core on random levels with the Phase 7 pieces.

const base: Omit<RandomLevelOptions, 'colours' | 'linesPerColour' | 'layers' | 'activeLines'> = {
  pegs: 3,
  twoPegShare: 0.3,
  faceDownShare: 0.2,
};

function levels(
  first: number,
  extra: Partial<RandomLevelOptions>,
): ReturnType<typeof randomLevel>[] {
  return [0, 1, 2, 3, 4, 5].map((i) => {
    const seed = first + i;
    return randomLevel(seed, {
      ...base,
      colours: 2 + (seed % 3),
      linesPerColour: 1 + (seed % 2),
      layers: 2 + (seed % 2),
      activeLines: 2 + (seed % 3),
      basketSlots: 4 + (seed % 2),
      ...extra,
    });
  });
}

describe('compact rules, Phase 7 pieces', () => {
  it('play exactly like the core on random levels with sleeping cats', () => {
    for (const level of levels(101, { cats: 2, muddyShare: 0.1, birdShare: 0.2 })) {
      expect(level.cats?.length ?? 0).toBeGreaterThan(0);
      for (let seed = 1; seed <= 60; seed++) playBoth(level, seed);
    }
  });

  it('play exactly like the core on random levels with knotted items', () => {
    for (const level of levels(111, { knots: 2, cats: 1, muddyShare: 0.1, twoToneShare: 0.1 })) {
      expect(level.items.some((item) => item.special?.piece === 'knotted')).toBe(true);
      for (let seed = 1; seed <= 60; seed++) playBoth(level, seed);
    }
  });

  it('play exactly like the core on random levels with wind gusts', () => {
    for (const level of levels(131, { wind: true, birdShare: 0.3, rack: 3, muddyShare: 0.1 })) {
      expect(level.wind).toBe(true);
      for (let seed = 1; seed <= 60; seed++) playBoth(level, seed);
    }
  });

  it('play exactly like the core on random levels with frozen lines', () => {
    const frozen = levels(141, { frozenShare: 0.4, birdShare: 0.2, wind: true, cats: 1 });
    expect(
      frozen.filter((level) => level.lines.some((line) => line.frozen)).length,
    ).toBeGreaterThan(3);
    for (const level of frozen) {
      for (let seed = 1; seed <= 60; seed++) playBoth(level, seed);
    }
  });

  it('play exactly like the core on random levels with delicates lines', () => {
    const made = levels(151, {
      delicatesShare: 0.4,
      twoToneShare: 0.2,
      frozenShare: 0.2,
      wind: true,
    });
    expect(
      made.filter((level) => level.lines.some((line) => line.delicates)).length,
    ).toBeGreaterThan(3);
    for (const level of made) {
      for (let seed = 1; seed <= 60; seed++) playBoth(level, seed);
    }
  });

  it('play exactly like the core on random levels with a clothes rack', () => {
    for (const level of levels(121, { rack: 4, knots: 1, cats: 1, muddyShare: 0.1 })) {
      expect(level.items.filter((item) => item.special?.piece === 'rack').length).toBeGreaterThan(
        1,
      );
      for (let seed = 1; seed <= 60; seed++) playBoth(level, seed);
    }
  });

  it('play exactly like the core on random levels with a mystery hamper', () => {
    const made = levels(151, { hamper: 3, rack: 2, cats: 1, birdShare: 0.2, frozenShare: 0.2 });
    for (const level of made) {
      expect(level.hamper).toBeDefined();
      for (let seed = 1; seed <= 60; seed++) playBoth(level, seed);
    }
  });
});
