import { loadLevel, simulate } from '@core/index';
import { describe, expect, it } from 'vitest';
import dev1 from '../../levels/dev/dev-1.json';
import dev5 from '../../levels/dev/dev-5.json';
import { rules } from './fixtures';
import { randomLevel } from './randomLevel';
import { unsolvableJson } from './unsolvable';

const hard = randomLevel(3, {
  colours: 6,
  linesPerColour: 2,
  pegs: 3,
  layers: 4,
  activeLines: 3,
  faceDownShare: 0.2,
});

describe('player simulations', () => {
  it('give the same numbers for the same seed', () => {
    for (const bot of ['random', 'greedy'] as const) {
      const a = simulate(hard, rules, bot, 200, 42);
      const b = simulate(hard, rules, bot, 200, 42);
      expect(a).toEqual(b);
      expect(a.runs).toBe(200);
      expect(a.losses).toBe(Math.round(a.lossRate * 200));
    }
  });

  it('give different runs for a different seed', () => {
    const a = simulate(hard, rules, 'random', 200, 1);
    const b = simulate(hard, rules, 'random', 200, 2);
    expect(a.losses).not.toBe(b.losses);
  });

  it('never lose a level with no basket needed, and always lose an unsolvable one', () => {
    for (const bot of ['random', 'greedy'] as const) {
      expect(simulate(loadLevel(dev1), rules, bot, 50, 1)).toMatchObject({
        losses: 0,
        lossRate: 0,
        averageWinPeak: 0,
      });
      expect(simulate(loadLevel(unsolvableJson), rules, bot, 50, 1)).toMatchObject({
        losses: 50,
        lossRate: 1,
        averageWinPeak: 0,
      });
    }
  });

  it('the greedy bot loses less often than the random bot on a harder level', () => {
    const random = simulate(hard, rules, 'random', 300, 7);
    const greedy = simulate(hard, rules, 'greedy', 300, 7);
    expect(greedy.lossRate).toBeLessThan(random.lossRate);
    expect(simulate(loadLevel(dev5), rules, 'greedy', 100, 1).lossRate).toBeLessThanOrEqual(
      simulate(loadLevel(dev5), rules, 'random', 100, 1).lossRate,
    );
  });

  it('handles zero runs', () => {
    expect(simulate(hard, rules, 'greedy', 0, 1)).toMatchObject({ runs: 0, lossRate: 0 });
  });
});
