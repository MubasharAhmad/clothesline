import {
  deserialize,
  Game,
  type GameState,
  Random,
  saveVersion,
  SaveError,
  serialize,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { level, rules } from './fixtures';

type Step = 'tap' | 'undo' | 'continue';

/** One scripted move picked by the seeded random: mostly taps, sometimes undo or continue. */
function step(game: Game, random: Random): Step | null {
  if (game.state.status === 'lost' && game.canContinue()) {
    game.continue();
    return 'continue';
  }
  if (game.state.status !== 'playing') return null;
  if (game.canUndo() && random.next() < 0.15) {
    game.undo();
    return 'undo';
  }
  const ids = game.tappableIds();
  if (ids.length === 0) return null;
  game.tap(random.pick(ids));
  return 'tap';
}

/** Plays the same random moves on two games and checks they stay identical. */
function playBoth(a: Game, b: Game, random: Random, moves: number): void {
  for (let i = 0; i < moves; i++) {
    const fork = random.state;
    const stepA = step(a, random);
    const afterA = random.state;
    const replay = Random.fromState(fork);
    const stepB = step(b, replay);
    expect(stepB).toBe(stepA);
    expect(replay.state).toBe(afterA);
    expect(b.state).toEqual(a.state);
    expect(b.canUndo()).toBe(a.canUndo());
    if (stepA === null) return;
  }
}

describe('serialize and deserialize', () => {
  for (const name of ['basic', 'queue'] as const) {
    it(`resumes ${name} games exactly from random points`, () => {
      for (let seed = 1; seed <= 40; seed++) {
        const random = new Random(seed);
        const game = Game.start(level(name), seed, rules);
        const stopAt = random.int(0, 10);
        for (let i = 0; i < stopAt; i++) if (step(game, random) === null) break;

        const text = serialize(game);
        const resumed = deserialize(text);
        expect(resumed.state).toEqual(game.state);
        expect(resumed.undoHistory.map((c) => c.itemId)).toEqual(
          game.undoHistory.map((c) => c.itemId),
        );
        expect(serialize(resumed)).toBe(text);

        playBoth(game, resumed, random, 30);
      }
    });
  }

  it('saves the undo history so a resumed game can still undo', () => {
    const game = Game.start(level('basic'), 1, rules);
    game.tap('r3');
    game.tap('b3');
    const resumed = deserialize(serialize(game));
    expect(resumed.canUndo()).toBe(true);
    resumed.undo();
    game.undo();
    expect(resumed.state).toEqual(game.state);
  });

  it('writes the save version', () => {
    const game = Game.start(level('basic'), 1, rules);
    expect((JSON.parse(serialize(game)) as { version: number }).version).toBe(saveVersion);
  });

  describe('rejects bad saves', () => {
    const good = (): Record<string, unknown> =>
      JSON.parse(serialize(Game.start(level('basic'), 1, rules))) as Record<string, unknown>;
    const state = (save: Record<string, unknown>): GameState => save.state as GameState;

    it('that are not JSON', () => {
      expect(() => deserialize('{nope')).toThrow(new SaveError('save is not valid JSON'));
    });

    it('with another version', () => {
      const save = good();
      save.version = 99;
      expect(() => deserialize(JSON.stringify(save))).toThrow('save.version must be 3, got 99');
      expect(() => deserialize('null')).toThrow('save.version must be 3, got null');
    });

    it('except a version 1 save, which is migrated (empty wash tub, launch wash count)', () => {
      const save = good() as unknown as {
        version: number;
        state: Record<string, unknown> & { rules: Record<string, unknown> };
        undo: { before: Record<string, unknown> & { rules: Record<string, unknown> } }[];
      };
      save.version = 1;
      for (const state of [save.state, ...save.undo.map((entry) => entry.before)]) {
        delete state.pieces;
        delete state.rules.washMoves;
      }
      const game = deserialize(JSON.stringify(save));
      expect(game.state.pieces).toEqual(Game.start(level('basic'), 1, rules).state.pieces);
      expect(game.state.rules.washMoves).toBe(3);
    });

    it('except a version 2 save, which is migrated (no Phase 7 pieces, launch rule numbers)', () => {
      const save = good() as unknown as {
        version: number;
        state: Record<string, unknown> & {
          rules: Record<string, unknown>;
          pieces: Record<string, unknown>;
        };
        undo: { before: Record<string, unknown> }[];
      };
      save.version = 2;
      save.state.pieces = { washTub: null };
      delete save.state.rules.catLines;
      delete save.state.rules.windMoves;
      delete save.state.rules.frostItems;
      const game = deserialize(JSON.stringify(save));
      expect(game.state.pieces).toEqual(Game.start(level('basic'), 1, rules).state.pieces);
      expect(game.state.rules).toEqual({ ...rules, catLines: 2, windMoves: 8, frostItems: 3 });
    });

    it('with a wrong field', () => {
      const save = good();
      state(save).status = 'paused' as GameState['status'];
      expect(() => deserialize(JSON.stringify(save))).toThrow(SaveError);
      expect(() => deserialize(JSON.stringify(save))).toThrow('save.state.status');
    });

    it('with an unknown field', () => {
      const save = good();
      (state(save) as unknown as Record<string, unknown>).extra = 1;
      expect(() => deserialize(JSON.stringify(save))).toThrow('is not a known field');
    });

    it('with an item in two places', () => {
      const save = good();
      const first = state(save).pile[0];
      if (first === undefined) throw new Error('test level has no items');
      state(save).basket.items.push(first);
      expect(() => deserialize(JSON.stringify(save))).toThrow(
        `save.state has item "${first.id}" in two places`,
      );
    });

    it('with a bad undo entry', () => {
      const save = good();
      save.undo = [{ itemId: '', before: save.state }];
      expect(() => deserialize(JSON.stringify(save))).toThrow('save.undo[0].itemId');
    });
  });
});
