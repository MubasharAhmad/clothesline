// Two-tone shirt (FEATURES 5.2, level 65): striped in two colours, it can go on either colour's
// line (and jump from the basket onto either). A level file gives the second colour in
// `special.params.second`. The balance rule lets two-tone shirts fill whichever colour needs
// them (level.ts). Its colours stay as written when face-down colours are shuffled.

import { CheckError } from '../check';
import { colours, type Colour, type Item } from '../types';
import type { ItemPiece } from './types';

/** The second colour of a two-tone item, or undefined. */
export function secondColour(item: Pick<Item, 'special'>): Colour | undefined {
  const second = item.special?.piece === 'twoTone' ? item.special.params.second : undefined;
  return typeof second === 'string' && (colours as readonly string[]).includes(second)
    ? (second as Colour)
    : undefined;
}

export const twoTone: ItemPiece = {
  name: 'twoTone',
  pegs: 1,
  kinds: ['shirt', 'tshirt'],
  fixedColour: true,
  lineColours: (item) => {
    const second = secondColour(item);
    return second === undefined ? [item.colour] : [item.colour, second];
  },
  autoMoves: () => true,
  checkItem(item, level, path) {
    const second = secondColour(item);
    if (second === undefined) {
      throw new CheckError(`${path}.special.params.second must be a colour for a twoTone`);
    }
    if (second === item.colour) {
      throw new CheckError(`${path}.special.params.second must differ from its colour`);
    }
    if (!level.colours.includes(second)) {
      throw new CheckError(`${path}.special.params.second "${second}" is not in level.colours`);
    }
  },
};
