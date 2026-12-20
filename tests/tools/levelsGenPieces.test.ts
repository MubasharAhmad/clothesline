import { describe, expect, it } from 'vitest';
import presetsJson from '../../tools/difficulty-presets.json';
import { balanceRules, checkLevel } from '../../tools/levels/checkLevel.ts';
import { type DifficultyPreset, generateLevel, loadPresets } from '../../tools/levels/generate.ts';

// The generator's Phase 7 pieces (FEATURES 5.2): each preset field adds its piece, and the
// levels still pass levels:check.

const presets = loadPresets(presetsJson);
const rules = balanceRules();
function normal(): DifficultyPreset {
  const found = presets.normal;
  if (found === undefined) throw new Error('no normal preset');
  return found;
}

function make(name: string, extra: Partial<DifficultyPreset>, count = 3) {
  const preset: DifficultyPreset = { ...normal(), greedyLoss: [0, 1], ...extra };
  return Array.from({ length: count }, (_, i) =>
    generateLevel(`gen-${name}-${String(i + 1)}`, name, preset, i + 1, rules),
  );
}

describe('level generator, Phase 7 pieces', () => {
  it('puts sleeping cats on the pile', { timeout: 120_000 }, () => {
    const made = make('cats', { cats: [1, 2] });
    for (const g of made) {
      expect(checkLevel(`${g.level.id}.json`, g.json, rules).problems).toEqual([]);
    }
    expect(made.some((g) => (g.level.cats?.length ?? 0) > 0)).toBe(true);
  });

  it('ties knotted pairs', { timeout: 120_000 }, () => {
    const made = make('knots', { knots: [1, 2] });
    for (const g of made) {
      expect(checkLevel(`${g.level.id}.json`, g.json, rules).problems).toEqual([]);
    }
    const knotted = made.flatMap((g) =>
      g.level.items.filter((i) => i.special?.piece === 'knotted'),
    );
    expect(knotted.length).toBeGreaterThan(0);
  });

  it('makes windy levels', { timeout: 120_000 }, () => {
    for (const g of make('wind', { wind: true })) {
      expect(checkLevel(`${g.level.id}.json`, g.json, rules).problems).toEqual([]);
      expect(g.level.wind).toBe(true);
    }
  });

  it('freezes lines', { timeout: 120_000 }, () => {
    const made = make('frost', { frozenShare: 0.3 });
    for (const g of made) {
      expect(checkLevel(`${g.level.id}.json`, g.json, rules).problems).toEqual([]);
    }
    expect(made.some((g) => g.level.lines.some((line) => line.frozen === true))).toBe(true);
  });

  it('makes delicates lines, with dresses and shirts to fill them', { timeout: 120_000 }, () => {
    const made = make('delicates', { delicatesShare: 0.4 });
    for (const g of made) {
      expect(checkLevel(`${g.level.id}.json`, g.json, rules).problems).toEqual([]);
    }
    expect(made.some((g) => g.level.lines.some((line) => line.delicates === true))).toBe(true);
  });

  it('puts items on the clothes rack', { timeout: 120_000 }, () => {
    const made = make('rack', { rack: [2, 4] });
    for (const g of made) {
      expect(checkLevel(`${g.level.id}.json`, g.json, rules).problems).toEqual([]);
      const onRack = g.level.items.filter((item) => item.special?.piece === 'rack');
      expect(onRack.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('fills a mystery hamper and finds it a free spot', { timeout: 120_000 }, () => {
    const made = make('hamper', { hamper: [2, 3] });
    for (const g of made) {
      expect(checkLevel(`${g.level.id}.json`, g.json, rules).problems).toEqual([]);
      expect(g.level.hamper).toBeDefined();
      expect(
        g.level.items.filter((item) => item.special?.piece === 'hamper').length,
      ).toBeGreaterThanOrEqual(2);
    }
  });
});
