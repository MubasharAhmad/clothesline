import {
  CompactStatus,
  compactKey,
  compactTap,
  compactTappable,
  copyCompact,
  Game,
  loadLevel,
  toCompact,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { playBoth } from './compactCompare';
import { rules } from './fixtures';
import { randomLevel } from './randomLevel';

const files = import.meta.glob<unknown>('../../levels/{dev,test,pieces}/*.json', {
  eager: true,
  import: 'default',
});
const fileLevels = Object.values(files).map((json) => loadLevel(json));
const randomLevels = [1, 2, 3, 4, 5, 6].map((seed) =>
  randomLevel(seed, {
    colours: 2 + (seed % 3),
    linesPerColour: 1 + (seed % 2),
    pegs: 3 + (seed % 2),
    layers: 2 + (seed % 3),
    activeLines: 2 + (seed % 3),
    twoPegShare: 0.5,
    faceDownShare: 0.3,
    basketSlots: 3 + (seed % 3),
  }),
);

const muddyLevels = [11, 12, 13, 14, 15, 16].map((seed) =>
  randomLevel(seed, {
    colours: 2 + (seed % 3),
    linesPerColour: 1 + (seed % 2),
    pegs: 3,
    layers: 2 + (seed % 2),
    activeLines: 2 + (seed % 3),
    twoPegShare: 0.3,
    faceDownShare: 0.2,
    basketSlots: 4 + (seed % 2),
    muddyShare: 0.35,
  }),
);

const twoToneLevels = [21, 22, 23, 24, 25, 26].map((seed) =>
  randomLevel(seed, {
    colours: 2 + (seed % 3),
    linesPerColour: 1 + (seed % 2),
    pegs: 3,
    layers: 2 + (seed % 2),
    activeLines: 2 + (seed % 3),
    twoPegShare: 0.3,
    faceDownShare: 0.2,
    basketSlots: 4 + (seed % 2),
    muddyShare: 0.15,
    twoToneShare: 0.35,
  }),
);

const birdLevels = [31, 32, 33, 34, 35, 36].map((seed) =>
  randomLevel(seed, {
    colours: 2 + (seed % 3),
    linesPerColour: 1 + (seed % 2),
    pegs: 3,
    layers: 2 + (seed % 2),
    activeLines: 2 + (seed % 3),
    twoPegShare: 0.3,
    faceDownShare: 0.2,
    basketSlots: 4 + (seed % 2),
    muddyShare: 0.1,
    twoToneShare: 0.1,
    birdShare: 0.4,
  }),
);

describe('compact rules', () => {
  it('play exactly like the core in random games on every level file', () => {
    for (const level of fileLevels) {
      for (let seed = 1; seed <= 60; seed++) playBoth(level, seed);
    }
  });

  it('play exactly like the core on random levels with 2-peg items and small baskets', () => {
    for (const level of randomLevels) {
      for (let seed = 1; seed <= 60; seed++) playBoth(level, seed);
    }
  });

  it('play exactly like the core on random levels with muddy items and the wash tub', () => {
    for (const level of muddyLevels) {
      for (let seed = 1; seed <= 60; seed++) playBoth(level, seed);
    }
  });

  it('play exactly like the core on random levels with two-tone shirts', () => {
    for (const level of twoToneLevels) {
      expect(level.items.some((item) => item.special?.piece === 'twoTone')).toBe(true);
      for (let seed = 1; seed <= 60; seed++) playBoth(level, seed);
    }
  });

  it('play exactly like the core on random levels with birds on lines (and every piece mixed)', () => {
    for (const level of birdLevels) {
      expect(level.lines.some((line) => line.bird === true)).toBe(true);
      for (let seed = 1; seed <= 60; seed++) playBoth(level, seed);
    }
  });

  it('ignore taps that do nothing', () => {
    const level = fileLevels.find((l) => l.id === 'dev-4');
    expect(level).toBeDefined();
    if (level === undefined) return;
    const { level: cl, state } = toCompact(Game.start(level, 1, rules).state);
    const covered = cl.ids.findIndex((_, i) => state.coveredBy[i] !== 0);
    const before = compactKey(cl, state);
    expect(compactTap(cl, state, covered)).toBe(false);
    expect(compactKey(cl, state)).toBe(before);
    const free = compactTappable(cl, state)[0] ?? -1;
    const copy = copyCompact(state);
    expect(compactTap(cl, copy, free)).toBe(true);
    expect(compactTap(cl, copy, free)).toBe(false); // already off the pile
    expect(compactKey(cl, state)).toBe(before); // the copy changed, not the original
    const ended = copyCompact(state);
    ended.status = CompactStatus.Lost;
    expect(compactTappable(cl, ended)).toEqual([]);
    expect(compactTap(cl, ended, free)).toBe(false);
  });

  it('gives equal keys to states that play out the same', () => {
    const level = fileLevels.find((l) => l.id === 'dev-1');
    expect(level).toBeDefined();
    if (level === undefined) return;
    const start = toCompact(Game.start(level, 1, rules).state);
    const [a, b] = compactTappable(start.level, start.state);
    const ab = copyCompact(start.state);
    compactTap(start.level, ab, a ?? -1);
    compactTap(start.level, ab, b ?? -1);
    const ba = copyCompact(start.state);
    compactTap(start.level, ba, b ?? -1);
    compactTap(start.level, ba, a ?? -1);
    expect(compactKey(start.level, ab)).toBe(compactKey(start.level, ba));
    expect(compactKey(start.level, ab)).not.toBe(compactKey(start.level, start.state));
  });
});
