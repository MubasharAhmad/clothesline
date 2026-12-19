import {
  type GameState,
  type LevelData,
  createGameState,
  Game,
  loadLevel,
  solveLevel,
  solveState,
  TapItemCommand,
} from '@core/index';
import { describe, expect, it } from 'vitest';
import { rules } from './fixtures';
import { randomLevel } from './randomLevel';
import { unsolvableJson } from './unsolvable';

const files = import.meta.glob<unknown>('../../levels/{dev,test,pieces}/*.json', {
  eager: true,
  import: 'default',
});
const fileLevels = Object.values(files).map((json) => loadLevel(json));

/** Every tap order, through the core: smallest winning basket peak and number of winning orders. */
function bruteForce(state: GameState): { minPeak: number | null; wins: number } {
  if (state.status === 'won') return { minPeak: state.stats.basketPeak, wins: 1 };
  if (state.status === 'lost') return { minPeak: null, wins: 0 };
  let minPeak: number | null = null;
  let wins = 0;
  for (const id of new Game(state).tappableIds()) {
    const result = bruteForce(new TapItemCommand(id).execute(state).state);
    wins += result.wins;
    if (result.minPeak !== null) minPeak = Math.min(minPeak ?? Infinity, result.minPeak);
  }
  return { minPeak, wins };
}

function launchSize(seed: number): LevelData {
  return randomLevel(seed, {
    colours: 6,
    linesPerColour: 2,
    pegs: 3,
    layers: 5,
    activeLines: 4,
    twoPegShare: 0.2,
    faceDownShare: 0.2,
  });
}

describe('solver', () => {
  it('solves every dev and test level, and its solution wins in the core', () => {
    for (const level of fileLevels) {
      const result = solveLevel(level, rules);
      expect(result.status, level.id).toBe('solvable');
      const game = Game.start(level, 1, rules);
      for (const id of result.solution ?? []) game.tap(id);
      expect(game.state.status).toBe('won');
      expect(game.state.stats.basketPeak).toBe(result.minBasketPeak);
      expect(result.minBasketPeakExact).toBe(true);
    }
  });

  it('reports a known unsolvable level as unsolvable', () => {
    const result = solveLevel(loadLevel(unsolvableJson), rules);
    expect(result).toMatchObject({
      status: 'unsolvable',
      solution: null,
      minBasketPeak: null,
      winningPaths: 0,
      winningPathsCapped: false,
    });
  });

  it('finds the true smallest basket peak and winning path count on small levels', () => {
    const small = [
      ...fileLevels.filter((level) => level.items.length <= 6),
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
        randomLevel(seed, {
          colours: 2,
          linesPerColour: 1,
          pegs: 3 + (seed % 2),
          layers: 2,
          activeLines: 2,
          twoPegShare: 0.5,
          basketSlots: 2 + (seed % 3),
        }),
      ),
    ];
    for (const level of small) {
      const truth = bruteForce(createGameState(level, 1, rules));
      const result = solveLevel(level, rules, { pathCap: 1_000_000 });
      expect(result.status, level.id).toBe(truth.wins > 0 ? 'solvable' : 'unsolvable');
      expect(result.minBasketPeak, level.id).toBe(truth.minPeak);
      expect(result.winningPaths, level.id).toBe(truth.wins);
      expect(result.winningPathsCapped).toBe(false);
    }
  });

  it('caps the winning path count', () => {
    const level = fileLevels.find((l) => l.id === 'dev-2');
    if (level === undefined) throw new Error('dev-2 missing');
    const result = solveLevel(level, rules, { pathCap: 10 });
    expect(result.winningPaths).toBe(10);
    expect(result.winningPathsCapped).toBe(true);
  });

  it('answers "unknown" when the search budget runs out', () => {
    const result = solveLevel(launchSize(1), rules, { maxNodes: 5 });
    expect(result.status).toBe('unknown');
    expect(result.nodes).toBe(5);
  });

  it('quick mode skips the peak and path count', () => {
    const result = solveLevel(launchSize(2), rules, { quick: true });
    expect(result.status).toBe('solvable');
    expect(result.winningPaths).toBe(0);
    expect(result.minBasketPeakExact).toBe(false);
  });

  it('solves a game in progress', () => {
    const level = fileLevels.find((l) => l.id === 'dev-3');
    if (level === undefined) throw new Error('dev-3 missing');
    const first = solveLevel(level, rules).solution ?? [];
    const game = Game.start(level, 1, rules);
    for (const id of first.slice(0, 4)) game.tap(id);
    const rest = solveState(game.state);
    expect(rest.status).toBe('solvable');
    for (const id of rest.solution ?? []) game.tap(id);
    expect(game.state.status).toBe('won');
  });

  it('solves launch-size levels (6 colours, about 36 items, 5 layers) in under 2 seconds each', () => {
    for (const seed of [1, 2, 3]) {
      const level = launchSize(seed);
      const started = performance.now();
      const result = solveLevel(level, rules);
      const took = performance.now() - started;
      expect(result.status).not.toBe('unknown');
      expect(took, `seed ${String(seed)} took ${String(Math.round(took))} ms`).toBeLessThan(2000);
    }
  });
});
