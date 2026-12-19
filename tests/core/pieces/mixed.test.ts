import { Game, loadLevel, solveLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import mixedJson from '../../../levels/pieces/mixed.json';
import { rules } from '../fixtures';
import { randomLevel } from '../randomLevel';

// PLAN Phase 6 acceptance: the solver handles levels that mix the special pieces.

const randomMixed = [41, 42, 43, 44, 45, 46, 47, 48].map((seed) =>
  randomLevel(seed, {
    colours: 3,
    linesPerColour: 2,
    pegs: 3,
    layers: 3,
    activeLines: 3,
    twoPegShare: 0.4,
    faceDownShare: 0.25,
    basketSlots: 5,
    muddyShare: 0.15,
    twoToneShare: 0.15,
    birdShare: 0.2,
  }),
);

describe('solver on mixed levels', () => {
  it('solves the level with every Phase 6 piece, and its tap order wins in the core', () => {
    const level = loadLevel(mixedJson);
    const pieces = new Set(
      level.items.flatMap((item) => (item.special ? [item.special.piece] : [])),
    );
    for (const piece of ['sockPair', 'bigTowel', 'laundryBag', 'muddy', 'twoTone']) {
      expect(pieces).toContain(piece);
    }
    expect(level.items.some((item) => item.faceDown)).toBe(true);
    expect(level.lines.some((line) => line.bird === true)).toBe(true);
    const result = solveLevel(level, rules);
    expect(result.status).toBe('solvable');
    expect(result.minBasketPeakExact).toBe(true);
    const game = Game.start(level, 1, rules);
    for (const id of result.solution ?? []) game.tap(id);
    expect(game.state.status).toBe('won');
  });

  it('settles random mixed levels: every win it reports replays in the core', () => {
    let solved = 0;
    for (const level of randomMixed) {
      const result = solveLevel(level, rules);
      expect(result.status, level.id).not.toBe('unknown');
      if (result.status !== 'solvable') continue;
      solved += 1;
      const game = Game.start(level, 1, rules);
      for (const id of result.solution ?? []) game.tap(id);
      expect(game.state.status, level.id).toBe('won');
      expect(game.state.stats.basketPeak).toBe(result.minBasketPeak);
    }
    expect(solved).toBeGreaterThan(0);
  });
});
