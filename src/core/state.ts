// Creating and copying game states.

import { revealUncovered } from './board';
import { createBasket } from './basket';
import { createLines } from './lines';
import { pieceOf, startLevelPieces } from './pieces/index';
import { Random } from './random';
import type { GameRules, GameState, Item, LevelData } from './types';

/** A deep copy. Game states are plain JSON data, so a JSON round trip is exact. */
export function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

/** Face-down items with this many pegs whose colours a shuffle may swap. */
export function shuffleGroup<T extends Item>(items: readonly T[], pegs: 1 | 2): T[] {
  return items.filter(
    (item) => item.faceDown && item.pegs === pegs && pieceOf(item).fixedColour !== true,
  );
}

/**
 * Shuffles colours among the face-down items (FEATURES 7.2), only between items with the same
 * pegs so every line still fills exactly. Changes the items.
 */
export function shuffleFaceDown(items: Item[], rng: Random): void {
  for (const pegs of [1, 2] as const) {
    const group = shuffleGroup(items, pegs);
    const shuffled = rng.shuffle(group.map((item) => item.colour));
    group.forEach((item, i) => {
      item.colour = shuffled[i] ?? item.colour;
    });
  }
}

/** The state at the start of a level. Face-down items that nothing covers start face-up. */
export function createGameState(level: LevelData, seed: number, rules: GameRules): GameState {
  const pile = JSON.parse(JSON.stringify(level.items)) as Item[];
  const rng = new Random(seed);
  if (level.faceDownColours === 'shuffled') shuffleFaceDown(pile, rng);
  const state: GameState = {
    levelId: level.id,
    seed,
    rngState: rng.state,
    board: { ...level.board },
    rules: { ...rules },
    pile,
    lines: createLines(level.lines, level.activeLines),
    basket: createBasket(level.basketSlots),
    pieces: { washTub: null, cats: [], rack: [], wind: null, hamper: null },
    stats: { moves: 0, basketPeak: 0, continuesUsed: 0, undosUsed: 0, elapsedMs: 0 },
    status: 'playing',
    lossReason: null,
  };
  // Pieces set up first: a rack takes its items off the pile before anything is uncovered.
  startLevelPieces(state, level);
  revealUncovered(state.pile);
  return state;
}
