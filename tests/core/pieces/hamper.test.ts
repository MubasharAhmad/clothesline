import {
  deserialize,
  Game,
  LevelError,
  loadLevel,
  Random,
  serialize,
  solveLevel,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import hamperJson from '../../../levels/pieces/hamper.json';
import { rules } from '../fixtures';

// Mystery hamper (FEATURES 5.2, PLAN 7.7).

type RawItem = Record<string, unknown>;

function plain(id: string, colour: string, x: number, layer = 0): RawItem {
  return { id, kind: 'cap', colour, x, y: 0, w: 2, h: 2, layer };
}

function inHamper(id: string, colour: string): RawItem {
  return { ...plain(id, colour, 0), special: { piece: 'hamper' } };
}

/** Red and blue lines of 2 each; the hamper holds r2, b2 and the pile r1, b1. */
function small(change?: (raw: Record<string, unknown>) => void): Record<string, unknown> {
  const raw: Record<string, unknown> = {
    version: 1,
    id: 'hamper',
    difficulty: 'normal',
    colours: ['red', 'blue'],
    board: { width: 30, height: 10 },
    activeLines: 2,
    basketSlots: 5,
    lines: [
      { colour: 'red', pegs: 2 },
      { colour: 'blue', pegs: 1 },
      { colour: 'blue', pegs: 1 },
    ],
    items: [
      plain('r1', 'red', 3),
      plain('b1', 'blue', 6),
      inHamper('r2', 'red'),
      inHamper('b2', 'blue'),
    ],
    hamper: { x: 20, y: 0, w: 5, h: 5, seed: 7 },
  };
  change?.(raw);
  return raw;
}

const dropOrder = new Random(7).shuffle([{ id: 'r2' }, { id: 'b2' }]).map((item) => item.id);

describe('mystery hamper', () => {
  it('takes its items off the pile at the start, in the order its seed shuffles them', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    expect(game.state.pile.map((item) => item.id)).toEqual(['r1', 'b1']);
    expect(game.state.pieces.hamper?.left.map((item) => item.id)).toEqual(dropOrder);
    expect(game.state.pieces.hamper?.out).toEqual([]);
  });

  it('gives the same order whatever seed the game itself starts with', () => {
    const a = Game.start(loadLevel(small()), 1, rules);
    const b = Game.start(loadLevel(small()), 99, rules);
    expect(a.state.pieces.hamper?.left).toEqual(b.state.pieces.hamper?.left);
  });

  it('drops one item each time a line dries, and only the newest can be tapped', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    expect(game.tappableIds()).toEqual(['r1', 'b1']);
    const events = game.tap('b1');
    expect(events).toContainEqual({ type: 'hamperDropped', itemId: dropOrder[0], left: 1 });
    expect(game.tappableIds()).toContain(dropOrder[0]);
    expect(game.state.pieces.hamper?.out.map((item) => item.id)).toEqual([dropOrder[0]]);
  });

  it('covers an older dropped item with a newer one', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('b1');
    game.tap('r1');
    // One more line must dry for the second drop: fill whichever line takes the dropped item.
    const first = dropOrder[0] ?? '';
    if (first === 'b2') {
      game.tap('b2');
      expect(game.state.pieces.hamper?.out.map((item) => item.id)).toEqual(['r2']);
    } else {
      expect(game.tappableIds()).toEqual(['r2']);
    }
  });

  it('must be empty to win, and survives a save and resume (a drop comes with a dried line, so no undo)', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('b1');
    const resumed = deserialize(serialize(game));
    expect(resumed.state.pieces.hamper).toEqual(game.state.pieces.hamper);
    expect(game.undo()).toEqual([]);
    for (let guard = 0; guard < 10 && game.state.status === 'playing'; guard++) {
      const next = game.tappableIds()[0];
      if (next === undefined) break;
      game.tap(next);
    }
    expect(game.state.status).toBe('won');
  });

  it('loses the level when nothing can be tapped while the hamper waits for a line to dry', () => {
    const game = Game.start(
      loadLevel(
        small((r) => {
          r.lines = [
            { colour: 'red', pegs: 2 },
            { colour: 'blue', pegs: 1 },
          ];
          r.items = [plain('r1', 'red', 3), inHamper('r2', 'red'), inHamper('b1', 'blue')];
        }),
      ),
      1,
      rules,
    );
    game.tap('r1');
    expect(game.state.status).toBe('lost');
  });

  it('is checked when the level loads', () => {
    const bad = (change: (raw: Record<string, unknown>) => void, message: string): void => {
      expect(() => loadLevel(small(change))).toThrow(LevelError);
      expect(() => loadLevel(small(change))).toThrow(message);
    };
    bad((r) => {
      delete r.hamper;
    }, "level.hamper must give the hamper's place and seed");
    bad((r) => {
      r.hamper = { x: 2, y: 0, w: 5, h: 5, seed: 7 };
    }, 'level.hamper lies over item "r1"');
    bad((r) => {
      r.hamper = { x: 28, y: 0, w: 5, h: 5, seed: 7 };
    }, 'level.hamper does not fit inside the board');
    bad((r) => {
      (r.items as RawItem[])[3] = { ...inHamper('b2', 'blue'), faceDown: true };
    }, "is in the hamper, so it can't be face-down");
  });
});

describe('the hamper piece level', () => {
  it('introduces the hamper, and the solver wins it with its fixed drop order', () => {
    const level = loadLevel(hamperJson);
    expect(level.intro).toBe('hamper');
    const first = solveLevel(level, rules);
    expect(first.status).toBe('solvable');
    expect(solveLevel(level, rules).solution).toEqual(first.solution);
    const game = Game.start(level, 12345, rules);
    for (const id of first.solution ?? []) game.tap(id);
    expect(game.state.status).toBe('won');
  });
});
