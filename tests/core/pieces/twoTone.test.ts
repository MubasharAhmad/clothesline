import { Game, loadLevel, secondColour, solveLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import twoToneJson from '../../../levels/pieces/two-tone.json';
import { rules } from '../fixtures';

// Two-tone shirt (FEATURES 5.2, PLAN 6.7): goes on either colour's line.

type RawItem = Record<string, unknown>;

function shirt(id: string, colour: string, second: string, x: number): RawItem {
  return {
    id,
    kind: 'shirt',
    colour,
    x,
    y: 0,
    w: 2,
    h: 2,
    layer: 0,
    special: { piece: 'twoTone', params: { second } },
  };
}
function plain(id: string, colour: string, x: number, y = 4): RawItem {
  return { id, kind: 'cap', colour, x, y, w: 2, h: 2, layer: 0 };
}

/** Red line of 2 and blue line of 2; one red-blue shirt, plus singles. */
function small(items?: RawItem[], lines?: unknown[]): Record<string, unknown> {
  return {
    version: 1,
    id: 'tt',
    difficulty: 'normal',
    colours: ['red', 'blue', 'green'],
    board: { width: 20, height: 20 },
    activeLines: 2,
    basketSlots: 5,
    lines: lines ?? [
      { colour: 'red', pegs: 2 },
      { colour: 'blue', pegs: 2 },
      { colour: 'green', pegs: 1 },
    ],
    items: items ?? [
      shirt('rb', 'red', 'blue', 0),
      plain('r1', 'red', 3),
      plain('b1', 'blue', 6),
      plain('b2', 'blue', 9),
      plain('g1', 'green', 12),
    ],
  };
}

describe('two-tone shirt: level file', () => {
  it('reads its second colour', () => {
    const level = loadLevel(small());
    const rb = level.items[0];
    expect(rb && secondColour(rb)).toBe('blue');
  });

  it('balances when the shirt can fill whichever colour lacks a peg', () => {
    // Red has 1 single for 2 pegs, blue has 2 for 2: the shirt must go red. Still balanced.
    expect(() => loadLevel(small())).not.toThrow();
  });

  it('rejects levels the shirts cannot balance', () => {
    const tooMany = small([
      shirt('rb', 'red', 'blue', 0),
      plain('r1', 'red', 3),
      plain('r2', 'red', 3, 8),
      plain('b1', 'blue', 6),
      plain('b2', 'blue', 9),
      plain('g1', 'green', 12),
    ]);
    expect(() => loadLevel(tooMany)).toThrow(
      "level is not balanced: the two-tone items can't fill the lines exactly",
    );
    const wrongSide = small(
      [
        shirt('rb', 'red', 'blue', 0),
        plain('r1', 'red', 3),
        plain('r2', 'red', 3, 8),
        plain('b1', 'blue', 6),
        plain('g1', 'green', 12),
      ],
      [
        { colour: 'red', pegs: 2 },
        { colour: 'blue', pegs: 1 },
        { colour: 'green', pegs: 2 },
      ],
    );
    expect(() => loadLevel(wrongSide)).toThrow('level is not balanced');
  });

  it('rejects a missing, repeated or unlisted second colour', () => {
    const bad = (second: unknown): Record<string, unknown> =>
      small([
        { ...shirt('rb', 'red', 'blue', 0), special: { piece: 'twoTone', params: { second } } },
        plain('r1', 'red', 3),
        plain('b1', 'blue', 6),
        plain('b2', 'blue', 9),
        plain('g1', 'green', 12),
      ]);
    expect(() => loadLevel(bad('mauve'))).toThrow('special.params.second must be a colour');
    expect(() => loadLevel(bad('red'))).toThrow('must differ from its colour');
    expect(() => loadLevel(bad('pink'))).toThrow('"pink" is not in level.colours');
  });
});

describe('two-tone shirt: rules', () => {
  it('goes to its first colour line when that has room, else the second', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('r1'); // red: 1 of 2
    // Both red (1 free) and blue (2 free) take it; fewer free pegs first (D12): red.
    expect(game.tap('rb')[0]).toMatchObject({ type: 'itemMoved', slot: 0 });
  });

  it('takes the blue line when red has no room', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('b1'); // blue 1 of 2
    expect(game.tap('rb')[0]).toMatchObject({ type: 'itemMoved', slot: 1 });
  });

  it('jumps from the basket onto either colour line that arrives', () => {
    const level = loadLevel(
      small(
        [
          shirt('rb', 'red', 'blue', 0),
          plain('g1', 'green', 3),
          plain('g2', 'green', 6),
          plain('b1', 'blue', 9),
          plain('r1', 'red', 12),
        ],
        [
          { colour: 'green', pegs: 1 },
          { colour: 'green', pegs: 1 },
          { colour: 'blue', pegs: 2 },
          { colour: 'red', pegs: 1 },
        ],
      ),
    );
    const game = Game.start(level, 1, rules);
    expect(game.tap('rb')[0]).toMatchObject({ type: 'itemToBasket' });
    // Green dries, blue arrives first: the shirt jumps onto it.
    expect(game.tap('g1')).toContainEqual({
      type: 'basketAutoMove',
      itemId: 'rb',
      lineId: 'line-2',
      slot: 0,
    });
    for (const id of ['g2', 'b1', 'r1']) game.tap(id);
    expect(game.state.status).toBe('won');
  });

  it('undo takes it back', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('rb');
    game.undo();
    expect(game.state.pile.map((it) => it.id)).toContain('rb');
  });

  it('solves the piece level', () => {
    const level = loadLevel(twoToneJson);
    expect(level.intro).toBe('twoTone');
    expect(solveLevel(level, rules).status).toBe('solvable');
  });
});
