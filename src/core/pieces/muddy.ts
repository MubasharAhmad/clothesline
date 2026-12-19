// Muddy item (FEATURES 5.2, level 50): it must be washed before it can hang. A tap sends it to
// the wash tub when the tub is empty, or else to the basket, never straight to a line. A muddy
// item in the basket does not jump onto lines; it waits for the tub (washTub.ts). Once clean the
// item loses its mud (its special data is cleared) and plays as a basic item.

import type { ItemPiece } from './types';

export const muddyItem: ItemPiece = {
  name: 'muddy',
  lineColours: (item) => [item.colour],
  autoMoves: () => false,
  route: (_item, state) =>
    state.pieces.washTub === null ? { to: 'hold', piece: 'washTub' } : { to: 'basket' },
};

/** True while an item still has mud on it. */
export function isMuddy(item: { special: { piece: string } | null }): boolean {
  return item.special?.piece === 'muddy';
}
