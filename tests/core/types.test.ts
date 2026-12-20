import { colours, difficulties, type GameState, type Item, itemKinds } from '@core/index';
import { describe, expect, it } from 'vitest';

describe('core types', () => {
  it('lists the launch colours and basic kinds from FEATURES 5.1', () => {
    expect(colours).toHaveLength(10);
    expect(itemKinds).toHaveLength(15);
    expect(difficulties).toEqual(['normal', 'hard', 'superHard']);
  });

  it('describes a game state as plain JSON data', () => {
    const item: Item = {
      id: 'a',
      kind: 'sock',
      colour: 'red',
      x: 0,
      y: 0,
      w: 2,
      h: 2,
      layer: 0,
      faceDown: false,
      pegs: 1,
      special: null,
    };
    const state: GameState = {
      levelId: 'test',
      seed: 1,
      rngState: 1,
      board: { width: 10, height: 10 },
      rules: {
        continueExtraSlots: 2,
        threeStarBasketMax: 3,
        washMoves: 3,
        catLines: 2,
        windMoves: 8,
        frostItems: 3,
      },
      pile: [item],
      lines: {
        active: [{ id: 'line-0', colour: 'red', pegs: 3, filled: [] }, null],
        queue: [],
        dried: [],
      },
      basket: { slots: 5, items: [] },
      pieces: { washTub: null, cats: [], rack: [], wind: null, hamper: null },
      stats: { moves: 0, basketPeak: 0, continuesUsed: 0, undosUsed: 0, elapsedMs: 0 },
      status: 'playing',
      lossReason: null,
    };
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
  });
});
