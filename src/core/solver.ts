// The level solver (FEATURES 7.2): a depth-first search over game states with memoized state
// keys. It finds a winning tap order, the smallest basket peak any win needs, and how many
// winning tap orders there are (up to a cap). It runs on the compact rules (compact.ts) and
// replays every solution it reports through the real core, so a wrong answer can't slip out.

import {
  type CompactLevel,
  type CompactState,
  CompactStatus,
  compactKey,
  compactLineFor,
  compactTap,
  compactTappable,
  copyCompact,
  toCompact,
} from './compact';
import { Game } from './game';
import { createGameState } from './state';
import type { Colour, GameRules, GameState, LevelData } from './types';

export interface SolverOptions {
  /** Most states to expand in one solve, over all its searches. Past it the answer is "unknown". */
  maxNodes?: number;
  /** Counting winning tap orders stops at this number. */
  pathCap?: number;
  /** Skip the minimum basket peak and path count (only "is it solvable" and one solution). */
  quick?: boolean;
}

/** solvable: a win was found; unsolvable: every state was searched; unknown: the search budget ran out. */
export type SolverStatus = 'solvable' | 'unsolvable' | 'unknown';

export interface SolverResult {
  status: SolverStatus;
  /** Item ids to tap, in order, to win with the smallest basket peak found. Null if none was found. */
  solution: string[] | null;
  /** Smallest basket peak of any win, or null when no win was found. */
  minBasketPeak: number | null;
  /** False when the budget ran out before the smallest peak was proven. */
  minBasketPeakExact: boolean;
  /** Winning tap orders, counted up to the cap. */
  winningPaths: number;
  /** True when the count stopped at the cap or the budget ran out, so the real number may be larger. */
  winningPathsCapped: boolean;
  /** States expanded, for tuning. */
  nodes: number;
}

export const solverDefaults = { maxNodes: 400_000, pathCap: 1000 } as const;

class BudgetError extends Error {}

/** Searches one compact game. */
class Search {
  nodes = 0;
  /** Largest basket bound under which a state is known to have no win. */
  private readonly dead = new Map<string, number>();

  private readonly level: CompactLevel;
  private readonly maxNodes: number;

  constructor(level: CompactLevel, maxNodes: number) {
    this.level = level;
    this.maxNodes = maxNodes;
  }

  private expand(): void {
    this.nodes += 1;
    if (this.nodes > this.maxNodes) throw new BudgetError();
  }

  /** Children in a good order: line moves that dry a line, other line moves, then basket moves whose line comes soonest. */
  children(s: CompactState): { item: number; state: CompactState; key: string }[] {
    const scored: { item: number; state: CompactState; key: string; score: number }[] = [];
    const seen = new Set<string>();
    for (const item of compactTappable(this.level, s)) {
      const toLine = compactLineFor(this.level, s, item) !== -1;
      const next = copyCompact(s);
      compactTap(this.level, next, item);
      const key = compactKey(this.level, next);
      if (seen.has(key)) continue; // an item that plays out the same as one already tried
      seen.add(key);
      let score: number;
      if (next.status === CompactStatus.Won) score = -1000;
      else if (toLine) score = next.nextLine > s.nextLine ? -100 : -50;
      else score = this.waitFor(s, item);
      scored.push({
        item,
        state: next,
        key,
        score: score - (this.level.covers[item]?.length ?? 0) * 0.01,
      });
    }
    return scored.sort((a, b) => a.score - b.score);
  }

  /** How many lines must arrive before an item's colour has a line on screen (lower is better). */
  private waitFor(s: CompactState, item: number): number {
    const colour = this.level.colour[item];
    for (let line = s.nextLine; line < this.level.lineColour.length; line++) {
      if (this.level.lineColour[line] === colour) return line - s.nextLine;
    }
    return this.level.lineColour.length;
  }

