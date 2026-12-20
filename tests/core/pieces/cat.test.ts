import { deserialize, Game, LevelError, loadLevel, serialize, solveLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import catJson from '../../../levels/pieces/cat.json';
import { rules } from '../fixtures';

// Sleeping cat (FEATURES 5.2, PLAN 7.1).

type RawItem = Record<string, unknown>;

function plain(id: string, colour: string, x: number, layer = 0): RawItem {
  return { id, kind: 'cap', colour, x, y: 0, w: 2, h: 2, layer };
}

/** Red and blue lines of 1 peg, then a green line of 2; the cat lies on g1 and g2. */
function small(change?: (raw: Record<string, unknown>) => void): Record<string, unknown> {
  const raw: Record<string, unknown> = {
    version: 1,
    id: 'cat',
    difficulty: 'normal',
    colours: ['red', 'blue', 'green'],
    board: { width: 30, height: 10 },
    activeLines: 2,
    basketSlots: 5,
    lines: [
      { colour: 'red', pegs: 1 },
      { colour: 'blue', pegs: 1 },
      { colour: 'green', pegs: 2 },
    ],
    items: [
      plain('r1', 'red', 0),
      plain('b1', 'blue', 3),
      plain('g1', 'green', 10),
      plain('g2', 'green', 13),
    ],
    cats: [{ x: 9, y: 0, w: 7, h: 3 }],
  };
  change?.(raw);
  return raw;
}

describe('sleeping cat', () => {
  it('blocks the items it lies on: a tap on them wobbles', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    expect(game.state.pieces.cats).toEqual([{ x: 9, y: 0, w: 7, h: 3 }]);
    expect(game.tappableIds().sort()).toEqual(['b1', 'r1']);
    expect(game.tap('g1')).toEqual([{ type: 'itemBlocked', itemId: 'g1' }]);
    expect(game.state.pile).toHaveLength(4);
  });

  it('wakes and leaves after the level’s catLines lines have dried', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    const first = game.tap('r1');
    expect(first.map((event) => event.type)).toEqual(['itemMoved', 'lineDried', 'lineArrived']);
    expect(game.state.pieces.cats).toHaveLength(1);
    const second = game.tap('b1');
    expect(second.map((event) => event.type)).toEqual(['itemMoved', 'lineDried', 'catWoke']);
    expect(second).toContainEqual({ type: 'catWoke', cat: 0 });
    expect(game.state.pieces.cats).toEqual([]);
    expect(game.tappableIds().sort()).toEqual(['g1', 'g2']);
    game.tap('g1');
    game.tap('g2');
    expect(game.state.status).toBe('won');
  });

  it('follows the rule number: with catLines 1 it leaves after the first dried line', () => {
    const game = Game.start(loadLevel(small()), 1, { ...rules, catLines: 1 });
    expect(game.tap('r1')).toContainEqual({ type: 'catWoke', cat: 0 });
  });

  it('can’t be called back by an undo: the move that woke it dried a line', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('r1');
    game.tap('b1');
    expect(game.canUndo()).toBe(false);
  });

  it('comes back with an undo of a move made while it slept', () => {
    const raw = small((r) => {
      (r.lines as unknown[]).splice(0, 2, { colour: 'red', pegs: 2 }, { colour: 'blue', pegs: 1 });
      (r.items as RawItem[]).push(plain('r2', 'red', 6));
    });
    const game = Game.start(loadLevel(raw), 1, rules);
    game.tap('r1');
    game.undo();
    expect(game.state.pieces.cats).toHaveLength(1);
    expect(game.state.pile.map((item) => item.id)).toContain('r1');
  });

  it('leaves the level stuck when nothing else can be tapped and no line can dry', () => {
    // The red line needs both red items, but r2 lies under the cat.
    const raw = small((r) => {
      r.lines = [
        { colour: 'red', pegs: 2 },
        { colour: 'green', pegs: 2 },
      ];
      r.colours = ['red', 'green'];
      r.items = [
        plain('r1', 'red', 0),
        plain('r2', 'red', 10),
        plain('g1', 'green', 13),
        plain('g2', 'green', 3),
      ];
    });
    const game = Game.start(loadLevel(raw), 1, rules);
    game.tap('r1');
    game.tap('g2');
    expect(game.state.status).toBe('lost');
    expect(game.state.lossReason).toBe('stuck');
  });

  it('survives a save and resume while it sleeps', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('r1');
    const resumed = deserialize(serialize(game));
    expect(resumed.state.pieces.cats).toEqual(game.state.pieces.cats);
    expect(resumed.tappableIds()).toEqual(game.tappableIds());
  });

  it('is checked when the level loads', () => {
    const bad = (change: (raw: Record<string, unknown>) => void, message: string): void => {
      expect(() => loadLevel(small(change))).toThrow(LevelError);
      expect(() => loadLevel(small(change))).toThrow(message);
    };
    bad((r) => {
      r.cats = [{ x: 25, y: 0, w: 7, h: 3 }];
    }, 'level.cats[0] does not fit inside the board');
    bad((r) => {
      r.cats = [{ x: 20, y: 5, w: 3, h: 3 }];
    }, 'level.cats[0] lies on no item');
    bad((r) => {
      r.cats = [{ x: 0, y: 0, w: 30, h: 3 }];
    }, 'nothing can be tapped at the start of the level');
    bad((r) => {
      r.cats = [];
    }, 'level.cats');
  });
});

describe('the cat piece level', () => {
  it('introduces the cat, and the solver wins it', () => {
    const level = loadLevel(catJson);
    expect(level.intro).toBe('cat');
    expect(level.cats?.length).toBeGreaterThan(0);
    const result = solveLevel(level, rules);
    expect(result.status).toBe('solvable');
  });
});
