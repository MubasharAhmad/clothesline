import { Game, itemsLeft, levelResult, settleEnd, starsFor } from '@core/index';
import type { GameStats } from '@core/types';
import { describe, expect, it } from 'vitest';
import { level, rules } from './fixtures';

const stats = (change: Partial<GameStats>): GameStats => ({
  moves: 10,
  basketPeak: 0,
  continuesUsed: 0,
  undosUsed: 0,
  elapsedMs: 0,
  ...change,
});

describe('starsFor', () => {
  it('gives 3 stars with no continue and a basket peak at or under the limit', () => {
    expect(starsFor(stats({ basketPeak: 0 }), rules)).toBe(3);
    expect(starsFor(stats({ basketPeak: 3 }), rules)).toBe(3);
  });

  it('gives 2 stars with no continue but a higher basket peak', () => {
    expect(starsFor(stats({ basketPeak: 4 }), rules)).toBe(2);
  });

  it('gives 1 star after a continue, whatever the basket did', () => {
    expect(starsFor(stats({ continuesUsed: 1, basketPeak: 0 }), rules)).toBe(1);
    expect(starsFor(stats({ continuesUsed: 2, basketPeak: 6 }), rules)).toBe(1);
  });

  it('reads the limit from the rules, so balance config can change it', () => {
    expect(starsFor(stats({ basketPeak: 3 }), { ...rules, threeStarBasketMax: 2 })).toBe(2);
  });
});

describe('level results from played games', () => {
  const win = ['g1', 'g2', 'r1', 'b1', 'r2', 'r3', 'g3', 'b2', 'b3', 'r4', 'r5', 'r6'];

  it('reports 3 stars and the stats for a clean win', () => {
    const game = Game.start(level('queue'), 1, rules);
    game.addTime(1500);
    for (const id of win) game.tap(id);
    expect(levelResult(game.state)).toEqual({
      stars: 3,
      stats: { moves: 12, basketPeak: 2, continuesUsed: 0, undosUsed: 0, elapsedMs: 1500 },
    });
  });

  it('reports 2 stars when the basket peaked above the limit', () => {
    const game = Game.start(level('queue'), 1, { ...rules, threeStarBasketMax: 1 });
    for (const id of win) game.tap(id);
    expect(levelResult(game.state)?.stars).toBe(2);
  });

  it('reports 1 star when a continue was used', () => {
    const game = Game.start(level('queue'), 1, rules);
    game.state.stats.continuesUsed = 1; // set directly here; step 1.10 adds the continue itself
    for (const id of win) game.tap(id);
    expect(levelResult(game.state)?.stars).toBe(1);
  });

  it('has no result while playing or after a loss', () => {
    const game = Game.start(
      level('queue', (raw) => (raw.basketSlots = 1)),
      1,
      rules,
    );
    expect(levelResult(game.state)).toBeNull();
    game.tap('g1');
    expect(game.state.status).toBe('lost');
    expect(levelResult(game.state)).toBeNull();
  });

  it('counts play time only while playing, and ignores zero or negative time', () => {
    const game = Game.start(
      level('queue', (raw) => (raw.basketSlots = 1)),
      1,
      rules,
    );
    game.addTime(100);
    game.addTime(0);
    game.addTime(-50);
    game.tap('g1');
    game.addTime(100);
    expect(game.state.stats.elapsedMs).toBe(100);
  });

  it('does not end a level twice', () => {
    const game = Game.start(
      level('queue', (raw) => (raw.basketSlots = 1)),
      1,
      rules,
    );
    game.tap('g1');
    expect(settleEnd(game.state)).toEqual([]);
  });
});

describe('itemsLeft', () => {
  it('counts the pile and the basket, and goes down as items are hung', () => {
    const game = Game.start(level('basic'), 1, rules);
    const total = game.state.pile.length;
    expect(itemsLeft(game.state)).toBe(total);
    const [first] = game.tappableIds();
    if (first === undefined) throw new Error('nothing to tap');
    game.tap(first);
    const hung = game.state.basket.items.length === 0 ? 1 : 0;
    expect(itemsLeft(game.state)).toBe(total - hung);
  });
});
