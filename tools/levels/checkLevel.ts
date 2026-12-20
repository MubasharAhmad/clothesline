// The checks `npm run levels:check` runs on one level file (PLAN 5.4): the file loads, every
// item is big enough on the smallest screens (RESPONSIVE.md 4.2), the solver can win it from
// the start with the default basket, and face-down colours are safe (FEATURES 7.2).
import { loadConfig } from '@config/index';
import {
  type FaceDownResult,
  type GameRules,
  type LevelData,
  type LevelMetrics,
  type SolverResult,
  checkFaceDown,
  computeMetrics,
  loadLevel,
  metricsDiff,
  pileStart,
  solveLevel,
} from '@core/index';
import { boardRectToCss, computeLayout } from '@layout/index';
import { boardGeometry, hamperItemRect } from '@game/model/placement';

/** Smallest visible item size and the viewports it is checked on (RESPONSIVE.md 4.2). */
export const minVisible = {
  px: 32,
  viewports: [
    [320, 480],
    [480, 320],
  ] as const,
};

export interface LevelCheck {
  /** File path as given. */
  file: string;
  level: LevelData | null;
  solver: SolverResult | null;
  faceDown: FaceDownResult | null;
  /** Smallest item size in CSS px over the checked viewports. */
  smallestItemPx: number | null;
  /** Metrics worked out now (null when the file does not load); `--write` stores them. */
  metrics: LevelMetrics | null;
  /** Why the level fails; empty when it passes. */
  problems: string[];
}

/** What to tell people when a metrics block is missing or stale. */
export const writeHint = 'run npm run levels:check -- --write';

/** Game rule numbers from balance.json, as a level starts with them. */
export function balanceRules(): GameRules {
  const { balance } = loadConfig();
  return {
    continueExtraSlots: balance.continueExtraSlots,
    threeStarBasketMax: balance.threeStarBasketMax,
    washMoves: balance.washMoves,
    catLines: balance.catLines,
    windMoves: balance.windMoves,
    frostItems: balance.frostItems,
  };
}

/** Smallest pile item side, in CSS px, on the smallest portrait and sideways viewports. */
export function smallestItemPx(level: LevelData): number {
  const config = loadConfig();
  const settings = config.layout;
  const onPile = pileStart(level.items);
  // With a rack, the pile's row is narrower (PLAN 7.3).
  const rack = level.items.some((item) => item.special?.piece === 'rack');
  let smallest = Infinity;
  for (const [width, height] of minVisible.viewports) {
    const spec = computeLayout(
      {
        width,
        height,
        insets: { top: 0, right: 0, bottom: 0, left: 0 },
        leftHanded: false,
        largeText: false,
        screen: 'gameplay',
        rack,
      },
      settings,
    );
    const geom = boardGeometry(level.board, level.activeLines, level.basketSlots, spec, settings);
    // An item dropped on the mystery hamper is drawn at a share of the hamper (PLAN 7.7).
    const hamper =
      level.hamper === undefined
        ? []
        : [hamperItemRect(boardRectToCss(geom.fit, level.hamper), config.art.pieces.hamperItem)];
    for (const r of [...onPile.map((item) => boardRectToCss(geom.fit, item)), ...hamper]) {
      smallest = Math.min(smallest, r.w, r.h);
    }
  }
  return Math.round(smallest * 10) / 10;
}

/** Runs every check on one parsed level file. */
export function checkLevel(file: string, json: unknown, rules = balanceRules()): LevelCheck {
  const check: LevelCheck = {
    file,
    level: null,
    solver: null,
    faceDown: null,
    smallestItemPx: null,
    metrics: null,
    problems: [],
  };
  try {
    check.level = loadLevel(json);
  } catch (error) {
    check.problems.push(`invalid: ${error instanceof Error ? error.message : String(error)}`);
    return check;
  }
  const level = check.level;
  const { balance } = loadConfig();
  check.smallestItemPx = smallestItemPx(level);
  if (check.smallestItemPx < minVisible.px) {
    check.problems.push(
      `items too small: ${String(check.smallestItemPx)} px at 320 x 480 or 480 x 320, at least ${String(minVisible.px)} px needed (RESPONSIVE.md 4.2)`,
    );
  }
  check.solver = solveLevel(level, rules);
  if (check.solver.status === 'unsolvable') check.problems.push('unsolvable: no tap order wins');
  if (check.solver.status === 'unknown') {
    check.problems.push('not proven: the solver ran out of budget before finding a win');
  }
  // A level with a bigger basket must still be winnable with the default one (FEATURES 7.2).
  if (check.solver.status === 'solvable' && level.basketSlots > balance.basketSlots) {
    const standard = solveLevel({ ...level, basketSlots: balance.basketSlots }, rules, {
      quick: true,
    });
    if (standard.status !== 'solvable') {
      check.problems.push(
        `not winnable with the default ${String(balance.basketSlots)}-slot basket (FEATURES 7.2)`,
      );
    }
  }
  if (level.faceDownColours === 'shuffled') {
    check.faceDown = checkFaceDown(level, rules);
    const fd = check.faceDown;
    if (fd.tooMany)
      check.problems.push(
        'face-down shuffle has too many colour assignments to prove; fix the colours',
      );
    if (fd.unsolvable > 0) {
      check.problems.push(
        `face-down shuffle: ${String(fd.unsolvable)} of ${String(fd.assignments)} assignments can't be won`,
      );
    }
    if (fd.unknown > 0)
      check.problems.push(`face-down shuffle: ${String(fd.unknown)} assignments not proven`);
  }
  // Metrics (PLAN 5.6): recomputed every time; the file's copy must match. The generator
  // block can't be recomputed, so it is carried over from the file.
  check.metrics = computeMetrics(level, rules, level.metrics?.generator);
  if (check.problems.length === 0) {
    if (level.metrics === undefined) {
      check.problems.push(`no metrics block: ${writeHint}`);
    } else {
      const differences = metricsDiff(level.metrics, check.metrics);
      if (differences.length > 0) {
        check.problems.push(`metrics out of date (${writeHint}): ${differences.join('; ')}`);
      }
    }
  }
  return check;
}
