import { Game, LevelError, loadLevel, solveLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import knottedJson from '../../../levels/pieces/knotted.json';
import { rules } from '../fixtures';

// Knotted items (FEATURES 5.2, PLAN 7.2).

type RawItem = Record<string, unknown>;

function plain(id: string, colour: string, x: number, layer = 0): RawItem {
  return { id, kind: 'cap', colour, x, y: 0, w: 2, h: 2, layer };
}

function knot(id: string, colour: string, x: number, partner: string, layer = 0): RawItem {
  return { ...plain(id, colour, x, layer), special: { piece: 'knotted', params: { partner } } };
}

/** Red (2 pegs) and blue (2 pegs) lines; r1 and b1 are knotted. */
function small(change?: (raw: Record<string, unknown>) => void): Record<string, unknown> {
  const raw: Record<string, unknown> = {
    version: 1,
    id: 'knot',
    difficulty: 'normal',
    colours: ['red', 'blue', 'green'],
    board: { width: 30, height: 10 },
    activeLines: 2,
    basketSlots: 3,
    lines: [
      { colour: 'red', pegs: 2 },
      { colour: 'blue', pegs: 2 },
      { colour: 'green', pegs: 1 },
    ],
    items: [
      knot('r1', 'red', 0, 'b1'),
      knot('b1', 'blue', 3, 'r1'),
      plain('r2', 'red', 6),
      plain('b2', 'blue', 9),
      plain('g1', 'green', 12),
    ],
  };
  change?.(raw);
  return raw;
}

describe('knotted items', () => {
  it('move together: the tapped one first, then its partner, each to its own line', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    expect(game.tap('b1')).toEqual([
      { type: 'itemMoved', itemId: 'b1', lineId: 'line-1', slot: 1 },
      { type: 'itemMoved', itemId: 'r1', lineId: 'line-0', slot: 0 },
    ]);
    expect(game.state.pile.map((item) => item.id)).toEqual(['r2', 'b2', 'g1']);
    expect(game.state.stats.moves).toBe(1);
  });

  it('send the partner to the basket when its colour has no line with room', () => {
    const game = Game.start(
      loadLevel(
        small((r) => {
          (r.items as RawItem[])[1] = knot('b1', 'green', 3, 'r1');
          (r.items as RawItem[])[4] = plain('g1', 'blue', 12);
        }),
      ),
      1,
      rules,
    );
    const events = game.tap('r1');
    expect(events[1]).toEqual({ type: 'itemToBasket', itemId: 'b1', basketSlot: 0 });
  });

  it('can be tapped only when both are free: a covered partner blocks the pair', () => {
    const raw = small((r) => {
      (r.items as RawItem[]).push({ ...plain('top', 'green', 3, 1), w: 3 });
      (r.lines as unknown[]).push({ colour: 'green', pegs: 1 });
    });
    const game = Game.start(loadLevel(raw), 1, rules);
    expect(game.tappableIds()).not.toContain('r1');
    expect(game.tap('r1')).toEqual([{ type: 'itemBlocked', itemId: 'r1' }]);
    game.tap('top');
    expect(game.tappableIds()).toEqual(expect.arrayContaining(['r1', 'b1']));
  });

  it('leave the partner behind when the basket fills, so the level is lost; a continue takes it back', () => {
    const raw = small((r) => {
      r.basketSlots = 1;
      r.lines = [
        { colour: 'green', pegs: 1 },
        { colour: 'green', pegs: 1 },
        { colour: 'red', pegs: 2 },
        { colour: 'blue', pegs: 2 },
      ];
      (r.items as RawItem[]).push(plain('g2', 'green', 15));
    });
    const game = Game.start(loadLevel(raw), 1, rules);
    // No red or blue line is on screen: r1 fills the only basket slot and b1 can't follow.
    expect(game.tap('r1')).toEqual([
      { type: 'itemToBasket', itemId: 'r1', basketSlot: 0 },
      { type: 'levelLost', reason: 'basketFull' },
    ]);
    expect(game.state.pile.map((item) => item.id)).toContain('b1');
    game.continue();
    expect(game.state.pile.map((item) => item.id)).toEqual(expect.arrayContaining(['r1', 'b1']));
    expect(game.state.basket.slots).toBe(3);
  });

  it('come back together with an undo', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('r1');
    game.undo();
    expect(game.state.pile.map((item) => item.id).sort()).toEqual(['b1', 'b2', 'g1', 'r1', 'r2']);
  });

  it('are checked when the level loads', () => {
    const bad = (change: (raw: Record<string, unknown>) => void, message: string): void => {
      expect(() => loadLevel(small(change))).toThrow(LevelError);
      expect(() => loadLevel(small(change))).toThrow(message);
    };
    bad((r) => {
      (r.items as RawItem[])[0] = knot('r1', 'red', 0, 'nobody');
    }, 'level.items[0].special.params.partner must name another item of the level');
    bad((r) => {
      (r.items as RawItem[])[1] = knot('b1', 'blue', 3, 'r2');
      (r.items as RawItem[])[2] = knot('r2', 'red', 6, 'b1');
    }, 'level.items[0] is knotted to "b1", which is not knotted back to it');
    bad((r) => {
      (r.items as RawItem[])[1] = { ...knot('b1', 'red', 3, 'r1') };
      (r.items as RawItem[])[2] = plain('r2', 'blue', 6);
    }, 'must have different colours');
    bad((r) => {
      (r.items as RawItem[])[1] = knot('b1', 'blue', 1, 'r1', 1);
    }, 'lies over its partner');
    bad((r) => {
      // b1 lies on top, over g1, which lies over r1: never both free.
      (r.items as RawItem[])[1] = knot('b1', 'blue', 2, 'r1', 2);
      (r.items as RawItem[])[4] = { ...plain('g1', 'green', 1, 1), w: 2 };
    }, 'lies over its partner');
  });
});

describe('the knotted piece level', () => {
  it('introduces knotted items, and the solver wins it', () => {
    const level = loadLevel(knottedJson);
    expect(level.intro).toBe('knotted');
    expect(solveLevel(level, rules).status).toBe('solvable');
  });
});
