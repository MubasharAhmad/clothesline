// Knotted items (FEATURES 5.2, level 110): two items of different colours tied by a knot. A tap
// on either moves both: the tapped one first, then its partner, each to a line of its own colour
// or to the basket. The pair can be tapped only when both items are free (D31). A level file
// marks each item with `special: { piece: "knotted", params: { partner: "<other id>" } }`.

import { isCovered } from '../board';
import { CheckError } from '../check';
import type { Item, LevelData } from '../types';
import type { ItemPiece } from './types';

/** The id of an item's knot partner, or undefined. */
export function partnerOf(item: Pick<Item, 'special'>): string | undefined {
  const partner = item.special?.piece === 'knotted' ? item.special.params.partner : undefined;
  return typeof partner === 'string' ? partner : undefined;
}

/** True when `top` lies over `under` on the pile, directly or through other items. */
function liesOver(top: Item, under: Item, items: readonly Item[]): boolean {
  const seen = new Set<string>();
  const stack = [top];
  for (let at = stack.pop(); at !== undefined; at = stack.pop()) {
    for (const below of items) {
      if (seen.has(below.id) || below.layer >= at.layer || !isCovered(below, [at])) continue;
      if (below.id === under.id) return true;
      seen.add(below.id);
      stack.push(below);
    }
  }
  return false;
}

export const knotted: ItemPiece = {
  name: 'knotted',
  pegs: 1,
  fixedColour: true,
  lineColours: (item) => [item.colour],
  autoMoves: () => true,
  companions: (item, state) => {
    const id = partnerOf(item);
    return state.pile.filter((other) => other.id === id);
  },
  checkItem(item: Item, level: LevelData, path: string) {
    const id = partnerOf(item);
    const partner = level.items.find((other) => other.id === id && other !== item);
    if (id === undefined || partner === undefined) {
      throw new CheckError(`${path}.special.params.partner must name another item of the level`);
    }
    if (partnerOf(partner) !== item.id) {
      throw new CheckError(
        `${path} is knotted to "${partner.id}", which is not knotted back to it`,
      );
    }
    if (partner.colour === item.colour) {
      throw new CheckError(`${path} and its partner "${partner.id}" must have different colours`);
    }
    const pile = level.items.filter(
      (other) => other.special?.piece !== 'rack' && other.special?.piece !== 'hamper',
    );
    if (liesOver(item, partner, pile)) {
      throw new CheckError(
        `${path} lies over its partner "${partner.id}", so the pair could never be tapped`,
      );
    }
  },
};
