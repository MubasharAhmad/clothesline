// Delicates line (FEATURES 5.2, level 190): a line with clothes hangers instead of pegs, which
// only accepts dresses and shirts of its colour (D35). A level file marks a line with
// `delicates: true`. The loader checks that each colour's delicates lines can be filled by
// that colour's dresses and shirts.

import { CheckError } from '../check';
import type { Item, ItemKind } from '../types';
import { pieceOf } from './itemPieces';
import type { LevelPiece } from './types';

/** Kinds a delicates line takes (FEATURES 5.2). */
export const hangerKinds: readonly ItemKind[] = ['dress', 'shirt'];

/** True when an item can hang on a clothes hanger. */
export function onHanger(item: Pick<Item, 'kind'>): boolean {
  return hangerKinds.includes(item.kind);
}

export const delicatesPiece: LevelPiece = {
  name: 'delicates',
  init(state, level) {
    const lines = [...state.lines.active, ...state.lines.queue];
    for (const line of lines) {
      if (line === null) continue;
      if (level.lines[Number(line.id.slice('line-'.length))]?.delicates === true)
        line.delicates = true;
    }
  },
  checkLevel(level) {
    for (const colour of level.colours) {
      const need = level.lines
        .filter((line) => line.delicates === true && line.colour === colour)
        .reduce((sum, line) => sum + line.pegs, 0);
      if (need === 0) continue;
      const have = level.items
        .filter((item) => onHanger(item) && pieceOf(item).lineColours(item).includes(colour))
        .reduce((sum, item) => sum + item.pegs, 0);
      if (have < need) {
        throw new CheckError(
          `the ${colour} delicates lines need ${String(need)} pegs of ${colour} dresses and shirts, but the level has ${String(have)}`,
        );
      }
    }
  },
  accepts: (line, item) => line.delicates !== true || onHanger(item),
};
