import {
  type LevelData,
  checkFaceDown,
  createGameState,
  Game,
  LevelError,
  loadLevel,
  solveLevel,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { rawLevel, rules } from './fixtures';
import { randomLevel, type RandomLevelOptions } from './randomLevel';

// Face-down safety (FEATURES 7.2, PLAN 5.3): colours fixed in the file, or shuffled at the
// start and every possible assignment proven solvable.

const small: RandomLevelOptions = {
  colours: 3,
  linesPerColour: 1,
  pegs: 3,
  layers: 3,
  activeLines: 2,
  faceDownShare: 0.6,
  basketSlots: 2,
};
const shuffled = (level: LevelData): LevelData => ({ ...level, faceDownColours: 'shuffled' });
/** Seed 3: every shuffle can be won. Seed 1: the colours as written win, but 2 of 30 shuffles can't. */
const safe = shuffled(randomLevel(3, small));
const unsafe = shuffled(randomLevel(1, small));

function colours(level: LevelData, seed: number): string[] {
  return createGameState(level, seed, rules).pile.map((item) => `${item.id}:${item.colour}`);
}

describe('face-down colours in the level file', () => {
  it('default to fixed, accept shuffled and reject anything else', () => {
    expect(loadLevel(rawLevel('basic')).faceDownColours).toBe('fixed');
    const raw = rawLevel('basic');
    raw.faceDownColours = 'shuffled';
    expect(loadLevel(raw).faceDownColours).toBe('shuffled');
    raw.faceDownColours = 'random';
    expect(() => loadLevel(raw)).toThrow(LevelError);
    expect(() => loadLevel(raw)).toThrow(/level.faceDownColours must be one of/);
  });

  it('stay as written when fixed', () => {
    const level = { ...unsafe, faceDownColours: 'fixed' as const };
    const written = level.items.map((item) => `${item.id}:${item.colour}`).sort();
    expect(colours(level, 1).sort()).toEqual(written);
    expect(colours(level, 2).sort()).toEqual(written);
  });

  it('are shuffled by the seed among face-down items with the same pegs', () => {
    const level = shuffled(randomLevel(10, { ...small, twoPegShare: 1 }));
    expect(colours(level, 5)).toEqual(colours(level, 5));
    const seen = new Set([1, 2, 3, 4, 5, 6, 7, 8].map((seed) => colours(level, seed).join()));
    expect(seen.size).toBeGreaterThan(1);
    for (let seed = 1; seed <= 8; seed++) {
      const pile = createGameState(level, seed, rules).pile;
      level.items.forEach((item, i) => {
        const now = pile[i];
        if (!item.faceDown) expect(now?.colour).toBe(item.colour);
        expect(now?.pegs).toBe(item.pegs);
      });
      for (const pegs of [1, 2]) {
        const before = level.items.filter((it) => it.faceDown && it.pegs === pegs);
        const after = pile.filter((it, i) => level.items[i]?.faceDown === true && it.pegs === pegs);
        expect(after.map((it) => it.colour).sort()).toEqual(before.map((it) => it.colour).sort());
      }
    }
  });

  it('keep the shuffle in a saved and replayed game (the generator state moves on)', () => {
    const state = createGameState(safe, 9, rules);
    expect(state.rngState).not.toBe(
      createGameState({ ...safe, faceDownColours: 'fixed' }, 9, rules).rngState,
    );
    expect(Game.start(safe, 9, rules).state.pile).toEqual(state.pile);
  });
});

describe('face-down safety check', () => {
  it('checks fixed colours once, as written', () => {
    const fixed = { ...unsafe, faceDownColours: 'fixed' as const };
    expect(checkFaceDown(fixed, rules)).toEqual({
      mode: 'fixed',
      assignments: 1,
      tooMany: false,
      unsolvable: 0,
      unknown: 0,
      firstUnsolvable: null,
    });
  });

  it('proves every shuffle of a safe level solvable', () => {
    const result = checkFaceDown(safe, rules);
    expect(result.mode).toBe('shuffled');
    expect(result.assignments).toBe(6);
    expect(result.unsolvable).toBe(0);
    expect(result.unknown).toBe(0);
  });

  it('finds the shuffles of an unsafe level that cannot be won', () => {
    expect(solveLevel({ ...unsafe, faceDownColours: 'fixed' }, rules).status).toBe('solvable');
    const result = checkFaceDown(unsafe, rules);
    expect(result.assignments).toBe(30);
    expect(result.unsolvable).toBe(2);
    const bad = result.firstUnsolvable ?? {};
    const level: LevelData = {
      ...unsafe,
      faceDownColours: 'fixed',
      items: unsafe.items.map((item) => ({ ...item, colour: bad[item.id] ?? item.colour })),
    };
    expect(solveLevel(level, rules).status).toBe('unsolvable');
  });

  it('gives up when there are too many assignments to try', () => {
    const result = checkFaceDown(unsafe, rules, { maxAssignments: 10 });
    expect(result).toMatchObject({ tooMany: true, assignments: 0, unsolvable: 0 });
  });

  it('counts assignments the budget could not settle', () => {
    expect(checkFaceDown(unsafe, rules, { maxNodes: 1 }).unknown).toBeGreaterThan(0);
  });
});