  /** A winning tap order (item indices) that never puts more than `bound` items in the basket. */
  findWin(s: CompactState, key: string, bound: number, path: number[]): number[] | null {
    if (s.status === CompactStatus.Won) return path;
    if (s.status !== CompactStatus.Playing) return null;
    if ((this.dead.get(key) ?? -1) >= bound) return null;
    this.expand();
    for (const child of this.children(s)) {
      if (child.state.basket.length > bound) continue;
      path.push(child.item);
      const found = this.findWin(child.state, child.key, bound, path);
      if (found !== null) return found;
      path.pop();
    }
    this.dead.set(key, Math.max(this.dead.get(key) ?? -1, bound));
    return null;
  }

  private readonly counts = new Map<string, number>();

  /** Winning tap orders from a state, stopping at `cap`. Every distinct item tapped counts as its own order. */
  countWins(s: CompactState, key: string, bound: number, cap: number): number {
    if (s.status === CompactStatus.Won) return 1;
    if (s.status !== CompactStatus.Playing) return 0;
    if ((this.dead.get(key) ?? -1) >= bound) return 0;
    const known = this.counts.get(key);
    if (known !== undefined) return known;
    this.expand();
    let total = 0;
    for (const item of compactTappable(this.level, s)) {
      const next = copyCompact(s);
      compactTap(this.level, next, item);
      if (next.basket.length > bound) continue;
      total += this.countWins(next, compactKey(this.level, next), bound, cap);
      if (total >= cap) {
        total = cap;
        break;
      }
    }
    this.counts.set(key, total);
    return total;
  }
}

function peakOf(level: CompactLevel, start: CompactState, path: readonly number[]): number {
  const s = copyCompact(start);
  for (const item of path) compactTap(level, s, item);
  return s.basketPeak;
}

/** Replays a solution through the core and throws if it does not win: a bug guard for the compact rules. */
function verify(state: GameState, solution: readonly string[]): void {
  const game = new Game(JSON.parse(JSON.stringify(state)) as GameState);
  for (const id of solution) game.tap(id);
  if (game.state.status !== 'won') {
    throw new Error(`solver bug: its solution for ${state.levelId} does not win in the core`);
  }
}

/** Solves a game from any state (the start of a level or a game in progress). */
export function solveState(state: GameState, options: SolverOptions = {}): SolverResult {
  const maxNodes = options.maxNodes ?? solverDefaults.maxNodes;
  const pathCap = options.pathCap ?? solverDefaults.pathCap;
  const { level, state: start } = toCompact(state);
  const search = new Search(level, maxNodes);
  const startKey = compactKey(level, start);
  const result: SolverResult = {
    status: 'unknown',
    solution: null,
    minBasketPeak: null,
    minBasketPeakExact: false,
    winningPaths: 0,
    winningPathsCapped: true,
    nodes: 0,
  };
  const loosest = start.basketSlots - 1; // a full basket loses, so a win never holds more
  try {
    let best = search.findWin(start, startKey, loosest, []);
    if (best === null) {
      result.status = 'unsolvable';
      result.minBasketPeakExact = true;
      result.winningPathsCapped = false;
    } else {
      result.status = 'solvable';
      result.solution = best.map((item) => level.ids[item] ?? '');
      result.minBasketPeak = peakOf(level, start, best);
      if (options.quick !== true) {
        // Tighten the basket bound until no win fits under it.
        for (;;) {
          const peak = peakOf(level, start, best);
          result.minBasketPeak = peak;
          result.solution = best.map((item) => level.ids[item] ?? '');
          if (peak <= start.basketPeak) break; // can't go below the peak already reached
          const tighter = search.findWin(start, startKey, peak - 1, []);
          if (tighter === null) break;
          best = tighter;
        }
        result.minBasketPeakExact = true;
        result.winningPaths = search.countWins(start, startKey, loosest, pathCap);
        result.winningPathsCapped = result.winningPaths >= pathCap;
      }
    }
  } catch (error) {
    if (!(error instanceof BudgetError)) throw error;
  }
  result.nodes = Math.min(search.nodes, maxNodes);
  if (result.solution !== null) verify(state, result.solution);
  return result;
}

