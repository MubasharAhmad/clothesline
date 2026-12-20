// Move commands. A command works on a copy of the state, returns the new state and
// the events it caused, and keeps the state from before so it can undo itself.
// Piece rules plug in through src/core/pieces (PLAN 6.1); nothing here names a piece.

import { addToBasket, autoMoveToLine, isBasketFull, isBasketWarning } from './basket';
import { takeFromPile } from './board';
import type { GameEvent } from './events';
import { dryLine, findLineFor, hangItem, isFull } from './lines';
import {
  afterMove,
  companionsOf,
  holdItem,
  lineDried,
  pieceOf,
  pileChanged,
  type PieceContext,
  pileTappable,
  takeHeld,
  tappableHeld,
  type TapRoute,
} from './pieces/index';
import { settleEnd } from './rules';
import { cloneState } from './state';
import type { GameState, Item } from './types';

/** What a command did. `changed` is false when the action had no effect (for example a covered item). */
export interface MoveResult {
  state: GameState;
  events: GameEvent[];
  changed: boolean;
}

/** Moves basket items that fit onto the line in a slot, with an event for each. */
export function autoMoveInto(ctx: PieceContext, slot: number): void {
  const line = ctx.state.lines.active[slot];
  if (line === null || line === undefined) return;
  for (const moved of autoMoveToLine(ctx.state.basket, line)) {
    ctx.events.push({ type: 'basketAutoMove', itemId: moved.id, lineId: line.id, slot });
  }
}

/**
 * Dries every full line, starting from one slot: a full line dries, level pieces react (a bird
 * on a neighbouring line flies off), then the next queued line slides in and basket items jump
 * onto it. Any slot that is full again is dried in turn. Returns true if a line dried.
 */
export function settleLines(ctx: PieceContext, start: number): boolean {
  const work = [start];
  const recheck = (slot: number): void => {
    work.push(slot);
  };
  let dried = false;
  for (let slot = work.shift(); slot !== undefined; slot = work.shift()) {
    const line = ctx.state.lines.active[slot];
    if (line === null || line === undefined || !isFull(line)) continue;
    const result = dryLine(ctx.state.lines, slot);
    dried = true;
    ctx.dried = true;
    ctx.events.push({ type: 'lineDried', lineId: result.dried.id, slot });
    lineDried(ctx, slot, recheck);
    if (result.arrived === null) continue;
    ctx.events.push({ type: 'lineArrived', lineId: result.arrived.id, slot });
    autoMoveInto(ctx, slot);
    recheck(slot);
  }
  return dried;
}

/** Where a tap sends an item: its piece decides, else a line of its colour, else the basket. */
function routeOf(item: Item, state: GameState): TapRoute {
  const special = pieceOf(item).route?.(item, state);
  if (special !== undefined) return special;
  const slot = findLineFor(state.lines, item);
  return slot === -1 ? { to: 'basket' } : { to: 'line', slot };
}

/**
 * Puts a taken item where its route says (a line, the basket or a level piece), then reacts:
 * face-down items it uncovered turn over, and full lines dry. Returns true for the basket.
 */
function place(ctx: PieceContext, item: Item, route: TapRoute, fromPile: boolean): boolean {
  const { state } = ctx;
  if (route.to === 'line') {
    const line = hangItem(state.lines, route.slot, item);
    ctx.events.push({ type: 'itemMoved', itemId: item.id, lineId: line.id, slot: route.slot });
  } else if (route.to === 'basket') {
    const basketSlot = addToBasket(state.basket, item);
    ctx.events.push({ type: 'itemToBasket', itemId: item.id, basketSlot });
    state.stats.basketPeak = Math.max(state.stats.basketPeak, state.basket.items.length);
  } else {
    holdItem(ctx, route.piece, item);
  }
  if (fromPile) pileChanged(ctx);
  if (route.to === 'line') settleLines(ctx, route.slot);
  return route.to === 'basket';
}

/** Tapping an item (FEATURES 4.4): to a line of its colour if one has room, else to the basket. */
export class TapItemCommand {
  readonly kind = 'tapItem';
  readonly itemId: string;
  private before: GameState | null;
  private driedLine = false;

  /** `before` is given only when rebuilding a command from a save. */
  constructor(itemId: string, before: GameState | null = null) {
    this.itemId = itemId;
    this.before = before;
  }

  /** The state before this move, or null if it has not run. */
  get stateBefore(): GameState | null {
    return this.before;
  }

  /** True once the move has run and no line dried during it (FEATURES 10.1: a dried line can't be undone). */
  get undoable(): boolean {
    return this.before !== null && !this.driedLine;
  }

  /** Applies the tap to a copy of the state. The state passed in is not changed. */
  execute(current: GameState): MoveResult {
    const unchanged = (events: GameEvent[] = []): MoveResult => ({
      state: current,
      events,
      changed: false,
    });
    if (current.status !== 'playing') return unchanged();
    const onPile = current.pile.find((item) => item.id === this.itemId);
    const held = tappableHeld(current).find((item) => item.id === this.itemId);
    const target = onPile ?? held;
    if (target === undefined) return unchanged();
    if (onPile !== undefined && !pileTappable(onPile, current))
      return unchanged([{ type: 'itemBlocked', itemId: this.itemId }]);

    const route = routeOf(target, current);
    if (route.to === 'basket' && isBasketFull(current.basket)) return unchanged();

    const state = cloneState(current);
    const ctx: PieceContext = { state, events: [] };
    ctx.settle = (slot) => {
      settleLines(ctx, slot);
    };
    const companions = onPile === undefined ? [] : companionsOf(onPile, current);
    const item =
      onPile !== undefined ? takeFromPile(state.pile, this.itemId) : takeHeld(state, this.itemId);
    /* v8 ignore next -- the item was found in this state a moment ago */
    if (item === undefined) return unchanged();
    state.stats.moves += 1;
    let toBasket = place(ctx, item, route, onPile !== undefined);
    // Items tied to it (a knot partner) follow, each by its own route. With the basket full the
    // partner stays behind, and the full basket ends the level.
    for (const { id } of companions) {
      const partner = state.pile.find((entry) => entry.id === id);
      if (partner === undefined) continue;
      const next = routeOf(partner, state);
      if (next.to === 'basket' && isBasketFull(state.basket)) continue;
      takeFromPile(state.pile, id);
      toBasket = place(ctx, partner, next, true) || toBasket;
    }
    afterMove(ctx, current, item.id);
    this.driedLine = ctx.dried === true;
    if (toBasket && isBasketWarning(state.basket)) {
      ctx.events.push({
        type: 'basketWarning',
        used: state.basket.items.length,
        slots: state.basket.slots,
      });
    }
    ctx.events.push(...settleEnd(state));
    this.before = cloneState(current);
    return { state, events: ctx.events, changed: true };
  }

  /** The state from before the move. Throws if the move has not run. */
  undo(): GameState {
    if (this.before === null)
      throw new Error(`tap on ${this.itemId} has not run, so it can't be undone`);
    return cloneState(this.before);
  }
}
