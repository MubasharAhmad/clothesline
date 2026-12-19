import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import dev3 from '../../levels/dev/dev-3.json';
import { unsolvableJson } from '../core/unsolvable';
import { checkLevel, smallestItemPx } from '../../tools/levels/checkLevel.ts';
import { loadLevel } from '@core/index';

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** dev-3 with every item shrunk to a sliver. */
function tiny(): unknown {
  const level = copy(dev3) as { items: { w: number; h: number }[] };
  for (const item of level.items) item.w = 20;
  return level;
}

describe('levels:check, one level', () => {
  it('passes a good level and reports its solver result and item size', () => {
    const check = checkLevel('dev-3.json', dev3);
    expect(check.problems).toEqual([]);
    expect(check.solver?.status).toBe('solvable');
    expect(check.smallestItemPx).toBeGreaterThanOrEqual(32);
  });

  it('fails an invalid level with the loader message', () => {
    const bad = copy(dev3) as Record<string, unknown>;
    bad.basketSlots = 0;
    expect(checkLevel('bad.json', bad).problems).toEqual([
      'invalid: level.basketSlots must be a whole number, at least 1, at most 10, got 0',
    ]);
  });

  it('fails an unsolvable level', () => {
    expect(checkLevel('unsolvable.json', unsolvableJson).problems).toContain(
      'unsolvable: no tap order wins',
    );
  });

  it('fails a level whose items are too small on the smallest screens', () => {
    expect(smallestItemPx(loadLevel(tiny()))).toBeLessThan(32);
    expect(checkLevel('tiny.json', tiny()).problems.join()).toMatch(
      /items too small: .* px at 320 x 480/,
    );
  });

  it('fails a level with a bigger basket that the default basket cannot win', () => {
    // Five green items on top and the green line third: five must wait in the basket.
    const level = copy(unsolvableJson);
    level.lines[2] = { colour: 'green', pegs: 5 };
    const green = level.items[8];
    if (green === undefined) throw new Error('fixture changed');
    level.items.push({ ...green, id: 'g4' }, { ...green, id: 'g5' });
    expect(checkLevel('big.json', { ...level, basketSlots: 6 }).problems).toEqual([
      'not winnable with the default 5-slot basket (FEATURES 7.2)',
    ]);
    expect(checkLevel('five.json', { ...level, basketSlots: 5 }).problems).toEqual([
      'unsolvable: no tap order wins',
    ]);
    // Three waiting items fit the default basket; only the metrics block is missing.
    expect(checkLevel('fine.json', { ...copy(unsolvableJson), basketSlots: 6 }).problems).toEqual([
      'no metrics block: run npm run levels:check -- --write',
    ]);
  });

  it('fails a shuffled face-down level when a shuffle cannot be won', () => {
    const level = copy(dev3) as {
      faceDownColours?: string;
      basketSlots: number;
      items: { faceDown?: boolean; layer: number }[];
    };
    level.faceDownColours = 'shuffled';
    level.basketSlots = 1;
    for (const item of level.items) if (item.layer === 0) item.faceDown = true;
    const problems = checkLevel('fd.json', level).problems.join();
    expect(problems).toMatch(/unsolvable|face-down shuffle: \d+ of \d+ assignments can't be won/);
  });
});

describe('levels:check, metrics block', () => {
  it('fails a level with no metrics block', () => {
    const level = copy(dev3) as Record<string, unknown>;
    delete level.metrics;
    expect(checkLevel('dev-3.json', level).problems).toEqual([
      'no metrics block: run npm run levels:check -- --write',
    ]);
  });

  it('fails a level whose metrics are out of date, naming each changed field', () => {
    const level = copy(dev3) as {
      metrics: { sims: { greedyLossRate: number }; solver: { minBasketPeak: number } };
    };
    level.metrics.sims.greedyLossRate = 0.5;
    level.metrics.solver.minBasketPeak = 1;
    const [problem] = checkLevel('dev-3.json', level).problems;
    expect(problem).toMatch(/^metrics out of date \(run npm run levels:check -- --write\): /);
    expect(problem).toContain('metrics.sims.greedyLossRate: file has 0.5, now 0');
    expect(problem).toContain('metrics.solver.minBasketPeak: file has 1, now 3');
  });

  it("keeps a generated level's generator block", () => {
    const level = copy(dev3) as { metrics: { generator?: unknown } };
    level.metrics.generator = { preset: 'hard', seed: 12 };
    const check = checkLevel('dev-3.json', level);
    expect(check.problems).toEqual([]);
    expect(check.metrics?.generator).toEqual({ preset: 'hard', seed: 12 });
  });
});

describe('levels:check command', () => {
  const run = (folder: string) =>
    spawnSync(
      process.execPath,
      [
        '--experimental-strip-types',
        '--no-warnings=ExperimentalWarning',
        '--import',
        './tools/node/register.mjs',
        'tools/levels-check.ts',
        folder,
      ],
      { encoding: 'utf8' },
    );

  it('passes the real levels folder', () => {
    const result = run('levels');
    expect(result.stdout).toMatch(/levels:check: (\d+) of \1 level files pass/);
    expect(result.status).toBe(0);
  });

  it('fails a folder with a planted bad level, naming the file and the problem', () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'levels-'));
    mkdirSync(path.join(folder, 'world01'));
    writeFileSync(path.join(folder, 'good.json'), JSON.stringify(dev3));
    writeFileSync(path.join(folder, 'world01', 'bad.json'), JSON.stringify(unsolvableJson));
    writeFileSync(path.join(folder, 'broken.json'), '{ not json');
    const result = run(folder);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain(`FAIL  ${path.join(folder, 'world01', 'bad.json')}`);
    expect(result.stdout).toContain('unsolvable: no tap order wins');
    expect(result.stdout).toContain('unreadable:');
    expect(result.stdout).toContain('1 of 3 level files pass');
  });

  it('writes missing or stale metrics with --write, changing nothing else', () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'levels-'));
    const level = copy(dev3) as Record<string, unknown>;
    delete level.metrics;
    const file = path.join(folder, 'dev-3.json');
    writeFileSync(file, JSON.stringify(level, null, 2));
    expect(run(folder).status).toBe(1);
    const written = spawnSync(
      process.execPath,
      [
        '--experimental-strip-types',
        '--no-warnings=ExperimentalWarning',
        '--import',
        './tools/node/register.mjs',
        'tools/levels-check.ts',
        '--write',
        folder,
      ],
      { encoding: 'utf8' },
    );
    expect(written.status, written.stdout).toBe(0);
    const after = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
    expect(after.metrics).toEqual(dev3.metrics);
    delete after.metrics;
    expect(after).toEqual(level);
    expect(run(folder).status).toBe(0);
  });

  it('fails an empty folder', () => {
    const result = run(mkdtempSync(path.join(tmpdir(), 'levels-')));
    expect(result.status).toBe(1);
  });
});
