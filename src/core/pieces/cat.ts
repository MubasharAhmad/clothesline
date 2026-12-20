// Sleeping cat (FEATURES 5.2, level 95): a cat naps on part of the pile, and items under it (any
// item its rectangle overlaps) can't be tapped. It wakes and leaves once the level's `catLines`
// lines have dried (2 at launch). A level file lists its cats in `cats`, as rectangles in board
// units; the state keeps them in `pieces.cats` until they wake.

import { overlaps } from '../board';
import { CheckError } from '../check';
import { pileStart } from './itemPieces';
import type { LevelPiece } from './types';

export const catPiece: LevelPiece = {
  name: 'cat',
  init(state, level) {
    state.pieces.cats = (level.cats ?? []).map(({ x, y, w, h }) => ({ x, y, w, h }));
  },
  checkLevel(level) {
    (level.cats ?? []).forEach((cat, i) => {
      const path = `level.cats[${String(i)}]`;
      if (cat.x + cat.w > level.board.width || cat.y + cat.h > level.board.height) {
        throw new CheckError(`${path} does not fit inside the board`);
      }
      if (!pileStart(level.items).some((item) => overlaps(cat, item))) {
        throw new CheckError(`${path} lies on no item`);
      }
    });
  },
  blocksTap: (item, state) => state.pieces.cats.some((cat) => overlaps(cat, item)),
  onLineDried(ctx) {
    const { state } = ctx;
    if (state.pieces.cats.length === 0 || state.lines.dried.length < state.rules.catLines) return;
    state.pieces.cats.forEach((_, index) => {
      ctx.events.push({ type: 'catWoke', cat: index });
    });
    state.pieces.cats = [];
  },
};
