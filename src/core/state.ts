// Creating and copying game states.

import { revealUncovered } from './board';
import { createBasket } from './basket';
import { createLines } from './lines';
import { seedToState } from './random';
import type { GameRules, GameState, Item, LevelData } from './types';

/** A deep copy. Game states are plain JSON data, so a JSON round trip is exact. */
export function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

/** The state at the start of a level. Face-down items that nothing covers start face-up. */
export function createGameState(level: LevelData, seed: number, rules: GameRules): GameState {
  const pile = JSON.parse(JSON.stringify(level.items)) as Item[];
  revealUncovered(pile);
  return {
    levelId: level.id,
    seed,
    rngState: seedToState(seed),
    board: { ...level.board },
    rules: { ...rules },
    pile,
    lines: createLines(level.lines, level.activeLines),
    basket: createBasket(level.basketSlots),
    stats: { moves: 0, basketPeak: 0, continuesUsed: 0, undosUsed: 0, elapsedMs: 0 },
    status: 'playing',
    lossReason: null,
  };
}
