// Win and lose rules (FEATURES 4.6).

import { isBasketFull } from './basket';
import type { GameEvent } from './events';
import { allLinesDone } from './lines';
import type { GameState, LossReason } from './types';

/** Won when the pile and basket are empty and every line that held clothes has dried. */
export function isWon(state: GameState): boolean {
  return state.pile.length === 0 && state.basket.items.length === 0 && allLinesDone(state.lines);
}

/**
 * Why the level is lost, or null. The basket filling up ends the level: only an item that no
 * line could take goes in, so a full basket means the item just added can't move (FEATURES 4.4, 4.6).
 * "stuck" covers an empty pile with the level not won, which 2-peg items can cause.
 */
export function findLoss(state: GameState): LossReason | null {
  if (isBasketFull(state.basket)) return 'basketFull';
  if (state.pile.length === 0 && !isWon(state)) return 'stuck';
  return null;
}

/** Ends the level if it is won or lost: sets the status and returns the event. Changes the state. */
export function settleEnd(state: GameState): GameEvent[] {
  if (state.status !== 'playing') return [];
  if (isWon(state)) {
    state.status = 'won';
    return [{ type: 'levelWon', stats: { ...state.stats } }];
  }
  const reason = findLoss(state);
  if (reason === null) return [];
  state.status = 'lost';
  state.lossReason = reason;
  return [{ type: 'levelLost', reason }];
}
