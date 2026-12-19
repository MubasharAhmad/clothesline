import { computeMetrics, LevelError, loadLevel, metricsDiff, metricsVersion } from '@core/index';
import { describe, expect, it } from 'vitest';
import dev5 from '../../levels/dev/dev-5.json';
import { rules } from './fixtures';
import { randomLevel } from './randomLevel';

const level = loadLevel(dev5);

describe('level metrics', () => {
  it('hold the solver and bot results, the same every time', () => {
    const metrics = computeMetrics(level, rules);
    expect(metrics).toEqual(computeMetrics(level, rules));
    expect(metrics.version).toBe(metricsVersion);
    expect(metrics.solver).toEqual({
      solvable: true,
      minBasketPeak: 3,
      winningPaths: 1000,
      winningPathsCapped: true,
    });
    expect(metrics.sims.runs).toBe(200);
    expect(metrics.faceDown).toBeUndefined();
    expect(metrics.generator).toBeUndefined();
  });

  it('add face-down results for shuffled levels and pass the generator block through', () => {
    const shuffled = {
      ...randomLevel(3, {
        colours: 3,
        linesPerColour: 1,
        pegs: 3,
        layers: 3,
        activeLines: 2,
        faceDownShare: 0.6,
        basketSlots: 2,
      }),
      faceDownColours: 'shuffled' as const,
    };
    const metrics = computeMetrics(shuffled, rules, { preset: 'hard', seed: 4 });
    expect(metrics.faceDown).toEqual({ assignments: 6, unsolvable: 0 });
    expect(metrics.generator).toEqual({ preset: 'hard', seed: 4 });
  });

  it('load from a level file and reject a broken block', () => {
    expect(level.metrics).toEqual(computeMetrics(level, rules));
    const broken = JSON.parse(JSON.stringify(dev5)) as {
      metrics: { sims: { greedyLossRate: unknown } };
    };
    broken.metrics.sims.greedyLossRate = 'high';
    expect(() => loadLevel(broken)).toThrow(LevelError);
    expect(() => loadLevel(broken)).toThrow('level.metrics.sims.greedyLossRate must be a number');
  });

  it('list the fields that differ', () => {
    const fresh = computeMetrics(level, rules);
    expect(metricsDiff(fresh, fresh)).toEqual([]);
    const stored = {
      ...fresh,
      solver: { ...fresh.solver, solvable: false },
      generator: { preset: 'x', seed: 1 },
    };
    expect(metricsDiff(stored, fresh)).toEqual([
      'metrics.generator: file has {"preset":"x","seed":1}, now nothing',
      'metrics.solver.solvable: file has false, now true',
    ]);
  });
});
