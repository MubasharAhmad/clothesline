// The metrics block stored in each level file (PLAN 5.6): solver and bot results, plus the
// generator seed for generated levels. `levels:check` recomputes it and fails when the file's
// copy is missing or out of date, so the numbers designers read are always true.

import { bool, list, nullable, num, obj, opt, str } from './check';
import { simulate } from './sim';
import { checkFaceDown, solveLevel } from './solver';
import type { GameRules, LevelData, LevelMetricsData } from './types';

/** Bump when the way metrics are computed changes, so every file is rewritten. */
export const metricsVersion = 1;

/** Runs and seed for the bot simulations in a metrics block. */
export const metricsSims = { runs: 200, seed: 1 } as const;

export const metricsShape = {
  version: num({ integer: true }),
  solver: obj({
    solvable: bool,
    minBasketPeak: nullable(num({ min: 0, integer: true })),
    winningPaths: num({ min: 0, integer: true }),
    winningPathsCapped: bool,
  }),
  sims: obj({
    runs: num({ min: 0, integer: true }),
    seed: num({ integer: true }),
    randomLossRate: num({ min: 0, max: 1 }),
    greedyLossRate: num({ min: 0, max: 1 }),
  }),
  faceDown: opt(
    obj({
      assignments: num({ min: 0, integer: true }),
      unsolvable: num({ min: 0, integer: true }),
    }),
  ),
  generator: opt(obj({ preset: str(1), seed: num({ integer: true }), tags: opt(list(str(1))) })),
};

/** A level's metrics block (the type lives in types.ts so LevelData can carry it). */
export type LevelMetrics = LevelMetricsData;

/** Works out a level's metrics (the generator block is passed through, not computed). */
export function computeMetrics(
  level: LevelData,
  rules: GameRules,
  generator?: LevelMetrics['generator'],
): LevelMetrics {
  const solved = solveLevel(level, rules);
  const metrics: LevelMetrics = {
    version: metricsVersion,
    solver: {
      solvable: solved.status === 'solvable',
      minBasketPeak: solved.minBasketPeak,
      winningPaths: solved.winningPaths,
      winningPathsCapped: solved.winningPathsCapped,
    },
    sims: {
      runs: metricsSims.runs,
      seed: metricsSims.seed,
      randomLossRate: simulate(level, rules, 'random', metricsSims.runs, metricsSims.seed).lossRate,
      greedyLossRate: simulate(level, rules, 'greedy', metricsSims.runs, metricsSims.seed).lossRate,
    },
  };
  if (level.faceDownColours === 'shuffled') {
    const fd = checkFaceDown(level, rules);
    metrics.faceDown = { assignments: fd.assignments, unsolvable: fd.unsolvable };
  }
  if (generator !== undefined) metrics.generator = generator;
  return metrics;
}

/** Field paths where two metrics blocks differ (empty when they match). */
export function metricsDiff(stored: LevelMetrics, fresh: LevelMetrics): string[] {
  const differences: string[] = [];
  const walk = (a: unknown, b: unknown, path: string): void => {
    if (typeof a === 'object' && a !== null && typeof b === 'object' && b !== null) {
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      for (const key of [...keys].sort()) {
        walk(
          (a as Record<string, unknown>)[key],
          (b as Record<string, unknown>)[key],
          `${path}.${key}`,
        );
      }
    } else if (JSON.stringify(a) !== JSON.stringify(b)) {
      const show = (v: unknown): string => (v === undefined ? 'nothing' : JSON.stringify(v));
      differences.push(`${path}: file has ${show(a)}, now ${show(b)}`);
    }
  };
  walk(stored, fresh, 'metrics');
  return differences;
}
