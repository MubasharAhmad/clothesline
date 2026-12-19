import { birdPiece, freePegs, Game, loadLevel, solveLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import birdJson from '../../../levels/pieces/bird.json';
import { rules } from '../fixtures';

// Bird on the line (FEATURES 5.2, PLAN 6.8).

type RawItem = Record<string, unknown>;

function plain(id: string, colour: string, x: number): RawItem {
  return { id, kind: 'cap', colour, x, y: 0, w: 2, h: 2, layer: 0 };
}

/** Three slots: red (1 peg), blue with a bird (3 pegs), green (1 peg). */
function small(lines?: unknown[], items?: RawItem[], activeLines = 3): Record<string, unknown> {
  return {
    version: 1,
    id: 'bird',
    difficulty: 'normal',
    colours: ['red', 'blue', 'green'],
    board: { width: 30, height: 10 },
    activeLines,
    basketSlots: 5,
    lines: lines ?? [
      { colour: 'red', pegs: 1 },
      { colour: 'blue', pegs: 3, bird: true },
      { colour: 'green', pegs: 1 },
    ],
    items: items ?? [
      plain('r1', 'red', 0),
      plain('b1', 'blue', 3),
      plain('b2', 'blue', 6),
      plain('b3', 'blue', 9),
      plain('g1', 'green', 12),
    ],
  };
}

describe('bird on the line', () => {
  it('blocks one peg: the line takes only pegs - 1 items until the bird leaves', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    const blue = game.state.lines.active[1];
    expect(blue?.bird).toBe(true);
    expect(blue && freePegs(blue)).toBe(2);
    game.tap('b1');
    game.tap('b2');
    expect(game.tap('b3')[0]).toMatchObject({ type: 'itemToBasket', itemId: 'b3' });
  });

  it('flies away when a neighbouring line dries, and basket items jump onto the freed peg', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('b1');
    game.tap('b2');
    game.tap('b3'); // basket
    const events = game.tap('r1'); // red (slot 0) dries; blue is its neighbour
    expect(events.map((event) => event.type)).toEqual([
      'itemMoved',
      'lineDried',
      'birdFlew',
      'basketAutoMove',
      'lineDried',
    ]);
    expect(events).toContainEqual({ type: 'birdFlew', lineId: 'line-1', slot: 1 });
    expect(game.state.basket.items).toEqual([]);
    game.tap('g1');
    expect(game.state.status).toBe('won');
  });

  it('stays when a line two slots away dries', () => {
    const level = loadLevel(
      small(
        [
          { colour: 'red', pegs: 1 },
          { colour: 'green', pegs: 1 },
          { colour: 'blue', pegs: 3, bird: true },
        ],
        undefined,
      ),
    );
    const game = Game.start(level, 1, rules);
    game.tap('r1'); // slot 0 dries; the bird is in slot 2
    expect(game.state.lines.active[2]?.bird).toBe(true);
    game.tap('g1'); // slot 1 dries: neighbour of slot 2
    expect(game.state.lines.active[2]?.bird).toBe(false);
  });

  it('sits on a queued line too, and arrives with it', () => {
    const level = loadLevel(
      small(
        [
          { colour: 'red', pegs: 1 },
          { colour: 'green', pegs: 1 },
          { colour: 'blue', pegs: 3, bird: true },
        ],
        undefined,
        2,
      ),
    );
    const game = Game.start(level, 1, rules);
    const events = game.tap('r1'); // slot 0 dries, blue arrives there with its bird
    expect(events).toContainEqual({ type: 'lineArrived', lineId: 'line-2', slot: 0 });
    expect(game.state.lines.active[0]?.bird).toBe(true);
    game.tap('g1'); // slot 1 dries: the bird in slot 0 flies off
    expect(game.state.lines.active[0]?.bird).toBe(false);
  });

  it('waits until the line beside it dries, however late', () => {
    const level = loadLevel(
      small(
        [
          { colour: 'blue', pegs: 3, bird: true },
          { colour: 'red', pegs: 1 },
          { colour: 'green', pegs: 1 },
        ],
        [
          plain('b1', 'blue', 3),
          plain('b2', 'blue', 6),
          plain('b3', 'blue', 9),
          plain('r1', 'red', 0),
          plain('g1', 'green', 12),
        ],
        2,
      ),
    );
    const game = Game.start(level, 1, rules);
    for (const id of ['g1', 'b1', 'b2', 'b3']) game.tap(id); // g1 waits, b3 waits
    expect(game.state.basket.items.map((item) => item.id)).toEqual(['g1', 'b3']);
    game.tap('r1'); // red dries in slot 1: green arrives; the bird in slot 0 flies
    expect(game.state.status).toBe('won');
  });

  it('a move that frees the bird dried a line, so it is not undone', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('b1');
    const before = structuredClone(game.state);
    game.tap('r1'); // dries: can't be undone
    expect(game.canUndo()).toBe(false);
    expect(before.lines.active[1]?.bird).toBe(true);
  });

  it('needs a line of at least 2 pegs', () => {
    const bad = small([
      { colour: 'red', pegs: 1, bird: true },
      { colour: 'blue', pegs: 3 },
      { colour: 'green', pegs: 1 },
    ]);
    expect(() => loadLevel(bad)).toThrow('level.lines[0] has a bird, so it needs at least 2 pegs');
    expect(birdPiece.name).toBe('bird');
  });

  it('solves the piece level', () => {
    const level = loadLevel(birdJson);
    expect(level.intro).toBe('bird');
    expect(solveLevel(level, rules).status).toBe('solvable');
  });
});
