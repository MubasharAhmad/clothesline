import { deserialize, Game, LevelError, loadLevel, serialize, solveLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import rackJson from '../../../levels/pieces/rack.json';
import { rules } from '../fixtures';

// Clothes rack (FEATURES 5.2, PLAN 7.3).

type RawItem = Record<string, unknown>;

function plain(id: string, colour: string, x: number, layer = 0): RawItem {
  return { id, kind: 'cap', colour, x, y: 0, w: 2, h: 2, layer };
}

function onRack(id: string, colour: string, order: number): RawItem {
  return { ...plain(id, colour, 0), special: { piece: 'rack', params: { order } } };
}

/** Red and blue lines of 2; the rack holds b1 (bottom) then r2. */
function small(change?: (raw: Record<string, unknown>) => void): Record<string, unknown> {
  const raw: Record<string, unknown> = {
    version: 1,
    id: 'rack',
    difficulty: 'normal',
    colours: ['red', 'blue'],
    board: { width: 30, height: 10 },
    activeLines: 2,
    basketSlots: 5,
    lines: [
      { colour: 'red', pegs: 2 },
      { colour: 'blue', pegs: 2 },
    ],
    items: [
      plain('r1', 'red', 3),
      plain('b2', 'blue', 6),
      onRack('r2', 'red', 1),
      onRack('b1', 'blue', 0),
    ],
  };
  change?.(raw);
  return raw;
}

describe('clothes rack', () => {
  it('takes its items off the pile at the start, bottom first', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    expect(game.state.pile.map((item) => item.id)).toEqual(['r1', 'b2']);
    expect(game.state.pieces.rack.map((item) => item.id)).toEqual(['b1', 'r2']);
  });

  it('lets only the bottom item be taken', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    expect(game.tappableIds()).toContain('b1');
    expect(game.tappableIds()).not.toContain('r2');
    expect(game.tap('r2')).toEqual([]);
    expect(game.tap('b1')).toEqual([
      { type: 'itemMoved', itemId: 'b1', lineId: 'line-1', slot: 1 },
    ]);
    expect(game.tappableIds()).toContain('r2');
  });

  it('must be emptied to win, and its items play as basic items once off it', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    for (const id of ['b1', 'r1', 'r2', 'b2']) game.tap(id);
    expect(game.state.status).toBe('won');
  });

  it('keeps the level going while the rack still holds an item, with the pile empty', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('r1');
    game.tap('b2');
    expect(game.state.pile).toEqual([]);
    expect(game.state.status).toBe('playing');
  });

  it('puts the item back with an undo, and survives a save and resume', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('b1');
    const resumed = deserialize(serialize(game));
    expect(resumed.state.pieces.rack.map((item) => item.id)).toEqual(['r2']);
    game.undo();
    expect(game.state.pieces.rack.map((item) => item.id)).toEqual(['b1', 'r2']);
  });

  it('is checked when the level loads', () => {
    const bad = (change: (raw: Record<string, unknown>) => void, message: string): void => {
      expect(() => loadLevel(small(change))).toThrow(LevelError);
      expect(() => loadLevel(small(change))).toThrow(message);
    };
    bad((r) => {
      (r.items as RawItem[])[2] = onRack('r2', 'red', 2);
    }, 'rack items need the orders 0 to 1, once each');
    bad((r) => {
      (r.items as RawItem[])[2] = onRack('r2', 'red', -1);
    }, 'special.params.order must be a whole number');
    bad((r) => {
      (r.items as RawItem[]).splice(2, 1);
      (r.items as RawItem[]).push(plain('r2', 'red', 9));
    }, 'the rack holds 1 items; a rack holds 2 to 6');
    bad((r) => {
      (r.items as RawItem[])[3] = { ...onRack('b1', 'blue', 0), faceDown: true };
    }, "is on the rack, so it can't be face-down");
  });
});

describe('the rack piece level', () => {
  it('introduces the rack, and the solver wins it', () => {
    const level = loadLevel(rackJson);
    expect(level.intro).toBe('rack');
    expect(solveLevel(level, rules).status).toBe('solvable');
  });
});