/** Solves a level from its start. */
export function solveLevel(
  level: LevelData,
  rules: GameRules,
  options: SolverOptions = {},
  seed = 1,
): SolverResult {
  return solveState(createGameState(level, seed, rules), options);
}

/** Every distinct way of giving out a list of colours (a multiset), in a fixed order. */
function arrangements(colours: readonly Colour[], limit: number): Colour[][] | null {
  const counts = new Map<Colour, number>();
  for (const colour of colours) counts.set(colour, (counts.get(colour) ?? 0) + 1);
  const keys = [...counts.keys()].sort();
  const result: Colour[][] = [];
  const current: Colour[] = [];
  const walk = (): boolean => {
    if (current.length === colours.length) {
      result.push([...current]);
      return result.length <= limit;
    }
    for (const colour of keys) {
      const left = counts.get(colour) ?? 0;
      if (left === 0) continue;
      counts.set(colour, left - 1);
      current.push(colour);
      const more = walk();
      current.pop();
      counts.set(colour, left);
      if (!more) return false;
    }
    return true;
  };
  return walk() ? result : null;
}

export interface FaceDownResult {
  mode: LevelData['faceDownColours'];
  /** Colour assignments checked (1 for fixed colours). */
  assignments: number;
  /** True when there were more assignments than the limit, so nothing was proven. */
  tooMany: boolean;
  /** Assignments with no win, and those the budget could not settle. */
  unsolvable: number;
  unknown: number;
  /** The first assignment with no win, item id to colour, for the report. */
  firstUnsolvable: Record<string, Colour> | null;
}

export const faceDownDefaults = { maxAssignments: 200 } as const;

/**
 * Face-down safety (FEATURES 7.2). With fixed colours the level is checked as written. With
 * shuffled colours every distinct assignment the shuffle can give is solved; the level is safe
 * only if all of them can be won. Assignments past `maxAssignments` are not tried.
 */
export function checkFaceDown(
  level: LevelData,
  rules: GameRules,
  options: SolverOptions & { maxAssignments?: number } = {},
): FaceDownResult {
  const result: FaceDownResult = {
    mode: level.faceDownColours,
    assignments: 1,
    tooMany: false,
    unsolvable: 0,
    unknown: 0,
    firstUnsolvable: null,
  };
  const groups = [1, 2].map((pegs) =>
    level.items.filter((item) => item.faceDown && item.pegs === pegs),
  );
  const limit = options.maxAssignments ?? faceDownDefaults.maxAssignments;
  let combos: Colour[][][] = [[]];
  if (level.faceDownColours === 'shuffled') {
    for (const group of groups) {
      const ways = arrangements(
        group.map((item) => item.colour),
        limit,
      );
      if (ways === null || ways.length * combos.length > limit) {
        return { ...result, assignments: 0, tooMany: true };
      }
      combos = combos.flatMap((combo) => ways.map((way) => [...combo, way]));
    }
  } else {
    combos = [groups.map((group) => group.map((item) => item.colour))];
  }
  result.assignments = combos.length;
  for (const combo of combos) {
    const colourOf = new Map<string, Colour>();
    groups.forEach((group, g) => {
      group.forEach((item, i) => colourOf.set(item.id, combo[g]?.[i] ?? item.colour));
    });
    const fixed: LevelData = {
      ...level,
      faceDownColours: 'fixed',
      items: level.items.map((item) => ({ ...item, colour: colourOf.get(item.id) ?? item.colour })),
    };
    const solved = solveLevel(fixed, rules, { ...options, quick: true });
    if (solved.status === 'unknown') result.unknown += 1;
    if (solved.status === 'unsolvable') {
      result.unsolvable += 1;
      result.firstUnsolvable ??= Object.fromEntries(colourOf);
    }
  }
  return result;
}
