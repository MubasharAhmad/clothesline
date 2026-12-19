// Face-down items (FEATURES 4.3, 5.2, level 6): a crumpled item hides its colour until nothing
// covers it. The item itself plays by the basic rules; this level piece turns items face-up as
// the pile changes. Shuffled face-down colours are set up in state.ts (FEATURES 7.2).

import { revealUncovered } from '../board';
import type { LevelPiece } from './types';

export const faceDownPiece: LevelPiece = {
  name: 'faceDown',
  onPileChanged(ctx) {
    for (const revealed of revealUncovered(ctx.state.pile)) {
      ctx.events.push({ type: 'itemRevealed', itemId: revealed.id, colour: revealed.colour });
    }
  },
};
