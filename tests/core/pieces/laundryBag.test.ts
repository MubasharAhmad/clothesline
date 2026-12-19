import { bagOf, Game, hiddenInBag, loadLevel, solveLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import bagJson from '../../../levels/pieces/laundry-bag.json';
import { rules } from '../fixtures';

// Laundry bag (FEATURES 5.2, PLAN 6.5): a stack of 3 to 5 items, top one first.

type RawItem = Record<string, unknown>;

function bagItem(id: string, colour: string, layer: number, bag = 'b'): RawItem {
  return {
    id,
    kind: 'tshirt',
    colour,
    x: 0,
    y: 0,
    w: 4,
    h: 4,
    layer,
    special: { piece: 'laundryBag', params: { bag } },
  };
}

function small(change?: (items: RawItem[]) => void): Record<string, unknown> {
  const items: RawItem[] = [
    bagItem('top', 'red', 3),
    bagItem('mid', 'blue', 2),
    bagItem('low', 'red', 1),
    { id: 'under', kind: 'cap', colour: 'blue', x: 2, y: 2, w: 4, h: 4, layer: 0 },
    { id: 'side', kind: 'cap', colour: 'red', x: 8, y: 0, w: 3, h: 3, layer: 0 },
    { id: 'side2', kind: 'cap', colour: 'blue', x: 8, y: 6, w: 3, h: 3, layer: 0 },
  ];
  change?.(items);
  return {
    version: 1,
    id: 'bag',
    difficulty: 'normal',
    colours: ['red', 'blue'],
    board: { width: 12, height: 12 },
    activeLines: 2,
    basketSlots: 5,
    lines: [
      { colour: 'red', pegs: 3 },
      { colour: 'blue', pegs: 3 },
    ],
    items,
  };
}

function at(items: RawItem[], index: number): RawItem {
  const entry = items[index];
  if (entry === undefined) throw new Error(`no item ${String(index)}`);
  return entry;
}

describe('laundry bag piece: level file', () => {
  it('loads a bag and knows which items are in it', () => {
    const level = loadLevel(small());
    expect(level.items.filter((item) => bagOf(item) === 'b').map((item) => item.id)).toEqual([
      'top',
      'mid',
      'low',
    ]);
    expect(bagOf(level.items[3] ?? level.items[0] ?? { special: null })).toBeUndefined();
  });

  it('rejects a bag with too few or too many items', () => {
    expect(() => loadLevel(small((items) => items.splice(2, 1)))).toThrow(
      'bag "b" holds 2 items; a bag holds 3 to 5',
    );
    expect(() =>
      loadLevel(
        small((items) => {
          items.push(bagItem('x1', 'red', 4), bagItem('x2', 'red', 5), bagItem('x3', 'red', 6));
        }),
      ),
    ).toThrow('bag "b" holds 6 items');
  });

  it('rejects items of one bag with different rectangles or the same layer', () => {
    expect(() => loadLevel(small((items) => (at(items, 1).x = 1)))).toThrow(
      'must have the same rectangle as the other items in bag "b"',
    );
    expect(() => loadLevel(small((items) => (at(items, 1).layer = 3)))).toThrow(
      'shares its layer with another item in bag "b"',
    );
  });

  it('rejects another item between the layers of a bag, a missing bag name, and face-down bag items', () => {
    expect(() => loadLevel(small((items) => (at(items, 3).layer = 2)))).toThrow(
      'item "under" lies between the layers of bag "b"',
    );
    expect(() =>
      loadLevel(
        small((items) => {
          at(items, 0).layer = 5;
          at(items, 3).layer = 4;
          at(items, 1).layer = 3;
        }),
      ),
    ).toThrow('item "under" lies between the layers of bag "b"');
    expect(() =>
      loadLevel(small((items) => (at(items, 0).special = { piece: 'laundryBag' }))),
    ).toThrow('level.items[0].special.params.bag must name the bag');
    expect(() => loadLevel(small((items) => (at(items, 2).faceDown = true)))).toThrow(
      "is in a bag, so it can't also be face-down",
    );
  });
});

describe('laundry bag piece: rules', () => {
  it('lets only the top item be tapped; the ones inside are hidden', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    expect(game.tappableIds()).toContain('top');
    expect(game.tappableIds()).not.toContain('mid');
    const mid = game.state.pile.find((item) => item.id === 'mid');
    if (mid === undefined) throw new Error('no mid');
    expect(hiddenInBag(mid, game.state.pile)).toBe(true);
    expect(game.tap('mid')).toEqual([{ type: 'itemBlocked', itemId: 'mid' }]);
  });

  it('takes items out one at a time, top first, and the bag covers what lies under it', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    expect(game.tappableIds()).not.toContain('under');
    game.tap('top');
    expect(game.tappableIds()).toContain('mid');
    game.tap('mid');
    game.tap('low');
    expect(game.tappableIds()).toContain('under');
  });

  it('undo puts the item back on top of the bag', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('top');
    game.undo();
    expect(game.tappableIds()).toContain('top');
    expect(game.tappableIds()).not.toContain('mid');
  });

  it('solves the piece level', () => {
    const level = loadLevel(bagJson);
    expect(level.intro).toBe('laundryBag');
    expect(solveLevel(level, rules).status).toBe('solvable');
  });
});
