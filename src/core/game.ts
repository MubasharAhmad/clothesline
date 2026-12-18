// The game controller: holds the state, runs commands and tells listeners what happened.
// It never waits for animations; views listen to events and catch up in their own time.

import { tappableItems } from './board';
import { TapItemCommand } from './commands';
import type { GameEvent } from './events';
import { nextLinesPreview } from './lines';
import { createGameState } from './state';
import type { Colour, GameRules, GameState, LevelData } from './types';

/** Called once for every event, in order. */
export type GameListener = (event: GameEvent) => void;

export class Game {
  private current: GameState;
  private readonly listeners = new Set<GameListener>();

  constructor(state: GameState) {
    this.current = state;
  }

  /** A new game at the start of a level. */
  static start(level: LevelData, seed: number, rules: GameRules): Game {
    return new Game(createGameState(level, seed, rules));
  }

  /** The current state. Read it, never change it: every change goes through a command. */
  get state(): GameState {
    return this.current;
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
    this.emit(result.events);
    return result.events;
  }

  /** Adds play time reported by the game layer, while the level is being played. */
  addTime(ms: number): void {
    if (this.current.status === 'playing' && ms > 0) this.current.stats.elapsedMs += ms;
  }

  /** Ids of the pile items that can be tapped now. */
  tappableIds(): string[] {
    return tappableItems(this.current).map((item) => item.id);
  }

  /** Colours of the next queued lines, next first. */
  nextLines(count: number): Colour[] {
    return nextLinesPreview(this.current.lines, count);
  }

  private emit(events: readonly GameEvent[]): void {
    for (const event of events) {
      for (const listener of this.listeners) listener(event);
    }
  }
}
