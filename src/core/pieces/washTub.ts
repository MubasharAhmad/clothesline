// The wash tub (FEATURES 5.2): one slot beside the basket where a muddy item washes. It is clean
// once the player has made the level's `washMoves` other moves (3 at launch); then it can be
// tapped out of the tub like a pile item. When the tub empties, the oldest muddy item waiting in
// the basket moves in. Undo works as for any move: the command restores the whole state.

import type { Item } from '../types';
import { isMuddy } from './muddy';
import type { LevelPiece } from './types';

export const washTub: LevelPiece = {
  name: 'washTub',
  held: (state) => (state.pieces.washTub === null ? [] : [state.pieces.washTub.item]),
  tappable: (state) => {
    const tub = state.pieces.washTub;
    return tub?.movesLeft === 0 ? [tub.item] : [];
  },
  take(state, id) {
    const tub = state.pieces.washTub;
    if (tub?.item.id !== id) return undefined;
    state.pieces.washTub = null;
    return tub.item;
  },
  hold(ctx, item) {
    const movesLeft = ctx.state.rules.washMoves;
    ctx.state.pieces.washTub = { item, movesLeft };
    ctx.events.push({ type: 'itemToTub', itemId: item.id, movesLeft });
  },
  onMove(ctx, before) {
    const tub = ctx.state.pieces.washTub;
    // Only an item that was already washing counts this move.
    if (tub !== null && tub.item.id === before.pieces.washTub?.item.id && tub.movesLeft > 0) {
      tub.movesLeft -= 1;
      ctx.events.push({ type: 'itemWashing', itemId: tub.item.id, movesLeft: tub.movesLeft });
      if (tub.movesLeft === 0) {
        tub.item.special = null;
        ctx.events.push({ type: 'itemCleaned', itemId: tub.item.id });
      }
    }
    if (ctx.state.pieces.washTub === null) {
      const basket = ctx.state.basket.items;
      const index = basket.findIndex((item: Item) => isMuddy(item));
      const next = index === -1 ? undefined : basket.splice(index, 1)[0];
      if (next !== undefined) {
        const movesLeft = ctx.state.rules.washMoves;
        ctx.state.pieces.washTub = { item: next, movesLeft };
        ctx.events.push({ type: 'basketToTub', itemId: next.id, movesLeft });
      }
    }
  },
};
