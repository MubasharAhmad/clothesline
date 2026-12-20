import { loadConfig } from '@config/index';
import { Game } from '@core/index';
import { getLevel } from '@game/levels';
import { describe, expect, it } from 'vitest';
import { losses, solutions } from '../../e2e/solutions.ts';
import { findWin } from './solve';

// The browser tests tap these orders to win; they must keep winning in the core.

const balance = loadConfig().balance;
const rules = {
  continueExtraSlots: balance.continueExtraSlots,
  threeStarBasketMax: balance.threeStarBasketMax,
  washMoves: balance.washMoves,
  catLines: balance.catLines,
  windMoves: balance.windMoves,
  frostItems: balance.frostItems,
};

describe('stored winning tap orders', () => {
  for (const [id, taps] of Object.entries(solutions)) {
    it(`wins ${id}`, () => {
      const level = getLevel(id);
      expect(level).toBeDefined();
      if (level === undefined) return;
      const game = Game.start(level, 1, rules);
      for (const tap of taps) {
        expect(game.tappableIds(), `${tap} can be tapped`).toContain(tap);
        game.tap(tap);
      }
      expect(game.state.status).toBe('won');
    });
  }

  for (const [id, taps] of Object.entries(losses)) {
    it(`loses ${id} with a full basket, with a warning at one slot left`, () => {
      const level = getLevel(id);
      expect(level).toBeDefined();
      if (level === undefined) return;
      const game = Game.start(level, 1, rules);
      const events = taps.flatMap((tap) => game.tap(tap));
      expect(events.some((event) => event.type === 'basketWarning')).toBe(true);
      expect(game.state.status).toBe('lost');
      expect(game.state.lossReason).toBe('basketFull');
    });
  }

  it('the test solver finds a win for every stored level', () => {
    for (const id of Object.keys(solutions)) {
      const level = getLevel(id);
      if (level !== undefined) expect(findWin(level, 1, rules)).toBeDefined();
    }
  });
});
