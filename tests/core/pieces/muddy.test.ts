import {
  deserialize,
  Game,
  type GameEvent,
  isMuddy,
  loadLevel,
  serialize,
  solveLevel,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import muddyJson from '../../../levels/pieces/muddy.json';
import { rules } from '../fixtures';

// Muddy item and wash tub (FEATURES 5.2, PLAN 6.6).

type RawItem = Record<string, unknown>;

function plain(id: string, colour: string, x: number, y: number, layer = 0): RawItem {
  return { id, kind: 'tshirt', colour, x, y, w: 2, h: 2, layer };
}
function muddy(id: string, colour: string, x: number, y: number): RawItem {
  return { ...plain(id, colour, x, y), special: { piece: 'muddy' } };
}

/** Red line of 3, blue line of 3. Two muddy reds, a muddy blue, and plain items around them. */
function small(): Record<string, unknown> {
  return {
    version: 1,
    id: 'mud',
    difficulty: 'normal',
    colours: ['red', 'blue'],
    board: { width: 20, height: 20 },
    activeLines: 2,
    basketSlots: 5,
    lines: [
      { colour: 'red', pegs: 3 },
      { colour: 'blue', pegs: 3 },
    ],
    items: [
      muddy('m1', 'red', 0, 0),
      muddy('m2', 'red', 3, 0),
      muddy('m3', 'blue', 6, 0),
      plain('r1', 'red', 9, 0),
      plain('b1', 'blue', 12, 0),
      plain('b2', 'blue', 15, 0),
    ],
  };
}

const types = (events: GameEvent[]): string[] => events.map((event) => event.type);

describe('muddy item and wash tub', () => {
  it('sends a muddy item to the empty tub, not to its line', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    expect(game.tap('m1')).toEqual([{ type: 'itemToTub', itemId: 'm1', movesLeft: 3 }]);
    expect(game.state.pieces.washTub?.item.id).toBe('m1');
    expect(game.state.lines.active[0]?.filled).toEqual([]);
    expect(game.state.stats.moves).toBe(1);
  });

  it('sends a muddy item to the basket when the tub is busy, and it stays there', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('m1');
    const events = game.tap('m2');
    expect(events[0]).toMatchObject({ type: 'itemToBasket', itemId: 'm2' });
    expect(game.state.basket.items.map((item) => item.id)).toEqual(['m2']);
  });

  it('washes clean after 3 other moves, then the item can be tapped out of the tub', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('m1');
    expect(game.tappableIds()).not.toContain('m1');
    expect(game.tap('m1')).toEqual([]); // still washing: nothing happens
    expect(types(game.tap('r1'))).toEqual(['itemMoved', 'itemWashing']);
    expect(types(game.tap('b1'))).toEqual(['itemMoved', 'itemWashing']);
    const third = game.tap('b2');
    expect(third.slice(-2)).toEqual([
      { type: 'itemWashing', itemId: 'm1', movesLeft: 0 },
      { type: 'itemCleaned', itemId: 'm1' },
    ]);
    expect(game.tappableIds()).toContain('m1');
    const tub = game.state.pieces.washTub;
    expect(tub?.movesLeft).toBe(0);
    expect(tub && isMuddy(tub.item)).toBe(false);
    const out = game.tap('m1');
    expect(out[0]).toMatchObject({ type: 'itemMoved', itemId: 'm1', slot: 0 });
    expect(game.state.pieces.washTub).toBeNull();
  });

  it('moves the oldest muddy basket item into the tub when it empties', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('m1');
    game.tap('m2'); // basket (washing count 1 for m1)
    game.tap('m3'); // basket (2)
    game.tap('r1'); // line (3): m1 clean
    const out = game.tap('m1');
    expect(out).toContainEqual({ type: 'basketToTub', itemId: 'm2', movesLeft: 3 });
    expect(game.state.pieces.washTub?.item.id).toBe('m2');
    expect(game.state.basket.items.map((item) => item.id)).toEqual(['m3']);
  });

  it('never lets a muddy basket item jump onto a line', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('m1');
    game.tap('m3'); // muddy blue in the basket, blue line empty
    game.tap('b1');
    expect(game.state.basket.items.map((item) => item.id)).toEqual(['m3']);
    expect(game.state.lines.active[1]?.filled.map((item) => item.id)).toEqual(['b1']);
  });

  it('is stuck when the pile is empty and the tub item is still washing', () => {
    const level = loadLevel({
      ...small(),
      lines: [
        { colour: 'red', pegs: 1 },
        { colour: 'blue', pegs: 1 },
      ],
      items: [muddy('m1', 'red', 0, 0), plain('b1', 'blue', 3, 0)],
    });
    const game = Game.start(level, 1, rules);
    game.tap('m1');
    game.tap('b1');
    expect(game.state.status).toBe('lost');
    expect(game.state.lossReason).toBe('stuck');
  });

  it('wins only once the tub is empty', () => {
    const level = loadLevel({
      ...small(),
      lines: [
        { colour: 'red', pegs: 1 },
        { colour: 'blue', pegs: 3 },
      ],
      items: [
        muddy('m1', 'red', 0, 0),
        plain('b1', 'blue', 3, 0),
        plain('b2', 'blue', 6, 0),
        plain('b3', 'blue', 9, 0),
      ],
    });
    const game = Game.start(level, 1, rules);
    for (const id of ['m1', 'b1', 'b2', 'b3']) game.tap(id);
    expect(game.state.status).toBe('playing');
    expect(game.tappableIds()).toEqual(['m1']);
    expect(types(game.tap('m1'))).toContain('levelWon');
  });

  it('undo puts back the mud, the tub and the count', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('m1');
    game.tap('m2');
    game.tap('m3');
    game.tap('r1'); // m1 clean
    game.undo();
    expect(game.state.pieces.washTub).toMatchObject({ movesLeft: 1 });
    const tub = game.state.pieces.washTub;
    expect(tub && isMuddy(tub.item)).toBe(true);
    game.undo();
    game.undo();
    game.undo();
    expect(game.state.pieces.washTub).toBeNull();
    expect(game.state.pile.find((item) => item.id === 'm1') && true).toBe(true);
  });

  it('saves and resumes with an item washing', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('m1');
    game.tap('r1');
    const resumed = deserialize(serialize(game));
    expect(resumed.state.pieces.washTub).toEqual(game.state.pieces.washTub);
    resumed.tap('b1');
    resumed.tap('b2');
    expect(resumed.tappableIds()).toContain('m1');
  });

  it('solves the piece level', () => {
    const level = loadLevel(muddyJson);
    expect(level.intro).toBe('muddy');
    expect(solveLevel(level, rules).status).toBe('solvable');
  });
});
