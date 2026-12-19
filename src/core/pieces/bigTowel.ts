// Big towel (FEATURES 5.2, level 25): a towel that takes 2 pegs on its line. It follows the
// basic rules with 2 pegs, so like a sock pair it takes 1 basket slot and waits there when its
// line has only 1 peg free. It is drawn as one wide towel (D25).

import { basicItem } from './basic';
import type { ItemPiece } from './types';

export const bigTowel: ItemPiece = {
  ...basicItem,
  name: 'bigTowel',
  pegs: 2,
  kinds: ['towel'],
};
