import { TapItemCommand } from '@core/commands';
import { createGameState } from '@core/state';
import type { GameState } from '@core/types';
import { describe, expect, it } from 'vitest';
import { level, rules } from './fixtures';

/** Taps items in order, returning the final state and every event. */
function play(
  state: GameState,
  ids: string[],
): { state: GameState; events: unknown[]; commands: TapItemCommand[] } {
  const events: unknown[] = [];
  const commands: TapItemCommand[] = [];
  let current = state;
  for (const id of ids) {
    const command = new TapItemCommand(id);
    const result = command.execute(current);
    expect(result.changed, `tap ${id}`).toBe(true);
    current = result.state;
    events.push(...result.events);
    commands.push(command);
  }
  return { state: current, events, commands };
}

const start = (
  name: 'basic' | 'queue',
  change?: (raw: Record<string, unknown>) => void,
): GameState => createGameState(level(name, change), 1, rules);

describe('TapItemCommand: to a line', () => {
  it('hangs an uncovered item on its line and leaves the old state untouched', () => {
    const before = start('basic');
    const result = new TapItemCommand('r3').execute(before);
    expect(result.changed).toBe(true);
    expect(result.events).toEqual([{ type: 'itemMoved', itemId: 'r3', lineId: 'line-0', slot: 0 }]);
    expect(result.state.lines.active[0]?.filled.map((item) => item.id)).toEqual(['r3']);
    expect(result.state.pile.some((item) => item.id === 'r3')).toBe(false);
    expect(result.state.stats.moves).toBe(1);
    expect(before.pile.some((item) => item.id === 'r3')).toBe(true);
    expect(before.stats.moves).toBe(0);
  });

  it('dries a full line and leaves the slot empty when the queue is empty', () => {
    const { state, events, commands } = play(start('basic'), ['r3', 'b3', 'b2', 'b1']);
    expect(events.slice(-2)).toEqual([
      { type: 'itemMoved', itemId: 'b1', lineId: 'line-1', slot: 1 },
      { type: 'lineDried', lineId: 'line-1', slot: 1 },
    ]);
    expect(state.lines.active[1]).toBeNull();
    expect(commands.at(-1)?.undoable).toBe(false);
    expect(commands[0]?.undoable).toBe(true);
  });
});

describe('TapItemCommand: to the basket', () => {
  it('puts an item with no line in the basket and tracks the peak', () => {
    const result = new TapItemCommand('g1').execute(start('queue'));
    expect(result.events).toEqual([{ type: 'itemToBasket', itemId: 'g1', basketSlot: 0 }]);
    expect(result.state.basket.items.map((item) => item.id)).toEqual(['g1']);
    expect(result.state.stats.basketPeak).toBe(1);
  });

  it('warns when one basket slot is left', () => {
    const { events } = play(
      start('queue', (raw) => (raw.basketSlots = 2)),
      ['g1'],
    );
    expect(events).toContainEqual({ type: 'basketWarning', used: 1, slots: 2 });
  });

  it('does nothing when no line fits and the basket is full (FEATURES 4.4 step 3)', () => {
    const { state } = play(
      start('queue', (raw) => (raw.basketSlots = 1)),
      ['g1'],
    );
    const result = new TapItemCommand('g2').execute(state);
    expect(result).toEqual({ state, events: [], changed: false });
  });
});

describe('TapItemCommand: no effect', () => {
  it('wobbles a covered item without changing anything', () => {
    const state = start('basic');
    expect(new TapItemCommand('r1').execute(state)).toEqual({
      state,
      events: [{ type: 'itemBlocked', itemId: 'r1' }],
      changed: false,
    });
  });

  it('ignores an id that is not on the pile, and any tap once the level has ended', () => {
    const state = start('basic');
    expect(new TapItemCommand('nope').execute(state).changed).toBe(false);
    expect(new TapItemCommand('r3').execute({ ...state, status: 'won' }).changed).toBe(false);
  });
});

describe('TapItemCommand: reveals and line arrivals', () => {
  it('reveals face-down items that the move uncovers', () => {
    const { events } = play(start('queue'), ['g1', 'r1']);
    expect(events.at(-1)).toEqual({ type: 'itemRevealed', itemId: 'r2', colour: 'red' });
  });

  it('slides in the next line and auto-moves matching basket items, oldest first', () => {
    const { state, events } = play(start('queue'), ['g1', 'g2', 'r1', 'b1', 'r2', 'r3']);
    expect(events.slice(-4)).toEqual([
      { type: 'lineDried', lineId: 'line-0', slot: 0 },
      { type: 'lineArrived', lineId: 'line-2', slot: 0 },
      { type: 'basketAutoMove', itemId: 'g1', lineId: 'line-2', slot: 0 },
      { type: 'basketAutoMove', itemId: 'g2', lineId: 'line-2', slot: 0 },
    ]);
    expect(state.basket.items).toEqual([]);
    expect(state.lines.queue.map((line) => line.id)).toEqual(['line-3']);
  });

  it('keeps drying when auto-moved items fill the arriving line', () => {
    const shortGreen = start('queue', (raw) => {
      (raw.lines as { pegs: number }[])[2] = { colour: 'green', pegs: 2 } as never;
      raw.items = (raw.items as { id: string }[]).filter((item) => item.id !== 'g3');
    });
    const { state, events } = play(shortGreen, ['g1', 'g2', 'r1', 'b1', 'r2', 'r3']);
    expect(events.slice(-6)).toEqual([
      { type: 'lineDried', lineId: 'line-0', slot: 0 },
      { type: 'lineArrived', lineId: 'line-2', slot: 0 },
      { type: 'basketAutoMove', itemId: 'g1', lineId: 'line-2', slot: 0 },
      { type: 'basketAutoMove', itemId: 'g2', lineId: 'line-2', slot: 0 },
      { type: 'lineDried', lineId: 'line-2', slot: 0 },
      { type: 'lineArrived', lineId: 'line-3', slot: 0 },
    ]);
    expect(state.lines.active[0]?.id).toBe('line-3');
  });
});

describe('TapItemCommand: undo data', () => {
  it('keeps the state from before the move', () => {
    const before = start('basic');
    const command = new TapItemCommand('r3');
    expect(command.undoable).toBe(false);
    expect(command.stateBefore).toBeNull();
    expect(() => command.undo()).toThrow("tap on r3 has not run, so it can't be undone");
    command.execute(before);
    expect(command.undoable).toBe(true);
    expect(command.undo()).toEqual(before);
    expect(command.undo()).not.toBe(before);
  });

  it('can be rebuilt with its saved state', () => {
    const before = start('basic');
    const command = new TapItemCommand('r3', before);
    expect(command.undoable).toBe(true);
    expect(command.stateBefore).toBe(before);
  });
});
