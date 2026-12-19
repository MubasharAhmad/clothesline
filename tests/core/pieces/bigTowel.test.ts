import { bigTowel, Game, loadLevel, pieceOf, solveLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import towelJson from '../../../levels/pieces/big-towel.json';
import { rules } from '../fixtures';

// Big towel (FEATURES 5.2, PLAN 6.4): takes 2 pegs on its line.

function small(): Record<string, unknown> {
  const towel = (id: string, x: number): Record<string, unknown> => ({
    id,
    kind: 'towel',
    colour: 'teal',
    x,
    y: 0,
    w: 3,
    h: 3,
    layer: 0,
    special: { piece: 'bigTowel' },
  });
  return {
    version: 1,
    id: 'towels',
    difficulty: 'normal',
    colours: ['teal'],
    board: { width: 12, height: 12 },
    activeLines: 2,
    basketSlots: 5,
    lines: [
      { colour: 'teal', pegs: 3 },
      { colour: 'teal', pegs: 3 },
    ],
    items: [
      towel('t1', 0),
      towel('t2', 4),
      { id: 's1', kind: 'shirt', colour: 'teal', x: 8, y: 0, w: 3, h: 3, layer: 0 },
      { id: 's2', kind: 'shirt', colour: 'teal', x: 0, y: 4, w: 3, h: 3, layer: 0 },
    ],
  };
}

describe('big towel piece', () => {
  it('takes 2 pegs and must be a towel', () => {
    const level = loadLevel(small());
    const towel = level.items.find((item) => item.id === 't1');
    expect(towel?.pegs).toBe(2);
    expect(towel && pieceOf(towel)).toBe(bigTowel);
    const sock = small();
    const items = sock.items as Record<string, unknown>[];
    const first = items[0];
    if (first !== undefined) first.kind = 'sock';
    expect(() => loadLevel(sock)).toThrow('level.items[0].kind must be "towel" for a bigTowel');
  });

  it('fills 2 pegs; the line with 1 peg left takes a 1-peg item, not a second towel', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('t1'); // line 0: 2 of 3
    const events = game.tap('t2'); // line 0 has 1 free, line 1 has 3: goes to line 1
    expect(events[0]).toMatchObject({ type: 'itemMoved', itemId: 't2', slot: 1 });
    game.tap('s1'); // fewest free pegs first (D12): line 0 fills and dries
    expect(game.state.lines.dried).toHaveLength(1);
    game.tap('s2');
    expect(game.state.status).toBe('won');
  });

  it('goes to the basket when no line has 2 free pegs; with the pile empty that is stuck', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('s1');
    game.tap('s2'); // both on line 0 (fewest free pegs first): 1 free
    game.tap('t1'); // line 1: 1 free
    const events = game.tap('t2');
    expect(events[0]).toMatchObject({ type: 'itemToBasket', itemId: 't2', basketSlot: 0 });
    // Two lines with 1 free peg each can never take it: the level is lost as stuck.
    expect(game.state.status).toBe('lost');
    expect(game.state.lossReason).toBe('stuck');
  });

  it('undo takes a towel back off its line', () => {
    const game = Game.start(loadLevel(small()), 1, rules);
    game.tap('t1');
    game.undo();
    expect(game.state.lines.active[0]?.filled).toEqual([]);
    expect(game.state.pile.map((item) => item.id)).toContain('t1');
  });

  it('solves the piece level', () => {
    const level = loadLevel(towelJson);
    expect(level.intro).toBe('bigTowel');
    expect(solveLevel(level, rules).status).toBe('solvable');
  });
});
