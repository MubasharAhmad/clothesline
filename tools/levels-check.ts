// `npm run levels:check [folder]`: checks every level file under levels/ (or the folder given)
// and exits with 1 if any is invalid, unsolvable, unsafe or too small to read (PLAN 5.4).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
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

const folder = process.argv[2] ?? 'levels';
const rules = balanceRules();
let failed = 0;
const files = levelFiles(folder);
for (const file of files) {
  let check: LevelCheck;
  try {
    check = checkLevel(file, JSON.parse(readFileSync(file, 'utf8')) as unknown, rules);
  } catch (error) {
    check = { file, level: null, solver: null, faceDown: null, smallestItemPx: null, problems: [] };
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
