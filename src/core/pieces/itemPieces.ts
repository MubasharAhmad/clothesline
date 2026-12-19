// Item pieces by name. Kept apart from the level pieces so lines.ts and basket.ts can ask an
// item's rules without importing modules that import them back.

import type { Colour, Item } from '../types';
import { basicItem } from './basic';
import { bigTowel } from './bigTowel';
import { laundryBag } from './laundryBag';
import { muddyItem } from './muddy';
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

/** True when a line of this colour takes the item. */
export function takesColour(item: Item, colour: Colour): boolean {
  return pieceOf(item).lineColours(item).includes(colour);
}
