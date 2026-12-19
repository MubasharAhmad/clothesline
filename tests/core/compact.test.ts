import {
  type GameState,
  type LevelData,
  CompactStatus,
  compactKey,
  compactMuddy,
  isMuddy,
  compactTap,
  compactTappable,
  copyCompact,
  Game,
  loadLevel,
  Random,
  toCompact,
} from '@core/index';
import { describe, expect, it } from 'vitest';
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

/** What both rule sets must agree on, by item id rather than index. */
function fromCore(state: GameState): unknown {
  return {
    pile: state.pile.map((item) => item.id).sort(),
    slots: state.lines.active.map((line) =>
      line === null
        ? null
        : [line.id, line.filled.reduce((sum, item) => sum + item.pegs, 0), line.bird === true],
    ),
    next: state.lines.queue[0]?.id ?? null,
    basket: state.basket.items.map(
      (item) => `${item.colour}/${String(item.pegs)}${isMuddy(item) ? '/mud' : ''}`,
    ),
    tub:
      state.pieces.washTub === null
        ? null
        : [state.pieces.washTub.item.id, state.pieces.washTub.movesLeft],
    status: state.status,
    peak: state.stats.basketPeak,
  };
}

function fromCompact(game: ReturnType<typeof toCompact>): unknown {
  const { level, state } = game;
  const statusName = ['playing', 'won', 'lost'] as const;
  return {
    pile: level.ids.filter((_, i) => ((state.removed[i >> 4] ?? 0) & (1 << (i & 15))) === 0).sort(),
    slots: [...state.slotLine].map((line, slot) =>
      line === -1
        ? null
        : [`line-${String(line)}`, state.slotUsed[slot], state.slotBird[slot] === 1],
    ),
    next: state.nextLine < level.lineColour.length ? `line-${String(state.nextLine)}` : null,
    basket: state.basket.map(
      (item) =>
        `${level.colours[level.colour[item] ?? 0] ?? ''}/${String(level.pegs[item])}${compactMuddy(level, state, item) ? '/mud' : ''}`,
    ),
    tub: state.tubItem === -1 ? null : [level.ids[state.tubItem], state.tubLeft],
    status: statusName[state.status],
    peak: state.basketPeak,
  };
}

function playBoth(level: LevelData, seed: number): void {
  const rng = new Random(seed);
  const game = Game.start(level, seed, rules);
  const compact = toCompact(game.state);
  for (let move = 0; game.state.status === 'playing'; move++) {
    const ids = game.tappableIds();
    const tappable = compactTappable(compact.level, compact.state).map((i) => compact.level.ids[i]);
    expect(tappable.sort()).toEqual([...ids].sort());
    const id = rng.pick(ids);
    game.tap(id);
    compactTap(compact.level, compact.state, compact.level.ids.indexOf(id));
    expect(fromCompact(compact), `${level.id} seed ${String(seed)} move ${String(move)}`).toEqual(
      fromCore(game.state),
    );
    // A game rebuilt from the core state mid-play matches too.
    const rebuilt = toCompact(game.state);
    expect(fromCompact(rebuilt)).toEqual(fromCore(game.state));
  }
}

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
