// The game controller: holds the state, runs commands and tells listeners what happened.
// It never waits for animations; views listen to events and catch up in their own time.

import { tappableItems } from './board';
import { TapItemCommand } from './commands';
import type { GameEvent } from './events';
import { nextLinesPreview } from './lines';
import { tapBlocked, tappableHeld } from './pieces/index';
import { createGameState } from './state';
import type { Colour, GameRules, GameState, LevelData } from './types';

/** Called once for every event, in order. */
export type GameListener = (event: GameEvent) => void;

/**
 * Takes a state from before a move and keeps what an undo must not take back: the basket size
 * (a continue may have grown it), the basket peak (for stars), continues, undos and play time.
 */
function restore(before: GameState, current: GameState): GameState {
  before.basket.slots = current.basket.slots;
  before.stats = {
    moves: before.stats.moves,
    basketPeak: Math.max(before.stats.basketPeak, current.stats.basketPeak),
    continuesUsed: current.stats.continuesUsed,
    undosUsed: current.stats.undosUsed,
    elapsedMs: current.stats.elapsedMs,
  };
  return before;
}

export class Game {
  private current: GameState;
  /** Moves that can still be undone, newest last. Cleared when a move dries a line. */
  private readonly history: TapItemCommand[];
  private readonly listeners = new Set<GameListener>();

  constructor(state: GameState, history: TapItemCommand[] = []) {
    this.current = state;
    this.history = [...history];
  }

  /** A new game at the start of a level. */
  static start(level: LevelData, seed: number, rules: GameRules): Game {
    return new Game(createGameState(level, seed, rules));
  }

  /** The current state. Read it, never change it: every change goes through a command. */
  get state(): GameState {
    return this.current;
  }

  /** The moves that can still be undone, oldest first (for saving). */
  get undoHistory(): readonly TapItemCommand[] {
    return this.history;
  }

  /** Listens to every event; returns a function that stops listening. */
  on(listener: GameListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Taps a pile item. Returns the events it caused (also sent to listeners). */
  tap(itemId: string): GameEvent[] {
    const command = new TapItemCommand(itemId);
    const result = command.execute(this.current);
    this.current = result.state;
    if (result.changed) {
      if (command.undoable) this.history.push(command);
      else this.history.length = 0; // a dried line can't be undone, nor anything before it
    }
    return this.emit(result.events);
  }

  /** True when the last move can be taken back (FEATURES 10.1). */
  canUndo(): boolean {
    return this.current.status === 'playing' && this.history.length > 0;
  }

  /** Takes back the last move. Returns the events (none if there is nothing to undo). */
  undo(): GameEvent[] {
    const command = this.history.at(-1);
    if (!this.canUndo() || command === undefined) return [];
    this.history.pop();
    const state = restore(command.undo(), this.current);
    state.stats.undosUsed += 1;
    this.current = state;
    return this.emit([{ type: 'moveUndone', itemId: command.itemId }]);
  }

  /** True after a basket loss, when a continue can take back the losing move (FEATURES 6.2). */
  canContinue(): boolean {
    return (
      this.current.status === 'lost' &&
      this.current.lossReason === 'basketFull' &&
      this.history.length > 0
    );
  }

  /** Continues after a basket loss: adds basket slots and takes back the losing move. */
  continue(): GameEvent[] {
    const command = this.history.at(-1);
    if (!this.canContinue() || command === undefined) return [];
    this.history.pop();
    const state = restore(command.undo(), this.current);
    state.basket.slots += state.rules.continueExtraSlots;
    state.stats.continuesUsed += 1;
    this.current = state;
    return this.emit([{ type: 'continued', basketSlots: state.basket.slots }]);
  }

  /** Adds play time reported by the game layer, while the level is being played. */
  addTime(ms: number): void {
    if (this.current.status === 'playing' && ms > 0) this.current.stats.elapsedMs += ms;
  }

  /** Ids of the items that can be tapped now: uncovered pile items no piece blocks, then held items that are ready. */
  tappableIds(): string[] {
    return [
      ...tappableItems(this.current).filter((item) => !tapBlocked(item, this.current)),
      ...tappableHeld(this.current),
    ].map((item) => item.id);
  }

  /** Colours of the next queued lines, next first. */
  nextLines(count: number): Colour[] {
    return nextLinesPreview(this.current.lines, count);
  }

  private emit(events: GameEvent[]): GameEvent[] {
    for (const event of events) {
      for (const listener of this.listeners) listener(event);
    }
    return events;
  }
}
