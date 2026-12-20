// Clothes rack (FEATURES 5.2, level 130): a side rack holding items in a column; only the bottom
// item can be taken (D32). In a level file each rack item has
// `special: { piece: "rack", params: { order: n } }`, where order 0 is the bottom item (taken
// first); the rack holds 2 to 6 items. At the start the rack takes them off the pile into
// `pieces.rack`, bottom first. Once off the rack an item plays as a basic item.

import { CheckError } from '../check';
import type { Item, LevelData } from '../types';
import { basicItem } from './basic';
import type { ItemPiece, LevelPiece } from './types';

/** Items a rack may hold. */
export const rackSize = { min: 2, max: 6 } as const;

/** An item's place on the rack (0 = bottom), or undefined for an item that is not on one. */
export function rackOrder(item: Pick<Item, 'special'>): number | undefined {
  const order = item.special?.piece === 'rack' ? item.special.params.order : undefined;
  return typeof order === 'number' ? order : undefined;
}

export const rackItem: ItemPiece = {
  ...basicItem,
  name: 'rack',
  offPile: true,
  checkItem(item: Item, level: LevelData, path: string) {
    const order = rackOrder(item);
    if (order === undefined || !Number.isInteger(order) || order < 0) {
      throw new CheckError(`${path}.special.params.order must be a whole number, 0 or more`);
    }
    if (item.faceDown) throw new CheckError(`${path} is on the rack, so it can't be face-down`);
    const orders = level.items.flatMap((other) => {
      const at = rackOrder(other);
      return at === undefined ? [] : [at];
    });
    if (orders.length < rackSize.min || orders.length > rackSize.max) {
      throw new CheckError(
        `the rack holds ${String(orders.length)} items; a rack holds ${String(rackSize.min)} to ${String(rackSize.max)}`,
      );
    }
    if (!orders.every((_, i) => orders.includes(i))) {
      throw new CheckError(
        `rack items need the orders 0 to ${String(orders.length - 1)}, once each`,
      );
    }
  },
};

export const rackPiece: LevelPiece = {
  name: 'clothesRack',
  init(state) {
    const onRack = state.pile.filter((item) => rackOrder(item) !== undefined);
    state.pieces.rack = onRack.sort((a, b) => (rackOrder(a) ?? 0) - (rackOrder(b) ?? 0));
    state.pile = state.pile.filter((item) => rackOrder(item) === undefined);
  },
  held: (state) => [...state.pieces.rack],
  tappable: (state) => state.pieces.rack.slice(0, 1),
  take(state, id) {
    if (state.pieces.rack[0]?.id !== id) return undefined;
    return state.pieces.rack.shift();
  },
};
