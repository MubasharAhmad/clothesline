import { Game, LevelError, loadLevel, pieceOf, sockPair, solveLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import sockJson from '../../../levels/pieces/sock-pair.json';
import { rules } from '../fixtures';

// Sock pair (FEATURES 5.2, PLAN 6.3): 2 pegs on a line, 1 slot in the basket.

type Raw = Record<string, unknown> & { items: Record<string, unknown>[]; lines: unknown[] };

/** A small level: one pink line of 3 pegs, a pair and a single sock on top of each other. */
function small(): Raw {
  return {
    version: 1,
    id: 'socks',
    difficulty: 'normal',
    colours: ['pink', 'blue'],
    board: { width: 12, height: 12 },
    activeLines: 2,
    basketSlots: 5,
    lines: [
      { colour: 'pink', pegs: 3 },
      { colour: 'blue', pegs: 1 },
      { colour: 'pink', pegs: 3 },
    ],
    items: [
      {
        id: 'pair1',
        kind: 'sock',
        colour: 'pink',
        x: 0,
        y: 0,
        w: 3,
        h: 3,
        layer: 0,
        special: { piece: 'sockPair' },
      },
      {
        id: 'pair2',
        kind: 'sock',
        colour: 'pink',
        x: 4,
        y: 0,
        w: 3,
        h: 3,
        layer: 0,
        special: { piece: 'sockPair' },
      },
      { id: 's1', kind: 'tshirt', colour: 'pink', x: 8, y: 0, w: 3, h: 3, layer: 0 },
      { id: 's2', kind: 'tshirt', colour: 'pink', x: 0, y: 4, w: 3, h: 3, layer: 0 },
      { id: 'b1', kind: 'tshirt', colour: 'blue', x: 4, y: 4, w: 3, h: 3, layer: 0 },
    ],
  };
}

function first(raw: Raw): Record<string, unknown> {
  const entry = raw.items[0];
  if (entry === undefined) throw new Error('no items');
  return entry;
}

describe('sock pair piece', () => {
  it('takes 2 pegs unless the file says otherwise, and must be a sock', () => {
    const level = loadLevel(small());
    const pair = level.items.find((item) => item.id === 'pair1');
    expect(pair?.pegs).toBe(2);
    expect(pair && pieceOf(pair)).toBe(sockPair);
    const onePeg = small();
    first(onePeg).pegs = 1;
    expect(() => loadLevel(onePeg)).toThrow(LevelError);
    expect(() => loadLevel(onePeg)).toThrow('level.items[0].pegs must be 2 for a sockPair, got 1');
    const shirt = small();
    first(shirt).kind = 'shirt';
    expect(() => loadLevel(shirt)).toThrow('level.items[0].kind must be "sock" for a sockPair');
  });

  it('hangs on a line with 2 free pegs and fills both', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    const events = game.tap('pair1');
    expect(events[0]).toMatchObject({ type: 'itemMoved', itemId: 'pair1', slot: 0 });
    expect(game.state.lines.active[0]?.filled.map((item) => item.id)).toEqual(['pair1']);
  });

  it('goes to the basket, taking 1 slot, when only 1 peg is free', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('s1');
    game.tap('s2'); // pink line: 2 of 3 pegs used, 1 free
    const events = game.tap('pair1');
    expect(events[0]).toMatchObject({ type: 'itemToBasket', itemId: 'pair1', basketSlot: 0 });
    expect(game.state.basket.items).toHaveLength(1);
    expect(game.state.stats.basketPeak).toBe(1);
  });

  it('jumps from the basket onto the next pink line when it arrives', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('s1');
    game.tap('s2');
    game.tap('pair1'); // basket
    const events = game.tap('pair2'); // no room either: basket
    expect(events[0]?.type).toBe('itemToBasket');
    // b1 fills and dries blue; the queued pink line arrives in that slot and takes one pair.
    const dry = game.tap('b1');
    const types = dry.map((event) => event.type);
    expect(types).toContain('lineArrived');
    expect(dry).toContainEqual({
      type: 'basketAutoMove',
      itemId: 'pair1',
      lineId: 'line-2',
      slot: 1,
    });
    // The second pair no longer fits (1 peg left), so it stays.
    expect(game.state.basket.items.map((item) => item.id)).toEqual(['pair2']);
  });

  it('undo takes a pair back off the line', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('pair1');
    game.undo();
    expect(game.state.pile.map((item) => item.id)).toContain('pair1');
    expect(game.state.lines.active[0]?.filled).toEqual([]);
  });

  it('solves the piece level', () => {
    const level = loadLevel(sockJson);
    expect(level.intro).toBe('sockPair');
    expect(solveLevel(level, rules).status).toBe('solvable');
  });
});
