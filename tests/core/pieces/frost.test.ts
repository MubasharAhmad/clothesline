import { deserialize, freePegs, Game, loadLevel, serialize, solveLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import frostJson from '../../../levels/pieces/frost.json';
import { rules } from '../fixtures';

// Frozen line (FEATURES 5.2, PLAN 7.5).

type RawItem = Record<string, unknown>;

function plain(id: string, colour: string, x: number, layer = 0): RawItem {
  return { id, kind: 'cap', colour, x, y: 0, w: 2, h: 2, layer };
}

/** A frozen red line (2 pegs) and a blue line (4 pegs); frost needs 3 items hung elsewhere. */
function small(change?: (raw: Record<string, unknown>) => void): Record<string, unknown> {
  const raw: Record<string, unknown> = {
    version: 1,
    id: 'frost',
    difficulty: 'normal',
    colours: ['red', 'blue'],
    board: { width: 30, height: 10 },
    activeLines: 2,
    basketSlots: 5,
    lines: [
      { colour: 'red', pegs: 2, frozen: true },
      { colour: 'blue', pegs: 4 },
    ],
    items: [
      plain('r1', 'red', 0),
      plain('r2', 'red', 3),
      plain('b1', 'blue', 6),
      plain('b2', 'blue', 9),
      plain('b3', 'blue', 12),
      plain('b4', 'blue', 15),
    ],
  };
  change?.(raw);
  return raw;
}

describe('frozen line', () => {
  it('takes nothing while frozen: its items go to the basket', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    const red = game.state.lines.active[0];
    expect(red?.frost).toBe(3);
    expect(red && freePegs(red)).toBeLessThanOrEqual(0);
    expect(game.tap('r1')[0]).toEqual({ type: 'itemToBasket', itemId: 'r1', basketSlot: 0 });
  });

  it('counts items hung on other lines, then thaws and takes the basket items', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('r1'); // basket
    expect(game.tap('b1')).toContainEqual({
      type: 'frostEased',
      lineId: 'line-0',
      slot: 0,
      left: 2,
    });
    game.tap('b2');
    const events = game.tap('b3');
    expect(events.map((event) => event.type)).toEqual([
      'itemMoved',
      'lineThawed',
      'basketAutoMove',
    ]);
    expect(game.state.lines.active[0]?.frost).toBe(0);
    expect(game.state.basket.items).toEqual([]);
    expect(game.tap('r2').map((event) => event.type)).toContain('lineDried');
  });

  it('does not count a move that sent an item to the basket', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('r1');
    expect(game.state.lines.active[0]?.frost).toBe(3);
  });

  it('thaws and dries in the same move when the basket fills it', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('r1');
    game.tap('r2');
    game.tap('b1');
    game.tap('b2');
    const events = game.tap('b3');
    expect(events.map((event) => event.type)).toEqual([
      'itemMoved',
      'lineThawed',
      'basketAutoMove',
      'basketAutoMove',
      'lineDried',
    ]);
    expect(game.canUndo()).toBe(false);
  });

  it('starts counting only once it is on screen', () => {
    const raw = small((r) => {
      r.colours = ['red', 'blue', 'green'];
      r.lines = [
        { colour: 'green', pegs: 1 },
        { colour: 'blue', pegs: 4 },
        { colour: 'red', pegs: 2, frozen: true },
      ];
      (r.items as RawItem[]).push(plain('g1', 'green', 18));
    });
    const game = Game.start(loadLevel(raw), 1, rules);
    game.tap('b1');
    game.tap('b2');
    game.tap('g1'); // green dries; the frozen red line arrives in its slot
    expect(game.state.lines.active[0]?.frost).toBe(3);
    game.tap('b3');
    expect(game.state.lines.active[0]?.frost).toBe(2);
  });

  it('comes back with an undo, and survives a save and resume', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('b1');
    expect(deserialize(serialize(game)).state.lines.active[0]?.frost).toBe(2);
    game.undo();
    expect(game.state.lines.active[0]?.frost).toBe(3);
  });

  it('follows the rule number', () => {
    const game = Game.start(loadLevel(small()), 1, { ...rules, frostItems: 1 });
    game.tap('r1');
    expect(game.tap('b1').map((event) => event.type)).toContain('lineThawed');
  });
});

describe('the frost piece level', () => {
  it('introduces the frozen line, and the solver wins it', () => {
    const level = loadLevel(frostJson);
    expect(level.intro).toBe('frost');
    expect(solveLevel(level, rules).status).toBe('solvable');
  });
});
