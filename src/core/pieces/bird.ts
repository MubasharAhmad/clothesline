// Bird on the line (FEATURES 5.2, level 80): a bird sits on one peg of a line (the last), so that
// peg can't be used and the line can't dry. It flies away when a line in a neighbouring slot on
// screen dries; the line then has a free peg, so matching basket items jump onto it, and if that
// fills it, it dries in turn. A level file marks a line with `bird: true`.

import { autoMoveToLine } from '../basket';
import { CheckError } from '../check';
import type { LevelPiece } from './types';

export const birdPiece: LevelPiece = {
  name: 'bird',
  checkLevel(level) {
    level.lines.forEach((line, i) => {
      if (line.bird === true && line.pegs < 2) {
        throw new CheckError(
          `level.lines[${String(i)}] has a bird, so it needs at least 2 pegs (the bird takes one)`,
        );
      }
    });
  },
  blockedPegs: (line) => (line.bird === true ? 1 : 0),
  onLineDried(ctx, slot, recheck) {
    for (const near of [slot - 1, slot + 1]) {
      const line = ctx.state.lines.active[near];
      if (line?.bird !== true) continue;
      line.bird = false;
      ctx.events.push({ type: 'birdFlew', lineId: line.id, slot: near });
      for (const moved of autoMoveToLine(ctx.state.basket, line)) {
        ctx.events.push({ type: 'basketAutoMove', itemId: moved.id, lineId: line.id, slot: near });
      }
      recheck(near);
    }
  },
};
