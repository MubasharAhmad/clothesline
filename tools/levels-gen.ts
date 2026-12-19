// `npm run levels:gen -- [--preset normal|hard|superHard|all] [--count 10] [--seed 1] [--out generated]`
// Generates levels from the difficulty presets (tools/difficulty-presets.json), keeps the ones
// that pass, and writes them with their metrics to <out>/<preset>/. Designers review them and
// move the good ones into levels/ (FEATURES 7.2). Same arguments, same levels.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import presetsJson from './difficulty-presets.json';
import { balanceRules } from './levels/checkLevel.ts';
import { type GeneratedLevel, generateLevel, loadPresets } from './levels/generate.ts';

const presets = loadPresets(presetsJson);
const { values } = parseArgs({
  options: {
    preset: { type: 'string', default: 'all' },
    count: { type: 'string', default: '10' },
    seed: { type: 'string', default: '1' },
    out: { type: 'string', default: 'generated' },
  },
});
const names = values.preset === 'all' ? Object.keys(presets) : [values.preset];
const count = Number(values.count);
const firstSeed = Number(values.seed);
if (!Number.isInteger(count) || count < 1 || !Number.isInteger(firstSeed)) {
  throw new Error('--count must be a whole number of at least 1 and --seed a whole number');
}
const rules = balanceRules();

const mean = (list: GeneratedLevel[], pick: (g: GeneratedLevel) => number): string =>
  (list.reduce((sum, g) => sum + pick(g), 0) / list.length).toFixed(2);

for (const name of names) {
  const preset = presets[name];
  if (preset === undefined)
    throw new Error(`unknown preset "${name}"; presets: ${Object.keys(presets).join(', ')}`);
  const folder = path.join(values.out, name);
  mkdirSync(folder, { recursive: true });
  const made: GeneratedLevel[] = [];
  const started = performance.now();
  for (let i = 0; i < count; i++) {
    const seed = firstSeed + i;
    const id = `gen-${name}-${String(seed)}`;
    const generated = generateLevel(id, name, preset, seed, rules);
    writeFileSync(path.join(folder, `${id}.json`), `${JSON.stringify(generated.json, null, 2)}\n`);
    made.push(generated);
    const m = generated.metrics;
    console.log(
      `${id}: ${String(generated.level.items.length)} items, ${String(generated.level.colours.length)} colours, basket peak ${String(m.solver.minBasketPeak)}, greedy loss ${String(m.sims.greedyLossRate)}, random loss ${String(m.sims.randomLossRate)} (${String(generated.attempts)} tries)`,
    );
  }
  console.log(
    `${name}: ${String(made.length)} levels in ${String(Math.round((performance.now() - started) / 100) / 10)} s, average colours ${mean(made, (g) => g.level.colours.length)}, items ${mean(made, (g) => g.level.items.length)}, basket peak ${mean(made, (g) => g.metrics.solver.minBasketPeak ?? 0)}, greedy loss ${mean(made, (g) => g.metrics.sims.greedyLossRate)}, random loss ${mean(made, (g) => g.metrics.sims.randomLossRate)} -> ${folder}`,
  );
}
