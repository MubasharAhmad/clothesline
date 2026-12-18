// Move commands. A command works on a copy of the state, returns the new state and
// the events it caused, and keeps the state from before so it can undo itself.

import { addToBasket, autoMoveToLine, isBasketFull, isBasketWarning } from './basket';
import { isCovered, revealUncovered, takeFromPile } from './board';
import type { GameEvent } from './events';
import { dryLine, findLineFor, hangItem, isFull, lineAt } from './lines';
import { settleEnd } from './rules';
import { cloneState } from './state';
import type { GameState } from './types';

/** What a command did. `changed` is false when the action had no effect (for example a covered item). */
export interface MoveResult {
  state: GameState;
  events: GameEvent[];
  changed: boolean;
}

/** Dries the line in a slot while it is full, sliding in queued lines and auto-moving basket items. */
function settleLine(state: GameState, slot: number, events: GameEvent[]): boolean {
  let line = lineAt(state.lines, slot);
  let dried = false;
  while (isFull(line)) {
    const result = dryLine(state.lines, slot);
    dried = true;
    events.push({ type: 'lineDried', lineId: result.dried.id, slot });
    if (result.arrived === null) break;
    line = result.arrived;
    events.push({ type: 'lineArrived', lineId: line.id, slot });
    for (const moved of autoMoveToLine(state.basket, line)) {
      events.push({ type: 'basketAutoMove', itemId: moved.id, lineId: line.id, slot });
    }
  }
  return dried;
}

/** Tapping a pile item (FEATURES 4.4): to a line of its colour if one has room, else to the basket. */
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
    const target = current.pile.find((item) => item.id === this.itemId);
    if (target === undefined) return unchanged();
    if (isCovered(target, current.pile))
      return unchanged([{ type: 'itemBlocked', itemId: this.itemId }]);

    const state = cloneState(current);
    const events: GameEvent[] = [];
    const lineSlot = findLineFor(state.lines, target);
    if (lineSlot === -1 && isBasketFull(state.basket)) return unchanged();

    const item = takeFromPile(state.pile, this.itemId);
    /* v8 ignore next -- the item was found on this pile a moment ago */
    if (item === undefined) return unchanged();
    state.stats.moves += 1;
    if (lineSlot !== -1) {
      const line = hangItem(state.lines, lineSlot, item);
      events.push({ type: 'itemMoved', itemId: item.id, lineId: line.id, slot: lineSlot });
    } else {
      const basketSlot = addToBasket(state.basket, item);
      events.push({ type: 'itemToBasket', itemId: item.id, basketSlot });
      state.stats.basketPeak = Math.max(state.stats.basketPeak, state.basket.items.length);
    }
    for (const revealed of revealUncovered(state.pile)) {
      events.push({ type: 'itemRevealed', itemId: revealed.id, colour: revealed.colour });
    }
    if (lineSlot !== -1) this.driedLine = settleLine(state, lineSlot, events);
    if (lineSlot === -1 && isBasketWarning(state.basket)) {
      events.push({
        type: 'basketWarning',
        used: state.basket.items.length,
        slots: state.basket.slots,
      });
    }
    events.push(...settleEnd(state));
    this.before = cloneState(current);
    return { state, events, changed: true };
  }

  /** The state from before the move. Throws if the move has not run. */
  undo(): GameState {
    if (this.before === null)
      throw new Error(`tap on ${this.itemId} has not run, so it can't be undone`);
    return cloneState(this.before);
  }
}
