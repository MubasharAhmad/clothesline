import { Game, LevelError, loadLevel, solveLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import delicatesJson from '../../../levels/pieces/delicates.json';
import { rules } from '../fixtures';

// Delicates line (FEATURES 5.2, PLAN 7.6).

type RawItem = Record<string, unknown>;

function item(id: string, kind: string, colour: string, x: number): RawItem {
  return { id, kind, colour, x, y: 0, w: 2, h: 2, layer: 0 };
}

/** A pink delicates line (2 pegs) and a plain pink line (3 pegs); a blue line waits in the queue. */
function small(change?: (raw: Record<string, unknown>) => void): Record<string, unknown> {
  const raw: Record<string, unknown> = {
    version: 1,
    id: 'delicates',
    difficulty: 'normal',
    colours: ['pink', 'blue'],
    board: { width: 30, height: 10 },
    activeLines: 2,
    basketSlots: 5,
    lines: [
      { colour: 'pink', pegs: 2, delicates: true },
      { colour: 'pink', pegs: 3 },
      { colour: 'blue', pegs: 1 },
    ],
    items: [
      item('d1', 'dress', 'pink', 0),
      item('s1', 'shirt', 'pink', 3),
      item('c1', 'cap', 'pink', 6),
      item('c2', 'cap', 'pink', 9),
      item('c3', 'cap', 'pink', 12),
      item('b1', 'cap', 'blue', 15),
    ],
  };
  change?.(raw);
  return raw;
}

describe('delicates line', () => {
  it('takes dresses and shirts of its colour', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    expect(game.state.lines.active[0]?.delicates).toBe(true);
    expect(game.tap('d1')[0]).toEqual({
      type: 'itemMoved',
      itemId: 'd1',
      lineId: 'line-0',
      slot: 0,
    });
    expect(game.tap('s1').map((event) => event.type)).toContain('lineDried');
  });

  it('sends other kinds to another line of the colour', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    expect(game.tap('c1')[0]).toEqual({
      type: 'itemMoved',
      itemId: 'c1',
      lineId: 'line-1',
      slot: 1,
    });
  });

  it('keeps a cap in the basket when only the delicates line of its colour is on screen', () => {
    const raw = small((r) => {
      r.lines = [
        { colour: 'pink', pegs: 2, delicates: true },
        { colour: 'blue', pegs: 1 },
        { colour: 'pink', pegs: 3 },
      ];
    });
    const game = Game.start(loadLevel(raw), 1, rules);
    expect(game.tap('c1')[0]).toEqual({ type: 'itemToBasket', itemId: 'c1', basketSlot: 0 });
    game.tap('d1');
    const events = game.tap('s1'); // the delicates line dries; the plain pink line arrives
    expect(events).toContainEqual({
      type: 'basketAutoMove',
      itemId: 'c1',
      lineId: 'line-2',
      slot: 0,
    });
  });

  it('is checked when the level loads: enough dresses and shirts of its colour', () => {
    expect(() =>
      loadLevel(
        small((r) => {
          (r.items as RawItem[])[1] = item('s1', 'tshirt', 'pink', 3);
        }),
      ),
    ).toThrow(LevelError);
    expect(() =>
      loadLevel(
        small((r) => {
          (r.items as RawItem[])[1] = item('s1', 'tshirt', 'pink', 3);
        }),
      ),
    ).toThrow(
      'the pink delicates lines need 2 pegs of pink dresses and shirts, but the level has 1',
    );
  });
});

describe('the delicates piece level', () => {
  it('introduces the delicates line, and the solver wins it', () => {
    const level = loadLevel(delicatesJson);
    expect(level.intro).toBe('delicates');
    expect(solveLevel(level, rules).status).toBe('solvable');
  });
});
