// The basic item (FEATURES 4, 5.1): goes to a line of its own colour if one has room, else to
// the basket, and jumps from the basket to a line of its colour as soon as one has room.

import type { ItemPiece } from './types';

export const basicItem: ItemPiece = {
  name: 'basic',
  lineColours: (item) => [item.colour],
  autoMoves: () => true,
};
