// `npm run levels:check [-- [--write] folder]`: checks every level file under levels/ (or the
// folder given) and exits with 1 if any is invalid, unsolvable, unsafe, too small to read, or
// has a missing or stale metrics block (PLAN 5.4, 5.6). --write stores fresh metrics first.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { format, resolveConfig } from 'prettier';
import { balanceRules, checkLevel, type LevelCheck } from './levels/checkLevel.ts';

/** Every level file under a folder, sorted; the schema is not a level. */
export function levelFiles(folder: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(folder).sort()) {
    const full = path.join(folder, name);
    if (statSync(full).isDirectory()) found.push(...levelFiles(full));
    else if (name.endsWith('.json') && name !== 'schema.json') found.push(full);
  }
  return found;
}

function summary(check: LevelCheck): string {
  const s = check.solver;
  if (s === null) return '';
  const paths = `${String(s.winningPaths)}${s.winningPathsCapped ? '+' : ''}`;
  return `${s.status}, basket peak ${String(s.minBasketPeak ?? '-')}, winning orders ${paths}, smallest item ${String(check.smallestItemPx)} px`;
}

/**
 * The file's text with a fresh metrics block as its last key. The rest of the text is kept as
 * written, so only the block changes; then Prettier formats it like the rest of the repo.
 */
async function withMetrics(file: string, text: string, metrics: unknown): Promise<string> {
  const json = JSON.parse(text) as Record<string, unknown>;
  const rest = { ...json };
  delete rest.metrics;
  let body = text.trimEnd();
  const at = body.lastIndexOf('\n  "metrics":');
  if (json.metrics !== undefined && at !== -1)
    body = `${body.slice(0, at).replace(/,\s*$/, '')}\n}`;
  let next = body.replace(/\s*\}$/, `,\n  "metrics": ${JSON.stringify(metrics, null, 2)}\n}`);
  // Fall back to writing the whole file if the block wasn't where it is normally kept.
  if (JSON.stringify(JSON.parse(next)) !== JSON.stringify({ ...rest, metrics })) {
    next = JSON.stringify({ ...rest, metrics }, null, 2);
  }
  const options = (await resolveConfig(file)) ?? {};
  return format(next, { ...options, parser: 'json', filepath: file });
}

const { values, positionals } = parseArgs({
  options: { write: { type: 'boolean', default: false } },
  allowPositionals: true,
});
const folder = positionals[0] ?? 'levels';
const rules = balanceRules();
let failed = 0;
const files = levelFiles(folder);
for (const file of files) {
  let check: LevelCheck;
  try {
    const text = readFileSync(file, 'utf8');
    check = checkLevel(file, JSON.parse(text) as unknown, rules);
    if (values.write && check.metrics !== null) {
      writeFileSync(file, await withMetrics(file, text, check.metrics));
      check = checkLevel(file, JSON.parse(readFileSync(file, 'utf8')) as unknown, rules);
    }
  } catch (error) {
    check = {
      file,
      level: null,
      solver: null,
      faceDown: null,
      smallestItemPx: null,
      metrics: null,
      problems: [],
    };
    check.problems.push(`unreadable: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (check.problems.length === 0) {
    console.log(`ok    ${file}: ${summary(check)}`);
  } else {
    failed += 1;
    console.log(`FAIL  ${file}`);
    for (const problem of check.problems) console.log(`        ${problem}`);
  }
}
console.log(
  `levels:check: ${String(files.length - failed)} of ${String(files.length)} level files pass.`,
);
if (files.length === 0 || failed > 0) process.exitCode = 1;
