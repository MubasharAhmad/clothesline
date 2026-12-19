// The basket (FEATURES 4.5): items with no line wait here, oldest first.
// Functions that change the basket say so; they change the BasketState they are given.

import { canHang } from './lines';
import { pieceOf } from './pieces/index';
import type { BasketState, Item, Line } from './types';

/** An empty basket with this many slots. */
export function createBasket(slots: number): BasketState {
  return { slots, items: [] };
}

/** Free slots left. */
export function basketFree(basket: BasketState): number {
  return basket.slots - basket.items.length;
}

/** True when every slot holds an item. */
export function isBasketFull(basket: BasketState): boolean {
  return basketFree(basket) <= 0;
}

/** True when exactly one slot is left (4 of 5 by default): the basket shakes and the last slot glows. */
export function isBasketWarning(basket: BasketState): boolean {
  return basket.slots > 1 && basketFree(basket) === 1;
}

/** Puts an item in the next free slot. Changes the basket; returns the slot index; throws if it is full. */
export function addToBasket(basket: BasketState, item: Item): number {
  if (isBasketFull(basket)) throw new RangeError(`the basket is full, so ${item.id} can't go in`);
  basket.items.push(item);
  return basket.items.length - 1;
}

/**
 * Moves basket items that match a line onto it, oldest first, while they fit. Items whose piece
 * says they don't jump (a muddy item) stay. Called when a line gains free pegs. Changes the basket and the line;
 * returns the moved items in the order they moved.
 */
export function autoMoveToLine(basket: BasketState, line: Line): Item[] {
  const moved: Item[] = [];
  for (const item of [...basket.items]) {
    if (pieceOf(item).autoMoves(item) && canHang(line, item)) {
      line.filled.push(item);
      moved.push(item);
    }
  }
  basket.items = basket.items.filter((item) => !moved.includes(item));
  return moved;
}
