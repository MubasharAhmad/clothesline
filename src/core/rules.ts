// Win and lose rules (FEATURES 4.6) and stars (FEATURES 6.3).

import { isBasketFull } from './basket';
import type { GameEvent } from './events';
import { allLinesDone } from './lines';
import { heldItems, pileTappable, tappableHeld } from './pieces/index';
import type { GameRules, GameState, GameStats, LossReason, Stars } from './types';

/** Won when the pile, the basket and every piece that holds items are empty, and every line that held clothes has dried. */
export function isWon(state: GameState): boolean {
  return (
    state.pile.length === 0 &&
    state.basket.items.length === 0 &&
    heldItems(state).length === 0 &&
    allLinesDone(state.lines)
  );
}

/**
 * Items not yet on a line: on the pile, in the basket and held by pieces (wash tub, rack,
 * hamper). The fail screen says "You were X items away!" with it (FEATURES 16.1 item 8).
 */
export function itemsLeft(state: GameState): number {
  return state.pile.length + state.basket.items.length + heldItems(state).length;
}

/**
 * Why the level is lost, or null. The basket filling up ends the level: only an item that no
 * line could take goes in, so a full basket means the item just added can't move (FEATURES 4.4, 4.6).
 * "stuck" covers a level that is not won with nothing left to tap: an empty pile, which 2-peg
 * items can cause (or a muddy item still washing when the pile runs out), or a pile whose free
 * items a piece blocks (a sleeping cat that no line is left to wake).
 */
export function findLoss(state: GameState): LossReason | null {
  if (isBasketFull(state.basket)) return 'basketFull';
  const canTap =
    state.pile.some((item) => pileTappable(item, state)) || tappableHeld(state).length > 0;
  if (!canTap && !isWon(state)) return 'stuck';
  return null;
}

/** 1 star for a win, 2 without a continue, 3 without a continue and a small basket peak (FEATURES 6.3). */
export function starsFor(stats: GameStats, rules: GameRules): Stars {
  if (stats.continuesUsed > 0) return 1;
  return stats.basketPeak <= rules.threeStarBasketMax ? 3 : 2;
}

/** The result of a won level, or null while it is not won. */
export function levelResult(state: GameState): { stars: Stars; stats: GameStats } | null {
  if (state.status !== 'won') return null;
  return { stars: starsFor(state.stats, state.rules), stats: { ...state.stats } };
}

/** Ends the level if it is won or lost: sets the status and returns the event. Changes the state. */
export function settleEnd(state: GameState): GameEvent[] {
  if (state.status !== 'playing') return [];
  if (isWon(state)) {
    state.status = 'won';
    return [
      { type: 'levelWon', stars: starsFor(state.stats, state.rules), stats: { ...state.stats } },
    ];
  }
  const reason = findLoss(state);
  if (reason === null) return [];
  state.status = 'lost';
  state.lossReason = reason;
  return [{ type: 'levelLost', reason }];
}
