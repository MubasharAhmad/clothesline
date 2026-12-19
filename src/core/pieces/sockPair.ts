// Sock pair (FEATURES 5.2, level 15): two socks tied together. The pair goes to one line and
// takes 2 pegs; when no line of its colour has 2 free pegs it goes to the basket, where it
// takes 1 slot like any item. A basic 2-peg item follows the same rules, so only the pegs and
// the look are fixed here.

import { basicItem } from './basic';
import type { ItemPiece } from './types';

export const sockPair: ItemPiece = {
  ...basicItem,
  name: 'sockPair',
  pegs: 2,
  kinds: ['sock'],
};
