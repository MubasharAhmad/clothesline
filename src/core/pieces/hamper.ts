// Mystery hamper (FEATURES 5.2, level 210): a hamper on the pile that drops an item each time a
// line dries, until it is empty (D36). Dropped items wait on top of the hamper and the newest can
// be tapped. A level file lists the hamper's items like any others, each with
// `special: { piece: "hamper" }`, and gives the hamper's place and seed in a top-level `hamper`
// field: the items drop in an order shuffled with that seed, so every play of the level (and the
// solver) gets the same order, while the player can't tell which colour comes next.

import { overlaps } from '../board';
import { CheckError } from '../check';
import { Random } from '../random';
import type { Item } from '../types';
import { basicItem } from './basic';
import { pileStart } from './itemPieces';
import type { ItemPiece, LevelPiece } from './types';

/** Items a hamper may hold. */
export const hamperSize = { min: 1, max: 8 } as const;

/** True for an item that starts in the hamper. */
export function inHamper(item: Pick<Item, 'special'>): boolean {
  return item.special?.piece === 'hamper';
}

export const hamperItem: ItemPiece = {
  ...basicItem,
  name: 'hamper',
  offPile: true,
  checkItem(item, _level, path) {
    if (item.faceDown) throw new CheckError(`${path} is in the hamper, so it can't be face-down`);
  },
};

export const hamperPiece: LevelPiece = {
  name: 'mysteryHamper',
  init(state, level) {
    const spec = level.hamper;
    const items = state.pile.filter(inHamper);
    if (spec === undefined || items.length === 0) return;
    state.pile = state.pile.filter((item) => !inHamper(item));
    const { x, y, w, h } = spec;
    state.pieces.hamper = {
      left: new Random(spec.seed).shuffle(items),
      out: [],
      spot: { x, y, w, h },
    };
  },
  checkLevel(level) {
    const count = level.items.filter(inHamper).length;
    const spec = level.hamper;
    if (spec === undefined) {
      if (count > 0) throw new CheckError("level.hamper must give the hamper's place and seed");
      return;
    }
    if (count < hamperSize.min || count > hamperSize.max) {
      throw new CheckError(
        `the hamper holds ${String(count)} items; a hamper holds ${String(hamperSize.min)} to ${String(hamperSize.max)}`,
      );
    }
    if (spec.x + spec.w > level.board.width || spec.y + spec.h > level.board.height) {
      throw new CheckError('level.hamper does not fit inside the board');
    }
    const under = pileStart(level.items).find((item) => overlaps(item, spec));
    if (under !== undefined) {
      throw new CheckError(`level.hamper lies over item "${under.id}"; it needs a free spot`);
    }
  },
  held: (state) => {
    const hamper = state.pieces.hamper;
    return hamper === null ? [] : [...hamper.out, ...hamper.left];
  },
  tappable: (state) => state.pieces.hamper?.out.slice(-1) ?? [],
  take(state, id) {
    const out = state.pieces.hamper?.out;
    if (out?.at(-1)?.id !== id) return undefined;
    return out.pop();
  },
  onLineDried(ctx) {
    const hamper = ctx.state.pieces.hamper;
    if (hamper === null) return;
    const next = hamper.left.shift();
    if (next === undefined) return;
    hamper.out.push(next);
    ctx.events.push({ type: 'hamperDropped', itemId: next.id, left: hamper.left.length });
  },
};
