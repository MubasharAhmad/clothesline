// Frozen line (FEATURES 5.2, level 170, the winter world): a line covered in frost takes no
// items until the level's `frostItems` items (3 at launch) have been hung on other lines while it
// is on screen (D34). Then it thaws: waiting basket items jump onto it, and it may dry at once.
// A level file marks a line with `frozen: true`; the line keeps the count in `frost`.

import { autoMoveToLine } from '../basket';
import type { GameState, Line } from '../types';
import type { LevelPiece } from './types';

/** Items hung on lines so far: on the lines on screen and on the lines that have dried. */
function hungCount(state: GameState): number {
  const lines = [...state.lines.active, ...state.lines.dried];
  return lines.reduce((sum, line) => sum + (line?.filled.length ?? 0), 0);
}

export const frostPiece: LevelPiece = {
  name: 'frost',
  init(state, level) {
    const all: Line[] = [
      ...state.lines.active.filter((line): line is Line => line !== null),
      ...state.lines.queue,
    ];
    for (const line of all) {
      const spec = level.lines[Number(line.id.slice('line-'.length))];
      if (spec?.frozen === true) line.frost = state.rules.frostItems;
    }
  },
  blockedPegs: (line) => ((line.frost ?? 0) > 0 ? line.pegs : 0),
  onMove(ctx, before) {
    const { state } = ctx;
    const hung = hungCount(state) - hungCount(before);
    if (hung <= 0) return;
    const wasOnScreen = new Set(before.lines.active.map((line) => line?.id));
    const thawed: number[] = [];
    state.lines.active.forEach((line, slot) => {
      if (line === null || (line.frost ?? 0) <= 0 || !wasOnScreen.has(line.id)) return;
      line.frost = Math.max(0, (line.frost ?? 0) - hung);
      if (line.frost > 0) {
        ctx.events.push({ type: 'frostEased', lineId: line.id, slot, left: line.frost });
      } else {
        thawed.push(slot);
      }
    });
    for (const slot of thawed) {
      const line = state.lines.active[slot];
      if (line === null || line === undefined) continue;
      ctx.events.push({ type: 'lineThawed', lineId: line.id, slot });
      for (const moved of autoMoveToLine(state.basket, line)) {
        ctx.events.push({ type: 'basketAutoMove', itemId: moved.id, lineId: line.id, slot });
      }
      ctx.settle?.(slot);
    }
  },
};
