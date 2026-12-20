import { deserialize, Game, loadLevel, serialize, solveLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import windJson from '../../../levels/pieces/wind.json';
import { rules } from '../fixtures';

// Wind gust (FEATURES 5.2, PLAN 7.4).

type RawItem = Record<string, unknown>;

function plain(id: string, colour: string, x: number): RawItem {
  return { id, kind: 'cap', colour, x, y: 0, w: 2, h: 2, layer: 0 };
}

/** Three slots: red, blue and green lines of 3 pegs; a gust every 2 moves. */
function small(): Record<string, unknown> {
  return {
    version: 1,
    id: 'wind',
    difficulty: 'normal',
    colours: ['red', 'blue', 'green'],
    board: { width: 40, height: 10 },
    activeLines: 3,
    basketSlots: 5,
    wind: true,
    lines: [
      { colour: 'red', pegs: 3 },
      { colour: 'blue', pegs: 3 },
      { colour: 'green', pegs: 3 },
    ],
    items: ['red', 'blue', 'green'].flatMap((colour, c) =>
      [0, 1, 2].map((i) => plain(`${colour[0] ?? ''}${String(i + 1)}`, colour, (c * 3 + i) * 3)),
    ),
  };
}

const windy = { ...rules, windMoves: 2 };
const slots = (game: Game): (string | null)[] =>
  game.state.lines.active.map((line) => line?.colour ?? null);

describe('wind gust', () => {
  it('counts moves down and swaps two lines on screen when the meter is full, clothes and all', () => {
    const game = Game.start(loadLevel(small()), 1, windy);
    expect(game.state.pieces.wind).toEqual({ movesLeft: 2, gusts: 0 });
    expect(game.tap('r1')).toContainEqual({ type: 'windTick', movesLeft: 1 });
    const events = game.tap('b1');
    expect(events.slice(-2)).toEqual([
      { type: 'windTick', movesLeft: 0 },
      { type: 'windGust', a: 0, b: 1, movesLeft: 2 },
    ]);
    expect(slots(game)).toEqual(['blue', 'red', 'green']);
    expect(game.state.lines.active[1]?.filled.map((item) => item.id)).toEqual(['r1']);
  });

  it('takes the slot pairs in turn: 0 and 1, then 1 and 2, then 0 and 1 again', () => {
    const game = Game.start(loadLevel(small()), 1, windy);
    for (const id of ['r1', 'b1']) game.tap(id);
    expect(slots(game)).toEqual(['blue', 'red', 'green']);
    for (const id of ['g1', 'r2']) game.tap(id);
    expect(slots(game)).toEqual(['blue', 'green', 'red']);
    for (const id of ['b2', 'g2']) game.tap(id);
    expect(slots(game)).toEqual(['green', 'blue', 'red']);
  });

  it('only moves lines: every item still goes to its colour', () => {
    const game = Game.start(loadLevel(small()), 1, windy);
    for (const id of ['r1', 'b1', 'r2', 'r3']) game.tap(id);
    expect(game.state.lines.dried.map((line) => line.colour)).toEqual(['red']);
  });

  it('comes back as it was with an undo, and survives a save and resume', () => {
    const game = Game.start(loadLevel(small()), 1, windy);
    game.tap('r1');
    game.tap('b1');
    const resumed = deserialize(serialize(game));
    expect(resumed.state.pieces.wind).toEqual({ movesLeft: 2, gusts: 1 });
    game.undo();
    expect(game.state.pieces.wind).toEqual({ movesLeft: 1, gusts: 0 });
    expect(slots(game)).toEqual(['red', 'blue', 'green']);
  });

  it('is off in a level without wind', () => {
    const raw = small();
    delete raw.wind;
    const game = Game.start(loadLevel(raw), 1, windy);
    expect(game.state.pieces.wind).toBeNull();
    expect(game.tap('r1').some((event) => event.type === 'windTick')).toBe(false);
  });
});

describe('the wind piece level', () => {
  it('introduces the wind, and the solver wins it', () => {
    const level = loadLevel(windJson);
    expect(level.intro).toBe('wind');
    expect(solveLevel(level, rules).status).toBe('solvable');
  });
});
