// Plays random games in the core and the compact rules side by side and checks that they agree
// after every move (used by the compact rules tests).
import {
  type GameState,
  type LevelData,
  compactMuddy,
  isMuddy,
  compactTap,
  compactTappable,
  Game,
  Random,
  toCompact,
} from '@core/index';
import { expect } from 'vitest';
import { rules } from './fixtures';

/** What both rule sets must agree on, by item id rather than index. */
function fromCore(state: GameState): unknown {
  return {
    pile: [
      ...state.pile,
      ...state.pieces.rack,
      ...(state.pieces.hamper === null
        ? []
        : [...state.pieces.hamper.out, ...state.pieces.hamper.left]),
    ]
      .map((item) => item.id)
      .sort(),
    hamper: state.pieces.hamper?.left.length ?? 0,
    slots: state.lines.active.map((line) =>
      line === null
        ? null
        : [
            line.id,
            line.filled.reduce((sum, item) => sum + item.pegs, 0),
            line.bird === true,
            line.frost ?? 0,
          ],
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
    wind:
      state.pieces.wind === null ? null : [state.pieces.wind.movesLeft, state.pieces.wind.gusts],
  };
}

function fromCompact(game: ReturnType<typeof toCompact>): unknown {
  const { level, state } = game;
  const statusName = ['playing', 'won', 'lost'] as const;
  return {
    pile: level.ids.filter((_, i) => ((state.removed[i >> 4] ?? 0) & (1 << (i & 15))) === 0).sort(),
    hamper: level.hamper.length - state.hamperOut,
    slots: [...state.slotLine].map((line, slot) =>
      line === -1
        ? null
        : [
            `line-${String(line)}`,
            state.slotUsed[slot],
            state.slotBird[slot] === 1,
            state.slotFrost[slot],
          ],
    ),
    next: state.nextLine < level.lineColour.length ? `line-${String(state.nextLine)}` : null,
    basket: state.basket.map(
      (item) =>
        `${level.colours[level.colour[item] ?? 0] ?? ''}/${String(level.pegs[item])}${compactMuddy(level, state, item) ? '/mud' : ''}`,
    ),
    tub: state.tubItem === -1 ? null : [level.ids[state.tubItem], state.tubLeft],
    status: statusName[state.status],
    peak: state.basketPeak,
    wind: level.wind ? [state.windLeft, state.windGusts] : null,
  };
}

export function playBoth(level: LevelData, seed: number): void {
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
