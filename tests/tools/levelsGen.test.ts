import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { computeMetrics, loadLevel } from '@core/index';
import { describe, expect, it } from 'vitest';
import presetsJson from '../../tools/difficulty-presets.json';
import { balanceRules, checkLevel } from '../../tools/levels/checkLevel.ts';
import {
  buildCandidate,
  type DifficultyPreset,
  type GeneratedLevel,
  generateLevel,
  loadPresets,
} from '../../tools/levels/generate.ts';

const presets = loadPresets(presetsJson);
const rules = balanceRules();
function preset(name: string): DifficultyPreset {
  const found = presets[name];
  if (found === undefined) throw new Error(`no preset ${name}`);
  return found;
}
const order = ['normal', 'hard', 'superHard'];
const perPreset = 6;

const made = new Map<string, GeneratedLevel[]>(
  order.map((name) => [
    name,
    Array.from({ length: perPreset }, (_, i) =>
      generateLevel(`gen-${name}-${String(i + 1)}`, name, preset(name), i + 1, rules),
    ),
  ]),
);
const mean = (name: string, pick: (g: GeneratedLevel) => number): number => {
  const list = made.get(name) ?? [];
  return list.reduce((sum, g) => sum + pick(g), 0) / list.length;
};

describe('level generator', () => {
  it('has the three presets, tagged with the matching difficulty', () => {
    expect(Object.keys(presets)).toEqual(order);
    for (const name of order) expect(presets[name]?.difficulty).toBe(name);
  });

  it('makes levels that pass levels:check, with their metrics', () => {
    for (const [name, list] of made) {
      for (const g of list) {
        const check = checkLevel(`${g.level.id}.json`, g.json, rules);
        expect(check.problems, g.level.id).toEqual([]);
        expect(g.metrics.solver.solvable).toBe(true);
        expect(g.metrics.generator?.preset).toBe(name);
        expect(loadLevel(g.json).metrics).toEqual(g.metrics);
      }
    }
  });

  it('gives harder levels for harder presets (rising metrics)', () => {
    for (const pick of [
      (g: GeneratedLevel) => g.level.colours.length,
      (g: GeneratedLevel) => g.level.items.length,
      (g: GeneratedLevel) => g.metrics.solver.minBasketPeak ?? 0,
      (g: GeneratedLevel) => g.metrics.sims.greedyLossRate,
      (g: GeneratedLevel) => g.metrics.sims.randomLossRate,
    ]) {
      expect(mean('normal', pick)).toBeLessThan(mean('hard', pick));
      expect(mean('hard', pick)).toBeLessThan(mean('superHard', pick));
    }
  });

  it('is reproducible: the same seed gives the same level, and the stored seed rebuilds it', () => {
    const hard = preset('hard');
    const again = generateLevel('gen-hard-1', 'hard', hard, 1, rules);
    expect(again.json).toEqual(made.get('hard')?.[0]?.json);
    const seed = again.metrics.generator?.seed ?? -1;
    const rebuilt = buildCandidate('gen-hard-1', hard, seed);
    expect(computeMetrics(rebuilt, rules, again.metrics.generator)).toEqual(again.metrics);
  });

  it('rejects a broken presets file, naming the field', () => {
    expect(() => loadPresets({ easy: { ...presets.normal, colours: [5, 3] } })).toThrow(
      'presets.easy.colours must be [low, high] with low <= high',
    );
    expect(() => loadPresets({ easy: { ...presets.normal, burial: 2 } })).toThrow(
      /presets.easy.burial/,
    );
  });

  it('gives up with a clear error when nothing passes', () => {
    const impossible = {
      ...preset('normal'),
      greedyLoss: [2, 3] as [number, number],
    };
    expect(() => generateLevel('x', 'normal', impossible, 1, rules, 3)).toThrow(
      'no normal level passed in 3 attempts from seed 1',
    );
  });
});

describe('levels:gen command', () => {
  it('writes the asked number of levels per preset', () => {
    const out = mkdtempSync(path.join(tmpdir(), 'gen-'));
    const result = spawnSync(
      process.execPath,
      [
        '--experimental-strip-types',
        '--no-warnings=ExperimentalWarning',
        '--import',
        './tools/node/register.mjs',
        'tools/levels-gen.ts',
        '--preset',
        'normal',
        '--count',
        '2',
        '--seed',
        '5',
        '--out',
        out,
      ],
      { encoding: 'utf8' },
    );
    expect(result.status, result.stderr).toBe(0);
    expect(readdirSync(path.join(out, 'normal')).sort()).toEqual([
      'gen-normal-5.json',
      'gen-normal-6.json',
    ]);
    const level = loadLevel(
      JSON.parse(readFileSync(path.join(out, 'normal', 'gen-normal-5.json'), 'utf8')),
    );
    expect(level.difficulty).toBe('normal');
    expect(result.stdout).toContain('normal: 2 levels');
  });
});

describe('level generator with special pieces (Phase 6)', () => {
  const withBags: DifficultyPreset = { ...preset('normal'), linesPerColour: [2, 2], bags: [1, 2] };
  const levels = Array.from({ length: 4 }, (_, i) =>
    generateLevel(`gen-bags-${String(i + 1)}`, 'bags', withBags, i + 1, rules),
  );

  it('puts laundry bags of 3 to 5 items on top of the pile, and the levels pass levels:check', () => {
    let bags = 0;
    for (const g of levels) {
      expect(checkLevel(`${g.level.id}.json`, g.json, rules).problems, g.level.id).toEqual([]);
      const ids = new Set(
        g.level.items.flatMap((item) => {
          const bag = item.special?.piece === 'laundryBag' ? item.special.params.bag : undefined;
          return typeof bag === 'string' ? [bag] : [];
        }),
      );
      for (const bag of ids) {
        const inBag = g.level.items.filter((item) => item.special?.params.bag === bag);
        expect(inBag.length).toBeGreaterThanOrEqual(3);
        expect(inBag.length).toBeLessThanOrEqual(5);
      }
      bags += ids.size;
    }
    expect(bags).toBeGreaterThan(0);
  });

  const mixed: DifficultyPreset = {
    ...preset('normal'),
    greedyLoss: [0, 1],
    muddyShare: 0.2,
    twoToneShare: 0.15,
    birdShare: 0.25,
  };
  const mixedLevels = Array.from({ length: 4 }, (_, i) =>
    generateLevel(`gen-mixed-${String(i + 1)}`, 'mixed', mixed, i + 1, rules),
  );

  it('adds muddy items and two-tone shirts when the preset asks, and the levels pass levels:check', () => {
    const pieces = new Set<string>();
    for (const g of mixedLevels) {
      expect(checkLevel(`${g.level.id}.json`, g.json, rules).problems).toEqual([]);
      for (const item of g.level.items) if (item.special !== null) pieces.add(item.special.piece);
    }
    expect(pieces).toContain('muddy');
    expect(pieces).toContain('twoTone');
    expect(mixedLevels.some((g) => g.level.lines.some((line) => line.bird === true))).toBe(true);
  });

  it('marks 2-peg socks and towels as sock pairs and big towels', () => {
    for (const g of levels) {
      for (const item of g.level.items) {
        if (item.pegs !== 2) continue;
        expect(item.special?.piece).toBe(item.kind === 'sock' ? 'sockPair' : 'bigTowel');
      }
    }
  });
});
