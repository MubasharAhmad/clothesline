import { loadConfig } from '@config/index';
import { Game } from '@core/index';
import { getLevel } from '@game/levels';
import { describe, expect, it } from 'vitest';
import { solutions } from '../../e2e/solutions.ts';

// Steps 4.4 and 4.5: test-double reaches the basket warning, then one tap dries
// two lines and the warning ends; the browser test relies on this order.

const balance = loadConfig().balance;

describe('test-double', () => {
  it('warns at 4 of 5, then dries two lines from one tap and clears the warning', () => {
    const level = getLevel('test-double');
    expect(level).toBeDefined();
    if (level === undefined) return;
    const game = Game.start(level, 1, {
      continueExtraSlots: balance.continueExtraSlots,
      threeStarBasketMax: balance.threeStarBasketMax,
      washMoves: balance.washMoves,
      catLines: balance.catLines,
      windMoves: balance.windMoves,
      frostItems: balance.frostItems,
    });
    const taps = solutions['test-double'] ?? [];
    const perTap = taps.map((id) => game.tap(id));
    expect(perTap[3]?.some((event) => event.type === 'basketWarning')).toBe(true);
    const dries = perTap.map((events) => events.filter((e) => e.type === 'lineDried').length);
    expect(dries[6]).toBe(2);
    expect(dries.filter((count) => count >= 2)).toHaveLength(1);
    expect(game.state.status).toBe('won');
  });
});
