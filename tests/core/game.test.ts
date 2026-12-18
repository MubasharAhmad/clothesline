import { Game, type GameEvent, loadLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import { level, rules } from './fixtures';

function playAll(game: Game, ids: string[]): GameEvent[] {
  const events: GameEvent[] = [];
  game.on((event) => events.push(event));
  for (const id of ids) game.tap(id);
  return events;
}

const moved = (itemId: string, lineId: string, slot: number): GameEvent => ({
  type: 'itemMoved',
  itemId,
  lineId,
  slot,
});

describe('Game: scripted wins', () => {
  it('plays the basic test level to a win', () => {
    const game = Game.start(level('basic'), 1, rules);
    const events = playAll(game, ['r3', 'b3', 'b2', 'b1', 'r1', 'r2']);
    expect(events).toEqual([
      moved('r3', 'line-0', 0),
      moved('b3', 'line-1', 1),
      moved('b2', 'line-1', 1),
      moved('b1', 'line-1', 1),
      { type: 'lineDried', lineId: 'line-1', slot: 1 },
      moved('r1', 'line-0', 0),
      moved('r2', 'line-0', 0),
      { type: 'lineDried', lineId: 'line-0', slot: 0 },
      {
        type: 'levelWon',
        stars: 3,
        stats: { moves: 6, basketPeak: 0, continuesUsed: 0, undosUsed: 0, elapsedMs: 0 },
      },
    ]);
    expect(game.state.status).toBe('won');
  });

  it('plays the queue test level to a win through the basket, reveals and the line queue', () => {
    const game = Game.start(level('queue'), 1, rules);
    const events = playAll(game, [
      'g1',
      'g2',
      'r1',
      'b1',
      'r2',
      'r3',
      'g3',
      'b2',
      'b3',
      'r4',
      'r5',
      'r6',
    ]);
    expect(events).toEqual([
      { type: 'itemToBasket', itemId: 'g1', basketSlot: 0 },
      { type: 'itemToBasket', itemId: 'g2', basketSlot: 1 },
      moved('r1', 'line-0', 0),
      { type: 'itemRevealed', itemId: 'r2', colour: 'red' },
      moved('b1', 'line-1', 1),
      { type: 'itemRevealed', itemId: 'b2', colour: 'blue' },
      moved('r2', 'line-0', 0),
      moved('r3', 'line-0', 0),
      { type: 'lineDried', lineId: 'line-0', slot: 0 },
      { type: 'lineArrived', lineId: 'line-2', slot: 0 },
      { type: 'basketAutoMove', itemId: 'g1', lineId: 'line-2', slot: 0 },
      { type: 'basketAutoMove', itemId: 'g2', lineId: 'line-2', slot: 0 },
      moved('g3', 'line-2', 0),
      { type: 'lineDried', lineId: 'line-2', slot: 0 },
      { type: 'lineArrived', lineId: 'line-3', slot: 0 },
      moved('b2', 'line-1', 1),
      moved('b3', 'line-1', 1),
      { type: 'lineDried', lineId: 'line-1', slot: 1 },
      moved('r4', 'line-3', 0),
      moved('r5', 'line-3', 0),
      moved('r6', 'line-3', 0),
      { type: 'lineDried', lineId: 'line-3', slot: 0 },
      {
        type: 'levelWon',
        stars: 3,
        stats: { moves: 12, basketPeak: 2, continuesUsed: 0, undosUsed: 0, elapsedMs: 0 },
      },
    ]);
  });
});

describe('Game: scripted losses', () => {
  it('loses when the basket fills up', () => {
    const game = Game.start(
      level('queue', (raw) => (raw.basketSlots = 3)),
      1,
      rules,
    );
    const events = playAll(game, ['g1', 'g2', 'g3']);
    expect(events).toEqual([
      { type: 'itemToBasket', itemId: 'g1', basketSlot: 0 },
      { type: 'itemToBasket', itemId: 'g2', basketSlot: 1 },
      { type: 'basketWarning', used: 2, slots: 3 },
      { type: 'itemToBasket', itemId: 'g3', basketSlot: 2 },
      { type: 'levelLost', reason: 'basketFull' },
    ]);
    expect(game.state).toMatchObject({ status: 'lost', lossReason: 'basketFull' });
    expect(game.tap('r3')).toEqual([]);
  });

  it('loses as stuck when the pile is empty but a line can never fill', () => {
    const stuck = loadLevel({
      version: 1,
      id: 'test-stuck',
      difficulty: 'normal',
      colours: ['red'],
      board: { width: 8, height: 2 },
      activeLines: 2,
      basketSlots: 5,
      lines: [
        { colour: 'red', pegs: 3 },
        { colour: 'red', pegs: 3 },
      ],
      items: [
        { id: 'r1', kind: 'tshirt', colour: 'red', x: 0, y: 0, w: 2, h: 2, layer: 0 },
        { id: 'r2', kind: 'tshirt', colour: 'red', x: 2, y: 0, w: 2, h: 2, layer: 0 },
        { id: 'pairA', kind: 'sock', colour: 'red', x: 4, y: 0, w: 2, h: 2, layer: 0, pegs: 2 },
        { id: 'pairB', kind: 'sock', colour: 'red', x: 6, y: 0, w: 2, h: 2, layer: 0, pegs: 2 },
      ],
    });
    const game = Game.start(stuck, 1, rules);
    const events = playAll(game, ['r1', 'r2', 'pairA', 'pairB']);
    expect(events.slice(-2)).toEqual([
      { type: 'itemToBasket', itemId: 'pairB', basketSlot: 0 },
      { type: 'levelLost', reason: 'stuck' },
    ]);
    expect(game.state.lossReason).toBe('stuck');
  });
});

describe('Game: queries and listeners', () => {
  it('lists tappable items and the next line colours', () => {
    const game = Game.start(level('queue'), 1, rules);
    expect(game.tappableIds().sort()).toEqual(['b3', 'g1', 'g2', 'g3', 'r3', 'r4', 'r5', 'r6']);
    expect(game.nextLines(2)).toEqual(['green', 'red']);
  });

  it('stops calling a listener after it unsubscribes', () => {
    const game = Game.start(level('basic'), 1, rules);
    const seen: GameEvent[] = [];
    const stop = game.on((event) => seen.push(event));
    game.tap('r3');
    stop();
    game.tap('b3');
    expect(seen).toHaveLength(1);
  });

  it('returns the events of a blocked tap and changes nothing', () => {
    const game = Game.start(level('basic'), 1, rules);
    const before = game.state;
    expect(game.tap('r1')).toEqual([{ type: 'itemBlocked', itemId: 'r1' }]);
    expect(game.state).toBe(before);
  });
});
