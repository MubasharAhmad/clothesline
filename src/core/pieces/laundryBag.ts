// Laundry bag (FEATURES 5.2, level 35): a closed bag on the pile holding 3 to 5 stacked items.
// A tap takes out the top item; the rest stay hidden until taken (D26). In a level file every
// item in a bag names the bag (`special.params.bag`) and has the bag's rectangle, one layer
// each; the top layer is taken first. Covering does the rest: each item in the bag covers the
// ones below it, so the basic rules play a bag exactly, and the solver and bots need nothing new.

import { CheckError } from '../check';
import { overlaps } from '../board';
import type { Item, LevelData } from '../types';
import { basicItem } from './basic';
import type { ItemPiece } from './types';

/** Items a bag may hold (FEATURES 5.2). */
export const bagSize = { min: 3, max: 5 } as const;

/** The bag an item is in, or undefined. */
export function bagOf(item: Pick<Item, 'special'>): string | undefined {
  const bag = item.special?.piece === 'laundryBag' ? item.special.params.bag : undefined;
  return typeof bag === 'string' ? bag : undefined;
}

/** True when another item of the same bag lies on top of this one (it is still hidden inside). */
export function hiddenInBag(item: Item, pile: readonly Item[]): boolean {
  const bag = bagOf(item);
  return (
    bag !== undefined && pile.some((other) => bagOf(other) === bag && other.layer > item.layer)
  );
}

export const laundryBag: ItemPiece = {
  ...basicItem,
  name: 'laundryBag',
  checkItem(item: Item, level: LevelData, path: string) {
    const bag = bagOf(item);
    if (bag === undefined || bag.length === 0) {
      throw new CheckError(`${path}.special.params.bag must name the bag (a non-empty string)`);
    }
    if (item.faceDown) throw new CheckError(`${path} is in a bag, so it can't also be face-down`);
    const inBag = level.items.filter((other) => bagOf(other) === bag);
    if (inBag.length < bagSize.min || inBag.length > bagSize.max) {
      throw new CheckError(
        `bag "${bag}" holds ${String(inBag.length)} items; a bag holds ${String(bagSize.min)} to ${String(bagSize.max)}`,
      );
    }
    const first = inBag[0] ?? item;
    if (item.x !== first.x || item.y !== first.y || item.w !== first.w || item.h !== first.h) {
      throw new CheckError(
        `${path} must have the same rectangle as the other items in bag "${bag}"`,
      );
    }
    if (inBag.some((other) => other !== item && other.layer === item.layer)) {
      throw new CheckError(`${path} shares its layer with another item in bag "${bag}"`);
    }
    const low = Math.min(...inBag.map((other) => other.layer));
    const high = Math.max(...inBag.map((other) => other.layer));
    const between = level.items.find(
      (other) =>
        bagOf(other) !== bag &&
        other.special?.piece !== 'rack' &&
        other.special?.piece !== 'hamper' &&
        other.layer > low &&
        other.layer < high &&
        overlaps(other, item),
    );
    if (between !== undefined) {
      throw new CheckError(`item "${between.id}" lies between the layers of bag "${bag}"`);
    }
  },
};
