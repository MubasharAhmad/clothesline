// Item pieces by name. Kept apart from the level pieces so lines.ts and basket.ts can ask an
// item's rules without importing modules that import them back.

import type { Colour, GameState, Item } from '../types';
import { basicItem } from './basic';
import { bigTowel } from './bigTowel';
import { laundryBag } from './laundryBag';
import { knotted } from './knotted';
import { muddyItem } from './muddy';
import { rackItem } from './rack';
import { hamperItem } from './hamper';
import { twoTone } from './twoTone';
import { sockPair } from './sockPair';
import type { ItemPiece } from './types';

/** Every item piece, the basic item first. Phase 6 adds each piece here as it is built. */
export const itemPieces: readonly ItemPiece[] = [
  basicItem,
  sockPair,
  bigTowel,
  laundryBag,
  muddyItem,
  twoTone,
  knotted,
  rackItem,
  hamperItem,
];

const byName = new Map(itemPieces.map((piece) => [piece.name, piece]));

/** Names a level file may use in `special.piece`. */
export const specialPieceNames: readonly string[] = itemPieces
  .map((piece) => piece.name)
  .filter((name) => name !== basicItem.name);

/** The piece named in a level file, or undefined. */
export function itemPieceNamed(name: string): ItemPiece | undefined {
  return name === basicItem.name ? undefined : byName.get(name);
}

/** The rules an item follows: its special piece, or the basic item. */
export function pieceOf(item: Item): ItemPiece {
  return item.special === null ? basicItem : (byName.get(item.special.piece) ?? basicItem);
}

/** The items of a level file that start on the pile (a rack holds the others). */
export function pileStart(items: readonly Item[]): Item[] {
  return items.filter((item) => pieceOf(item).offPile !== true);
}

/** Pile items that move with this one when it is tapped (its knot partner), if any. */
export function companionsOf(item: Item, state: GameState): Item[] {
  return pieceOf(item).companions?.(item, state) ?? [];
}

/** True when a line of this colour takes the item. */
export function takesColour(item: Item, colour: Colour): boolean {
  return pieceOf(item).lineColours(item).includes(colour);
}
