// The pile: layers, cover checks and revealing face-down items (FEATURES 4.3).
// Functions that change the pile say so; they change the array they are given.

import type { GameState, Item, Rect } from './types';

/** True when two rectangles share some area. Touching edges do not count. */
export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** True when another pile item on a higher layer overlaps this one. */
export function isCovered(item: Item, pile: readonly Item[]): boolean {
  return pile.some(
    (other) => other.id !== item.id && other.layer > item.layer && overlaps(other, item),
  );
}

/** Items on the pile that can be tapped now, in pile order. */
export function tappableItems(state: Pick<GameState, 'pile'>): Item[] {
  return state.pile.filter((item) => !isCovered(item, state.pile));
}

/** Turns face-up every face-down item that nothing covers. Changes the pile; returns the items it turned. */
export function revealUncovered(pile: Item[]): Item[] {
  const revealed: Item[] = [];
  for (const item of pile) {
    if (item.faceDown && !isCovered(item, pile)) {
      item.faceDown = false;
      revealed.push(item);
    }
  }
  return revealed;
}

/** Takes an item off the pile by id. Changes the pile; returns the item, or undefined if it is not there. */
export function takeFromPile(pile: Item[], id: string): Item | undefined {
  const index = pile.findIndex((item) => item.id === id);
  if (index === -1) return undefined;
  const [item] = pile.splice(index, 1);
  return item;
}
