import { cloneState, Game } from '@core/index';
import { describe, expect, it } from 'vitest';
import { level, rules } from './fixtures';

const pileIds = (game: Game): string[] => game.state.pile.map((item) => item.id).sort();

describe('undo', () => {
  it('takes back the last move and restores the board', () => {
    const game = Game.start(level('queue'), 1, rules);
    const start = cloneState(game.state);
    game.tap('g1');
    expect(game.canUndo()).toBe(true);
    expect(game.undo()).toEqual([{ type: 'moveUndone', itemId: 'g1' }]);
    expect(game.state.pile).toEqual(start.pile);
    expect(game.state.basket.items).toEqual([]);
    expect(game.state.stats).toMatchObject({ moves: 0, undosUsed: 1, basketPeak: 1 });
  });

  it('can take back several moves in a row, newest first', () => {
    const game = Game.start(level('queue'), 1, rules);
    game.tap('g1');
    game.tap('r1');
    game.undo();
    expect(game.state.pile.find((item) => item.id === 'r2')?.faceDown).toBe(true);
    game.undo();
    expect(pileIds(game)).toHaveLength(12);
    expect(game.canUndo()).toBe(false);
    expect(game.undo()).toEqual([]);
    expect(game.state.stats.undosUsed).toBe(2);
  });

  it('does not undo a move that dried a line, nor anything before it', () => {
    const game = Game.start(level('basic'), 1, rules);
    for (const id of ['r3', 'b3', 'b2', 'b1']) game.tap(id); // b1 dries the blue line
    expect(game.canUndo()).toBe(false);
    expect(game.undo()).toEqual([]);
    game.tap('r1');
    game.undo();
    expect(game.canUndo()).toBe(false);
    expect(game.state.lines.active[1]).toBeNull();
  });

  it('does not count blocked taps as moves to undo', () => {
    const game = Game.start(level('basic'), 1, rules);
    game.tap('r1');
    expect(game.canUndo()).toBe(false);
  });

  it('is not available after the level ends', () => {
    const game = Game.start(
      level('queue', (raw) => (raw.basketSlots = 1)),
      1,
      rules,
    );
    game.tap('g1');
    expect(game.canUndo()).toBe(false);
    expect(game.undo()).toEqual([]);
  });

  it('keeps play time and the basket peak', () => {
    const game = Game.start(level('queue'), 1, rules);
    game.tap('g1');
    game.tap('g2');
    game.addTime(500);
    game.undo();
    expect(game.state.stats).toMatchObject({ basketPeak: 2, elapsedMs: 500, moves: 1 });
  });
});

describe('continue', () => {
  const losing = (): Game => {
    const game = Game.start(
      level('queue', (raw) => (raw.basketSlots = 3)),
      1,
      rules,
    );
    for (const id of ['g1', 'g2', 'g3']) game.tap(id);
    return game;
  };

  it('adds 2 basket slots and takes back the move that filled the basket', () => {
    const game = losing();
    expect(game.canContinue()).toBe(true);
    expect(game.continue()).toEqual([{ type: 'continued', basketSlots: 5 }]);
    expect(game.state).toMatchObject({ status: 'playing', lossReason: null });
    expect(game.state.basket.items.map((item) => item.id)).toEqual(['g1', 'g2']);
    expect(pileIds(game)).toContain('g3');
    expect(game.state.stats).toMatchObject({ continuesUsed: 1, basketPeak: 3, moves: 2 });
  });

  it('lets play go on to a 1-star win', () => {
    const game = losing();
    game.continue();
    for (const id of ['r1', 'b1', 'r2', 'r3', 'g3', 'b2', 'b3', 'r4', 'r5', 'r6']) game.tap(id);
    expect(game.state.status).toBe('won');
    expect(game.state.stats.continuesUsed).toBe(1);
  });

  it('keeps the bigger basket when an earlier move is undone after a continue', () => {
    const game = losing();
    game.continue();
    game.undo();
    expect(game.state.basket.slots).toBe(5);
    expect(game.state.basket.items.map((item) => item.id)).toEqual(['g1']);
  });

  it('can be used again after a second loss, adding 2 more slots each time', () => {
    const game = Game.start(
      level('queue', (raw) => (raw.basketSlots = 1)),
      1,
      rules,
    );
    game.tap('g1');
    game.continue();
    expect(game.state.basket).toMatchObject({ slots: 3, items: [] });
    for (const id of ['g1', 'g2', 'g3']) game.tap(id);
    expect(game.state.lossReason).toBe('basketFull');
    expect(game.continue()).toEqual([{ type: 'continued', basketSlots: 5 }]);
    expect(game.state.stats.continuesUsed).toBe(2);
  });

  it('is only offered after a basket loss', () => {
    const game = Game.start(level('queue'), 1, rules);
    expect(game.canContinue()).toBe(false);
    expect(game.continue()).toEqual([]);
  });
});
